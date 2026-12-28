import React, { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { BarChart3 } from 'lucide-react-native';
import { VisitChecklistHistory } from '../visits/VisitChecklistHistory';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { Page, Copy, Choice } from '../territory/territoryUi';
import { SalesHero, SalesPanel, SalesMetrics, useSalesLayout } from './salesUi';
import { salesApi, label, money, salesError, type Fields, type Performance } from '../../services/salesWorkspace';
import { SalesButton as Button, Fact, Form, Line, ui } from './workspaceUi';
const metrics = [
  ['conversations', 'Conversations'],
  ['visits', 'Visits'],
  ['qualified', 'Qualified'],
  ['demos', 'Demos'],
  ['proposals', 'Proposals'],
  ['wins', 'Wins'],
  ['value', 'Won value (INR)'],
] as const;
function Score({
  rep,
  manage,
  period,
  reload,
}: {
  rep: Performance['team'][number];
  manage: boolean;
  period: string;
  reload: () => void;
}) {
  const router = useRouter();
  const { palette } = useSalesLayout();
  const [editing, edit] = useState(false),
    [error, fail] = useState(''),
    [saving, setSaving] = useState(false);
  const [goals, setGoals] = useState<Fields>(() =>
    Object.fromEntries(Object.entries(rep.goals).map(([k, v]) => [k, String(v)]))
  );
  const save = async () => {
    try {
      setSaving(true);
      fail('');
      await salesApi.targets(rep.owner_id, period, goals);
      edit(false);
      reload();
    } catch (e) {
      fail(salesError(e));
    } finally {
      setSaving(false);
    }
  };
  return (
    <SalesPanel
      title={rep.name}
      description={label(rep.role)}
      action={
        <Button
          title="Open deals"
          variant="outline"
          onPress={() => router.push(('/(app)/sales/pipeline?owner=' + rep.owner_id) as never)}
        />
      }
    >
      <View style={ui.row}>
        {metrics.map(([k, name]) => {
          const actual = rep.actual[k] ?? 0,
            goal = rep.goals[k];
          return (
            <View key={k} style={ui.cell}>
              <Fact
                name={name}
                value={
                  (k === 'value' ? money(actual) : String(actual)) +
                  (goal != null ? ' / ' + (k === 'value' ? money(goal) : goal) : '')
                }
              />
              {!!goal && (
                <View style={[ui.track, { backgroundColor: palette.line }]}>
                  <View
                    style={{
                      height: '100%',
                      backgroundColor: palette.action,
                      width: `${Math.min(100, (100 * actual) / goal)}%`,
                    }}
                  />
                </View>
              )}
            </View>
          );
        })}
      </View>
      {manage && <VisitChecklistHistory rep={rep.id} name={rep.name} period={period} load={salesApi.visitChecklists} />}
      {manage && (
        <Button title={editing ? 'Cancel edits' : 'Set targets'} variant="ghost" onPress={() => edit(!editing)} />
      )}
      {editing && (
        <>
          <Form
            fields={goals}
            set={(k, v) => setGoals((o) => ({ ...o, [k]: v }))}
            items={metrics.map(([k, v]) => [k, v, 'number'] as const)}
          />
          {!!error && <Copy tone="error">{error}</Copy>}
          <Button title="Save targets" loading={saving} onPress={save} />
        </>
      )}
    </SalesPanel>
  );
}
export default function SalesPerformance() {
  const [period, setPeriod] = useState('month'),
    [data, setData] = useState<Performance>(),
    [error, fail] = useState(''),
    [tick, reload] = useState(0);
  const router = useRouter();
  useFocusEffect(
    useCallback(() => {
      let active = true;
      fail('');
      setData(undefined);
      salesApi
        .performance(period)
        .then((d) => {
          if (active) setData(d);
        })
        .catch((e) => {
          if (active) fail(salesError(e));
        });
      return () => {
        active = false;
      };
    }, [period, tick])
  );
  return (
    <Page>
      <SalesHero
        title="Sales performance"
        context="SchoolIMS"
        icon={BarChart3}
        subtitle="Actual results against targets for the current team. Won value is separate from collections."
        action={{ label: 'Pipeline', onPress: () => router.push('/(app)/sales/pipeline' as never) }}
      />
      {data && (
        <SalesPanel
          title="Expected decisions this month"
          description="Unweighted open value grouped by confidence."
        >
          {data.forecast.length ? (
            <SalesMetrics
              items={data.forecast.map((f) => ({
                label: label(f.confidence) + ' · ' + f.currency,
                value: money(f.amount, f.currency),
                detail: f.deals + ' deals',
                tone: f.confidence === 'COMMIT' ? 'mint' : 'lavender',
                onPress: () =>
                  router.push(('/(app)/sales/pipeline?view=forecast&confidence=' + f.confidence) as never),
              }))}
            />
          ) : (
            <Copy>Add forecast amounts and decision dates in Discovery.</Copy>
          )}
        </SalesPanel>
      )}
      <Choice
        items={[
          ['week', 'This week'],
          ['month', 'This month'],
        ]}
        value={period}
        onChange={setPeriod}
      />
      {error ? (
        <SalesPanel title="Performance unavailable" tone="rose">
          <Copy tone="error">{error}</Copy>
          <Button title="Retry" onPress={() => reload((t) => t + 1)} />
        </SalesPanel>
      ) : !data ? (
        <SkeletonCard />
      ) : (
        <>
          <Copy>Since {data.start} · India time · Current owner attribution</Copy>
          {data.team.map((t) => (
            <Score
              key={t.id + period + tick}
              rep={t}
              period={period}
              manage={data.manage}
              reload={() => reload((t) => t + 1)}
            />
          ))}
          <SalesPanel
            title="Lost opportunities"
            action={
              <Button
                variant="ghost"
                title="Review losses"
                onPress={() => router.push('/(app)/sales/pipeline?view=lost' as never)}
              />
            }
          >
            {data.losses.length ? (
              data.losses.map((r, i) => (
                <Line key={i}>
                  <Copy>
                    {label(r.reason_code)} · {r.competitor || 'No competitor recorded'} · {r.total}
                  </Copy>
                </Line>
              ))
            ) : (
              <Copy>No losses recorded in this period.</Copy>
            )}
          </SalesPanel>
        </>
      )}
    </Page>
  );
}
