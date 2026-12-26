import { superAdminClient as api } from './superAdminClient';
import { pickConnectFile, savePrivateFile } from '../services/connect/files';
export type Fields = Record<string, string>;
export type Evidence = { id: string; filename: string; mime: string; link: string };
export type Member = {
  id: string;
  name: string;
  code: string;
  role: string;
  team: string;
  workforce: string;
  active: boolean;
  own: boolean;
  review: boolean;
  hours: number | null;
  total: number | null;
  missing: number;
  undated: number;
  capacity: number | null;
  available: number | null;
  conflict: boolean;
  products?: string[];
  teams?: string[];
  rights?: string[];
  employee?: string;
  assignments: { id: string; code: string; hours: number | null; due_on: string | null }[];
};
export type Load = { people: Member[]; from: string; to: string };
export type Task = {
  me?: string;
  parent_code?: string;
  latest_submission?: { output: string; changed: string[]; evidence_count: number; has_result: boolean };
  id: string;
  external_id: string;
  backlog: string;
  title: string;
  product: string;
  team: string;
  priority: string;
  workforce: string;
  suggested_role: string;
  review_role: string;
  description: string;
  scope: string;
  expected_output: string;
  acceptance: string;
  basis: string;
  source_ref: string;
  owner: string;
  owner_id: string;
  available_owner_ids?: string[];
  reviewer: string;
  reviewer_id: string;
  collaborators: string[];
  collaborator_names: string[];
  due_on: string;
  hours_low: number | null;
  hours_high: number | null;
  open_hours: number | null;
  actual: number;
  valid: boolean;
  active: boolean;
  status: string;
  stage: string;
  archived: boolean;
  revalidate: boolean;
  reopened: boolean;
  manage: boolean;
  review: boolean;
  contribute: boolean;
  overdue: boolean;
  version: number;
  depends_on: string[];
  waiting_on: string[];
  parent_id: string;
  child_count: number;
  children: Task[];
  volumes: string[];
  blocker?: { reason: string; name: string; check_on: string };
  feedback?: string;
  next_step?: string;
  submitted_at: string;
  completed_at: string;
  approver_name: string;
  checklist: { id: string; label: string; checked: boolean }[];
  evidence: Evidence[];
  history: { kind: string; actor: string; details: Record<string, any>; created_at: string; effort: number }[];
};
export type TeamBrief = Task & { unavailable: string | null; reviewer_ids: string[] };
export type BriefOptions = { load: Load; rows: TeamBrief[] };
export type Page = {
  count: number;
  rows: Task[];
  page: number;
  size: number;
  totals: Record<string, number | null>;
  products: string[];
  teams: string[];
  states: string[];
  me: string;
  settings: { today: string; org: string; timezone: string; hours_per_day: number };
};
export const root = '/api/super-admin/tasks';
export const tasks = {
  briefOptions: async (id: string, workforce: 'intern' | 'employee'): Promise<BriefOptions> =>
    (await api.get(root + '/' + workforce + '-options/' + encodeURIComponent(id))).data,
  list: async (params: Fields): Promise<Page> => (await api.get(root, { params })).data,
  detail: async (id: string): Promise<Task> => (await api.get(root + '/' + encodeURIComponent(id))).data,
  workload: async (params: Fields = {}): Promise<Load> => (await api.get(root + '/workload', { params })).data,
  post: async (path: string, data: object = {}) => (await api.post(root + path, data)).data,
  edit: async (t: Task, data: object) =>
    (await api.patch(root + '/' + t.id, { version: t.version, ...data })).data,
  file: async (t: Task) => {
    const form = await pickConnectFile();
    if (!form) return;
    form.append('version', String(t.version));
    return api.post(root + '/' + t.id + '/files', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  },
  save: async (params: Fields, t?: Task, file?: Evidence) => {
    const { data } = await api.get(root + (t && file ? '/' + t.id + '/files/' + file.id : '/export'), {
      params,
      responseType: 'arraybuffer',
    });
    await savePrivateFile(file || { id: 'work', filename: 'tasks.csv', mime: 'text/csv' }, data);
  },
};
export const problem = (e: any) => e?.response?.data?.error || e?.message || 'Task request failed';
export const show = (s: string) => s?.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()) || '—';
export const estimate = (t: Task) => (t.hours_low == null ? 'Unknown' : t.hours_low + '–' + t.hours_high + ' h');
export const split = (s?: string) =>
  (s || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
export const options = (a: string[]) => a.map((k) => [k, show(k)]);
export const products = ['Medical POS', 'SchoolIMS', 'NexMaxx', 'NexSyrus'];
