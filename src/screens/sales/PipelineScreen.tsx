import React, { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CheckCheck,
  Clock3,
  Flag,
  Search,
  CalendarDays,
} from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { Input } from '../../components/ui/Input';
import { Drawer } from '../../components/ui/Drawer';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { Copy, Choice, formatTime, indiaTime } from '../territory/territoryUi';
import {
  salesApi,
  salesError,
  money,
  label,
  type Fields,
  type Opportunity,
  type Pipeline,
} from '../../services/salesWorkspace';
import {
  SalesBadge,
  SalesEmpty,
  SalesHeading,
  SalesHero,
  SalesMetrics,
  SalesPanel,
  useSalesLayout,
} from './salesUi';
import { theme, borderRadius } from '../../constants/theme';
import { SalesButton as Button, ui, Form, When } from './workspaceUi';
import { FieldCallbacks } from './FieldCallbacks';
import { DealContent } from './DealScreen';

import { stages } from './DealProgress';
export { stages };
const filters = [
  ['open', 'Open'],
  ['overdue', 'Overdue'],
  ['today', 'Due today'],
  ['upcoming', 'Upcoming'],
  ['demos', 'Scheduled demos'],
  ['pilots', 'Pilots'],
  ['proposals', 'Quotations'],
  ['expiring', 'Quote expiry'],
  ['missing', 'No next action'],
  ['nurture', 'Nurture'],
  ['attention', 'Needs attention'],
  ['quotes', 'Quote requests'],
  ['reviews', 'Decisions'],
  ['failed', 'Handoffs'],
  ['won', 'Won'],
  ['renewals', 'Renewals'],
  ['lost', 'Lost or disqualified'],
  ['all', 'All records'],
] as const;
const approvals = [
  ['reviews', 'Conversion dossiers'],
  ['quotes', 'Commercial exceptions'],
  ['attention', 'Needs intervention'],
  ['failed', 'Onboarding'],
] as const;
const frequent = ['open', 'overdue', 'today', 'demos', 'proposals', 'attention'];
const groups = [
  ['Plan work', ['upcoming', 'missing', 'nurture', 'pilots', 'unassigned']],
  ['Commercials & review', ['expiring', 'quotes', 'reviews', 'failed']],
  ['Outcomes', ['won', 'renewals', 'lost', 'all']],
] as const;
const key = (item: Opportunity) => item.id;
const Divider = () => <View style={{ height: 10 }} />;
function FilterStrip({
  items,
  value,
  onChange,
}: {
  items: readonly (readonly [string, string])[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator
      contentContainerStyle={ui.rail}
      keyboardShouldPersistTaps="handled"
    >
      <Choice<string> items={items} value={value} onChange={onChange} />
    </ScrollView>
  );
}
const DealRow = React.memo(function DealRow({
  item,
  open,
  table = false,
}: {
  item: Opportunity;
  open: (id: string) => void;
  table?: boolean;
}) {
  const { palette } = useSalesLayout();
  const closed = item.outcome !== 'OPEN';
  const badge = closed ? item.outcome : item.stage;
  const due = item.due_at && formatTime(item.due_at);
  const review =
    item.review_status === 'SUBMITTED'
      ? item.review_outcome
        ? label(item.review_outcome) + ' request'
        : 'Awaiting decision'
      : item.review_status === 'FAILED'
      ? 'Handoff failed'
      : item.approval === 'PENDING' && item.quote_status === 'DRAFT'
      ? 'Quote review'
      : item.parked
      ? 'Nurture'
      : item.attention;
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.name}, ${label(badge)}`}
      onPress={() => open(item.id)}
      hoverColor={palette.inset}
      style={({ focused, hovered }) => [
        ui.panel,
        table && styles.table,
        {
          backgroundColor: focused ? palette.inset : palette.surface,
          borderColor: focused || hovered ? palette.action : palette.line,
        },
      ]}
    >
      <View style={table ? styles.identity : ui.stack}>
        <Text style={[ui.body, { color: palette.ink, fontWeight: '700' }]} numberOfLines={2}>
          {item.name}
        </Text>
        <Text style={[ui.caption, { color: palette.muted }]}>
          {[item.owner || 'Unassigned', !closed && item.days != null ? item.days + 'd in stage' : '']
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      <View style={[ui.row, table && styles.status]}>
        <SalesBadge
          label={label(badge)}
          tone={item.outcome === 'WON' ? 'mint' : closed ? 'slate' : 'lavender'}
        />
        {!!review && (
          <SalesBadge
            label={review}
            tone={review === 'Overdue' || review === 'Handoff failed' ? 'rose' : 'honey'}
          />
        )}
      </View>
      <View style={table ? styles.identity : ui.stack}>
        <Text style={[ui.body, { color: palette.ink }]} numberOfLines={2}>
          {closed
            ? label(item.review_status || item.outcome)
            : item.next_demo
            ? 'Demo · ' + formatTime(item.next_demo)
            : item.title || (item.parked ? 'Parked' : 'Set next action')}
        </Text>
        <Text style={[ui.caption, { color: item.attention === 'Overdue' ? palette.action : palette.muted }]}>
          {closed
            ? item.renewal_date
            : item.next_demo && due
            ? item.title + ' · ' + due
            : due || item.expected_close || 'No due date'}
        </Text>
      </View>
      <View style={[ui.spread, table && styles.value]}>
        <Text style={[ui.body, { color: palette.ink, fontWeight: '700' }]}>
          {money(item.amount, item.currency)}
        </Text>
        <ArrowUpRight size={17} color={palette.action} />
      </View>
    </MotionPressable>
  );
});
function Capture({ data, done }: { data: Pipeline; done: (id: string) => void }) {
  const [fields, update] = useState<Fields>({ title: 'Call the principal' });
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => update((old) => ({ ...old, [k]: v }));
  let due = '';
  try {
    due = indiaTime(fields.date, fields.time ?? '10:00');
  } catch {
    /* Incomplete date or time. */
  }
  const ready =
    fields.name?.trim() &&
    (fields.phone?.trim() || fields.email?.trim()) &&
    (!data.permissions.assign || fields.owner_id) &&
    fields.title?.trim() &&
    due &&
    Date.parse(due) > Date.now();
  const save = async () => {
    if (!ready || busy) return;
    try {
      setBusy(true);
      setError('');
      const result = await salesApi.create({ ...fields, due_at: due });
      done(result.id);
    } catch (e) {
      setError(salesError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={ui.group}>
      <SalesHeading
        title="School details"
        description="Enter the school name and a phone number or email. We’ll check for duplicates before creating the opportunity."
      />
      <Form
        fields={fields}
        set={set}
        items={[
          ['name', 'School name'],
          ['city', 'City'],
          ['phone', 'School phone', 'tel'],
          ['email', 'Email', 'email'],
        ]}
      />
      {data.permissions.assign && (
        <>
          <Copy>Assign to</Copy>
          <Choice
            items={data.team
              .filter((t) => t.role !== 'TERRITORY_SUPER_ADMIN')
              .map((t) => [t.owner_id, t.name] as const)}
            value={fields.owner_id}
            onChange={(v) => set('owner_id', v)}
          />
        </>
      )}
      <SalesHeading title="First follow-up" description="Choose a future date and time in India." />
      <Form fields={fields} set={set} items={[['title', 'First action']]} />
      <When fields={fields} set={set} />
      {!!error && <Copy tone="error">{error}</Copy>}
      {!!fields.date && (!due || Date.parse(due) <= Date.now()) && (
        <Copy tone="warning">Choose a future time for the first action.</Copy>
      )}
      <Button title="Create opportunity" disabled={!ready} loading={busy} onPress={save} />
    </View>
  );
}
export default function PipelineScreen({ approval = false }: { approval?: boolean }) {
  const params = useLocalSearchParams<{
    view?: string;
    account?: string;
    owner?: string;
    confidence?: string;
    stage?: string;
    callbacks?: string;
    create?: string;
  }>();
  const { role, isFounder, user } = useAuth();
  const router = useRouter();
  const { wide, palette } = useSalesLayout();
  const teamReview = approval && role === 'SALES_MANAGER';
  const initialView = teamReview ? 'team_reviews' : approval ? 'reviews' : params.view || 'open';
  const [callbacks, showCallbacks] = useState(params.callbacks === '1' && !approval);
  const [view, setView] = useState(initialView);
  const [board, setBoard] = useState(false),
    [showFilters, setShowFilters] = useState(false);
  const [stage, setStage] = useState(params.stage || ''),
    [owner, setOwner] = useState(params.owner || '');
  const [q, setQuery] = useState(''),
    [search, setSearch] = useState('');
  const [data, setData] = useState<Pipeline>(),
    [busy, setBusy] = useState(true),
    [error, setError] = useState('');
  const [selected, select] = useState(''),
    [create, setCreate] = useState(!approval && params.create === '1');
  React.useEffect(() => {
    setView(initialView);
    setStage(params.stage || '');
    setOwner(params.owner || '');
    showCallbacks(!approval && params.callbacks === '1');
    setCreate(!approval && params.create === '1');
  }, [initialView, params.stage, params.owner, params.callbacks, params.create, approval]);
  const request = useRef<AbortController | undefined>(undefined);
  const list = useRef<FlatList<Opportunity>>(null);
  const boardMode = wide && board && !approval;
  React.useEffect(() => {
    const timer = setTimeout(() => setSearch(q.trim()), 250);
    return () => clearTimeout(timer);
  }, [q]);
  const query = useMemo(
    () => ({
      view,
      q: search,
      stage,
      owner,
      account: params.account || '',
      confidence: view === 'forecast' ? params.confidence || '' : '',
    }),
    [view, search, stage, owner, params.account, params.confidence]
  );
  const load = useCallback(
    async (offset = 0) => {
      request.current?.abort();
      const ctrl = new AbortController();
      request.current = ctrl;
      setBusy(true);
      setError('');
      try {
        const page = await salesApi.list({ ...query, offset: String(offset) }, ctrl.signal);
        if (!ctrl.signal.aborted)
          setData((old) =>
            offset && old
              ? { ...page, rows: [...new Map([...old.rows, ...page.rows].map((r) => [r.id, r])).values()] }
              : page
          );
      } catch (e) {
        if (!ctrl.signal.aborted) setError(salesError(e));
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    },
    [query]
  );
  useFocusEffect(
    useCallback(() => {
      setData(undefined);
      void load();
      return () => request.current?.abort();
    }, [load, user?.id])
  );
  const open = useCallback(
    (id: string) => {
      if (wide) select(id);
      else
        router.push({
          pathname: '/(app)/sales/deal/[id]',
          params: {
            id,
            tab:
              view === 'quotes' || view === 'expiring' || view === 'proposals'
                ? 'Commercials'
                : view === 'demos'
                ? 'Activity'
                : view === 'failed' || view === 'reviews' || view === 'pilots' || teamReview
                ? 'Implementation'
                : 'Overview',
          },
        } as never);
    },
    [wide, router, view, teamReview]
  );
  const render = useCallback(
    ({ item }: { item: Opportunity }) => <DealRow item={item} open={open} table={wide} />,
    [wide, open]
  );
  const refresh = useCallback(() => {
    void load();
  }, [load]);
  const title = teamReview
    ? 'Team reviews'
    : approval
    ? 'Founder approvals'
    : role === 'SALES_MANAGER'
    ? 'Team pipeline'
    : isFounder
    ? 'SchoolIMS pipeline'
    : 'My sales pipeline';
  const values = data?.value
    ? Object.entries(data.value)
        .map(([c, n]) => money(n, c))
        .join(' · ')
    : '';
  const counts = approval
    ? ([
        ['reviews', 'Decisions', CheckCheck, 'mint'],
        ['quotes', 'Quote review', BriefcaseBusiness, 'lavender'],
        ['attention', 'Needs attention', Flag, 'honey'],
        ['failed', 'Handoffs', Clock3, 'rose'],
      ] as const)
    : ([
        ['open', 'Open deals', BriefcaseBusiness, 'lavender'],
        ['overdue', 'Overdue', Clock3, 'rose'],
        ['today', 'Due today', CalendarDays, 'blue'],
        ['attention', 'Needs attention', Flag, 'honey'],
      ] as const);
  const allFilters: readonly (readonly [string, string])[] = data?.permissions.assign
    ? [...filters, ['unassigned', 'Unassigned']]
    : filters;
  const activeName = allFilters.find(([id]) => id === view)?.[1];
  const clearFilters = () => {
    setView(approval ? initialView : 'open');
    setOwner('');
    setStage('');
    setQuery('');
    if (params.account || params.confidence || params.stage || params.owner)
      router.setParams({
        account: '',
        confidence: '',
        stage: '',
        owner: '',
        view: approval ? initialView : 'open',
        create: '',
        callbacks: '',
      });
  };
  const header = (
    <View style={[ui.group, { paddingBottom: 16 }]}>
      <SalesHero
        title={title}
        context={
          teamReview
            ? 'Sales management'
            : approval
            ? 'Founder review'
            : 'SchoolIMS · ' + (data ? data.open + ' open' : 'Sales')
        }
        subtitle={
          teamReview
            ? 'Review losses and disqualifications submitted by your direct reports.'
            : approval
            ? 'Review pricing exceptions, customer decisions and school handoffs.'
            : values
            ? values + ' in open opportunities'
            : 'Choose a school to record progress and plan the next conversation.'
        }
        icon={approval ? CheckCheck : BriefcaseBusiness}
        action={
          !approval && data?.permissions.capture
            ? { label: 'New opportunity', onPress: () => setCreate(true) }
            : undefined
        }
      />
      {!teamReview && wide ? (
        <SalesMetrics
          items={counts.map(([k, title, icon, tone]) => ({
            label: title,
            value: data?.[k] ?? '—',
            icon,
            tone,
            onPress: () => setView(k),
          }))}
        />
      ) : (
        !teamReview && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={ui.rail}>
            {counts.map(([k, title, Icon, tone]) => (
              <MotionPressable
                key={k}
                accessibilityRole="button"
                accessibilityLabel={title + ' ' + (data?.[k] ?? '')}
                onPress={() => setView(k)}
                style={({ focused }) => [
                  styles.mini,
                  {
                    backgroundColor: palette.surface,
                    borderColor: focused || view === k ? palette.action : palette.line,
                  },
                ]}
              >
                <View style={ui.spread}>
                  <Icon color={palette.action} size={16} />
                  <SalesBadge label={String(data?.[k] ?? '—')} tone={tone} />
                </View>
                <Text style={[ui.caption, { color: palette.ink }]}>{title}</Text>
              </MotionPressable>
            ))}
          </ScrollView>
        )
      )}
      <View style={ui.spread}>
        <SalesHeading
          title={
            view === 'forecast'
              ? 'This month’s forecast'
              : `${activeName ? activeName + ' · ' : ''}${data?.total ?? '—'} ${
                  data?.total === 1 ? 'opportunity' : 'opportunities'
                }`
          }
        />
        {!wide && (
          <Button
            title={showFilters ? 'Close' : stage || owner ? 'Filtered' : 'Filters & more'}
            variant="outline"
            onPress={() => setShowFilters(!showFilters)}
          />
        )}
        {(wide || showFilters) && (
          <View style={[ui.row, { maxWidth: '100%' }]}>
            <Button title="Refresh" variant="ghost" onPress={refresh} disabled={busy} />
            {!approval && data?.permissions.write && (
              <Button title="Field follow-ups" variant="outline" onPress={() => showCallbacks(true)} />
            )}
            {!approval && (
              <Button
                title="Performance"
                variant="outline"
                onPress={() => router.push('/(app)/sales/performance' as never)}
              />
            )}
            {(data?.permissions.review || data?.permissions.review_losses) && !approval && (
              <Button
                title={role === 'SALES_MANAGER' ? 'Team reviews' : 'Approvals'}
                variant="outline"
                onPress={() => router.push('/(app)/sales/approvals' as never)}
              />
            )}
            {!approval && (role === 'SALES_MANAGER' || role === 'SALES_EXECUTIVE') && (
              <Button
                title={role === 'SALES_MANAGER' ? 'Team & schools' : 'Assigned schools'}
                variant="outline"
                onPress={() => router.push('/(app)/sales/operations' as never)}
              />
            )}
          </View>
        )}
      </View>
      <View style={ui.row}>
        <View style={ui.grow}>
          <Input
            value={q}
            onChangeText={setQuery}
            placeholder="Search school, name or phone"
            accessibilityLabel="Search opportunities"
          />
        </View>
        {wide && (
          <Button
            title={showFilters ? 'Hide filters' : stage || owner ? 'Filters applied' : 'Filters'}
            variant="outline"
            onPress={() => setShowFilters(!showFilters)}
          />
        )}
        {wide && !approval && (
          <Button
            title={board ? 'Table view' : 'Board view'}
            variant="outline"
            onPress={() => setBoard(!board)}
          />
        )}
      </View>
      {!!(params.account || stage || owner || (view === 'forecast' && params.confidence)) && (
        <View style={ui.row}>
          {!!params.account && <SalesBadge label="Selected school" tone="blue" />}
          {!!stage && <SalesBadge label={label(stage)} tone="blue" />}
          {!!owner && (
            <SalesBadge
              label={data?.team.find((t) => t.owner_id === owner)?.name || 'Selected owner'}
              tone="blue"
            />
          )}
          {view === 'forecast' && !!params.confidence && (
            <SalesBadge label={label(params.confidence)} tone="blue" />
          )}
          <Button title="Show all deals" size="sm" variant="ghost" onPress={clearFilters} />
        </View>
      )}
      {!teamReview && (
        <FilterStrip
          items={approval ? approvals : allFilters.filter(([key]) => frequent.includes(key) || key === view)}
          value={view}
          onChange={setView}
        />
      )}
      {showFilters && (
        <SalesPanel title="Filter opportunities">
          {!approval &&
            groups.map(([name, keys]) => (
              <View key={name} style={ui.stack}>
                <Copy tone="strong">{name}</Copy>
                <Choice
                  items={allFilters.filter(([id]) => (keys as readonly string[]).includes(id))}
                  value={view}
                  onChange={(v) => {
                    setView(v);
                    setShowFilters(false);
                  }}
                />
              </View>
            ))}
          <Copy tone="strong">Deal stage</Copy>
          <Choice
            items={['', ...stages].map((s) => [s, s ? label(s) : 'All stages'] as const)}
            value={stage}
            onChange={setStage}
          />
          {data && data.team.length > 1 && (
            <Choice
              items={[['', 'All owners'], ...data.team.map((t) => [t.owner_id, t.name] as const)]}
              value={owner}
              onChange={setOwner}
            />
          )}
          <Button title="Clear filters" variant="ghost" onPress={clearFilters} />
        </SalesPanel>
      )}
      {!!error && (
        <SalesPanel title="Couldn’t refresh opportunities" tone="rose">
          <Copy tone="error">{error}</Copy>
          <Button title="Retry" onPress={refresh} />
        </SalesPanel>
      )}
      {busy && !data && <SkeletonCard />}
      {wide && !boardMode && !!data?.rows.length && (
        <View style={[styles.table, { paddingHorizontal: theme.spacing.md }]}>
          {['School & owner', 'Stage', 'Next action', 'Value'].map((t, i) => (
            <View key={t} style={i === 1 ? styles.status : i === 3 ? styles.value : styles.identity}>
              <Copy>{t}</Copy>
            </View>
          ))}
        </View>
      )}
      {boardMode && data && (
        <ScrollView horizontal contentContainerStyle={ui.rail}>
          {stages
            .filter((s) => !stage || stage === s)
            .map((s) => (
              <View key={s} style={[styles.column, { backgroundColor: palette.inset }]}>
                <View style={ui.spread}>
                  <Text style={[ui.body, { color: palette.ink }]}>{label(s)}</Text>
                  <SalesBadge label={String(data.stages?.[s] || 0)} tone="lavender" />
                </View>
                <FlatList
                  data={data.rows.filter((r) => r.stage === s)}
                  keyExtractor={key}
                  renderItem={({ item }) => <DealRow item={item} open={open} />}
                  ItemSeparatorComponent={Divider}
                  nestedScrollEnabled
                  initialNumToRender={4}
                  ListEmptyComponent={<Copy>No loaded deals</Copy>}
                />
              </View>
            ))}
        </ScrollView>
      )}
    </View>
  );
  return (
    <View style={[ui.grow, { backgroundColor: palette.canvas }]}>
      <FlatList
        ref={list}
        data={boardMode ? [] : data?.rows || []}
        renderItem={render}
        keyExtractor={key}
        ItemSeparatorComponent={Divider}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={ui.page}
        initialNumToRender={10}
        windowSize={7}
        refreshControl={<RefreshControl refreshing={busy && !!data} onRefresh={refresh} />}
        ListHeaderComponent={header}
        ListEmptyComponent={
          !busy && !error && !data?.rows.length ? (
            <SalesEmpty
              title="No matching opportunities"
              icon={Search}
              description="Try another queue or clear your search."
            />
          ) : null
        }
        ListFooterComponent={
          <View style={ui.group}>
            {!!data && data.rows.length < data.total && (
              <Button
                title={`Load more · ${data.rows.length} of ${data.total}`}
                loading={busy}
                onPress={() => load(data.rows.length)}
              />
            )}
          </View>
        }
      />
      {callbacks && data?.permissions.write && (
        <FieldCallbacks close={() => showCallbacks(false)} refresh={refresh} />
      )}
      {!!selected && (
        <Drawer visible title="Opportunity" width={730} onClose={() => select('')}>
          <DealContent
            key={selected}
            id={selected}
            onSaved={refresh}
            initialTab={
              view === 'quotes' || view === 'expiring' || view === 'proposals'
                ? 'Commercials'
                : view === 'demos'
                ? 'Activity'
                : view === 'failed' || view === 'reviews' || view === 'pilots' || teamReview
                ? 'Implementation'
                : 'Overview'
            }
          />
        </Drawer>
      )}
      {create && data?.permissions.capture && (
        <Drawer visible title="New SchoolIMS opportunity" width={620} onClose={() => setCreate(false)}>
          <Capture
            data={data}
            done={(id) => {
              setCreate(false);
              refresh();
              if (wide) select(id);
              else router.push({ pathname: '/(app)/sales/deal/[id]', params: { id } } as never);
            }}
          />
        </Drawer>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  mini: {
    minWidth: 101,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    gap: theme.spacing.xs,
    padding: theme.spacing.sm,
  },
  table: { flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center' },
  identity: { flex: 1.3, minWidth: 0, gap: theme.spacing.xs },
  status: { flex: 1, minWidth: 0 },
  value: { width: 140 },
  column: {
    width: 295,
    height: 620,
    borderRadius: borderRadius.lg,
    padding: theme.spacing.sm,
    gap: theme.spacing.sm,
  },
});
