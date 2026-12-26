import React, { useState, useCallback, useRef, useEffect } from 'react';
import {
  View,
  ScrollView,
  TextInput,
  Pressable,
  Text,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CheckSquare,
  Square,
  Search,
  Plus,
  ArrowUpRight,
  SlidersHorizontal,
  ChevronRight,
  RefreshCw,
  UserPlus,
} from 'lucide-react-native';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import { brandColors as b } from '../../constants/experienceColors';
import { Drawer } from '../../components/ui/Drawer';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { tasks, Task, Member, Page, Load, show, Fields, estimate, options, problem } from '../../api/tasks';
import { Assign, PlanForm, ImportForm, AccessForm } from './Forms';
import { Action, Card, Field, Pill, Row, Tag, Txt, s, useForm, useAction } from './ui';
const metrics: Fields = {
  active: 'Active scope',
  ready: 'Ready',
  waiting: 'Waiting',
  parked: 'Parked',
  unassigned: 'Unassigned',
  blocked: 'Blocked',
  overdue: 'Overdue',
  review: 'In review',
  done: 'Accepted',
  reopened: 'Reopened',
  unestimated: 'No estimate',
  undated: 'No target date',
  archived: 'Archived',
};
const nav = ['Overview', 'All tasks', 'My work', 'Team workload', 'Review queue'];
type Pick = (t: Task) => void;
function Stats({ data, open }: { data: Page; open: (key: string) => void }) {
  const { colors, isDark } = useTheme(),
    n = data.totals;
  const [more, toggle] = useState(false);
  const compact = useWindowDimensions().width < 740;
  return (
    <View style={s.stack}>
      <View style={[s.row, { alignItems: 'stretch' }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View accepted tasks"
          onPress={() => open('done')}
          style={{
            flexGrow: 1,
            flexBasis: compact ? '100%' : '28%',
            backgroundColor: isDark ? b.redNight : b.redDark,
            borderRadius: 16,
            padding: 20,
            gap: 10,
            justifyContent: 'center',
          }}
        >
          <Row style={{ justifyContent: 'space-between' }}>
            <Txt color="white" bold>
              Accepted completion
            </Txt>
            <ArrowUpRight color="white" size={18} />
          </Row>
          <Row>
            <Txt size={34} bold color="white">
              {n.percent == null ? '—' : n.percent + '%'}
            </Txt>
            <Txt color="white">
              {n.done} of {n.active} active
            </Txt>
          </Row>
          <View style={{ backgroundColor: '#ffffff40', height: 7, borderRadius: 6 }}>
            <View
              style={{
                height: 7,
                borderRadius: 6,
                width: ((n.percent || 0) + '%') as any,
                backgroundColor: b.honey,
              }}
            />
          </View>
          <Txt color="white" size={13}>
            {n.low == null ? 'Estimates unknown' : n.low + '–' + n.high + ' h estimated'} · {n.actual} h logged
          </Txt>
        </Pressable>
        <View
          style={{
            flexGrow: 2,
            flexBasis: compact ? '100%' : '65%',
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          {['active', 'ready', 'waiting', 'parked', 'unassigned', 'blocked', 'overdue', 'review'].map((k) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={metrics[k] + ' ' + n[k]}
              onPress={() => open(k)}
              style={({ pressed }) => ({
                backgroundColor: pressed ? colors.hover : colors.card,
                borderColor: colors.border,
                borderWidth: 1,
                flexBasis: compact ? '46%' : '22%',
                flexGrow: 1,
                padding: 13,
                gap: 5,
                borderRadius: 14,
              })}
            >
              <Txt muted size={13} bold>
                {metrics[k]}
              </Txt>
              <Row style={{ justifyContent: 'space-between' }}>
                <Txt size={23} bold color={k === 'ready' ? colors.success : undefined}>
                  {n[k]}
                </Txt>
                <ChevronRight size={15} color={colors.textSecondary} />
              </Row>
            </Pressable>
          ))}
        </View>
      </View>
      <Row>
        <Txt bold>{n.total} top-level tasks</Txt>
        <Txt muted size={13}>
          {n.low != null && n.high != null
            ? ((n.low + n.high) / 2 / data.settings.hours_per_day).toFixed(1) + ' estimated person-days · '
            : ''}
          Planning at {data.settings.hours_per_day} focused h/day · {data.settings.timezone}
        </Txt>
        <Pill label={more ? 'Fewer metrics' : 'More metrics'} onPress={() => toggle(!more)} />
      </Row>
      {more && (
        <Row>
          {['done', 'reopened', 'unestimated', 'undated', 'archived'].map((k) => (
            <Pill label={metrics[k] + ' ' + n[k]} key={k} onPress={() => open(k)} />
          ))}
        </Row>
      )}
    </View>
  );
}
function Table({
  rows,
  open,
  assign,
  selected,
  pick,
  board,
  sort,
  order,
  compact = false,
}: {
  rows: Task[];
  open: Pick;
  assign: Pick;
  selected: Task[];
  pick: Pick;
  board: boolean;
  sort: (k: string) => void;
  order: Fields;
  compact?: boolean;
}) {
  const { colors } = useTheme(),
    phone = useWindowDimensions().width < 880;
  const ownerAction = (t: Task) => {
    const label = t.owner_id ? 'Reassign' : 'Assign';
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label + ' ' + t.external_id}
        onPress={() => assign(t)}
        style={({ pressed }) => ({
          alignSelf: 'flex-start',
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 36,
          paddingHorizontal: 9,
          borderWidth: 1,
          borderRadius: 10,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.hover : colors.card,
        })}
      >
        <UserPlus size={15} color={colors.textPrimary} />
        <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      </Pressable>
    );
  };
  const toggle = (t: Task) => {
    const chosen = selected.some((r) => r.id === t.id),
      Icon = chosen ? CheckSquare : Square;
    return t.manage && t.active && !t.valid && t.stage !== 'in_review' ? (
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={'Select ' + t.external_id}
        accessibilityState={{ checked: chosen }}
        onPress={() => pick(t)}
        style={{ padding: 7 }}
      >
        <Icon color={chosen ? b.red : colors.textSecondary} size={20} />
      </Pressable>
    ) : (
      <View style={{ width: 34 }} />
    );
  };
  const card = (t: Task) => (
    <Card key={t.id} style={{ padding: 14 }}>
      <Row>
        {toggle(t)}
        <Txt bold>{t.external_id}</Txt>
        <Tag value={t.priority} />
        <Tag value={t.status} />
      </Row>
      <Pressable accessibilityRole="button" onPress={() => open(t)} style={{ gap: 7 }}>
        <Txt bold>{t.title}</Txt>
        <Txt size={13} muted>
          {t.product} · {estimate(t)} · {t.suggested_role}
        </Txt>
        <Txt size={13}>
          Owner · {t.owner || 'Unassigned'} Review · {t.reviewer || 'Unset'}
        </Txt>
        <Txt size={13}>
          Target · {t.due_on || 'Unset'} {t.overdue ? '· Overdue' : ''}
        </Txt>
        {!!t.depends_on.length && (
          <Txt muted size={13}>
            Needs {t.depends_on.join(', ')}
          </Txt>
        )}
        {!!t.next_step && <Txt>Next · {t.next_step}</Txt>}
        {!!t.feedback && <Txt>Review · {t.feedback}</Txt>}
        {t.blocker && <Txt>Blocked · {t.blocker.reason}</Txt>}
        {t.stage === 'in_review' && (
          <>
            <Txt bold>Review age · {age(t.submitted_at)}</Txt>
            {t.latest_submission && (
              <>
                <Txt>{t.latest_submission.output}</Txt>
                <Txt muted size={13}>
                  {t.latest_submission.evidence_count} files / links ·{' '}
                  {t.latest_submission.has_result
                    ? 'Test documented'
                    : t.latest_submission.evidence_count
                    ? 'Evidence provided'
                    : 'Missing evidence'}
                </Txt>
                <Txt muted size={13}>
                  Updated · {t.latest_submission.changed.map(show).join(', ') || 'No changes'}
                </Txt>
              </>
            )}
            <Txt bold>{t.review ? 'Review submission' : 'View submission'}</Txt>
          </>
        )}
      </Pressable>
      {t.manage && t.available_owner_ids && ownerAction(t)}
    </Card>
  );
  if (!rows.length)
    return (
      <Card>
        <Txt bold>No matching tasks</Txt>
        <Txt muted>Check your filters or open a different view.</Txt>
      </Card>
    );
  if (board)
    return (
      <ScrollView horizontal>
        <View style={[s.row, { alignItems: 'flex-start', flexWrap: 'nowrap' }]}>
          {[...new Set(rows.map((t) => t.status))].map((k) => (
            <View key={k} style={{ width: 278, gap: 10 }}>
              <Txt bold>
                {show(k)} · {rows.filter((t) => t.status === k).length}
              </Txt>
              {rows.filter((t) => t.status === k).map(card)}
            </View>
          ))}
        </View>
      </ScrollView>
    );
  if (phone) return <View style={{ gap: 10 }}>{rows.map(card)}</View>;
  const cols: [string, string, number][] = [
    ['external_id', 'ID', 68],
    ['title', 'Assignment', compact ? 286 : 245],
    ['priority', 'Priority', 78],
    ['status', 'Status', 123],
    ['hours_low', 'Estimate', 89],
    ['owner', 'Owner', 117],
    ['due_on', 'Target', 104],
    ['reviewer', 'Reviewer', 119],
    ['suggested_role', 'Suggested role', 135],
    ['depends_on', 'Needs', 144],
  ];
  if (compact) cols.splice(6);
  const width = cols.reduce((s, col) => s + col[2], 60);
  const ownerIndex = cols.findIndex(([key]) => key === 'owner');
  const cells = (t: Task, columns: typeof cols) =>
    columns.map(([k, , w]) => (
      <View key={k} style={{ width: w, flexGrow: k === 'title' ? 1 : 0, paddingRight: 10 }}>
        {k === 'title' ? (
          <>
            <Txt bold>{t.title}</Txt>
            <Txt size={12} muted>
              {t.product}
              {compact ? ' · ' + t.suggested_role : ''}
            </Txt>
          </>
        ) : k === 'priority' || k === 'status' ? (
          <Tag value={t[k]} />
        ) : (
          <Txt size={13} bold={k === 'external_id'} muted={k !== 'external_id'}>
            {k === 'hours_low'
              ? estimate(t)
              : k === 'depends_on'
              ? t.depends_on.join(', ') || '—'
              : (t as any)[k] || '—'}
          </Txt>
        )}
      </View>
    ));
  return (
    <ScrollView horizontal contentContainerStyle={{ minWidth: '100%' }}>
      <View
        style={{
          flexGrow: 1,
          minWidth: width,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: 14,
          overflow: 'hidden',
        }}
      >
        <View
          style={{ flexDirection: 'row', paddingVertical: 14, paddingLeft: 45, backgroundColor: colors.inputBg }}
        >
          {cols.map(([k, title, w]) => (
            <Pressable
              key={k}
              accessibilityRole="button"
              disabled={k === 'depends_on'}
              style={{ width: w, flexGrow: k === 'title' ? 1 : 0 }}
              onPress={() => sort(k)}
            >
              <Txt size={12} bold muted>
                {title}
                {order.sort === k ? (order.desc === '1' ? ' ↓' : ' ↑') : ''}
              </Txt>
            </Pressable>
          ))}
        </View>
        {rows.map((t) => (
          <View
            key={t.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 11,
              borderTopWidth: 1,
              borderColor: colors.borderSubtle,
            }}
          >
            {toggle(t)}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Open ' + t.external_id + ' ' + t.title}
              onPress={() => open(t)}
              style={({ pressed }) => [
                s.line,
                { flex: 1, gap: 0, paddingVertical: 13, backgroundColor: pressed ? colors.hover : colors.card },
              ]}
            >
              {cells(t, cols.slice(0, ownerIndex))}
            </Pressable>
            <View style={{ width: cols[ownerIndex][2], paddingRight: 10, paddingVertical: 6, gap: 3 }}>
              {t.manage && t.available_owner_ids ? (
                <>
                  {!!t.owner && <Txt size={13}>{t.owner}</Txt>}
                  {ownerAction(t)}
                </>
              ) : (
                <Txt size={13} muted>{t.owner || 'Unassigned'}</Txt>
              )}
            </View>
            {!compact && (
              <Pressable
                accessible={false}
                tabIndex={-1}
                onPress={() => open(t)}
                style={[s.line, { gap: 0, paddingVertical: 13 }]}
              >
                {cells(t, cols.slice(ownerIndex + 1))}
              </Pressable>
            )}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
export function age(at: string) {
  const min = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60000));
  return min < 60 ? min + ' min' : min < 1440 ? Math.floor(min / 60) + ' h' : Math.floor(min / 1440) + ' days';
}
function Workload({
  load,
  period,
  setPeriod,
  admin,
  edit,
  go,
  daily,
  refresh,
}: {
  load: Load;
  period: Fields;
  setPeriod: (v: Fields) => void;
  admin: boolean;
  edit: (p: Member) => void;
  go: (id: string) => void;
  daily: number;
  refresh: () => void;
}) {
  const { field, values } = useForm({ start: load.from, end: load.to, daily: String(daily) });
  const { run, error } = useAction();
  return (
    <View style={s.stack}>
      <Card>
        <Txt bold>Capacity by owner</Txt>
        <Txt muted>
          Load includes overdue tasks and work due through the end date. Undated work is listed separately.
          Available hours are supplied for the exact period.
        </Txt>
        <Row>
          {field('start', 'From')}
          {field('end', 'Through')}
          <Action title="Apply period" onPress={() => setPeriod({ start: values.start, end: values.end })} />
        </Row>
        {admin && (
          <Row>
            {field('daily', 'Focused hours per person-day')}
            <Action
              title="Save assumption"
              onPress={() =>
                run(async () => {
                  await tasks.post('/access', { hours_per_day: Number(values.daily) });
                  refresh();
                })
              }
            />
          </Row>
        )}
        {error}
      </Card>
      {load.people.map((p) => (
        <Card key={p.id}>
          <Row>
            <View style={s.grow}>
              <Txt bold size={16}>
                {p.name}
              </Txt>
              <Txt muted>
                {p.workforce || 'Type unconfirmed'} · {p.team || 'Team unset'} ·{' '}
                {p.active ? 'Active' : 'Unavailable'}
              </Txt>
            </View>
            <View style={s.grow}>
              <Txt bold>
                {p.hours ?? 'Unknown'} h due · {p.capacity ?? 'Unknown'} capacity
              </Txt>
              <Txt muted>
                {p.available ?? 'Unknown'} available · {p.total ?? 'Unknown'} h open · {p.missing} missing
                estimates · {p.undated} undated
              </Txt>
            </View>
            {p.conflict && <Txt bold>Over capacity</Txt>}
            {admin && <Action title="Access & capacity" onPress={() => edit(p)} />}
          </Row>
          {!!p.assignments.length && (
            <Row>
              {p.assignments.map((a) => (
                <Pill
                  key={a.id}
                  label={a.code + ' · ' + (a.hours ?? '?') + ' h · ' + (a.due_on || 'Undated')}
                  onPress={() => go(a.id)}
                />
              ))}
            </Row>
          )}
        </Card>
      ))}
    </View>
  );
}
export default function Workspace() {
  const { can, user } = useAuth(),
    admin = can('tasks.admin'),
    manager = admin || can('tasks.manage');
  const { colors } = useTheme(),
    router = useRouter();
  const [tab, setTab] = useState(manager ? 0 : 2),
    [query, setQuery] = useState<Fields>({}),
    [workforce, setWorkforce] = useState(manager ? 'intern' : '');
  const [data, setData] = useState<Page>(),
    [load, setLoad] = useState<Load>(),
    [period, setPeriod] = useState<Fields>({});
  const [filterPanel, toggle] = useState(false),
    [board, setBoard] = useState(false),
    [panel, setPanel] = useState(''),
    [person, setPerson] = useState<Member>(),
    [saved, setSaved] = useState<Fields>(),
    [notice, setNotice] = useState('');
  const [selected, select] = useState<Task[]>([]),
    [ownerTaskId, setOwnerTaskId] = useState<string>(),
    [refresh, update] = useState(0),
    [loading, setLoading] = useState(false),
    [err, setErr] = useState('');
  const { run, error } = useAction(),
    screen = useRef<ScrollView>(null);
  const storeKey = 'work.filters.' + user?.id + '.' + data?.settings.org;
  useEffect(() => {
    if (data)
      AsyncStorage.getItem(storeKey)
        .then((v) => setSaved(v ? JSON.parse(v) : undefined))
        .catch(() => {});
  }, [storeKey]);
  useFocusEffect(
    useCallback(() => {
      tasks.post('/reminders').catch(() => {});
    }, [])
  );
  const params: Fields = {
    ...query,
    workforce: tab === 2 || tab === 4 ? '' : workforce,
    ...(tab === 2
      ? { mine: '1' }
      : tab === 4
      ? { reviews: '1', sort: 'submitted_at' }
      : tab === 0
      ? { metric: 'ready', sort: 'priority' }
      : {}),
    size: board ? '100' : '25',
  };
  useFocusEffect(
    useCallback(() => {
      let live = true;
      setErr('');
      setLoading(true);
      const timer = setTimeout(
        () => {
          Promise.all([tasks.list(params), manager ? tasks.workload(period) : Promise.resolve(undefined)])
            .then(([page, team]) => {
              if (live) {
                // Assigning the last unassigned task on a page can remove that page.
                const lastPage = Math.max(1, Math.ceil(page.count / page.size));
                if (page.page > lastPage) {
                  goToPage(lastPage);
                  return;
                }
                setData(page);
                setLoad(team);
              }
            })
            .catch((e) => {
              if (live) {
                setErr(problem(e));
                setData(undefined);
              }
            })
            .finally(() => {
              if (live) setLoading(false);
            });
        },
        query.q ? 230 : 0
      );
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [query, tab, workforce, period, refresh, board, manager])
  );
  function go(id: string) {
    router.push(('/(app)/tasks/' + id) as any);
  }
  function change(next: number, q: Fields = {}) {
    setTab(next);
    setQuery(q);
    setBoard(false);
    select([]);
    toggle(false);
    setNotice('');
    screen.current?.scrollTo({ y: 0, animated: false });
  }
  function updateQuery(changes: Fields) {
    setQuery((q) => ({ ...q, ...changes, page: changes.page ?? '1' }));
    select([]);
  }
  function goToPage(page: number) {
    updateQuery({ page: String(page) });
    screen.current?.scrollTo({ y: 0, animated: false });
  }
  function finish(message: string) {
    setPanel('');
    setNotice(message);
    select([]);
    update((v) => v + 1);
  }
  function choose(v: string) {
    setWorkforce(v);
    setQuery(query.product ? { product: query.product } : {});
    select([]);
  }
  const first = data?.rows.filter((t) => t.priority === 'P0') || [];
  // Recheck the server's eligible owners after saving access without losing the selected person.
  const ownerTask = data?.rows.find((t) => t.id === ownerTaskId);
  const onAccessSaved = admin ? () => update((v) => v + 1) : undefined;
  const displayed = tab === 0 ? (first.length ? first : (data?.rows || []).slice(0, 5)) : data?.rows || [];
  const criteria = (k: string, label: string, items: string[][]) => (
    <Field label={label} value={query[k]} set={(v) => updateQuery({ [k]: v })} items={items} blank="Any" />
  );
  const names = load?.people.map((p) => [p.id, p.name]) || [];
  const readyHours =
    displayed.every((t) => t.hours_low != null) && displayed.length
      ? displayed.reduce((n, t) => n + t.hours_low!, 0) +
        '–' +
        displayed.reduce((n, t) => n + t.hours_high!, 0) +
        ' h'
      : '';
  const moreCount = Object.keys(query).filter(
    (k) => query[k] && !['q', 'page', 'sort', 'desc', 'metric'].includes(k) && !(tab === 1 && k === 'product')
  ).length;
  return (
    <View style={{ flex: 1 }}>
      <ScrollView ref={screen} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
        <ScreenHeader
          title="Tasks & Progress"
          rightAction={
            <Row>
              {admin && can('tasks.import') && (
                <Action title="Import" onPress={() => setPanel('Import backlog')} />
              )}
              {manager && (
                <Action
                  primary
                  title="New task"
                  icon={<Plus size={16} color="white" />}
                  onPress={() => setPanel('New task')}
                />
              )}
            </Row>
          }
        />
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            columnGap: 20,
            rowGap: 8,
            borderBottomWidth: 1,
            borderColor: colors.border,
          }}
        >
          {nav.map((label, i) =>
            (i === 3 && !manager) || (i === 4 && !can('tasks.review') && !manager) ? null : (
              <Pressable
                key={label}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === i }}
                onPress={() => change(i)}
                style={{
                  paddingTop: 6,
                  paddingBottom: 13,
                  borderBottomWidth: 3,
                  borderColor: tab === i ? b.red : 'transparent',
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: '700',
                    color: tab === i ? colors.textPrimary : colors.textSecondary,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            )
          )}
        </View>
        {tab !== 3 && (
          <Row style={{ justifyContent: 'space-between' }}>
            {tab === 2 || tab === 4 ? (
              <Txt bold>{tab === 2 ? 'Assigned to me' : 'Submitted work'}</Txt>
            ) : (
              <Row>
                {[
                  ['intern', 'Interns'],
                  ['employee', 'Employees'],
                  ['', 'Full backlog'],
                ].map(([v, label]) => (
                  <Pill key={label} label={label} active={workforce === v} onPress={() => choose(v)} />
                ))}
              </Row>
            )}
            <Row>
              {tab === 1 && (
                <Pill
                  label={board ? 'Table' : 'Board'}
                  onPress={() => {
                    setBoard(!board);
                    updateQuery({ page: '1' });
                  }}
                />
              )}
              <Action
                title={'Filters' + (moreCount ? ' (' + moreCount + ')' : '')}
                icon={<SlidersHorizontal size={16} color={colors.textPrimary} />}
                onPress={() => toggle(!filterPanel)}
              />
              {can('tasks.export') && (
                <Action
                  title="Export CSV"
                  onPress={() => run(() => tasks.save(tab === 0 ? { ...params, metric: '' } : params))}
                />
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Refresh tasks"
                style={{ padding: 10 }}
                onPress={() => update((v) => v + 1)}
              >
                <RefreshCw size={17} color={colors.textPrimary} />
              </Pressable>
            </Row>
          </Row>
        )}
        {tab === 1 && (
          <Row>
            <View style={[s.line, s.grow, s.input, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Search size={17} color={colors.textSecondary} />
              <TextInput
                style={{ flex: 1, color: colors.textPrimary, minHeight: 40 }}
                placeholderTextColor={colors.textSecondary}
                placeholder="Search ID, title, role or brief"
                accessibilityLabel="Search tasks"
                value={query.q || ''}
                onChangeText={(q) => updateQuery({ q })}
              />
            </View>
            {query.metric ? (
              <Pill active label={metrics[query.metric] + ' ×'} onPress={() => updateQuery({ metric: '' })} />
            ) : (
              <Pill label="Ready P0" onPress={() => updateQuery({ metric: 'ready', priority: 'P0' })} />
            )}
            <Pill label="Clear" onPress={() => change(1)} />
            {saved && (
              <Pill
                label="Load saved filter"
                onPress={() => {
                  const { workforce: w, ...q } = saved;
                  setWorkforce(w || '');
                  change(1, q);
                }}
              />
            )}
          </Row>
        )}
        {filterPanel && data && (
          <Card>
            <Row>
              {tab !== 1 && criteria('product', 'Product', options(data.products))}
              {criteria('team', 'Team', options(data.teams))}
              {criteria('priority', 'Priority', options(['P0', 'P1', 'P2']))}
              {criteria('stage', 'Stage', options(data.states))}
              {tab === 1 && criteria('metric', 'Queue', Object.entries(metrics))}
              {manager && criteria('person', 'Participant', names)}
              {manager && criteria('owner_id', 'Owner', names)}
              {manager && criteria('reviewer_id', 'Reviewer', names)}
              {['from', 'to'].map((k) => (
                <Field
                  key={k}
                  label={'Due ' + k}
                  placeholder="YYYY-MM-DD"
                  value={query[k]}
                  set={(v) => updateQuery({ [k]: v })}
                />
              ))}
              {tab === 1 &&
                criteria(
                  'sort',
                  'Sort by',
                  options([
                    'title',
                    'external_id',
                    'due_on',
                    'priority',
                    'hours_low',
                    'status',
                    'reviewer',
                    'owner',
                  ])
                )}
            </Row>
            <Row>
              <Action title="Reset filters" onPress={() => change(tab)} />
              {tab === 1 && (
                <Action
                  title="Save filter"
                  onPress={() =>
                    run(async () => {
                      const v = { ...query, page: '1', workforce };
                      await AsyncStorage.setItem(storeKey, JSON.stringify(v));
                      setSaved(v);
                      setNotice('Filter saved on this device');
                    })
                  }
                />
              )}
              <Action primary title="Done" onPress={() => toggle(false)} />
            </Row>
          </Card>
        )}
        {!!notice && (
          <Card style={{ paddingVertical: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Txt bold style={s.grow}>{notice}</Txt>
              <Pill label="Dismiss" onPress={() => setNotice('')} />
            </Row>
          </Card>
        )}
        {error}
        {!!err && (
          <Card>
            <Txt bold>{err}</Txt>
            <Row>
              <Action
                title="Reset"
                onPress={() => {
                  setPeriod({});
                  change(tab);
                }}
              />
              <Action title="Retry" onPress={() => update((v) => v + 1)} />
            </Row>
          </Card>
        )}
        {loading && !data && <ActivityIndicator color={b.red} />}
        {data && tab === 3 && load && (
          <Workload
            load={load}
            period={period}
            setPeriod={setPeriod}
            admin={admin}
            edit={(p) => {
              setPerson(p);
              setPanel('Access & capacity');
            }}
            go={go}
            daily={data.settings.hours_per_day}
            refresh={() => finish('Planning assumption saved')}
          />
        )}
        {data && tab !== 3 && (
          <>
            {tab === 0 && <Stats data={data} open={(k) => change(1, { ...query, metric: k, page: '1' })} />}
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ gap: 3 }}>
                <Txt bold size={19}>
                  {tab === 0
                    ? first.length
                      ? 'Ready to assign · P0'
                      : 'Ready work'
                    : data.count + (data.count === 1 ? ' task' : ' tasks')}
                </Txt>
                {tab === 0 && (
                  <Txt muted size={13}>
                    {displayed.length} ready {readyHours ? ' · ' + readyHours + ' estimated' : ''}
                  </Txt>
                )}
              </View>
              {tab === 1 && (
                <Row style={{ flexGrow: 1, maxWidth: '100%' }}>
                  {['', ...data.products].map((product) => (
                    <Pill
                      key={product}
                      label={product || 'All products'}
                      active={(query.product || '') === product}
                      onPress={() => updateQuery({ product })}
                    />
                  ))}
                </Row>
              )}
              <Row>
                {loading && <ActivityIndicator color={b.red} />}
                {manager && !!displayed.length && (
                  <Pill
                    label={selected.length ? 'Clear selection' : 'Select page'}
                    onPress={() =>
                      select(
                        selected.length
                          ? []
                          : displayed.filter((t) => t.manage && t.active && !t.valid && t.stage !== 'in_review')
                      )
                    }
                  />
                )}
                {selected.length > 0 && (
                  <Action primary title={'Assign ' + selected.length} onPress={() => setPanel('Assign work')} />
                )}
                {tab === 0 && (
                  <Action title="All ready" onPress={() => change(1, { ...query, metric: 'ready' })} />
                )}
              </Row>
            </Row>
            <Table
              rows={displayed}
              compact={tab === 0}
              open={(t) => go(t.id)}
              assign={(t) => setOwnerTaskId(t.id)}
              selected={selected}
              pick={(t) =>
                select((old) => (old.some((x) => x.id === t.id) ? old.filter((x) => x.id !== t.id) : [...old, t]))
              }
              board={board || tab === 2 || tab === 4}
              order={params}
              sort={(k) => {
                if (tab === 0) change(1, { ...query, metric: 'ready', sort: k });
                else updateQuery({ sort: k, desc: query.sort === k && query.desc !== '1' ? '1' : '0' });
              }}
            />
            {tab !== 0 && data.count > data.size && (
              <Row>
                <Action
                  title="Previous"
                  disabled={loading || data.page === 1}
                  onPress={() => goToPage(data.page - 1)}
                />
                <Txt>
                  Page {data.page} of {Math.ceil(data.count / data.size)}
                </Txt>
                <Action
                  title="Next"
                  disabled={loading || data.page * data.size >= data.count}
                  onPress={() => goToPage(data.page + 1)}
                />
              </Row>
            )}
          </>
        )}
      </ScrollView>
      {ownerTask?.available_owner_ids && load && (
        <Drawer
          visible
          title={(ownerTask.owner_id ? 'Reassign ' : 'Assign ') + ownerTask.external_id}
          width={520}
          onClose={() => setOwnerTaskId(undefined)}
        >
          <Assign
            key={ownerTask.id + ':' + ownerTask.version}
            ownerOnly
            rows={[ownerTask]}
            load={load}
            onAccessSaved={onAccessSaved}
            finish={(message) => {
              setOwnerTaskId(undefined);
              setNotice(message);
              select((old) => old.filter((t) => t.id !== ownerTask.id));
              update((v) => v + 1);
            }}
          />
        </Drawer>
      )}
      {!!panel && (
        <Drawer visible title={panel} width={590} onClose={() => setPanel('')}>
          {panel === 'Assign work' && load && (
            <Assign rows={selected} load={load} onAccessSaved={onAccessSaved} finish={finish} />
          )}
          {panel === 'Import backlog' && <ImportForm finish={finish} />}
          {panel === 'New task' && <PlanForm finish={finish} />}
          {panel === 'Access & capacity' && person && load && (
            <AccessForm person={person} load={load} finish={finish} />
          )}
        </Drawer>
      )}
    </View>
  );
}
