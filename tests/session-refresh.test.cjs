const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const axios = require('axios');
const { frontend, loader } = require('./helpers.cjs');

const AUTH = '/api/super-admin/auth';
const CLUSTER_URL = 'https://workspace.example.invalid';
const jwt = (sid, issuedAt) => ['header', Buffer.from(JSON.stringify({ sid, iat: issuedAt })).toString('base64url'), 'signature'].join('.');

async function setup(respond, { initialAccess = jwt('test-session', 1) } = {}) {
  const storage = new Map();
  const requests = [];
  const testAxios = Object.assign(axios.create({
    adapter: async (config) => {
      requests.push(config);
      const [status, data] = await respond(config);
      const response = { status, data, config, headers: {} };
      if (status >= 400) throw new axios.AxiosError('Request failed', undefined, config, undefined, response);
      return response;
    },
  }), { isAxiosError: axios.isAxiosError, CanceledError: axios.CanceledError });
  const load = loader({
    'axios': testAxios,
    'react-native': { Platform: { OS: 'ios' } },
    'expo-secure-store': {
      getItemAsync: async (key) => storage.get(key) ?? null,
      setItemAsync: async (key, value) => { storage.set(key, value); },
      deleteItemAsync: async (key) => { storage.delete(key); },
    },
  });
  const tokens = load(path.join(frontend, 'src/api/tokens.ts'));
  const { superAdminClient, setAuthInvalidationHandler, setGlobalBackendUrl } =
    load(path.join(frontend, 'src/api/superAdminClient.ts'));
  const { crmClient } = load(path.join(frontend, 'src/api/crmClient.ts'));
  tokens.setTokenClusterPrefix('test-cluster');
  setGlobalBackendUrl(CLUSTER_URL);
  if (initialAccess) await tokens.storeTokens(initialAccess, 'old-refresh');
  return { tokens, requests, superAdminClient, crmClient, setAuthInvalidationHandler };
}

test('expired workspace and CRM requests share one refresh and retry with the renewed token', async () => {
  const renewed = jwt('test-session', 2);
  let resolveDelayedRequest;
  const delayedRequest = new Promise((resolve) => { resolveDelayedRequest = resolve; });
  const { superAdminClient, crmClient, requests, tokens } = await setup(async (config) => {
    if (config.url === CLUSTER_URL + AUTH + '/refresh') {
      assert.deepEqual(JSON.parse(config.data), { refresh_token: 'old-refresh' });
      return [200, { access_token: renewed, refresh_token: 'next-refresh' }];
    }
    if (config.headers.get('Authorization') === `Bearer ${renewed}`) return [200, { success: true }];
    if (config.url === '/crm-delayed') await delayedRequest;
    return [401, {}];
  });
  const crmInFlight = crmClient.get('/crm-delayed');
  const results = await Promise.all([superAdminClient.get(AUTH + '/me'), crmClient.get('/crm')]);
  resolveDelayedRequest();
  results.push(await crmInFlight);
  assert.ok(results.every((result) => result.data.success));
  assert.equal(requests.filter(({ url }) => url.endsWith('/refresh')).length, 1);
  assert.equal(await tokens.getStoredAccessToken(), renewed);
  assert.equal(await tokens.getStoredRefreshToken(), 'next-refresh');
});

test('a temporary refresh failure preserves the session, while an expired refresh clears it', async () => {
  let refreshStatus = 503;
  const { superAdminClient, tokens, setAuthInvalidationHandler } = await setup(async (config) =>
    config.url.endsWith('/refresh') ? [refreshStatus, {}] : [401, {}]);
  let invalidations = 0;
  setAuthInvalidationHandler(() => { invalidations += 1; });

  await assert.rejects(superAdminClient.get(AUTH + '/me'), (error) => error.response.status === 503);
  assert.equal(await tokens.getStoredRefreshToken(), 'old-refresh');
  assert.equal(invalidations, 0);
  refreshStatus = 401;
  await assert.rejects(superAdminClient.get(AUTH + '/me'), (error) => error.response.status === 401);
  assert.equal(await tokens.getStoredAccessToken(), null);
  assert.equal(await tokens.getStoredRefreshToken(), null);
  assert.equal(invalidations, 1);
});

test('a stored JWT from the old refresh endpoint can recover on startup', async () => {
  const renewed = jwt('test-session', 2);
  const { superAdminClient } = await setup(async (config) => {
    if (config.url.endsWith('/refresh')) return [200, { access_token: renewed, refresh_token: 'next-refresh' }];
    if (config.headers.get('Authorization') === `Bearer ${renewed}`) return [200, { user: { id: 'real-user' } }];
    return [403, { error: 'Account not found' }];
  });
  assert.equal((await superAdminClient.get(AUTH + '/me')).data.user.id, 'real-user');
});

test('incorrect login credentials do not trigger refresh or clear an existing session', async () => {
  const { superAdminClient, tokens, requests } = await setup(async () => [401, {}]);
  for (const route of ['/login', '/ca/login']) {
    await assert.rejects(superAdminClient.post(AUTH + route, {}), (error) => error.response.status === 401);
  }
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ headers }) => !headers.has('Authorization')));
  assert.equal(await tokens.getStoredRefreshToken(), 'old-refresh');
});
