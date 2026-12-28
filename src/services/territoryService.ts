import type { VisitChecklistPage } from '../types/visitChecklist';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import { Platform, Linking } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { crmClient, getCrmBaseUrl } from '../api/crmClient';
import type { SchoolVisitAnswers } from '../screens/visits/SchoolVisitForm';

const base = '/api/super-admin/territory';
export const sourceFiles = ['master','coverage','workbook','Arun','Naveen','Kiran'] as const;
export type SourceFile = typeof sourceFiles[number];
export type Vehicle = 'MOTORCYCLE' | 'CAR';
export type PinState = 'UNVERIFIED' | 'CANDIDATE' | 'VERIFIED';
export const pinLabel: Record<PinState,string> = {
  UNVERIFIED: 'Needs verification', CANDIDATE: 'Candidate pin', VERIFIED: 'Verified campus',
};

export interface SchoolRow {
  source_id: string; account_id: string; school_name: string; district: string; mandal: string;
  locality?: string; cluster?: string; current_rep?: string; priority: 'A'|'B'|'C'; maps_url?: string;
  pin_state: PinState; has_mobile?: boolean; last_outcome?: string; last_visited_at?: string;
}
export interface Contact { id: string; full_name?: string; role_title?: string; phone?: string; email?: string; do_not_contact?: boolean }
export interface Event { id: string; kind: string; created_at: string; details: Record<string, string | number | null> }
export interface Followup { id: string; lead_id?: string; crm_task_id?: string; action: string; due_at: string; contact_name?: string }
export interface School extends SchoolRow {
  opportunity?: { id: string; task_id?: string; due_at?: string; title?: string } | null;
  multiple_deals?: boolean;
  visit_creates_deal?: boolean;
  lat?: number; lng?: number; address_line_1?: string; postal_code?: string; udise_code?: string; principal?: string;
  mobile?: string; email?: string; phone?: string; sources: string[]; contact_evidence?: string; open_research?: string;
  pin_source?: string; pin_accuracy_m?: string; pin_reviewed_at?: string;
  contacts: Contact[]; events: Event[]; followups: Followup[];
  demos: { id: string; starts_at: string; ends_at: string; status: string; agenda?: string }[];
  visits: { id: string; status: string; checkin_at: string; visit_outcome?: string; notes?: string; contact_name?: string; visit_form?: SchoolVisitAnswers }[];
}
export interface Today {
  date: string; manager: boolean; label?: string;
  target?: number; conversions?: Array<{rep:string; won:number}>; budget_approver?: boolean;
  campus?: { schools: number; verified: number; candidates: number };
  workload?: { overdue: number; appointments: number; first_contacts: number };
  next_field_day?: { id: string; date: string; hub?: string; stops: number; status?: 'PLANNED'|'ACTIVE'; released: boolean } | null;
  rows: (Pick<SchoolRow,'account_id'|'school_name'|'mandal'|'cluster'|'priority'> &
    { kind: 'OVERDUE'|'APPOINTMENT'|'FIRST_CONTACT'; id?: string; at?: string; detail?: string; lead_id?: string; crm_task_id?: string })[];
}
export interface Day {
  id: string; date: string; source_label: string; status: string; territory_activity?: 'FIELD'|'OFFICE';
  territory_hub?: string; territory_note?: string; planned_count?: number; released_at?: string; road_meters?: number | null; planned_total_rupees?: string | null;
}
export interface Stop {
  id: string; school_account_id: string; school_name: string; status: string; pin_state: PinState;
  appointment_at?: string; territory_confirmed_at?: string; maps_url?: string; lat?: number; lng?: number;
}
export interface Leg { from: string; to: string; meters?: number; seconds?: number; reason?: string; provisional?: boolean }
export interface Trip {
  vehicle: Vehicle; signature?: string; released_at?: string; stale?: boolean; legs: Leg[]; road_meters?: number | null;
  planned_fuel_rupees?: string | null; planned_total_rupees?: string | null; other_cost: string;
  odometer_start?: string; odometer_end?: string; actual_spend?: string; receipt_id?: string;
  stop_odometers?: Record<string, number>; hold?: string[]; estimated_liters?: number; remaining_before_trip?: number;
}
export interface Budget {
  month: string; cap_type?: 'REP'|'TEAM'; cap?: string; reserve: number|string; fuel_rate: number|string;
  fuel_rate_label: string; motorcycle_kmpl: number|string; car_kmpl: number|string;
  field_allowance?: string; per_stop_allowance?: string; per_km_allowance?: string; monthly_allowance?: string;
}
export interface Settings { base: { lat: number; lng: number; source: string; approximate?: boolean } | null; budget: Budget }
export interface TripDetails extends Settings { day: Day; stops: Stop[]; trip: Trip | null }
export interface Asset { id: string; title: string; published: boolean; content_type: string; created_at: string }
export interface DirectoryUser { id: string; full_name: string; email: string; role: string; employee_id?: string }
export interface TerritoryReport {
  reps: Array<{ user_id: string; source_label: string; schools: number; unresolved_pins: number; visits: number; demos_booked: number; overdue: number }>;
  market: { reference_schools: number; coverage_rows: number };
  held_total: number;
  import_holds: ImportPreview['review'];
  issues: Array<Pick<Event,'id'|'created_at'|'details'> & { account_id: string; school_name: string }>;
}
export interface ImportPreview {
  id: string; counts: Record<string,number>; actions: Record<string,number>; matches_baseline: boolean;
  bindings: Array<DirectoryUser & { source_label: string }>;
  review: Array<{ source_id: string; school_name: string; customer_match: boolean; unlinked_enquiry?: boolean; candidates: Array<{id: string; name: string}> }>;
}
export interface ImportResult { assigned: number; created: number; linked: number; held: string[] }
export interface ResearchRow {
  id: string; school_name?: string; settlement?: string; district: string; mandal: string; locality?: string; level?: string;
  data: Record<string,string>;
}
export interface LocationFix { lat: number; lng: number; accuracy: number | null; captured_at: string }
export interface VisitPayload {
  outcome: string; contact_name: string; notes: string; next_action: string; follow_at?: string; qualification: Record<string,string>;
  location_note: string; gps: LocationFix | null; client_key: string; event_time: string; expected_actor_id?: string; visit_form?: SchoolVisitAnswers;
}
export interface Mileage { kmpl: number|null; intervals: number; km: number; liters: number; refills: Array<{ id: string; filled_at: string; odometer: string; liters: string; full_tank: boolean }> }

async function get<T>(path: string, params?: object, signal?: AbortSignal): Promise<T> {
  return (await crmClient.get<T>(base + path, { params, signal })).data;
}
async function post<T>(path: string, body: object): Promise<T> {
  return (await crmClient.post<T>(base + path, body)).data;
}
async function put<T>(path: string, body: object): Promise<T> {
  return (await crmClient.put<T>(base + path, body)).data;
}

export async function pickFile(type: string | string[]) {
  const result = await DocumentPicker.getDocumentAsync({ type, copyToCacheDirectory: true });
  return result.canceled ? null : result.assets[0];
}
type PickedFile = NonNullable<Awaited<ReturnType<typeof pickFile>>>;

async function appendFile(form: FormData, field: string, file: PickedFile) {
  if (Platform.OS === 'web') {
    const blob = file.file || await (await fetch(file.uri)).blob();
    form.append(field, blob, file.name);
  } else {
    form.append(field, { uri: file.uri, name: file.name, type: file.mimeType || 'application/octet-stream' } as unknown as Blob);
  }
}

export function publicBrochureUrl(id: string) {
  const origin = getCrmBaseUrl() || (typeof window !== 'undefined' ? window.location.origin : '');
  return `${origin.replace(/\/$/,'')}${base}/brochures/${encodeURIComponent(id)}`;
}

export async function shareBrochure(asset: Asset) {
  const url = publicBrochureUrl(asset.id);
  if (Platform.OS === 'web' || !await Sharing.isAvailableAsync()) return Linking.openURL(`${url}?download=1`);
  const extension = asset.content_type === 'application/pdf' ? 'pdf' : asset.content_type === 'image/png' ? 'png' : 'jpg';
  const file = await FileSystem.downloadAsync(url,`${FileSystem.cacheDirectory}schoolims-${asset.id}.${extension}`);
  if (file.status !== 200) throw new Error('The brochure could not be downloaded');
  try { await Sharing.shareAsync(file.uri, { mimeType: asset.content_type, dialogTitle: asset.title }); }
  finally { await FileSystem.deleteAsync(file.uri, { idempotent: true }); }
}

export const territoryApi = {
  today: (params?: { kind?: string; offset?: number }, signal?: AbortSignal) => get<Today>('/today', params, signal),
  schools: (params: object, signal?: AbortSignal) => get<{rows: SchoolRow[]; next: string|null}>('/schools', params, signal),
  schoolDistricts: (signal?: AbortSignal) => get<string[]>('/schools/districts', undefined, signal),
  schoolMandals: (signal?: AbortSignal, district?: string) =>
    get<string[]>('/schools/mandals', district ? { district } : undefined, signal),
  school: (id: string) => get<School>(`/schools/${id}`),
  schoolEvent: (id: string, payload: object) => post(`/schools/${id}/events`,payload),
  pin: (id: string, payload: object) => put(`/schools/${id}/pin`,payload),
  visit: (id: string, payload: VisitPayload) => post(`/schools/${id}/visits`,payload),
  demo: (id: string, payload: object) => post(`/schools/${id}/demos`,payload),
  contact: (id: string, payload: object) => post(`/schools/${id}/contacts`,payload),
  followup: (id: string, followup: string) => put(`/schools/${id}/followups/${followup}`,{}),
  transfer: (id: string, payload: object) => post(`/schools/${id}/transfer`,payload),
  days: (params?: object) => get<Day[]>('/days',params),
  day: (id: string) => get<TripDetails>(`/days/${id}`),
  draft: (monday: string) => post<{field:number; office:number; stops:number}>('/days/draft',{monday}),
  appointment: (day: string, stop: string, at: string) => put(`/days/${day}/stops/${stop}/appointment`,{at}),
  route: (id: string, payload: object) => post<Trip & { review?: Settings & { stops: Stop[] } }>(`/days/${id}/route`,payload),
  dayStatus: (id: string, action: 'START'|'END') => put(`/days/${id}/status`,{action}),
  actual: (id: string, payload: object) => put<Trip>(`/days/${id}/actual`,payload),
  settings: (month: string) => get<Settings>('/settings',{month}),
  base: (payload: object) => put('/settings/base',payload),
  budget: (payload: object) => put<Budget>('/settings/budget',payload),
  mileage: (vehicle: Vehicle, vehicle_label: string) => get<Mileage>('/mileage',{vehicle,vehicle_label}),
  refill: (payload: object) => post<Mileage>('/mileage',payload),
  assets: () => get<Asset[]>('/assets'),
  publish: (id: string, published: boolean) => put(`/assets/${id}/publication`,{published}),
  assetLink: (id: string) => get<{url:string}>(`/assets/${id}/link`),
  visitChecklists: (rep: string, offset: number) => get<VisitChecklistPage>('/management/visits', {rep, offset}),
  report: () => get<TerritoryReport>('/management/report'),
  directory: () => get<DirectoryUser[]>('/management/directory'),
  research: (params: object) => get<{rows: ResearchRow[]; next: string|null}>('/management/research',params),
  export: () => get<string>('/management/export'),
  async preview(files: Partial<Record<SourceFile,PickedFile>>, bindings: Record<string,string>) {
    const form = new FormData();
    for (const name of sourceFiles) {
      const file = files[name];
      if (!file) throw new Error(`Choose the ${name} file`);
      await appendFile(form,name,file);
    }
    form.append('bindings',JSON.stringify(bindings));
    return (await crmClient.post<ImportPreview>(base + '/management/imports',form)).data;
  },
  async importCandidates(file: PickedFile) {
    const form = new FormData();
    await appendFile(form,'file',file);
    return (await crmClient.post<{candidates:number;priority_a:number;uploaded:number}>(base + '/management/map-candidates',form)).data;
  },
  apply: (id: string, accept_unresolved: boolean) => post<ImportResult>(`/management/imports/${id}/apply`,{ confirm:true, accept_unresolved }),
  async upload(file: PickedFile, title: string, kind: 'BROCHURE'|'RECEIPT') {
    const form = new FormData();
    form.append('kind',kind);
    form.append('title',title);
    await appendFile(form,'file',file);
    return (await crmClient.post<Asset>(base + '/assets',form)).data;
  },
};

export function whatsappNumber(phone: string): string | null {
  const digits = phone.replace(/[\s()\-+]/g,'');
  if (/^91[6-9]\d{9}$/.test(digits)) return digits;
  if (/^[6-9]\d{9}$/.test(digits)) return '91' + digits;
  if (/^0[6-9]\d{9}$/.test(digits)) return '91' + digits.slice(1);
  return null;
}

export function whatsappLink(phone: string, message: string) {
  const number = whatsappNumber(phone);
  if (!number) throw new Error('Choose a valid Indian mobile number');
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

export function newTerritoryKey() {
  return `territory-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,12)}`;
}

interface RequestError { response?: { status?: number; data?: { error?: string } }; message?: string }
export function errorText(error: unknown) {
  const e = error as RequestError;
  return e?.response?.data?.error || e?.message || 'Please try again';
}
function shouldRetry(error: unknown) {
  const status = (error as RequestError)?.response?.status;
  return !status || status === 429 || status >= 500;
}
const draftKey = (user: string, school: string) => `territory:visit:v1:${user}:${school}`;
export async function restoreVisit(user: string, school: string): Promise<{payload:VisitPayload; queued:boolean; checks?:string[]}|null> {
  const raw = await AsyncStorage.getItem(draftKey(user,school));
  return raw ? JSON.parse(raw) : null;
}
export async function storeVisit(user: string, school: string, payload: VisitPayload, queued = false) {
  await AsyncStorage.setItem(draftKey(user,school),JSON.stringify({payload,queued}));
}
export async function submitVisit(user: string, school: string, payload: VisitPayload) {
  await storeVisit(user,school,payload);
  try {
    await territoryApi.visit(school,{...payload,expected_actor_id:user});
    await AsyncStorage.removeItem(draftKey(user,school));
    return 'saved';
  } catch (error) {
    if (!shouldRetry(error)) throw error;
    await storeVisit(user,school,payload,true);
    return 'queued';
  }
}
