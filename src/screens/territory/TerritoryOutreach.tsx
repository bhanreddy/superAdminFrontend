import React, { useEffect, useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Asset, School, errorText, newTerritoryKey, publicBrochureUrl, shareBrochure, territoryApi, whatsappLink, whatsappNumber } from '../../services/territoryService';
import { Choice, Copy, Section, territoryStyles } from './territoryUi';

import { NextStepFields, resolveStep, type StepInput } from '../sales/NextStep';

export function outreachTemplate(kind: 'intro'|'followup', school: string, sender: string, contact?: string) {
  const greeting = contact ? `Hello ${contact},` : `Hello ${school} team,`;
  const signoff = `\n\n${sender} · NexSyrus SchoolIMS`;
  return greeting + (kind === 'intro'
    ? '\nI’m reaching out from NexSyrus about SchoolIMS. We can show your team how to manage attendance, fee follow-ups and parent communication in one place. Would a 15-minute demo this week be useful?'
    : '\nThank you for taking the time to speak with me. We can tailor the SchoolIMS demo to your school’s priorities. What time works for you to review the next steps?') + signoff;
}

export function TerritoryOutreach({school,sender,onSaved,onOverview}: {onOverview:()=>void;school:School;sender:string;onSaved:()=>void}) {
  const contacts = useMemo(() => {
    const byNumber = new Map<string,string>();
    if (school.mobile) byNumber.set(school.mobile,'Published school mobile');
    school.contacts.forEach((contact)=>{
      if (!contact.do_not_contact && contact.phone) {
        const number=whatsappNumber(contact.phone);
        if (number) byNumber.set(`+${number}`,contact.full_name||'Decision-maker');
      }
    });
    return [...byNumber.entries()];
  },[school.mobile,school.contacts]);
  const [phone,setPhone] = useState(contacts[0]?.[0] || '');
  const [kind,setKind] = useState<'intro'|'followup'>('intro');
  const [message,setMessage] = useState(()=>outreachTemplate('intro',school.school_name,sender,school.principal));
  const [assets,setAssets] = useState<Asset[]>([]);
  const [assetId,setAssetId] = useState('');
  const [busy,setBusy] = useState(false);
  const [opened,setOpened] = useState('');
  const [saved,setSaved] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{
    let active=true;
    territoryApi.assets().then((files)=>{
      if (!active) return;
      const choices=files.filter((file)=>file.published);
      setAssets(choices);
      setAssetId(choices[0]?.id||'');
    }).catch((cause)=>{if(active)setError(errorText(cause));});
    return ()=>{active=false;};
  },[]);
  useEffect(()=>{
    if (!contacts.some(([number])=>number===phone)) setPhone(contacts[0]?.[0]||'');
  },[contacts,phone]);
  const brochure=assets.find((asset)=>asset.id===assetId);
  const open = async () => {
    setBusy(true);
    setSaved(false);
    setError('');
    try {
      const text = brochure ? `${message.trim()}\n\nSchoolIMS brochure\n${publicBrochureUrl(brochure.id)}` : message.trim();
      await territoryApi.schoolEvent(school.account_id,{kind:'WHATSAPP_PREFLIGHT',phone,client_key:newTerritoryKey()});
      await Linking.openURL(whatsappLink(phone,text));
      setOpened(phone);
      await territoryApi.schoolEvent(school.account_id,{kind:'WHATSAPP_OPENED',phone,client_key:newTerritoryKey()});
    } catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  };
  const [step,setStep] = useState<StepInput>();
  const nextStep = resolveStep(step,school.opportunity);
  const confirm = process.env.EXPO_PUBLIC_SALES_WORKSPACE!=='false' && !!school.opportunity;
  const recordInteraction = (result:string) => !['WRONG_NUMBER','OPTED_OUT'].includes(result);
  const save = async (result:string) => {
    setBusy(true);
    setSaved(false);
    try {
      await territoryApi.schoolEvent(school.account_id,{kind:'OUTREACH_RESULT',phone,result,next_step:recordInteraction(result)?nextStep:undefined,client_key:newTerritoryKey()});
      setStep(undefined);
      setOpened('');
      setSaved(true);
      setError('');
      onSaved();
    } catch (cause) { setError(errorText(cause)); }
    finally { setBusy(false); }
  };
  if (!contacts.length) return <Section title="WhatsApp outreach">
    <Copy>Add a valid school or decision-maker mobile to start WhatsApp outreach.</Copy>
    <Button title="View school contacts" variant="outline" onPress={onOverview}/>
  </Section>;
  return <>
    <Section title="Prepare a message" description="Choose a recipient and edit the message before opening WhatsApp.">
      <Copy tone="strong">Recipient</Copy>
      <Choice items={contacts.map(([number,label])=>[number,`${label} · ${number}`] as const)} value={phone} onChange={number=>{if(!busy){setPhone(number);setSaved(false);setStep(undefined);}}} />
      <Copy tone="strong">Template</Copy>
      <Choice items={[[ 'intro','Intro and demo invitation'],['followup','Post-visit follow-up']]} value={kind}
        onChange={(next)=>{setKind(next);setMessage(outreachTemplate(next,school.school_name,sender,school.principal));}} />
      <Input label="Message to the school" multiline value={message} onChangeText={setMessage} maxLength={1400} />
      <Copy tone="strong">Brochure link</Copy>
      {assets.length ? <Choice items={[[ '', 'No brochure'], ...assets.map((asset)=>[asset.id,asset.title] as const)]} value={assetId} onChange={setAssetId} /> :
        <Copy>No published brochure is available yet.</Copy>}
      <View style={territoryStyles.row}>
        <Button title="Open in WhatsApp" loading={busy} disabled={!phone || !message.trim()} onPress={open} />
        {brochure && <Button title="Share or download brochure" variant="outline"
          onPress={()=>shareBrochure(brochure).catch((cause)=>setError(errorText(cause)))} />}
      </View>
    </Section>
    <Section title="Record the outcome" description={opened === phone ? 'WhatsApp opened. Confirm what happened after checking the conversation.' : 'Opening WhatsApp does not mark a message as sent.'}>
      {confirm && <NextStepFields current={school.opportunity} value={step} onChange={setStep}/>}
      {saved && <Copy tone="success">Outreach result saved.</Copy>}
      <View style={territoryStyles.row}>
        {([['SENT_MANUALLY','Mark sent'],['REPLIED','Replied'],['NO_REPLY','No reply'],['WRONG_NUMBER','Wrong number'],['OPTED_OUT','Opted out']] as const)
          .map(([result,label])=><Button key={result} title={label} variant="outline" disabled={busy || !phone || (confirm && recordInteraction(result) && !nextStep)} onPress={()=>save(result)} />)}
      </View>
      {error && <Copy tone="error">{error}</Copy>}
      {saved && <Button title="Review school activity" variant="ghost" onPress={onOverview}/>}
    </Section>
  </>;
}
