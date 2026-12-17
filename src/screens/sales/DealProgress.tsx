import React from 'react';
import { Text, View } from 'react-native';
import { CircleCheck, ArrowRight } from 'lucide-react-native';
import { type Deal, label } from '../../services/salesWorkspace';
import { visitDateOffset } from '../visits/VisitDatePicker';
import { Copy } from '../territory/territoryUi';
import { SalesButton as Button, ui } from './workspaceUi';
import { SalesPanel, useSalesLayout } from './salesUi';

export const dealTabs = [
  'Overview',
  'Contacts',
  'Activity',
  'Discovery',
  'Commercials',
  'Implementation',
] as const;
export type DealTab = (typeof dealTabs)[number];
export const stages = ['NEW', 'CONTACTED', 'QUALIFIED', 'DEMO', 'PROPOSAL', 'NEGOTIATION', 'PILOT'];
type Suggestion = [string, DealTab, string];
export function suggest(deal: Deal): Suggestion {
  const { lead, permissions, milestones } = deal;
  const review = deal.reviews[0];
  const quote = deal.proposals[0];
  if (lead.outcome !== 'OPEN')
    return ['View outcome', 'Implementation', label(review?.status || lead.outcome)];
  if (review?.status === 'SUBMITTED')
    return [
      review.can_decide ? 'Review decision' : 'View submission',
      'Implementation',
      'Waiting for review',
    ];
  if (review?.status === 'CHANGES_REQUESTED')
    return ['Review changes', 'Implementation', review.review_note || 'A reviewer requested changes'];
  if (!lead.assigned_to) return ['View assignment', 'Overview', 'Assign an owner before recording activity'];
  if (!lead.next)
    return [
      deal.park ? 'Review pause' : 'Plan next action',
      'Overview',
      deal.park?.reason || 'Choose a dated next step',
    ];
  if (quote?.approval === 'PENDING' && quote.status === 'DRAFT')
    return [
      permissions.review ? 'Review pricing' : 'View quotation',
      'Commercials',
      'Pricing exception awaiting founder review',
    ];
  if (lead.stage === 'NEW' && milestones?.contacted)
    return [
      'Review progress',
      'Overview',
      'A conversation has been recorded. Review the available stage changes.',
    ];
  if (lead.stage === 'NEW') return ['Log conversation', 'Activity', 'Confirm contact with the school'];
  if (lead.stage === 'CONTACTED')
    return [
      'Review qualification',
      'Overview',
      milestones?.demo
        ? 'Demo recorded. Confirm qualification to advance.'
        : 'Confirm needs, timing and who can approve the purchase',
    ];
  if (lead.stage === 'QUALIFIED' && milestones?.demo)
    return ['Review progress', 'Overview', 'A demo has been recorded. Review the available stage changes.'];
  if (lead.stage === 'QUALIFIED')
    return [
      'Book demo',
      'Activity',
      milestones?.sent ? 'Quote sent. A demo is still required.' : 'Choose a time with the school',
    ];
  if (deal.demos.some((d) => d.status === 'SCHEDULED' && Date.parse(d.starts_at) <= Date.now()))
    return ['Update demo', 'Activity', 'Record the result of the demonstration'];
  if (quote?.status === 'ACCEPTED')
    return ['Prepare handoff', 'Implementation', 'Customer acceptance recorded'];
  if (lead.stage === 'PILOT') return ['Review pilot', 'Implementation', 'Check the agreed success criteria'];
  if (quote?.validity_date && quote.validity_date < visitDateOffset(0))
    return ['Revise quotation', 'Commercials', 'Quote validity has ended'];
  if (quote?.status === 'SENT')
    return ['Record response', 'Commercials', 'Confirm the customer’s decision or move to negotiation'];
  if (quote?.approval === 'REJECTED')
    return ['Review pricing feedback', 'Commercials', quote.review_note || 'Revise the quotation'];
  return [
    quote?.status === 'DRAFT' ? 'Open quotation' : 'Prepare quotation',
    'Commercials',
    'Record delivery after sharing the approved version',
  ];
}

export function DealProgress({
  deal,
  open,
  busy,
}: {
  deal: Deal;
  open: (tab: DealTab, action: string) => void;
  busy: boolean;
}) {
  const { palette: p } = useSalesLayout();
  const [action, tab, detail] = suggest(deal);
  const current = deal.lead.stage;
  const completed = new Set(deal.history?.filter((h) => h.event_kind === 'STAGE').map((h) => h.to_code));
  const visible = stages.filter((stage) => stage !== 'PILOT' || current === 'PILOT' || deal.pilots.length);
  return (
    <SalesPanel title="Deal progress">
      <View style={ui.row}>
        {visible.map((stage, i) => {
          const active = current === stage;
          const done = !active && (completed.has(stage) || (stage === 'NEW' && current !== 'NEW'));
          const color = active ? p.action : done ? p.ink : p.muted;
          return (
            <View
              key={stage}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingVertical: 6,
                paddingHorizontal: 8,
                borderRadius: 8,
                backgroundColor: active ? p.inset : p.canvas,
              }}
            >
              {done ? (
                <CircleCheck size={14} color={color} />
              ) : (
                <Text style={{ color, fontSize: 12 }}>{i + 1}</Text>
              )}
              <Text
                accessibilityLabel={label(stage) + (active ? ', current stage' : done ? ', completed' : '')}
                style={{ color, fontSize: 13, fontWeight: active ? '700' : '500' }}
              >
                {label(stage)}
              </Text>
            </View>
          );
        })}
      </View>
      <View style={ui.spread}>
        <View style={{ flexGrow: 1, flexBasis: 180 }}>
          <Copy>{detail}</Copy>
        </View>
        <Button
          title={deal.permissions.write ? action : 'View details'}
          size="sm"
          disabled={busy}
          rightIcon={<ArrowRight size={16} color="#fff" />}
          onPress={() => open(tab, action)}
        />
      </View>
    </SalesPanel>
  );
}
