import React, { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, ClipboardList, Clock3, FileText, School } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { theme, borderRadius } from '../../constants/theme';
import { DealContent } from '../sales/DealScreen';
import { crmService } from '../../services/crmService';
import { salesFilledProps, SalesBadge, SalesEmpty, SalesHero, SalesIcon, SalesPanel, salesStyles, useSalesLayout } from '../sales/salesUi';
import { Busy, Copy, formatTime } from '../territory/territoryUi';

const FALLBACK_STAGES = ['NEW', 'CONTACTED', 'QUALIFIED', 'DEMO', 'PROPOSAL', 'NEGOTIATION', 'PILOT'];

function failureMessage(err: any) {
  if (!err?.response && /network|offline/i.test(String(err?.message || ''))) {
    return 'You appear to be offline. Nothing was saved.';
  }
  return err?.response?.data?.error || 'The server did not confirm this change.';
}

export default function LeadDeskScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const leadId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { palette, wide } = useSalesLayout();
  const [bundle, setBundle] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [panel, setPanel] = useState<string | null>(null);
  const [note, setNote] = useState('Qualification call');
  const [due, setDue] = useState('');
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('BUDGET');
  const [demoDate, setDemoDate] = useState('');
  const [demoTime, setDemoTime] = useState('10:00');
  const [demoLocation, setDemoLocation] = useState('');
  const [stages, setStages] = useState<string[]>(FALLBACK_STAGES);
  const [pilotWrite, setPilotWrite] = useState(false);
  const [canWrite, setCanWrite] = useState(true);

  const load = useCallback(async (options?: { keepError?: boolean }) => {
    if (!leadId) return;
    if (!options?.keepError) setError(null);
    try {
      const nextBundle = await crmService.getLead(leadId);
      setBundle(nextBundle);
      setCanWrite(nextBundle?.permissions?.write_sales !== false);
    } catch (err) {
      setError(failureMessage(err));
    } finally {
      setLoading(false);
    }
  }, [leadId]);

  React.useEffect(() => { load(); }, [load]);
  React.useEffect(() => {
    crmService.catalog().then((catalog: { stages?: Array<{ code: string; archived_at?: string | null }>; sales_command?: { pilot_write_enabled?: boolean } }) => {
      const codes = (catalog.stages || []).filter((stage) => !stage.archived_at).map((stage) => stage.code);
      if (codes.length) setStages(codes);
      setPilotWrite(Boolean(catalog.sales_command?.pilot_write_enabled));
    }).catch(() => undefined);
  }, []);

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await work();
      setNotice(done);
      setPanel(null);
      await load();
    } catch (err) {
      setError(failureMessage(err));
      await load({ keepError: true });
    } finally {
      setBusy(false);
    }
  };

  const lead = bundle?.lead;
  const version = lead?.row_version;
  const next = lead?.next_action_task_id;
  const handoff = bundle?.onboarding?.[0];

  const canHandoff = lead?.outcome === 'WON' && lead?.product_vertical !== 'MEDICAL';
  const openHandoff = () => router.push({ pathname: '/(app)/schools/add', params: {
    enquiryId: lead.id, accountId: lead.account_id || '', name: lead.organization || lead.name || '',
  } } as never);
  const togglePanel = (key: string) => { setError(null); setPanel((current) => current === key ? null : key); };
  if (bundle?.school_sales && process.env.EXPO_PUBLIC_SALES_WORKSPACE !== 'false') return (
    <ScrollView style={{backgroundColor:palette.canvas}} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Button title="Back to sales" variant="ghost" onPress={()=>router.canGoBack()?router.back():router.replace('/(app)/sales/pipeline' as never)}/>
      <DealContent key={leadId} id={leadId} onSaved={()=>void load()}/>
      <View style={styles.actions}>
        {lead.account_id && <Button title="Open school prospect" variant="outline" onPress={()=>router.push(`/(app)/console/school-prospects/${lead.account_id}` as never)}/>}
        <Button title="Capture feedback" variant="outline" onPress={()=>router.push(`/(app)/console/field-feedback?capture=1&source_type=enquiry&source_id=${lead.id}&account_id=${lead.account_id||''}&customer_label=${encodeURIComponent(lead.organization||lead.name||'')}&context_kind=customer_interaction` as never)}/>
        {lead.account_id && handoff?.status==='SUCCEEDED' && <Button title="Sync activation" variant="outline" disabled={busy}
          onPress={()=>run(()=>crmService.syncActivation(lead.account_id,{}),'Activation checked against live readiness.')}/>}
        {!bundle.has_review && canHandoff && handoff?.status!=='SUCCEEDED' && <Button title="Continue school handoff" variant="outline" onPress={openHandoff}/>}
      </View>
      {!!notice&&<Copy tone="success">{notice}</Copy>}
      {!!error&&<Copy tone="error">{error}</Copy>}
    </ScrollView>
  );
  return <ScrollView style={{ backgroundColor: palette.canvas }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Button title="Back to sales" variant="ghost" size="sm" style={styles.start}
      leftIcon={<ArrowLeft size={17} color={palette.action} />}
      onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)/console/sales-command')} />
    <SalesHero title={lead?.name || 'Lead desk'} context={lead?.organization || undefined} icon={School}>
      {lead && <View style={styles.actions}>
        {lead.pipeline_stage_code && <SalesBadge label={lead.pipeline_stage_code} tone="blue" />}
        {lead.outcome && <SalesBadge label={lead.outcome} tone={lead.outcome === 'WON' ? 'mint' : lead.outcome === 'LOST' ? 'rose' : 'lavender'} />}
      </View>}
    </SalesHero>
    {loading && <Busy />}
    {error && !panel && <SalesPanel title="Lead update" tone="rose">
      <Copy tone="error">{error}</Copy><Button title="Retry" variant="outline" onPress={() => load()} />
    </SalesPanel>}
    {notice && <View accessibilityLiveRegion="polite"><Copy tone="success">{notice}</Copy></View>}
    {!loading && !lead && !error && <SalesEmpty icon={School} title="Lead unavailable" description="Open another lead from Sales Command." />}
    {lead && <>
      <View style={[styles.split, wide && styles.splitWide]}>
        <SalesPanel title="Next action" tone={next ? 'honey' : 'lavender'} style={wide ? styles.flex : undefined}>
          <View style={styles.recordLine}>
            <SalesIcon icon={Clock3} tone={next ? 'honey' : 'lavender'} />
            <View style={styles.flex}>
              <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{lead.next_action_title || 'No next action scheduled'}</Text>
              <Copy>{[lead.next_action_due_at && formatTime(lead.next_action_due_at), lead.next_action_assignee_name].filter(Boolean).join(' · ')}</Copy>
            </View>
          </View>
          {canWrite && <Button {...salesFilledProps} title={next ? 'Complete action' : 'Log call'} style={salesStyles.heroButton} disabled={busy}
            onPress={() => togglePanel(next ? 'complete' : 'activity')} />}
        </SalesPanel>
        <SalesPanel title="Lead details" tone="blue" style={wide ? styles.flex : undefined}>
          <Copy>{[lead.owner_name || 'Unassigned', lead.territory_name || lead.territory_code || 'No territory', lead.channel_label || lead.website_source || 'No source'].join(' · ')}</Copy>
          <Copy>{lead.currency || 'INR'} {lead.value_amount ?? lead.deal_value ?? '—'} · version {lead.row_version}</Copy>
          {lead.account_id ? <Button title="Open school prospect" variant="outline" size="sm"
            onPress={() => router.push(`/(app)/console/school-prospects/${lead.account_id}` as never)} /> : <Copy>No school prospect linked yet.</Copy>}
        </SalesPanel>
      </View>

      <SalesPanel title="Lead actions" tone="lavender">
        <View style={styles.actions}>
          {canWrite && <>
            {next && <Button title="Log call" variant="outline" onPress={() => togglePanel('activity')} disabled={busy} />}
            <Button title="Demo" variant="outline" onPress={() => togglePanel('demo')} disabled={busy} />
            <Button title="Proposal" variant="outline" onPress={() => togglePanel('proposal')} disabled={busy} />
            <Button title="Close lead" variant="outline" onPress={() => togglePanel('close')} disabled={busy} />
            <Button title="Reopen lead" variant="ghost" onPress={() => togglePanel('reopen')} disabled={busy} />
            {pilotWrite && <Button title="Pilot" variant="outline" onPress={() => togglePanel('pilot')} disabled={busy} />}
          </>}
          <Button title="Capture feedback" variant="outline" onPress={() => router.push(`/(app)/console/field-feedback?capture=1&source_type=enquiry&source_id=${lead.id}&account_id=${lead.account_id || ''}&customer_label=${encodeURIComponent(lead.organization || lead.name || '')}&context_kind=customer_interaction` as never)} />
        </View>
        {error && panel && <Copy tone="error">{error}</Copy>}
            {panel === 'activity' ? (
              <SalesPanel title="Log a call">
                <Input label="Call summary" value={note} onChangeText={setNote} accessibilityLabel="Call summary" />
                <Input label="Follow-up due (ISO time)" value={due} onChangeText={setDue} placeholder="2026-09-26T10:00:00.000Z" accessibilityLabel="Follow-up due time" />
                <Button title={busy ? 'Saving…' : 'Save call'} disabled={busy} onPress={() => run(() => crmService.logActivity(lead.id, {
                  expected_version: version,
                  activity_type: 'CALL',
                  contact_outcome: 'CONNECTED',
                  direction: 'OUTBOUND',
                  summary: note,
                  occurred_at: new Date().toISOString(),
                  follow_up: due ? { title: 'Follow up', due_at: due, task_type: 'FOLLOW_UP', assignee_founder_id: lead.assigned_to } : undefined,
                }), 'Call saved.')} />
              </SalesPanel>
            ) : null}
            {panel === 'complete' && next ? (
              <SalesPanel title="Complete the next action">
                <Input label="Replacement due (ISO time)" value={due} onChangeText={setDue} accessibilityLabel="Replacement due time" />
                <Button title={busy ? 'Saving…' : 'Complete and replace'} disabled={busy} onPress={() => run(() => crmService.completeTask(lead.id, next, {
                  expected_version: version,
                  replacement: due ? { title: 'Next follow-up', due_at: due, task_type: 'FOLLOW_UP', assignee_founder_id: lead.assigned_to } : undefined,
                }), 'Next action updated.')} />
              </SalesPanel>
            ) : null}
            {panel === 'demo' ? (
              <SalesPanel title="Schedule and review demos">
                <Input label="Demo date (YYYY-MM-DD)" value={demoDate} onChangeText={setDemoDate} accessibilityLabel="Demo date" />
                <Input label="Start time (HH:mm, Asia/Kolkata)" value={demoTime} onChangeText={setDemoTime} accessibilityLabel="Demo time" />
                <Input label="Location" value={demoLocation} onChangeText={setDemoLocation} accessibilityLabel="Demo location" />
                <Button title={busy ? 'Saving…' : 'Schedule demo'} disabled={busy} onPress={() => {
                  const start = new Date(`${demoDate}T${demoTime}:00+05:30`);
                  const end = new Date(start.getTime() + 45 * 60 * 1000);
                  if (Number.isNaN(start.getTime())) {
                    setError('Enter a demo date as YYYY-MM-DD and a time as HH:mm.');
                    return;
                  }
                  return run(() => crmService.scheduleDemo(lead.id, {
                    expected_version: version,
                    starts_at: start.toISOString(),
                    ends_at: end.toISOString(),
                    timezone: 'Asia/Kolkata',
                    location: demoLocation || null,
                  }), 'Demo scheduled.');
                }} />
                {(bundle.demos || []).filter((demo: any) => demo.status === 'SCHEDULED').slice(0, 3).map((demo: any) => (
                  <Button key={demo.id} title="Mark completed" variant="secondary" disabled={busy} onPress={() => run(() => crmService.finishDemo(demo.id, { expected_version: version, status: 'COMPLETED', result: 'Completed', occurred_at: new Date().toISOString() }), 'Demo completed.')} />
                ))}
              </SalesPanel>
            ) : null}
            {panel === 'proposal' ? (
              <SalesPanel title="Record a commercial proposal">
                <Input label="Amount" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" accessibilityLabel="Proposal amount" />
                <Button title={busy ? 'Saving…' : 'Save draft'} disabled={busy} onPress={() => run(() =>
                  crmService.createProposal(lead.id,{expected_version:version,amount,currency:'INR',notes:'Commercial proposal'}),'Proposal draft saved.')} />
              </SalesPanel>
            ) : null}
            {panel === 'close' ? (
              <SalesPanel title="Close this lead">
                <Input label="Reason code" value={reason} onChangeText={setReason} accessibilityLabel="Close reason" />
                <Input label="Confirmed value" value={amount} onChangeText={setAmount} accessibilityLabel="Confirmed value" />
                <Button title="Won" disabled={busy} onPress={() => run(() => crmService.closeLead(lead.id, { expected_version: version, outcome: 'WON', value_amount: amount || lead.value_amount, currency: lead.currency || 'INR' }), 'Closed won.')} />
                <Button title="Lost" variant="secondary" disabled={busy} onPress={() => run(() => crmService.closeLead(lead.id, { expected_version: version, outcome: 'LOST', reason_code: reason }), 'Closed lost.')} />
              </SalesPanel>
            ) : null}
            {panel === 'reopen' ? (
              <SalesPanel title="Reopen this lead">
                <Input label="Reopen reason" value={note} onChangeText={setNote} accessibilityLabel="Reopen reason" />
                <Input label="Next action due" value={due} onChangeText={setDue} accessibilityLabel="Reopen next action due" />
                <Button title={busy ? 'Saving…' : 'Reopen'} disabled={busy} onPress={() => run(() => crmService.reopenLead(lead.id, {
                  expected_version: version,
                  reason: note,
                  next_action: { title: 'Reopened follow-up', due_at: due, assignee_founder_id: lead.assigned_to },
                }), 'Lead reopened.')} />
              </SalesPanel>
            ) : null}
            {panel === 'pilot' && canWrite ? (
              <SalesPanel title="Start a pilot">
                <Input label="Pilot objective" value={note} onChangeText={setNote} accessibilityLabel="Pilot objective" />
                <Button title={busy ? 'Saving…' : 'Start pilot'} disabled={busy} onPress={() => run(async () => {
                  const created = await crmService.createPilot(lead.id, {
                    expected_version: version,
                    idempotency_key: `pilot-${lead.id}-${version}`,
                    objective: note,
                    planned_start_at: new Date().toISOString(),
                    planned_end_at: new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
                  });
                  await crmService.transitionPilot(created.pilot.id, {
                    action: 'START',
                    expected_version: created.lead_version || version,
                    pilot_expected_version: created.pilot.row_version,
                    idempotency_key: `pilot-start-${created.pilot.id}`,
                    occurred_at: new Date().toISOString(),
                  });
                }, 'Pilot started and the stage moved to PILOT.')} />
              </SalesPanel>
            ) : null}

      </SalesPanel>

      {canWrite && <SalesPanel title="Pipeline stage" description="Choose a stage to move this lead.">
        <View style={styles.actions}>
          {stages.map((stage) => <Button key={stage} title={stage} size="sm" variant="outline"
            accessibilityLabel={`Move stage to ${stage}`} accessibilityState={{ selected: stage === lead.pipeline_stage_code }}
            style={stage === lead.pipeline_stage_code ? { backgroundColor: palette.inset, borderColor: palette.action } : undefined}
            disabled={busy || stage === lead.pipeline_stage_code}
            onPress={() => run(() => crmService.moveStage(lead.id, version, stage), `Stage is ${stage}.`)} />)}
        </View>
      </SalesPanel>}

      <SalesPanel title="School onboarding" tone={handoff?.status === 'FAILED' ? 'rose' : 'mint'}>
        {handoff ? <>
          <SalesBadge label={handoff.status} tone={handoff.status === 'SUCCEEDED' ? 'mint' : handoff.status === 'FAILED' ? 'rose' : 'honey'} />
          <Copy>{handoff.cluster_id ? `Cluster ${handoff.cluster_id}` : 'Cluster pending'} · {handoff.target_school_id ? `School ${handoff.target_school_id}` : 'School creation pending'}</Copy>
        </> : <Copy>School activation follows handoff, setup, and admin creation.</Copy>}
        {handoff?.failure_reason && <Copy tone="error">{handoff.failure_reason}</Copy>}
        {handoff?.status === 'FAILED' ? <Button title="Resume handoff" variant="outline" disabled={busy} onPress={openHandoff} /> :
          canHandoff ? <Button {...salesFilledProps} title="Start school handoff" style={salesStyles.heroButton} onPress={openHandoff} /> : null}
        {lead.account_id && handoff?.status === 'SUCCEEDED' && <Button title="Sync activation" variant="outline" disabled={busy}
          onPress={() => run(() => crmService.syncActivation(lead.account_id, {}), 'Activation checked against live readiness.')} />}
      </SalesPanel>

      <View style={[styles.split, wide && styles.splitWide]}>
        <SalesPanel title="Timeline" style={wide ? styles.flex : undefined}>
            {(bundle.activities || []).map((item: any) => (
              <View key={item.id} style={[styles.row, { borderColor: palette.line, backgroundColor: palette.surface }]}>
                <Text style={{ color: palette.ink, fontWeight: '700' }}>{item.activity_type}</Text>
                <Text style={{ color: palette.muted }}>{item.summary}</Text>
                <Text style={{ color: palette.muted }}>{[item.visibility, formatTime(item.occurred_at)].filter(Boolean).join(' · ')}</Text>
              </View>
            ))}
            {!bundle.activities?.length && <SalesEmpty icon={ClipboardList} title="No activities yet" />}
        </SalesPanel>
        <SalesPanel title="Proposals" style={wide ? styles.flex : undefined}>
            {!bundle.proposals?.length && <SalesEmpty icon={FileText} title="No proposals yet" />}
            {(bundle.proposals || []).map((item: any) => (
              <View key={item.version_id} style={[styles.row, { borderColor: palette.line, backgroundColor: palette.surface }]}>
                <Text style={{ color: palette.ink }}>{item.proposal_number} v{item.version_no} · {item.status}</Text>
                <Text style={{ color: palette.muted }}>{item.currency} {item.amount} · {item.delivery_state || 'not sent'}</Text>
                {canWrite && (item.status === 'DRAFT' || item.status === 'SENT') ? (
                  <Button title={item.status === 'DRAFT' ? 'Record as sent' : 'Accept'} variant="ghost" disabled={busy} onPress={() => run(() => crmService.transitionProposal(item.version_id, { expected_version:version, status: item.status === 'DRAFT' ? 'SENT' : 'ACCEPTED', delivery_state: item.status === 'DRAFT' ? 'RECORDED_SENT' : undefined }), 'Proposal updated.')} />
                ) : null}
                {canWrite && item.status !== 'DRAFT' ? (
                  <Button title="Revise" variant="ghost" disabled={busy} onPress={() => run(() => crmService.reviseProposal(item.id, { expected_version: version, amount: item.amount, currency: item.currency, notes: 'Revised' }), 'New proposal version created.')} />
                ) : null}
              </View>
            ))}
        </SalesPanel>
      </View>
    </>}
  </ScrollView>;
}

const styles = StyleSheet.create({
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing['4xl'], gap: theme.spacing.md },
  start: { alignSelf: 'flex-start' },
  split: { gap: theme.spacing.md },
  splitWide: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  recordLine: { flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm },
  row: { borderWidth: 1, borderRadius: borderRadius.md, padding: theme.spacing.sm, gap: theme.spacing.xs },
});
