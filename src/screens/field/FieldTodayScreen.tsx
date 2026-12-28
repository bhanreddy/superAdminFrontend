import React, { useCallback, useRef, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  CalendarDays,
  CheckCircle2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Plus,
  RefreshCw,
  Route,
  Target,
} from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { fieldVisitApi, FieldVisitQueuedError, newClientKey, syncQueue } from '../../services/fieldVisitService';
import { errorText, whatsappNumber } from '../../services/territoryService';
import { SalesBadge, SalesEmpty, SalesMetrics, SalesPanel, useSalesLayout } from '../sales/salesUi';
import {
  Busy,
  Choice,
  Copy,
  formatDay,
  indiaDate,
  territoryStyles,
  useTerritoryPageStyle,
} from '../territory/territoryUi';
import { SalesProgress } from '../territory/SalesOverview';
import { FieldAction, FieldHeader, FieldNumber } from './fieldUi';

type Visit = {
  id: string;
  school_name?: string;
  school_locality?: string;
  district_raw?: string;
  city_raw?: string;
  contact_phone?: string;
  school_phone?: string;
  status: string;
  visit_outcome?: string;
  planned?: boolean;
  unplanned?: boolean;
  research_note?: string;
  notes?: string;
  priority?: string;
  appointment_at?: string;
  route_distance_km?: number;
  straight_distance_km?: number;
};
type Summary = {
  day?: { status: string; started_at?: string; ended_at?: string };
  visits: Visit[];
  totals: { distance_km: number; visited: number; qualified: number; demos: number; followups_breached: number };
};
const skipReasons = [
  'School cancelled before arrival',
  'Rescheduled before arrival',
  'Traffic / Time Limit',
  'Other',
].map((reason) => [reason, reason] as const);
const clock = (time?: string) =>
  time &&
  new Date(time).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' });
const checkedIn = (visit: Visit) => ['CHECKED_IN', 'IN_PROGRESS'].includes(visit.status);
const pendingVisit = (visit: Visit) => checkedIn(visit) || visit.status === 'PLANNED';

async function getQuickLocation(
  timeoutMs = 2500,
): Promise<{ lat: number; lng: number; accuracy: number | null } | null> {
  if (typeof navigator === 'undefined' || !(navigator as any)?.geolocation) return null;
  return new Promise((resolve) => {
    let resolved = false;
    const timer = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    }, timeoutMs);

    try {
      (navigator as any).geolocation.getCurrentPosition(
        (pos: any) => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            resolve({
              lat: pos.coords?.latitude,
              lng: pos.coords?.longitude,
              accuracy: pos.coords?.accuracy ?? null,
            });
          }
        },
        () => {
          if (!resolved) {
            resolved = true;
            clearTimeout(timer);
            resolve(null);
          }
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60000 },
      );
    } catch {
      resolve(null);
    }
  });
}

export default function FieldTodayScreen() {
  return <FieldDay />;
}

export function FieldDay({ routeOnly = false }: { routeOnly?: boolean }) {
  const { palette, wide } = useSalesLayout();
  const pageStyle = useTerritoryPageStyle();
  const router = useRouter();
  const [data, setData] = useState<Summary>();
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [action, setAction] = useState('');
  const [ending, setEnding] = useState(false);
  const [filter, setFilter] = useState('all');
  const latest = useRef(0);
  const load = useCallback(async () => {
    const request = ++latest.current;
    setLoading(true);
    try {
      if (!routeOnly) {
        const synced = await syncQueue();
        if (request === latest.current) setPending(synced.pending);
      }
      const res = await fieldVisitApi.today();
      if (request !== latest.current) return;
      setData(res?.data ?? res);
      setLoadError('');
    } catch (cause) {
      if (request === latest.current) setLoadError(errorText(cause));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [routeOnly]);
  useFocusEffect(
    useCallback(() => {
      void load();
      return () => {
        latest.current++;
      };
    }, [load]),
  );

  const visits = data?.visits ?? [];
  const open = visits.filter(pendingVisit);
  const next = open.find(checkedIn) ?? open[0];
  const total = visits.filter((v) => v.status !== 'SKIPPED').length;
  const completed = visits.filter((v) => v.status === 'COMPLETED').length;
  const active = data?.day?.status === 'ACTIVE';
  const finished = data?.day?.status === 'COMPLETED';
  const t = data?.totals;
  const planner = () =>
    router.push({ pathname: '/(app)/field/planner', params: finished ? {} : { date: indiaDate() } } as never);
  const visit = (id: string) => router.push(`/(app)/field/visit/${id}` as never);
  const refresh = () => {
    setError('');
    void load();
  };
  const run = async (kind: 'start' | 'end' | 'reopen') => {
    if (action || loading) return;
    setAction(kind);
    setError('');
    try {
      if (kind === 'reopen') await fieldVisitApi.reopenDay();
      else {
        const gps = await getQuickLocation();
        const coords = { lat: gps?.lat, lng: gps?.lng };
        if (kind === 'start') await fieldVisitApi.startDay({ ...coords, client_key: newClientKey('day') });
        else await fieldVisitApi.endDay(coords);
      }
      setEnding(false);
      await load();
    } catch (cause) {
      if (cause instanceof FieldVisitQueuedError) setPending((value) => value + 1);
      setError(errorText(cause));
    } finally {
      setAction('');
    }
  };
  const dayTime = clock(finished ? data?.day?.ended_at : data?.day?.started_at);
  const busy = !!action || loading;
  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={pageStyle}
      refreshControl={
        <RefreshControl refreshing={loading && !!data} onRefresh={refresh} tintColor={palette.action} />
      }
    >
      <FieldHeader
        title={routeOnly ? 'Today’s route' : 'Today’s field visits'}
        context={formatDay(indiaDate())}
        subtitle={
          data ? `${completed} of ${total} visits completed  ·  ${t?.distance_km ?? 0} km recorded` : undefined
        }
        actions={
          <>
            {routeOnly ? (
              <FieldAction
                title="Today’s visits"
                icon={CalendarDays}
                onPress={() => router.push('/(app)/field/today' as never)}
              />
            ) : (
              <FieldAction
                title="View route"
                icon={Route}
                onPress={() => router.push('/(app)/field/route' as never)}
              />
            )}
            <FieldAction title="Planner" icon={CalendarDays} secondary onPress={planner} />
          </>
        }
      />
      {loading && !data && <Busy />}
      {(!!loadError || !!pending) && (
        <SalesPanel title={loadError ? 'Couldn’t refresh visits' : 'Pending sync'}>
          {!!loadError && (
            <Copy tone="error">
              {loadError}
              {data ? ' Showing the last available plan.' : ''}
            </Copy>
          )}
          {!!pending && (
            <Copy tone="warning">
              {pending} {pending === 1 ? 'change is' : 'changes are'} still on this device. Retry when connected.
            </Copy>
          )}
          <Button title="Retry" loading={loading} variant="outline" onPress={refresh} />
        </SalesPanel>
      )}
      {!routeOnly && t && (
        <SalesMetrics
          items={[
            { label: 'Visits completed', value: completed, icon: CheckCircle2, tone: 'mint' },
            { label: 'Qualified leads', value: t.qualified, icon: Target, tone: 'blue' },
            { label: 'Demos', value: t.demos, icon: CalendarDays, tone: 'lavender' },
            {
              label: 'Overdue follow-ups',
              value: t.followups_breached,
              icon: Phone,
              tone: 'honey',
              onPress: () => router.push('/(app)/sales/pipeline?callbacks=1' as never),
            },
          ]}
        />
      )}
      {data && (
        <View style={[styles.columns, wide && !routeOnly && styles.wide]}>
          {!routeOnly && (
            <SalesPanel
              title={finished ? 'Field day complete' : active ? 'Day in progress' : 'Start your field day'}
              description={dayTime ? `${finished ? 'Ended' : 'Started'} at ${dayTime} IST` : undefined}
              style={wide ? styles.summary : undefined}
            >
              {total > 0 && (
                <>
                  <SalesProgress label="Visits completed" value={Math.round((completed / total) * 100)} />
                  <Copy>
                    {completed} completed · {open.length} remaining · {visits.length - total} skipped
                  </Copy>
                </>
              )}
              {finished ? (
                <>
                  <Button title="Plan tomorrow" onPress={planner} />
                  <Button
                    title="Reopen field day"
                    variant="outline"
                    disabled={busy}
                    loading={action === 'reopen'}
                    onPress={() => run('reopen')}
                  />
                </>
              ) : !active ? (
                <>
                  <Copy>
                    {next
                      ? `First stop · ${next.school_name || 'School visit'}`
                      : 'Start the day to add an unplanned visit, or choose schools in the planner.'}
                  </Copy>
                  <Button
                    title="Start field day"
                    disabled={busy || pending > 0}
                    loading={action === 'start'}
                    onPress={() => run('start')}
                  />
                </>
              ) : ending ? (
                <>
                  <Copy tone="strong">Close today’s field day?</Copy>
                  <Copy>
                    {open.length ? `${open.length} visits remain unfinished. ` : ''}You can reopen the day to
                    resume visits.
                  </Copy>
                  <Button
                    title="Confirm close"
                    loading={action === 'end'}
                    disabled={busy}
                    onPress={() => run('end')}
                  />
                  <Button
                    title="Keep day open"
                    variant="outline"
                    disabled={busy}
                    onPress={() => {
                      setEnding(false);
                      setError('');
                    }}
                  />
                </>
              ) : (
                <>
                  {next ? (
                    <View style={[styles.focus, { backgroundColor: palette.canvas }]}>
                      <Text style={[styles.kicker, { color: palette.action }]}>
                        {checkedIn(next) ? 'CHECKED IN' : 'NEXT STOP'}
                      </Text>
                      <Text style={[styles.name, { color: palette.ink }]}>
                        {next.school_name || 'School visit'}
                      </Text>
                      <Copy>
                        {[clock(next.appointment_at), next.school_locality, next.district_raw]
                          .filter(Boolean)
                          .join(' · ')}
                      </Copy>
                      <Button
                        title={checkedIn(next) ? 'Resume visit' : 'Open visit'}
                        onPress={() => visit(next.id)}
                      />
                    </View>
                  ) : (
                    <Copy>{total ? 'All visits finished.' : 'No more visits planned for today.'}</Copy>
                  )}
                  <Button
                    title="Add unplanned visit"
                    variant="outline"
                    leftIcon={<Plus size={17} color={palette.action} />}
                    onPress={() => visit('new')}
                  />
                  <Button
                    title="Close field day"
                    variant={next ? 'ghost' : 'primary'}
                    disabled={busy}
                    onPress={() => setEnding(true)}
                  />
                </>
              )}
              {!!error && <Copy tone="error">{error}</Copy>}
            </SalesPanel>
          )}
          <SalesPanel
            title={routeOnly ? 'Route stops' : 'Visit list'}
            style={wide && !routeOnly ? styles.list : undefined}
            action={
              <Button
                accessibilityLabel="Refresh visits"
                variant="outline"
                icon={<RefreshCw size={16} color={palette.action} />}
                loading={loading}
                onPress={refresh}
              />
            }
          >
            {visits.length ? (
              <>
                <Choice
                  items={[
                    ['all', `All · ${visits.length}`],
                    ['open', `Open · ${open.length}`],
                    ['done', `Visited · ${completed}`],
                  ]}
                  value={filter}
                  onChange={setFilter}
                />
                {visits.map((item, index) => {
                  if (
                    (filter === 'open' && !pendingVisit(item)) ||
                    (filter === 'done' && item.status !== 'COMPLETED')
                  )
                    return null;
                  return (
                    <VisitRow
                      key={item.id}
                      item={item}
                      number={index + 1}
                      current={item === next}
                      onOpen={() => visit(item.id)}
                      onChanged={load}
                      canSkip={!routeOnly && !finished}
                    />
                  );
                })}
                {((filter === 'open' && !open.length) || (filter === 'done' && !completed)) && (
                  <Copy>No visits in this view.</Copy>
                )}
              </>
            ) : (
              <SalesEmpty
                icon={MapPin}
                title="No stops planned"
                description="Choose a school and time to start your route."
                action={<Button title="Open planner" variant="outline" onPress={planner} />}
              />
            )}
          </SalesPanel>
        </View>
      )}
    </ScrollView>
  );
}

function VisitRow({
  item,
  number,
  current,
  onOpen,
  canSkip,
  onChanged,
}: {
  item: Visit;
  number: number;
  current: boolean;
  onOpen: () => void;
  canSkip: boolean;
  onChanged: () => Promise<void>;
}) {
  const { palette } = useSalesLayout();
  const [skipping, setSkipping] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const done = item.status === 'COMPLETED';
  const skipped = item.status === 'SKIPPED';
  const phone = item.contact_phone || item.school_phone;
  const mobile = phone && whatsappNumber(phone);
  const place = [item.school_locality, item.city_raw, item.district_raw].filter(Boolean).join(', ');
  const distance = item.route_distance_km ?? item.straight_distance_km;
  const info = [clock(item.appointment_at), place, distance != null && `${distance} km`]
    .filter(Boolean)
    .join(' · ');
  const launch = (url: string) => Linking.openURL(url).catch((cause) => setError(errorText(cause)));
  const skip = async () => {
    setBusy(true);
    try {
      await fieldVisitApi.skipVisit(item.id, reason);
      setSkipping(false);
      setError('');
      await onChanged();
    } catch (cause) {
      setError(errorText(cause));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={[styles.stop, { borderTopColor: palette.line }]}>
      <View style={styles.row}>
        <FieldNumber index={number} done={done} current={current} />
        <View style={styles.school}>
          <Text style={[styles.name, { color: palette.ink }]}>{item.school_name || 'School visit'}</Text>
          {!!info && <Copy>{info}</Copy>}
        </View>
      </View>
      <View style={territoryStyles.row}>
        <SalesBadge
          label={done ? 'Visited' : skipped ? 'Skipped' : checkedIn(item) ? 'Checked in' : 'Planned'}
          tone={done ? 'mint' : skipped ? 'slate' : checkedIn(item) ? 'honey' : 'blue'}
        />
        {item.unplanned && <SalesBadge label="Unplanned" tone="lavender" />}
        {item.priority === 'HIGH' && <SalesBadge label="High priority" tone="honey" />}
        {!!item.visit_outcome && <Copy>{item.visit_outcome.toLowerCase().replace(/_/g, ' ')}</Copy>}
      </View>
      {!!item.research_note && <Copy>{item.research_note}</Copy>}
      {skipped && !!item.notes && <Copy>{item.notes}</Copy>}
      {skipping ? (
        <>
          <Copy tone="strong">Why are you skipping this stop?</Copy>
          <Copy>Skip only if you didn’t go to the school. If you went but couldn’t meet anyone, open the visit and choose No meeting.</Copy>
          <Choice items={skipReasons} value={reason} onChange={setReason} />
          <View style={territoryStyles.row}>
            <Button
              title="Cancel"
              variant="outline"
              disabled={busy}
              onPress={() => {
                setSkipping(false);
                setError('');
              }}
            />
            <Button title="Confirm skip" loading={busy} disabled={!reason} onPress={skip} />
          </View>
        </>
      ) : (
        <View style={territoryStyles.row}>
          <Button
            title={done || skipped ? 'View details' : checkedIn(item) ? 'Resume visit' : 'Open visit'}
            size="sm"
            variant={current ? 'primary' : 'outline'}
            onPress={onOpen}
          />
          {!!item.school_name && (
            <Button
              title="Directions"
              size="sm"
              variant="outline"
              leftIcon={<Navigation size={15} color={palette.action} />}
              onPress={() =>
                launch(
                  `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent([item.school_name, place].filter(Boolean).join(', '))}`,
                )
              }
            />
          )}
          {phone && (
            <Button
              accessibilityLabel="Call school"
              icon={<Phone size={17} color={palette.action} />}
              size="sm"
              variant="outline"
              onPress={() => launch('tel:' + phone)}
            />
          )}
          {mobile && (
            <Button
              accessibilityLabel="Open WhatsApp chat"
              icon={<MessageCircle size={17} color={palette.action} />}
              size="sm"
              variant="outline"
              onPress={() => launch('https://wa.me/' + mobile)}
            />
          )}
          {item.status === 'PLANNED' && canSkip && (
            <Button title="Skip" size="sm" variant="ghost" onPress={() => setSkipping(true)} />
          )}
        </View>
      )}
      {!!error && <Copy tone="error">{error}</Copy>}
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { gap: 16 },
  wide: { flexDirection: 'row', alignItems: 'flex-start' },
  list: { flex: 1.8, minWidth: 0 },
  summary: { flex: 1, minWidth: 280 },
  focus: { padding: 16, gap: 8, borderRadius: 15 },
  kicker: { fontWeight: '700', fontSize: 11, letterSpacing: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  school: { flex: 1, minWidth: 0 },
  name: { fontSize: 17, lineHeight: 23, fontWeight: '700', letterSpacing: -0.3 },
  stop: { borderTopWidth: 1, paddingTop: 15, gap: 10 },
});
