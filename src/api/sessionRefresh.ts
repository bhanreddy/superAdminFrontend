import axios, { AxiosInstance, InternalAxiosRequestConfig } from 'axios';
import { getStoredAccessToken, getStoredRefreshToken, getTokenScope, withTokenLock } from './tokens';
import { resolveSuperAdminApiBaseUrl } from './resolveBaseUrls';

const AUTH_PATH = '/api/super-admin/auth';
let authBaseUrl = resolveSuperAdminApiBaseUrl();
let onAuthInvalidated: (() => void) | null = null;

type SessionRequest = InternalAxiosRequestConfig & {
  sessionAuth?: {
    scope: ReturnType<typeof getTokenScope>;
    baseUrl: string;
    accessToken: string | null;
    retried: boolean;
  };
};
type SessionAuth = NonNullable<SessionRequest['sessionAuth']>;
const refreshAttempts = new Map<SessionAuth['scope'], Promise<string | null>>();

export function setSessionBackendUrl(url: string): void {
  authBaseUrl = url;
}

export function setAuthInvalidationHandler(handler: (() => void) | null): void {
  onAuthInvalidated = handler;
}

function sessionId(token: string | null): string | undefined {
  if (!token || typeof atob !== 'function') return undefined;
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(payload)).sid;
  } catch {
    return undefined;
  }
}

async function rotateStoredTokens(auth: SessionAuth) {
  return withTokenLock(auth.scope, async (storage) => {
    if (auth.scope !== getTokenScope()) return null;
    const currentAccessToken = await getStoredAccessToken(auth.scope);
    if (currentAccessToken && currentAccessToken !== auth.accessToken) {
      const requestSession = sessionId(auth.accessToken);
      if (requestSession && requestSession !== sessionId(currentAccessToken)) return null;
      // A different request or tab already rotated this token.
      return currentAccessToken;
    }

    const refreshToken = await getStoredRefreshToken(auth.scope);
    if (refreshToken) {
      let response;
      try {
        response = await axios.post(`${auth.baseUrl}${AUTH_PATH}/refresh`, {
          refresh_token: refreshToken,
        }, { timeout: 30000 });
      } catch (error) {
        if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
      }

      if (response) {
        const { access_token, refresh_token } = response.data;
        if (typeof access_token !== 'string' || !access_token
          || typeof refresh_token !== 'string' || !refresh_token) {
          throw new Error('Invalid session refresh response');
        }
        if (auth.scope !== getTokenScope()) return null;
        await storage.replace(access_token, refresh_token);
        return access_token;
      }
    } else if (!currentAccessToken && !auth.accessToken) {
      return null;
    }

    if (await storage.clear()) onAuthInvalidated?.();
    return null;
  });
}

function refreshAfterRejection(auth: SessionAuth): Promise<string | null> {
  const pending = refreshAttempts.get(auth.scope);
  if (pending) return pending;

  const attempt = rotateStoredTokens(auth).finally(() => refreshAttempts.delete(auth.scope));
  refreshAttempts.set(auth.scope, attempt);
  return attempt;
}

export function attachSessionInterceptors(client: AxiosInstance): void {
  client.interceptors.request.use(async (config: SessionRequest) => {
    const path = config.url?.split('?')[0];
    if (path === `${AUTH_PATH}/login` || path === `${AUTH_PATH}/ca/login`) return config;

    const auth = config.sessionAuth;
    const scope = auth?.scope ?? getTokenScope();
    const baseUrl = auth?.baseUrl ?? authBaseUrl;
    const accessToken = auth?.retried ? auth.accessToken : await getStoredAccessToken(scope);
    if (scope !== getTokenScope() || baseUrl !== authBaseUrl) {
      throw new axios.CanceledError('The active session changed.');
    }
    config.sessionAuth = { scope, baseUrl, accessToken, retried: auth?.retried ?? false };
    if (accessToken) config.headers.set('Authorization', `Bearer ${accessToken}`);
    return config;
  });

  client.interceptors.response.use(undefined, async (error) => {
    const config: SessionRequest | undefined = error.config;
    const auth = config?.sessionAuth;
    const status = error.response?.status;
    // An older server could mint a refresh JWT with the session ID as its subject.
    const legacyRefresh = status === 403 && config?.url === `${AUTH_PATH}/me`
      && error.response.data?.error === 'Account not found';
    if (config && auth && !auth.retried && (status === 401 || legacyRefresh)) {
      const accessToken = await refreshAfterRejection(auth);
      if (accessToken) {
        auth.accessToken = accessToken;
        auth.retried = true;
        return client(config);
      }
    }
    throw error;
  });
}
