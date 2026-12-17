import React, { useState } from 'react';
import { View } from 'react-native';
import { Choice, Copy, formatTime, indiaTime } from '../territory/territoryUi';
import { label, money, type Fields } from '../../services/salesWorkspace';
import { SalesPanel, SalesBadge } from './salesUi';
import type { PanelProps } from './DealCommercials';
import { SalesButton as Button, Day, Fact, Form, Line, ui, When } from './workspaceUi';

export function DealReview({ deal, run, editable, busy }: PanelProps) {
  const { lead, permissions } = deal;
  const review = deal.reviews[0],
    quote = deal.proposals[0],
    op = deal.onboarding[0];
  const accepted = quote?.status === 'ACCEPTED';
  const [outcome, choose] = useState(accepted ? 'WON' : 'LOST');
  const [reason, setReason] = useState('');
  const principal = deal.contacts.find(
    (c) => !c.do_not_contact && c.role_title?.toLowerCase().includes('principal')
  );
  const [values, update] = useState<Fields>({
    address: deal.school?.address_line_1 || '',
    city: deal.school?.city_raw || '',
    principal_name: principal?.full_name || deal.profile?.discovery.approver || '',
    principal_phone: principal?.phone || lead.phone || '',
    principal_email: principal?.email || lead.email || '',
    notes: [deal.profile?.discovery.training, deal.profile?.discovery.blockers].filter(Boolean).join(' · '),
    ...review?.dossier,
    evidence: quote?.response_note || review?.evidence || '',
  });
  const set = (k: string, v: string) => update((o) => ({ ...o, [k]: v }));
  const form = { fields: values, set };
  const pilot = deal.pilots.find((p) => ['ACTIVE', 'PLANNED'].includes(p.status));
  const [planning, showPlan] = useState(false);
  const [note, setNote] = useState('');
  const [pilotFields, setPilot] = useState<Fields>({
    start: pilot?.planned_start_at?.slice(0, 10) || '',
    end: pilot?.planned_end_at?.slice(0, 10) || '',
  });
  const pf = { fields: pilotFields, set: (k: string, v: string) => setPilot((o) => ({ ...o, [k]: v })) };
  const pilotAction = (transition: string) =>
    run(
      {
        action: 'pilot',
        transition,
        pilot_id: pilot?.id,
        pilot_version: pilot?.row_version,
        key: `sales-${lead.id}-${lead.version}-${transition}`,
        objective: pilotFields.objective,
        criteria: pilotFields.criteria,
        start: pilotFields.start ? indiaTime(pilotFields.start, '09:00') : undefined,
        end: pilotFields.end ? indiaTime(pilotFields.end, '17:00') : undefined,
        note: pilotFields.note,
      },
      ['CANCEL', 'COMPLETE'].includes(transition) ? label(transition) + ' this pilot?' : undefined
    );
  let reopenDate = '';
  try {
    if (values.date) reopenDate = indiaTime(values.date, values.time || '10:00');
  } catch {
    /* Keep invalid time editable. */
  }
  return (
    <View style={ui.group}>
      {review && (
        <SalesPanel
          title={label(review.outcome) + ' request'}
          tone={review.status === 'FAILED' ? 'rose' : 'lavender'}
          action={
            <SalesBadge label={label(review.status)} tone={review.status === 'ONBOARDED' ? 'mint' : 'honey'} />
          }
        >
          <Copy>
            {formatTime(review.submitted_at)} · {review.evidence}
          </Copy>
          {review.reason_code && <Copy>{label(review.reason_code)}</Copy>}
          {review.dossier && (
            <>
              <Line>
                <Copy tone="strong">
                  {quote?.proposal_number} · v{quote?.version_no} · {money(quote?.amount, quote?.currency)}
                </Copy>
                {quote?.snapshot && (
                  <>
                    <Copy>
                      {quote.snapshot.plan}{!quote.snapshot.plan_version && quote.snapshot.plan !== 'Core' ? ' (legacy)' : ''} · {quote.snapshot.students} students · {quote.snapshot.discount}%
                      discount
                    </Copy>
                    {!!quote.snapshot.custom_terms && <Copy>{quote.snapshot.custom_terms}</Copy>}
                  </>
                )}
                <Copy>{review.brief}</Copy>
                <View style={ui.row}>
                  {Object.entries(review.dossier)
                    .filter(([, value]) => value && typeof value !== 'object')
                    .map(([key, value]) => (
                      <Fact key={key} name={label(key)} value={String(value)} />
                    ))}
                </View>
                {review.warnings?.map((w, i) => (
                  <Copy key={i} tone="warning">
                    {w.message}
                  </Copy>
                ))}
              </Line>
            </>
          )}
          {!!review.review_note && <Copy tone="strong">Review note · {review.review_note}</Copy>}
          {!!review.failure_reason && <Copy tone="error">{review.failure_reason}</Copy>}
          {review.status === 'SUBMITTED' && review.own_submission && <Copy>You submitted this decision. Another reviewer must decide it.</Copy>}
          {(review.can_decide ?? permissions.review) && review.status === 'SUBMITTED' && (
            <>
              <Form
                fields={{ note }}
                set={(_, v) => setNote(v)}
                items={[['note', 'Review note (required for returns)', 'long']]}
              />
              <Button
                title={
                  review.outcome === 'WON' ? 'Approve & onboard' : 'Confirm ' + label(review.outcome).toLowerCase()
                }
                disabled={busy}
                onPress={() =>
                  run(
                    { action: 'review', review_id: review.id, decision: 'APPROVED', note },
                    review.outcome === 'WON'
                      ? 'Confirm this sale and create the school using the approved details?'
                      : 'Close this deal and cancel outstanding work?'
                  )
                }
              />
              <View style={ui.row}>
                {['CHANGES_REQUESTED', 'REJECTED'].map((d) => (
                  <Button
                    key={d}
                    title={d === 'REJECTED' ? 'Reject request' : 'Request changes'}
                    variant="outline"
                    disabled={busy || note.trim().length < 4}
                    onPress={() =>
                      run(
                        { action: 'review', review_id: review.id, decision: d, note },
                        'Return this decision to the rep?'
                      )
                    }
                  />
                ))}
              </View>
            </>
          )}
          {permissions.review &&
            (review.status === 'FAILED' ||
              (review.status === 'PROVISIONING' && Date.now() - Date.parse(review.updated_at) > 600000)) && (
              <Button
                title="Resume onboarding"
                disabled={busy}
                onPress={() => run({ action: 'retry', review_id: review.id }, 'Resume the existing operation?')}
              />
            )}
        </SalesPanel>
      )}
      {op && (
        <SalesPanel
          title="School onboarding"
          description={label(op.status)}
          tone={op.status === 'FAILED' ? 'rose' : 'mint'}
        >
          {op.steps.map((s, i) => (
            <Copy key={i}>
              {label(s.name)} · {s.ok === false ? 'Needs attention' : 'Done'}
            </Copy>
          ))}
          {!!op.target_school_id && (
            <Copy>
              School #{op.target_school_id} · {label(deal.school?.lifecycle_stage)}
            </Copy>
          )}
        </SalesPanel>
      )}
      {editable && (
        <SalesPanel
          title="Request a decision"
          description="A manager or founder can review losses and disqualifications. A founder approves wins and starts onboarding."
        >
          <Choice
            items={[
              ['WON', 'Won'],
              ['LOST', 'Lost'],
              ['DISQUALIFIED', 'Disqualified'],
            ]}
            value={outcome}
            onChange={(v) => {
              choose(v);
              setReason('');
            }}
          />
          {outcome === 'WON' ? (
            accepted ? (
              <>
                <Copy tone="strong">
                  {lead.name} · {money(quote.amount, quote.currency)}
                </Copy>
                <Form
                  {...form}
                  items={[
                    ['code', 'School code'],
                    ['city', 'City'],
                    ['state', 'State'],
                    ['pincode', 'PIN code', 'number'],
                    ['address', 'Address', 'long'],
                    ['principal_name', 'Principal'],
                    ['principal_phone', 'Principal phone', 'tel'],
                    ['principal_email', 'Principal email', 'email'],
                    ['admin_first_name', 'First admin given name'],
                    ['admin_last_name', 'First admin surname'],
                    ['admin_email', 'First admin email', 'email'],
                    ['admin_phone', 'First admin phone', 'tel'],
                    ['admin_dob', 'First admin birth date (YYYY-MM-DD)'],
                  ]}
                />
                <Copy>First admin gender</Copy>
                <Choice
                  items={[
                    ['1', 'Male'],
                    ['2', 'Female'],
                    ['3', 'Other'],
                  ]}
                  value={String(values.admin_gender_id || '')}
                  onChange={(v) => set('admin_gender_id', v)}
                />
                <Form
                  {...form}
                  items={[['notes', 'Agreed scope, training contact, go-live date and blockers', 'long']]}
                />
              </>
            ) : (
              <Copy tone="warning">Record acceptance of the latest quote in Commercials first.</Copy>
            )
          ) : (
            <Choice
              items={deal.reasons.filter((x) => x.outcome === outcome).map((r) => [r.code, r.label] as const)}
              value={reason}
              onChange={setReason}
            />
          )}
          <Form {...form} items={[['evidence', 'Decision evidence and customer contact', 'long']]} />
          <Button
            title="Submit for review"
            disabled={
              busy ||
              values.evidence.trim().length < 3 ||
              (outcome === 'WON'
                ? !accepted ||
                  !values.admin_first_name ||
                  !values.admin_last_name ||
                  !values.admin_email ||
                  !values.admin_dob ||
                  !values.admin_gender_id
                : !reason)
            }
            onPress={() =>
              run(
                {
                  action: 'submit',
                  outcome,
                  evidence: values.evidence,
                  reason_code: reason || undefined,
                  dossier:
                    outcome === 'WON'
                      ? { ...values, board: deal.school?.board, estimated_students: quote?.snapshot?.students }
                      : undefined,
                },
                'Submit this decision for review? Commercial edits will pause until review.'
              )
            }
          />
        </SalesPanel>
      )}
      {permissions.review && ['LOST', 'DISQUALIFIED'].includes(lead.outcome) && (
        <SalesPanel title="Reopen opportunity">
          <Form
            {...form}
            items={[
              ['note', 'Why reopen?'],
              ['title', 'Next action'],
            ]}
          />
          <When {...form} />
          <Button
            disabled={busy || !reopenDate || !values.note?.trim() || !values.title?.trim()}
            title="Reopen with follow-up"
            onPress={() =>
              run(
                { action: 'reopen', note: values.note, title: values.title, due_at: reopenDate },
                'Reopen this deal?'
              )
            }
          />
        </SalesPanel>
      )}
      {(permissions.pilot || deal.pilots.length > 0) && (
        <SalesPanel title="Pilot evaluation" description="Optional for this sale">
          {deal.pilots.map((p) => (
            <Line key={p.id}>
              <Copy tone="strong">
                {label(p.status)} · {p.objective}
              </Copy>
              <Copy>
                {formatTime(p.planned_start_at)} – {formatTime(p.planned_end_at)}
              </Copy>
              <Copy>{p.success_criteria}</Copy>
              {!!p.result && <Copy>{p.result}</Copy>}
            </Line>
          ))}
          {editable &&
            permissions.pilot &&
            !pilot &&
            !['PROPOSAL', 'NEGOTIATION', 'PILOT'].includes(lead.stage) && (
              <Copy>Move to Proposal or Negotiation before planning a pilot.</Copy>
            )}
          {editable &&
            permissions.pilot &&
            (pilot || ['PROPOSAL', 'NEGOTIATION', 'PILOT'].includes(lead.stage)) && (
              <>
                <Button
                  title={planning ? 'Hide dates' : pilot ? 'Adjust dates' : 'Plan a pilot'}
                  variant="outline"
                  onPress={() => showPlan(!planning)}
                />
                {planning && (
                  <>
                    {!pilot && (
                      <Form
                        {...pf}
                        items={[
                          ['objective', 'Workflow to test'],
                          ['criteria', 'Staff owner, baseline, success check and reviewer', 'long'],
                        ]}
                      />
                    )}
                    <Day {...pf} title="Pilot start" name="start" />
                    <Day {...pf} title="Decision date" name="end" />
                    <Button
                      title="Save dates"
                      disabled={busy || !pilotFields.start || !pilotFields.end}
                      onPress={() => pilotAction(pilot ? 'EXTEND' : 'PLAN')}
                    />
                  </>
                )}
                {pilot && (
                  <>
                    <Form {...pf} items={[['note', 'Pilot results and next decision', 'long']]} />
                    <View style={ui.row}>
                      <Button
                        title={pilot.status === 'ACTIVE' ? 'Complete pilot' : 'Start pilot'}
                        disabled={busy}
                        onPress={() => pilotAction(pilot.status === 'ACTIVE' ? 'COMPLETE' : 'START')}
                      />
                      <Button
                        title="Cancel pilot"
                        variant="ghost"
                        disabled={busy}
                        onPress={() => pilotAction('CANCEL')}
                      />
                    </View>
                  </>
                )}
              </>
            )}
        </SalesPanel>
      )}
    </View>
  );
}
