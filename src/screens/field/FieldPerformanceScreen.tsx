import React, { useCallback, useEffect, useState } from 'react';
import { ScrollView, RefreshControl, View } from 'react-native';
import { BarChart3, CircleCheck, Clock3, Route, Target } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { crmClient } from '../../api/crmClient';
import { SalesHero, SalesBadge, SalesMetrics, SalesPanel, useSalesLayout } from '../sales/salesUi';
import { Busy, Copy, territoryStyles, useTerritoryPageStyle } from '../territory/territoryUi';

type Totals = { visited?: number; distance_km?: number; qualified?: number; followups_breached?: number };

export default function FieldPerformanceScreen() {
  const { palette } = useSalesLayout();
  const pageStyle = useTerritoryPageStyle();
  const [totals, setTotals] = useState<Totals>();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await crmClient.get('/api/super-admin/field/today');
      setTotals((data?.data ?? data)?.totals);
      setError(false);
    } catch { setError(true); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const onRefresh = () => { setRefreshing(true); void load(); };

  return <ScrollView style={{ backgroundColor: palette.canvas }} contentContainerStyle={pageStyle}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.action} />}>
    <SalesHero title="Field performance" icon={BarChart3} subtitle="Track today’s visits, travel, qualified leads, and overdue follow-ups." />
    {error && <SalesPanel title="Field totals unavailable" tone="rose">
      <Copy tone="error">Refresh to load the latest field activity.</Copy>
      <Button title="Retry" onPress={onRefresh} loading={refreshing} size="sm" variant="outline" />
    </SalesPanel>}
    {loading ? <Busy /> : <SalesMetrics items={[
      { label: 'Schools visited', value: totals?.visited ?? '—', icon: CircleCheck, tone: 'mint' },
      { label: 'Distance (km)', value: totals?.distance_km ?? '—', icon: Route, tone: 'blue' },
      { label: 'Qualified leads', value: totals?.qualified ?? '—', icon: Target, tone: 'lavender' },
      { label: 'Follow-ups breached', value: totals?.followups_breached ?? '—', icon: Clock3, tone: 'honey' },
    ]} />}
    <SalesPanel title="Conversion stages" description="Sales Command tracks progression across these stages.">
      <View style={territoryStyles.row}>
        <SalesBadge label="Visit" tone="blue" /><SalesBadge label="Demo" tone="blue" />
        <SalesBadge label="Proposal" tone="lavender" /><SalesBadge label="Pilot" tone="lavender" /><SalesBadge label="Win" tone="mint" />
      </View>
    </SalesPanel>
  </ScrollView>;
}
