import type { BillingClient } from '../../api/billing';
import type { CollectionClient, CollectionPaymentMode, CollectionRow } from '../../types/founder';

export const paymentLabels: Record<CollectionPaymentMode, string> = {
  UPI: 'UPI', CASH: 'Cash', BANK: 'Bank transfer', CHEQUE: 'Cheque', OTHER: 'Other',
};

export function clientKey({ kind, cluster_id, id }: CollectionClient) {
  return `${kind}:${cluster_id}:${id}`;
}

export function clientRef({ kind, cluster_id, id }: CollectionClient): CollectionClient {
  return { kind, cluster_id, id };
}

export function clientType(kind: CollectionClient['kind']) {
  return kind === 'school' ? 'School' : 'Medical shop';
}

export function filterClients(clients: BillingClient[], query: string, kind: string) {
  const terms = query.trim().toLowerCase().split(/\s+/);
  return clients.filter(client => {
    if (kind !== 'ALL' && kind !== client.kind) return false;
    const text = [client.name, client.code, client.cluster_id, clientType(client.kind), client.id].join(' ').toLowerCase();
    return terms.every(term => text.includes(term));
  });
}

export function collectionName(row: CollectionRow) {
  return row.client_name || row.business_unit_name || row.business_units?.name || 'Unassigned collection';
}

export function collectionPeriod(row: CollectionRow) {
  return new Date(row.year, row.month - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function currentPeriod() {
  const now = new Date(Date.now() + 330 * 60000);
  return { year: String(now.getUTCFullYear()), month: String(now.getUTCMonth() + 1) };
}

// Accept plain numbers and properly grouped Indian or international amounts.
export function parseCollectionAmount(input: string) {
  const raw = input.trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d{1,2})?$/.test(raw)) return null;
  const amount = Number(raw.replace(/,/g, ''));
  return amount > 0 && amount < 1e10 ? amount : null;
}
