import { ScanBookAction } from '../../components/media/ScanBookAction';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  ArrowRight, CalendarDays, ChevronRight, CircleCheck, Clock3, MapPin, Search,
  RefreshCw, Route, School, Target,
} from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { getCardTone } from '../../constants/experienceColors';
import { animation, borderRadius, theme } from '../../constants/theme';
import { useTerritory } from '../../contexts/TerritoryContext';
import { useTheme } from '../../contexts/ThemeContext';
import { type Today, territoryApi, errorText } from '../../services/territoryService';
import { workspaceEnabled } from '../../services/salesWorkspace';
import {
  SalesBadge, SalesEmpty, SalesIcon, SalesMetrics, SalesPanel, SalesTabs, salesStyles, useSalesLayout, salesFilledProps,
} from '../sales/salesUi';
import { FieldAction, FieldHeader } from '../field/fieldUi';
import { FounderSalesHero } from './FounderSalesHero';
import { Busy, Copy, Page, formatDay, formatTime } from './territoryUi';

type QueueRow = Today['rows'][number];
type QueueKind = QueueRow['kind'];
type QueueFilter = 'all' | QueueKind;

const queue = {
  OVERDUE: { label: 'Overdue follow-up', icon: Clock3, tone: 'honey', action: 'Open follow-up' },
  APPOINTMENT: { label: 'Upcoming appointment', icon: CalendarDays, tone: 'blue', action: 'View appointment' },
  FIRST_CONTACT: { label: 'Priority A first contact', icon: Target, tone: 'lavender', action: 'Open outreach' },
} as const;
const filters: ReadonlyArray<{ key: QueueFilter; label: string }> = [
  { key: 'all', label: 'All actions' }, { key: 'OVERDUE', label: 'Overdue' },
  { key: 'APPOINTMENT', label: 'Appointments' }, { key: 'FIRST_CONTACT', label: 'First contacts' },
];
const number = new Intl.NumberFormat('en-IN');
const metric = (value?: number) => value == null ? '—' : number.format(value);
const percent = (value: number, total: number) => total > 0 ? Math.max(0, Math.min(100, Math.round(value / total * 100))) : 0;
const pageSize = 6;

export function useRefreshOnReturn(refresh: () => Promise<void>) {
  const focusedBefore = useRef(false);
  useFocusEffect(useCallback(() => {
    if (focusedBefore.current) void refresh();
    focusedBefore.current = true;
  }, [refresh]));
}

export function FounderSalesDashboard() {
  const router = useRouter();
  const { refresh } = useTerritory();
  const { reducedMotion } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  useRefreshOnReturn(refresh);
  return (
    <Page scrollRef={scrollRef}>
      <ScanBookAction />
      <SalesOverview
        dashboard
        onQueueJump={(y) => scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: !reducedMotion })}
        onSchools={(priority) => router.push({
          pathname: '/(app)/territory', params: { tab: 'schools', ...(priority && { priority }) },
        } as never)}
        onDays={() => router.push({ pathname: '/(app)/territory', params: { tab: 'days' } } as never)}
      />
    </Page>
  );
}

export function SalesOverview({ dashboard = false, initialQueue, onSchools, onDays, onReviewBudgets, onQueueJump, navigation }: {
  dashboard?: boolean;
  initialQueue?: string;
  onSchools: (priority?: 'A') => void;
  onDays: () => void;
  onReviewBudgets?: () => void;
  onQueueJump?: (offset: number) => void;
  navigation?: React.ReactNode;
}) {
  const { today, loading, error, refresh } = useTerritory();
  const { wide, compact, isDark, palette } = useSalesLayout();
  const router = useRouter();
  const [filter, setFilter] = useState<QueueFilter>(() => filters.find((f)=>f.key === initialQueue)?.key ?? 'all');
  const [visibleRows, setVisibleRows] = useState(pageSize);
  const queueOffset = useRef(0);
  const queueRef = useRef<View>(null);
  const rows = today?.rows ?? [];
  const current = rows[0];
  const campus = today?.campus;
  const verifiedPercent = campus ? percent(campus.verified, campus.schools) : 0;
  const nextDay = today?.next_field_day;
  const target = today?.target;
  const conversions = today?.conversions ?? [];
  const ownProgress = conversions.find((row) => row.rep === today?.label);
  const teamWon = conversions.reduce((total, row) => total + row.won, 0);
  const workload = today?.workload;
  const totalActions = workload ? workload.overdue + workload.appointments + workload.first_contacts : rows.length;
  const [page, setPage] = useState<{ rows: QueueRow[]; next: number; loading: boolean; error: string }>({
    rows: [], next: 0, loading: false, error: '',
  });
  const request = useRef<AbortController | undefined>(undefined);
  const loadPage = useCallback(async (offset: number) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPage((old) => ({ rows: offset ? old.rows : [], next: offset, loading: true, error: '' }));
    try {
      const response = await territoryApi.today({ kind:filter === 'all' ? undefined : filter, offset }, controller.signal);
      if (controller.signal.aborted) return;
      setPage((old) => {
        const combined = [...old.rows,...response.rows];
        const unique = new Map(combined.map((r)=>[r.kind+'-'+(r.id || r.account_id),r]));
        return {rows:[...unique.values()],next:response.rows.length && unique.size>old.rows.length ? offset+response.rows.length : -1,loading:false,error:''};
      });
    } catch(cause) {
      if (!controller.signal.aborted) setPage((old)=>({...old,loading:false,error:errorText(cause)}));
    }
  }, [filter]);
  useEffect(()=>{
    if (!today) return;
    if (filter === 'all') setPage({rows:today.rows,next:today.rows.length,loading:false,error:''});
    else void loadPage(0);
    return ()=>request.current?.abort();
  },[filter,today,loadPage]);
  const scopedRows = page.rows;
  const scopedTotal = filter === 'all' ? totalActions : ({
    OVERDUE: workload?.overdue, APPOINTMENT: workload?.appointments, FIRST_CONTACT: workload?.first_contacts,
  })[filter] ?? scopedRows.length;
  const selectFilter = (value: QueueFilter) => {
    setFilter(value);
    setVisibleRows(pageSize);
  };
  const jumpToQueue = (value: QueueKind) => {
    selectFilter(value);
    if (Platform.OS === 'web') {
      const element = queueRef.current as unknown as HTMLElement | null;
      element?.focus({ preventScroll: true });
    }
    onQueueJump?.(queueOffset.current);
  };
  const openSchool = (row: QueueRow) => {
    if (workspaceEnabled && row.lead_id && (row.crm_task_id || row.detail === 'SchoolIMS demo')) {
      return router.push({pathname:'/(app)/sales/deal/[id]',params:{id:row.lead_id,tab:row.crm_task_id?'Overview':'Activity',
        ...(row.crm_task_id && {task:row.crm_task_id})}} as never);
    }
    return router.push({
    pathname: '/(app)/territory/school/[id]',
    params: { id: row.account_id, ...(row.kind === 'FIRST_CONTACT' && { panel: 'outreach' }) },
  } as never);
  };
  const fieldDayAction = () => nextDay ? router.push({
    pathname: '/(app)/territory/day/[id]', params: { id: nextDay.id },
  } as never) : onDays();
  const date = [today?.label, today?.date && formatDay(today.date)].filter(Boolean).join(' · ');

  return <>
    {dashboard ? (
      <FounderSalesHero date={date} onCompany={() => router.push('/(app)/console')} next={current && {
        label: queue[current.kind].label, school: current.school_name, icon: queue[current.kind].icon,
        detail: [current.mandal, formatTime(current.at)].filter(Boolean).join(' · '),
        title: queue[current.kind].action, onPress: () => openSchool(current),
      }} />
    ) : (
      <FieldHeader title={today?.manager ? 'SchoolIMS territories' : 'My Territory'} context={date || 'Field sales'}
        subtitle={nextDay ? [nextDay.status === 'ACTIVE' ? 'In progress' : formatDay(nextDay.date), nextDay.hub,
          `${nextDay.stops} ${nextDay.stops === 1 ? 'stop' : 'stops'}`].filter(Boolean).join(' · ') : undefined}
        actions={<>
          <FieldAction icon={Search} title="Find a school" onPress={()=>onSchools()}/>
          {nextDay ? <FieldAction secondary icon={Route} title={nextDay.status === 'ACTIVE' ? 'Resume route' : 'View route'} onPress={fieldDayAction}/> :
            !today?.manager && <FieldAction secondary icon={CalendarDays} title="Plan visits" onPress={()=>router.push('/(app)/field/planner')}/>}
        </>} />
    )}
    {navigation}
    {dashboard && <Button title="Pricing calculator" variant="outline" size="sm" onPress={()=>router.push('/(app)/sales/pricing' as never)}/>}

    {error ? <SalesPanel title="Couldn’t refresh sales" tone="rose">
      <Copy tone="error">{error}</Copy>
      <Button title="Retry" size="sm" loading={loading} onPress={refresh} />
    </SalesPanel> : null}

    <MotionSection index={1}>
      <SalesMetrics neutral columns={dashboard && !wide ? 2 : undefined} items={[
        { label: 'Assigned schools', value: metric(campus?.schools), icon: School, tone: 'blue', onPress: () => onSchools() },
        { label: 'Priority A to contact', value: metric(workload?.first_contacts), icon: Target, tone: 'lavender', onPress: () => jumpToQueue('FIRST_CONTACT') },
        { label: 'Overdue follow-ups', value: metric(workload?.overdue), icon: Clock3, tone: 'honey',
          onPress: onQueueJump ? () => jumpToQueue('OVERDUE') : undefined },
        { label: 'Upcoming appointments', value: metric(workload?.appointments), icon: CalendarDays, tone: 'blue',
          onPress: onQueueJump ? () => jumpToQueue('APPOINTMENT') : undefined },
      ]} />
    </MotionSection>

    <View style={[styles.grid, wide && styles.gridWide]}
      onLayout={onQueueJump ? (event) => { queueOffset.current = event.nativeEvent.layout.y; } : undefined}>
      <MotionSection index={2} style={wide ? styles.main : undefined}>
        <View ref={queueRef} {...(onQueueJump && Platform.OS === 'web'
          ? { tabIndex: -1, role: 'region' as const, 'aria-label': 'Today’s action queue' }
          : {})}>
          <SalesPanel title="Today’s action queue" style={compact && styles.panelCompact}
            description={today ? `${number.format(scopedTotal)} open ${scopedTotal === 1 ? 'action' : 'actions'}` : undefined}
            action={<Button accessibilityLabel="Refresh action queue" loading={loading} variant="outline" size="sm"
              icon={<RefreshCw size={16} color={palette.action} />} onPress={refresh} />}>
            <SalesTabs items={filters} value={filter} onChange={selectFilter} accessibilityLabel="Filter action queue" />
            <MotionSection transitionKey={filter} style={styles.queue}>
              {(loading && !today || page.loading) && <Busy />}
              {!!page.error && <><Copy tone="error">{page.error}</Copy>
                <Button title="Retry queue" size="sm" onPress={()=>void loadPage(page.next)}/></>}
              {!page.loading && !loading && !scopedRows.length && !error && !page.error && <SalesEmpty icon={CircleCheck}
                title="No actions here"
                description={filter === 'all' ? 'New first contacts, overdue follow-ups, and appointments will appear here.' : undefined}
                action={filter === 'all' ? <Button title="Browse schools" variant="outline" size="sm" onPress={() => onSchools()} /> : undefined} />}
              {scopedRows.slice(0, visibleRows).map((row) => {
                const config = queue[row.kind];
                const plannedRevisit = row.detail === 'Planned revisit';
                const label = plannedRevisit ? 'Planned revisit' : config.label;
                const when = plannedRevisit && row.at ? formatDay(row.at.slice(0, 10)) : formatTime(row.at);
                const detail = [row.mandal, when, plannedRevisit ? null : row.detail].filter(Boolean).join(' · ');
                const paint = getCardTone(config.tone, isDark);
                return <MotionPressable key={`${row.kind}-${row.id ?? row.account_id}`} accessibilityRole="button"
                  accessibilityLabel={`${label}, ${row.school_name}${detail ? `, ${detail}` : ''}`} onPress={() => openSchool(row)}
                  hoverColor={palette.inset}
                  style={({ focused }) => [styles.queueRow, { borderColor: focused ? palette.action : palette.line,
                    backgroundColor: focused ? palette.inset : palette.surface }]}>
                  <SalesIcon icon={config.icon} tone={config.tone} />
                  <View style={styles.queueText}>
                    <Text style={[styles.queueKind, { color: paint.accent }]}>{label}</Text>
                    <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{row.school_name}</Text>
                    {detail ? <Text style={[salesStyles.caption, { color: palette.muted }]} numberOfLines={2}>{detail}</Text> : null}
                  </View>
                  <ChevronRight size={18} color={palette.muted} />
                </MotionPressable>;
              })}
            </MotionSection>
            {!page.error && (scopedRows.length>visibleRows || (page.next>0 && page.next<scopedTotal)) &&
              <Button title={`Show more actions · ${Math.min(visibleRows,scopedRows.length)} of ${scopedTotal}`} size="sm"
                variant="outline" loading={page.loading} onPress={()=>{
                  if (visibleRows>=scopedRows.length) void loadPage(page.next);
                  setVisibleRows((v)=>v+pageSize);
                }}/>}
          </SalesPanel>
        </View>
      </MotionSection>
      <MotionSection index={3} style={[styles.aside, wide && styles.asideWide]}>
        <SalesPanel title={nextDay?.status === 'ACTIVE' ? 'Active field day' : 'Next field day'} style={compact && styles.panelCompact}>
          {nextDay ? <View style={styles.summary}>
            <SalesIcon icon={Route} tone="blue" />
            <View style={styles.queueText}>
              <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{formatDay(nextDay.date)}{nextDay.hub ? ` · ${nextDay.hub}` : ''}</Text>
              <Copy>{nextDay.stops} {nextDay.stops === 1 ? 'stop' : 'stops'}</Copy>
            </View>
            <SalesBadge label={nextDay.status === 'ACTIVE' ? 'In progress' : nextDay.released ? 'Ready' : 'On hold'} tone={nextDay.status === 'ACTIVE' ? 'blue' : nextDay.released ? 'mint' : 'honey'} />
          </View> : <Copy>{today?.manager ? 'Review the team’s planned visits and office days.' : 'Upcoming field visits will appear here.'}</Copy>}
          <Button title={nextDay ? 'View route' : 'View field days'} size="sm" variant="outline"
            rightIcon={<ArrowRight size={16} color={palette.action} />} onPress={fieldDayAction} />
          {!dashboard && !today?.manager && nextDay && <Button title="Plan another stop" size="sm" variant="ghost" onPress={()=>router.push({pathname:'/(app)/field/planner',params:{date:nextDay.date}} as never)}/>}
          {onReviewBudgets && <Button {...salesFilledProps} title="Review trip budgets" size="sm" style={salesStyles.heroButton} onPress={onReviewBudgets} />}
        </SalesPanel>
        {campus && <SalesPanel title="Campus readiness" style={compact && styles.panelCompact}>
          <View style={styles.summary}>
            <SalesIcon icon={MapPin} tone="mint" />
            <View style={styles.queueText}>
              <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{metric(campus.verified)} of {metric(campus.schools)} verified</Text>
            </View>
            <SalesBadge label={`${verifiedPercent}%`} tone="mint" />
          </View>
          <SalesProgress value={verifiedPercent} label="Verified campus coverage" />
          <Copy>{metric(campus.candidates)} candidate pins · {metric(campus.schools - campus.verified - campus.candidates)} need a pin</Copy>
        </SalesPanel>}
      </MotionSection>
    </View>

    {target != null && target > 0 && conversions.length > 0 && (
      <MotionSection index={4}>
        <SalesPanel title="Monthly school conversion target" style={compact && styles.panelCompact}
          description={ownProgress ? `${metric(ownProgress.won)} of ${metric(target)} schools converted by you` : `${metric(target)} schools per person`}>
          <View style={[styles.team, { backgroundColor: palette.canvas, borderColor: palette.line }]}>
            <View style={styles.progressHeading}>
              <Copy tone="strong">Team progress</Copy>
              <Copy>{metric(teamWon)} / {metric(target * conversions.length)}</Copy>
            </View>
            <SalesProgress value={percent(teamWon, target * conversions.length)} label="Team conversion progress" tone="lavender" />
          </View>
          <View style={[styles.grid, !compact && styles.repGrid]}>
            {conversions.map(({ rep, won }) => (
              <View key={rep} style={[styles.rep, !compact && styles.repWide, { borderColor: palette.line }]}>
                <View style={styles.progressHeading}><Copy tone="strong">{rep}{rep === today?.label ? ' · You' : ''}</Copy><Copy>{metric(won)} / {metric(target)}</Copy></View>
                <SalesProgress value={percent(won, target)} label={`${rep}: ${won} of ${target} schools converted`} />
              </View>
            ))}
          </View>
          <Copy>Each school counts once when its CRM deal is marked Won.</Copy>
        </SalesPanel>
      </MotionSection>
    )}
  </>;
}

export function SalesProgress({ value, label, tone = 'mint' }: { value: number; label: string; tone?: 'mint' | 'lavender' }) {
  const { isDark, reducedMotion } = useTheme();
  const paint = getCardTone(tone, isDark);
  const progress = useSharedValue(reducedMotion ? value : 0);
  useEffect(() => {
    progress.value = reducedMotion
      ? value
      : withTiming(value, { duration: animation.entrance, easing: Easing.out(Easing.cubic) });
    return () => cancelAnimation(progress);
  }, [progress, reducedMotion, value]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value}%` as `${number}%` }));
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={value} style={[styles.bar, { backgroundColor: paint.border }]}>
      <Animated.View style={[styles.bar, { backgroundColor: paint.accent }, fill]} />
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: theme.spacing.md },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  main: { flex: 2, minWidth: 0 },
  aside: { gap: theme.spacing.md, minWidth: 0 },
  asideWide: { flex: 1, minWidth: 288 },
  panelCompact: { padding: 14, borderRadius: borderRadius.lg, gap: 12 },
  queue: { gap: 7 },
  queueRow: { flexDirection: 'row', alignItems: 'center', minHeight: 74, gap: theme.spacing.sm,
    paddingVertical: 10, paddingHorizontal: 9, borderRadius: borderRadius.sm, borderWidth: 1 },
  queueText: { flex: 1, minWidth: 0, gap: 2 },
  queueKind: { ...theme.typography.caption, fontSize: 12, fontWeight: '700', lineHeight: 16 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  team: { borderRadius: borderRadius.sm, borderWidth: 1, padding: 12, gap: 8 },
  rep: { minWidth: 0, gap: 8, borderWidth: 1, borderRadius: borderRadius.sm, padding: 12 },
  repGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
  repWide: { flexGrow: 1, flexBasis: 160 },
  progressHeading: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 8 },
  bar: { height: 7, borderRadius: borderRadius.full, overflow: 'hidden' },
});
