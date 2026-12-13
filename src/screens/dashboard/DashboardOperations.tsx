import { MotionPressable } from '../../components/ui/MotionPressable';
import React from 'react';
import { getCardTone } from '../../constants/experienceColors';
import { useTheme } from '../../contexts/ThemeContext';
import { Card } from '../../components/ui/Card';
import { MetricValue } from '../../components/ui/MetricValue';
import { Skeleton } from '../../components/ui/Skeleton';
import { borderRadius, theme } from '../../constants/theme';
import { useAuth } from '../../hooks/useAuth';
import { PERMISSIONS } from '../../constants/rbac';
import { StyleSheet, Text, View } from 'react-native';

import {
  ArrowUpRight,
  GraduationCap,
  MessagesSquare,
  RefreshCw,
  ChevronRight,
  Inbox,
  Wallet,
  Layers,
  MessageCircle,
  Receipt,
  School,
  Target,
  Users,
} from 'lucide-react-native';
import {
  Panel,
  ResourceStatus,
  SectionHeading,
  useDashboardPalette,
} from './DashboardPrimitives';
import { dashboardStyles as st } from './dashboardStyles';
import { money, number } from './dashboardModel';
import type { DashboardData, Resource } from './useDashboardData';

export function ReviewQueue({
  data: d,
  canApprove,
  wide,
  onNavigate,
}: {
  data: DashboardData;
  canApprove: boolean;
  wide: boolean;
  onNavigate: (route: string) => void;
}) {
  const p = useDashboardPalette('slate');
  const { isDark } = useTheme();
  const queueIcons = [Inbox, Receipt, Wallet];
  const queueTones = ['crimson', 'lavender', 'mint'] as const;
  function queueRow(
    label: string,
    detail: string,
    value: string,
    route: string,
    index: number,
    resource: Resource<unknown>,
  ) {
    const Icon = queueIcons[index];
    const paint = getCardTone(queueTones[index], isDark);
    return (
      <View
        key={label}
        style={{ borderTopWidth: index ? 1 : 0, borderColor: p.line }}
      >
        <ResourceStatus label={label.toLowerCase()} resource={resource}>
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${value}. ${detail}`}
            onPress={() => onNavigate(route)}
            style={({ pressed, hovered }: any) => [
              st.queueRow,
              {
                opacity: pressed ? 0.7 : 1,
                backgroundColor: hovered ? p.inset : 'transparent',
              },
            ]}
          >
            <View style={[st.launchIcon, { backgroundColor: paint.surface }]}>
              <Icon size={19} color={paint.accent} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: p.ink, fontWeight: '600', fontSize: 14 }}>
                {label}
              </Text>
              <Text
                style={{
                  color: p.muted,
                  fontSize: 12,
                  marginTop: 5,
                  lineHeight: 18,
                }}
              >
                {detail}
              </Text>
            </View>
            <Text style={{ color: p.action, fontWeight: '700', fontSize: 17 }}>
              {value}
            </Text>
            <ChevronRight size={16} color={p.muted} />
          </MotionPressable>
        </ResourceStatus>
      </View>
    );
  }
  return (
    <Panel tone="slate" style={{ flex: wide ? 1 : undefined }}>
      <SectionHeading title="Needs review" />
      {queueRow(
        'Unassigned enquiries',
        'Assign a team member',
        d.enquiries.data
          ? String(number(d.enquiries.data.unassignedEnquiries))
          : '—',
        '/(app)/console/enquiries',
        0,
        d.enquiries,
      )}
      {canApprove
        ? queueRow(
            'Expense approvals',
            'Review submitted expenses',
            d.expenses.data ? String(d.expenses.data.length) : '—',
            '/(app)/console/expense-approvals',
            1,
            d.expenses,
          )
        : null}
      {canApprove
        ? queueRow(
            'Pending collections',
            'Awaiting approval',
            d.analytics.data?.pending?.pending_collections != null
              ? money(d.analytics.data.pending.pending_collections)
              : '—',
            '/(app)/console/collection-approvals',
            2,
            d.analytics,
          )
        : null}
    </Panel>
  );
}
export function NetworkOverview({
  data: { stats, enquiries },
  width,
  canReadSchools,
  onNavigate,
}: {
  data: DashboardData;
  width: number;
  canReadSchools: boolean;
  onNavigate: (route: string) => void;
}) {
  const { isDark } = useTheme();
  const { can } = useAuth();
  const p = useDashboardPalette();
  const small = width < 680;
  const compact = width < 490 || (!small && width < 940);
  const totals = stats.data;
  const schools = number(totals?.total_schools);
  const format = (value: unknown) => number(value).toLocaleString('en-IN');
  const average = (value: unknown) =>
    schools
      ? `${(number(value) / schools).toLocaleString('en-IN', {
          maximumFractionDigits: 1,
        })} per school`
      : undefined;
  const network = [
    {
      label: 'Total schools',
      value: totals?.total_schools,
      detail: `${format(totals?.active_schools)} active`,
      Icon: School,
      tone: 'blue',
      route: canReadSchools && '/(app)/schools',
      resource: stats,
    },
    {
      label: 'Students',
      value: totals?.total_students,
      detail: average(totals?.total_students),
      Icon: GraduationCap,
      tone: 'lavender',
      route: can(PERMISSIONS.STUDENTS_READ_ASSIGNED) && '/(app)/students',
      resource: stats,
    },
    {
      label: compact ? 'Staff' : 'Staff members',
      value: totals?.total_staff,
      detail: average(totals?.total_staff),
      Icon: Users,
      tone: 'mint',
      route: canReadSchools && '/(app)/schools',
      resource: stats,
    },
  ] as const;
  // The first three measures share a request and a single recovery action.
  const metrics = [
    ...(stats.error
      ? [{ ...network[0], label: 'School, student and staff totals' }]
      : network),
    {
      label: 'Enquiries today',
      value: enquiries.data?.enquiriesToday,
      detail: `${format(enquiries.data?.unassignedEnquiries)} unassigned overall`,
      Icon: MessagesSquare,
      tone: 'honey',
      route: '/(app)/console/enquiries',
      resource: enquiries,
    },
  ] as const;
  return (
    <View style={[styles.metrics, { gap: small ? 10 : 16 }]}>
      {metrics.map(({ label, value, detail, Icon, tone, route, resource }) => {
        const paint = getCardTone(tone, isDark);
        const loading = !resource.data && resource.loading;
        const failed = resource.error;
        const count = value == null ? '—' : format(value);
        return (
          <Card
            key={label}
            noPadding
            accentEdge={false}
            tone={tone}
            accessibilityLabel={
              failed
                ? `Retry ${label}`
                : loading
                ? `Loading ${label}`
                : [label, count, detail].filter(Boolean).join(', ')
            }
            onPress={
              failed
                ? () => void resource.reload()
                : route
                ? () => onNavigate(route)
                : undefined
            }
            style={[
              styles.metric,
              { borderColor: p.line, flexBasis: small ? '46%' : '22%' },
              width < 1050 && styles.medium,
              compact && styles.compact,
            ]}
          >
            <View
              style={[
                styles.metricIcon,
                { backgroundColor: paint.surface },
                compact && styles.smallIcon,
              ]}
            >
              <Icon
                size={compact ? 17 : 22}
                color={paint.accent}
                strokeWidth={1.85}
              />
            </View>
            <View style={compact ? styles.stacked : styles.value}>
              <Text
                style={[
                  styles.label,
                  { color: p.muted },
                  compact && styles.smallLabel,
                ]}
              >
                {label}
              </Text>
              {loading ? (
                <View style={styles.loading}>
                  <Skeleton width="62%" height={24} />
                  <Skeleton width="80%" height={12} />
                </View>
              ) : failed ? (
                <View style={styles.retry}>
                  <RefreshCw size={15} color={p.action} />
                  <Text style={{ color: p.action }}>Try again</Text>
                </View>
              ) : (
                <>
                  <MetricValue
                    value={count}
                    maxFontSize={compact ? 24 : 30}
                    style={[
                      styles.amount,
                      compact && { lineHeight: 29 },
                      { color: p.ink },
                    ]}
                  />
                  {detail && (
                    <Text style={[styles.caption, { color: p.muted }]}>
                      {detail}
                    </Text>
                  )}
                </>
              )}
            </View>
            {!compact && route && !failed && (
              <View style={styles.arrow}>
                <ArrowUpRight size={16} color={p.icon} />
              </View>
            )}
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  metrics: { flexDirection: 'row', flexWrap: 'wrap' },
  metric: {
    flexDirection: 'row',
    flexGrow: 1,
    minWidth: 0,
    padding: theme.spacing.lg,
    gap: 14,
    borderRadius: borderRadius.md,
  },
  medium: { padding: 16, gap: 12 },
  compact: { padding: 12, gap: 0 },
  metricIcon: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: borderRadius.sm,
  },
  smallIcon: {
    position: 'absolute',
    top: 12,
    left: 12,
    width: 24,
    height: 24,
    borderRadius: borderRadius.xs,
  },
  value: { flex: 1, minWidth: 0 },
  stacked: { flex: 1, minWidth: 0, gap: 2 },
  label: { paddingRight: 12, fontWeight: '500', fontSize: 13, lineHeight: 18 },
  smallLabel: {
    paddingRight: 0,
    paddingLeft: 30,
    minHeight: 24,
    fontSize: 12,
    lineHeight: 16,
    paddingTop: 3,
  },
  amount: { ...theme.typography.h1, letterSpacing: -0.9, lineHeight: 38 },
  caption: { fontSize: 12, lineHeight: 18 },
  arrow: { position: 'absolute', top: 16, right: 16 },
  loading: { minHeight: 56, justifyContent: 'center', gap: 8 },
  retry: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 6 },
});

export function DashboardLaunchpad({
  wide,
  workspaceCount,
  onNavigate,
  onBrowse,
}: {
  wide: boolean;
  workspaceCount: number;
  onNavigate: (route: string) => void;
  onBrowse: () => void;
}) {
  const p = useDashboardPalette('slate');
  const { isDark } = useTheme();
  return (
    <Panel tone="slate" style={{ flex: wide ? 1 : undefined }}>
      <SectionHeading title="Quick actions" />
      <View style={{ gap: 3 }}>
        {[
          [
            'Create an expense',
            'Record spending and attach receipts',
            '/(app)/console/expenses',
            Receipt,
            'honey',
          ],
          [
            'Open CRM',
            'Review contacts and follow-ups',
            '/(app)/console/crm',
            Target,
            'crimson',
          ],
          [
            'Open Connect',
            'Read team messages',
            '/(app)/connect',
            MessageCircle,
            'lavender',
          ],
          [
            'Browse all workspaces',
            `${workspaceCount} workspaces available`,
            '',
            Layers,
            'slate',
          ],
        ].map(([label, detail, route, Icon, tone]: any, i) => {
          const paint = getCardTone(tone, isDark);
          return (
            <MotionPressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={label}
              onPress={() => (route ? onNavigate(route) : onBrowse())}
              style={({ hovered }: any) => [
                st.launchRow,
                {
                  borderColor: p.line,
                  borderTopWidth: i ? 1 : 0,
                  backgroundColor: hovered ? p.inset : 'transparent',
                },
              ]}
            >
              <View style={[st.launchIcon, { backgroundColor: paint.surface }]}>
                <Icon size={20} color={paint.accent} />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text
                  style={{
                    color: p.ink,
                    fontWeight: '600',
                    fontSize: 13,
                  }}
                >
                  {label}
                </Text>
                <Text
                  style={{
                    color: p.muted,
                    fontSize: 11,
                    lineHeight: 17,
                  }}
                >
                  {detail}
                </Text>
              </View>
              <ArrowUpRight size={15} color={paint.accent} />
            </MotionPressable>
          );
        })}
      </View>
    </Panel>
  );
}
