import AsyncStorage from '@react-native-async-storage/async-storage';
import { crmClient } from '../api/crmClient';

const QUEUE_KEY = 'field_visit_queue_v1';
const DRAFT_KEY = 'field_visit_drafts_v1';

export type QueueStatus = 'pending' | 'syncing' | 'synced' | 'failed';
export interface QueueItem {
  client_key: string;
  kind: 'CHECK_IN' | 'UPDATE' | 'COMPLETE' | 'DAY_START';
  payload: any;
  event_time: string;
  status: QueueStatus;
  attempts: number;
  error?: string;
}

function uuid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function newClientKey(prefix = 'fv') {
  return `${prefix}_${uuid()}`;
}

async function readQueue(): Promise<QueueItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

async function writeQueue(items: QueueItem[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

let queueWrite = Promise.resolve();
function updateQueue(update: (items: QueueItem[]) => QueueItem[]) {
  const result = queueWrite.then(async () => writeQueue(update(await readQueue())));
  queueWrite = result.catch(() => {});
  return result;
}

export async function enqueueOp(kind: QueueItem['kind'], payload: any): Promise<QueueItem> {
  const client_key = payload.client_key || newClientKey();
  const item: QueueItem = {
    client_key, kind, payload: { ...payload, client_key },
    event_time: new Date().toISOString(), status: 'pending', attempts: 0,
  };
  await updateQueue((items) => [...items.filter((entry) => entry.client_key !== client_key || entry.kind !== kind), item]);
  return item;
}

async function postKind(item: QueueItem) {
  if (item.kind === 'DAY_START') return (await crmClient.post('/api/super-admin/field/day/start', item.payload)).data;
  if (item.kind === 'CHECK_IN') return (await crmClient.post('/api/super-admin/field/visits/check-in', item.payload)).data;
  if (item.kind === 'COMPLETE') {
    const { visit_id, ...rest } = item.payload;
    return (await crmClient.post(`/api/super-admin/field/visits/${visit_id}/complete`, rest)).data;
  }
  const { visit_id, ...rest } = item.payload;
  return (await crmClient.patch(`/api/super-admin/field/visits/${visit_id}`, rest)).data;
}

type SyncResult = { synced: number; failed: number; pending: number };
let activeSync: Promise<SyncResult> | undefined;

/** Keep the current queue intact when another visit is saved during a replay. */
export function syncQueue(): Promise<SyncResult> {
  if (activeSync) return activeSync;
  activeSync = (async () => {
    const items = await readQueue();
    let synced = 0;
    let failed = 0;
    for (const item of items) {
      if (item.status === 'synced') continue;
      const match = (entry: QueueItem) => entry.client_key === item.client_key &&
        entry.kind === item.kind && entry.event_time === item.event_time;
      try {
        await postKind(item);
        await updateQueue((current) => current.filter((entry) => !match(entry)));
        synced += 1;
      } catch (cause: any) {
        await updateQueue((current) => current.map((entry) => match(entry) ? {
          ...entry, status: 'failed', attempts: entry.attempts + 1, error: cause?.response?.data?.error || cause?.message,
        } : entry));
        failed += 1;
      }
    }
    const pending = (await readQueue()).filter((item) => item.status !== 'synced').length;
    return { synced, failed, pending };
  })().finally(() => { activeSync = undefined; });
  return activeSync;
}

export async function getQueue() { return readQueue(); }

export class FieldVisitQueuedError extends Error {}

function isRetryable(error: unknown) {
  const status = (error as { response?: { status?: number } })?.response?.status;
  return !status || status === 429 || status >= 500;
}

export const fieldVisitApi = {
  async startDay(payload: any) {
    try { return (await crmClient.post('/api/super-admin/field/day/start', payload)).data; }
    catch (e) {
      if (!isRetryable(e)) throw e;
      await enqueueOp('DAY_START', payload);
      throw new FieldVisitQueuedError('Day start saved on this device. Refresh when connected to sync.');
    }
  },
  async endDay(payload?: any) {
    return (await crmClient.post('/api/super-admin/field/day/end', payload || {})).data;
  },
  async reopenDay() {
    return (await crmClient.post('/api/super-admin/field/day/reopen', {})).data;
  },
  async today() { return (await crmClient.get('/api/super-admin/field/today')).data; },
  async getVisit(visit_id: string) {
    return (await crmClient.get(`/api/super-admin/field/visits/${visit_id}`)).data;
  },
  async checkIn(payload: any) {
    try { return (await crmClient.post('/api/super-admin/field/visits/check-in', payload)).data; }
    catch (e) {
      if (!isRetryable(e) || payload.unplanned) throw e;
      await enqueueOp('CHECK_IN', payload);
      throw new FieldVisitQueuedError('Check-in saved on this device for retry.');
    }
  },
  async updateVisit(visit_id: string, payload: any) {
    try { return (await crmClient.patch(`/api/super-admin/field/visits/${visit_id}`, payload)).data; }
    catch (e) { await enqueueOp('UPDATE', { visit_id, ...payload }); throw e; }
  },
  async completeVisit(visit_id: string, payload: any) {
    let response;
    try { response = (await crmClient.post(`/api/super-admin/field/visits/${visit_id}/complete`, payload)).data; }
    catch (cause) {
      if (!isRetryable(cause)) throw cause;
      await enqueueOp('COMPLETE', { visit_id, ...payload });
      throw new FieldVisitQueuedError('Visit saved on this device. The next visit will be scheduled after sync.');
    }
    await updateQueue((items) => items.filter((item) => item.client_key !== payload.client_key || item.kind !== 'COMPLETE'))
      .catch(() => {});
    return response;
  },
  async skipVisit(visit_id: string, reason: string) {
    return (await crmClient.post(`/api/super-admin/field/visits/${visit_id}/skip`, { reason })).data;
  },
  async timeline(visit_id: string) { return (await crmClient.get(`/api/super-admin/field/visits/${visit_id}/timeline`)).data; },
  async getHomeBase() { return (await crmClient.get('/api/super-admin/field/home-base')).data; },
  async setHomeBase(payload: any) { return (await crmClient.put('/api/super-admin/field/home-base', payload)).data; },
  async findDuplicates(payload: any) { return (await crmClient.post('/api/super-admin/field/schools/duplicates', payload)).data; },
  async createSchool(payload: any) { return (await crmClient.post('/api/super-admin/field/schools', payload)).data; },
  async saveProfile(accountId: string, payload: any) { return (await crmClient.put(`/api/super-admin/field/schools/${accountId}/profile`, payload)).data; },
  async addContact(accountId: string, payload: any) { return (await crmClient.post(`/api/super-admin/field/schools/${accountId}/contacts`, payload)).data; },
  async recordDemo(visitId: string, payload: any) { return (await crmClient.post(`/api/super-admin/field/visits/${visitId}/demo`, payload)).data; },
  async searchSchools(q: string) { return (await crmClient.get('/api/super-admin/field/schools/search', { params: { q } })).data; },
  async getPlan(date: string) { return (await crmClient.get('/api/super-admin/field/plan', { params: { date } })).data; },
  async addPlanStop(payload: any) { return (await crmClient.post('/api/super-admin/field/plan/stops', payload)).data; },
  async removePlanStop(id: string) { return (await crmClient.delete(`/api/super-admin/field/plan/stops/${id}`)).data; },
  async followups() { return (await crmClient.get('/api/super-admin/field/followups')).data; },
  async team() { return (await crmClient.get('/api/super-admin/field/team')).data; },
};

let draftWrite = Promise.resolve();
export function saveDraft(visitId: string, stage: string, data: any) {
  draftWrite = draftWrite.then(async () => {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    const all = raw ? JSON.parse(raw) : {};
    all[`${visitId}:${stage}`] = { data, saved_at: new Date().toISOString() };
    await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(all));
  }).catch(() => {});
  return draftWrite;
}

export async function loadDraft(visitId: string, stage: string) {
  try {
    const raw = await AsyncStorage.getItem(DRAFT_KEY);
    const all = raw ? JSON.parse(raw) : {};
    return all[`${visitId}:${stage}`]?.data || null;
  } catch { return null; }
}
