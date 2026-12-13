import { workspaceUi } from '../../constants/layout';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { ChevronRight, ShieldCheck } from 'lucide-react-native';
import { SalesBadge, SalesHero, SalesMetrics, SalesTabs, useSalesLayout } from '../sales/salesUi';
import { EmptyState } from '../../components/ui/EmptyState';
import { useTheme } from '../../contexts/ThemeContext';
import { GlassCard, SkeletonActionList, bottomTabPad } from './founderUi';
import {
  INTAKE_STATUS,
  intakeErrorMessage,
  schoolIntakeApi,
  type IntakeStatus,
  type SchoolIntake,
} from '../../services/schoolIntakeService';

const FILTERS: { id: 'waiting' | 'returned' | 'done' | 'all'; label: string }[] = [
  { id: 'waiting', label: 'Waiting' },
  { id: 'returned', label: 'Returned' },
  { id: 'done', label: 'Onboarded' },
  { id: 'all', label: 'All' },
];

function matches(item: SchoolIntake, filter: string) {
  if (filter === 'waiting') return item.status === 'SUBMITTED' || item.status === 'FAILED';
  if (filter === 'returned') return item.status === 'CHANGES_REQUESTED';
  if (filter === 'done') return item.status === 'ONBOARDED';
  return true;
}

export default function SchoolIntakeDeskScreen() {
  const { colors } = useTheme();
  const { palette } = useSalesLayout();
  const router = useRouter();
  const [items, setItems] = useState<SchoolIntake[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('waiting');

  const load = useCallback(async () => {
    setLoadError('');
    try {
      setItems(await schoolIntakeApi.list());
    } catch (err) {
      setLoadError(intakeErrorMessage(err, 'Could not load the intake desk.'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => items.filter((item) => matches(item, filter)), [items, filter]);
  const waiting = items.filter((item) => item.status === 'SUBMITTED' || item.status === 'FAILED').length;

  return (
    <ScrollView style={{ backgroundColor: palette.canvas }}
        contentContainerStyle={[styles.content, { paddingBottom: bottomTabPad }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.primary} />}
      >
        <SalesHero title="School intake" icon={ShieldCheck} subtitle="Review dossiers before creating the school and provisioning its first admin."
          action={process.env.EXPO_PUBLIC_SALES_WORKSPACE==='false'?undefined:{label:'Sales approvals',onPress:()=>router.push('/(app)/sales/approvals' as never)}} />
        <SalesMetrics items={[
          { label: 'Waiting for review', value: loading || loadError ? '—' : waiting, tone: 'honey' },
          { label: 'Returned for changes', value: loading || loadError ? '—' : items.filter((item) => matches(item, 'returned')).length, tone: 'lavender' },
          { label: 'Onboarded', value: loading || loadError ? '—' : items.filter((item) => matches(item, 'done')).length, tone: 'mint' },
        ]} />
        <SalesTabs items={FILTERS.map(({ id, label }) => ({ key: id, label }))} value={filter} onChange={setFilter} accessibilityLabel="Dossier status" />

        {loading ? <SkeletonActionList count={4} /> : null}
        {loadError ? <EmptyState title="Intake queue unavailable" description={loadError} actionLabel="Try again" onAction={() => void load()} /> : null}
        {!loading && !loadError && visible.length === 0 ? (
          <GlassCard variant="lightweight" style={styles.card}>
            <Text style={[styles.name, { color: colors.textPrimary }]}>Queue is clear</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }}>
              New school dossiers from sales executives will land here. Nothing is created until you approve it.
            </Text>
          </GlassCard>
        ) : null}
        {visible.map((item) => {
          const meta = INTAKE_STATUS[item.status as IntakeStatus] || INTAKE_STATUS.SUBMITTED;
          return (
            <Pressable accessibilityRole="button"
              key={item.id}
              onPress={() => router.push(`/(app)/console/school-intake/${item.id}` as any)}
              style={({ pressed }) => [{ transform: [{ scale: pressed ? 0.985 : 1 }] }]}
            >
              <GlassCard variant="lightweight" style={styles.card}>
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.textPrimary }]}>{item.name}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3 }}>
                      {item.code} · {item.submitted_by_name || 'Sales executive'} · {item.score}%
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textTertiary} />
                </View>
                <SalesBadge label={meta.label} tone={item.status === 'ONBOARDED' ? 'mint' : item.status === 'REJECTED' || item.status === 'FAILED' ? 'rose' : 'honey'} />
                {item.brief ? <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 18 }} numberOfLines={2}>{item.brief}</Text> : null}
              </GlassCard>
            </Pressable>
          );
        })}
      </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  card: { padding: workspaceUi.cardPadding, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 16, fontWeight: '800' },
});
