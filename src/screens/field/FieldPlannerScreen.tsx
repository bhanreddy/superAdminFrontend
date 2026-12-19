import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { CalendarDays, ChevronRight, Search, Trash2 } from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useTerritory } from '../../contexts/TerritoryContext';
import { fieldVisitApi } from '../../services/fieldVisitService';
import { errorText, territoryApi } from '../../services/territoryService';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { SalesBadge, SalesEmpty, SalesPanel, useSalesLayout } from '../sales/salesUi';
import { Busy, Choice, Copy, Page, formatDay, indiaDate, territoryStyles } from '../territory/territoryUi';
import { VisitDatePicker, visitDateOffset } from '../visits/VisitDatePicker';
import { FieldHeader, FieldNumber } from './fieldUi';

type SchoolOption = {
  id: string;
  name: string;
  locality_raw?: string;
  district_raw?: string;
  phone?: string;
  contact_name?: string;
  contact_phone?: string;
  sales_stage?: string;
  total_students?: number;
};
type Plan = {
  day?: { id: string; status: string; territory_activity?: string };
  stops: {
    id: string;
    school_account_id: string;
    school_name: string;
    status: string;
    area?: string;
    appointment_at?: string;
    research_note?: string;
    priority: string;
  }[];
};
const times = ['09:00', '10:30', '12:00', '14:00', '16:00'].map((time) => [time, time] as const);
const priorities = [
  ['HIGH', 'High'],
  ['MEDIUM', 'Medium'],
  ['LOW', 'Low'],
] as const;

export default function FieldPlannerScreen() {
  const { palette, wide } = useSalesLayout();
  const router = useRouter();
  const { role } = useAuth();
  const { today, refresh } = useTerritory();
  const params = useLocalSearchParams<{ date?: string; school?: string }>();
  const personal = role === 'TERRITORY_SUPER_ADMIN' || !!today?.label;
  const now = indiaDate();
  const latest = visitDateOffset(90, now);
  const [date, setDate] = useState(() =>
    params.date &&
    /^\d{4}-\d\d-\d\d$/.test(params.date) &&
    params.date >= now &&
    params.date <= latest &&
    Number.isFinite(Date.parse(params.date)) &&
    visitDateOffset(0, params.date) === params.date
      ? params.date
      : visitDateOffset(1, now),
  );
  const [plan, setPlan] = useState<Plan>();
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SchoolOption[]>();
  const [selected, setSelected] = useState<SchoolOption>();
  const [duplicateReason, setDuplicateReason] = useState<string>();
  const [studentRange, setStudentRange] = useState('');
  const [searching, setSearching] = useState(false);
  const [priority, setPriority] = useState('MEDIUM');
  const [time, setTime] = useState('10:30');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const planRequest = useRef(0);
  const searchRequest = useRef(0);

  const load = useCallback(async () => {
    const request = ++planRequest.current;
    setLoadError('');
    setPlan(undefined);
    try {
      const res = await fieldVisitApi.getPlan(date);
      if (request === planRequest.current) setPlan(res?.data ?? res);
    } catch (cause) {
      if (request === planRequest.current) setLoadError(errorText(cause));
    }
  }, [date]);
  useEffect(() => {
    void load();
    return () => {
      planRequest.current++;
    };
  }, [load]);

  useEffect(() => {
    if (!params.school) return;
    const request = ++searchRequest.current;
    setSearching(true);
    territoryApi
      .school(params.school)
      .then((school) => {
        if (request !== searchRequest.current) return;
        setSelected({
          id: school.account_id,
          name: school.school_name,
          phone: school.mobile,
          district_raw: school.district,
          locality_raw: school.mandal,
        });
      })
      .catch((cause) => {
        if (request === searchRequest.current) setError(errorText(cause));
      })
      .finally(() => {
        if (request === searchRequest.current) setSearching(false);
      });
    return () => {
      searchRequest.current++;
    };
  }, [params.school]);

  const editSearch = (text: string) => {
    searchRequest.current++;
    setSearching(false);
    setQuery(text);
    setNote('');
    setStudentRange('');
    setDuplicateReason(undefined);
    setResults(undefined);
    setSelected(undefined);
    setError('');
    setMessage('');
  };
  const search = async () => {
    if (query.trim().length < 2 || saving) return;
    const request = ++searchRequest.current;
    setSearching(true);
    setDuplicateReason(undefined);
    setResults(undefined);
    setError('');
    try {
      const res = await fieldVisitApi.searchSchools(query.trim());
      if (request === searchRequest.current) setResults(res?.data ?? res);
    } catch (cause) {
      if (request === searchRequest.current) setError(errorText(cause));
    } finally {
      if (request === searchRequest.current) setSearching(false);
    }
  };

  const create = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await fieldVisitApi.createSchool({
        name: query.trim(),
        create_anyway_reason: duplicateReason || undefined,
        student_range: studentRange.trim() ? studentRange.trim() + '+' : null,
      });
      const school = res?.data?.account ?? res?.account ?? res;
      if (!school?.id) throw new Error('Could not create the school.');
      setSelected(school);
    } catch (cause: any) {
      const matches = cause?.response?.data?.details?.matches;
      if (matches?.length) {
        setDuplicateReason('');
        setResults(
          matches.map((school: SchoolOption & { district?: string }) => ({
            ...school,
            district_raw: school.district,
          })),
        );
      }
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  };
  const stops = plan?.stops ?? [];
  const locked = plan?.day?.status === 'COMPLETED' || (personal && plan?.day?.territory_activity === 'OFFICE');
  const duplicate = selected && stops.some((s) => s.school_account_id === selected.id);

  const update = async (removeId?: string) => {
    if (saving || !plan || locked) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      if (removeId) {
        await fieldVisitApi.removePlanStop(removeId);
        setRemoving('');
        setMessage('Stop removed from the plan.');
      } else if (selected && !duplicate) {
        await fieldVisitApi.addPlanStop({
          date,
          school_account_id: selected.id,
          priority,
          appointment_time: time,
          research_note: note.trim(),
          contact_name: selected.contact_name,
          contact_phone: selected.contact_phone || selected.phone,
        });
        editSearch('');
        setMessage(`${selected.name} added for ${formatDay(date)} at ${time}.`);
      }
      if (personal) void refresh();
      await load();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setSaving(false);
    }
  };
  const changeDay = (day: string) => {
    if (saving || day === date) return;
    setPlan(undefined);
    setDate(day);
    setRemoving('');
    setMessage('');
    setError('');
  };
  const column = wide ? styles.panel : undefined;
  const dayId = plan?.day?.id;
  const schoolInfo = (s: SchoolOption) =>
    [
      s.locality_raw,
      s.district_raw,
      s.contact_name,
      s.sales_stage,
      s.total_students && `${s.total_students} students`,
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <Page>
      <FieldHeader
        title="Plan school visits"
        context={personal ? 'My Territory' : 'Field sales'}
        subtitle={`${formatDay(date)}  ·  ${plan ? stops.length + (stops.length === 1 ? ' stop' : ' stops') : 'Day plan'}  ·  India time`}
      />
      <View style={territoryStyles.row}>
        <Choice
          items={[0, 1, 2].map((offset) => {
            const day = visitDateOffset(offset, now);
            return [day, offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatDay(day)] as const;
          })}
          value={date}
          onChange={changeDay}
        />
        <VisitDatePicker
          label="Choose plan date"
          value={date}
          earliest={now}
          latest={latest}
          onChange={changeDay}
          allowClear={false}
        />
      </View>
      {!!loadError && (
        <SalesPanel title="Couldn’t load this plan">
          <Copy tone="error">{loadError}</Copy>
          <Button title="Retry" onPress={load} />
        </SalesPanel>
      )}
      {!!message && (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.success, { color: palette.ink, backgroundColor: palette.surface }]}
        >
          {message}
        </Text>
      )}
      {locked && (
        <Copy tone="warning">
          This day is closed or reserved for office work. Choose another day to add a stop.
        </Copy>
      )}
      <View style={[styles.columns, wide && styles.wide]}>
        {!locked && (
          <SalesPanel
            title={selected ? 'Set the appointment' : 'Choose a school'}
            style={column}
            description={
              selected
                ? formatDay(date) + ' · India time'
                : personal
                  ? 'Search your assigned schools.'
                  : 'Search before adding a new school.'
            }
          >
            {selected ? (
              <>
                <View style={[styles.selection, { backgroundColor: palette.canvas }]}>
                  <View style={styles.column}>
                    <Copy tone="strong">{selected.name}</Copy>
                    {!!schoolInfo(selected) && <Copy>{schoolInfo(selected)}</Copy>}
                  </View>
                  <Button
                    title="Change"
                    variant="ghost"
                    size="sm"
                    disabled={saving}
                    onPress={() => editSearch('')}
                  />
                </View>
                <View pointerEvents={saving ? 'none' : 'auto'} style={styles.form}>
                  <Copy tone="strong">Time</Copy>
                  <Choice items={times} value={time} onChange={setTime} />
                  <Copy tone="strong">Priority</Copy>
                  <Choice items={priorities} value={priority} onChange={setPriority} />
                  <Input
                    label="Preparation note"
                    accessibilityLabel="Visit research note"
                    value={note}
                    onChangeText={setNote}
                    placeholder="Who to meet or what to discuss"
                    multiline
                    maxLength={500}
                    containerStyle={styles.input}
                  />
                </View>
                {duplicate && (
                  <Copy tone="warning">This school is already on the plan. Choose a different day or school.</Copy>
                )}
                {personal && stops.length > 0 && !duplicate && (
                  <Copy>Changing stops resets the route estimate and budget approval.</Copy>
                )}
                <Button
                  title="Save to plan"
                  loading={saving}
                  disabled={!plan || !!duplicate}
                  onPress={() => update()}
                />
              </>
            ) : (
              <>
                <View style={styles.row}>
                  <Input
                    accessibilityLabel="School name, area, or district"
                    value={query}
                    onChangeText={editSearch}
                    editable={!saving}
                    onSubmitEditing={search}
                    returnKeyType="search"
                    placeholder="Name, area or district"
                    containerStyle={styles.search}
                  />
                  <Button
                    accessibilityLabel="Search"
                    disabled={saving || query.trim().length < 2}
                    loading={searching}
                    onPress={search}
                    icon={<Search size={18} color="#fff" />}
                  />
                </View>
                {searching && <Busy />}
                {results?.length === 0 && <Copy>No matching schools. Try another name or district.</Copy>}
                {results?.map((school) => (
                  <MotionPressable
                    key={school.id}
                    accessibilityRole="button"
                    disabled={saving}
                    onPress={() => {
                      setSelected(school);
                      setError('');
                    }}
                    style={({ hovered, focused }) => [
                      styles.option,
                      {
                        borderColor: palette.line,
                        backgroundColor: hovered || focused ? palette.inset : palette.surface,
                      },
                    ]}
                  >
                    <View style={styles.column}>
                      <Copy tone="strong">{school.name}</Copy>
                      <Copy>{schoolInfo(school)}</Copy>
                    </View>
                    <ChevronRight size={18} color={palette.muted} />
                  </MotionPressable>
                ))}
                {!!results && !personal && (
                  <>
                    {duplicateReason !== undefined && (
                      <>
                        <Copy tone="strong">
                          Choose an existing school above or explain why this one is different.
                        </Copy>
                        <Choice
                          items={[
                            ['Different branch', 'Different branch'],
                            ['New campus', 'New campus'],
                            ['Different school', 'Different school'],
                          ]}
                          value={duplicateReason}
                          onChange={setDuplicateReason}
                        />
                      </>
                    )}
                    <Input
                      label="New school enrolment (optional)"
                      keyboardType="number-pad"
                      placeholder="Minimum student count"
                      value={studentRange}
                      onChangeText={(text) => setStudentRange(text.replace(/[^0-9]/g, ''))}
                      maxLength={6}
                      editable={!saving}
                      containerStyle={styles.input}
                    />
                    <Button
                      title={`Create school “${query.trim()}”`}
                      variant="outline"
                      loading={saving}
                      disabled={duplicateReason === ''}
                      onPress={create}
                    />
                  </>
                )}
              </>
            )}
            {!!error && !removing && <Copy tone="error">{error}</Copy>}
          </SalesPanel>
        )}
        <SalesPanel title="Day plan" description={formatDay(date)} style={column}>
          {!plan ? (
            !loadError && <Busy />
          ) : !stops.length ? (
            <SalesEmpty
              icon={CalendarDays}
              title="No stops planned"
              description={locked ? undefined : 'Select a school to add your first appointment.'}
            />
          ) : (
            stops.map((stop, i) => (
              <View key={stop.id} style={[styles.stop, { borderColor: palette.line }]}>
                <View style={styles.row}>
                  <FieldNumber index={i + 1} done={stop.status === 'COMPLETED'} />
                  <View style={styles.column}>
                    <Copy tone="strong">{stop.school_name}</Copy>
                    <Copy>
                      {[
                        stop.appointment_at
                          ? new Date(stop.appointment_at).toLocaleTimeString('en-IN', {
                              timeZone: 'Asia/Kolkata',
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : 'Time open',
                        stop.area,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Copy>
                    <SalesBadge
                      label={
                        stop.status === 'PLANNED'
                          ? (stop.priority || 'MEDIUM').toLowerCase() + ' priority'
                          : stop.status.toLowerCase().replace(/_/g, ' ')
                      }
                      tone={stop.priority === 'HIGH' ? 'honey' : 'blue'}
                    />
                    {!!stop.research_note && <Copy>{stop.research_note}</Copy>}
                  </View>
                  {!locked && stop.status === 'PLANNED' && (
                    <Button
                      accessibilityLabel={`Remove ${stop.school_name}`}
                      variant="ghost"
                      disabled={saving}
                      icon={<Trash2 size={17} color={palette.action} />}
                      onPress={() => {
                        setRemoving(stop.id);
                        setError('');
                      }}
                    />
                  )}
                </View>
                {removing === stop.id && (
                  <>
                    <Copy>
                      Remove this stop from {formatDay(date)}?{personal ? ' This resets route approval.' : ''}
                    </Copy>
                    <View style={territoryStyles.row}>
                      <Button
                        title="Keep stop"
                        variant="outline"
                        disabled={saving}
                        onPress={() => {
                          setRemoving('');
                          setError('');
                        }}
                      />
                      <Button
                        title="Remove stop"
                        variant="danger"
                        loading={saving}
                        onPress={() => update(stop.id)}
                      />
                    </View>
                    {!!error && <Copy tone="error">{error}</Copy>}
                  </>
                )}
              </View>
            ))
          )}
          {personal && dayId && stops.length > 0 && plan?.day?.territory_activity !== 'OFFICE' && (
            <Button
              title="Review route"
              onPress={() =>
                router.push({ pathname: '/(app)/territory/day/[id]', params: { id: dayId } } as never)
              }
            />
          )}
          <Button
            title={personal ? 'Open field days' : 'Open today’s visits'}
            variant="outline"
            onPress={() =>
              router.push(
                (personal
                  ? { pathname: '/(app)/territory', params: { tab: 'days' } }
                  : '/(app)/field/today') as never,
              )
            }
          />
        </SalesPanel>
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  columns: { gap: 16 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: 4 },
  panel: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  search: { flex: 1, marginBottom: 0 },
  input: { marginBottom: 0 },
  selection: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 14, gap: 6 },
  option: { flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, borderRadius: 12, borderWidth: 1 },
  form: { gap: 12 },
  stop: { gap: 8, paddingVertical: 12, borderTopWidth: 1 },
  success: {
    padding: 14,
    borderRadius: 14,
    fontSize: 14,
    fontWeight: '600',
    borderLeftWidth: 4,
    borderLeftColor: '#36927C',
  },
});
