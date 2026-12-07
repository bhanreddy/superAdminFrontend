import { Platform } from 'react-native';

let _TokenStore: {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

if (Platform.OS === 'web') {
  _TokenStore = {
    getItem: async (key) => localStorage.getItem(key),
    setItem: async (key, value) => {
      localStorage.setItem(key, value);
    },
    removeItem: async (key) => {
      localStorage.removeItem(key);
    },
  };
} else {
  const SecureStore = require('expo-secure-store');
  _TokenStore = {
    getItem: (key: string) => SecureStore.getItemAsync(key),
    setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
    removeItem: (key: string) => SecureStore.deleteItemAsync(key),
  };
}

export const TokenStore = _TokenStore;

// Axios preserves the identity of this scope when it copies a request for retry.
class TokenScope {
  constructor(readonly prefix: string) {}
}

let activeScope = new TokenScope('');
const pendingWrites = new Map<string, Promise<unknown>>();

export function setTokenClusterPrefix(clusterId: string): void {
  if (activeScope.prefix !== clusterId) activeScope = new TokenScope(clusterId);
}

export function getTokenScope(): TokenScope {
  return activeScope;
}

function tokenPrefix(scope: TokenScope): string {
  return scope.prefix ? `nexsyrus_${scope.prefix}` : 'superadmin';
}

export async function getStoredAccessToken(scope = activeScope): Promise<string | null> {
  return TokenStore.getItem(`${tokenPrefix(scope)}_access_token`);
}

export async function getStoredRefreshToken(scope = activeScope): Promise<string | null> {
  return TokenStore.getItem(`${tokenPrefix(scope)}_refresh_token`);
}

/** Coordinate refresh-token rotation with other requests, browser tabs, and storage writes. */
export async function withTokenLock<T>(
  scope: TokenScope,
  operation: (storage: {
    replace: (accessToken: string, refreshToken: string) => Promise<void>;
    clear: () => Promise<boolean>;
  }) => Promise<T>,
): Promise<T> {
  const prefix = tokenPrefix(scope);
  const accessKey = `${prefix}_access_token`;
  const refreshKey = `${prefix}_refresh_token`;
  const run = () => operation({
    replace: async (accessToken, refreshToken) => {
      await TokenStore.setItem(refreshKey, refreshToken);
      await TokenStore.setItem(accessKey, accessToken);
    },
    clear: async () => {
      if (scope !== activeScope) return false;
      await TokenStore.removeItem(refreshKey);
      await TokenStore.removeItem(accessKey);
      if (scope !== activeScope) return false;
      activeScope = new TokenScope(scope.prefix);
      return true;
    },
  });

  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request(`${prefix}_session`, run);
  }

  const previous = pendingWrites.get(prefix) ?? Promise.resolve();
  const next = previous.catch(() => {}).then(run);
  pendingWrites.set(prefix, next);
  try {
    return await next;
  } finally {
    if (pendingWrites.get(prefix) === next) pendingWrites.delete(prefix);
  }
}

export async function storeTokens(accessToken: string, refreshToken: string, scope = activeScope): Promise<void> {
  await withTokenLock(scope, async (storage) => {
    if (scope !== activeScope) throw new Error('The active workspace changed during sign-in.');
    await storage.replace(accessToken, refreshToken);
    if (scope === activeScope) activeScope = new TokenScope(scope.prefix);
  });
}

export async function clearTokens(scope = activeScope): Promise<boolean> {
  return withTokenLock(scope, (storage) => storage.clear());
}
