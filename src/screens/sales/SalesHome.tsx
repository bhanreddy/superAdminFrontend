import React, { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import {
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  ChevronRight,
  Clock3,
  Flag,
  LayoutGrid,
} from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useCluster } from '../../contexts/ClusterContext';
import { useTerritory } from '../../contexts/TerritoryContext';
import { ScanBookAction } from '../../components/media/ScanBookAction';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { Button } from '../../components/ui/Button';
import { theme, workspaceUi } from '../../constants/theme';
import { fieldVisitApi } from '../../services/fieldVisitService';
import { label, money, salesApi, type Pipeline } from '../../services/salesWorkspace';
import { DashboardHeader } from '../dashboard/DashboardHeader';
import { ResourceStatus, useDashboardPalette } from '../dashboard/DashboardPrimitives';
import { WorkspaceDirectory } from '../dashboard/WorkspaceDirectory';
import { useDashboardResource } from '../dashboard/useDashboardData';
import { formatDay, formatTime, Copy } from '../territory/territoryUi';
import { useRefreshOnReturn, SalesProgress } from '../territory/SalesOverview';
import { SalesMetrics, SalesPanel, SalesBadge } from './salesUi';
import { salesWorkspaces } from './salesWorkspaces';

const queues = [
  ['open', 'Open opportunities', BriefcaseBusiness, 'blue'],
  ['overdue', 'Overdue follow-ups', Clock3, 'crimson'],
  ['today', 'Due today', CalendarDays, 'mint'],
  ['attention', 'Needs attention', Flag, 'honey'],
] as const;

export default function SalesHome() {
  const { user, role } = useAuth();
  const { selectedCluster } = useCluster();
  const scope = ['sales', user?.id, role, selectedCluster?.cluster_id].join(':');
  return <SalesSession key={scope} scope={scope} />;
}

async function openDeals() {
  const data = await salesApi.list({ view: 'open' });
  if (!Array.isArray(data?.rows) || !data.permissions || queues.some(([k]) => !Number.isFinite(data[k])))
    throw new Error('Incomplete opportunity totals');
  return data;
}

function SalesSession({ scope }: { scope: string }) {
  const { role, can, currentAdmin, internalUser, isFounder } = useAuth();
  const router = useRouter();
  const p = useDashboardPalette();
  const { width } = useWindowDimensions();
  const [measured, measure] = useState(0);
  const gutter = width < 600 ? workspaceUi.phoneGutter : workspaceUi.pageGutter;
  const available =
    measured || width - 2 * gutter - (width >= theme.layout.mobileBreakpoint ? theme.layout.sidebarWidth : 0);
  const [tab, setTab] = useState('Workspaces');
  const territory = useTerritory();
  useRefreshOnReturn(territory.refresh);
  const personal = role === 'TERRITORY_SUPER_ADMIN' || !!territory.today?.label;
  const manager = role === 'SALES_MANAGER';
  const entries = useMemo(() => salesWorkspaces(role, can, personal), [role, can, personal]);
  const pipeline = useDashboardResource(scope, openDeals);
  const d = pipeline.data;
  const go = useCallback((route: string) => router.push(route as never), [router]);
  const [revision, bump] = useState(0);
  const refresh = () => {
    bump((n) => n + 1);
    void pipeline.reload();
    void territory.refresh();
  };
  const action = personal
    ? () => go('/(app)/territory?tab=schools')
    : d?.permissions.capture
    ? () => go('/(app)/sales/pipeline?create=1')
    : undefined;
  const header = (
    <View style={{ gap: available < 600 ? 12 : 16 }}>
      <DashboardHeader
        width={available}
        fullName={internalUser?.full_name || currentAdmin?.full_name}
        identity={personal ? 'Field sales' : manager ? 'Team sales' : 'SchoolIMS sales'}
        refreshing={pipeline.loading && !!d}
        onRefresh={refresh}
        onAdd={action}
        actionLabel={personal ? 'Find a school' : 'New opportunity'}
      />
      {isFounder && (
        <>
          <Button
            title="Company dashboard"
            variant="outline"
            size="sm"
            style={{ alignSelf: 'flex-start' }}
            onPress={() => go('/(app)/console')}
          />
          <ScanBookAction />
        </>
      )}
      <MotionSection index={1}>
        <SalesMetrics
          neutral
          items={queues.map(([key, title, icon, tone]) => ({
            label: key === 'overdue' && available < 440 ? 'Overdue' : title,
            value: d?.[key] ?? '—',
            tone,
            icon,
            onPress: () => go('/(app)/sales/pipeline?view=' + key),
          }))}
        />
      </MotionSection>
      {pipeline.error && (
        <ResourceStatus resource={pipeline} label="sales totals">
          <View />
        </ResourceStatus>
      )}
    </View>
  );
  const tabs = (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {['Workspaces', 'Overview'].map((name) => {
        const Icon = name === 'Workspaces' ? LayoutGrid : BarChart3;
        const selected = tab === name;
        const color = selected ? p.action : p.muted;
        return (
          <MotionPressable
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => setTab(name)}
            style={[styles.tab, { borderBottomColor: selected ? p.action : 'transparent' }]}
          >
            <Icon size={17} color={color} />
            <Text style={[styles.label, { color }]}>{name}</Text>
            {name === 'Workspaces' && <SalesBadge label={String(entries.length)} tone="crimson" />}
          </MotionPressable>
        );
      })}
    </View>
  );
  const scrollProps = {
    contentContainerStyle: { paddingTop: available < 600 ? 12 : 20, paddingBottom: 48 },
    keyboardShouldPersistTaps: 'handled' as const,
    refreshControl: (
      <RefreshControl refreshing={pipeline.loading && !!d} onRefresh={refresh} tintColor={p.action} />
    ),
  };
  return (
    <View style={{ flex: 1, paddingHorizontal: gutter, backgroundColor: p.canvas }}>
      <View style={styles.body} onLayout={(e) => measure(e.nativeEvent.layout.width)}>
        {tab === 'Workspaces' ? (
          <WorkspaceDirectory
            scope={scope}
            width={available}
            entries={entries}
            header={header}
            tabs={tabs}
            scrollProps={scrollProps}
            onNavigate={go}
          />
        ) : (
          <ScrollView {...scrollProps}>
            {header}
            {tabs}
            <SalesOverview
              key={scope + ':' + revision}
              data={d}
              wide={available >= 900}
              personal={personal}
              go={go}
            />
          </ScrollView>
        )}
      </View>
    </View>
  );
}

function SalesOverview({
  data,
  wide,
  personal,
  go,
}: {
  data: Pipeline | null;
  wide: boolean;
  personal: boolean;
  go: (route: string) => void;
}) {
  const p = useDashboardPalette();
  const { today, error, refresh: refreshTerritory } = useTerritory();
  const { role } = useAuth();
  const performance = useDashboardResource('month', () => salesApi.performance('month'));
  const callbacks = useDashboardResource('callbacks', () => salesApi.callbacks());
  const visits = useDashboardResource('visits', async () => {
    if (personal) return [];
    const result = await fieldVisitApi.today();
    const rows = (result?.data ?? result)?.visits;
    if (!Array.isArray(rows)) throw new Error('Missing field visits');
    return rows.filter((v) => v.status === 'PLANNED');
  });
  const day = today?.next_field_day;
  function row(name: string, detail: string | number, href: string) {
    return (
      <MotionPressable
        key={href}
        accessibilityRole="button"
        onPress={() => go('/(app)/' + href)}
        style={({ focused, hovered }) => [
          styles.row,
          { borderColor: p.line, backgroundColor: focused || hovered ? p.inset : p.surface },
        ]}
      >
        <Text style={[styles.label, { color: p.ink, flex: 1 }]}>{name}</Text>
        <Text style={{ color: p.muted, flexShrink: 1 }}>{detail}</Text>
        <ChevronRight size={16} color={p.muted} />
      </MotionPressable>
    );
  }
  return (
    <View style={[styles.grid, wide && { flexDirection: 'row' }]}>
      <View style={styles.stack}>
        <SalesPanel
          title="Today’s priorities"
          description={role === 'SALES_MANAGER' ? 'Your team and your deals' : undefined}
        >
          {data?.rows
            .filter((r) => r.attention || (r.due_at && new Date(r.due_at) < new Date(Date.now() + 86400000)))
            .slice(0, 4)
            .map((r) => row(r.name, r.attention || formatTime(r.due_at), 'sales/deal/' + r.id))}
          {data?.permissions.review && row('Pricing exceptions', data.quotes, 'sales/pipeline?view=quotes')}
          {row('Scheduled demos', data?.demos ?? '—', 'sales/pipeline?view=demos')}
          {row('Quotes expiring within 3 days', data?.expiring ?? '—', 'sales/pipeline?view=expiring')}
          {row('Requests under review', data?.reviews ?? '—', 'sales/pipeline?view=reviews')}
          {data?.permissions.review_losses &&
            row('Team reviews', data.team_reviews ?? '—', 'sales/approvals')}
          {row('Onboarding in progress or failed', data?.failed ?? '—', 'sales/pipeline?view=failed')}
        </SalesPanel>
        <SalesPanel title="Field work">
          {personal ? (
            error ? (
              <Button title="Retry territory" variant="outline" onPress={refreshTerritory} />
            ) : (
              <>
                {row(
                  day?.hub || 'Next field day',
                  day ? formatDay(day.date) + ' · ' + day.stops + ' stops' : 'View days',
                  day ? 'territory/day/' + day.id : 'territory?tab=days'
                )}
                {row(
                  'Upcoming appointments',
                  today?.workload?.appointments ?? '—',
                  'territory?queue=APPOINTMENT'
                )}
                {row(
                  'Priority A first contacts',
                  today?.workload?.first_contacts ?? '—',
                  'territory?queue=FIRST_CONTACT'
                )}
              </>
            )
          ) : (
            <ResourceStatus label="planned visits" resource={visits}>
              {row('Visits remaining today', visits.data?.length ?? '—', 'field/today')}
              {visits.data
                ?.slice(0, 3)
                .map((v) =>
                  row(v.school_name || 'School visit', formatTime(v.appointment_at), 'field/visit/' + v.id)
                )}
            </ResourceStatus>
          )}
          <ResourceStatus label="field follow-ups" resource={callbacks}>
            {row('Unlinked field follow-ups', callbacks.data?.[0]?.total ?? 0, 'sales/pipeline?callbacks=1')}
          </ResourceStatus>
        </SalesPanel>
      </View>
      <View style={styles.stack}>
        <SalesPanel title="Monthly progress">
          <ResourceStatus label="performance" resource={performance}>
            {performance.data?.team.map((rep) => {
              const goal = rep.goals.wins;
              const wins = rep.actual.wins ?? 0;
              return (
                <View key={rep.id} style={{ gap: 6 }}>
                  {row(
                    rep.name,
                    goal ? wins + ' / ' + goal + ' wins' : wins + ' wins',
                    'sales/pipeline?view=won&owner=' + rep.owner_id
                  )}
                  {!!goal && (
                    <SalesProgress
                      value={Math.min(100, Math.round((wins * 100) / goal))}
                      label={rep.name + ' wins'}
                    />
                  )}
                </View>
              );
            })}
            <Button
              title="View all targets"
              variant="outline"
              size="sm"
              onPress={() => go('/(app)/sales/performance')}
            />
            {performance.data?.forecast.map((f) => (
              <View key={f.confidence + f.currency}>
                {row(
                  label(f.confidence) + ' · ' + f.deals + ' deals',
                  money(f.amount, f.currency),
                  'sales/pipeline?view=forecast&confidence=' + f.confidence
                )}
              </View>
            ))}
            {!performance.data?.forecast.length && <Copy>No forecasted decisions this month.</Copy>}
          </ResourceStatus>
        </SalesPanel>
        <SalesPanel
          title="Open pipeline"
          description={Object.entries(data?.value ?? {})
            .map(([currency, n]) => money(n, currency))
            .join(' · ')}
        >
          {Object.entries(data?.stages ?? {}).map(([stage, count]) =>
            row(label(stage), count, 'sales/pipeline?stage=' + stage)
          )}
          {data?.open === 0 && <Copy>No open opportunities.</Copy>}
        </SalesPanel>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, width: '100%', alignSelf: 'center', maxWidth: 1480, minWidth: 0 },
  tabs: { marginTop: 10, flexDirection: 'row', gap: 18 },
  tab: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: 2 },
  label: { fontSize: 14, fontWeight: '600', lineHeight: 20 },
  grid: { marginTop: 16, gap: 16, alignItems: 'stretch' },
  stack: { flexBasis: 'auto', flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 16 },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
});
