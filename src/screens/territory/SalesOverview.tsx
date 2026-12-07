import React, { useCallback, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  ArrowRight, CalendarDays, ChevronRight, Clock3, MapPin,
  RefreshCw, Route, School, Target,
} from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { brandColors } from '../../constants/experienceColors';
import { workspaceUi } from '../../constants/layout';
import { useTerritory } from '../../contexts/TerritoryContext';
import type { Today } from '../../services/territoryService';
import { Busy, Copy, Page, Section, formatDay, formatTime, useTerritoryLayout } from './territoryUi';

const labels = {
  OVERDUE: 'Overdue follow-up',
  APPOINTMENT: 'Appointment',
  FIRST_CONTACT: 'Priority A',
};
const icons = { OVERDUE: Clock3, APPOINTMENT: CalendarDays, FIRST_CONTACT: Target };
const number = new Intl.NumberFormat('en-IN');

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

export function SalesOverview({ dashboard = false, onSchools, onDays, onReviewBudgets }: {
  dashboard?: boolean;
  onSchools: (priority?: 'A') => void;
  onDays: () => void;
  onReviewBudgets?: () => void;
}) {
  const { today, loading, error, refresh } = useTerritory();
  const { wide, compact, palette } = useTerritoryLayout();
  const router = useRouter();
  const [showAll, setShowAll] = useState(false);
  const rows = today?.rows ?? [];
  const current = rows[0];
  const campus = today?.campus;
  const verifiedPercent = campus?.schools ? Math.round(100 * campus.verified / campus.schools) : 0;
  const nextDay = today?.next_field_day;
  const target = today?.target;
  const conversions = today?.conversions ?? [];
  const ownProgress = conversions.find((row) => row.rep === today?.label);
  const openSchool = (row: Today['rows'][number]) => router.push({
    pathname: '/(app)/territory/school/[id]',
    params: { id: row.account_id, ...(row.kind === 'FIRST_CONTACT' && { panel: 'outreach' }) },
  } as never);
  const metrics = [
    { title: 'Assigned schools', value: campus?.schools, icon: School, onPress: () => onSchools() },
    { title: 'Priority A to contact', value: today?.workload?.first_contacts, icon: Target, onPress: () => onSchools('A') },
    { title: 'Overdue follow-ups', value: today?.workload?.overdue, icon: Clock3 },
    { title: 'Upcoming appointments', value: today?.workload?.appointments, icon: CalendarDays },
  ];
  const title = dashboard ? 'SchoolIMS sales' : today?.manager ? 'SchoolIMS territories' : 'My Territory';

  return <>
    <MotionSection style={[styles.hero, compact && styles.heroCompact]}>
      <LinearGradient pointerEvents="none" colors={[brandColors.navyDeep, brandColors.navyRaised]}
        start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={styles.heroRow}>
        <View style={styles.heroBody}>
          <View style={styles.dateRow}>
            <CalendarDays color={brandColors.gold} size={16} />
            <Text style={styles.date}>{[today?.label, today?.date && formatDay(today.date)].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text accessibilityRole="header" style={[styles.title, compact && styles.titleCompact]}>{title}</Text>
          {current && <View style={styles.heroTask}>
            <Text style={styles.heroCaption}>{labels[current.kind]}</Text>
            <Text style={styles.heroSchool}>{current.school_name}</Text>
          </View>}
          <View style={styles.actions}>
            <Button title={current ? 'Open next action' : 'Browse schools'} size="sm"
              rightIcon={<ArrowRight size={17} color={brandColors.white} />}
              onPress={() => current ? openSchool(current) : onSchools()} />
            {dashboard && <MotionPressable accessibilityRole="link" onPress={() => router.push('/(app)/console')}
              style={({ focused }) => [styles.workspaceLink, focused && { borderColor: brandColors.gold }]}>
              <Text style={styles.workspaceLabel}>Company dashboard</Text>
              <ChevronRight size={17} color={brandColors.onNavy} />
            </MotionPressable>}
          </View>
        </View>
        {!compact && campus && <View style={styles.heroAside}>
          <MapPin size={22} color={brandColors.gold} />
          <Text style={styles.heroAsideNumber}>{number.format(campus.verified)}<Text style={styles.heroAsideTotal}> / {number.format(campus.schools)}</Text></Text>
          <Text style={styles.heroCaption}>Verified campuses</Text>
        </View>}
      </View>
    </MotionSection>

    {error ? <Section title="Sales dashboard">
      <Copy tone="error">{error}</Copy>
      <Button title="Retry" size="sm" onPress={refresh} />
    </Section> : null}

    <MotionSection index={1} style={[styles.metrics, !wide && styles.metricsWrapped]}>
      {metrics.map(({ title: label, value, icon: Icon, onPress }) => {
        const content = <>
          <View style={[styles.iconTile, { backgroundColor: palette.inset }]}><Icon size={18} color={palette.action} /></View>
          <View>
            <Text style={[styles.metricValue, { color: palette.ink }]}>{value == null ? '—' : number.format(value)}</Text>
            <Text style={[styles.metricLabel, { color: palette.muted }]}>{label}</Text>
          </View>
        </>;
        const style = [styles.metric, !wide && styles.metricHalf, compact && styles.metricCompact,
          { backgroundColor: palette.surface, borderColor: palette.line }];
        return onPress
          ? <MotionPressable key={label} accessibilityRole="button" accessibilityLabel={`${label}, ${value ?? 'loading'}`}
            lift onPress={onPress} style={({ focused }) => [style, focused && { borderColor: palette.action }]}>{content}</MotionPressable>
          : <View key={label} style={style}>{content}</View>;
      })}
    </MotionSection>

    {target != null && conversions.length > 0 && <MotionSection index={2}>
      <Section title="Monthly school conversion target">
        {ownProgress && <Copy tone="strong">Your progress · {ownProgress.won} of {target} schools</Copy>}
        <Copy>Team progress · {conversions.reduce((sum, row) => sum + row.won, 0)} of {target * conversions.length} schools</Copy>
        <View style={[styles.grid, wide && styles.gridWide]}>
          {conversions.map(({ rep, won }) => <View key={rep} style={styles.aside}>
            <View style={styles.readinessHeading}><Copy tone="strong">{rep}{rep === today?.label ? ' · You' : ''}</Copy><Copy>{won} / {target}</Copy></View>
            <View accessibilityRole="progressbar" accessibilityLabel={`${rep}: ${won} of ${target} schools converted`}
              accessibilityValue={{ min: 0, max: target, now: Math.min(won, target) }}
              style={[styles.bar, { backgroundColor: palette.line }]}>
              <View style={[styles.bar, { width: `${Math.min(100, won / target * 100)}%`, backgroundColor: palette.actionFill }]} />
            </View>
          </View>)}
        </View>
        <Copy>Each school counts once when its CRM deal is marked Won.</Copy>
      </Section>
    </MotionSection>}

    <MotionSection index={2} style={[styles.grid, wide && styles.gridWide]}>
      <View style={styles.main}>
        <Section title="Today’s action queue">
          {loading && !today && <Busy />}
          {!loading && !rows.length && !error && <Copy>Priority A contacts, overdue follow-ups, and confirmed appointments will appear here.</Copy>}
          {rows.slice(0, showAll ? rows.length : 6).map((row) => {
            const Icon = icons[row.kind];
            return <MotionPressable accessibilityRole="button" key={row.id ?? row.account_id}
              onPress={() => openSchool(row)}
              style={({ hovered, focused }) => [styles.queueRow, { borderColor: palette.line },
                (hovered || focused) && { backgroundColor: palette.inset }]}>
              <View style={[styles.iconTile, { backgroundColor: palette.inset }]}><Icon size={19} color={palette.action} /></View>
              <View style={styles.queueText}>
                <Text style={[styles.queueLabel, { color: palette.action }]}>{labels[row.kind]}</Text>
                <Text style={[styles.queueName, { color: palette.ink }]} numberOfLines={2}>{row.school_name}</Text>
                <Text style={[styles.detail, { color: palette.muted }]} numberOfLines={2}>
                  {[row.mandal, formatTime(row.at), row.detail].filter(Boolean).join(' · ')}
                </Text>
              </View>
              <ChevronRight size={20} color={palette.muted} />
            </MotionPressable>;
          })}
          {rows.length > 6 && <Button title={showAll ? 'Show fewer actions' : `Show all ${rows.length} actions`}
            size="sm" variant="ghost" onPress={() => setShowAll((value) => !value)} />}
        </Section>
      </View>
      <View style={styles.aside}>
        <Section title="Next field day">
          {nextDay ? <>
            <View style={styles.summary}>
              <View style={[styles.iconTile, { backgroundColor: palette.inset }]}><Route size={19} color={palette.action} /></View>
              <View style={styles.queueText}>
                <Text style={[styles.queueName, { color: palette.ink }]}>{formatDay(nextDay.date)}{nextDay.hub ? ` · ${nextDay.hub}` : ''}</Text>
                <Copy>{nextDay.stops} {nextDay.stops === 1 ? 'stop' : 'stops'} · {nextDay.released ? 'Ready' : 'On hold'}</Copy>
              </View>
            </View>
            <Button title="View route" size="sm" variant="outline" onPress={() => router.push({
              pathname: '/(app)/territory/day/[id]', params: { id: nextDay.id },
            } as never)} />
          </> : <>
            <Copy>{today?.manager ? 'Review the team’s planned visits and office days.' : 'Upcoming field visits will appear here.'}</Copy>
            <Button title="View field days" size="sm" variant="outline" onPress={onDays} />
            {onReviewBudgets && <Button title="Review trip budgets" size="sm" onPress={onReviewBudgets} />}
          </>}
        </Section>
        {campus && <Section title="Campus readiness">
          <View style={styles.readinessHeading}>
            <Copy tone="strong">{campus.verified} verified</Copy>
            <Copy>{verifiedPercent}%</Copy>
          </View>
          <View accessibilityRole="progressbar" accessibilityLabel="Verified campus coverage"
            accessibilityValue={{ min: 0, max: 100, now: verifiedPercent }}
            style={[styles.bar, { backgroundColor: palette.line }]}>
            <View style={[styles.bar, { width: `${verifiedPercent}%`, backgroundColor: palette.actionFill }]} />
          </View>
          <Copy>{campus.candidates} candidate pins · {campus.schools - campus.verified - campus.candidates} need a pin</Copy>
        </Section>}
        <View style={styles.quickActions}>
          <Button title="Refresh" loading={loading && Boolean(today)} variant="ghost" size="sm"
            leftIcon={<RefreshCw size={16} color={palette.action} />} onPress={refresh} />
        </View>
      </View>
    </MotionSection>
  </>;
}

const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden', borderRadius: workspaceUi.cardRadius, padding: 28, backgroundColor: brandColors.navyDeep,
  },
  heroCompact: { padding: 20 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 24 },
  heroBody: { flex: 1, minWidth: 0, gap: 12 },
  title: { fontSize: 39, lineHeight: 46, letterSpacing: -1.4, fontWeight: '700', color: brandColors.onNavy },
  titleCompact: { fontSize: 30, lineHeight: 36, letterSpacing: -0.9 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  date: { color: brandColors.onNavyMuted, fontSize: 13, fontWeight: '600' },
  heroTask: { gap: 4 },
  heroCaption: { color: brandColors.onNavyMuted, fontSize: 13, lineHeight: 19 },
  heroSchool: { color: brandColors.onNavy, fontSize: 17, lineHeight: 23, fontWeight: '600' },
  heroAside: { borderRadius: workspaceUi.cardRadius, backgroundColor: brandColors.navyRaised,
    borderWidth: 1, borderColor: brandColors.navyLine, minWidth: 186, padding: 18, gap: 8 },
  heroAsideNumber: { color: brandColors.onNavy, fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'] },
  heroAsideTotal: { color: brandColors.onNavyMuted, fontSize: 19, fontWeight: '500' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 4 },
  workspaceLink: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10,
    borderWidth: 1, borderColor: 'transparent', borderRadius: workspaceUi.chipRadius, gap: 6 },
  workspaceLabel: { color: brandColors.onNavy, fontWeight: '600', fontSize: 13 },
  metrics: { flexDirection: 'row', gap: 12 },
  metricsWrapped: { flexWrap: 'wrap' },
  metric: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: 14,
    minHeight: 112, justifyContent: 'space-between', gap: 8 },
  metricHalf: { flexBasis: '46%' },
  metricCompact: { minHeight: 102, padding: 12, gap: 6 },
  iconTile: { width: 38, height: 38, borderRadius: workspaceUi.chipRadius, alignItems: 'center', justifyContent: 'center' },
  metricValue: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.7, fontVariant: ['tabular-nums'] },
  metricLabel: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  grid: { gap: 16 },
  gridWide: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 2, minWidth: 0 },
  aside: { flex: 1, gap: 12, minWidth: 0 },
  queueRow: { flexDirection: 'row', alignItems: 'center', minHeight: 64, gap: 12, paddingVertical: 10,
    paddingHorizontal: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderRadius: workspaceUi.chipRadius },
  queueText: { flex: 1, minWidth: 0, gap: 3 },
  queueLabel: { fontSize: 11, lineHeight: 15, fontWeight: '700' },
  queueName: { fontSize: 14, lineHeight: 20, fontWeight: '700' },
  detail: { fontSize: 12, lineHeight: 17 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 4 },
  readinessHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  bar: { height: 7, borderRadius: 8 },
  quickActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
