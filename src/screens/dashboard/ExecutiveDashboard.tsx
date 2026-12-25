import { ScanBookAction } from '../../components/media/ScanBookAction';
import React, { useCallback, useMemo, useState } from 'react';
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { BarChart3, LayoutGrid } from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useFounderAuth } from '../../hooks/useFounderAuth';
import { useCluster } from '../../contexts/ClusterContext';
import { PERMISSIONS } from '../../constants/rbac';
import { borderRadius, theme, workspaceUi } from '../../constants/theme';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import {
  FinancialPulse,
  SpendComposition,
  BillingContext,
} from './DashboardFinance';
import { SchoolPortfolio } from './SchoolPortfolio';
import {
  ReviewQueue,
  NetworkOverview,
  DashboardLaunchpad,
} from './DashboardOperations';
import { DashboardHeader } from './DashboardHeader';
import { WorkspaceDirectory } from './WorkspaceDirectory';
import { useDashboardData } from './useDashboardData';
import {
  ds,
  Panel,
  ResourceStatus,
  useDashboardPalette,
} from './DashboardPrimitives';
import { CollectionsChart } from './CollectionsChart';
import { type FinancePeriod } from './dashboardModel';
import { dashboardWorkspaces } from './dashboardWorkspaces';

export default function ExecutiveDashboard() {
  const { user, currentAdmin, founder } = useAuth();
  const { selectedCluster } = useCluster();
  const scope = `${
    user?.id || founder?.id || currentAdmin?.id || 'signed-in'
  }:${selectedCluster?.cluster_id || 'default'}`;
  return <ExecutiveWorkspace key={scope} scope={scope} />;
}

function ExecutiveWorkspace({ scope }: { scope: string }) {
  const p = useDashboardPalette();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const gutter = width < 600 ? workspaceUi.phoneGutter : workspaceUi.pageGutter;
  const available =
    measured ||
    width -
      gutter * 2 -
      (width >= theme.layout.mobileBreakpoint ? theme.layout.sidebarWidth : 0);
  const phone = available < 600;
  const wide = available >= 960;
  const { can, currentAdmin, founder, user } = useAuth();
  const { canApproveReject } = useFounderAuth();
  const [tab, setTab] = useState<'Workspaces' | 'Overview'>('Workspaces');
  const [period, setPeriod] = useState<FinancePeriod>('THIS_MONTH');
  const [unit, setUnit] = useState('ALL');
  const canReadSchools =
    can(PERMISSIONS.SCHOOLS_READ_ALL) || can(PERMISSIONS.SCHOOLS_READ_ASSIGNED);
  const d = useDashboardData(
    period,
    unit,
    scope,
    canReadSchools,
    canApproveReject,
  );
  const workspaces = useMemo(
    () =>
      dashboardWorkspaces.filter(
        (w) =>
          !('permission' in w) ||
          can(w.permission) ||
          ('alternate' in w && can(w.alternate)),
      ),
    [can],
  );
  const go = useCallback(
    (route: string) => router.push(route as never),
    [router],
  );
  const refresh = () => void d.refresh();
  const refreshControl = (
    <RefreshControl
      refreshing={d.refreshing}
      onRefresh={refresh}
      tintColor={p.action}
    />
  );
  const header = (
    <View style={[styles.header, phone && { gap: 10, marginBottom: 0 }]}>
      <DashboardHeader
        width={available}
        fullName={
          currentAdmin?.full_name ||
          founder?.full_name ||
          user?.user_metadata?.full_name
        }
        refreshing={d.refreshing}
        onRefresh={refresh}
        onAdd={
          can(PERMISSIONS.SCHOOLS_CREATE)
            ? () => go('/(app)/schools/add')
            : undefined
        }
      />
      <ScanBookAction />
      <MotionSection index={1}>
        <NetworkOverview
          data={d}
          width={available}
          canReadSchools={canReadSchools}
          onNavigate={go}
        />
      </MotionSection>
    </View>
  );
  const tabs = (
    <View
      accessibilityRole="tablist"
      style={[styles.tabs, phone && styles.mobileTabs]}
    >
      {(['Workspaces', 'Overview'] as const).map((label) => {
        const selected = tab === label;
        const Icon = label === 'Overview' ? BarChart3 : LayoutGrid;
        const color = selected ? p.action : p.muted;
        return (
          <MotionPressable
            key={label}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => setTab(label)}
            style={[
              styles.tab,
              { borderBottomColor: selected ? p.action : 'transparent' },
            ]}
          >
            <Icon size={18} color={color} />
            <Text style={[styles.tabText, { color }]}>{label}</Text>
            {label === 'Workspaces' && (
              <Text
                style={[
                  styles.count,
                  { color, backgroundColor: selected ? p.inset : p.surface },
                ]}
              >
                {workspaces.length}
              </Text>
            )}
          </MotionPressable>
        );
      })}
    </View>
  );
  const unavailable = [
    d.schools,
    d.analytics,
    d.enquiries,
    d.expenses,
    d.financial,
    d.units,
  ].filter((r) => r.error).length;
  const scrollProps = {
    contentContainerStyle: [styles.content, phone && { paddingTop: 12 }],
    keyboardShouldPersistTaps: 'handled' as const,
    refreshControl,
  };

  return (
    <View
      nativeID="executive-dashboard"
      style={{ flex: 1, backgroundColor: p.canvas, paddingHorizontal: gutter }}
    >
      <View
        style={styles.body}
        onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      >
        {tab === 'Workspaces' ? (
          <WorkspaceDirectory
            entries={workspaces}
            scope={scope}
            width={available}
            onNavigate={go}
            header={header}
            tabs={tabs}
            scrollProps={scrollProps}
          />
        ) : (
          <ScrollView {...scrollProps}>
            {header}
            <View style={[styles.tabsLine, { borderColor: p.line }]}>
              {tabs}
            </View>
            <View style={styles.overview}>
              {unavailable > 0 && (
                <View
                  accessibilityRole="alert"
                  style={[styles.alert, { backgroundColor: p.amberBg }]}
                >
                  <Text style={[ds.body, { color: p.amber }]}>
                    {unavailable} data{' '}
                    {unavailable === 1 ? 'source is' : 'sources are'}{' '}
                    unavailable. Retry the affected sections below.
                  </Text>
                </View>
              )}
              <MotionSection
                index={1}
                style={[styles.panels, wide && styles.wide]}
              >
                <FinancialPulse
                  resource={d.financial}
                  period={period}
                  onPeriodChange={setPeriod}
                  phone={phone}
                  wide={wide}
                  onNavigate={go}
                />
                <ReviewQueue
                  data={d}
                  canApprove={canApproveReject}
                  wide={wide}
                  onNavigate={go}
                />
              </MotionSection>
              <MotionSection
                index={2}
                style={[styles.panels, wide && styles.wide]}
              >
                <Panel tone="honey" style={{ flex: wide ? 1.7 : undefined }}>
                  <ResourceStatus
                    label="collection history"
                    resource={d.analytics}
                  >
                    <CollectionsChart
                      income={d.analytics.data?.incomeRows || []}
                      expenses={d.analytics.data?.expenseV2Rows || []}
                    />
                  </ResourceStatus>
                </Panel>
                <DashboardLaunchpad
                  wide={wide}
                  workspaceCount={workspaces.length}
                  onNavigate={go}
                  onBrowse={() => setTab('Workspaces')}
                />
              </MotionSection>
              {canReadSchools && (
                <SchoolPortfolio
                  resource={d.schools}
                  phone={phone}
                  onNavigate={go}
                />
              )}
              <View style={[styles.panels, wide && styles.wide]}>
                <SpendComposition resource={d.analytics} />
                <BillingContext
                  financial={d.financial}
                  units={d.units}
                  period={period}
                  unit={unit}
                  onUnitChange={setUnit}
                />
              </View>
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    flex: 1,
    maxWidth: 1480,
    width: '100%',
    alignSelf: 'center',
    minWidth: 0,
  },
  content: {
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing['4xl'],
  },
  header: { gap: theme.spacing.md, marginBottom: theme.spacing.sm },
  tabsLine: { borderBottomWidth: 1 },
  tabs: { flexDirection: 'row', gap: theme.spacing.xl },
  mobileTabs: { gap: theme.spacing.md },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 60,
    gap: 8,
    borderBottomWidth: 2,
    marginBottom: -1,
  },
  tabText: { fontSize: 15, fontWeight: '600', letterSpacing: -0.2 },
  count: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: borderRadius.xs,
    overflow: 'hidden',
  },
  overview: { gap: workspaceUi.sectionGap, paddingTop: workspaceUi.sectionGap },
  alert: { padding: theme.spacing.md, borderRadius: borderRadius.sm },
  panels: { gap: workspaceUi.sectionGap },
  wide: { flexDirection: 'row' },
});
