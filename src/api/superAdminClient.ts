import axios from 'axios';
import { resolveSuperAdminApiBaseUrl } from './resolveBaseUrls';
import { attachSessionInterceptors, setSessionBackendUrl } from './sessionRefresh';

export { setAuthInvalidationHandler } from './sessionRefresh';

export const superAdminClient = axios.create({
  baseURL: resolveSuperAdminApiBaseUrl(),
  timeout: 30000,
});

/** Update the workspace API and session issuer when ClusterContext switches clusters. */
export function setGlobalBackendUrl(url: string): void {
  const baseUrl = url.trim().replace(/\/+$/, '');
  setSessionBackendUrl(baseUrl);
  superAdminClient.defaults.baseURL = baseUrl;
}

attachSessionInterceptors(superAdminClient);
