import axios from 'axios';
import { crmClient, getCrmBaseUrl } from '../../api/crmClient';

const channel = 'nexsyrus-revenue';
const prefix = '/api/super-admin/revenue-os';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type RevenueDownload = { name: string; data: string };
type RevenueBridgeOptions = {
  request: unknown;
  signal: AbortSignal;
  openDeal: (id: string) => void;
  shareFile?: (file: RevenueDownload) => Promise<void>;
};

export function revenueViewUrl(base?: string) {
  return new URL(getCrmBaseUrl() + prefix + '/view/index.html', base);
}

export async function answerRevenueRequest({ request, signal, openDeal, shareFile }: RevenueBridgeOptions) {
  if (typeof request !== 'object' || request === null) return;
  const message = request as { channel: unknown; kind: unknown; id: number; payload: unknown };
  if (message.channel !== channel || !Number.isSafeInteger(message.id) || signal.aborted) return;
  const reply = { channel, kind: 'result', id: message.id };

  try {
    if (message.kind === 'open-deal' && typeof message.payload === 'string' && uuid.test(message.payload)) {
      openDeal(message.payload);
      return { ...reply, ok: true };
    }
    if (message.kind !== 'command' || typeof message.payload !== 'object' || message.payload === null) return;
    const command = message.payload as { op?: string };
    const { data } = await crmClient.post(prefix + '/command', command, { signal });
    if (signal.aborted) return;
    if (shareFile && (command.op === 'export' || command.op === 'template')) {
      await shareFile(data);
      return { ...reply, ok: true };
    }
    return { ...reply, ok: true, data };
  } catch (error) {
    if (signal.aborted) return;
    const response = axios.isAxiosError(error) ? error.response : undefined;
    const status = response?.status;
    const detail = response?.data?.error;
    return {
      ...reply,
      ok: false,
      status,
      error: typeof detail === 'string' ? detail : 'SuperAdmin could not complete the Revenue OS request.',
    };
  }
}
