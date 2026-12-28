import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { LocateFixed } from 'lucide-react-native';
import { hasCompleteChecklist, restoreVisitChecks } from '../../content/salesFieldGuide';
import { brandColors } from '../../constants/experienceColors';
import { Button } from '../../components/ui/Button';
import {
  type School,
  VisitPayload,
  errorText,
  newTerritoryKey,
  restoreVisit,
  storeVisit,
  submitVisit,
} from '../../services/territoryService';
import { captureTerritoryLocation } from '../../services/territoryLocation';
import { locationReasons, SchoolVisitForm, type VisitContact } from '../visits/SchoolVisitForm';
import { LocationStatus } from '../visits/VisitPanel';
import { Busy, Choice, Copy, Section, formatTime, territoryStyles } from './territoryUi';

function blankVisit(): VisitPayload {
  return {
    outcome: 'VISITED',
    contact_name: '',
    notes: '',
    next_action: '',
    qualification: {},
    location_note: '',
    gps: null,
    client_key: newTerritoryKey(),
    event_time: '',
    visit_form: {},
  };
}

export function TerritoryVisit({
  user,
  school,
  principal,
  contacts,
  opportunity,
  createsDeal,
  onSaved,
  onStepChange,
  onDone,
  onRoute,
}: {
  onStepChange: () => void;
  onDone: () => void;
  onRoute: () => void;
  createsDeal?: boolean;
  opportunity?: School['opportunity'];
  user: string;
  school: string;
  principal?: string;
  contacts: VisitContact[];
  onSaved: () => void;
}) {
  const [draft, setDraft] = useState(blankVisit);
  const [ready, setReady] = useState(false);
  const [queued, setQueued] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [routeRequired, setRouteRequired] = useState(false);
  const [exceptions, setExceptions] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const storageWrite = useRef(Promise.resolve());
  const saveInProgress = useRef(false);

  useEffect(() => {
    let active = true;
    restoreVisit(user, school)
      .then((saved) => {
        if (!active || !saved) return;
        // Older offline submissions must be reviewed, never silently confirmed.
        const queued = saved.queued && hasCompleteChecklist(saved.payload.visit_form?.checklist);
        let checklist = restoreVisitChecks(saved.payload.visit_form?.checklist ?? saved.checks);
        if (
          !queued &&
          saved.payload.event_time &&
          Date.now() - Date.parse(saved.payload.event_time) > 7 * 86400000
        ) {
          saved.payload = { ...saved.payload, gps: null, location_note: '', event_time: '' };
          checklist = [];
        }
        if (saved.payload.visit_form) {
          setDraft({ ...saved.payload, visit_form: { ...saved.payload.visit_form, checklist } });
        } else {
          const legacy = saved.payload;
          const met = legacy.contact_name && contacts.find((person) => person.full_name === legacy.contact_name);
          const outcome =
            legacy.outcome === 'DEMO_COMPLETED'
              ? 'DEMO'
              : legacy.outcome === 'DM_UNAVAILABLE'
                ? 'NO_MEETING'
                : legacy.outcome === 'NOT_INTERESTED'
                  ? 'DECLINED'
                  : 'MET';
          setDraft({
            ...legacy,
            visit_form: {
              checklist,
              outcome,
              met_contact_id: met ? met.id : undefined,
              reason: outcome === 'NO_MEETING' ? 'UNAVAILABLE' : undefined,
            },
          });
        }
        if (saved.queued && !queued) setError('Review this offline visit and complete its checklist before saving.');
        setQueued(queued);
      })
      .catch((cause) => {
        if (active) setError(errorText(cause));
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
    // The school route remounts this form for another user or school.
  }, [user, school]);

  useEffect(() => {
    if (!ready || queued || busy || (!draft.visit_form?.checklist && !draft.visit_form?.outcome && !draft.gps && !draft.location_note)) return;
    storageWrite.current = storageWrite.current.catch(() => {}).then(() => storeVisit(user, school, draft));
    storageWrite.current.catch(() => {});
  }, [draft, user, school, ready, queued, busy]);

  const patch = (update: Partial<VisitPayload>) => {
    setError('');
    setDraft((current) => ({ ...current, ...update }));
  };
  const locate = async () => {
    setLocating(true);
    setGpsError('');
    try {
      const gps = await captureTerritoryLocation();
      patch({ gps, event_time: gps.captured_at, location_note: '' });
      setExceptions(gps.accuracy == null || gps.accuracy > 50);
    } catch (cause) {
      setGpsError(errorText(cause));
      setExceptions(true);
      onStepChange();
    } finally {
      setLocating(false);
    }
  };
  const save = async () => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (!queued && !draft.location_note && (draft.gps?.accuracy == null || draft.gps.accuracy > 50)) {
        throw new Error('Capture an accurate GPS fix or select a location exception above.');
      }
      await storageWrite.current.catch(() => {});
      const payload = queued ? draft : { ...draft, event_time: draft.event_time || new Date().toISOString() };
      setDraft(payload);
      const state = await submitVisit(user, school, payload);
      setQueued(state === 'queued');
      if (state === 'saved') {
        setDraft(blankVisit());
        setMessage(
          payload.visit_form?.next_visit_date ? 'Visit recorded and next visit scheduled.' : 'Visit recorded.',
        );
        onStepChange();
        onSaved();
      }
    } catch (cause: any) {
      setRouteRequired(cause?.response?.data?.code === 'FIELD_DAY_NOT_STARTED');
      setQueued(false);
      setError(errorText(cause));
    } finally {
      saveInProgress.current = false;
      setBusy(false);
    }
  };

  if (!ready) return <Busy />;
  if (queued)
    return (
      <Section title="Visit pending sync">
        <Copy tone="warning">
          Saved on this device. Retry when connected to record the visit and schedule any next visit.
        </Copy>
        {!!error && <Copy tone="error">{error}</Copy>}
        <Button title="Retry visit sync" loading={busy} onPress={save} />
      </Section>
    );

  if (message)
    return (
      <Section title="Visit saved" tone="mint">
        <Copy tone="success">{message}</Copy>
        <View style={territoryStyles.row}>
          <Button title="Back to school" onPress={onDone} />
          <Button title="View field day" variant="outline" onPress={onRoute} />
          <Button
            title="Record another visit"
            variant="ghost"
            onPress={() => {
              setMessage('');
              setGpsError('');
              setRouteRequired(false);
              setExceptions(false);
            }}
          />
        </View>
      </Section>
    );
  const accurate = draft.gps?.accuracy != null && draft.gps.accuracy <= 50;
  const readyToContinue = accurate || !!draft.location_note;
  const location = {
    ready: readyToContinue,
    capture: (
      <Button title={gpsError || draft.gps ? 'Retry GPS' : 'Capture visit GPS'}
        leftIcon={<LocateFixed size={18} color={brandColors.white} />} loading={locating} onPress={locate} />
    ),
    summary: draft.location_note || `Visit GPS · ±${Math.round(draft.gps?.accuracy || 0)} m`,
    content: (
      <>
        <LocationStatus
          ready={readyToContinue}
          title={draft.location_note || (draft.gps ? draft.gps.accuracy == null ? 'GPS accuracy unavailable'
            : `GPS accuracy ±${Math.round(draft.gps.accuracy)} m` : 'Confirm your location')}
          detail={draft.location_note ? 'This reason will appear on your visit record.'
            : accurate && draft.gps ? `Captured ${formatTime(draft.gps.captured_at)}`
              : 'Use GPS at the school. Aim for accuracy within 50 metres.'}
        />
        {readyToContinue && <Button
          title={draft.gps ? 'Recapture GPS' : 'Capture visit GPS'}
          variant="outline"
          loading={locating}
          onPress={locate}
        />}
        {!!gpsError && <Copy tone="warning">{gpsError}</Copy>}
        {!exceptions && !draft.location_note ? (
          <Button
            title="Can’t verify your location?"
            variant="ghost"
            disabled={locating}
            onPress={() => setExceptions(true)}
          />
        ) : (
          <>
            <Copy>Choose a reason if the location cannot be verified.</Copy>
            <Choice
              items={locationReasons}
              value={draft.location_note}
              onChange={(location_note) => {
                if (locating) return;
                setGpsError('');
                patch({ location_note: location_note === draft.location_note ? '' : location_note });
              }}
            />
          </>
        )}
      </>
    ),
  };
  return (
    <>
      {routeRequired && <Button title="Open field day" onPress={onRoute} />}
      <SchoolVisitForm
        location={location}
        onStepChange={onStepChange}
        createsDeal={createsDeal}
        opportunity={opportunity}
        value={draft.visit_form || {}}
        onChange={(visit_form) => patch({ visit_form })}
        contacts={contacts}
        principal={principal}
        canSchedule
        busy={busy || locating}
        error={error}
        onSave={save}
      />
    </>
  );
}
