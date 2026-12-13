import React, { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CheckCircle2, ClipboardList, Clock3, MapPin, School, Users } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../../hooks/useAuth';
import { superAdminApi } from '../../services/apiService';
import { superAdminClient } from '../../api/superAdminClient';
import { borderRadius, theme } from '../../constants/theme';
import { SchoolImsPricingCalculator } from '../sales/SchoolImsPricingCalculator';
import {
  SalesBadge, SalesEmpty, SalesHeading, SalesHero, SalesIcon, SalesMetrics, SalesPanel, SalesTabs, salesStyles, salesSurfaceProps, useSalesLayout,
} from '../sales/salesUi';
import { Busy, Copy } from '../territory/territoryUi';

interface ExecutiveUser {
  id: string;
  employee_id: string;
  full_name: string;
  email: string;
  status: string;
  territory?: string;
  assigned_schools_count?: number;
}

interface Requirement {
  id: string;
  title: string;
  status?: string;
  priority?: string;
  school_id?: number;
  raised_by_name?: string;
}

type PipelineSchool = { onboarding_status?: string };
type Tab = 'team' | 'requirements';
type Row = ExecutiveUser | Requirement;

const tabs: ReadonlyArray<{ key: Tab; label: string; icon: typeof Users }> = [
  { key: 'team', label: 'Team coverage', icon: Users },
  { key: 'requirements', label: 'Requirements', icon: ClipboardList },
];
const rowKey = (row: Row) => String(row.id);

function rowsFrom<T>(value: T[] | { data?: T[] } | null | undefined): T[] {
  if (Array.isArray(value)) return value;
  return Array.isArray(value?.data) ? value.data : [];
}

export default function SalesManagerDashboard() {
  const { palette } = useSalesLayout();
  const { employeeId } = useAuth();
  const router = useRouter();
  const [executives, setExecutives] = useState<ExecutiveUser[]>([]);
  const [schools, setSchools] = useState<PipelineSchool[]>([]);
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errors, setErrors] = useState({ schools: false, team: false, requirements: false });
  const [tab, setTab] = useState<Tab>('team');

  const loadData = useCallback(async () => {
    const [schoolResult, teamResult, requirementResult] = await Promise.allSettled([
      superAdminApi.getSchools(),
      superAdminClient.get('/api/super-admin/users?role=SALES_EXECUTIVE'),
      superAdminClient.get('/api/super-admin/requirements'),
    ]);
    if (schoolResult.status === 'fulfilled') setSchools(rowsFrom<PipelineSchool>(schoolResult.value));
    if (teamResult.status === 'fulfilled') setExecutives(rowsFrom<ExecutiveUser>(teamResult.value.data));
    if (requirementResult.status === 'fulfilled') setRequirements(rowsFrom<Requirement>(requirementResult.value.data));
    setErrors({ schools: schoolResult.status === 'rejected', team: teamResult.status === 'rejected',
      requirements: requirementResult.status === 'rejected' });
    setLoading(false);
    setRefreshing(false);
  }, []);
  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));
  const onRefresh = useCallback(() => { setRefreshing(true); void loadData(); }, [loadData]);
  const renderRow = useCallback(({ item }: { item: Row }) => 'full_name' in item
    ? <ExecutiveRow executive={item} /> : <RequirementRow requirement={item} />, []);

  const team = tab === 'team';
  const rows = team ? executives : requirements;
  const ready = schools.filter((school) => school.onboarding_status === 'live' || school.onboarding_status === 'apk_delivered').length;
  const pending = schools.filter((school) => school.onboarding_status === 'pending_build').length;
  return <FlatList data={rows} keyExtractor={rowKey} renderItem={renderRow} initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7}
    style={{ backgroundColor: palette.canvas }} contentContainerStyle={styles.content}
    ItemSeparatorComponent={RowSeparator} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.action} />}
    ListHeaderComponent={<View style={styles.header}>
      <SalesHero title="Sales pipeline" context={['Sales manager', employeeId].filter(Boolean).join(' · ')} icon={Users}
        subtitle="Track school readiness, executive coverage, and requirements from the field."
        action={{ label: 'Manage team', onPress: () => router.push('/(app)/users') }} />
      <SchoolImsPricingCalculator />
      <SalesMetrics items={[
        { label: 'Pipeline schools', value: loading || errors.schools ? '—' : schools.length, icon: School, tone: 'blue' },
        { label: 'Sales executives', value: loading || errors.team ? '—' : executives.length, icon: Users, tone: 'lavender' },
        { label: 'Awaiting data', value: loading || errors.schools ? '—' : pending, icon: Clock3, tone: 'honey' },
        { label: 'Build ready or live', value: loading || errors.schools ? '—' : ready, icon: CheckCircle2, tone: 'mint' },
      ]} />
      {Object.values(errors).some(Boolean) && <SalesPanel title="Sales information unavailable" tone="rose">
        <Copy tone="error">{[errors.schools && 'School pipeline', errors.team && 'Team coverage', errors.requirements && 'Requirements'].filter(Boolean).join(' · ')}</Copy>
        <Button title="Retry" variant="outline" size="sm" loading={refreshing} onPress={onRefresh} />
      </SalesPanel>}
      <SalesTabs items={tabs} value={tab} onChange={setTab} accessibilityLabel="Sales manager workspace" />
      <SalesHeading title={team ? 'Sales executives' : 'Team requirements'}
        description={loading || errors[tab] ? undefined : `${rows.length} ${team ? 'team members' : 'records'}`}
        action={team ? undefined : <Button title="Open requirements" size="sm" variant="outline" onPress={() => router.push('/(app)/requirements')} />} />
    </View>}
    ListEmptyComponent={loading ? <Busy /> : errors[tab] ? null : <SalesEmpty
      icon={team ? Users : ClipboardList} title={team ? 'No sales executives found' : 'No requirements raised yet'} />} />;
}

const ExecutiveRow = React.memo(function ExecutiveRow({ executive }: { executive: ExecutiveUser }) {
  const { palette } = useSalesLayout();
  return <View {...salesSurfaceProps} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.line }]}>
    <View style={styles.identity}>
      <SalesIcon icon={MapPin} tone="blue" />
      <View style={styles.copy}>
        <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{executive.full_name}</Text>
        <Text style={[salesStyles.caption, { color: palette.muted }]}>{[executive.employee_id, executive.email].filter(Boolean).join(' · ')}</Text>
        <Text style={[salesStyles.caption, { color: palette.muted }]}>{executive.territory || 'Unassigned territory'}</Text>
      </View>
    </View>
    <View style={styles.badges}>
      <SalesBadge label={`${executive.assigned_schools_count ?? 0} assigned schools`} tone="blue" />
      {executive.status ? <SalesBadge label={executive.status} tone={executive.status.toLowerCase() === 'active' ? 'mint' : 'slate'} /> : null}
    </View>
  </View>;
});

const RequirementRow = React.memo(function RequirementRow({ requirement }: { requirement: Requirement }) {
  const { palette } = useSalesLayout();
  return <View {...salesSurfaceProps} style={[styles.row, { backgroundColor: palette.surface, borderColor: palette.line }]}>
    <View style={styles.identity}>
      <SalesIcon icon={ClipboardList} tone="lavender" />
      <View style={styles.copy}>
        <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{requirement.title}</Text>
        <Text style={[salesStyles.caption, { color: palette.muted }]}>
          {[requirement.school_id && `School ${requirement.school_id}`, requirement.raised_by_name || 'Sales executive'].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </View>
    <View style={styles.badges}>
      {requirement.priority ? <SalesBadge label={`${requirement.priority} priority`} tone="honey" /> : null}
      {requirement.status ? <SalesBadge label={requirement.status} tone="slate" /> : null}
    </View>
  </View>;
});

function RowSeparator() { return <View style={styles.separator} />; }

const styles = StyleSheet.create({
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing['4xl'] },
  header: { gap: theme.spacing.md, paddingBottom: theme.spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.sm,
    padding: theme.spacing.md, borderWidth: 1, borderRadius: borderRadius.lg },
  identity: { flex: 1, minWidth: 180, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  copy: { flex: 1, minWidth: 0, gap: theme.spacing.xxs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs },
  separator: { height: theme.spacing.sm },
});
