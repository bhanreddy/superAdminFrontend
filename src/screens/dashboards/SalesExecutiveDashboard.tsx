import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Image, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CheckCircle2, ClipboardList, Clock3, FileText, School, Search, UploadCloud } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';
import { superAdminApi } from '../../services/apiService';
import { INTAKE_STATUS, schoolIntakeApi, type IntakeStatus, type SchoolIntake } from '../../services/schoolIntakeService';
import { borderRadius, theme } from '../../constants/theme';
import type { CardTone } from '../../constants/experienceColors';
import { SchoolImsPricingCalculator } from '../sales/SchoolImsPricingCalculator';
import {
  SalesBadge, SalesEmpty, SalesHeading, SalesHero, SalesIcon, SalesMetrics, SalesPanel, SalesTabs, salesStyles, salesSurfaceProps, useSalesLayout,
} from '../sales/salesUi';
import { Busy, Copy } from '../territory/territoryUi';

interface SchoolItem {
  id: number;
  name: string;
  code: string;
  address?: string | null;
  logo_url?: string | null;
  onboarding_status?: string | null;
}

type Filter = 'all' | 'pending' | 'ready';

const filters: ReadonlyArray<{ key: Filter; label: string }> = [
  { key: 'all', label: 'All schools' }, { key: 'pending', label: 'Awaiting data' }, { key: 'ready', label: 'Build ready or live' },
];
const schoolStatus: Record<string, { label: string; tone: CardTone }> = {
  pending_build: { label: 'Awaiting data or build', tone: 'honey' },
  apk_delivered: { label: 'Build ready', tone: 'blue' },
  live: { label: 'Live in production', tone: 'mint' },
  suspended: { label: 'Suspended', tone: 'rose' },
};
const intakeTones: Record<IntakeStatus, CardTone> = {
  SUBMITTED: 'lavender', CHANGES_REQUESTED: 'honey', REJECTED: 'rose', PROVISIONING: 'blue', ONBOARDED: 'mint', FAILED: 'rose',
};
const schoolKey = (school: SchoolItem) => String(school.id);
const awaitingData = (school: SchoolItem) => school.onboarding_status === 'pending_build';
const buildReady = (school: SchoolItem) => school.onboarding_status === 'live' || school.onboarding_status === 'apk_delivered';

export default function SalesExecutiveDashboard() {
  const { palette } = useSalesLayout();
  const { employeeId } = useAuth();
  const router = useRouter();
  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [intakes, setIntakes] = useState<SchoolIntake[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [schoolError, setSchoolError] = useState(false);
  const [intakeError, setIntakeError] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const loadData = useCallback(async () => {
    const [schoolResult, intakeResult] = await Promise.allSettled([superAdminApi.getSchools(), schoolIntakeApi.list()]);
    if (schoolResult.status === 'fulfilled') {
      const response = schoolResult.value;
      const list = Array.isArray(response) ? response : (response as { data?: SchoolItem[] })?.data;
      setSchools(Array.isArray(list) ? list : []);
    }
    if (intakeResult.status === 'fulfilled') setIntakes(intakeResult.value ?? []);
    setSchoolError(schoolResult.status === 'rejected');
    setIntakeError(intakeResult.status === 'rejected');
    setLoading(false);
    setRefreshing(false);
  }, []);
  useFocusEffect(useCallback(() => { void loadData(); }, [loadData]));

  const onRefresh = useCallback(() => { setRefreshing(true); void loadData(); }, [loadData]);
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    return schools.filter((school) => {
      const matches = !term || `${school.name} ${school.code} ${school.address ?? ''}`.toLowerCase().includes(term);
      return matches && (filter === 'all' || (filter === 'pending' ? awaitingData(school) : buildReady(school)));
    });
  }, [filter, query, schools]);
  const withFounder = intakes.filter((item) => item.status === 'SUBMITTED' || item.status === 'FAILED').length;
  const sentBack = intakes.filter((item) => item.status === 'CHANGES_REQUESTED').length;
  const lastIntakes = sentBack ? [...intakes.filter((item) => item.status === 'CHANGES_REQUESTED'),
    ...intakes.filter((item) => item.status !== 'CHANGES_REQUESTED')].slice(0, 3) : intakes.slice(0, 3);
  const openSchool = useCallback((id: number) => router.push(`/(app)/schools/${id}` as never), [router]);
  const renderSchool = useCallback(({ item }: { item: SchoolItem }) => <AssignedSchool school={item} onOpen={openSchool} />, [openSchool]);
  const onboard = () => router.push('/(app)/schools/add');
  const filtered = filter !== 'all' || Boolean(query.trim());
  const clear = () => { setQuery(''); setFilter('all'); };

  return <FlatList data={rows} renderItem={renderSchool} keyExtractor={schoolKey}
    initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7} keyboardShouldPersistTaps="handled"
    style={{ backgroundColor: palette.canvas }} contentContainerStyle={styles.content}
    ItemSeparatorComponent={SchoolSeparator} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.action} />}
    ListHeaderComponent={<View style={styles.header}>
      <SalesHero title="My assigned schools" context={['Sales executive', employeeId].filter(Boolean).join(' · ')}
        icon={School} subtitle="Submit school dossiers and follow them through review and implementation."
        action={{ label: 'Onboard a school', onPress: onboard }} />
      <SchoolImsPricingCalculator />
      <SalesMetrics items={[
        { label: 'Assigned schools', value: loading || schoolError ? '—' : schools.length, icon: School, tone: 'blue' },
        { label: 'Awaiting data', value: loading || schoolError ? '—' : schools.filter(awaitingData).length, icon: Clock3, tone: 'honey' },
        { label: 'Build ready or live', value: loading || schoolError ? '—' : schools.filter(buildReady).length, icon: CheckCircle2, tone: 'mint' },
      ]} />
      <SalesPanel title="Founder review" tone={sentBack ? 'honey' : 'lavender'}
        description={intakes.length ? `${withFounder} with the founder · ${sentBack} returned for changes` : undefined}
        action={<Button title="View submissions" variant="outline" size="sm" onPress={() => router.push('/(app)/schools/add?tab=sent' as never)} />}>
        {intakeError ? <Copy tone="error">Submissions couldn’t be loaded.</Copy> : loading ? <Busy /> : !lastIntakes.length ?
          <Copy>Approved dossiers move to your assigned schools.</Copy> : lastIntakes.map((item) => <View key={item.id}
          style={[styles.reviewRow, { borderTopColor: palette.line }]}>
          <View style={styles.identity}><SalesIcon icon={ClipboardList} tone={intakeTones[item.status]} />
            <Text style={[salesStyles.metricLabel, styles.flex, { color: palette.ink }]}>{item.name}</Text></View>
          <SalesBadge label={INTAKE_STATUS[item.status]?.label ?? 'Under review'} tone={intakeTones[item.status]} />
        </View>)}
      </SalesPanel>
      {(schoolError || intakeError) && <SalesPanel title="Refresh the sales workspace" tone="rose">
        <Copy tone="error">{schoolError ? 'Assigned schools couldn’t be loaded.' : 'Founder review needs a refresh.'}</Copy>
        <Button title="Retry" variant="outline" size="sm" loading={refreshing} onPress={onRefresh} />
      </SalesPanel>}
      <SalesHeading title="School pipeline" description={loading || schoolError ? undefined : `${rows.length} of ${schools.length} assigned schools`}
        action={filtered ? <Button title="Clear filters" variant="ghost" size="sm" onPress={clear} /> : undefined} />
      <Input value={query} onChangeText={setQuery} accessibilityLabel="Search assigned schools" placeholder="Search by school, code, or address" returnKeyType="search" />
      <SalesTabs items={filters} value={filter} onChange={setFilter} accessibilityLabel="School pipeline" />
    </View>}
    ListEmptyComponent={loading ? <Busy /> : schoolError ? null : <SalesEmpty icon={filtered ? Search : School}
      title={filtered ? 'No matching schools' : 'No schools assigned yet'}
      description={filtered ? 'Try a different search or clear your filters.' : 'Schools appear here after founder approval.'}
      action={<Button title={filtered ? 'Clear filters' : 'Onboard a school'} variant="outline" size="sm" onPress={filtered ? clear : onboard} />} />}
  />;
}

const AssignedSchool = React.memo(function AssignedSchool({ school, onOpen }: { school: SchoolItem; onOpen: (id: number) => void }) {
  const router = useRouter();
  const { palette } = useSalesLayout();
  const status = schoolStatus[school.onboarding_status || 'pending_build'] || schoolStatus.pending_build;
  return <View {...salesSurfaceProps} style={[styles.school, { backgroundColor: palette.surface, borderColor: palette.line }]}>
    <View style={styles.reviewRow}>
      <View style={styles.identity}>
        {school.logo_url ? <Image source={{ uri: school.logo_url }} style={styles.logo} /> : <SalesIcon icon={School} tone="blue" />}
        <View style={styles.flex}>
          <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{school.name}</Text>
          <Text style={[salesStyles.caption, { color: palette.muted }]}>{[school.code, school.address].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <SalesBadge label={status.label} tone={status.tone} />
    </View>
    <View style={[styles.actions, { borderColor: palette.line }]}>
      <Button title="Details" variant="outline" size="sm" onPress={() => onOpen(school.id)} />
      <Button title="Onboarding Checklist" variant="ghost" size="sm" leftIcon={<CheckCircle2 size={16} color={palette.action} />}
        onPress={() => router.push('/(app)/checklist')} />
      <Button title="Upload Excel" variant="ghost" size="sm" leftIcon={<UploadCloud size={16} color={palette.action} />}
        onPress={() => router.push('/(app)/students')} />
      <Button title="Requirements" variant="ghost" size="sm" leftIcon={<FileText size={16} color={palette.action} />}
        onPress={() => router.push('/(app)/requirements')} />
    </View>
  </View>;
});

function SchoolSeparator() { return <View style={styles.separator} />; }

const styles = StyleSheet.create({
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing['4xl'] },
  header: { gap: theme.spacing.md, paddingBottom: theme.spacing.md },
  school: { borderWidth: 1, borderRadius: borderRadius.lg, padding: theme.spacing.md, gap: theme.spacing.sm },
  reviewRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: theme.spacing.sm,
    paddingVertical: theme.spacing.xs, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'transparent' },
  identity: { flex: 1, minWidth: 160, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  flex: { flex: 1, minWidth: 0 },
  logo: { width: 42, height: 42, borderRadius: borderRadius.md },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.xs, borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: theme.spacing.sm },
  separator: { height: theme.spacing.sm },
});
