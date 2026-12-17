import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Choice, Copy } from '../territory/territoryUi';
import { visitDateOffset } from '../visits/VisitDatePicker';
import { label, money, type Deal, type Fields, type Proposal } from '../../services/salesWorkspace';
import { CatalogueButton } from './SchoolImsCatalogue';
import { plans, revisionPlan, estimateSchoolImsPricing, type SchoolImsPlan } from './schoolImsPricing';
import { SalesButton as Button, Fact, Form, Line, Day, ui } from './workspaceUi';
import { SalesPanel, SalesBadge, useSalesLayout } from './salesUi';

export type Command = (body: Record<string, unknown>, confirmation?: string) => void;
export type PanelProps = { intent?:string; focusTask?:string; deal: Deal; run: Command; busy: boolean; editable: boolean };
export function DealCommercials({ deal, run, busy, editable }: PanelProps) {
  const { palette } = useSalesLayout();
  const current = deal.proposals[0],
    snapshot = current?.snapshot;
  const [editing, setEditing] = useState(!current);
  const [fields, update] = useState<Fields>({
    plan: snapshot ? revisionPlan(snapshot) : 'Premium',
    students: String(snapshot?.students || deal.school?.students || ''),
    validity_date: visitDateOffset(14),
    contact: snapshot?.contact || '',
    custom_terms: snapshot?.custom_terms || '',
    ...Object.fromEntries(
      ['setup', 'migration', 'tax', 'discount'].map((k) => [k, String(snapshot?.[k as 'setup'] || '')])
    ),
  });
  const set = (key: string, value: string) => update((o) => ({ ...o, [key]: value }));
  const form = { fields, set };
  const estimate = estimateSchoolImsPricing(fields.students, fields.plan as SchoolImsPlan);
  const [exporting, setExporting] = useState(false),
    [message, setMessage] = useState('');
  const [note, setNote] = useState('');
  const exceptional = Boolean(
    fields.custom_terms?.trim() || ['setup', 'migration', 'tax', 'discount'].some((k) => Number(fields[k]))
  );
  const validFees =
    ['setup', 'migration', 'tax', 'discount'].every(
      (k) => !fields[k] || /^\d{1,9}(\.\d{1,2})?$/.test(fields[k])
    ) && Number(fields.discount || 0) <= 100;
  const fees = ['setup', 'migration', 'tax'].reduce((sum, k) => sum + Math.round(Number(fields[k] || 0) * 100), 0);
  const preview =
    estimate && validFees
      ? (Math.round((estimate.annual * (10000 - Math.round(Number(fields.discount || 0) * 100))) / 100) + fees) /
        100
      : null;
  const download = async (p: Proposal) => {
    if (!p.snapshot || !['APPROVED', 'STANDARD'].includes(p.approval || '')) return;
    try {
      setExporting(true);
      setMessage('');
      const { downloadSchoolImsQuotation } = await import('./schoolImsQuotationExport');
      const q = p.snapshot;
      const estimate = estimateSchoolImsPricing(String(q.students), revisionPlan(q));
      if (!estimate) throw new Error();
      await downloadSchoolImsQuotation({
        school: q.school,
        repName: q.rep,
        phone: q.contact,
        email: '',
        plan: q.plan,
        estimate: { ...estimate, rate: q.rate, monthly: q.monthly, annual: q.annual },
        issuedOn: new Date(q.issued_on + 'T12:00:00+05:30'),
        official: { ...q, number: p.proposal_number, version: p.version_no },
      });
      setMessage('PDF prepared. Record the send only after sharing it with the school.');
    } catch {
      setMessage('Could not prepare the PDF. Retry from this saved version.');
    } finally {
      setExporting(false);
    }
  };
  const status = (status: string) =>
    run(
      { action: 'quote_status', version_id: current.version_id, status, note },
      status === 'SENT'
        ? 'Confirm you shared this version with the school.'
        : 'Record this quote as ' + label(status).toLowerCase() + '?'
    );
  const expired = Boolean(current?.validity_date && current.validity_date < visitDateOffset(0));
  const canShare =
    current &&
    (!current.validity_date || current.validity_date >= visitDateOffset(0)) &&
    ['APPROVED', 'STANDARD'].includes(current.approval || '') &&
    ['DRAFT', 'SENT', 'ACCEPTED'].includes(current.status);
  return (
    <View style={ui.group}>
      {current && (
        <SalesPanel
          title={`${current.proposal_number} · Version ${current.version_no}`}
          tone="lavender"
          action={
            <SalesBadge label={label(current.status)} tone={current.status === 'ACCEPTED' ? 'mint' : 'blue'} />
          }
        >
          <View style={ui.row}>
            <Fact name="First-year total" value={money(current.amount, current.currency)} />
            <Fact name="Valid through" value={current.validity_date} />
            <Fact name="Pricing review" value={current.approval === 'STANDARD' ? 'List price' : label(current.approval)} />
          </View>
          {snapshot && (
            <>
              <Line>
                <Copy tone="strong">
                  {snapshot.plan}{!snapshot.plan_version && snapshot.plan !== 'Core' ? ' (legacy)' : ''} · {snapshot.students} students · {money(snapshot.rate)} per student per month
                </Copy>
                <View style={ui.row}>
                  <Fact name="Subscription" value={money(snapshot.subscription)} />
                  <Fact name="Discount" value={snapshot.discount + '%'} />
                  <Fact name="Setup & migration" value={money(snapshot.setup + snapshot.migration)} />
                  <Fact name="Tax" value={money(snapshot.tax)} />
                </View>
                {!!snapshot.custom_terms && <Copy>{snapshot.custom_terms}</Copy>}
                {!!current.review_note && <Copy>Founder feedback · {current.review_note}</Copy>}
                {!!current.response_note && <Copy>Customer response · {current.response_note}</Copy>}
              </Line>
            </>
          )}
          {current.validity_date &&
            current.validity_date < visitDateOffset(0) &&
            ['DRAFT', 'SENT'].includes(current.status) && (
              <Copy tone="warning">This version expired. Withdraw or expire it and prepare a revision.</Copy>
            )}
          {canShare && deal.permissions.write && (
            <Button title="Download or share quotation" loading={exporting} onPress={() => download(current)} />
          )}
          {!!message && <Copy>{message}</Copy>}
          {editable && current.status === 'DRAFT' && current.approval === 'PENDING' && deal.permissions.review && (
            <>
              <Form fields={{ note }} set={(_, v) => setNote(v)} items={[['note', 'Pricing review note']]} />
              <View style={ui.row}>
                {['APPROVED', 'REJECTED'].map((decision) => (
                  <Button
                    key={decision}
                    disabled={busy}
                    title={decision === 'APPROVED' ? 'Approve pricing' : 'Return pricing'}
                    variant={decision === 'APPROVED' ? 'primary' : 'outline'}
                    onPress={() =>
                      run(
                        { action: 'review_quote', decision, version_id: current.version_id, note },
                        'Confirm this pricing decision?'
                      )
                    }
                  />
                ))}
              </View>
            </>
          )}
          {editable && current.status === 'DRAFT' && (
            <View style={ui.row}>
              {(canShare || (!snapshot && deal.permissions.review)) && (
                <Button title="Record as sent" variant="outline" disabled={busy} onPress={() => status('SENT')} />
              )}
              <Button title="Withdraw draft" variant="ghost" disabled={busy} onPress={() => status('WITHDRAWN')} />
            </View>
          )}
          {editable && current.status === 'SENT' && (
            <>
              <Form
                fields={{ note }}
                set={(_, v) => setNote(v)}
                items={[['note', 'Customer response and decision-maker', 'long']]}
              />
              <View style={ui.row}>
                {['ACCEPTED', 'REJECTED', 'EXPIRED', 'WITHDRAWN'].map((s) => (
                  <Button
                    key={s}
                    title={'Mark ' + label(s).toLowerCase()}
                    variant={s === 'ACCEPTED' ? 'primary' : 'outline'}
                    disabled={
                      busy ||
                      (s === 'EXPIRED' && !expired) ||
                      (s === 'ACCEPTED' && expired) ||
                      (['ACCEPTED', 'REJECTED'].includes(s) && note.trim().length < 3)
                    }
                    onPress={() => status(s)}
                  />
                ))}
              </View>
            </>
          )}
          {editable && !['DRAFT', 'ACCEPTED'].includes(current.status) && (
            <Button
              title={editing ? 'Cancel revision' : 'Revise terms'}
              variant="outline"
              onPress={() => setEditing(!editing)}
            />
          )}
          {current.status === 'ACCEPTED' && (
            <Copy tone="success">
              Customer acceptance recorded. Open Implementation to send the dossier for founder review.
            </Copy>
          )}
        </SalesPanel>
      )}
      {editing && editable && (
        <SalesPanel
          title={current ? 'Revise quotation' : 'Prepare quotation'}
          description="Subscription for 12 months in INR"
        >
          <Choice items={plans.map((p) => [p, p] as const)} value={fields.plan} onChange={(v) => set('plan', v)} />
          <CatalogueButton plan={fields.plan as SchoolImsPlan} />
          <Form
            {...form}
            items={[
              ['students', 'Student enrollment', 'number'],
              ['contact', 'Sales contact phone or email'],
            ]}
          />
          {estimate && (
            <View style={[ui.panel, { backgroundColor: palette.inset, borderColor: palette.line }]}>
              <Text style={[ui.amount, { color: palette.action }]}>{money(estimate.annual)} / year</Text>
              <Copy>
                {money(estimate.monthly)} / month · {money(estimate.rate)} per student
              </Copy>
            </View>
          )}
          <Form
            {...form}
            items={[
              ['discount', 'Discount (%)', 'money'],
              ['setup', 'Setup (₹)', 'money'],
              ['migration', 'Migration (₹)', 'money'],
              ['tax', 'Tax amount (₹)', 'money'],
              ['custom_terms', 'Custom scope, support, training, payment and renewal terms', 'long'],
            ]}
          />
          {!validFees ? (
            <Copy tone="error">
              Use non-negative amounts with up to two decimal places and a discount of 0–100%.
            </Copy>
          ) : (
            preview != null &&
            exceptional && (
              <View style={ui.spread}>
                <Copy tone="strong">First-year total</Copy>
                <Text style={[ui.amount, { color: palette.action }]}>{money(preview)}</Text>
              </View>
            )
          )}
          <Day {...form} name="validity_date" title="Valid through" />
          <Copy>
            {exceptional
              ? 'Founder approval required before sharing.'
              : 'List rates can be shared once the draft is saved.'}
          </Copy>
          <Button
            title={exceptional ? 'Submit pricing for approval' : 'Save list-price quote'}
            disabled={!estimate || !validFees || !fields.validity_date || !fields.contact.trim() || busy}
            onPress={() =>
              run(
                { ...fields, plan_version: 2, students: estimate?.students, action: 'quote' },
                current?.status === 'SENT' ? 'Withdraw the sent version and create a new draft?' : undefined
              )
            }
          />
        </SalesPanel>
      )}
      {!current && !editable && <Copy>No quotations recorded.</Copy>}
      {deal.proposals.length > 1 && (
        <SalesPanel title="Previous versions">
          {deal.proposals.slice(1).map((p) => (
            <Line key={p.version_id}>
              <Copy>
                {p.proposal_number} · v{p.version_no} · {label(p.status)} · {money(p.amount, p.currency)}
              </Copy>
              {!!p.review_note && <Copy>{p.review_note}</Copy>}
            </Line>
          ))}
        </SalesPanel>
      )}
    </View>
  );
}
