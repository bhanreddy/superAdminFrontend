import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BarChart3, ChevronRight, ClipboardList, Clock3, Flag, Layers, Radio, Target } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { getCardTone } from '../../constants/experienceColors';
import { borderRadius, theme } from '../../constants/theme';
import { useAuth } from '../../contexts/AuthContext';
import { useSalesCommand } from '../../hooks/useSalesCommand';
import { crmService } from '../../services/crmService';
import { normalizeSalesFilters } from '../../services/salesCommandQuery';
import type { SalesMetric, SalesOpportunityPage, SalesPeriod } from '../../types/crm';
import { SchoolImsPricingCalculator } from '../sales/SchoolImsPricingCalculator';
import {
  SalesBadge, SalesEmpty, SalesHero, SalesIcon, SalesMetrics, SalesPanel, SalesTabs, salesStyles, useSalesLayout,
} from '../sales/salesUi';
import { Busy, Copy } from '../territory/territoryUi';

const CURRENT_METRICS = [
  ['open_pipeline', 'Open pipeline', 'blue'], ['due_today', 'Due today', 'honey'],
  ['overdue', 'Overdue follow-ups', 'rose'], ['founder_attention', 'Founder attention', 'honey'],
  ['active_pilots', 'Active pilots', 'lavender'], ['intake_backlog', 'Intake backlog', 'honey'],
] as const;
const PERIOD_METRICS = [
  ['new_leads', 'New leads', 'blue'], ['contacted', 'Became contacted', 'blue'],
  ['qualified', 'Became qualified', 'blue'], ['demo_scheduled', 'Demos booked', 'lavender'],
  ['demo_completed', 'Demos completed', 'blue'], ['proposals_sent', 'Proposals sent', 'lavender'],
  ['wins', 'Wins', 'mint'], ['losses', 'Losses', 'rose'],
  ['cohort_conversion', 'Cohort conversion', 'mint'], ['new_prospects', 'School prospects added', 'blue'],
] as const;
const PERIODS: ReadonlyArray<{ key: SalesPeriod; label: string }> = [
  { key: 'today', label: 'Today' }, { key: 'week', label: 'This week' }, { key: 'month', label: 'This month' },
];
const COHORT_STEPS = [
  ['cohort_size', 'Created'], ['contacted', 'Contacted'], ['qualified', 'Qualified'],
  ['demo_completed', 'Demo completed'], ['proposal_sent', 'Proposal sent'], ['pilot_started', 'Pilot started'], ['won', 'Won'],
] as const;
const AGING_BUCKETS = [
  ['0_2', '0–2 days'], ['3_7', '3–7 days'], ['8_14', '8–14 days'],
  ['15_30', '15–30 days'], ['31_plus', '31+ days'], ['unknown', 'Unknown age'],
] as const;
const count = new Intl.NumberFormat('en-IN');
const humanize = (value: string) => value.replace(/_/g, ' ').toLowerCase().replace(/^./, (letter) => letter.toUpperCase());

function displayValue(metric?: SalesMetric): string {
  if (!metric || metric.value == null) return '—';
  if (metric.unit === 'ratio') return `${Math.round(metric.value * 1000) / 10}%`;
  return count.format(metric.value);
}

export function SalesMetricList({ metric, period, timezone, label, stage }: {
  metric: string; period: string; timezone: string; label: string; stage?: string;
}) {
  const { palette } = useSalesLayout();
  const router = useRouter();
  const request = useRef(0);
  const [rows, setRows] = useState<SalesOpportunityPage['rows']>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [total, setTotal] = useState<number | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (next?: string) => {
    const version = ++request.current;
    setLoading(true);
    setError(null);
    if (!next) { setRows([]); setCursor(null); setTotal(null); setStale(false); }
    try {
      const filters = normalizeSalesFilters({ period: period as SalesPeriod, timezone, metric, stage });
      if (next) filters.cursor = next;
      const page = await crmService.salesOpportunities(filters);
      if (version !== request.current) return;
      setRows((current) => next ? [...current, ...page.rows] : page.rows);
      setCursor(page.page.next_cursor);
      setTotal(page.page.total);
      setStale(Boolean(page.updated_since_dashboard_refresh));
    } catch (err: any) {
      if (version === request.current) setError(err?.response?.data?.error || 'These records could not be loaded.');
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, [metric, period, timezone, stage]);

  useEffect(() => {
    void load();
    return () => { request.current++; };
  }, [load]);

  const renderRow = useCallback(({ item }: { item: SalesOpportunityPage['rows'][number] }) => <RecordRow
    title={item.name || item.organization || 'Untitled record'}
    subtitle={[item.pipeline_stage_code, item.outcome].flatMap((value) => value ? [humanize(value)] : []).join(' · ')}
    badge={item.entity_type === 'account' ? 'School prospect' : 'Lead'}
    onPress={() => router.push((item.entity_type === 'account' ? `/(app)/console/school-prospects/${item.id}` :
      `/(app)/console/lead/${item.enquiry_id || item.id}`) as never)} />,
  [router]);

  return <FlatList data={rows} keyExtractor={(item) => `${item.entity_type}-${item.id}`} renderItem={renderRow}
    style={{ backgroundColor: palette.canvas }} contentContainerStyle={styles.content}
    initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7}
    ListHeaderComponent={<View style={styles.stack}>
      <SalesHero title={label || humanize(metric)} icon={ClipboardList} context="Sales Command"
        subtitle={total == null ? undefined : `${count.format(total)} matching records`} />
      {stale && <Copy tone="warning">Updated since the dashboard refresh.</Copy>}
      {error && <Copy tone="error">{error}</Copy>}
    </View>}
    ListEmptyComponent={loading ? <Busy /> : !error ? <SalesEmpty icon={ClipboardList} title="No records match this metric" /> : null}
    ListFooterComponent={cursor || error ? <Button title={error ? 'Retry' : 'Load more'} variant="outline" loading={loading}
      onPress={() => load(cursor || undefined)} /> : null} />;
}

export default function SalesCommandScreen() {
  const { palette, wide, isDark } = useSalesLayout();
  const router = useRouter();
  const params = useLocalSearchParams<{ period?: string }>();
  const { user } = useAuth();
  const initial = params.period === 'today' || params.period === 'week' || params.period === 'month' ? params.period : 'month';
  const command = useSalesCommand(user?.id || null, { period: initial });
  const summary = command.summary;
  const attention = summary?.attention_preview ?? [];
  const attribution = summary?.attribution;
  const stages = Object.entries(summary?.current_stage || {});
  const maxOccupancy = Math.max(1, ...stages.map(([, entry]) => entry.value ?? 0));

  const openMetric = (id: string, label: string, stage?: string) => router.push({
    pathname: '/(app)/console/enquiries', params: { metric: id, period: command.period, timezone: command.timezone, label, stage: stage || '' },
  } as never);
  const metricTiles = (entries: ReadonlyArray<(typeof CURRENT_METRICS)[number] | (typeof PERIOD_METRICS)[number]>) =>
    entries.map(([id, label, tone]) => {
      const item = summary?.metrics[id];
      const drilldown = item?.drilldown;
      return { label, tone, value: displayValue(item), detail: item?.basis,
        onPress: drilldown ? () => openMetric(drilldown.metric, label) : undefined };
    });

  return <ScrollView style={{ backgroundColor: palette.canvas }} contentContainerStyle={styles.content}>
    <SalesHero title="Sales Command" icon={BarChart3} context={summary?.scope_label}
      subtitle="Prioritize follow-ups, review the pipeline, and track school conversions."
      action={{ label: 'Open enquiries', onPress: () => router.push('/(app)/console/enquiries') }} />
    <SchoolImsPricingCalculator />
    {command.error ? <SalesPanel title="Sales Command needs a refresh" tone="rose">
      <Copy tone="error">{command.error}</Copy><Button title="Retry" size="sm" variant="outline" onPress={command.refresh} />
    </SalesPanel> : null}
    {!summary && command.loading ? <Busy /> : null}
    {summary && <>
      <View style={[styles.split, wide && styles.splitWide]}>
        <SalesPanel title="Founder attention" tone="honey" style={wide ? styles.flex : undefined}>
          {attention.length ? attention.map((item) => <RecordRow key={item.entity_key}
            title={item.name || item.organization || 'Untitled record'}
            subtitle={item.reasons.map((reason) => humanize(reason.code)).join(' · ')}
            badge={`Severity ${item.severity}`} urgent
            onPress={() => router.push((item.entity_type === 'account' ? `/(app)/console/school-prospects/${item.id}` :
              `/(app)/console/lead/${item.id}`) as never)} />) : <SalesEmpty icon={Flag} title="No attention items in this scope" />}
        </SalesPanel>
        <SalesPanel title="Pipeline now" description="Current workload and open records" style={wide ? styles.flex : undefined}>
          <SalesMetrics items={metricTiles(CURRENT_METRICS)} columns={2} />
        </SalesPanel>
      </View>
    </>}
    <SalesPanel title="Activity by period" description="Compare events across the selected reporting window." tone="blue">
      <SalesTabs items={PERIODS} value={command.period} onChange={command.setPeriod} accessibilityLabel="Reporting period" />
      {command.loading ? <Busy /> : summary ? <SalesMetrics items={metricTiles(PERIOD_METRICS)} /> : null}
      {command.updatedAt ? <Copy>Updated {new Date(command.updatedAt).toLocaleString('en-IN', { timeZone: command.timezone })}</Copy> : null}
    </SalesPanel>
    {summary && <>
      <SalesPanel title="Open stage occupancy" description="Current distribution of open opportunities by stage.">
        <View style={styles.stageList}>
          {stages.map(([code, item]) => {
            const content = <BarRow label={humanize(code)} value={item.value} maximum={maxOccupancy} tone="blue" />;
            return item.drilldown ? <MotionPressable key={code} accessibilityRole="button"
              accessibilityLabel={`${humanize(code)} occupancy, ${displayValue(item)}`} onPress={() => openMetric('current_stage', `${humanize(code)} now`, code)}
              hoverColor={palette.inset}
              style={({ focused }) => [styles.stageLink, focused && { backgroundColor: palette.inset }]}>
              <View style={styles.flex}>{content}</View><ChevronRight size={18} color={palette.action} />
            </MotionPressable> : <View key={code} style={styles.stageLink}>{content}</View>;
          })}
        </View>
      </SalesPanel>
      <SalesPanel title="Campaign attribution" description="View the first or latest recorded touch for the same leads." tone="lavender">
        <SalesTabs items={[{ key: 'first', label: 'First touch', icon: Radio }, { key: 'latest', label: 'Latest touch' }]}
          value={command.attributionModel} onChange={command.setAttributionModel} accessibilityLabel="Campaign attribution model" />
        {command.loading ? <Busy /> : attribution ? <>
          <SalesMetrics items={[
            { label: 'Qualified link opens', value: attribution.qualified_opens, detail: `${attribution.raw_opens} raw opens`, tone: 'blue' },
            { label: 'Campaign leads', value: attribution.campaign_leads, tone: 'blue' },
            { label: 'Demo requests', value: attribution.demo_requests, tone: 'lavender' },
            { label: 'Demos booked', value: attribution.booked_demos, tone: 'lavender' },
            { label: 'Demos completed', value: attribution.completed_demos, tone: 'mint' },
            { label: 'Campaign wins', value: attribution.wins, tone: 'mint' },
            { label: 'Campaign losses', value: attribution.losses, tone: 'rose' },
          ]} />
          <Copy>External conversion coverage · {attribution.external_conversion_coverage}</Copy>
        </> : <Copy>Campaign attribution is unavailable for this scope.</Copy>}
      </SalesPanel>
      <SalesAnalysis key={`${command.period}-${command.timezone}`} period={command.period} timezone={command.timezone} />
      {Boolean(summary.meta.coverage?.warnings?.length) && <SalesPanel title="Data coverage" tone="honey">
        {summary.meta.coverage?.warnings?.map((warning, index) => <Text key={`${index}-${warning}`}
          style={[salesStyles.caption, { color: getCardTone('honey', isDark).accent }]}>{warning}</Text>)}
      </SalesPanel>}
    </>}
  </ScrollView>;
}

function SalesAnalysis({ period, timezone }: { period: SalesPeriod; timezone: string }) {
  const { wide } = useSalesLayout();
  const [funnel, setFunnel] = useState<Record<string, number> | null>(null);
  const [buckets, setBuckets] = useState<Array<{ bucket: string; count: number }> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const filters = normalizeSalesFilters({ period, timezone });
      const [funnelBody, agingBody] = await Promise.all([crmService.salesFunnel(filters), crmService.salesAging(filters)]);
      setFunnel(funnelBody.funnel || null);
      setBuckets(agingBody.buckets || []);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Funnel and aging could not be loaded.');
    } finally { setLoading(false); }
  };
  return <>
    <SalesPanel title="Funnel and stage aging" description="Review how the selected cohort progresses and how long open records spend in stage."
      action={<Button title="Load cohort funnel and aging" variant="outline" size="sm" loading={loading} onPress={load} />}>
      {error && <Copy tone="error">{error}</Copy>}
    </SalesPanel>
    {(funnel || buckets) && <View style={[styles.split, wide && styles.splitWide]}>
      {funnel && <SalesPanel title="Creation cohort through evaluation" tone="blue" style={wide ? styles.flex : undefined}>
        {COHORT_STEPS.map(([key, label]) => <BarRow key={key} label={label} value={funnel[key]} maximum={funnel.cohort_size}
          tone={key === 'won' ? 'mint' : 'blue'} />)}
        <Copy>{funnel.won_without_pilot ?? '—'} won without a pilot. Leads may skip stages.</Copy>
      </SalesPanel>}
      {buckets && <SalesPanel title="Current stage age" tone="honey" style={wide ? styles.flex : undefined}>
        {AGING_BUCKETS.map(([key, label]) => <BarRow key={key} label={label} value={buckets.find((row) => row.bucket === key)?.count ?? 0}
          maximum={Math.max(1, ...buckets.map((row) => row.count))} tone={key === 'unknown' ? 'slate' : 'honey'} />)}
      </SalesPanel>}
    </View>}
  </>;
}

function BarRow({ label, value, maximum, tone }: { label: string; value?: number | null; maximum: number; tone: 'blue' | 'mint' | 'honey' | 'slate' }) {
  const { palette, isDark } = useSalesLayout();
  const paint = getCardTone(tone, isDark);
  const width = value == null || !maximum ? 0 : Math.min(100, (value / maximum) * 100);
  return <View style={styles.barRow}>
    <View style={styles.barHeading}>
      <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{label}</Text>
      <Text style={[salesStyles.metricLabel, { color: paint.accent }]}>{value == null ? '—' : count.format(value)}</Text>
    </View>
    <View style={[styles.bar, { backgroundColor: paint.border }]}><View style={[styles.bar, { width: `${width}%`, backgroundColor: paint.accent }]} /></View>
  </View>;
}

function RecordRow({ title, subtitle, badge, urgent = false, onPress }: {
  title: string; subtitle: string; badge: string; urgent?: boolean; onPress: () => void;
}) {
  const { palette } = useSalesLayout();
  return <MotionPressable accessibilityRole="button" accessibilityLabel={[title, badge, subtitle].filter(Boolean).join(', ')} onPress={onPress}
    hoverColor={palette.inset}
    style={({ focused }) => [styles.record, { backgroundColor: focused ? palette.inset : palette.surface,
      borderColor: focused ? palette.action : palette.line }]}>
    <SalesIcon icon={urgent ? Clock3 : Layers} tone={urgent ? 'honey' : 'blue'} />
    <View style={styles.recordCopy}>
      <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{title}</Text>
      {subtitle ? <Text style={[salesStyles.caption, { color: palette.muted }]}>{subtitle}</Text> : null}
      <SalesBadge label={badge} tone={urgent ? 'honey' : 'blue'} />
    </View>
    <ChevronRight size={18} color={palette.action} />
  </MotionPressable>;
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing['4xl'], gap: theme.spacing.md },
  stack: { gap: theme.spacing.sm },
  split: { gap: theme.spacing.md },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1, minWidth: 0 },
  record: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, padding: theme.spacing.sm,
    borderWidth: 1, borderRadius: borderRadius.md, minHeight: 56 },
  recordCopy: { flex: 1, minWidth: 0, gap: theme.spacing.xs },
  stageList: { gap: theme.spacing.xs },
  stageLink: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 48,
    padding: theme.spacing.xs, borderRadius: borderRadius.sm },
  barRow: { flexGrow: 1, gap: theme.spacing.xs },
  barHeading: { flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm },
  bar: { height: 7, borderRadius: borderRadius.full },
});
