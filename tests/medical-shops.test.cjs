globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { frontend, uiLoader, textOf, pressable } = require('./helpers.cjs');

const file = name => path.join(frontend, 'src', name);
const shop = {
  id: 'owner', source: 'pos', cluster_id: 'main', medical_name: 'Central Pharmacy',
  owner_name: 'Owner', address_line_1: '12 Medical Road', onboarding_status: 'live',
  subscription_status: 'authenticated',
};

async function render(responses) {
  const toast = { showToast: () => {} };
  const load = uiLoader({
    'expo-router': { useRouter: () => ({}), useFocusEffect: fn => React.useEffect(fn, [fn]) },
    [file('contexts/ThemeContext.tsx')]: { useTheme: () => ({ colors: {}, layout: { mobileBreakpoint: 600 } }) },
    [file('api/superAdminClient.ts')]: { superAdminClient: { get: async url => {
      if (url === '/api/v1/medical/shops/owner/subscription?cluster_id=main') return { data: { success: true, data: { linked: true } } };
      assert.equal(url, '/api/v1/medical/shops');
      const data = responses.shift();
      if (data instanceof Error) throw data;
      return { data };
    } } },
    [file('components/ui/Toast.tsx')]: { useToast: () => toast },
    [file('components/ui/Input.tsx')]: { Input: 'Input' },
    [file('components/ui/ScreenHeader.tsx')]: { ScreenHeader: 'Header' },
    [file('components/ui/EmptyState.tsx')]: { EmptyState: 'ErrorState' },
    [file('components/ui/Button.tsx')]: { Button: 'Button' },
    [file('components/ui/Badge.tsx')]: { Badge: 'Badge' },
    [file('components/ui/Drawer.tsx')]: { Drawer: 'Drawer' },
    [file('components/ui/DataTable.tsx')]: { DataTable: 'Table' },
  });
  const Screen = load(path.join(frontend, 'app/(app)/medical/list.tsx')).default;
  let screen;
  await act(async () => { screen = create(React.createElement(Screen)); });
  return screen;
}

test('a failed, malformed or incomplete response never prompts first registration and can be retried', async () => {
  for (const failure of [new Error('offline'), { success: true }, { success: true, data: [], cluster_unreachable: true }]) {
    const screen = await render([failure, { success: true, data: [] }]);
    try {
      const error = screen.root.findByType('ErrorState');
      assert.equal(error.props.actionLabel, 'Retry');
      assert.equal(screen.root.findAllByType('Table').length, 0);
      assert.doesNotMatch(screen.root.findByType('Header').props.subtitle, /0 shops/);
      await act(async () => error.props.onAction());
      assert.equal(screen.root.findByType('Table').props.emptyTitle, 'No medical shops');
    } finally { await act(async () => screen.unmount()); }
  }
});

test('shop filters, free-form POS address and shop management actions work on a partial result', async () => {
  const screen = await render([{ success: true, data: [shop], cluster_unreachable: true }]);
  try {
    const table = () => screen.root.findByType('Table').props;
    assert.equal(screen.root.findByType('Header').props.subtitle, '1 shop shown');
    assert.match(textOf(screen.root), /incomplete/);
    const location = table().columns.find(c => c.key === 'city');
    assert.equal(location.render(shop).props.children[1].props.children, shop.address_line_1);
    const status = table().columns.find(c => c.key === 'status');
    assert.equal(status.render(shop).props.children[1].props.label, 'Authenticated');
    await act(async () => pressable(screen.root, 'Suspended').props.onPress());
    assert.equal(table().data.length, 0);
    assert.equal(table().emptyActionLabel, 'Show all shops');
    await act(async () => table().onEmptyAction());
    assert.equal(table().data.length, 1);
    await act(async () => table().onRowPress(shop));
    assert.match(textOf(screen.root), /Delete Shop/);
    assert.match(textOf(screen.root), /Verify Shop/);
    assert.ok(screen.root.findAllByType('Button').some(b => b.props.title === 'Save subscription'));
    await act(async () => pressable(screen.root, 'Edit Shop').props.onPress());
    assert.match(textOf(screen.root), /Change Password/);
    assert.ok(screen.root.findAllByType('Button').some(b => b.props.title === 'Save Changes'));
  } finally { await act(async () => screen.unmount()); }
});

async function renderAdd(t, { clusters = [{ cluster_id: 'main', label: 'Primary' }], result, params = {} } = {}) {
  const calls = { posts: [], routes: [], toasts: [], links: [], enquiries: [] };
  const toast = { showToast: (...args) => calls.toasts.push(args) };
  const load = uiLoader({
    'react-native': { KeyboardAvoidingView: 'KeyboardAvoidingView' },
    'expo-router': { useLocalSearchParams: () => params, useRouter: () => ({ replace: route => calls.routes.push(route) }) },
    [file('api/superAdminClient.ts')]: { superAdminClient: {
      get: async url => {
        assert.equal(url, '/api/super-admin/clusters/assign?vertical=medical');
        const data = clusters.shift();
        if (data instanceof Error) throw data;
        return { data };
      },
      post: async (url, body) => {
        calls.posts.push({ url, body });
        if (result instanceof Error) throw result;
        return { data: { success: true, data: result } };
      },
    } },
    [file('services/crmService.ts')]: { crmService: { linkAccountToTenant: (...args) => calls.links.push(args) } },
    [file('services/founderSupabase.ts')]: { updateEnquiry: (...args) => calls.enquiries.push(args) },
    [file('components/ui/Toast.tsx')]: { useToast: () => toast },
    [file('components/ui/Input.tsx')]: { Input: 'Input' },
    [file('components/ui/ScreenHeader.tsx')]: { ScreenHeader: 'Header' },
    [file('components/ui/Button.tsx')]: { Button: 'Button' },
  });
  const Screen = load(path.join(frontend, 'app/(app)/medical/add.tsx')).default;
  let screen;
  await act(async () => { screen = create(React.createElement(Screen)); });
  t.after(() => act(async () => screen.unmount()));
  const button = title => screen.root.findByProps({ title }).props;
  const fill = async () => act(async () => {
    const fields = {
      'Medical Shop Name *': 'Test Pharmacy', 'Owner Name *': 'Test Owner',
      'Owner Email *': 'owner@example.invalid', 'Owner Password *': 'test-only-password',
      'GST Number *': '36ABCDE1234F1Z5', 'Drug License Number *': 'DL-123',
      'Phone Number *': '+91 98765 43210', 'Address Line 1 *': '12 North Street',
      'City *': 'Hyderabad', 'State *': 'Telangana', 'Pincode *': '500001',
    };
    for (const [label, value] of Object.entries(fields)) screen.root.findByProps({ label }).props.onChangeText(value);
  });
  return { calls, button, fill, screen };
}

test('registration requires an assigned cluster, can retry and blocks empty submissions', async t => {
  const { calls, button, screen } = await renderAdd(t, {
    clusters: [new Error('offline'), { cluster_id: 'main', label: 'Primary' }],
  });
  assert.equal(button('Register Shop').disabled, true);
  assert.doesNotMatch(textOf(screen.root), /Capacity Reached/);
  await act(async () => button('Retry').onPress());
  assert.equal(button('Register Shop').disabled, false);
  await act(async () => button('Register Shop').onPress());
  assert.match(calls.toasts[0][0], /required fields/);
  assert.equal(calls.posts.length, 0);
});

test('double submission creates one owner and links the confirmed shop before navigation', async t => {
  const { calls, button, fill } = await renderAdd(t, {
    params: { accountId: 'acct', enquiryId: 'enq' },
    result: { id: 'owner', role: 'OWNER', clinic_id: 'clinic', cluster_id: 'assigned' },
  });
  await fill();
  const submit = button('Register Shop').onPress;
  await act(async () => { await Promise.all([submit(), submit()]); });
  assert.equal(calls.posts.length, 1);
  assert.equal(calls.posts[0].url, '/api/v1/medical/shops');
  assert.match(calls.posts[0].body.trial_ends_at, /^\d{2}\/\d{2}\/\d{4}$/);
  assert.equal(calls.posts[0].body.amount_paid, '0');
  assert.equal(calls.posts[0].body.email, 'owner@example.invalid');
  assert.deepEqual(calls.links, [['acct', { external_client_id: 'owner', cluster_id: 'assigned' }]]);
  assert.deepEqual(calls.enquiries, [['enq', { status: 'CLOSED' }]]);
  assert.deepEqual(calls.routes, ['/(app)/medical/owner/build-config?cluster_id=assigned']);
});

test('incomplete owner setup and a lost reply keep the form and CRM enquiry open', async t => {
  for (const result of [{ id: 'user', role: 'OWNER' }, { id: 'user', role: 'STAFF', clinic_id: 'clinic' },
    Object.assign(new Error('timeout'), { request: {} })]) {
    const { calls, button, fill } = await renderAdd(t, { result, params: { accountId: 'acct', enquiryId: 'enq' } });
    await fill();
    await act(async () => button('Register Shop').onPress());
    assert.equal(calls.posts.length, 1);
    assert.equal(calls.toasts[0][1], 'error');
    assert.match(calls.toasts[0][0], /check .*shop/i);
    assert.deepEqual([calls.links, calls.enquiries, calls.routes], [[], [], []]);
  }
});
