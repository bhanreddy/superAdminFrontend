import React, { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Fuel, Route } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionSection } from '../../components/ui/MotionSection';
import { Mileage, Stop, Trip, TripDetails, Vehicle, errorText, newTerritoryKey, pickFile, territoryApi, pinLabel } from '../../services/territoryService';
import { Busy, Choice, Copy, Page, Section, formatDay, formatTime, indiaDate, indiaTime, rupees, territoryStyles, useTerritoryLayout } from './territoryUi';
import { useTerritory } from '../../contexts/TerritoryContext';
import { SalesBadge, SalesHero, SalesMetrics } from '../sales/salesUi';

import { useRefreshOnReturn, SalesProgress } from './SalesOverview';
import { VisitDatePicker, visitDateOffset } from '../visits/VisitDatePicker';

const vehicles: ReadonlyArray<readonly [Vehicle,string]> = [['MOTORCYCLE','Motorcycle'],['CAR','Petrol car']];
const pendingLabel:Record<string,string> = {
  PIN_REQUIRED:'Campus or Maddur pin pending', ROUTER_UNCONFIGURED:'Private road router unavailable',
  ROAD_ROUTE_UNAVAILABLE:'Road routing could not resolve this leg',
};

export default function TerritoryTrip() {
  const {id}=useLocalSearchParams<{id:string}>();
  const router=useRouter();
  const {wide,palette}=useTerritoryLayout();
  const {today}=useTerritory();
  const [data,setData]=useState<TripDetails>();
  const [trip,setTrip]=useState<Trip|null>(null);
  const [mode,setMode]=useState<Vehicle>('MOTORCYCLE');
  const [other,setOther]=useState('0');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    if(!id)return;
    try{
      const current=await territoryApi.day(id);
      setData(current);setTrip(current.trip);setMode(current.trip?.vehicle||'MOTORCYCLE');setOther(current.trip?.other_cost||'0');setError('');
    }catch(cause){setError(errorText(cause));}
  },[id]);
  useEffect(()=>{void load();},[load]);
  useRefreshOnReturn(load);
  const route=async(release:boolean)=>{
    if (!id) return;
    setBusy(true);
    try{
      const quote = release && trip ? {
        expected_signature: trip.signature, expected_road_meters: trip.road_meters, expected_total: trip.planned_total_rupees,
      } : {};
      const { review, ...estimate }=await territoryApi.route(id,{vehicle:mode,other_cost:other,release,...quote});
      if (review) setData((current) => current && { ...current, ...review });
      setTrip(estimate);setError('');
    }
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  const advanceDay=async(action:'START'|'END')=>{
    if (!id) return;
    setBusy(true);
    try { await territoryApi.dayStatus(id,action); await load(); }
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  if(!id)return <Page title="Field day"><Copy tone="error">Open a field day from the schedule.</Copy></Page>;
  if(!data)return <Page title="Field day">
    {error?<><Copy tone="error">{error}</Copy><Button title="Retry field day" onPress={load}/></>:<Busy/>}
  </Page>;
  const visited=data.stops.filter(stop=>stop.status==='COMPLETED').length;
  const pending=data.stops.filter(stop=>stop.status==='PLANNED' && !stop.territory_confirmed_at).length;
  const finished=data.day.status==='COMPLETED';
  const planned=data.day.status==='PLANNED';
  const coordinates = (stop:Stop|null) => stop
    ? (stop.pin_state!=='UNVERIFIED' && stop.lat!=null && stop.lng!=null ? `${stop.lat},${stop.lng}` : null)
    : (data.base ? `${data.base.lat},${data.base.lng}` : null);
  const routeMatches = trip?.vehicle===mode && Number(trip?.other_cost)===Number(other);
  return <Page>
    <MotionSection style={{gap:12}}>
      <View style={territoryStyles.row}><Button title="Back to field days" variant="ghost" size="sm"
        leftIcon={<ArrowLeft size={17} color={palette.action} />} onPress={()=>router.canGoBack() ? router.back() :
          router.replace({pathname:'/(app)/territory',params:{tab:'days'}} as never)} /></View>
      <SalesHero title={data.day.territory_hub || 'School route'} icon={Route}
        context={`${formatDay(data.day.date)} · ${data.day.source_label}`} subtitle={data.day.territory_note}>
        <View style={territoryStyles.row}>
          <SalesBadge label={finished ? 'Completed' : data.day.status === 'ACTIVE' ? 'In progress' : routeMatches && trip?.released_at ? 'Ready for field work' : 'On hold'}
            tone={finished ? 'mint' : data.day.status === 'ACTIVE' ? 'blue' : routeMatches && trip?.released_at ? 'mint' : 'honey'} />
          <SalesBadge label={`${data.stops.length} school ${data.stops.length === 1 ? 'stop' : 'stops'}`} tone="blue" />
        </View>
      </SalesHero>
    </MotionSection>
    {routeMatches && trip && <SalesMetrics items={[
      { label: 'Road distance', value: trip.road_meters == null ? 'Pending' : `${(trip.road_meters / 1000).toFixed(2)} km`, icon: Route, tone: 'blue' },
      { label: 'Planned fuel', value: rupees(trip.planned_fuel_rupees), icon: Fuel, tone: 'lavender' },
      { label: 'Planned total', value: rupees(trip.planned_total_rupees), tone: trip.released_at ? 'mint' : 'honey' },
    ]} />}
    <MotionSection index={1} style={{ flexDirection:wide?'row':'column', alignItems:wide?'flex-start':'stretch', gap:16 }}>
    <View style={wide?{flex:1,minWidth:0}:undefined}>
    <Section title="School stops" tone="blue">
      {!data.stops.length&&<Copy>Add an assigned school in Planner to calculate the route.</Copy>}
      {!!data.stops.length && <>
        <SalesProgress label={visited+' of '+data.stops.length+' schools visited'} value={visited/data.stops.length*100}/>
        {planned && <Copy>{pending ? pending+' appointments to confirm before departure.' :
          !routeMatches || !trip || trip.stale ? 'Calculate road legs to check the trip budget.' :
          !trip.released_at ? 'Review the estimate and budget holds before departure.' : 'Budget approved. Start on the scheduled date.'}</Copy>}
      </>}
      {data.stops.map((stop,index)=><Appointment sequence={index+1} key={stop.id} stop={stop} day={data.day} onChange={load}/>)}
    </Section>
    </View>
    <View style={wide?{flex:1.2,minWidth:0}:undefined}>
    <Section title="Maddur round trip" tone="lavender">
      {planned ? <Choice items={vehicles} value={mode} onChange={(value)=>{if(!busy && !trip?.odometer_end)setMode(value);}}/> :
        <Copy>{vehicles.find(([value])=>value===mode)?.[1]}</Copy>}
      <Input label="Additional trip costs (₹)" value={other} onChangeText={setOther} keyboardType="decimal-pad" editable={planned && !busy}/>
      <Copy>Petrol {rupees(data.budget.fuel_rate)}/L · {data.budget.fuel_rate_label}</Copy>
      {data.base?.approximate && <Copy tone="warning">This estimate starts and ends at the Maddur town pin. The office pin is pending verification.</Copy>}
      {!finished&&<View style={territoryStyles.row}>
        {planned && <Button title="Calculate road legs" loading={busy} disabled={!data.stops.length} onPress={()=>route(false)}/>}
        {data.day.status==='PLANNED'&&data.day.date===indiaDate()&&<Button title="Start field day" variant="outline"
          disabled={busy || !routeMatches || !trip?.released_at} onPress={()=>advanceDay('START')}/>}
        {data.day.status==='ACTIVE'&&<Button title="Close field day" variant="outline" disabled={busy} onPress={()=>advanceDay('END')}/>}
      </View>}
      {trip?.stale&&<Copy tone="warning">A pin, appointment or budget changed. Recalculate the field route.</Copy>}
      {routeMatches && trip?.legs.map((leg,index)=>{
        const origin=coordinates(data.stops[index-1]||null);
        const destination=coordinates(data.stops[index]||null);
        return <View key={index} style={territoryStyles.row}>
          <View style={territoryStyles.field}><Copy>
            {leg.from} → {leg.to} · {leg.meters==null ? pendingLabel[leg.reason||''] || 'Pending' :
              `${(leg.meters/1000).toFixed(2)} km · ${Math.round((leg.seconds??0)/60)} min`}{leg.provisional?' · Candidate pin used':''}
          </Copy></View>
          {origin&&destination&&leg.meters!=null&&<Button title={`Navigate to ${leg.to}`} variant="ghost" onPress={()=>
            Linking.openURL(`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=${mode==='CAR'?'driving':'two-wheeler'}`)
              .catch((cause)=>setError(errorText(cause)))}/>}
        </View>;
      })}
      {routeMatches && trip && <>
        <Copy>{data.stops.length} planned school {data.stops.length === 1 ? 'stop' : 'stops'} · {trip.released_at ? 'Budget approved' :
          trip.planned_total_rupees != null ? 'Awaiting SuperAdmin approval' : 'Estimate incomplete'}</Copy>
        {trip.planned_total_rupees != null && <Copy>{rupees(data.budget.per_km_allowance)} per km · {rupees(data.budget.per_stop_allowance)} per school · {rupees(data.budget.field_allowance)} per day</Copy>}
        {trip.remaining_before_trip != null && <Copy>Monthly balance before trip {rupees(trip.remaining_before_trip)}</Copy>}
        {trip.hold?.map((hold)=><Copy tone="warning" key={hold}>{hold}</Copy>)}
        {planned && today?.budget_approver && !trip.released_at && trip.signature && trip.road_meters != null && trip.planned_total_rupees != null &&
          <Button title={`Approve ${rupees(trip.planned_total_rupees)} budget`} disabled={busy || Boolean(trip.hold?.length)} onPress={()=>route(true)}/>}
      </>}
      {error&&<Copy tone="error">{error}</Copy>}
      <Copy>Road data © OpenStreetMap contributors</Copy>
      <Button title="OpenStreetMap attribution" variant="ghost" onPress={()=>Linking.openURL('https://www.openstreetmap.org/copyright')}/>
    </Section>
    </View>
    </MotionSection>
    <TripActuals key={`${id}:${trip?.odometer_end??''}`} id={id} trip={trip} mode={mode} stops={data.stops} onSaved={setTrip}/>
  </Page>;
}

function Appointment({sequence,stop,day,onChange}:{sequence:number;stop:Stop;day:TripDetails['day'];onChange:()=>Promise<void>}) {
  const router=useRouter();
  const [time,setTime]=useState(stop.appointment_at?new Date(Date.parse(stop.appointment_at)+330*60000).toISOString().slice(11,16):'10:00');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const save=async()=>{
    setBusy(true);
    try{await territoryApi.appointment(day.id,stop.id,indiaTime(day.date,time));setError('');await onChange();}
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  return <View>
    <View style={territoryStyles.row}>
      <View style={territoryStyles.field}>
        <Copy tone="strong">{sequence}. {stop.school_name}</Copy>
        <Copy>{pinLabel[stop.pin_state]} · {stop.status==='COMPLETED'?'Visited':stop.territory_confirmed_at?`Confirmed ${formatTime(stop.appointment_at)}`:'Appointment pending'}</Copy>
      </View>
      {day.status==='ACTIVE' && stop.status==='PLANNED' && <Button title="Record visit"
        onPress={()=>router.push({pathname:'/(app)/territory/school/[id]', params:{id:stop.school_account_id,panel:'visit'}} as never)}/>}
      <Button title="Open school" variant="ghost" onPress={()=>router.push(`/(app)/territory/school/${stop.school_account_id}` as never)}/>
      {stop.status==='PLANNED'&&day.status!=='COMPLETED'&&<>
        <View style={territoryStyles.field}><Input label="Time in India (HH:MM)" value={time} onChangeText={setTime}/></View>
        <Button title="Confirm appointment" variant="outline" loading={busy} onPress={save}/>
      </>}
    </View>
    {error&&<Copy tone="error">{error}</Copy>}
  </View>;
}

function TripActuals({id,trip,mode,stops,onSaved}:{id:string;trip:Trip|null;mode:Vehicle;stops:Stop[];onSaved:(trip:Trip)=>void}) {
  const [input,setInput]=useState({start:trip?.odometer_start||'',end:trip?.odometer_end||'',spend:trip?.actual_spend||''});
  const [readings,setReadings]=useState<Record<string,string>>(()=>Object.fromEntries(Object.entries(trip?.stop_odometers||{}).map(([key,value])=>[key,String(value)])));
  const [receipt,setReceipt]=useState(trip?.receipt_id||'');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState('');
  const upload=async()=>{
    setBusy(true);
    try{
      const file=await pickFile(['application/pdf','image/png','image/jpeg']);
      if(!file)return;
      const result=await territoryApi.upload(file,'Field trip receipt','RECEIPT');
      setReceipt(result.id);setStatus('Receipt uploaded. Save the trip to link it.');setError('');
    }catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  const save=async()=>{
    setBusy(true);
    try{
      const result=await territoryApi.actual(id,{vehicle:mode,odometer_start:input.start,odometer_end:input.end,
        actual_spend:input.spend,receipt_id:receipt||null,stop_odometers:readings});
      onSaved(result);setStatus('Actual trip recorded');setError('');
    }catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  return <Section title="Actual travel and spend" tone="mint">
    {trip?.odometer_start!=null&&trip.odometer_end!=null&&
      <Copy tone="strong">Actual {(Number(trip.odometer_end)-Number(trip.odometer_start)).toFixed(2)} km · Spent {rupees(trip.actual_spend)}</Copy>}
    <View style={territoryStyles.row}>
      {([['start','Starting odometer (km)'],['end','Ending odometer (km)'],['spend','Actual spend (₹)']] as const).map(([key,label])=>
        <View key={key} style={territoryStyles.field}><Input label={label} value={input[key]} keyboardType="decimal-pad"
          onChangeText={(value)=>setInput({...input,[key]:value})}/></View>)}
    </View>
    {stops.filter((stop)=>stop.status==='COMPLETED').map((stop)=><Input key={stop.id} label={`Odometer at ${stop.school_name} (optional)`}
      value={readings[stop.id]||''} keyboardType="decimal-pad" onChangeText={(value)=>setReadings({...readings,[stop.id]:value})}/>)}
    <View style={territoryStyles.row}>
      <Button title={receipt?'Replace receipt':'Upload receipt'} variant="outline" disabled={busy} onPress={upload}/>
      {trip?.receipt_id&&<Button title="View saved receipt" variant="ghost" onPress={async()=>{
        try{await Linking.openURL((await territoryApi.assetLink(trip.receipt_id!)).url);}catch(cause){setError(errorText(cause));}
      }}/>}
      <Button title="Save actuals" loading={busy} disabled={!input.start || !input.end} onPress={save}/>
    </View>
    {trip?.odometer_start!=null&&trip?.odometer_end!=null&&stops.map((stop,index)=>{
      const end=trip.stop_odometers?.[stop.id];
      const previous=index===0?Number(trip.odometer_start):trip.stop_odometers?.[stops[index-1].id];
      if(end==null||previous==null)return null;
      return <Copy key={stop.id}>{index===0?'Maddur':stops[index-1].school_name} → {stop.school_name} · {(end-previous).toFixed(2)} observed km</Copy>;
    })}
    {trip?.odometer_end!=null&&stops.length>0&&trip.stop_odometers?.[stops[stops.length-1].id]!=null&&
      <Copy>{stops[stops.length-1].school_name} → Maddur · {(Number(trip.odometer_end)-trip.stop_odometers[stops[stops.length-1].id]).toFixed(2)} observed km</Copy>}
    {status&&<Copy tone="success">{status}</Copy>}
    {error&&<Copy tone="error">{error}</Copy>}
  </Section>;
}

export function TerritoryMileage() {
  const {today}=useTerritory();
  const [mode,setMode]=useState<Vehicle>('MOTORCYCLE');
  const [label,setLabel]=useState('');
  const [date,setDate]=useState(indiaDate);
  const [time,setTime]=useState('12:00');
  const [odo,setOdo]=useState('');
  const [liters,setLiters]=useState('');
  const [full,setFull]=useState<'full'|'partial'>('full');
  const [data,setData]=useState<Mileage>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const run=async(save:boolean)=>{
    setBusy(true);
    try{
      setData(save?await territoryApi.refill({vehicle:mode,vehicle_label:label,filled_at:indiaTime(date,time),odometer:odo,
        liters,full_tank:full==='full',client_key:newTerritoryKey()}):await territoryApi.mileage(mode,label));
      if(save){setOdo('');setLiters('');}setError('');
    }catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  if(!today?.label)return <Section title="Observed vehicle mileage"><Copy>Fuel refills are recorded under an assigned territory account.</Copy></Section>;
  return <Section title="Observed vehicle mileage">
    <Choice items={vehicles} value={mode} onChange={(value)=>{setMode(value);setData(undefined);}}/>
    <Input label="Vehicle label" value={label} onChangeText={(value)=>{setLabel(value);setData(undefined);}} placeholder="Use the same label for each refill"/>
    <View style={territoryStyles.row}>
      <VisitDatePicker label="Refill date" value={date} earliest={visitDateOffset(-365)} latest={indiaDate()} onChange={day=>setDate(day || indiaDate())}/>
      {([[time,setTime,'Time in India (HH:MM)'],[odo,setOdo,'Odometer (km)'],[liters,setLiters,'Litres purchased']] as const)
        .map(([value,change,name])=><View key={name} style={territoryStyles.field}><Input label={name} value={value} onChangeText={change}/></View>)}
    </View>
    <Choice items={[[ 'full','Full tank'],['partial','Partial refill']]} value={full} onChange={setFull}/>
    <View style={territoryStyles.row}>
      <Button title="Save refill" loading={busy} disabled={!label.trim()||!odo||!liters} onPress={()=>run(true)}/>
      <Button title="View mileage" variant="outline" disabled={!label.trim()||busy} onPress={()=>run(false)}/>
    </View>
    {data && <SalesMetrics items={[
      {label:'Measured mileage',value:data.kmpl==null?'Pending':data.kmpl+' km/L',icon:Fuel,tone:'mint'},
      {label:'Full-tank intervals',value:String(data.intervals),icon:Route,tone:'blue'},
    ]}/>}
    {data && data.kmpl==null && <Copy>Record two full tanks for this vehicle to calculate mileage.</Copy>}
    {data?.refills.map((refill)=><Copy key={refill.id}>{formatTime(refill.filled_at)} · {refill.odometer} km · {refill.liters} L · {refill.full_tank?'Full tank':'Partial refill'}</Copy>)}
    {error&&<Copy tone="error">{error}</Copy>}
  </Section>;
}
