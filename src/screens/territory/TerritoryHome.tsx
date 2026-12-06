import React, { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Day, SchoolRow, Today, errorText, pinLabel, territoryApi } from '../../services/territoryService';
import { Busy, Choice, Copy, Page, Section, formatTime, indiaDate, territoryStyles, useTerritoryPageStyle } from './territoryUi';
import { useAuth } from '../../hooks/useAuth';
import { TerritoryManagement } from './TerritoryManagement';
import { TerritoryMileage } from './TerritoryTrip';

type Tab = 'today'|'schools'|'days'|'mileage'|'manage';
const tabs = [['today','Today'],['schools','Schools'],['days','Field days'],['mileage','Mileage']] as const;
const displayOutcome = (value?:string) => value === 'DM_UNAVAILABLE' ? 'Not available' : value?.toLowerCase().replace(/_/g,' ');
const queueLabels = { OVERDUE:'Overdue follow-up', APPOINTMENT:'Confirmed appointment', FIRST_CONTACT:'Priority A · first contact' };

export default function TerritoryHome() {
  const [tab,setTab] = useState<Tab>('today');
  const [today,setToday] = useState<Today>();
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const { role,can } = useAuth();
  const manager = today?.manager ?? (role !== 'TERRITORY_SUPER_ADMIN' && can('territory.manage'));
  const load = useCallback(async () => {
    setLoading(true);
    try { setToday(await territoryApi.today()); setError(''); }
    catch (cause) { setError(errorText(cause)); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { void load(); },[load]);
  const router = useRouter();
  const title = manager ? 'SchoolIMS Territories' : today?.label ? `My Territory · ${today.label}` : 'My Territory';
  const choices = manager ? [...tabs,['manage','Management'] as const] : tabs;
  const nav = <Choice<Tab> items={choices} value={tab} onChange={setTab} />;
  if (tab === 'schools') return <SchoolList title={title} navigation={nav} />;
  return <Page title={title}>
    {nav}
    {tab === 'today' && <Section title="Next actions">
      {loading && <Busy />}
      {error && <><Copy tone="error">{error}</Copy><Button title="Retry today’s queue" onPress={load} /></>}
      {!loading && !error && !today?.rows.length && <Copy>No priority follow-ups or confirmed appointments are due.</Copy>}
      {today?.rows.map((row) => <SchoolLink key={row.id || row.account_id} title={row.school_name} id={row.account_id}
        text={[queueLabels[row.kind],row.mandal,formatTime(row.at),row.detail].filter(Boolean).join(' · ')} />)}
    </Section>}
    {tab === 'days' && <FieldDays onOpen={(id) => router.push(`/(app)/territory/day/${id}` as never)} planner={!manager} />}
    {tab === 'mileage' && <TerritoryMileage />}
    {tab === 'manage' && manager && <TerritoryManagement />}
  </Page>;
}

function SchoolLink({id,title,text}: {id:string;title:string;text:string}) {
  const {colors} = useTheme();
  const router = useRouter();
  return <Pressable accessibilityRole="link" accessibilityLabel={title} onPress={() => router.push(`/(app)/territory/school/${id}` as never)}
    style={({pressed}) => [territoryStyles.listRow,{borderColor:colors.border,opacity:pressed?0.75:1}]}>
    <Text style={[territoryStyles.info,{color:colors.textPrimary,fontWeight:'600'}]}>{title}</Text>
    <Copy>{text}</Copy>
  </Pressable>;
}

function SchoolList({title,navigation}:{title:string;navigation:React.ReactNode}) {
  const {colors} = useTheme();
  const pageStyle = useTerritoryPageStyle();
  const [rows,setRows] = useState<SchoolRow[]>([]);
  const [next,setNext] = useState<string|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState('');
  const [filter,setFilter] = useState({q:'',mandal:'',cluster:'',priority:'',outcome:''});
  const [active,setActive] = useState(filter);
  const load = useCallback(async (params:typeof filter,after?:string) => {
    setLoading(true);
    try {
      const result = await territoryApi.schools({...params,after});
      setRows((old) => after ? [...old,...result.rows] : result.rows);
      setNext(result.next);
      setError('');
    } catch (cause) { setError(errorText(cause)); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { void load(active); },[active,load]);
  return <FlatList data={rows} keyExtractor={(row)=>row.source_id} keyboardShouldPersistTaps="handled"
    style={territoryStyles.page} contentContainerStyle={pageStyle}
    renderItem={({item}) => <SchoolLink id={item.account_id} title={item.school_name}
      text={[`Priority ${item.priority}`,item.mandal,item.cluster,pinLabel[item.pin_state],displayOutcome(item.last_outcome),item.current_rep].filter(Boolean).join(' · ')} />}
    ListHeaderComponent={<View style={styles.heading}>
      <Text accessibilityRole="header" style={[territoryStyles.title,{color:colors.textPrimary}]}>{title}</Text>
      {navigation}
      <Section title="Find assigned schools">
        <View style={territoryStyles.row}>
          {([['q','School or Lead ID'],['mandal','Mandal'],['cluster','Cluster']] as const).map(([key,label]) => <View key={key} style={territoryStyles.field}>
            <Input label={label} value={filter[key]} onChangeText={(value)=>setFilter((old)=>({...old,[key]:value}))} />
          </View>)}
        </View>
        <Choice items={[[ '', 'All priorities'],['A','A'],['B','B'],['C','C']]} value={filter.priority}
          onChange={(priority)=>setFilter((old)=>({...old,priority}))} />
        <Choice items={[[ '', 'All visits'],['NO_VISIT','Unvisited'],['VISITED','Visited only'],['INTERESTED','Interested'],
          ['NOT_INTERESTED','Not interested'],['DM_UNAVAILABLE','Not available']]}
          value={filter.outcome} onChange={(outcome)=>setFilter((old)=>({...old,outcome}))}/>
        <Button title="Search schools" loading={loading} onPress={() => setActive({...filter})} />
      </Section>
      {error && <Copy tone="error">{error}</Copy>}
    </View>}
    ListEmptyComponent={loading ? <Busy /> : error ? null : <Copy>No schools match these filters.</Copy>}
    ListFooterComponent={next ? <Button title="Load more schools" variant="outline" loading={loading}
      onPress={() => void load(active,next)} /> : null}
  />;
}

function FieldDays({onOpen,planner}: {onOpen:(id:string)=>void;planner:boolean}) {
  const router = useRouter();
  const [days,setDays] = useState<Day[]>([]);
  const [from,setFrom] = useState(indiaDate);
  const [error,setError] = useState('');
  const [loading,setLoading] = useState(true);
  const load = useCallback(async (date:string) => {
    setLoading(true);
    try { setDays(await territoryApi.days({from:date})); setError(''); }
    catch (cause) { setError(errorText(cause)); }
    finally { setLoading(false); }
  },[]);
  useEffect(() => { void load(indiaDate()); },[load]);
  return <Section title="Field and office days">
    <View style={territoryStyles.row}>
      <View style={territoryStyles.field}><Input label="Four weeks from (YYYY-MM-DD)" value={from} onChangeText={setFrom} /></View>
      <Button title="Load days" loading={loading} onPress={() => load(from)} />
      {planner && <Button title="Plan school stops" variant="outline" onPress={() => router.push('/(app)/field/planner' as never)} />}
    </View>
    {error && <Copy tone="error">{error}</Copy>}
    {!loading && !days.length && !error && <Copy>No field days in this range. Plan a school stop or load the four-week draft.</Copy>}
    {days.map((day) => <View key={day.id} style={territoryStyles.row}>
      <View style={territoryStyles.field}>
        <Copy tone="strong">{day.date} · {day.source_label} · {day.territory_hub ?? 'Field route'}</Copy>
        <Copy>{day.territory_activity === 'OFFICE' ? day.territory_note || 'Office follow-up' :
          `${day.status === 'COMPLETED' ? 'Completed' : day.released_at ? 'Ready for field work' : 'On hold'} · ${day.planned_count ?? 0} stops`}</Copy>
      </View>
      {day.territory_activity !== 'OFFICE' && <Button title="Open route" variant="outline" onPress={() => onOpen(day.id)} />}
    </View>)}
  </Section>;
}

const styles = StyleSheet.create({ heading:{gap:territoryStyles.content.gap} });
