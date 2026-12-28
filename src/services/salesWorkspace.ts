import type { VisitChecklistPage, VisitChecklistRecord } from '../types/visitChecklist';
import { crmClient } from '../api/crmClient';
import type { SavedPlan } from '../screens/sales/schoolImsPricing';

const base = '/api/super-admin/sales';
export const workspaceEnabled = process.env.EXPO_PUBLIC_SALES_WORKSPACE !== 'false';
export type Rep = { id: string; owner_id: string; name: string; role: string };
export type Access = {
  write: boolean;
  review: boolean;
  review_losses?: boolean;
  manage: boolean;
  assign: boolean;
  capture: boolean;
  pilot: boolean;
};
export type Opportunity = {
  id: string;
  name: string;
  owner?: string;
  stage: string;
  outcome: string;
  phone?: string;
  currency?: string;
  amount?: number;
  days?: number;
  priority: string;
  attention?: string;
  title?: string;
  due_at?: string;
  review_status?: string;
  review_outcome?: string;
  next_demo?: string;
  quote_status?: string;
  approval?: string;
  expected_close?: string;
  confidence?: string;
  renewal_date?: string;
  parked?: boolean;
};
export type Pipeline = {
  rows: Opportunity[];
  total: number;
  open: number;
  overdue: number;
  today: number;
  attention: number;
  quotes: number;
  reviews: number;
  team_reviews: number;
  demos: number;
  expiring: number;
  failed: number;
  value?: Record<string, string>;
  stages?: Record<string, number>;
  team: Rep[];
  permissions: Access;
};
export type Snapshot = {
  school: string;
  plan: SavedPlan;
  plan_version?: number;
  students: number;
  rate: number;
  monthly: number;
  annual: number;
  setup: number;
  subscription: number;
  migration: number;
  discount: number;
  tax: number;
  total: number;
  custom_terms: string;
  validity_date: string;
  issued_on: string;
  rep: string;
  contact: string;
};
export type Proposal = {
  id: string;
  version_id: string;
  proposal_number: string;
  version_no: number;
  status: string;
  currency: string;
  amount: string;
  approval?: string;
  snapshot?: Snapshot;
  review_note?: string;
  response_note?: string;
  validity_date?: string;
};
export type Fields = Record<string, string>;
export type Review = {
  can_decide?: boolean;
  own_submission?: boolean;
  id: string;
  status: string;
  outcome: string;
  reason_code?: string;
  evidence: string;
  dossier?: Fields;
  submitted_at: string;
  review_note?: string;
  brief?: string;
  warnings?: { message: string }[];
  failure_reason?: string;
  updated_at: string;
};
export type NextStep = { mode: 'keep' | 'plan' | 'pause'; task_id?: string; due_at?: string; reason?: string; title?: string };
export type Deal = {
  milestones?: { contacted: boolean; demo: boolean; sent: boolean };
  history?: { to_code: string; event_kind: string }[];
  lead: Opportunity & {
    assigned_to?: string;
    account_id?: string;
    version: number;
    email?: string;
    next?: string;
  };
  permissions: Access;
  team: Rep[];
  account_visibility: string;
  stages: {
    code: string;
    label: string;
    requires_reason: boolean;
    entry_requirements: {
      requires_active_pilot?: boolean;
      demo_status_any?: string[];
      proposal_status_any?: string[];
    };
  }[];
  reasons: { outcome: string; code: string; label: string }[];
  profile?: { discovery: Fields; decision?: string; renewal?: string; confidence: string; priority: string };
  contacts: {
    id: string;
    full_name: string;
    phone?: string;
    email?: string;
    role_title: string;
    is_decision_maker: boolean;
    do_not_contact: boolean;
    preferred_channel?: string;
  }[];
  activities: {
    id: string;
    summary: string;
    activity_type: string;
    contact_outcome?: string;
    occurred_at: string;
    result?: string;
  }[];
  tasks: { id: string; title: string; due_at: string; row_version: number; status: string }[];
  demos: { id: string; starts_at: string; status: string; agenda?: string; result?: string; location?: string }[];
  proposals: Proposal[];
  reviews: Review[];
  onboarding: {
    status: string;
    target_school_id?: string;
    failure_reason?: string;
    steps: { name: string; ok?: boolean }[];
  }[];
  pilots: {
    id: string;
    objective: string;
    success_criteria: string;
    planned_start_at?: string;
    planned_end_at?: string;
    result?: string;
    status: string;
    row_version: number;
  }[];
  park?: { expires_at: string; reason: string };
  school?: {
    students?: number;
    board?: string;
    city_raw?: string;
    address_line_1?: string;
    lifecycle_stage?: string;
  };
  visit?: {
    contact_name?: string;
    visit_form?: VisitChecklistRecord & { needs?: string[]; vendor?: string; timing?: string; approval?: string };
  };
};
export type Performance = {
  manage: boolean;
  start: string;
  team: (Rep & { goals: Record<string, number>; actual: Record<string, number> })[];
  forecast: { confidence: string; currency: string; deals: number; amount: string }[];
  losses: { reason_code: string; competitor?: string; total: number }[];
};
export type Callback = {
  id: string;
  name: string;
  action: string;
  due_at: string;
  revision: string;
  candidate?: string;
  total: number;
};
export type ActionResult = { status: string; error?: string; temporary_password?: string };
export const salesApi = {
  callbacks: async (offset = 0) =>
    (await crmClient.get<Callback[]>(base + '/followups', { params: { offset } })).data,
  callback: async (row: Callback, action: string, due_at?: string) =>
    crmClient.post(base + '/followups/' + row.id, {
      revision: row.revision,
      action,
      candidate: row.candidate,
      due_at,
    }),
  list: async (params: Fields, signal?: AbortSignal) =>
    (await crmClient.get<Pipeline>(base + '/opportunities', { params, signal })).data,
  create: async (body: Fields) => (await crmClient.post<{ id: string }>(base + '/opportunities', body)).data,
  deal: async (id: string, signal?: AbortSignal) =>
    (await crmClient.get<Deal>(base + '/opportunities/' + id, { signal })).data,
  action: async (id: string, version: number, body: Record<string, unknown>) =>
    (
      await crmClient.post<ActionResult>(base + '/opportunities/' + id + '/actions', {
        ...body,
        expected_version: version,
      })
    ).data,
  visitChecklists: async (rep: string, offset: number, period = 'all') =>
    (await crmClient.get<VisitChecklistPage>(base + '/performance/visits', { params: { rep, period, offset } })).data,
  performance: async (period: string) =>
    (await crmClient.get<Performance>(base + '/performance', { params: { period } })).data,
  targets: async (owner_id: string, period: string, goals: Fields) =>
    crmClient.put(base + '/targets', { owner_id, period, goals }),
};
export function salesError(err: unknown) {
  const e = err as { response?: { data?: { error?: string } }; message?: string };
  return (
    e?.response?.data?.error ||
    (e?.message === 'Network Error' ? 'Connection lost. Refresh to check what was saved.' : e?.message) ||
    'Could not load sales data.'
  );
}
export const label = (code?: string) =>
  code
    ?.toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^./, (c) => c.toUpperCase()) || '—';
export function money(value?: string | number, currency = 'INR') {
  if (value == null || value === '') return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currency || 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(value));
}
