import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  CalendarDays, ChevronRight, CircleCheck, Clock3, Fuel, ListFilter, MapPin,
  MessageCircle, School, Search, Settings,
} from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { workspaceUi } from '../../constants/layout';
import { useTerritory } from '../../contexts/TerritoryContext';
import { type Day, type SchoolRow, errorText, pinLabel, territoryApi } from '../../services/territoryService';
import {
  Busy, Choice, Copy, Page, Section, formatDay, indiaDate, rupees, territoryStyles,
  useTerritoryLayout, useTerritoryPageStyle,
} from './territoryUi';
import { SalesOverview, useRefreshOnReturn } from './SalesOverview';
import { TerritoryManagement } from './TerritoryManagement';
import { TerritoryMileage } from './TerritoryTrip';

const tabs = [
  { key: 'today', label: 'Today', icon: Clock3 },
  { key: 'schools', label: 'Schools', icon: School },
  { key: 'days', label: 'Field days', icon: CalendarDays },
  { key: 'mileage', label: 'Mileage', icon: Fuel },
  { key: 'manage', label: 'Management', icon: Settings },
] as const;
type Tab = (typeof tabs)[number]['key'];

const emptyFilter = { q: '', mandal: '', cluster: '', priority: '', outcome: '' };
const priorities = [['', 'All priorities'], ['A', 'Priority A'], ['B', 'Priority B'], ['C', 'Priority C']] as const;
const outcomes = [['', 'All outcomes'], ['NO_VISIT', 'Unvisited'], ['VISITED', 'Visited only'],
  ['INTERESTED', 'Interested'], ['NOT_INTERESTED', 'Not interested'], ['DM_UNAVAILABLE', 'Not available']] as const;
const outcomeLabel = (value?: string) => value === 'DM_UNAVAILABLE'
  ? 'Not available' : value?.toLowerCase().replace(/_/g, ' ');
const schoolKey = (school: SchoolRow) => school.source_id;

export default function TerritoryHome() {
  const { tab: selected, priority, review } = useLocalSearchParams<{ tab?: Tab; priority?: string; review?: string }>();
  const { today, refresh } = useTerritory();
  const router = useRouter();
  useRefreshOnReturn(refresh);
  const manager = today?.manager === true;
  const visibleTabs = tabs.filter(({ key }) => key === 'manage' ? manager : key !== 'mileage' || !manager);
  const tab = visibleTabs.some(({ key }) => key === selected) ? selected : 'today';
  const budgetApprover = today?.budget_approver === true;
  const reviewing = budgetApprover && review === '1';
  const selectTab = (next: Tab, filter = '') => router.setParams({ tab: next, priority: filter, review: '' });
  const nav = <TerritoryTabs items={visibleTabs} value={tab ?? 'today'} onChange={selectTab} />;
  const title = manager ? 'SchoolIMS territories' : 'My Territory';

  if (tab === 'schools') return <SchoolList key={priority || ''} navigation={nav} priority={priority} title={title} />;

  return <Page title={tab === 'today' ? undefined : title}>
    {nav}
    {tab === 'today' && <SalesOverview onSchools={(filter) => selectTab('schools', filter)} onDays={() => selectTab('days')}
      onReviewBudgets={budgetApprover ? () => router.setParams({ tab: 'days', review: '1' }) : undefined} />}
    {tab !== 'today' && <MotionSection transitionKey={tab}>
      {tab === 'days' && <FieldDays planner={!manager} reviewing={reviewing}
        toggleReview={budgetApprover ? () => router.setParams({ review: reviewing ? '' : '1' }) : undefined} />}
      {tab === 'mileage' && <TerritoryMileage />}
      {tab === 'manage' && manager && <TerritoryManagement />}
    </MotionSection>}
  </Page>;
}

function TerritoryTabs({ items, value, onChange }: {
  items: ReadonlyArray<(typeof tabs)[number]>;
  value: Tab;
  onChange: (key: Tab) => void;
}) {
  const { palette, compact } = useTerritoryLayout();
  return <View accessibilityRole="tablist" style={[styles.tabBar, compact && styles.tabBarCompact,
    { borderColor: palette.line, backgroundColor: palette.surface }]}>
    {items.map(({ key, label, icon: Icon }) => {
      const selected = key === value;
      const color = selected ? palette.action : palette.muted;
      return <MotionPressable key={key} accessibilityRole="tab" accessibilityLabel={label}
        accessibilityState={{ selected }} onPress={() => onChange(key)}
        style={({ focused, hovered }) => [styles.tab, compact && styles.tabCompact, {
          backgroundColor: selected || hovered ? palette.inset : 'transparent',
          borderColor: focused ? palette.action : 'transparent',
        }]}>
        <Icon size={compact ? 16 : 18} color={color} />
        <Text style={[styles.tabText, compact && styles.tabTextCompact, { color }]}>{compact && key === 'manage' ? 'Manage' : label}</Text>
      </MotionPressable>;
    })}
  </View>;
}

function SchoolList({ navigation, priority, title }: { navigation: React.ReactNode; priority?: string; title: string }) {
  const { palette, wide } = useTerritoryLayout();
  const pageStyle = useTerritoryPageStyle();
  const router = useRouter();
  const [rows, setRows] = useState<SchoolRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState({ ...emptyFilter, priority: priority === 'A' ? 'A' : '' });
  const [active, setActive] = useState(filter);
  const request = useRef(0);
  const load = useCallback(async (criteria: typeof emptyFilter, after?: string) => {
    const version = ++request.current;
    setLoading(true);
    setError('');
    if (!after) { setRows([]); setNext(null); }
    try {
      const result = await territoryApi.schools({ ...criteria, after });
      if (version !== request.current) return;
      setRows((old) => after ? [...old, ...result.rows] : result.rows);
      setNext(result.next);
    } catch (cause) {
      if (version === request.current) setError(errorText(cause));
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load(active);
    return () => { request.current++; };
  }, [active, load]);
  const open = useCallback((id: string, panel?: string) => router.push({
    pathname: '/(app)/territory/school/[id]', params: { id, ...(panel && { panel }) },
  } as never), [router]);
  const renderSchool = useCallback(({ item }: { item: SchoolRow }) => <SchoolResult item={item} wide={wide} onOpen={open} />, [open, wide]);
  const hasFilter = Object.values(active).some(Boolean);
  const apply = () => setActive({ ...filter, q: filter.q.trim(), mandal: filter.mandal.trim(), cluster: filter.cluster.trim() });

  return <FlatList data={rows} keyExtractor={schoolKey} keyboardShouldPersistTaps="handled"
    style={territoryStyles.page} contentContainerStyle={pageStyle}
    renderItem={renderSchool} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
    ListHeaderComponent={<MotionSection style={styles.stack}>
      <Text accessibilityRole="header" style={[territoryStyles.title, { color: palette.ink }]}>{title}</Text>
      {navigation}
      <Section title="School directory">
        <View style={styles.search}>
          <Input accessibilityLabel="Search by school or Lead ID" placeholder="Search by school or Lead ID"
            value={filter.q} onChangeText={(q) => setFilter((old) => ({ ...old, q }))}
            returnKeyType="search" onSubmitEditing={apply} containerStyle={styles.searchInput} />
          <Button title="Search" size="sm" leftIcon={<Search size={16} color={palette.heroText} />} loading={loading} onPress={apply} />
          <Button title={expanded ? 'Hide filters' : 'Filters'} size="sm" variant="outline"
            leftIcon={<ListFilter size={17} color={palette.action} />} accessibilityState={{ expanded }}
            onPress={() => setExpanded((old) => !old)} />
        </View>
        {expanded && <MotionSection style={styles.stack}>
          <View style={territoryStyles.row}>
            <Input label="Mandal" containerStyle={territoryStyles.field} value={filter.mandal}
              onChangeText={(mandal) => setFilter((old) => ({ ...old, mandal }))} />
            <Input label="Cluster" containerStyle={territoryStyles.field} value={filter.cluster}
              onChangeText={(cluster) => setFilter((old) => ({ ...old, cluster }))} />
          </View>
          <Choice items={priorities} value={filter.priority} onChange={(value) => setFilter((old) => ({ ...old, priority: value }))} />
          <Choice items={outcomes} value={filter.outcome} onChange={(value) => setFilter((old) => ({ ...old, outcome: value }))} />
          <Button title="Apply filters" size="sm" onPress={apply} />
        </MotionSection>}
        {hasFilter && <View style={territoryStyles.row}>
          <Copy>{[active.q, active.mandal, active.cluster, active.priority && `Priority ${active.priority}`,
            active.outcome === 'NO_VISIT' ? 'Unvisited' : outcomeLabel(active.outcome)].filter(Boolean).join(' · ')}</Copy>
          <Button title="Clear filters" variant="ghost" size="sm" onPress={() => { setFilter(emptyFilter); setActive({ ...emptyFilter }); }} />
        </View>}
      </Section>
      {!!error && <Section title="School directory"><Copy tone="error">{error}</Copy>
        <Button title="Retry" size="sm" onPress={() => void load(active, rows.length && next ? next : undefined)} />
      </Section>}
      {rows.length > 0 && <View style={[styles.tableHeader, { borderBottomColor: palette.line }]}>
        <Text style={[styles.headingText, styles.schoolColumn, { color: palette.muted }]}>
          {rows.length} {rows.length === 1 ? 'school' : 'schools'}{next ? ' loaded' : ''}
        </Text>
        {wide && <>
          <Text style={[styles.headingText, styles.cell, { color: palette.muted }]}>Location</Text>
          <Text style={[styles.headingText, styles.cell, { color: palette.muted }]}>Campus pin</Text>
          <Text style={[styles.headingText, styles.cell, { color: palette.muted }]}>Visit outcome</Text>
          <View style={styles.rowActions} />
        </>}
      </View>}
    </MotionSection>}
    ListEmptyComponent={loading ? <Section title="Loading schools"><Busy /></Section> : error ? null :
      <Section title="No matching schools"><Copy>Try another school name or clear your filters.</Copy></Section>}
    ListFooterComponent={next ? <Button title="Load more schools" variant="outline" loading={loading}
      onPress={() => void load(active, next)} /> : null}
  />;
}

const SchoolResult = React.memo(function SchoolResult({ item, wide, onOpen }: {
  item: SchoolRow; wide: boolean; onOpen: (id: string, panel?: string) => void;
}) {
  const { palette } = useTerritoryLayout();
  const verified = item.pin_state === 'VERIFIED';
  return <View style={[styles.schoolRow, wide ? styles.schoolRowWide : styles.schoolRowCompact,
    { backgroundColor: palette.surface, borderColor: palette.line }]}>
    <MotionPressable accessibilityRole="link" onPress={() => onOpen(item.account_id)}
      style={({ focused }) => [styles.schoolColumn, styles.schoolLink, focused && { backgroundColor: palette.inset }]}>
      <View style={styles.schoolText}>
        <Text style={[styles.schoolName, { color: palette.ink }]} numberOfLines={2}>{item.school_name}</Text>
        <Text style={[styles.schoolMeta, { color: palette.muted }]} numberOfLines={1}>
          {[`Priority ${item.priority}`, wide ? item.current_rep : item.mandal, wide ? null : item.district].filter(Boolean).join(' · ')}
        </Text>
      </View>
      {!wide && <ChevronRight size={18} color={palette.muted} />}
    </MotionPressable>
    {wide && <Text style={[styles.cell, styles.schoolMeta, { color: palette.muted }]} numberOfLines={2}>
      {[item.mandal, item.district].filter(Boolean).join(' · ')}
    </Text>}
    <Text style={[wide && styles.cell, styles.schoolMeta, { color: palette.muted }]}>
      {pinLabel[item.pin_state]}{!wide && item.last_outcome ? ` · ${outcomeLabel(item.last_outcome)}` : ''}
    </Text>
    {wide && <Text style={[styles.cell, styles.schoolMeta, { color: palette.muted }]}>{outcomeLabel(item.last_outcome) || 'Unvisited'}</Text>}
    <View style={styles.rowActions}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={`Location for ${item.school_name}`}
        onPress={() => onOpen(item.account_id, 'map')} style={({ hovered, focused }) => [styles.rowAction, (hovered || focused) && { backgroundColor: palette.inset }]}>
        {verified ? <CircleCheck size={18} color={palette.action} /> : <MapPin size={18} color={palette.action} />}
        {!wide && <Text style={[styles.actionText, { color: palette.action }]}>Location</Text>}
      </MotionPressable>
      {item.has_mobile && <MotionPressable accessibilityRole="button" accessibilityLabel={`WhatsApp for ${item.school_name}`}
        onPress={() => onOpen(item.account_id, 'outreach')} style={({ hovered, focused }) => [styles.rowAction, (hovered || focused) && { backgroundColor: palette.inset }]}>
        <MessageCircle size={18} color={palette.action} />
        {!wide && <Text style={[styles.actionText, { color: palette.action }]}>WhatsApp</Text>}
      </MotionPressable>}
    </View>
  </View>;
});

function FieldDays({ planner, reviewing, toggleReview }: { planner: boolean; reviewing: boolean; toggleReview?: () => void }) {
  const router = useRouter();
  const { palette } = useTerritoryLayout();
  const [days, setDays] = useState<Day[]>([]);
  const [from, setFrom] = useState(indiaDate);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadedFrom, setLoadedFrom] = useState(from);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setDays([]);
    setError('');
    territoryApi.days({ from: loadedFrom, budget_review: reviewing ? '1' : undefined }).then((result) => {
      if (current) setDays(result);
    }).catch((cause) => {
      if (current) setError(errorText(cause));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [loadedFrom, reload, reviewing]);
  useRefreshOnReturn(useCallback(async () => setReload((value) => value + 1), []));

  return <Section title={reviewing ? 'Budget estimates awaiting review' : 'Field and office days'}>
    <View style={territoryStyles.row}>
      <View style={territoryStyles.field}><Input label="Four weeks from (YYYY-MM-DD)" value={from} onChangeText={setFrom} /></View>
      <Button title="Load days" loading={loading} onPress={() => { setLoadedFrom(from); setReload((value) => value + 1); }} />
      {toggleReview && <Button title={reviewing ? 'Show all days' : 'Review budgets'} variant="outline" onPress={toggleReview} />}
      {planner && <Button title="Plan school stops" variant="outline" onPress={() => router.push('/(app)/field/planner')} />}
    </View>
    {error && <Copy tone="error">{error}</Copy>}
    {loading && !days.length && <Busy />}
    {!loading && !days.length && !error && <Copy>{reviewing
      ? 'No calculated budgets are waiting for review in this date range.' : 'No field or office days in this date range.'}</Copy>}
    {days.map((day) => {
      const office = day.territory_activity === 'OFFICE';
      const status = day.status === 'COMPLETED' ? 'Completed' : day.status === 'ACTIVE' ? 'In progress' : day.released_at ? 'Ready' : 'On hold';
      return <View key={day.id} style={[styles.day, { borderTopColor: palette.line }]}>
        <View style={[styles.calendarTile, { backgroundColor: palette.inset }]}><CalendarDays color={palette.action} size={20} /></View>
        <View style={styles.dayText}>
          <Copy tone="strong">{formatDay(day.date)} · {day.territory_hub || (office ? 'Office follow-up' : 'Field route')}</Copy>
          <Copy>{office ? day.territory_note || 'Office follow-up' :
            `${day.source_label} · ${status} · ${day.planned_count ?? 0} ${day.planned_count === 1 ? 'stop' : 'stops'}`}</Copy>
        </View>
        {!office && day.road_meters != null && <Copy>
          {(day.road_meters / 1000).toFixed(2)} km · {rupees(day.planned_total_rupees)}
        </Copy>}
        {!office && <Button title={reviewing ? 'Review estimate' : 'Open route'} size="sm" variant="outline" onPress={() => router.push({
          pathname: '/(app)/territory/day/[id]', params: { id: day.id },
        } as never)} />}
      </View>;
    })}
  </Section>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  tabBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, padding: 4, borderWidth: 1,
    alignSelf: 'flex-start', maxWidth: '100%', borderRadius: workspaceUi.controlRadius },
  tabBarCompact: { alignSelf: 'stretch', flexWrap: 'nowrap' },
  tab: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 15,
    gap: 7, borderRadius: workspaceUi.chipRadius, borderWidth: 1 },
  tabCompact: { flexDirection: 'column', paddingHorizontal: 3, gap: 3, minHeight: 48, minWidth: 0, flexGrow: 1, flexBasis: 0 },
  tabText: { fontSize: 13, fontWeight: '600' },
  tabTextCompact: { fontSize: 11, textAlign: 'center' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  searchInput: { flexGrow: 1, flexBasis: 212, minWidth: 120 },
  tableHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12,
    paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  headingText: { fontSize: 12, fontWeight: '700' },
  schoolRow: { borderWidth: 1, borderRadius: workspaceUi.controlRadius, paddingHorizontal: 10, gap: 8 },
  schoolRowWide: { flexDirection: 'row', alignItems: 'center', minHeight: 68, gap: 14 },
  schoolRowCompact: { paddingVertical: 8, paddingHorizontal: 12 },
  schoolColumn: { flex: 2.5, minWidth: 0 },
  schoolLink: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 3, borderRadius: workspaceUi.chipRadius, gap: 8 },
  schoolText: { flex: 1, gap: 3 },
  schoolName: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  schoolMeta: { fontSize: 13, lineHeight: 18 },
  cell: { flex: 1, minWidth: 0 },
  rowActions: { minWidth: 90, flexDirection: 'row', alignItems: 'center', gap: 2 },
  rowAction: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center',
    flexDirection: 'row', gap: 6, paddingHorizontal: 8, borderRadius: workspaceUi.chipRadius },
  actionText: { fontSize: 12, fontWeight: '700' },
  day: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 72, paddingVertical: 10, gap: 10 },
  dayText: { flex: 1, minWidth: 130 },
  calendarTile: { width: 40, height: 40, borderRadius: workspaceUi.chipRadius, justifyContent: 'center', alignItems: 'center' },
});
