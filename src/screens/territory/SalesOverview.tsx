import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowRight, CalendarDays, ChevronRight, CircleCheck, Clock3, LayoutDashboard, MapPin,
  RefreshCw, Route, School, Target,
} from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { getCardTone, salesColors } from '../../constants/experienceColors';
import { borderRadius, theme } from '../../constants/theme';
import { useTerritory } from '../../contexts/TerritoryContext';
import type { Today } from '../../services/territoryService';
import {
  SalesBadge, SalesEmpty, SalesHero, SalesIcon, SalesMetrics, SalesPanel, SalesTabs, salesStyles, useSalesLayout, salesFilledProps,
} from '../sales/salesUi';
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
  useRefreshOnReturn(refresh);
  return <Page>
    <SalesOverview dashboard
      onSchools={(priority) => router.push({ pathname: '/(app)/territory', params: { tab: 'schools', priority } } as never)}
      onDays={() => router.push({ pathname: '/(app)/territory', params: { tab: 'days' } } as never)} />
  </Page>;
}

export function SalesOverview({ dashboard = false, onSchools, onDays, onReviewBudgets, navigation }: {
  dashboard?: boolean;
  onSchools: (priority?: 'A') => void;
  onDays: () => void;
  onReviewBudgets?: () => void;
  navigation?: React.ReactNode;
}) {
  const { today, loading, error, refresh } = useTerritory();
  const { wide, palette } = useSalesLayout();
  const router = useRouter();
  const [filter, setFilter] = useState<QueueFilter>('all');
  const [visibleRows, setVisibleRows] = useState(pageSize);
  const rows = today?.rows ?? [];
  const current = rows[0];
  const campus = today?.campus;
  const verifiedPercent = campus?.schools ? Math.round(100 * campus.verified / campus.schools) : 0;
  const nextDay = today?.next_field_day;
  const target = today?.target;
  const conversions = today?.conversions ?? [];
  const ownProgress = conversions.find((row) => row.rep === today?.label);
  const workload = today?.workload;
  const totalActions = workload ? workload.overdue + workload.appointments + workload.first_contacts : rows.length;
  const scopedRows = filter === 'all' ? rows : rows.filter((row) => row.kind === filter);
  const scopedTotal = filter === 'all' ? totalActions : ({
    OVERDUE: workload?.overdue, APPOINTMENT: workload?.appointments, FIRST_CONTACT: workload?.first_contacts,
  })[filter] ?? scopedRows.length;
  const selectFilter = (value: QueueFilter) => { setFilter(value); setVisibleRows(pageSize); };
  const openSchool = (row: QueueRow) => router.push({
    pathname: '/(app)/territory/school/[id]',
    params: { id: row.account_id, ...(row.kind === 'FIRST_CONTACT' && { panel: 'outreach' }) },
  } as never);
  const fieldDayAction = () => nextDay ? router.push({
    pathname: '/(app)/territory/day/[id]', params: { id: nextDay.id },
  } as never) : onDays();
  const title = dashboard ? 'SchoolIMS sales' : today?.manager ? 'SchoolIMS territories' : 'My Territory';
  const date = [today?.label, today?.date && formatDay(today.date)].filter(Boolean).join(' · ');

  return <>
    <SalesHero title={title} icon={LayoutDashboard} context={date || undefined}
      subtitle="Follow-ups, school visits, and territory coverage"
      action={dashboard ? { label: 'Company dashboard', onPress: () => router.push('/(app)/console') } : undefined}>
      {current && <View style={styles.focus}>
        <SalesBadge label={queue[current.kind].label} tone={queue[current.kind].tone} />
        <Text style={styles.focusName}>{current.school_name}</Text>
        <Button {...salesFilledProps} title={queue[current.kind].action} size="sm" style={salesStyles.heroButton}
          rightIcon={<ArrowRight size={16} color={salesColors.heroInk} />} onPress={() => openSchool(current)} />
      </View>}
    </SalesHero>
    {navigation}

    {error ? <SalesPanel title="Sales dashboard" tone="rose">
      <Copy tone="error">{error}</Copy>
      <Button title="Retry" size="sm" onPress={refresh} />
    </SalesPanel> : null}

    <SalesMetrics items={[
      { label: 'Assigned schools', value: metric(campus?.schools), icon: School, tone: 'blue', onPress: () => onSchools() },
      { label: 'Priority A to contact', value: metric(workload?.first_contacts), icon: Target, tone: 'lavender', onPress: () => onSchools('A') },
      { label: 'Overdue follow-ups', value: metric(workload?.overdue), icon: Clock3, tone: 'honey' },
      { label: 'Upcoming appointments', value: metric(workload?.appointments), icon: CalendarDays, tone: 'blue' },
    ]} />

    <View style={[styles.grid, wide && styles.gridWide]}>
      <View style={wide ? styles.main : undefined}>
        <SalesPanel title="Today’s action queue" description={today ? `${number.format(totalActions)} open ${totalActions === 1 ? 'action' : 'actions'}` : undefined}
          action={<Button title="Refresh" loading={loading && Boolean(today)} variant="ghost" size="sm"
            leftIcon={<RefreshCw size={16} color={palette.action} />} onPress={refresh} />}>
          <SalesTabs items={filters} value={filter} onChange={selectFilter} accessibilityLabel="Filter action queue" />
          {loading && !today ? <Busy /> : null}
          {!loading && !scopedRows.length && !error && <SalesEmpty icon={scopedTotal ? Clock3 : CircleCheck}
            title={scopedTotal ? 'No matching actions in this preview' : 'No actions here'}
            description={scopedTotal ? 'The queue shows the 60 highest-priority actions.' :
              filter === 'all' ? 'New first contacts, overdue follow-ups, and appointments will appear here.' : undefined}
            action={filter === 'all' ? <Button title="Browse schools" variant="outline" size="sm" onPress={() => onSchools()} /> : undefined} />}
          <View>
            {scopedRows.slice(0, visibleRows).map((row) => {
              const config = queue[row.kind];
              const detail = [row.mandal, formatTime(row.at), row.detail].filter(Boolean).join(' · ');
              return <MotionPressable key={`${row.kind}-${row.id ?? row.account_id}`} accessibilityRole="button"
                accessibilityLabel={`${config.label}, ${row.school_name}${detail ? `, ${detail}` : ''}`} onPress={() => openSchool(row)}
                style={({ hovered, focused }) => [styles.queueRow, { borderColor: palette.line },
                  (hovered || focused) && { backgroundColor: palette.inset }]}>
                <SalesIcon icon={config.icon} tone={config.tone} />
                <View style={styles.queueText}>
                  <SalesBadge label={config.label} tone={config.tone} />
                  <Text style={[salesStyles.metricLabel, { color: palette.ink }]} numberOfLines={2}>{row.school_name}</Text>
                  {detail ? <Text style={[salesStyles.caption, { color: palette.muted }]} numberOfLines={2}>{detail}</Text> : null}
                </View>
                <ChevronRight size={20} color={palette.muted} />
              </MotionPressable>;
            })}
          </View>
          {scopedRows.length > visibleRows && <Button title="Show more actions" size="sm" variant="outline"
            onPress={() => setVisibleRows((value) => value + pageSize)} />}
          {scopedRows.length > 0 && scopedRows.length < scopedTotal && <Copy>Showing {scopedRows.length} of {scopedTotal} in the queue preview.</Copy>}
        </SalesPanel>
      </View>
      <View style={[styles.aside, wide && styles.asideWide]}>
        <SalesPanel title="Next field day" tone="blue">
          {nextDay ? <View style={styles.summary}>
            <SalesIcon icon={Route} tone="blue" />
            <View style={styles.queueText}>
              <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{formatDay(nextDay.date)}{nextDay.hub ? ` · ${nextDay.hub}` : ''}</Text>
              <Copy>{nextDay.stops} {nextDay.stops === 1 ? 'stop' : 'stops'}</Copy>
              <SalesBadge label={nextDay.released ? 'Ready' : 'On hold'} tone={nextDay.released ? 'mint' : 'honey'} />
            </View>
          </View> : <Copy>{today?.manager ? 'Review the team’s planned visits and office days.' : 'Upcoming field visits will appear here.'}</Copy>}
          <Button title={nextDay ? 'View route' : 'View field days'} size="sm" variant="outline" onPress={fieldDayAction} />
          {onReviewBudgets && <Button {...salesFilledProps} title="Review trip budgets" size="sm" style={salesStyles.heroButton} onPress={onReviewBudgets} />}
        </SalesPanel>
        {campus && <SalesPanel title="Campus readiness" tone="mint">
          <View style={styles.summary}>
            <SalesIcon icon={MapPin} tone="mint" />
            <View style={styles.queueText}><Copy tone="strong">{metric(campus.verified)} of {metric(campus.schools)} campuses verified</Copy></View>
            <SalesBadge label={`${verifiedPercent}%`} tone="mint" />
          </View>
          <SalesProgress value={verifiedPercent} label="Verified campus coverage" />
          <Copy>{metric(campus.candidates)} candidate pins · {metric(campus.schools - campus.verified - campus.candidates)} need a pin</Copy>
        </SalesPanel>}
      </View>
    </View>

    {target != null && target > 0 && conversions.length > 0 && <SalesPanel title="Monthly school conversion target" tone="mint"
      description={ownProgress ? `You have converted ${ownProgress.won} of ${target} schools this month.` : `${target} schools per person this month.`}>
      <View style={[styles.grid, wide && styles.gridWide]}>
        {conversions.map(({ rep, won }) => <View key={rep} style={[styles.aside, wide && styles.asideWide]}>
          <View style={styles.progressHeading}><Copy tone="strong">{rep}</Copy><Copy>{won} / {target}</Copy></View>
          <SalesProgress value={Math.min(100, Math.round(won / target * 100))} label={`${rep}: ${won} of ${target} schools converted`} />
        </View>)}
      </View>
    </SalesPanel>}
  </>;
}

function SalesProgress({ value, label }: { value: number; label: string }) {
  const { isDark } = useSalesLayout();
  const paint = getCardTone('mint', isDark);
  return <View accessibilityRole="progressbar" accessibilityLabel={label}
    accessibilityValue={{ min: 0, max: 100, now: value }} style={[styles.bar, { backgroundColor: paint.border }]}>
    <View style={[styles.bar, { width: `${value}%`, backgroundColor: paint.accent }]} />
  </View>;
}

const styles = StyleSheet.create({
  focus: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: theme.spacing.sm,
    backgroundColor: salesColors.heroInset, borderRadius: borderRadius.lg, padding: theme.spacing.sm },
  focusName: { ...theme.typography.body, fontWeight: '700', color: salesColors.heroInk, flexGrow: 1, flexShrink: 1 },
  grid: { gap: theme.spacing.md },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  main: { flex: 2, minWidth: 0 },
  aside: { gap: theme.spacing.md, minWidth: 0 },
  asideWide: { flex: 1, minWidth: 260 },
  queueRow: { flexDirection: 'row', alignItems: 'center', minHeight: 72, gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm, paddingHorizontal: theme.spacing.xs, borderTopWidth: StyleSheet.hairlineWidth },
  queueText: { flex: 1, minWidth: 0, gap: theme.spacing.xs },
  summary: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  progressHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm },
  bar: { height: 8, borderRadius: borderRadius.full },
});
