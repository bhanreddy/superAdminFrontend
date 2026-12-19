globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { join } = require('node:path');
const { uiLoader, frontend, pressable, textOf } = require('./helpers.cjs');
const file = name => join(frontend, 'src', name);
const model = uiLoader()(file('screens/founder/collectionModel.ts'));
const school = { id: '1', name: 'Central School', code: 'CS', cluster_id: 'east', kind: 'school', is_active: true };
const medical = { ...school, name: 'City Clinic', kind: 'medical', is_active: false };

test('client search includes inactive records and distinguishes verticals and clusters', () => {
  const clients = [school, medical, { ...school, cluster_id: 'west' }];
  assert.equal(new Set(clients.map(model.clientKey)).size, 3);
  assert.deepEqual(model.filterClients(clients, 'east cs', 'medical'), [medical]);
  assert.deepEqual(model.filterClients(clients, 'WEST central', 'ALL'), [clients[2]]);
  assert.deepEqual(model.filterClients(clients, '', 'ALL'), clients);
});

test('amount accepts grouped rupees and paise without silently changing invalid amounts', () => {
  for (const value of ['1,23,456.78', '123,456.78', '123456.78']) assert.equal(model.parseCollectionAmount(value), 123456.78);
  for (const value of ['1,2', '3.333', '0', '-10', '2e8', '', '10000000000']) assert.equal(model.parseCollectionAmount(value), null);
});

async function render({ clients = [school, medical], role, partial = false, failOnce = false, rows = [] } = {}) {
  const writes = [], reads = [];
  let attempts = 0;
  const api = {
    listClients: async () => {
      const incomplete = partial && ++attempts === 1;
      return { data: incomplete ? [school] : clients, cluster_unreachable: incomplete };
    },
    getConfig: async () => ({}),
    listDocuments: async () => ({ data: [] }),
  };
  const db = {
    listBusinessUnits: async () => [{ id: 'unit', name: 'Books', is_active: true }],
    formatInr: n => 'INR ' + n,
    listCollections: async params => {
      reads.push(params);
      const visible = rows.filter(r => params.status === 'ALL' || params.status === r.status);
      return { rows: visible, total: visible.length, summary: {} };
    },
    createCollection: async body => {
      writes.push(body);
      if (failOnce && writes.length === 1) throw Error('Network unavailable');
      const row = { ...body, status: 'PENDING', id: 'p', created_at: '2026-11-01',
        client_name: clients.find(c => model.clientKey(c) === model.clientKey(body.client || {}))?.name, business_unit_name: 'Books' };
      rows.push(row);
      return row;
    },
    approveCollection: async id => { writes.push({ id }); rows[0].status = 'APPROVED'; },
    rejectCollection: async (id, reason) => { writes.push({ id, reason }); rows[0].status = 'REJECTED'; },
  };
  const load = uiLoader({
    'react-native': { StatusBar: 'StatusBar', KeyboardAvoidingView: 'KeyboardAvoidingView', Switch: 'Switch' },
    'expo-router': { useRouter: () => ({}), useLocalSearchParams: () => ({ tab: 'collections' }) },
    [file('hooks/useAuth.ts')]: { useAuth: () => ({ isSuperAdmin: !role, founder: role ? { role } : null }) },
    [file('api/books.ts')]: { requestKey: () => 'test-request' },
    [file('api/billing.ts')]: api,
    [file('screens/founder/NexCoinsSandboxRefunds.tsx')]: () => null,
    [file('services/founderSupabase.ts')]: db,
  });
  const Billing = load(file('screens/founder/BillingScreen.tsx')).default;
  let screen;
  await act(async () => { screen = create(React.createElement(Billing)); });
  const button = label => pressable(screen.root, label);
  return {
    writes, reads, button,
    text: () => textOf(screen.root),
    press: async label => {
      const node = button(label);
      assert.ok(node, 'Expected ' + label);
      await act(async () => node.props.onPress({ stopPropagation() {} }));
    },
    fill: async (label, text) => {
      const input = screen.root.findAllByType('TextInput').find(node => node.props.accessibilityLabel === label);
      assert.ok(input, 'Missing ' + label);
      await act(async () => input.props.onChangeText(text));
    },
    close: () => act(() => screen.unmount()),
  };
}

test('History opens on All time and shows the number of an issued receipt', async () => {
  const row = { id: 'receipt', client_name: school.name, status: 'APPROVED', amount: 120,
    year: 2025, month: 12, created_at: '2025-12-01', receipt_number: 'RCT-01', payment_mode: null };
  const f = await render({ rows: [row] });
  try {
    await f.press('History');
    assert.equal(f.reads.at(-1).period, 'ALL');
    assert.match(f.text(), /RCT-01/);
    await f.press('View Central School, Approved, INR 120, ' + model.collectionPeriod(row));
    assert.match(f.text(), /Receipt number/);
    assert.equal(f.button('Approve'), undefined);
  } finally { f.close(); }
});

test('partial directory retries, admin without founder selects a client, retries save and approves', async () => {
  const f = await render({ partial: true, failOnce: true });
  try {
    assert.match(f.text(), /incomplete/);
    await f.press('Retry');
    assert.match(f.text(), /City Clinic/);
    await f.press('New collection');
    await f.press('Select City Clinic, Medical shop, east');
    await f.fill('Amount received (₹)', '1,200.50');
    await f.fill('Reference or notes (optional)', ' TX123 ');
    await f.press('Save collection');
    assert.match(f.text(), /Network unavailable/);
    await f.press('Save collection');
    assert.deepEqual(f.writes[0], f.writes[1]);
    assert.equal(f.writes[0].amount, 1200.5);
    assert.equal(f.writes[0].notes, 'TX123');
    assert.deepEqual(f.writes[0].client, { id: '1', cluster_id: 'east', kind: 'medical' });
    assert.deepEqual(f.reads.at(-1).client, f.writes[0].client);
    assert.equal(f.reads.at(-1).period, 'ALL');
    await f.press('Review City Clinic, Pending, INR 1200.5, ' + model.collectionPeriod(f.writes[0]));
    await f.press('Approve');
    assert.deepEqual(f.writes.at(-1), { id: 'p' });
    assert.match(f.text(), /Collection approved/);
  } finally { f.close(); }
});

test('search can reach the last page and an approver never sees create actions', async () => {
  const clients = Array.from({ length: 55 }, (_, i) => ({ ...school, id: String(i), name: 'Client ' + i }));
  const f = await render({ clients, role: 'APPROVER' });
  try {
    assert.equal(f.button('New collection'), undefined);
    assert.equal(f.button('Record payment for Client 0'), undefined);
    await f.press('Next');
    await f.press('Next');
    assert.ok(f.button('History for Client 54'));
    await f.fill('Search name, code or cluster', 'Client 54');
    await f.press('History for Client 54');
    assert.equal(f.reads.at(-1).client.id, '54');
  } finally { f.close(); }
});

test('unit-only collections still work without any billing clients', async () => {
  const f = await render({ clients: [] });
  try {
    await f.press('New collection');
    await f.press('Use a business unit only');
    await f.press('Business unit');
    await f.press('Books');
    await f.fill('Amount received (₹)', '50');
    await f.press('Save collection');
    assert.equal(f.writes[0].business_unit_id, 'unit');
    assert.equal(f.writes[0].client, undefined);
    await f.press('Review Books, Pending, INR 50, ' + model.collectionPeriod(f.writes[0]));
    await f.press('Reject');
    await f.fill('Reason for rejection', 'Duplicate');
    await f.press('Confirm rejection');
    assert.deepEqual(f.writes.at(-1), { id: 'p', reason: 'Duplicate' });
  } finally { f.close(); }
});
