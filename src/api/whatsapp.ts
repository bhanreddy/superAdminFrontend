import { superAdminClient as api } from './superAdminClient';

export type LeadStatus = 'new' | 'replied' | 'qualified' | 'completed' | 'stopped';
export type LeadAction = 'pause' | 'resume' | 'qualify';

export interface Session {
  status: 'disconnected' | 'connecting' | 'qr_ready' | 'connected' | 'logged_out';
  connectedPhone: string | null;
  lastConnectedAt: string | null;
  qrDataUrl: string | null;
  testMode: boolean;
  allowlistCount: number;
  timezone: string;
  automationEnabled: boolean;
  configured: boolean;
}

export interface Settings {
  enabled: boolean;
  keywords: string[];
  welcome_message: string;
  followup_1_delay_hours: number;
  followup_1_message: string;
  followup_2_delay_hours: number;
  followup_2_message: string;
  business_hours_start: string;
  business_hours_end: string;
  brochure_file_url: string | null;
}

export interface Lead {
  id: string;
  client_name: string;
  chat_id: string;
  phone: string | null;
  status: LeadStatus;
  keyword_matched: string;
  followup_step: number;
  automation_paused: boolean;
  next_followup_at: string | null;
}

export interface Message {
  id: string;
  created_at: string;
  direction: 'inbound' | 'outbound';
  sender_type: 'client' | 'human' | 'bot';
  message_type: 'text' | 'document';
  body: string;
  delivery_state: 'recorded' | 'pending' | 'uncertain';
}

const root = '/api/super-admin/whatsapp';
export const whatsapp = {
  session: async () => (await api.get<Session>(root + '/session')).data,
  connect: () => api.post(root + '/session/start'),
  logout: () => api.post(root + '/session/logout'),
  settings: async () => (await api.get<Settings>(root + '/settings')).data,
  save: async (settings: Settings) => (await api.put<Settings>(root + '/settings', settings)).data,
  leads: async (status: string, keyword: string, page: number) =>
    (
      await api.get<{ leads: Lead[]; more: boolean; keywords: string[] }>(root + '/leads', {
        params: { status, keyword, page },
      })
    ).data,
  messages: async (id: string, page: number) =>
    (await api.get<{ messages: Message[]; more: boolean }>(`${root}/leads/${id}/messages`, { params: { page } }))
      .data,
  update: async (id: string, action: LeadAction) =>
    (await api.patch<Lead>(`${root}/leads/${id}`, { action })).data,
};

export function failure(error: unknown) {
  const details = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
  return details || 'Could not reach Super Admin. Check your connection and retry.';
}

export function formatTime(value: string | null, timeZone: string) {
  if (!value) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone,
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(value));
}
