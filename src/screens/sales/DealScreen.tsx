import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '../../components/ui/Toast';
import { Modal, ScrollView, View, Text } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, School } from 'lucide-react-native';
import { RecordedChecklist } from '../visits/RecordedChecklist';
import { SkeletonCard } from '../../components/ui/Skeleton';
import { Choice, Copy, formatTime, indiaTime } from '../territory/territoryUi';
import { SalesButton as Button, Fact, Form, Day, When, Call, Line, ui } from './workspaceUi';
import { DealCommercials, type PanelProps } from './DealCommercials';
import { DealReview } from './DealReview';
import { SalesBadge, SalesPanel, SalesTabs, useSalesLayout, SalesHero } from './salesUi';
import { label, money, salesApi, salesError, type Deal, type Fields } from '../../services/salesWorkspace';

import { DealProgress, dealTabs as tabs, type DealTab as Tab } from './DealProgress';
import { NextStepFields, resolveStep, type StepInput } from './NextStep';

function needsStep(body: Record<string, unknown>) {
  return (
    (body.action === 'activity' && body.type !== 'NOTE') ||
    ['demo', 'reschedule_demo', 'finish_demo'].includes(String(body.action)) ||
    (body.action === 'quote_status' && body.status === 'SENT')
  );
}

export const timestamp = (fields: Fields) => {
  try {
    return indiaTime(fields.date, fields.time ?? '10:00');
  } catch {
    return '';
  }
};
function useForm(initial: Fields = {}) {
  const [fields, update] = useState<Fields>(initial);
  return { fields, set: (k: string, v: string) => update((old) => ({ ...old, [k]: v })) };
}
function Overview({ deal, run, busy, editable, intent, focusTask }: PanelProps) {
  const { lead, permissions } = deal;
  const form = useForm(),
    { fields, set } = form;
  const [taskId, pick] = useState('');
  const [action, choose] = useState('');
  const due = timestamp(fields);
  const openTasks = deal.tasks
    .filter((t) => ['OPEN', 'IN_PROGRESS'].includes(t.status))
    .sort((a, b) =>
      a.id === (focusTask || lead.next)
        ? -1
        : b.id === (focusTask || lead.next)
        ? 1
        : Date.parse(a.due_at) - Date.parse(b.due_at)
    );
  const task = openTasks.find((t) => t.id === taskId);
  const canWork = lead.outcome === 'OPEN' && permissions.write;
  const show = (name: string, id = '') => {
    if (id && id !== lead.next && (name === 'complete' || name === 'cancel')) {
      const secondary = openTasks.find((t) => t.id === id);
      if (secondary)
        run(
          { action: 'complete', task_id: id, task_version: secondary.row_version, cancel: name === 'cancel' },
          (name === 'cancel' ? 'Cancel' : 'Complete') +
            ' “' +
            secondary.title +
            '”? Your next action will stay the same.'
        );
      return;
    }
    choose(name);
    pick(id);
    set('date', '');
    set('title', name === 'reschedule_task' ? openTasks.find((t) => t.id === id)?.title || '' : '');
  };
  useEffect(() => {
    if (intent === 'Plan next action') choose('task');
  }, [intent]);
  const eligible = deal.stages.filter((s) => {
    const r = s.entry_requirements;
    return (
      !(lead.stage === 'NEW' && s.code === 'CONTACTED' && !deal.milestones?.contacted) &&
      !(lead.stage === 'DEMO' && s.code === 'PROPOSAL' && !deal.milestones?.sent) &&
      !r.requires_active_pilot &&
      (!r.demo_status_any || deal.demos.some((d) => r.demo_status_any?.includes(d.status))) &&
      (!r.proposal_status_any || deal.proposals.some((p) => r.proposal_status_any?.includes(p.status)))
    );
  });
  return (
    <View style={ui.group}>
      <SalesPanel
        title="Next actions"
        tone="lavender"
        action={
          canWork && lead.assigned_to ? (
            <Button variant="outline" title="Add action" onPress={() => show('task')} />
          ) : undefined
        }
      >
        {openTasks.map((t) => (
          <Line key={t.id}>
            <View style={ui.spread}>
              <Copy tone="strong">{t.title}</Copy>
              {lead.next === t.id && <SalesBadge label="Next" tone="lavender" />}
              <SalesBadge
                label={formatTime(t.due_at)}
                tone={Date.parse(t.due_at) < Date.now() ? 'rose' : 'blue'}
              />
            </View>
            {canWork && (
              <View style={ui.row}>
                <Button variant="outline" title="Complete" onPress={() => show('complete', t.id)} />
                <Button variant="ghost" title="Reschedule" onPress={() => show('reschedule_task', t.id)} />
                <Button variant="ghost" title="Cancel" onPress={() => show('cancel', t.id)} />
                {lead.next === t.id && (
                  <Button variant="ghost" title="Park" onPress={() => show('park', t.id)} />
                )}
              </View>
            )}
          </Line>
        ))}
        {!openTasks.length && (
          <Copy>
            {deal.park
              ? `Parked until ${formatTime(deal.park.expires_at)} · ${deal.park.reason}`
              : lead.outcome === 'OPEN'
              ? 'Set the next action and agree on a date.'
              : 'No outstanding actions.'}
          </Copy>
        )}
        {canWork && !!action && (
          <>
            <Copy tone="strong">
              {label(action)} {task ? '· ' + task.title : ''}
            </Copy>
            <Form
              {...form}
              items={
                action === 'park'
                  ? [['note', 'Reason to park']]
                  : [['title', action === 'reschedule_task' ? 'Task title' : 'Next action']]
              }
            />
            <When {...form} />
            <View style={ui.row}>
              <Button
                title={action === 'park' ? 'Set revival date' : 'Save action'}
                disabled={!due || busy || (action === 'park' ? !fields.note?.trim() : !fields.title?.trim())}
                onPress={() =>
                  run(
                    {
                      action: ['cancel', 'park'].includes(action) ? 'complete' : action,
                      task_id: task?.id,
                      task_version: task?.row_version,
                      title: fields.title,
                      due_at: due,
                      park: action === 'park',
                      cancel: action === 'cancel',
                      note: fields.note,
                    },
                    action === 'cancel' ? 'Cancel the task and schedule its replacement?' : undefined
                  )
                }
              />
              <Button title="Dismiss" variant="ghost" onPress={() => show('')} />
            </View>
          </>
        )}
      </SalesPanel>
      {editable && lead.assigned_to && (
        <SalesPanel
          title="Move deal"
          description="Available moves depend on recorded demos, quotations and pilots."
        >
          {eligible.some((s) => s.requires_reason) && (
            <Form {...form} items={[['reason', 'Reason for leaving pilot']]} />
          )}
          <View style={ui.row}>
            {eligible.map((s) => (
              <Button
                key={s.code}
                title={s.label}
                variant="outline"
                disabled={busy || !lead.next}
                onPress={() =>
                  run(
                    { action: 'stage', stage: s.code, note: fields.reason },
                    'Move this deal to ' + s.label + '?'
                  )
                }
              />
            ))}
          </View>
          {!lead.next && <Copy tone="warning">Schedule a next action first.</Copy>}
          {!eligible.length && <Copy>Record the required evidence before moving forward.</Copy>}
        </SalesPanel>
      )}
      <SalesPanel title="Deal details">
        <View style={ui.row}>
          <Fact name="Assigned to" value={lead.owner || 'Unassigned'} />
          <Fact name="Decision date" value={deal.profile?.decision} />
          <Fact name="Forecast" value={label(deal.profile?.confidence || 'PIPELINE')} />
          <Fact name="Renewal" value={deal.profile?.renewal} />
          <Fact name="Approver" value={deal.profile?.discovery.approver} />
          <Fact name="Priority" value={label(deal.profile?.priority || 'MEDIUM')} />
        </View>
        {permissions.assign && editable && (
          <>
            <Copy>Assign to a sales employee. Transfer territory schools in My Territory.</Copy>
            <Choice
              items={deal.team
                .filter((t) => t.role !== 'TERRITORY_SUPER_ADMIN')
                .map((t) => [t.owner_id, t.name] as const)}
              value={fields.owner_id || lead.assigned_to || ''}
              onChange={(v) => set('owner_id', v)}
            />
            {!lead.next && (
              <>
                <Form {...form} items={[['title', 'First action']]} />
                <When {...form} />
              </>
            )}
            <Button
              title="Assign owner"
              variant="outline"
              disabled={busy || !fields.owner_id || (!lead.next && !due)}
              onPress={() =>
                run(
                  { action: 'assign', owner_id: fields.owner_id, title: fields.title, due_at: due },
                  'Transfer this deal and its open work?'
                )
              }
            />
          </>
        )}
      </SalesPanel>
    </View>
  );
}

function Contacts({ deal, busy, editable, run }: PanelProps) {
  const form = useForm({ channel: 'PHONE', decision: 'no' }),
    { fields, set } = form;
  const [error, fail] = useState('');
  return (
    <View style={ui.group}>
      <SalesPanel title="School contacts">
        <Copy>
          {[deal.lead.phone, deal.lead.email].filter(Boolean).join(' · ') || 'No enquiry contact details'}
        </Copy>
        {deal.contacts.map((c) => (
          <Line key={c.id}>
            <View style={ui.spread}>
              <Fact name={c.role_title || 'School contact'} value={c.full_name} />
              {c.is_decision_maker && <SalesBadge label="Decision-maker" tone="mint" />}
              {c.do_not_contact ? (
                <SalesBadge label="Do not contact" tone="rose" />
              ) : (
                <Call phone={c.phone} onError={fail} />
              )}
            </View>
            <Copy>{[c.phone, c.email, c.preferred_channel].filter(Boolean).join(' · ')}</Copy>
          </Line>
        ))}
        {!!error && <Copy tone="error">{error}</Copy>}
      </SalesPanel>
      {editable && deal.account_visibility === 'full' ? (
        <SalesPanel title="Add a contact">
          <Form
            {...form}
            items={[
              ['name', 'Full name'],
              ['role', 'Role'],
              ['phone', 'Phone', 'tel'],
              ['email', 'Email', 'email'],
            ]}
          />
          <Choice
            items={[
              ['yes', 'Decision-maker'],
              ['no', 'Other contact'],
            ]}
            value={fields.decision}
            onChange={(v) => set('decision', v)}
          />
          <Copy>Preferred contact method</Copy>
          <Choice
            items={['PHONE', 'EMAIL', 'WHATSAPP'].map((k) => [k, label(k)] as const)}
            value={fields.channel}
            onChange={(v) => set('channel', v)}
          />
          <Button
            title="Save contact"
            disabled={busy || !fields.name}
            onPress={() => run({ ...fields, action: 'contact', decision_maker: fields.decision === 'yes' })}
          />
        </SalesPanel>
      ) : (
        !deal.lead.account_id && <Copy>Link a school prospect to manage additional contacts.</Copy>
      )}
    </View>
  );
}

function Discovery({ deal, run, busy, editable }: PanelProps) {
  const p = deal.profile,
    v = deal.visit?.visit_form;
  const form = useForm({
    erp: v?.vendor || '',
    needs: v?.needs?.join(', ') || '',
    ...p?.discovery,
    expected_close: p?.decision || '',
    renewal_date: p?.renewal || '',
    value: String(deal.lead.amount ?? ''),
    confidence: p?.confidence || 'PIPELINE',
    priority: p?.priority || 'MEDIUM',
  });
  const { fields, set } = form;
  return (
    <SalesPanel
      title="Discovery & forecast"
      description={v ? [v.approval, v.timing].filter(Boolean).map(label).join(' · ') : undefined}
    >
      {v?.checklist && <RecordedChecklist title="Latest visit checklist" record={v} />}
      <Form
        {...form}
        items={[
          ['segment', 'School segment'],
          ['approver', 'Purchase approver'],
          ['operator', 'Staff operator'],
          ['erp', 'Current ERP'],
          ['competitor', 'Competing vendor'],
          ['budget', 'Available budget'],
          ['needs', 'School needs and pain points', 'long'],
          ['migration', 'Export readiness'],
          ['training', 'Training contact and language'],
          ['blockers', 'Implementation blockers', 'long'],
          ['value', 'Deal value (' + (deal.lead.currency || 'INR') + ')', 'money'],
        ]}
      />
      <Copy>Priority</Copy>
      <Choice
        items={['LOW', 'MEDIUM', 'HIGH'].map((k) => [k, label(k)] as const)}
        value={fields.priority}
        onChange={(v) => set('priority', v)}
      />
      <Copy>Forecast confidence</Copy>
      <Choice
        items={['PIPELINE', 'BEST_CASE', 'COMMIT'].map((k) => [k, label(k)] as const)}
        value={fields.confidence}
        onChange={(v) => set('confidence', v)}
      />
      <Day {...form} name="expected_close" title="Expected decision" />
      <Day {...form} name="renewal_date" title="Contract renewal" />
      {(editable || (deal.lead.outcome === 'WON' && deal.permissions.write)) && (
        <Button
          title="Save discovery"
          disabled={busy}
          onPress={() => run({ ...fields, action: 'profile' })}
        />
      )}
    </SalesPanel>
  );
}

function Activity({ deal, run, busy, editable, intent }: PanelProps) {
  const form = useForm({ type: 'CALL', result: 'UNKNOWN' }),
    { fields, set } = form;
  const [mode, change] = useState('activity'),
    [demo, select] = useState('');
  const due = timestamp(fields);
  useEffect(() => {
    if (intent === 'Book demo') change('demo');
    if (intent === 'Update demo')
      select(
        deal.demos.find((d) => d.status === 'SCHEDULED' && Date.parse(d.starts_at) <= Date.now())?.id || ''
      );
  }, [intent, deal]);
  const canWork = deal.permissions.write && deal.lead.outcome === 'OPEN' && deal.lead.assigned_to;
  return (
    <View style={ui.group}>
      {canWork && (
        <SalesPanel title="Record activity">
          <Choice
            items={[
              ['activity', 'Interaction'],
              ...(editable ? [['demo', 'Book demo'] as const] : []),
              ...(deal.permissions.manage ? [['coach', 'Coaching'] as const] : []),
            ]}
            value={mode}
            onChange={(v) => {
              change(v);
              select('');
            }}
          />
          {mode === 'activity' && (
            <>
              <Choice
                items={[
                  ['CALL', 'Call'],
                  ['MEETING', 'Meeting'],
                  ['EMAIL', 'Email'],
                  ['CUSTOMER_MESSAGE', 'WhatsApp'],
                  ['NOTE', 'Note'],
                ]}
                value={fields.type}
                onChange={(v) => {
                  set('type', v);
                  set(
                    'result',
                    v === 'NOTE'
                      ? 'NOT_APPLICABLE'
                      : v === 'EMAIL' || v === 'CUSTOMER_MESSAGE'
                      ? 'SENT'
                      : 'UNKNOWN'
                  );
                }}
              />
              {fields.type !== 'NOTE' && (
                <Choice
                  items={['CONNECTED', 'NO_ANSWER', 'SENT', 'RECEIVED', 'UNKNOWN'].map(
                    (k) => [k, label(k)] as const
                  )}
                  value={fields.result}
                  onChange={(v) => set('result', v)}
                />
              )}
            </>
          )}
          <Form
            {...form}
            items={[['note', mode === 'demo' ? 'Demo agenda' : 'Summary, objections or next steps', 'long']]}
          />
          {mode === 'demo' && <Form {...form} items={[['location', 'Meeting place or link']]} />}
          {mode === 'demo' && (
            <>
              <Copy>45-minute demo</Copy>
              <When {...form} />
            </>
          )}
          <Button
            title={
              mode === 'demo' ? 'Schedule demo' : mode === 'coach' ? 'Save coaching note' : 'Log interaction'
            }
            disabled={busy || !fields.note || (mode === 'demo' && (!due || Date.parse(due) <= Date.now()))}
            onPress={() => run({ ...fields, action: mode, due_at: mode === 'demo' ? due : undefined })}
          />
        </SalesPanel>
      )}
      {!!deal.demos.length && (
        <SalesPanel title="Demonstrations">
          {deal.demos.map((d) => (
            <Line key={d.id}>
              <Copy tone="strong">
                {formatTime(d.starts_at)} · {label(d.status)}
              </Copy>
              <Copy>{d.result || d.agenda || d.location}</Copy>
              {editable && d.status === 'SCHEDULED' && (
                <Button
                  title="Update demo"
                  variant="outline"
                  onPress={() => select(demo === d.id ? '' : d.id)}
                />
              )}
              {editable && demo === d.id && (
                <>
                  <Form {...form} items={[['resultNote', 'Outcome, objections or reason', 'long']]} />
                  <View style={ui.row}>
                    {['COMPLETED', 'NO_SHOW', 'CANCELLED'].map((status) => (
                      <Button
                        key={status}
                        variant="outline"
                        title={label(status)}
                        disabled={busy || !fields.resultNote}
                        onPress={() =>
                          run(
                            { action: 'finish_demo', demo_id: demo, status, note: fields.resultNote },
                            'Mark this demo ' + label(status).toLowerCase() + '?'
                          )
                        }
                      />
                    ))}
                  </View>
                  <When {...form} />
                  <Button
                    title="Reschedule"
                    disabled={busy || !due}
                    onPress={() =>
                      run({ action: 'reschedule_demo', demo_id: demo, due_at: due, note: fields.resultNote })
                    }
                  />
                </>
              )}
            </Line>
          ))}
        </SalesPanel>
      )}
      <SalesPanel title="Timeline">
        {deal.activities.length ? (
          deal.activities.map((a) => (
            <Line key={a.id}>
              <Copy>
                {formatTime(a.occurred_at)} · {label(a.activity_type)}
                {a.contact_outcome && a.contact_outcome !== 'NOT_APPLICABLE'
                  ? ' · ' + label(a.contact_outcome)
                  : ''}
              </Copy>
              <Copy tone="strong">{a.summary}</Copy>
            </Line>
          ))
        ) : (
          <Copy>No activity yet.</Copy>
        )}
      </SalesPanel>
    </View>
  );
}

const panels = {
  Overview,
  Contacts,
  Activity,
  Discovery,
  Commercials: DealCommercials,
  Implementation: DealReview,
};
export function DealContent({
  id,
  onSaved,
  initialTab = 'Overview',
  focusTask,
}: {
  id: string;
  onSaved?: () => void;
  initialTab?: Tab;
  focusTask?: string;
}) {
  const [deal, update] = useState<Deal>(),
    [tab, choose] = useState<Tab>(initialTab);
  const [error, fail] = useState(''),
    [busy, wait] = useState(false),
    [notice, notify] = useState(''),
    [password, secret] = useState('');
  const [step, setStep] = useState<StepInput>();
  const [intent, setIntent] = useState('');
  const sections = useRef<View>(null);
  const [confirmation, confirm] = useState<{ body: Record<string, unknown>; text: string }>();
  const [conflict, mark] = useState(false),
    [epoch, reset] = useState(0);
  const { showToast } = useToast();
  const { palette } = useSalesLayout();
  const locked = useRef(false);
  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const result = await salesApi.deal(id, signal);
        if (!signal?.aborted) {
          update(result);
          fail('');
        }
      } catch (e) {
        if (!signal?.aborted) fail(salesError(e));
      }
    },
    [id]
  );
  useEffect(() => {
    const ctrl = new AbortController();
    void load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);
  const run = async (body: Record<string, unknown>, message?: string) => {
    if (locked.current || !deal || conflict) return;
    if (message || (needsStep(body) && !body.next_step)) {
      setStep(undefined);
      confirm({ body, text: message || 'Save this update and confirm what happens next.' });
      return;
    }
    locked.current = true;
    wait(true);
    confirm(undefined);
    fail('');
    notify('');
    try {
      const result = await salesApi.action(id, deal.lead.version, body);
      if (result.temporary_password) secret(result.temporary_password);
      const message =
        result.status === 'ONBOARDED'
          ? 'School created and linked.'
          : result.status === 'FAILED'
          ? 'Sale approved. Resume onboarding under Implementation.'
          : 'Changes saved.';
      mark(false);
      notify(message);
      showToast(message, result.status === 'FAILED' ? 'error' : 'success');
      await load();
      setIntent('');
      reset((x) => x + 1);
      onSaved?.();
    } catch (e) {
      const code = (e as { response?: { data?: { code?: string } } })?.response?.data?.code;
      if (code === 'VERSION_CONFLICT') {
        mark(true);
        await load();
      }
      fail(salesError(e));
      showToast(salesError(e), 'error');
    } finally {
      locked.current = false;
      wait(false);
    }
  };
  const Panel = panels[tab];
  if (!deal)
    return error ? (
      <SalesPanel title="Opportunity unavailable" tone="rose">
        <Copy tone="error">{error}</Copy>
        <Button title="Retry" onPress={() => load()} />
      </SalesPanel>
    ) : (
      <SkeletonCard />
    );
  const { lead } = deal;
  const task = deal.tasks.find((t) => t.id === lead.next);
  const current = { id: lead.id, task_id: task?.id, due_at: task?.due_at, title: task?.title };
  const requiresStep = confirmation && needsStep(confirmation.body);
  const nextStep = requiresStep ? resolveStep(step, current) : undefined;
  const editable =
    lead.outcome === 'OPEN' && deal.permissions.write && deal.reviews[0]?.status !== 'SUBMITTED';
  return (
    <View style={ui.group}>
      <SalesHero
        icon={School}
        title={lead.name}
        context={[label(lead.stage), lead.owner || 'Unassigned'].join(' · ')}
        subtitle={[money(lead.amount, lead.currency), label(lead.outcome), deal.profile?.decision]
          .filter(Boolean)
          .join(' · ')}
      />
      <View style={ui.spread}>
        <Call phone={lead.phone} onError={fail} />
        {task && (
          <View style={{ flexShrink: 1 }}>
            <Copy>
              {task.title} · {formatTime(task.due_at)}
            </Copy>
          </View>
        )}
        <Button variant="ghost" title="Refresh" disabled={busy} onPress={() => load()} />
      </View>
      <DealProgress
        deal={deal}
        busy={busy || conflict}
        open={(target, action) => {
          if (
            action === 'Review qualification' &&
            editable &&
            deal.stages.some((s) => s.code === 'QUALIFIED')
          ) {
            void run(
              { action: 'stage', stage: 'QUALIFIED' },
              'Confirm the school is qualified? Recorded demos and delivered quotations will count toward the next stages.'
            );
            return;
          }
          setIntent(editable ? action : '');
          choose(target);
          requestAnimationFrame(() =>
            (sections.current as unknown as HTMLElement)?.scrollIntoView?.({
              block: 'start',
              behavior: 'smooth',
            })
          );
        }}
      />
      <View ref={sections}>
        <SalesTabs<Tab>
          accessibilityLabel="Opportunity sections"
          items={tabs.map((key) => ({ key, label: key }))}
          value={tab}
          onChange={(v) => {
            if (!busy) {
              setIntent('');
              choose(v);
              fail('');
              notify('');
              confirm(undefined);
              mark(false);
            }
          }}
        />
      </View>
      {!!notice && <Copy tone="success">{notice}</Copy>}
      {!!error && <Copy tone="error">{error}</Copy>}
      {(!!confirmation || !!password || conflict) && (
        <Modal transparent visible animationType="fade" onRequestClose={() => confirm(undefined)}>
          <View
            style={{
              flex: 1,
              backgroundColor: 'rgba(9,14,35,0.58)',
              padding: 20,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ScrollView
              accessibilityViewIsModal
              keyboardShouldPersistTaps="handled"
              style={{
                width: '100%',
                maxWidth: 490,
                maxHeight: '90%',
                flexGrow: 0,
                backgroundColor: palette.surface,
                borderRadius: 20,
              }}
            >
              {password ? (
                <SalesPanel title="First admin temporary password" tone="honey">
                  <Text selectable style={[ui.body, { color: palette.ink }]}>
                    {password}
                  </Text>
                  <Copy>Shown once. Store securely before dismissing.</Copy>
                  <Button title="I’ve saved it" onPress={() => secret('')} />
                </SalesPanel>
              ) : conflict ? (
                <SalesPanel title="This deal changed" tone="honey">
                  <Copy>
                    Review the latest details for {lead.name} before saving again. Your form still contains
                    your edits.
                  </Copy>
                  <Button title="Keep editing" onPress={() => mark(false)} />
                  <Button
                    title="Discard my edits"
                    variant="outline"
                    onPress={() => {
                      reset((x) => x + 1);
                      mark(false);
                      fail('');
                    }}
                  />
                </SalesPanel>
              ) : confirmation ? (
                <SalesPanel title={lead.name} tone="honey">
                  <Copy>{confirmation.text}</Copy>
                  {requiresStep && <NextStepFields current={current} value={step} onChange={setStep} />}
                  <View style={ui.row}>
                    <Button
                      title="Confirm"
                      disabled={requiresStep && !nextStep}
                      onPress={() =>
                        run(nextStep ? { ...confirmation.body, next_step: nextStep } : confirmation.body)
                      }
                    />
                    <Button title="Go back" variant="outline" onPress={() => confirm(undefined)} />
                  </View>
                </SalesPanel>
              ) : null}
            </ScrollView>
          </View>
        </Modal>
      )}
      <Panel
        key={epoch}
        intent={intent}
        focusTask={focusTask}
        deal={deal}
        run={run}
        busy={busy || !!confirmation || conflict}
        editable={editable}
      />
    </View>
  );
}
export default function DealScreen() {
  const { id, tab, task } = useLocalSearchParams<{ id: string; tab?: Tab; task?: string }>();
  const router = useRouter();
  const { palette } = useSalesLayout();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      style={{ backgroundColor: palette.canvas }}
      contentContainerStyle={[ui.page, { gap: 12 }]}
    >
      <Button
        title="Back to pipeline"
        variant="ghost"
        leftIcon={<ArrowLeft size={16} color={palette.action} />}
        onPress={() =>
          router.canGoBack() ? router.back() : router.replace('/(app)/sales/pipeline' as never)
        }
      />
      <DealContent
        focusTask={task}
        key={id}
        id={id}
        initialTab={tab && tabs.includes(tab) ? tab : 'Overview'}
      />
    </ScrollView>
  );
}
