import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, LocateFixed, Navigation, Phone } from 'lucide-react-native';
import { RecordedChecklist } from '../visits/RecordedChecklist';
import { restoreVisitChecks } from '../../content/salesFieldGuide';
import { brandColors } from '../../constants/experienceColors';
import { FieldAction, FieldHeader } from './fieldUi';
import { LocationStatus, VisitPage, VisitPanel, type VisitChecks } from '../visits/VisitPanel';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { FieldVisitQueuedError, fieldVisitApi, loadDraft, newClientKey, saveDraft } from '../../services/fieldVisitService';
import { errorText, type LocationFix } from '../../services/territoryService';
import { captureTerritoryLocation } from '../../services/territoryLocation';
import { SalesBadge, useSalesLayout } from '../sales/salesUi';
import { Busy, Choice, Copy, Section, formatTime, territoryStyles } from '../territory/territoryUi';
import { locationReasons, SchoolVisitForm, SchoolVisitSummary, type SchoolVisitAnswers } from '../visits/SchoolVisitForm';

type SchoolMatch = { id: string; name: string; district?: string };
type TimelineEvent = { id: string; label: string; occurred_at: string };

export default function FieldVisitDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { palette } = useSalesLayout();
  const scroll = useRef<ScrollView>(null);
  const offset = useRef(0);
  const back = () => router.replace('/(app)/field/today' as any);

  return <VisitPage scrollRef={scroll}>
    <View style={territoryStyles.row}>
      <Button title="Back to today’s visits" leftIcon={<ArrowLeft size={17} color={palette.action} />}
        variant="ghost" size="sm" onPress={back} />
    </View>
    {id === 'new' ? <UnplannedSchool onOpen={(id) => router.replace(`/(app)/field/visit/${id}` as any)} />
      : id && user?.id ? <FieldVisit key={id + user.id} id={id} user={user.id} onSaved={back}
        onPosition={(y)=>{offset.current=y;}} onStepChange={()=>scroll.current?.scrollTo({y:Math.max(0,offset.current-12),animated:false})} /> : <Busy />}
  </VisitPage>;
}

function FieldVisit({ id, user, onSaved, onPosition, onStepChange }: { onPosition:(y:number)=>void;onStepChange:()=>void;id: string; user: string; onSaved: () => void }) {
  const [visit, setVisit] = useState<any>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [value, setValue] = useState<SchoolVisitAnswers>({});
  const [legacyNotes, setLegacyNotes] = useState('');
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [queued, setQueued] = useState(false);
  const [error, setError] = useState('');
  const savingRef = useRef(false);
  const draftKey = `school-visit:${user}`;

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const response = await fieldVisitApi.getVisit(id);
      setVisit(response?.data ?? response);
      fieldVisitApi.timeline(id).then((result) => setTimeline(result?.data ?? result ?? [])).catch(() => {});
    } catch (cause) {
      setLoadError(errorText(cause));
    } finally {
      setLoading(false);
    }
  }, [id]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    let active = true;
    Promise.all([loadDraft(id, draftKey), loadDraft(id, 'notes')]).then(([draft, legacy]) => {
      if (!active) return;
      setValue({ ...draft?.value, checklist: restoreVisitChecks(draft?.value?.checklist ?? draft?.checked) });
      setLegacyNotes(legacy?.notes || '');
      setReady(true);
    });
    return () => { active = false; };
  }, [id, draftKey]);

  const save = async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    try {
      await fieldVisitApi.completeVisit(id, {
        visit_form: value, notes: legacyNotes || undefined, expected_actor_id: user, client_key: `complete_${id}`,
      });
      onSaved();
    } catch (cause) {
      setQueued(cause instanceof FieldVisitQueuedError);
      setError(cause instanceof FieldVisitQueuedError ? cause.message : errorText(cause));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (loading || !ready) return <Busy />;
  if (!visit || loadError) return <Section title="Could not open visit">
    <Copy tone="error">{loadError || 'Visit details could not be loaded.'}</Copy>
    <Button title="Retry" variant="outline" onPress={load} />
  </Section>;
  const planned = visit.status === 'PLANNED';
  const completed = visit.status === 'COMPLETED';
  const skipped = visit.status === 'SKIPPED';
  const directions = [visit.school_name, visit.school_locality, visit.city_raw].filter(Boolean).join(' ');
  const checkInSummary = [
    formatTime(visit.checkin_at),
    visit.remote_reason || (visit.gps_accuracy != null ? `GPS ±${Math.round(visit.gps_accuracy)} m` : ''),
  ].filter(Boolean).join(' · ');
  const updateAnswers = (answers: SchoolVisitAnswers) => {
    setValue(answers);
    setError('');
    void saveDraft(id, draftKey, { value: answers });
  };
  const checks = {
    checked: value.checklist || [],
    onChange: (checklist: string[]) => updateAnswers({ ...value, checklist }),
  };
  return <>
    <FieldHeader title={visit.school_name || 'School visit'}
      context={['Field visit',visit.school_board, visit.total_students ? `${visit.total_students} students` : ''].filter(Boolean).join(' · ')}
      subtitle={[visit.school_locality, visit.city_raw].filter(Boolean).join(' · ')}
      actions={(visit.school_phone || directions) && <>
        {!!visit.school_phone && <FieldAction secondary icon={Phone} title="Call school"
          onPress={() => Linking.openURL(`tel:${visit.school_phone}`)} />}
        {!!directions && <FieldAction secondary icon={Navigation} title="Directions"
          onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(directions)}`)} />}
      </>}>
      <View style={territoryStyles.row}>
        <SalesBadge label={completed ? 'Completed' : skipped ? 'Skipped' : planned ? 'Planned' : 'Checked in'}
          tone={completed ? 'mint' : 'blue'} />
        {!!visit.appointment_at && <SalesBadge label={formatTime(visit.appointment_at)} tone="honey" />}
      </View>
    </FieldHeader>
    {!!visit.research_note && <Section title="Before the meeting"><Copy>{visit.research_note}</Copy></Section>}
    {!completed && !skipped && <View onLayout={event => onPosition(event.nativeEvent.layout.y)}>
      {planned ? (
        <VisitCheckIn checks={checks} onLocationIssue={onStepChange} onCheckIn={(gps, remote_reason) => fieldVisitApi.checkIn({
          client_key: `checkin_${id}`, expected_actor_id: user, visit_id: id,
          school_account_id: visit.school_account_id, lead_id: visit.lead_id,
          checkin_lat: gps?.lat, checkin_lng: gps?.lng, gps_accuracy: gps?.accuracy, remote_reason, planned: true,
        }).then(load)} />
      ) : queued ? (
        <Section title="Visit pending sync">
          <Copy tone="warning">{error}</Copy>
          <Button title="Retry visit sync" loading={saving} onPress={save} />
        </Section>
      ) : (
        <SchoolVisitForm
          checkInSummary={checkInSummary}
          onStepChange={onStepChange}
          createsDeal={visit.visit_creates_deal}
          opportunity={visit.opportunity}
          value={value}
          onChange={updateAnswers}
          contacts={visit.contacts || []}
          canSchedule={Boolean(visit.school_account_id)}
          busy={saving}
          error={error}
          onSave={save}
        />
      )}
    </View>}
    {(completed || skipped) && <Section title="Visit details">
      {visit.visit_form ? <SchoolVisitSummary form={visit.visit_form} contacts={visit.contacts} contactName={visit.contact_name} />
        : <>
          {!!visit.contact_name && <Copy>{visit.contact_name}</Copy>}
          {!!visit.visit_outcome && <Copy>{visit.visit_outcome.toLowerCase().replace(/_/g, ' ')}</Copy>}
          {!!visit.notes && <Copy>{visit.notes}</Copy>}
        </>}
      {completed && <RecordedChecklist record={visit.visit_form} />}
    </Section>}
    {!!timeline.length && <Section title="Visit history">
      {timeline.map((event) => <Copy key={event.id}>{formatTime(event.occurred_at)} · {event.label}</Copy>)}
    </Section>}
  </>;
}

function VisitCheckIn({ checks, onCheckIn, onLocationIssue }: {
  checks: VisitChecks;
  onLocationIssue?: () => void;
  onCheckIn: (gps: LocationFix | null, reason?: string) => Promise<unknown>;
}) {
  const { compact } = useSalesLayout();
  const [gps, setGps] = useState<LocationFix | null>(null);
  const [reason, setReason] = useState('');
  const [needsReason, setNeedsReason] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const checkIn = async (retryGps = false) => {
    setBusy(true);
    setError('');
    try {
      if (retryGps) {
        setGps(null);
        setReason('');
      }
      let fix = retryGps ? null : gps;
      if (!fix && (!reason || retryGps)) {
        try {
          fix = await captureTerritoryLocation();
          setGps(fix);
        } catch (cause) {
          setNeedsReason(true);
          onLocationIssue?.();
          setError(errorText(cause));
          return;
        }
      }
      await onCheckIn(fix, retryGps ? undefined : reason || undefined);
    } catch (cause: any) {
      onLocationIssue?.();
      if (cause?.response?.data?.code === 'REMOTE_REASON_REQUIRED') setNeedsReason(true);
      setError(cause instanceof FieldVisitQueuedError ? cause.message : errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  return (
    <VisitPanel step={0} title="Check in at school" busy={busy} checks={checks} actions={
      <View style={[territoryStyles.row, { justifyContent: 'flex-end' }]}>
        <Button title={needsReason ? 'Check in with reason' : 'Check in with GPS'} loading={busy}
          leftIcon={<LocateFixed color={brandColors.white} size={18} />} style={compact ? { flexGrow: 1 } : undefined}
          disabled={needsReason && !reason} onPress={() => checkIn()} />
      </View>
    }>
      <LocationStatus title={needsReason ? 'Location needs confirmation' : 'Confirm your arrival'}
        detail={needsReason ? 'Try GPS again or choose why you can’t verify the location.'
          : 'At the school, allow location access to record your check-in and start the visit.'} />
      {!!error && <Copy tone="warning">{error}</Copy>}
      {needsReason && <>
        <Choice items={locationReasons} value={reason} onChange={value => { if (!busy) setReason(value); }} />
        <Button title="Retry GPS" variant="outline" disabled={busy} onPress={() => checkIn(true)} />
      </>}
    </VisitPanel>
  );
}

function UnplannedSchool({ onOpen }: { onOpen: (id: string) => void }) {
  const { user } = useAuth();
  const [checked, setChecked] = useState<string[]>([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [area, setArea] = useState('');
  const [matches, setMatches] = useState<SchoolMatch[]>([]);
  const [override, setOverride] = useState('');
  const [school, setSchool] = useState<{ id: string; name: string }>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const response = await fieldVisitApi.createSchool({ name: name.trim(), phone, area, create_anyway_reason: override || undefined });
      const account = response?.data?.account || response?.account;
      if (!account?.id) throw new Error('School was not created.');
      setSchool(account);
    } catch (cause: any) {
      const matches = cause?.response?.data?.details?.matches;
      if (cause?.response?.data?.code === 'POSSIBLE_DUPLICATE' && matches?.length) setMatches(matches);
      else setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };

  if (school) return <>
    <FieldHeader title={school.name} context="Unplanned visit" />
    <VisitCheckIn checks={{ checked, onChange: setChecked }} onCheckIn={async (gps, remote_reason) => {
      const response = await fieldVisitApi.checkIn({
        client_key: newClientKey('unplanned'), expected_actor_id: user?.id,
        school_account_id: school.id, school_lat: gps?.lat, school_lng: gps?.lng,
        checkin_lat: gps?.lat, checkin_lng: gps?.lng, gps_accuracy: gps?.accuracy, remote_reason, unplanned: true, planned: false,
      });
      const visitId = response?.data?.id || response?.id;
      if (!visitId) throw new Error('Visit could not be opened.');
      if (checked.length && user?.id) {
        const key = `school-visit:${user.id}`;
        const draft = await loadDraft(visitId, key);
        await saveDraft(visitId, key, { value: { ...draft?.value, checklist: checked } });
      }
      onOpen(visitId);
    }} />
  </>;

  return <>
    <FieldHeader title="Add an unplanned school" context="Field visit" />
    <Section title="School record">
      <Input label="School name" value={name} onChangeText={(text) => { setName(text); setMatches([]); setOverride(''); }} required />
      <Input label="School phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
      <Input label="Village or locality" value={area} onChangeText={setArea} />
      {!!matches.length && <>
        <Copy>Choose an existing school if it matches.</Copy>
        {matches.map((match) => <Button key={match.id} title={[match.name, match.district].filter(Boolean).join(' · ')}
          variant="outline" onPress={() => setSchool(match)} />)}
        <Copy>Reason for a new record</Copy>
        <Choice items={[[ 'Different branch', 'Different branch'], ['New campus', 'New campus'], ['Different school', 'Different school']]}
          value={override} onChange={setOverride} />
      </>}
      {!!error && <Copy tone="error">{error}</Copy>}
      <Button title="Save school and continue" loading={busy} disabled={name.trim().length < 2 || (!!matches.length && !override)}
        onPress={create} />
    </Section>
  </>;
}
