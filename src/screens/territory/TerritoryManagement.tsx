import React, { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { BarChart3, BookOpen, MapPinned, Route, Upload } from 'lucide-react-native';
import { VisitChecklistHistory } from '../visits/VisitChecklistHistory';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useTerritory } from '../../contexts/TerritoryContext';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import {
  Asset,Budget,DirectoryUser,ImportPreview,ResearchRow,Settings,TerritoryReport,
  errorText,newTerritoryKey,pickFile,sourceFiles,SourceFile,territoryApi,
} from '../../services/territoryService';
import { Choice, Copy, Section, indiaDate, territoryStyles } from './territoryUi';
import { SalesTabs } from '../sales/salesUi';

type Panel = 'report'|'import'|'settings'|'brochures'|'research';
type Picked = NonNullable<Awaited<ReturnType<typeof pickFile>>>;
const REP_NAMES = ['Arun','Naveen','Kiran'] as const;
const fileLabel:Record<SourceFile,string> = {
  master:'Master CSV',coverage:'Coverage CSV',workbook:'Sales intelligence XLSX',
  Arun:'Arun CSV',Naveen:'Naveen CSV',Kiran:'Kiran CSV',
};

function useAction() {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [status,setStatus] = useState('');
  const run = async (fn:()=>Promise<string|void>)=>{
    setBusy(true);setStatus('');setError('');
    try{setStatus(await fn() || '');}
    catch(cause){setError(errorText(cause));}
    finally{setBusy(false);}
  };
  return {busy,run,feedback:<>{error&&<Copy tone="error">{error}</Copy>}{status&&<Copy tone="success">{status}</Copy>}</>};
}

export function TerritoryManagement() {
  const [panel,setPanel]=useState<Panel>('report');
  return <View style={{ gap: 16 }}>
    <SalesTabs<Panel> items={[
      { key: 'report', label: 'Team report', icon: BarChart3 },
      { key: 'import', label: 'Import', icon: Upload },
      { key: 'settings', label: 'Route settings', icon: Route },
      { key: 'brochures', label: 'Brochures', icon: BookOpen },
      { key: 'research', label: 'Market research', icon: MapPinned },
    ]} value={panel} onChange={setPanel} accessibilityLabel="Territory management" />
    {panel==='report'&&<TeamReport/>}
    {panel==='import'&&<SourceImport/>}
    {panel==='settings'&&<TerritorySettings/>}
    {panel==='brochures'&&<Brochures/>}
    {panel==='research'&&<Research/>}
  </View>;
}

function TeamReport() {
  const {busy,run,feedback}=useAction();
  const router=useRouter();
  const [report,setReport]=useState<TerritoryReport>();
  const [notes,setNotes]=useState<Record<string,string>>({});
  const load=()=>run(async()=>{setReport(await territoryApi.report());});
  useEffect(()=>{void load();},[]); // Load once for this tab. The Refresh action reloads after edits.
  const exportData=async()=>{
    const csv=await territoryApi.export();
    if(Platform.OS==='web'){
      const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
      const link=document.createElement('a');link.href=url;link.download='schoolims-territories.csv';link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }else{
      if(!await Sharing.isAvailableAsync())throw new Error('File sharing is unavailable on this device');
      const uri=`${FileSystem.cacheDirectory}schoolims-territories.csv`;
      await FileSystem.writeAsStringAsync(uri,csv);
      try{await Sharing.shareAsync(uri,{mimeType:'text/csv'});}finally{await FileSystem.deleteAsync(uri,{idempotent:true});}
    }
  };
  return <>
    <Section title="Territory performance" tone="blue">
      <View style={territoryStyles.row}>
        <Button title="Refresh report" variant="outline" loading={busy} onPress={load}/>
        <Button title="Export territories CSV" variant="outline" disabled={busy} onPress={()=>run(exportData)}/>
      </View>
      {report?.reps.map((rep)=><View key={rep.user_id} style={{gap: 8}}>
        <View style={territoryStyles.row}>
          <View style={territoryStyles.field}><Copy tone="strong">{rep.source_label} · {rep.schools} assigned schools</Copy></View>
          <Copy>{rep.visits} visits · {rep.demos_booked} booked demos · {rep.overdue} overdue · {rep.unresolved_pins} pins to verify</Copy>
        </View>
        <VisitChecklistHistory rep={rep.user_id} name={rep.source_label} load={territoryApi.visitChecklists} total={rep.visits} />
      </View>)}
      {report&&<Copy>{report.market.reference_schools} government and aided records · {report.market.coverage_rows} geographic coverage rows</Copy>}
      {feedback}
    </Section>
    {!!report?.held_total && <Section title="Import matches held for review" tone="honey">
      <Copy>{report.held_total} source records need CRM ownership or identity review.</Copy>
      {report.import_holds.map((row)=><Copy key={row.source_id}>
        {row.school_name} · {row.source_id} · {row.customer_match?'Customer match':row.unlinked_enquiry?'Unlinked enquiry':'Campus identity match'}
      </Copy>)}
    </Section>}
    <Section title="School issues to review" tone="rose">
      {report && !report.issues.length && <Copy>No school issues are waiting for review.</Copy>}
      {report?.issues.map((issue)=><View key={issue.id}>
        <View style={territoryStyles.row}>
          <View style={territoryStyles.field}><Copy tone="strong">{issue.school_name}</Copy><Copy>{String(issue.details.notes || '')}</Copy></View>
          <Button title="Review school" variant="ghost" onPress={()=>router.push(`/(app)/territory/school/${issue.account_id}` as never)}/>
        </View>
        <Input label="Resolution note" value={notes[issue.id]||''} onChangeText={(value)=>setNotes({...notes,[issue.id]:value})}/>
        <Button title="Resolve issue" variant="outline" disabled={busy||!notes[issue.id]?.trim()} onPress={()=>run(async()=>{
          await territoryApi.schoolEvent(issue.account_id,{kind:'ISSUE_RESOLVED',issue_id:issue.id,notes:notes[issue.id],client_key:newTerritoryKey()});
          setReport(await territoryApi.report());
          return 'School issue resolved';
        })}/>
      </View>)}
    </Section>
  </>;
}

function SourceImport() {
  const {busy,run,feedback}=useAction();
  const [directory,setDirectory]=useState<DirectoryUser[]>([]);
  const [search,setSearch]=useState('');
  const [files,setFiles]=useState<Partial<Record<SourceFile,Picked>>>({});
  const [bindings,setBindings]=useState<Record<string,string>>({});
  const [preview,setPreview]=useState<ImportPreview>();
  const [confirm,setConfirm]=useState<'pending'|'approved'>('pending');
  const [skip,setSkip]=useState<'hold'|'accept'>('hold');
  const [reviewLimit,setReviewLimit]=useState(12);
  const [monday,setMonday]=useState('');
  const choose=async(name:SourceFile)=>{
    const file=await pickFile('*/*');
    if(file){setFiles({...files,[name]:file});setPreview(undefined);setConfirm('pending');}
  };
  const makePreview=()=>run(async()=>{
    setPreview(await territoryApi.preview(files,bindings));setConfirm('pending');setSkip('hold');setReviewLimit(12);
  });
  return <>
    <Section title="Preview territory import" tone="lavender">
      <Copy>Select the attached source files and confirm the existing portal account for each rep.</Copy>
      <View style={territoryStyles.row}>
        {sourceFiles.map((name)=><Button key={name} title={files[name]?files[name]?.name:fileLabel[name]} variant="outline" disabled={busy} onPress={()=>run(()=>choose(name))}/>)}
      </View>
      <Button title="Load active portal accounts" variant="outline" loading={busy && !directory.length} onPress={()=>run(async()=>setDirectory(await territoryApi.directory()))}/>
      {!!directory.length&&<>
        <Input label="Find accounts by name or email" value={search} onChangeText={setSearch}/>
        {REP_NAMES.map((name)=>{
          const found=directory.filter((account)=>account.id===bindings[name] ||
            (search.trim() ? `${account.full_name} ${account.email} ${account.employee_id || ''}`.toLowerCase().includes(search.toLowerCase().trim()) :
              `${account.full_name} ${account.email}`.toLowerCase().includes(name.toLowerCase()))).slice(0,10);
          return <View key={name}>
            <Copy tone="strong">{name}</Copy>
            {found.length?<Choice items={found.map((item)=>[item.id,`${item.full_name} · ${item.email}`] as const)}
              value={bindings[name]||''} onChange={(id)=>{setBindings({...bindings,[name]:id});setPreview(undefined);setConfirm('pending');}}/>:
              <Copy>Search the directory to select {name}’s account.</Copy>}
          </View>;
        })}
      </>}
      <Button title="Validate and preview import" loading={busy} disabled={sourceFiles.some((name)=>!files[name]) || !REP_NAMES.every((name)=>bindings[name])} onPress={makePreview}/>
      {preview&&<>
        <Copy tone={preview.matches_baseline?'success':'warning'}>
          Arun {preview.counts.Arun} · Naveen {preview.counts.Naveen} · Kiran {preview.counts.Kiran} · {preview.counts.priority_a} Priority A
        </Copy>
        <Copy>{preview.counts.reference} research schools · {preview.counts.coverage} geographic rows · {preview.counts.field} field days · {preview.counts.office} office days</Copy>
        <Copy>{preview.actions.CREATE||0} new · {preview.actions.LINK||0} linked · {preview.actions.KEEP||0} already imported · {preview.actions.REVIEW||0} held</Copy>
        {preview.bindings.map((binding)=><Copy key={binding.id}>{binding.source_label} → {binding.full_name} · {binding.email}</Copy>)}
        {preview.review.slice(0,reviewLimit).map((row)=><Copy key={row.source_id} tone="warning">
          {row.school_name} · {row.source_id} · {row.customer_match?'Customer directory match':row.unlinked_enquiry?'Unlinked CRM enquiry requires review':row.candidates.map((item)=>item.name).join(', ')||'Existing record needs review'}
        </Copy>)}
        {preview.review.length>reviewLimit&&<Button title="Show more held matches" variant="outline" onPress={()=>setReviewLimit(reviewLimit+12)}/>}
        {preview.review.length>0&&<Choice items={[[ 'hold','Keep import on hold'],['accept','Import clear records and leave matches held']]} value={skip} onChange={setSkip}/>}
        <Choice items={[[ 'pending','Assignments pending'],['approved','Confirm territory assignments']]} value={confirm} onChange={setConfirm}/>
        <Copy>The three accounts will sign in again with private territory access. Existing approved, bounded non-sales grants are retained.</Copy>
        <Button title="Apply confirmed import" loading={busy} disabled={confirm!=='approved'||(preview.review.length>0&&skip!=='accept')} onPress={()=>run(async()=>{
          const result=await territoryApi.apply(preview.id,skip==='accept');
          return `${result.assigned} assigned schools available · ${result.created} created · ${result.linked} linked · ${result.held.length} held`;
        })}/>
      </>}
    </Section>
    <Section title="Campus map candidates" tone="blue">
      <Copy>Upload the OpenStreetMap or UDISE+ candidate JSON after importing the territory roster. Reps can review each candidate or verify the campus on site.</Copy>
      <Button title="Import campus candidate file" variant="outline" disabled={busy} onPress={()=>run(async()=>{
        const file=await pickFile('*/*');
        if(!file)return;
        const result=await territoryApi.importCandidates(file);
        return `${result.candidates} candidate pins added · ${result.priority_a} Priority A`;
      })}/>
    </Section>
    <Section title="Four-week draft schedule" tone="blue">
      <Input label="Starting Monday (YYYY-MM-DD)" value={monday} onChangeText={setMonday}/>
      <Button title="Create draft field and office days" variant="outline" disabled={busy||!monday} onPress={()=>run(async()=>{
        const result=await territoryApi.draft(monday);
        return `${result.field} field days, ${result.office} office days and ${result.stops} new stops added`;
      })}/>
      {feedback}
    </Section>
  </>;
}

function TerritorySettings() {
  const { today } = useTerritory();
  const {busy,run,feedback}=useAction();
  const [month,setMonth]=useState(()=>indiaDate().slice(0,7));
  const [budget,setBudget]=useState<Budget>();
  const [base,setBase]=useState({lat:'',lng:'',source:''});
  const load=()=>run(async()=>{
    const settings:Settings=await territoryApi.settings(month+'-01');
    setBudget(settings.budget);
    if(settings.base && !settings.base.approximate)setBase({lat:String(settings.base.lat),lng:String(settings.base.lng),source:settings.base.source});
  });
  useEffect(()=>{void load();},[]);
  const numeric=[
    ['cap','Approved cap (₹)'],['reserve','Contingency fraction'],['fuel_rate','Petrol price (₹/L)'],
    ['motorcycle_kmpl','Motorcycle km/L'],['car_kmpl','Car km/L'],['field_allowance','Food and other costs per day (₹)'],
    ['per_stop_allowance','Print and demo cost per stop (₹)'],['per_km_allowance','Running cost per km (₹)'],
    ['monthly_allowance','Mobile and other costs per month (₹)'],
  ] as const;
  return <>
    <Section title="Verified Maddur office base">
      {([['lat','Latitude'],['lng','Longitude'],['source','Evidence URL']] as const).map(([key,label])=><Input key={key} label={label}
        value={base[key]} onChangeText={(value)=>setBase({...base,[key]:value})}/>)}
      <Button title="Save Maddur base" loading={busy} disabled={!base.lat||!base.lng||!base.source}
        onPress={()=>run(async()=>{await territoryApi.base(base);return 'Maddur office base saved';})}/>
    </Section>
    {today?.budget_approver && <Section title="Monthly operating budget" tone="honey">
      <View style={territoryStyles.row}>
        <View style={territoryStyles.field}><Input label="Month (YYYY-MM)" value={month} onChangeText={setMonth}/></View>
        <Button title="Load month" variant="outline" disabled={busy} onPress={load}/>
      </View>
      {budget&&<>
        <Choice items={[[ 'REP','Per rep'],['TEAM','Combined team']]} value={budget.cap_type||'REP'} onChange={(cap_type)=>setBudget({...budget,cap_type})}/>
        <View style={territoryStyles.row}>{numeric.map(([key,label])=><View key={key} style={territoryStyles.field}><Input label={label}
          keyboardType="decimal-pad" value={String(budget[key]??'')} onChangeText={(value)=>setBudget({...budget,[key]:value})}/></View>)}</View>
        <Input label="Fuel price source or date" value={budget.fuel_rate_label} onChangeText={(fuel_rate_label)=>setBudget({...budget,fuel_rate_label})}/>
        <Button title="Save approved budget" loading={busy} onPress={()=>run(async()=>{
          setBudget(await territoryApi.budget({...budget,month:month+'-01',cap_type:budget.cap_type||'REP'}));
          return 'Monthly budget saved';
        })}/>
      </>}
      {feedback}
    </Section>}
    {!today?.budget_approver && feedback}
  </>;
}

function Brochures() {
  const {busy,run,feedback}=useAction();
  const [files,setFiles]=useState<Asset[]>([]);
  const [title,setTitle]=useState('');
  const [file,setFile]=useState<Picked|null>(null);
  const load=()=>run(async()=>{setFiles(await territoryApi.assets());});
  useEffect(()=>{void load();},[]);
  return <Section title="SchoolIMS sales collateral" tone="lavender">
    <Input label="Brochure title" value={title} onChangeText={setTitle}/>
    <View style={territoryStyles.row}>
      <Button title={file?.name||'Choose PNG, JPEG or PDF'} variant="outline" disabled={busy} onPress={()=>run(async()=>setFile(await pickFile(['application/pdf','image/png','image/jpeg'])))}/>
      <Button title="Upload brochure draft" loading={busy} disabled={!file||!title.trim()} onPress={()=>run(async()=>{
        if(!file)return;
        await territoryApi.upload(file,title,'BROCHURE');setFile(null);setTitle('');setFiles(await territoryApi.assets());
        return 'Brochure draft uploaded';
      })}/>
    </View>
    {files.map((asset)=><View key={asset.id} style={territoryStyles.row}>
      <View style={territoryStyles.field}><Copy tone="strong">{asset.title} · {asset.published?'Published':'Draft'}</Copy></View>
      <Button title={asset.published?'Unpublish brochure':'Publish public brochure link'} disabled={busy} variant="outline" onPress={()=>run(async()=>{
        await territoryApi.publish(asset.id,!asset.published);setFiles(await territoryApi.assets());
      })}/>
    </View>)}
    {feedback}
  </Section>;
}

function Research() {
  const {busy,run,feedback}=useAction();
  const [kind,setKind]=useState<'reference'|'coverage'>('reference');
  const [district,setDistrict]=useState('');
  const [rows,setRows]=useState<ResearchRow[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const load=(after?:string)=>run(async()=>{
    const result=await territoryApi.research({kind,district,after});
    setRows(after?[...rows,...result.rows]:result.rows);setNext(result.next);
  });
  return <Section title="Coverage and reference records" tone="blue">
    <Choice items={[[ 'reference','Government and aided'],['coverage','Geographic coverage']]} value={kind}
      onChange={(nextKind)=>{setKind(nextKind);setRows([]);setNext(null);}}/>
    <Input label="District filter" value={district} onChangeText={(value)=>{setDistrict(value);setRows([]);setNext(null);}}/>
    <Button title="Search research records" loading={busy} onPress={()=>load()}/>
    {rows.map((row)=><View key={row.id}>
      <Copy tone="strong">{row.school_name||row.settlement||row.mandal}</Copy>
      <Copy>{[row.district,row.mandal,row.locality,row.level,row.data['Research status']||row.data.Management].filter(Boolean).join(' · ')}</Copy>
    </View>)}
    {next&&<Button title="Load more research" variant="outline" disabled={busy} onPress={()=>load(next)}/>}
    {feedback}
  </Section>;
}
