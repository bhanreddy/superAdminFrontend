import axios from 'axios';
import { resolveSuperAdminApiBaseUrl } from './resolveBaseUrls';
import { attachSessionInterceptors } from './sessionRefresh';

/**
 * Central CRM traffic stays on the configured SuperAdmin API when the
 * workspace client switches clusters.
 */
const crmBaseUrl = resolveSuperAdminApiBaseUrl();

export function getCrmBaseUrl(): string {
  return crmBaseUrl;
}

export const crmClient = axios.create({
  baseURL: crmBaseUrl,
  timeout: 30000,
});

attachSessionInterceptors(crmClient);
