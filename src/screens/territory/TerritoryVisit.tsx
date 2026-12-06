import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { LocationFix, VisitPayload, errorText, newTerritoryKey, restoreVisit, storeVisit, submitVisit } from '../../services/territoryService';
import { captureTerritoryLocation } from '../../services/territoryLocation';
import { Choice, Copy, Section, indiaDate, indiaTime, territoryStyles } from './territoryUi';

const outcomes = [
  ['VISITED','Visited'],['INTERESTED','Interested'],['NOT_INTERESTED','Not interested'],
  ['DM_UNAVAILABLE','Not available'],['FOLLOW_UP_REQUIRED','Follow-up required'],['DEMO_COMPLETED','Demo completed'],
] as const;

function blankVisit(): VisitPayload {
  return {outcome:'VISITED',contact_name:'',notes:'',next_action:'',qualification:{},
    location_note:'',gps:null,client_key:newTerritoryKey(),event_time:''};
}

export function TerritoryVisit({user,school,principal,onSaved}: {
  user:string;school:string;principal?:string;onSaved:()=>void;
}) {
  const [draft,setDraft] = useState(blankVisit);
  const [followDate,setFollowDate] = useState(indiaDate);
  const [followTime,setFollowTime] = useState('10:00');
  const [ready,setReady] = useState(false);
  const [queued,setQueued] = useState(false);
  const [busy,setBusy] = useState(false);
  const [locating,setLocating] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const needsFollow = ['INTERESTED','DM_UNAVAILABLE','FOLLOW_UP_REQUIRED','DEMO_COMPLETED'].includes(draft.outcome);
  useEffect(() => {
    let active = true;
    restoreVisit(user,school).then((saved) => {
      if (!active) return;
      if (saved) {
        setDraft(saved.payload);
        setQueued(saved.queued);
        if (saved.payload.follow_at) {
          const india = new Date(Date.parse(saved.payload.follow_at) + 330*60000).toISOString();
          setFollowDate(india.slice(0,10));
          setFollowTime(india.slice(11,16));
        }
      } else if (principal) {
        setDraft((current)=>({...current,contact_name:principal}));
      }
      setReady(true);
    }).catch((cause) => { if (active) { setError(errorText(cause)); setReady(true); } });
    return () => { active=false; };
  },[user,school,principal]);

  useEffect(() => {
    if (!ready || queued || busy) return;
    const timer = setTimeout(() => {
      let follow_at = draft.follow_at;
      if (needsFollow) {
        try { follow_at=indiaTime(followDate,followTime); } catch { /* Save the rest of a partially typed draft. */ }
      }
      void storeVisit(user,school,{...draft,follow_at}).catch(()=>{});
    },400);
    return () => clearTimeout(timer);
  },[draft,followDate,followTime,ready,queued,busy,user,school,needsFollow]);

  const patch = (update:Partial<VisitPayload>) => setDraft((state)=>({...state,...update}));
  const locate = async () => {
    setLocating(true);
    try { patch({gps:await captureTerritoryLocation(),event_time:''}); setError(''); }
    catch (cause) { setError(errorText(cause)); }
    finally { setLocating(false); }
  };
  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const payload = queued ? draft : {...draft,
        event_time: draft.event_time || new Date().toISOString(),
        follow_at: needsFollow ? indiaTime(followDate,followTime) : undefined,
      };
      setDraft(payload);
      const state = await submitVisit(user,school,payload);
      setQueued(state === 'queued');
      if (state === 'saved') {
        setDraft(blankVisit());
        setMessage('Visit recorded');
        onSaved();
      } else {
        setMessage('Saved to this account on this device. Retry when connected.');
      }
    } catch (cause) { setQueued(false); setError(errorText(cause)); }
    finally { setBusy(false); }
  };
  const fixLabel = (point:LocationFix) => point.accuracy == null ? 'Accuracy unavailable' : `GPS accuracy ±${Math.round(point.accuracy)} m`;
  return <Section title="Record a school visit">
    {queued ? <Copy tone="warning">Visit pending sync. The original time, location and outcome will be reused.</Copy> :
      <>
        <Choice items={outcomes} value={draft.outcome}
          onChange={(outcome) => patch({outcome,next_action:outcome==='INTERESTED'?'Schedule a demo':outcome==='DM_UNAVAILABLE'?'Call the decision-maker':draft.next_action})} />
        <Input label="Decision-maker or contact met" value={draft.contact_name} onChangeText={(contact_name)=>patch({contact_name})} />
        <Input label="Visit notes" value={draft.notes} onChangeText={(notes)=>patch({notes})} multiline />
        <Copy>School’s stated need</Copy>
        <Choice items={[[ '', 'Unconfirmed'],['LOW','Low'],['MEDIUM','Medium'],['HIGH','High']]}
          value={draft.qualification.need || ''} onChange={(need)=>patch({qualification:{...draft.qualification,need}})} />
        <Copy>Who was involved</Copy>
        <Choice items={[[ '', 'Unconfirmed'],['DECISION_MAKER','Decision-maker'],['INFLUENCER','Influencer']]}
          value={draft.qualification.authority || ''} onChange={(authority)=>patch({qualification:{...draft.qualification,authority}})} />
        {needsFollow && <>
          <Input label="Next action" required value={draft.next_action} onChangeText={(next_action)=>patch({next_action})} />
          <View style={territoryStyles.row}>
            <View style={territoryStyles.field}><Input label="Follow-up date (YYYY-MM-DD)" required value={followDate} onChangeText={setFollowDate} /></View>
            <View style={territoryStyles.field}><Input label="Time in India (HH:MM)" required value={followTime} onChangeText={setFollowTime} /></View>
          </View>
        </>}
        <View style={territoryStyles.row}>
          <Button title="Capture visit GPS" variant="outline" loading={locating} onPress={locate} />
          {draft.gps && <Copy tone={draft.gps.accuracy != null && draft.gps.accuracy <=50 ? 'success':'warning'}>{fixLabel(draft.gps)}</Copy>}
        </View>
        <Input label="Location exception reason" placeholder="For example, GPS accuracy was too low" value={draft.location_note}
          onChangeText={(location_note)=>patch({location_note})} />
      </>}
    {error && <Copy tone="error">{error}</Copy>}
    {message && <Copy tone={queued?'warning':'success'}>{message}</Copy>}
    <Button title={queued?'Retry visit sync':'Save visit'} loading={busy} disabled={!ready} onPress={save} />
  </Section>;
}
