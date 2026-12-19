import React, { useCallback, useState } from 'react';
import { ScrollView, RefreshControl, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { CalendarDays, CircleCheck, Clock3, Route, Target } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { fieldVisitApi } from '../../services/fieldVisitService';
import { SalesMetrics, SalesPanel, useSalesLayout } from '../sales/salesUi';
import {
  Busy,
  Copy,
  formatDay,
  indiaDate,
  territoryStyles,
  useTerritoryPageStyle,
} from '../territory/territoryUi';
import { SalesProgress } from '../territory/SalesOverview';
import { FieldAction, FieldHeader } from './fieldUi';

type Totals = {
  visited: number;
  distance_km: number;
  qualified: number;
  followups_breached: number;
  demos: number;
};
type Performance = { totals: Totals; planned: number; completed: number; skipped: number };

export default function FieldPerformanceScreen() {
  const { palette } = useSalesLayout();
  const router = useRouter();
  const pageStyle = useTerritoryPageStyle();
  const [data, setData] = useState<Performance>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fieldVisitApi.today();
      const { totals, visits } = response?.data ?? response;
      const plan = visits.filter((v: { planned: boolean }) => v.planned);
      const count = (status: string) => plan.filter((v: { status: string }) => v.status === status).length;
      setData({ totals, planned: plan.length, completed: count('COMPLETED'), skipped: count('SKIPPED') });
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  const visits = () => router.push('/(app)/field/today' as never);
  const route = () => router.push('/(app)/field/route' as never);
  const totals = data?.totals;
  const activeStops = data ? data.planned - data.skipped : 0;

  return (
    <ScrollView
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={pageStyle}
      refreshControl={
        <RefreshControl refreshing={loading && !!data} onRefresh={load} tintColor={palette.action} />
      }
    >
      <FieldHeader
        title="Field performance"
        context={formatDay(indiaDate())}
        actions={
          <>
            <FieldAction title="Today’s visits" icon={CalendarDays} onPress={visits} />
            <FieldAction title="Route" icon={Route} secondary onPress={route} />
          </>
        }
      />
      {error && (
        <SalesPanel title="Field totals unavailable" tone="rose">
          <Copy tone="error">Refresh to load the latest field activity.</Copy>
          <Button title="Retry" onPress={load} loading={loading} size="sm" variant="outline" />
        </SalesPanel>
      )}
      {loading && !data && <Busy />}
      {totals && data && (
        <>
          <SalesMetrics
            items={[
              {
                label: 'Schools visited',
                value: totals.visited,
                icon: CircleCheck,
                tone: 'mint',
                onPress: visits,
              },
              { label: 'Distance (km)', value: totals.distance_km, icon: Route, tone: 'blue', onPress: route },
              { label: 'Qualified leads', value: totals.qualified, icon: Target, tone: 'lavender' },
              {
                label: 'Overdue follow-ups',
                value: totals.followups_breached,
                icon: Clock3,
                tone: 'honey',
                onPress: () => router.push('/(app)/sales/pipeline?callbacks=1' as never),
              },
            ]}
          />
          <SalesPanel
            title="Today’s plan"
            description={
              activeStops
                ? `${data.completed} of ${activeStops} planned visits completed`
                : 'No active stops planned'
            }
          >
            {activeStops > 0 && (
              <SalesProgress
                value={Math.round((100 * data.completed) / activeStops)}
                label="Planned visits completed"
              />
            )}
            <Copy>
              {data.skipped} skipped · {totals.visited - data.completed} unplanned visits completed ·{' '}
              {totals.demos} demos
            </Copy>
            <View style={territoryStyles.row}>
              <Button title="Plan visits" onPress={() => router.push('/(app)/field/planner')} />
              <Button
                title="Review opportunities"
                variant="outline"
                onPress={() => router.push('/(app)/sales/pipeline' as never)}
              />
              <Button title="Refresh" variant="ghost" onPress={load} loading={loading} />
            </View>
          </SalesPanel>
        </>
      )}
    </ScrollView>
  );
}
