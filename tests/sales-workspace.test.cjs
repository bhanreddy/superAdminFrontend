const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { uiLoader, frontend, pressable, textOf } = require('./helpers.cjs');
const src = (name) => path.join(frontend, 'src', name);
const load = (api = {}) =>
  uiLoader({
    [src('api/crmClient.ts')]: { crmClient: api },
    [src('components/ui/Toast.tsx')]: { useToast: () => ({ showToast: () => {} }) },
  });
const lead = {
  id: 'school-a',
  name: 'Cedar Grove',
  owner: 'Riya',
  assigned_to: 'owner',
  version: 1,
  stage: 'PROPOSAL',
  outcome: 'OPEN',
};
const deal = {
  lead,
  reviews: [],
  onboarding: [],
  pilots: [],
  tasks: [],
  activities: [],
  stages: [],
  contacts: [],
  proposals: [],
  demos: [],
  team: [],
  reasons: [],
  permissions: { write: true, review: false },
};
const snapshot = {
  plan: 'Standard',
  students: 500,
  annual: 126000,
  monthly: 10500,
  rate: 21,
  discount: 10,
  subscription: 113400,
  total: 113400,
  setup: 0,
  migration: 0,
  tax: 0,
  issued_on: '2026-12-11',
  validity_date: '2099-01-01',
  custom_terms: '<approved> & signed',
};
const proposal = {
  version_id: 'rev-2',
  proposal_number: 'P-2026-0001',
  version_no: 2,
  status: 'DRAFT',
  amount: 113400,
  currency: 'INR',
  validity_date: snapshot.validity_date,
  snapshot,
};

test('only approved and current quote snapshots expose export and recorded send', () => {
  const { DealCommercials } = load()(src('screens/sales/DealCommercials.tsx'));
  let screen;
  const render = (approval, review, validity_date = snapshot.validity_date) => {
    const element = React.createElement(DealCommercials, {
      busy: false,
      editable: true,
      run: () => {},
      deal: {
        ...deal,
        permissions: { write: true, review },
        proposals: [{ ...proposal, approval, validity_date }],
      },
    });
    act(() => {
      if (screen) screen.update(element);
      else screen = create(element);
    });
    return textOf(screen.root);
  };
  try {
    assert.doesNotMatch(render('PENDING', false), /Approve pricing|Download or share|Record as sent/);
    assert.match(render('PENDING', true), /Approve pricing/);
    assert.match(render('APPROVED', false), /Download or share quotation/);
    assert.match(render('STANDARD', false), /Record as sent/);
    assert.doesNotMatch(render('REJECTED', true), /Download or share|Record as sent/);
    assert.doesNotMatch(render('APPROVED', true, '2000-01-01'), /Download or share|Record as sent/);
  } finally {
    if (screen) act(() => screen.unmount());
  }
});

test('numbered PDF uses version, accepted amount, validity and escaped custom terms', () => {
  const { quotationMarkup } = load()(src('screens/sales/schoolImsQuotation.ts'));
  const html = quotationMarkup({
    plan: 'Standard',
    school: lead.name,
    repName: 'Riya',
    phone: '',
    email: '',
    issuedOn: new Date('2026-12-11'),
    estimate: snapshot,
    official: { ...snapshot, number: proposal.proposal_number, version: proposal.version_no },
  });
  for (const value of ['P-2026-0001 v2', '₹1,13,400', '2099-01-01', '&lt;approved&gt; &amp; signed'])
    assert.ok(html.includes(value));
  assert.ok(!html.includes('Indicative only'));
});

test('conflicting edits survive reload and retry uses the new version', async () => {
  const sent = [];
  const api = {
    get: async () => ({ data: { ...deal, lead: { ...lead, version: sent.length + 1 } } }),
    post: async (url, body) => {
      sent.push({ url, body });
      if (sent.length === 1) throw { response: { data: { code: 'VERSION_CONFLICT', error: 'Stale deal' } } };
      return { data: { status: 'SAVED' } };
    },
  };
  const { DealContent } = load(api)(src('screens/sales/DealScreen.tsx'));
  let screen;
  try {
    await act(async () => {
      screen = create(React.createElement(DealContent, { id: lead.id, initialTab: 'Discovery' }));
    });
    const input = () => screen.root.findByProps({ accessibilityLabel: 'Competing vendor' });
    act(() => input().props.onChangeText('Vendor A'));
    await act(async () => {
      await pressable(screen.root, 'Save discovery').props.onPress();
    });
    assert.ok(pressable(screen.root, 'Keep editing'));
    act(() => pressable(screen.root, 'Keep editing').props.onPress());
    assert.equal(input().props.value, 'Vendor A');
    await act(async () => {
      await pressable(screen.root, 'Save discovery').props.onPress();
    });
    assert.deepEqual(
      sent.map((s) => s.body.expected_version),
      [1, 2]
    );
    assert.equal(sent[1].body.competitor, 'Vendor A');
    assert.equal(sent[1].url, '/api/super-admin/sales/opportunities/school-a/actions');
  } finally {
    if (screen) act(() => screen.unmount());
  }
});
