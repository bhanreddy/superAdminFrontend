import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, ScrollView, Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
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
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import { VisitDatePicker, visitDateOffset } from '../visits/VisitDatePicker';
import { useTerritory } from '../../contexts/TerritoryContext';
import { type Day, type SchoolRow, errorText, pinLabel, territoryApi } from '../../services/territoryService';
import {
  Busy, Choice, Copy, Page, Section, formatDay, indiaDate, rupees, territoryStyles,
  useTerritoryLayout, useTerritoryPageStyle,
} from './territoryUi';
import { SalesOverview, useRefreshOnReturn } from './SalesOverview';
import { AreaFilters } from './AreaFilters';
import { FieldHeader, FieldTabs } from '../field/fieldUi';
import { TerritoryManagement } from './TerritoryManagement';
import { TerritoryMileage } from './TerritoryTrip';
import { salesFilledProps, SalesBadge, SalesEmpty, SalesIcon, salesStyles, salesSurfaceProps } from '../sales/salesUi';

const tabs = [
  { key: 'today', label: 'Today', icon: Clock3 },
  { key: 'schools', label: 'Schools', icon: School },
  { key: 'days', label: 'Field days', icon: CalendarDays },
  { key: 'mileage', label: 'Mileage', icon: Fuel },
  { key: 'manage', label: 'Manage', icon: Settings },
] as const;
type Tab = (typeof tabs)[number]['key'];

const emptyFilter = { q: '', district: '', mandal: '', cluster: '', priority: '', outcome: '', pin: '' };
const priorities = [['', 'All priorities'], ['A', 'Priority A'], ['B', 'Priority B'], ['C', 'Priority C']] as const;
const outcomes = [['', 'All outcomes'], ['NO_VISIT', 'Unvisited'], ['VISITED', 'Visited only'],
  ['INTERESTED', 'Interested'], ['NOT_INTERESTED', 'Not interested'], ['DM_UNAVAILABLE', 'Not available'], ['DEMO_COMPLETED','Demo completed'], ['REVISIT_REQUIRED','Revisit'],
  ['FOLLOW_UP_REQUIRED','Follow-up'], ['PROPOSAL_REQUESTED','Proposal requested'], ['PILOT_REQUESTED','Pilot requested']] as const;
const outcomeLabel = (value?: string) => value === 'DM_UNAVAILABLE'
  ? 'Not available' : value && value.charAt(0).toUpperCase() + value.slice(1).toLowerCase().replace(/_/g, ' ');
const schoolKey = (school: SchoolRow) => school.source_id;
// New rows are inserted above the footer. Keep browser scroll anchoring on the school rows.
const schoolFooterStyle = Platform.OS === 'web' ? { overflowAnchor: 'none' } as ViewStyle : undefined;
const tabInfo = {
  days: { title: 'Field days', subtitle: 'Review planned routes and office follow-ups.' },
  mileage: { title: 'Mileage', subtitle: 'Record refills and review actual fuel efficiency.' },
  manage: { title: 'Territory management', subtitle: 'Review coverage, prepare routes, and manage sales resources.' },
};

export default function TerritoryHome() {
  const { tab: selected, priority, review, queue } = useLocalSearchParams<{ tab?: Tab; priority?: string; review?: string; queue?:string }>();
  const { role, can, user } = useAuth();
  const { reducedMotion } = useTheme();
  const scroll = useRef<ScrollView>(null);
  const { today, refresh } = useTerritory();
  const router = useRouter();
  useRefreshOnReturn(refresh);
  if (role === 'SALES_EXECUTIVE' && !can('territory.manage')) return <Page>
    <FieldHeader title="My Territory" context="Field sales" subtitle="Your assigned school directory and field days will appear here."/>
    <SalesEmpty icon={School} title="No territory assigned" description="A territory administrator can assign your schools through the territory import. You can still plan regular sales visits."
      action={<Button title="Open planner" onPress={()=>router.push('/(app)/field/planner')}/>}/>
  </Page>;
  const manager = today?.manager === true;
  const visibleTabs = tabs.filter(({ key }) => key === 'manage' ? manager : key !== 'mileage' || !manager);
  const tab = visibleTabs.some(({ key }) => key === selected) ? selected : 'today';
  const budgetApprover = today?.budget_approver === true;
  const reviewing = budgetApprover && review === '1';
  const selectTab = (next: Tab, filter = '') => router.setParams({ tab: next, priority: filter, review: '', queue: '' });
  const nav = <FieldTabs items={visibleTabs} value={tab ?? 'today'} onChange={(key) => selectTab(key)} accessibilityLabel="Territory workspace" />;
  const title = manager ? 'SchoolIMS territories' : 'My Territory';

  if (tab === 'schools') return <SchoolList key={`${user?.id}:${priority || ''}`} navigation={nav} priority={priority} title={title} />;

  if (!tab || tab === 'today') return <Page scrollRef={scroll}>
    <SalesOverview key={queue || 'all'} initialQueue={queue} onQueueJump={(y)=>scroll.current?.scrollTo({y:Math.max(0,y-12),animated:!reducedMotion})} navigation={nav} onSchools={(filter) => selectTab('schools', filter)} onDays={() => selectTab('days')}
      onReviewBudgets={budgetApprover ? () => router.setParams({ tab: 'days', review: '1' }) : undefined} />
  </Page>;

  return <Page>
    <FieldHeader {...tabInfo[tab]} context={title} />
    {nav}
    <MotionSection transitionKey={tab}>
      {tab === 'days' && <FieldDays planner={!manager} reviewing={reviewing}
        toggleReview={budgetApprover ? () => router.setParams({ review: reviewing ? '' : '1' }) : undefined} />}
      {tab === 'mileage' && <TerritoryMileage />}
      {tab === 'manage' && manager && <TerritoryManagement />}
    </MotionSection>
  </Page>;
}

function SchoolList({ navigation, priority, title }: { navigation: React.ReactNode; priority?: string; title: string }) {
  const { palette, wide, compact } = useTerritoryLayout();
  const pageStyle = useTerritoryPageStyle();
  const router = useRouter();
  const [rows, setRows] = useState<SchoolRow[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [initialFilter] = useState(() => ({ ...emptyFilter, priority: priority === 'A' ? 'A' : '' }));
  const [filter, setFilter] = useState(initialFilter);
  const [active, setActive] = useState(initialFilter);
  const request = useRef<AbortController | null>(null);
  const nextCursor = useRef<string | null>(null);
  const load = useCallback(async (criteria: typeof emptyFilter, after?: string) => {
    if (after && (request.current || after !== nextCursor.current)) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError('');
    if (!after) {
      nextCursor.current = null;
      setRows([]);
      setNext(null);
    }
    try {
      const result = await territoryApi.schools({ ...criteria, after }, controller.signal);
      if (controller.signal.aborted) return;
      nextCursor.current = result.next === after ? null : result.next;
      setRows((old) => {
        if (!after) return result.rows;
        const loaded = new Set(old.map(schoolKey));
        return [...old, ...result.rows.filter((school) => !loaded.has(schoolKey(school)))];
      });
      setNext(nextCursor.current);
    } catch (cause) {
      if (!controller.signal.aborted) setError(errorText(cause));
    } finally {
      if (!controller.signal.aborted) {
        request.current = null;
        setLoading(false);
      }
    }
  }, []);
  useEffect(() => {
    void load(initialFilter);
    return () => request.current?.abort();
  }, [initialFilter, load]);
  const opened = useRef<string | undefined>(undefined);
  useRefreshOnReturn(useCallback(async () => {
    const id = opened.current;
    if (!id) return;
    opened.current = undefined;
    try {
      const school = await territoryApi.school(id);
      setRows(old => old.flatMap(row => {
        if (row.account_id !== id) return [row];
        if ((active.pin && active.pin !== school.pin_state) ||
          (active.outcome && active.outcome !== (school.last_outcome || 'NO_VISIT'))) return [];
        return [{...row, pin_state:school.pin_state, last_outcome:school.last_outcome,
          last_visited_at:school.last_visited_at, has_mobile:!!school.mobile}];
      }));
    } catch { void load(active); }
  }, [active,load]));
  const open = useCallback((id: string, panel?: string) => {
    opened.current = id;
    router.push({
    pathname: '/(app)/territory/school/[id]', params: { id, ...(panel && { panel }) },
  } as never); }, [router]);
  const renderSchool = useCallback(({ item }: { item: SchoolRow }) => <SchoolResult item={item} wide={wide} onOpen={open} />, [open, wide]);
  const rowGap = wide ? 6 : 12;
  // Include spacing in the cells FlatList measures, rather than applying it to its virtual spacers.
  const renderSeparator = useCallback(() => <View style={{ height: rowGap }} />, [rowGap]);
  const hasFilter = Object.values(active).some(Boolean);
  const apply = (criteria: typeof emptyFilter) => {
    const normalized = { ...criteria, q: criteria.q.trim(), cluster: criteria.cluster.trim() };
    setActive(normalized);
    void load(normalized);
  };

  return <FlatList data={rows} keyExtractor={schoolKey} keyboardShouldPersistTaps="handled"
    style={[territoryStyles.page, { backgroundColor: palette.canvas }]} contentContainerStyle={[pageStyle, styles.listContent]}
    renderItem={renderSchool} initialNumToRender={10} maxToRenderPerBatch={8} windowSize={7}
    ItemSeparatorComponent={renderSeparator}
    ListHeaderComponentStyle={{ paddingBottom: rowGap }}
    ListHeaderComponent={<MotionSection style={styles.stack}>
      <FieldHeader title="School directory" context={title} subtitle="Plan a stop or record a visit." />
      {navigation}
      <Section title="Find a school">
        <View style={wide ? styles.toolbar : styles.stack}>
        <View style={[styles.search, wide && styles.searchWide]}>
          <Input accessibilityLabel="Search by school or Lead ID" placeholder={compact ? "School or ID" : "Search by school or Lead ID"}
            value={filter.q} onChangeText={(q) => setFilter((old) => ({ ...old, q }))}
            returnKeyType="search" onSubmitEditing={() => apply(filter)}
            containerStyle={styles.searchInput} />
          <Button {...salesFilledProps} title={compact ? undefined : "Search"} accessibilityLabel="Search" size="sm" leftIcon={<Search size={16} color={palette.heroText} />}
            style={[salesStyles.heroButton, styles.searchButton]} loading={loading && !next} onPress={() => apply(filter)} />
          <Button title={compact ? undefined : expanded ? 'Hide filters' : 'Filters'} size="sm" variant="outline" style={styles.searchButton}
            accessibilityLabel={expanded ? "Hide filters" : "Filters"} leftIcon={<ListFilter size={17} color={palette.action} />} accessibilityState={{ expanded }}
            onPress={() => setExpanded((old) => !old)} />
        </View>
        <View style={wide ? styles.area : undefined}>
          <AreaFilters value={active} onChange={(area) => {
            setFilter((old) => ({ ...old, ...area }));
            apply({ ...active, ...area });
          }} />
        </View>
        </View>
        {expanded && <MotionSection style={styles.stack}>
          <Input label="Cluster" containerStyle={styles.filterField} value={filter.cluster}
            onChangeText={(cluster) => setFilter((old) => ({ ...old, cluster }))} />
          <Choice items={priorities} value={filter.priority} onChange={(value) => setFilter((old) => ({ ...old, priority: value }))} />
          <Copy tone="strong">Campus pin</Copy>
          <Choice items={[[ '', 'All pins'],['VERIFIED','Verified'],['CANDIDATE','Candidate'],['UNVERIFIED','Needs verification']]}
            value={filter.pin} onChange={(pin)=>setFilter((old)=>({...old,pin}))}/>
          <Copy tone="strong">Visit outcome</Copy>
          <Choice items={outcomes} value={filter.outcome} onChange={(value) => setFilter((old) => ({ ...old, outcome: value }))} />
          <Button title="Apply filters" size="sm" onPress={() => { apply(filter); setExpanded(false); }} />
        </MotionSection>}
        {hasFilter && <View style={territoryStyles.row}>
          <Copy>{[active.q, active.district, active.mandal, active.cluster, active.pin && pinLabel[active.pin as SchoolRow['pin_state']], active.priority && `Priority ${active.priority}`,
            active.outcome === 'NO_VISIT' ? 'Unvisited' : outcomeLabel(active.outcome)].filter(Boolean).join(' · ')}</Copy>
          <Button title="Clear filters" variant="ghost" size="sm" onPress={() => { setFilter(emptyFilter); apply(emptyFilter); setExpanded(false); }} />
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
      <SalesEmpty icon={Search} title="No matching schools" description="Try another school name or clear your filters." />}
    ListFooterComponentStyle={[{ paddingTop: rowGap }, schoolFooterStyle]}
    ListFooterComponent={next ? <Button title="Load more schools" variant="outline" loading={loading}
      onPress={() => void load(active, next)} /> : null}
  />;
}

const SchoolResult = React.memo(function SchoolResult({ item, wide, onOpen }: {
  item: SchoolRow; wide: boolean; onOpen: (id: string, panel?: string) => void;
}) {
  const { palette } = useTerritoryLayout();
  const verified = item.pin_state === 'VERIFIED';
  return <View {...salesSurfaceProps} style={[styles.schoolRow, wide ? styles.schoolRowWide : styles.schoolRowCompact,
    { backgroundColor: palette.surface, borderColor: palette.line }]}>
    <MotionPressable accessibilityRole="link" onPress={() => onOpen(item.account_id)}
      style={({ hovered, focused }) => [wide && styles.schoolColumn, styles.schoolLink, (focused || hovered) && { backgroundColor: palette.inset }]}>
      {wide && <SalesIcon icon={School} tone="blue" />}
      <View style={styles.schoolText}>
        <Text style={[styles.schoolName, { color: palette.ink }]} numberOfLines={2}>{item.school_name}</Text>
        <Text style={[styles.schoolMeta, { color: palette.muted }]} numberOfLines={2}>
          {wide ? [item.current_rep, item.source_id].filter(Boolean).join(' · ') :
            [item.mandal, item.district].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <SalesBadge label={`Priority ${item.priority}`} tone={item.priority === 'A' ? 'lavender' : 'slate'} />
      {!wide && <ChevronRight size={18} color={palette.muted} />}
    </MotionPressable>
    {wide && <Text style={[styles.cell, styles.schoolMeta, { color: palette.muted }]} numberOfLines={2}>
      {[item.mandal, item.district].filter(Boolean).join(' · ')}
    </Text>}
    <View style={[wide && styles.cell, styles.statusLine]}>
      <SalesBadge label={pinLabel[item.pin_state]} tone={verified ? 'mint' : item.pin_state === 'CANDIDATE' ? 'blue' : 'honey'} />
      {!wide && <Text style={[styles.schoolMeta, { color: palette.muted }]}>{outcomeLabel(item.last_outcome) || 'Unvisited'}</Text>}
      {!wide && <Text style={[styles.schoolMeta,{color:palette.muted,marginLeft:'auto'}]}>{item.source_id}</Text>}
    </View>
    {wide && <Text style={[styles.cell, styles.schoolMeta, { color: palette.muted }]}>{outcomeLabel(item.last_outcome) || 'Unvisited'}</Text>}
    <View style={[styles.rowActions, !wide && {borderTopColor:palette.line,borderTopWidth:1,justifyContent:"space-between"}]}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={`Record visit at ${item.school_name}`}
        onPress={()=>onOpen(item.account_id,'visit')} style={({ hovered, focused }) => [styles.rowAction, (hovered || focused) && { backgroundColor: palette.inset }]}>
        <CalendarDays size={18} color={palette.action}/>{!wide && <Text style={[styles.actionText,{color:palette.action}]}>Visit</Text>}
      </MotionPressable>
      <MotionPressable accessibilityRole="button" accessibilityLabel={`Location for ${item.school_name}`}
        onPress={() => onOpen(item.account_id, 'map')} hoverColor={palette.inset}
        style={({ focused }) => [styles.rowAction, focused && { backgroundColor: palette.inset }]}>
        {verified ? <CircleCheck size={18} color={palette.action} /> : <MapPin size={18} color={palette.action} />}
        {!wide && <Text style={[styles.actionText, { color: palette.action }]}>Location</Text>}
      </MotionPressable>
      {item.has_mobile && <MotionPressable accessibilityRole="button" accessibilityLabel={`WhatsApp for ${item.school_name}`}
        onPress={() => onOpen(item.account_id, 'outreach')} hoverColor={palette.inset}
        style={({ focused }) => [styles.rowAction, focused && { backgroundColor: palette.inset }]}>
        <MessageCircle size={18} color={palette.action} />
        {!wide && <Text style={[styles.actionText, { color: palette.action }]}>WhatsApp</Text>}
      </MotionPressable>}
    </View>
  </View>;
});

function FieldDays({ planner, reviewing, toggleReview }: { planner: boolean; reviewing: boolean; toggleReview?: () => void }) {
  const router = useRouter();
  const { palette,compact } = useTerritoryLayout();
  const [days, setDays] = useState<Day[]>([]);
  const [from, setFrom] = useState(indiaDate);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    let current = true;
    setLoading(true);
    setDays([]);
    setError('');
    territoryApi.days({ from, budget_review: reviewing ? '1' : undefined }).then((result) => {
      if (current) setDays(result);
    }).catch((cause) => {
      if (current) setError(errorText(cause));
    }).finally(() => {
      if (current) setLoading(false);
    });
    return () => { current = false; };
  }, [from, reload, reviewing]);
  useRefreshOnReturn(useCallback(async () => setReload((value) => value + 1), []));

  return <Section title={reviewing ? 'Budget estimates awaiting review' : 'Field and office days'}>
    <View style={territoryStyles.row}>
      <View style={compact ? {width:'100%'} : territoryStyles.field}>
        <VisitDatePicker label="Four weeks from" value={from} earliest={visitDateOffset(-3650)}
          latest={visitDateOffset(3650)} allowClear={false} onChange={setFrom}/>
      </View>
      <Button title={from === indiaDate() ? 'Refresh' : 'Today'} variant="outline" loading={loading}
        onPress={() => from === indiaDate() ? setReload((value) => value + 1) : setFrom(indiaDate())} />
      {toggleReview && <Button title={reviewing ? 'Show all days' : 'Review budgets'} variant="outline" onPress={toggleReview} />}
      {planner && <Button title="Plan school stops" onPress={() => router.push({pathname:'/(app)/field/planner',params:{date:from}} as never)} />}
    </View>
    {error && <Copy tone="error">{error}</Copy>}
    {loading && !days.length && <Busy />}
    {!loading && !days.length && !error && <Copy>{reviewing
      ? 'No calculated budgets are waiting for review in this date range.' : 'No field or office days in this date range.'}</Copy>}
    {days.map((day) => {
      const office = day.territory_activity === 'OFFICE';
      const status = day.status === 'COMPLETED' ? 'Completed' : day.status === 'ACTIVE' ? 'In progress' : day.released_at ? 'Ready' : 'On hold';
      return <View key={day.id} style={[styles.day, { borderTopColor: palette.line }]}>
        <View style={[styles.dateTile, {backgroundColor:palette.canvas}]}>
          <Text style={[styles.month,{color:palette.action}]}>{formatDay(day.date).split(' ').pop()?.toUpperCase()}</Text>
          <Text style={[styles.date,{color:palette.ink}]}>{day.date.slice(-2)}</Text>
        </View>
        <View style={styles.dayText}>
          <Copy tone="strong">{formatDay(day.date)} · {day.territory_hub || (office ? 'Office follow-up' : 'Field route')}</Copy>
          <Copy>{office ? day.territory_note || 'Office follow-up' :
            `${day.source_label} · ${day.planned_count ?? 0} ${day.planned_count === 1 ? 'stop' : 'stops'}`}</Copy>
        </View>
        <SalesBadge label={office ? 'Office' : status} tone={office ? 'lavender' : status === 'On hold' ? 'honey' : status === 'In progress' ? 'blue' : 'mint'} />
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
  listContent: { gap: 0 },
  stack: { gap: 12 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  toolbar: { flexDirection:'row', alignItems:'flex-start', gap:12 },
  area: { flex: 1, minWidth: 290 },
  searchWide: { flex: 1.35 },
  searchInput: { flex: 1, minWidth: 108, marginBottom: 0 },
  searchButton: { alignSelf: 'center', minHeight: 46 },
  filterField: { width: '100%', maxWidth: 360, marginBottom: 0 },
  tableHeader: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 12,
    paddingVertical: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  headingText: { fontSize: 12, fontWeight: '700' },
  schoolRow: { borderWidth: 1, borderRadius: workspaceUi.controlRadius, paddingHorizontal: 10, gap: 8 },
  schoolRowWide: { flexDirection: 'row', alignItems: 'center', minHeight: 68, gap: 14 },
  schoolRowCompact: { paddingTop: 12, paddingBottom: 3, paddingHorizontal: 12 },
  schoolColumn: { flex: 2.5, minWidth: 0 },
  schoolLink: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 3, borderRadius: workspaceUi.chipRadius, gap: 8 },
  schoolText: { flex: 1, gap: 3 },
  schoolName: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  schoolMeta: { fontSize: 13, lineHeight: 18 },
  cell: { flex: 1, minWidth: 0 },
  rowActions: { minWidth: 138, flexDirection: 'row', flexWrap:'wrap', alignItems: 'center', gap: 2 },
  rowAction: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems: 'center',
    flexDirection: 'row', gap: 5, paddingHorizontal: 5, borderRadius: workspaceUi.chipRadius },
  actionText: { fontSize: 12, fontWeight: '700' },
  day: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 72, paddingVertical: 10, gap: 10 },
  dateTile: { width: 54, paddingVertical: 7, borderRadius: 12, alignItems:'center' },
  month: { fontSize: 11, letterSpacing: 1, fontWeight:'700' },
  date: { fontSize: 21, fontWeight: '700' },
  dayText: { flex: 1, minWidth: 130 },
  statusLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
});
