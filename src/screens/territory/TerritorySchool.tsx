import React, { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, CalendarCheck, CalendarPlus, Phone, MapPin, MessageCircle, School as SchoolIcon } from 'lucide-react-native';
import { RecordedChecklist } from '../visits/RecordedChecklist';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionSection } from '../../components/ui/MotionSection';
import { useTerritory } from '../../contexts/TerritoryContext';
import { useAuth } from '../../hooks/useAuth';
import { School, TerritoryReport, errorText, newTerritoryKey, pinLabel, territoryApi } from '../../services/territoryService';
import { captureTerritoryLocation } from '../../services/territoryLocation';
import { Busy, Choice, Copy, Page, Section, formatTime, indiaDate, indiaTime, territoryStyles, useTerritoryLayout } from './territoryUi';
import { useRefreshOnReturn } from './SalesOverview';
import { VisitPage } from '../visits/VisitPanel';
import { TerritoryVisit } from './TerritoryVisit';
import { SchoolVisitSummary, visitOutcomeLabel } from '../visits/SchoolVisitForm';
import { TerritoryOutreach } from './TerritoryOutreach';
import { NextStepFields, resolveStep, type StepInput } from '../sales/NextStep';
import { VisitDatePicker, visitDateOffset } from '../visits/VisitDatePicker';
import { SalesBadge } from '../sales/salesUi';
import { FieldAction, FieldHeader, FieldTabs } from '../field/fieldUi';

type Panel = 'overview'|'visit'|'outreach'|'map';
const tabs = [
  { key: 'overview', label: 'Overview', icon: SchoolIcon },
  { key: 'visit', label: 'Record visit', icon: CalendarCheck },
  { key: 'outreach', label: 'WhatsApp', icon: MessageCircle },
  { key: 'map', label: 'Location', icon: MapPin },
] as const;

export default function TerritorySchool() {
  const {id,panel:openPanel,fromDay} = useLocalSearchParams<{id:string;panel?:Panel;fromDay?:string}>();
  const router = useRouter();
  const {user,internalUser} = useAuth();
  const {today,refresh} = useTerritory();
  const {palette,wide} = useTerritoryLayout();
  const scroll = React.useRef<ScrollView>(null);
  const visitOffset = React.useRef(0);
  const showStep = () => scroll.current?.scrollTo({y: Math.max(0, visitOffset.current-12),animated:false});
  const openDay = () => {
    if (fromDay && router.canGoBack()) return router.back();
    const route = today?.next_field_day;
    if (route?.date === indiaDate()) router.push({pathname:'/(app)/territory/day/[id]',params:{id:route.id}} as never);
    else router.push({pathname:'/(app)/territory',params:{tab:'days'}} as never);
  };
  const [school,setSchool] = useState<School>();
  const [panel,setPanel] = useState<Panel>(() => tabs.find(({ key })=>key===openPanel)?.key || 'overview');
  const [error,setError] = useState('');
  const load = useCallback(async () => {
    if (!id) return;
    try { setSchool(await territoryApi.school(id)); setError(''); }
    catch (cause: any) {
      if ([403,404].includes(cause?.response?.status)) setSchool(undefined);
      setError(errorText(cause));
    }
  },[id]);
  useEffect(()=>{ void load(); },[load]);
  useEffect(()=>{ setPanel(tabs.find(({ key })=>key===openPanel)?.key || 'overview'); },[id,openPanel]);
  useRefreshOnReturn(load);
  if (!school || school.account_id !== id) return <Page title="School">
    {error ? <><Copy tone="error">{error}</Copy><Button title="Retry school" onPress={load} /></> : <Busy />}
  </Page>;
  const manager = today?.manager === true;
  const saved = async () => { await Promise.all([load(),refresh()]); };
  return <VisitPage scrollRef={scroll}>
    <MotionSection style={{gap:12}}>
      <View style={territoryStyles.row}><Button title={fromDay ? "Back to route" : "Back to territory"} variant="ghost" size="sm"
        leftIcon={<ArrowLeft size={17} color={palette.action} />} onPress={()=>router.canGoBack() ? router.back() :
          router.replace({pathname:'/(app)/territory',params:{tab:'schools'}} as never)} /></View>
      <FieldHeader title={school.school_name} context={school.source_id}
        subtitle={[school.mandal,school.district].filter(Boolean).join(' · ')}
        actions={panel === 'overview' && <>
          {!manager && <FieldAction icon={CalendarPlus} title="Plan a visit" onPress={()=>router.push({
            pathname:'/(app)/field/planner',params:{school:school.account_id}} as never)}/>}
          {!!school.mobile && <FieldAction secondary icon={Phone} title="Call school"
            onPress={()=>Linking.openURL('tel:'+school.mobile).catch(cause=>setError(errorText(cause)))}/>}
        </>}>
        <View style={territoryStyles.row}>
          <SalesBadge label={`Priority ${school.priority}`} tone={school.priority === 'A' ? 'lavender' : 'slate'} />
          <SalesBadge label={pinLabel[school.pin_state]} tone={school.pin_state === 'VERIFIED' ? 'mint' : school.pin_state === 'CANDIDATE' ? 'blue' : 'honey'} />
        </View>
      </FieldHeader>
    </MotionSection>
    <FieldTabs<Panel> items={tabs} value={panel} onChange={setPanel} accessibilityLabel="School record" />
    {panel === 'overview' && process.env.EXPO_PUBLIC_SALES_WORKSPACE!=='false'&&<Button title={school.opportunity ? 'Open opportunity' : 'View sales opportunities'} variant="outline"
        onPress={()=>router.push((school.opportunity ? {pathname:'/(app)/sales/deal/[id]',params:{id:school.opportunity.id}} :
          {pathname:'/(app)/sales/pipeline',params:{account:school.account_id}}) as never)}/>}
    {school.multiple_deals && <Copy tone="warning">Choose a specific opportunity in the pipeline for demo bookings and deal updates.</Copy>}
    {!!error && <View style={territoryStyles.row}>
      <Copy tone="error">{error}</Copy><Button title="Refresh school" variant="outline" size="sm" onPress={load}/>
    </View>}
    <MotionSection transitionKey={panel} style={{gap:16}} onLayout={e=>{visitOffset.current=e.nativeEvent.layout.y;}}>
      {panel==='overview' && <SchoolOverview school={school} manager={manager} onChange={saved} wide={wide} />}
      {panel==='visit' && user?.id && <TerritoryVisit key={user.id + school.account_id} user={user.id} school={school.account_id}
        onStepChange={showStep} onRoute={openDay} onDone={()=>{setPanel('overview');scroll.current?.scrollTo({y:0,animated:false});}}
        createsDeal={school.visit_creates_deal} opportunity={school.opportunity} principal={school.principal} contacts={school.contacts} onSaved={saved} />}
      {panel==='outreach' && <TerritoryOutreach onOverview={()=>setPanel('overview')} school={school} sender={internalUser?.full_name || user?.user_metadata?.full_name || 'NexSyrus'} onSaved={saved} />}
      {panel==='map' && <SchoolLocation onVisit={()=>setPanel('visit')} school={school} manager={manager} onChange={saved} />}
    </MotionSection>
  </VisitPage>;
}

function SchoolOverview({school,manager,onChange,wide}:{school:School;manager:boolean;onChange:()=>Promise<void>;wide:boolean}) {
  const router=useRouter();
  const [contact,setContact] = useState({full_name:'',role_title:'Principal',phone:'',email:''});
  const [showForm,setShowForm] = useState(false);
  const [showDemo,setShowDemo] = useState(false);
  const [demoDate,setDemoDate] = useState(indiaDate);
  const [demoTime,setDemoTime] = useState('11:00');
  const [step,setStep] = useState<StepInput>();
  const next_step = resolveStep(step,school.opportunity);
  const confirm = process.env.EXPO_PUBLIC_SALES_WORKSPACE!=='false' && (!manager || !!school.opportunity || !!school.visit_creates_deal);
  const [agenda,setAgenda] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [targets,setTargets] = useState<TerritoryReport['reps']>([]);
  const [target,setTarget] = useState('');
  const [reason,setReason] = useState('');
  const run = async(action:()=>Promise<unknown>)=>{
    setBusy(true);
    try { await action(); setError(''); await onChange(); }
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  return <>
    <View style={{ flexDirection:wide?'row':'column',gap:16,alignItems:wide?'flex-start':'stretch' }}>
    <View style={wide?{flex:1,minWidth:0}:undefined}>
    <Section title="School and decision-makers" tone="blue">
      <Copy>{[school.address_line_1,school.locality,school.postal_code].filter(Boolean).join(' · ') || 'Campus address needs research'}</Copy>
      {!!school.udise_code && <Copy>UDISE {school.udise_code}</Copy>}
      {!!school.principal && <Copy>Published principal · {school.principal}</Copy>}
      {!!school.email && <Button title={school.email} variant="ghost" onPress={()=>Linking.openURL(`mailto:${school.email}`)} />}
      {school.mobile && <Button title={`Call ${school.mobile}`} variant="ghost" onPress={()=>Linking.openURL(`tel:${school.mobile}`)} />}
      {school.contacts.map((person)=><Copy key={person.id}>{[person.full_name,person.role_title,person.phone,person.email,person.do_not_contact?'Outreach blocked':null].filter(Boolean).join(' · ')}</Copy>)}
      <Button title={showForm?'Close contact form':'Add decision-maker'} variant="outline" onPress={()=>setShowForm(!showForm)} />
      {showForm && <>
        {([['full_name','Name'],['role_title','Role'],['phone','Mobile number'],['email','Email address']] as const).map(([key,label])=>
          <Input key={key} label={label} value={contact[key]} onChangeText={(value)=>setContact((current)=>({...current,[key]:value}))} />)}
        <Button title="Save contact" loading={busy} onPress={()=>run(async()=>{await territoryApi.contact(school.account_id,contact);setShowForm(false);})} />
      </>}
      {school.sources.map((source,index)=><Button key={`${source}-${index}`} title={['Identity source','Corroboration','Contact publication'][index] || 'School evidence'}
        variant="ghost" onPress={()=>Linking.openURL(source)} />)}
      {!!school.open_research && <Copy>{school.open_research}</Copy>}
    </Section>
    </View>
    <View style={wide?{flex:1,minWidth:0}:undefined}>
    <Section title="Follow-ups and activity" tone="lavender">
      {!school.followups.length && !school.visits.length && !school.events.length && <Copy>Activity will appear after a visit or outreach update.</Copy>}
      {school.demos.map((demo)=><Copy key={demo.id} tone="strong">SchoolIMS demo · {formatTime(demo.starts_at)}{demo.agenda?` · ${demo.agenda}`:''}</Copy>)}
      <Button disabled={school.multiple_deals} title={showDemo?'Close demo form':'Book 15-minute demo'} variant="outline" onPress={()=>setShowDemo(!showDemo)}/>
      {showDemo&&<>
        <View style={territoryStyles.row}>
          <VisitDatePicker label="Demo date" value={demoDate} earliest={indiaDate()} latest={visitDateOffset(365)} onChange={date=>setDemoDate(date || indiaDate())}/>
          <View style={territoryStyles.field}><Input label="Demo time in India (HH:MM)" value={demoTime} onChangeText={setDemoTime}/></View>
        </View>
        <Input label="Demo agenda" value={agenda} onChangeText={setAgenda}/>
        {confirm && <NextStepFields current={school.opportunity} value={step} onChange={setStep}/>}
        <Button title="Schedule SchoolIMS demo" disabled={confirm&&!next_step} loading={busy} onPress={()=>run(async()=>{
          await territoryApi.demo(school.account_id,{starts_at:indiaTime(demoDate,demoTime),agenda,next_step,client_key:newTerritoryKey()});
          setShowDemo(false);setStep(undefined);setAgenda('');
        })}/>
      </>}
      {school.followups.map((follow)=><View key={follow.id} style={territoryStyles.row}>
        <View style={territoryStyles.field}><Copy tone="strong">{follow.action} · {formatTime(follow.due_at)}</Copy></View>
        {follow.crm_task_id && follow.lead_id?<Button title="Manage follow-up" variant="outline" onPress={()=>router.push({pathname:'/(app)/sales/deal/[id]',params:{id:follow.lead_id,task:follow.crm_task_id}} as never)}/>:<Button title="Mark follow-up done"  variant="outline" disabled={busy} onPress={()=>run(()=>territoryApi.followup(school.account_id,follow.id))} />}
      </View>)}
      {school.visits.map((visit)=><View key={visit.id} style={{ gap: 4 }}>
        <Copy>{formatTime(visit.checkin_at)} · {visitOutcomeLabel(visit.visit_form) ||
          (visit.visit_outcome === 'DM_UNAVAILABLE' ? 'Not available' : visit.visit_outcome?.toLowerCase().replace(/_/g,' ')) ||
          (visit.status === 'COMPLETED' ? 'Visited' : 'Checked in')}
          {!visit.visit_form && visit.notes ? ` · ${visit.notes}` : ''}
        </Copy>
        {!!visit.visit_form && <SchoolVisitSummary form={visit.visit_form} contacts={school.contacts} contactName={visit.contact_name} />}
        {visit.status === 'COMPLETED' && <RecordedChecklist record={visit.visit_form} />}
      </View>)}
      {school.events.filter((event)=>event.kind!=='VISIT_LOGGED').map((event)=><Copy key={event.id}>
        {formatTime(event.created_at)} · {event.kind.toLowerCase().replace(/_/g,' ')}
        {event.details.result ? ` · ${String(event.details.result).toLowerCase().replace(/_/g,' ')}` : ''}
        {event.details.notes ? ` · ${event.details.notes}` : ''}
      </Copy>)}
    </Section>
    </View>
    </View>
    {manager && <Section title="Management transfer" tone="honey">
      {targets.length===0 ? <Button title="Load receiving reps" variant="outline" onPress={()=>run(async()=>setTargets((await territoryApi.report()).reps))} /> :
        <>
          <Choice items={targets.filter((rep)=>rep.source_label!==school.current_rep).map((rep)=>[rep.user_id,rep.source_label] as const)} value={target} onChange={setTarget} />
          <Input label="Transfer reason" required value={reason} onChangeText={setReason} />
          <Button title="Transfer school and open work" loading={busy} disabled={!target || !reason.trim()}
            onPress={()=>run(async()=>{await territoryApi.transfer(school.account_id,{executive_id:target,reason});setTarget('');setReason('');})} />
        </>}
    </Section>}
    {error && <Copy tone="error">{error}</Copy>}
  </>;
}

function SchoolLocation({school,manager,onChange,onVisit}:{onVisit:()=>void;school:School;manager:boolean;onChange:()=>Promise<void>}) {
  const [reason,setReason] = useState('WRONG_PIN');
  const [notes,setNotes] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [pin,setPin] = useState({method:'OFFICIAL',lat:'',lng:'',evidence:''});
  const search = [school.school_name,school.address_line_1,school.mandal,school.district,'Telangana'].filter(Boolean).join(', ');
  const verified = school.pin_state==='VERIFIED' && school.lat!=null && school.lng!=null;
  const dest = verified ? `${school.lat},${school.lng}` : search;
  const maps = verified || !school.maps_url ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}` : school.maps_url;
  const run = async (action:()=>Promise<unknown>,success:string)=>{
    setBusy(true);
    setMessage('');
    try{await action();setMessage(success);setError('');await onChange();}
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  return <>
    <Section title={pinLabel[school.pin_state]} tone={verified ? 'mint' : 'blue'}>
      {school.lat != null && school.lng != null && <Copy>
        {school.lat.toFixed(6)}, {school.lng.toFixed(6)}
        {school.pin_accuracy_m ? ` · accuracy ±${school.pin_accuracy_m} m` : ''}
        {school.pin_reviewed_at ? ` · reviewed ${formatTime(school.pin_reviewed_at)}` : ''}
      </Copy>}
      {school.pin_source?.startsWith('https://') && <Button title="Open pin evidence" variant="ghost" onPress={()=>Linking.openURL(school.pin_source!)} />}
      {school.pin_state==='CANDIDATE' && school.pin_source?.includes('india-school-coordinates') &&
        <Copy>UDISE+ registry coordinates, primarily from 2019–2021 records. Confirm the current campus entrance on site.</Copy>}
      {school.pin_state==='CANDIDATE' && school.lat!=null && school.lng!=null &&
        <Button title="View candidate pin in Maps" variant="outline"
          onPress={()=>Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${school.lat},${school.lng}`)}`)}/>}
      {school.pin_source?.startsWith('https://www.openstreetmap.org/') && <Button title="© OpenStreetMap contributors · ODbL" variant="ghost"
        onPress={()=>Linking.openURL('https://www.openstreetmap.org/copyright')} />}
      <View style={territoryStyles.row}>
        <Button title={verified?'Navigate to verified campus':'Open campus search in Maps'} onPress={()=>Linking.openURL(maps).catch((cause)=>setError(errorText(cause)))} />
        <Button title="Verify with on-site GPS" variant="outline" loading={busy} onPress={()=>run(async()=>{
          const location=await captureTerritoryLocation();
          await territoryApi.pin(school.account_id,{...location,method:'GPS',client_key:newTerritoryKey()});
        },'Campus pin verified')} />
      </View>
      <Button title="Record a visit here" variant="outline" onPress={onVisit}/>
      {manager && <>
        <Choice items={[[ 'OFFICIAL','Official campus source'],['OPENSTREETMAP','OpenStreetMap candidate']]} value={pin.method} onChange={(method)=>setPin({...pin,method})} />
        <View style={territoryStyles.row}>
          {([['lat','Latitude'],['lng','Longitude']] as const).map(([key,label])=><View key={key} style={territoryStyles.field}>
            <Input label={label} value={pin[key]} onChangeText={(value)=>setPin({...pin,[key]:value})} />
          </View>)}
        </View>
        <Input label="Campus evidence URL" value={pin.evidence} onChangeText={(evidence)=>setPin({...pin,evidence})} autoCapitalize="none" />
        <Button title="Save reviewed map pin" variant="outline" disabled={!pin.lat || !pin.lng || !pin.evidence} loading={busy}
          onPress={()=>run(()=>territoryApi.pin(school.account_id,{...pin,client_key:newTerritoryKey()}),'Pin evidence saved')} />
      </>}
    </Section>
    <Section title="Report inaccurate school">
      <Choice items={[[ 'WRONG_PIN','Wrong pin'],['DUPLICATE','Duplicate'],['CLOSED','Closed'],['MOVED','Moved'],['OTHER','Other']]}
        value={reason} onChange={setReason} />
      <Input label="What needs checking?" required multiline value={notes} onChangeText={setNotes} />
      <Button title="Submit school issue" variant="outline" disabled={!notes.trim()} loading={busy}
        onPress={()=>run(async()=>{await territoryApi.schoolEvent(school.account_id,{kind:'ISSUE_REPORTED',reason,notes,client_key:newTerritoryKey()});setNotes('');},'Issue added to management review')} />
      {message && <Copy tone="success">{message}</Copy>}
      {error && <Copy tone="error">{error}</Copy>}
    </Section>
  </>;
}
