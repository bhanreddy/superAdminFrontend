const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { loader, frontend, textOf } = require('./helpers.cjs');
const p = (s) => path.join(frontend, s);
const colors = {
  primary: '#3b73c4',
  textPrimary: '#111',
  textSecondary: '#555',
  textTertiary: '#888',
  background: '#f8fafc',
  surface: '#fff',
  border: '#ddd',
  hover: '#eee',
};
const native = {
  View: 'View',
  KeyboardAvoidingView: 'KeyboardAvoidingView',
  Text: 'Text',
  ScrollView: 'ScrollView',
  TextInput: 'TextInput',
  Pressable: 'Pressable',
  ActivityIndicator: 'ActivityIndicator',
  Switch: 'Switch',
  Modal: ({ visible, children }) =>
    visible ? React.createElement('Modal', null, children) : null,
  Platform: { OS: 'web', select: options => options.web ?? options.default },
  StyleSheet: { create: (x) => x },
  useWindowDimensions: () => ({ width: 1300, height: 900 }),
};
const fixtureTheme = loader({ 'react-native': native })(p('src/constants/theme.ts')).lightTheme;
const fixtureThemeContext = { useTheme: () => ({ ...fixtureTheme, colors: { ...fixtureTheme.colors, ...colors }, isDark: false }), clayStyle: () => ({}) };
const contact = {
  id: '11111111-1111-4111-8111-111111111111',
  kind: 'customer',
  name: 'School A',
  active: true,
  payment_terms: 30,
  state_code: '36',
};
function environment(overrides = {}) {
  const calls = [],
    api = {
      labels: { invoice: 'Invoices' },
      singular: { invoice: 'Invoice' },
      today: () => '2026-10-26',
      decimal: (n) => (Number(n || 0) / 100).toFixed(2),
      money: (n) => 'INR ' + (Number(n || 0) / 100).toFixed(2),
      message: (e) => e.message,
      requestKey: () => '11111111-1111-4111-8111-111111111111',
      post: async (url, body) => {
        calls.push({ url, body });
        return {
          id: 'doc',
          number: 'INV/2026/00001',
          ...body,
          status: 'draft',
        };
      },
      put: async () => {},
      get: async () => [],
      ...overrides,
    };
  const load = loader({
    'react-native': native,
    'expo-router': {
      useRouter: () => ({ setParams: () => {} }),
      useLocalSearchParams: () => ({}),
    },
    'lucide-react-native': new Proxy(
      {},
      { get: (_, k) => (k === '__esModule' ? true : () => null) },
    ),
    [p('src/contexts/ThemeContext.tsx')]: fixtureThemeContext,
    [p('src/api/books.ts')]: api,
    [p('src/hooks/useAuth.ts')]: { useAuth: () => ({ isFounder: true, role: 'FOUNDER', permissions: [], can: () => true, refreshSessionProfile: async () => {} }) },
    [p('src/screens/books/BooksCompanyContext.tsx')]: { useBooksAccess: () => ({ isFounder: true, role: 'FOUNDER', permissions: [], can: () => true, refreshSessionProfile: async () => {} }) },
    'expo-document-picker': {},
    'expo-file-system/legacy': {},
    ...overrides.mocks,
  });
  return { load, api, calls };
}
async function press(tree, label) {
  const b = tree.root
    .findAllByType('Pressable')
    .find((b) => b.props.accessibilityLabel === label);
  assert.ok(b, `Missing ${label}`);
  assert.ok(!b.props.disabled, `${label} is disabled`);
  await act(async () => b.props.onPress({ stopPropagation() {} }));
}
async function input(tree, label, value) {
  const f = tree.root
    .findAllByType('TextInput')
    .find((f) => f.props.accessibilityLabel === label);
  assert.ok(f, `Missing ${label}`);
  await act(async () => f.props.onChangeText(value));
}
test('statement CSV handles quoted commas, rejects malformed rows, and neutralizes spreadsheet formulas', () => {
  const { parseStatement, toCsv } = environment().load(
    p('src/screens/books/csv.ts'),
  );
  const rows = parseStatement(
    'date,description,amount,reference,external_key\r\n2026-10-26,"School A, Hyderabad",118,UPI,1',
  );
  assert.equal(rows[0].description, 'School A, Hyderabad');
  assert.throws(
    () => parseStatement('date,amount\n2026-10-26,100'),
    /description/,
  );
  assert.throws(
    () =>
      parseStatement(
        'date,description,amount,external_key\n2026-10-26,"bad,100,1',
      ),
    /Unclosed/,
  );
  assert.match(toCsv([{ name: '=HYPERLINK("bad")' }]), /'=HYPERLINK/);
});
test('banking paginates statement rows, requests ledger candidates and retries an explicit match', async () => {
  const pages = [], matchAttempts = [], candidatePages = [];
  const row = {
    id: 'cash-row', account_code: '1010', account_name: 'Bank', amount: -150000,
    date: '2026-10-26', description: 'Staff payout', reference: 'Bank reference', status: 'unmatched', match_revision: '7',
  };
  const env = environment({
    get: async (url, params) => {
      if (url === '/bootstrap') return { settings: { organization_name: 'Company' }, stats: {} };
      if (url === '/lookups') return { contacts: [], items: [], accounts: [{ code: '1010', name: 'Bank', is_cash: true }], payments: [], projects: [] };
      if (url === '/bank-transactions') {
        pages.push(params);
        return { data: params.page === 2 ? [row] : [], total: 51 };
      }
      if (url === '/bank-transactions/cash-row/candidates') {
        candidatePages.push(params.page);
        return params.page === 1 ? { data: [], has_more: true } : {
          data: [{ id: '9007199254740999', date: row.date, reference: 'Net salaries', source: 'platform_payroll_payment', payment_reference: '' }],
          has_more: false,
        };
      }
      assert.fail(`Unexpected request ${url}`);
    },
    put: async (url, body) => {
      matchAttempts.push({ url, body });
      if (matchAttempts.length === 1) throw new Error('Could not save. Try again.');
    },
    mocks: {
      'expo-router': { useRouter: () => ({ setParams() {} }), useLocalSearchParams: () => ({ module: 'banking' }) },
      'expo-sharing': {},
      [p('src/api/superAdminClient.ts')]: { superAdminClient: {} },
    },
  });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Screen)); });
    await act(async () => new Promise(resolve => setTimeout(resolve, 20)));
    await press(tree, 'Next');
    await act(async () => new Promise(resolve => setTimeout(resolve, 20)));
    assert.equal(pages.at(-1).page, 2);
    await press(tree, 'Find match');
    await press(tree, 'Next entries');
    assert.deepEqual(candidatePages, [1, 2]);
    await press(tree, 'Posted entry');
    const entry = tree.root.findAllByType('Pressable').find(button => textOf(button).includes('Net salaries') && textOf(button).includes('Line 9007199254740999'));
    assert.ok(entry);
    await act(async () => entry.props.onPress());
    await press(tree, 'Save match');
    assert.match(textOf(tree.toJSON()), /Could not save/);
    await press(tree, 'Save match');
    assert.deepEqual(matchAttempts[0], matchAttempts[1]);
    assert.deepEqual(matchAttempts[0], { url: '/bank-transactions/cash-row/match', body: { journal_line_id: '9007199254740999', match_revision: '7' } });
    assert.match(textOf(tree.toJSON()), /Statement row matched/);
  } finally { await act(async () => tree?.unmount()); }
});
test('invoice editor selects a contact and preserves decimals in saved draft input', async () => {
  const env = environment();
  const Editor = env.load(p('src/screens/books/DocumentEditor.tsx')).default;
  let saved;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        kind: 'invoice',
        contacts: [contact],
        items: [],
        accounts: [],
        onClose() {},
        onSaved: (d) => {
          saved = d;
        },
      }),
    );
  });
  await press(tree, 'Customer');
  const option = tree.root
    .findAllByType('Pressable')
    .find((n) => textOf(n) === 'School A');
  await act(async () => option.props.onPress());
  await input(tree, 'Description 1', 'Subscription');
  await input(tree, 'Rate ₹ 1', '99.99');
  await input(tree, 'Quantity 1', '3');
  await input(tree, 'Tax % 1', '18');
  await press(tree, 'Save draft');
  assert.equal(env.calls.length, 1);
  assert.equal(env.calls[0].url, '/documents');
  assert.equal(env.calls[0].body.contact_id, contact.id);
  assert.equal(env.calls[0].body.lines[0].rate, '99.99');
  assert.equal(saved.status, 'draft');
  await act(async () => tree.unmount());
});
test('failed payment saves retain values and reuse the same idempotency key', async () => {
  const attempts = [];
  const env = environment({
    post: async (url, body) => {
      attempts.push({ ...body });
      throw new Error('Network unavailable');
    },
  });
  const Editor = env.load(p('src/screens/books/EntityEditor.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        type: 'payment',
        contacts: [],
        items: [],
        accounts: [{ code: '1010', name: 'Bank', is_cash: true }],
        projects: [],
        payments: [],
        document: { id: 'invoice-id', number: 'INV-1', balance: 11800 },
        onClose() {},
        onSaved() {},
      }),
    );
  });
  await input(tree, 'Amount ₹', '50.25');
  await press(tree, 'Record payment');
  assert.match(textOf(tree.toJSON()), /Network unavailable/);
  await press(tree, 'Record payment');
  assert.equal(attempts[0].amount, '50.25');
  assert.equal(attempts[0].request_key, attempts[1].request_key);
  await act(async () => tree.unmount());
});
test('new items expose inventory tracking and start without invented stock balances', async () => {
  const env = environment(),
    Editor = env.load(p('src/screens/books/EntityEditor.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        type: 'item',
        contacts: [],
        items: [],
        accounts: [],
        projects: [],
        payments: [],
        onClose() {},
        onSaved() {},
      }),
    );
  });
  assert.match(textOf(tree.toJSON()), /new items start at zero/);
  await input(tree, 'Item / service name', 'Device');
  await input(tree, 'Standard purchase cost ₹', '100');
  await act(async () =>
    tree.root.findByType('Switch').props.onValueChange(true),
  );
  await press(tree, 'Save');
  assert.equal(env.calls[0].body.track_inventory, true);
  assert.equal(env.calls[0].body.purchase_rate, '100');
  await act(async () => tree.unmount());
});
test('Books workspace loads persisted balances and navigates to invoice records', async () => {
  const report = {
    from: '2026-04-01',
    to: '2026-10-26',
    income: 10000,
    expenses: 0,
    profit: 10000,
    cash: 0,
    receivables: 11800,
    payables: 0,
    trial: [],
    cashflow: [],
    aging: [],
    taxes: [],
  };
  const env = environment({
    get: async (url) => {
      if (url === '/bootstrap')
        return {
          settings: { organization_name: 'NexSyrus', fiscal_year_month: 4 },
          stats: { contacts: 1, items: 0, documents: 1 },
        };
      if (url === '/reports' || url === '/dashboard') return report;
      if (url === '/lookups') return { contacts: [contact], items: [], accounts: [], payments: [], projects: [] };
      if (url === '/contacts') return [contact];
      if (url === '/documents')
        return {
          data: [
            {
              id: 'doc',
              number: 'INV/2026/00001',
              kind: 'invoice',
              date: '2026-10-26',
              contact_snapshot: contact,
              status: 'posted',
              total: 11800,
              balance: 11800,
            },
          ],
          total: 1,
        };
      return [];
    },
    mocks: {
      'expo-sharing': {},
      [p('src/api/superAdminClient.ts')]: { superAdminClient: {} },
      [p('src/components/ui/ScreenHeader.tsx')]: {
        ScreenHeader: ({ title, rightAction }) =>
          React.createElement(
            'View',
            null,
            React.createElement('Text', null, title),
            rightAction,
          ),
      },
    },
  });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(React.createElement(Screen));
  });
  await act(async () => new Promise((r) => setTimeout(r, 30)));
  assert.match(textOf(tree.toJSON()), /TOTAL RECEIVABLES/);
  assert.match(textOf(tree.toJSON()), /INR 118.00/);
  const invoices = tree.root
    .findAllByType('Pressable')
    .find(
      (n) => n.props.accessibilityRole === 'tab' && textOf(n) === 'Invoices',
    );
  assert.ok(invoices);
  await act(async () => invoices.props.onPress());
  await act(async () => new Promise((r) => setTimeout(r, 30)));
  assert.match(textOf(tree.toJSON()), /INV\/2026\/00001/);
  assert.match(textOf(tree.toJSON()), /New invoice/);
  await act(async () => tree.unmount());
});
test('invoice drafts preserve subject, salesperson, terms, document discount and adjustment', async () => {
  const env = environment(),
    Editor = env.load(p('src/screens/books/DocumentEditor.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        kind: 'invoice',
        contacts: [contact],
        items: [],
        accounts: [],
        onClose() {},
        onSaved() {},
      }),
    );
  });
  await input(tree, 'Subject', 'Implementation');
  await input(tree, 'Salesperson', 'Sales team');
  await input(tree, 'Terms & Conditions', 'Pay within 30 days');
  await input(tree, 'Description 1', 'Subscription');
  await input(tree, 'Rate ₹ 1', '100');
  await input(tree, 'Document discount ₹', '10');
  await input(tree, 'Adjustment ₹ (signed)', '-0.20');
  await press(tree, 'Save draft');
  const body = env.calls[0].body;
  assert.equal(body.subject, 'Implementation');
  assert.equal(body.salesperson, 'Sales team');
  assert.equal(body.terms, 'Pay within 30 days');
  assert.equal(body.discount_value, '10');
  assert.equal(body.adjustment, '-0.20');
  await act(async () => tree.unmount());
});
test('delivery challan editor exposes verified types and saves a draft without a posting request', async () => {
  const env = environment({
      labels: { invoice: 'Invoices', delivery_challan: 'Delivery challans' },
      singular: { invoice: 'Invoice', delivery_challan: 'Delivery challan' },
    }),
    Editor = env.load(p('src/screens/books/DocumentEditor.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        kind: 'delivery_challan',
        contacts: [contact],
        items: [],
        accounts: [],
        onClose() {},
        onSaved() {},
      }),
    );
  });
  await press(tree, 'Challan type');
  const job = tree.root
    .findAllByType('Pressable')
    .find((n) => textOf(n) === 'Job Work');
  assert.ok(job);
  await act(async () => job.props.onPress());
  await input(tree, 'Description 1', 'Materials');
  await input(tree, 'Rate ₹ 1', '0');
  await press(tree, 'Save draft');
  assert.equal(env.calls[0].body.challan_type, 'job_work');
  assert.equal(env.calls[0].body.kind, 'delivery_challan');
  assert.equal(env.calls.length, 1);
  await act(async () => tree.unmount());
});
test('global payment entry selects an outstanding document and uses its exact balance', async () => {
  const doc = {
    id: '22222222-2222-4222-8222-222222222222',
    number: 'INV/2026/00002',
    contact_snapshot: contact,
    balance: 5025,
  };
  const env = environment({ get: async () => ({ data: [doc] }) }),
    Editor = env.load(p('src/screens/books/EntityEditor.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(
      React.createElement(Editor, {
        type: 'payment',
        contacts: [],
        items: [],
        accounts: [{ code: '1010', name: 'Bank', is_cash: true }],
        projects: [],
        payments: [],
        onClose() {},
        onSaved() {},
      }),
    );
  });
  await press(tree, 'Outstanding document');
  const choice = tree.root
    .findAllByType('Pressable')
    .find((n) => textOf(n).startsWith('INV/2026/00002'));
  assert.ok(choice);
  await act(async () => choice.props.onPress());
  await press(tree, 'Record payment');
  assert.equal(env.calls[0].body.document_id, doc.id);
  assert.equal(env.calls[0].body.amount, '50.25');
  await act(async () => tree.unmount());
});

function workspaceMocks(auth) {
  return {
    'expo-sharing': {},
    [p('src/hooks/useAuth.ts')]: { useAuth: () => auth },
    [p('src/screens/books/BooksCompanyContext.tsx')]: { useBooksAccess: () => auth },
    [p('src/api/superAdminClient.ts')]: { superAdminClient: {} },
    [p('src/components/ui/ScreenHeader.tsx')]: { ScreenHeader: ({ title, rightAction }) => React.createElement('View', null, React.createElement('Text', null, title), rightAction) },
  };
}
test('CA without grants sees pending access and makes no record requests', async () => {
  const calls = [], auth = { role: 'CA', isFounder: false, permissions: [], can: () => false, refreshSessionProfile: async () => calls.push('profile') };
  const env = environment({ get: async url => { calls.push(url); return []; }, mocks: workspaceMocks(auth) });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree; await act(async () => { tree = create(React.createElement(Screen)); });
  await act(async () => new Promise(r => setTimeout(r, 10)));
  assert.match(textOf(tree.toJSON()), /Books access has not been assigned/);
  assert.deepEqual(calls, []);
  assert.equal(tree.root.findAllByType('Pressable').filter(n => n.props.accessibilityRole === 'tab').length, 0);
  await press(tree, 'Check my access'); assert.deepEqual(calls, ['profile']);
  await act(async () => tree.unmount());
});
test('reports-only CA loads scoped lookups and reports; hidden directories and create/export actions stay unavailable', async () => {
  const calls = [], permissions = ['books.reports.view'];
  const env = environment({ get: async url => {
    calls.push(url);
    if(url === '/bootstrap') return { settings: { organization_name:'Test',fiscal_year_month:4 }, stats:{} };
    if(url === '/lookups') return { contacts:[],items:[],accounts:[],payments:[],projects:[] };
    if(url === '/reports') return statementFixture();
    throw new Error(`Unexpected request ${url}`);
  }, mocks: workspaceMocks({ role:'CA',isFounder:false,permissions,can:p=>permissions.includes(p) }) });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree; await act(async()=>{tree=create(React.createElement(Screen));}); await act(async()=>new Promise(r=>setTimeout(r,20)));
  const tabs=tree.root.findAllByType('Pressable').filter(n=>n.props.accessibilityRole==='tab'); assert.equal(textOf(tabs[0]),'Reports'); assert.equal(tabs.some(n=>['Invoices','Customers','Vendors','Items & inventory','Dashboard','Settings'].includes(textOf(n))),false);
  assert.deepEqual(calls.sort(),['/bootstrap','/lookups','/reports']);
  assert.equal(tree.root.findAllByType('Pressable').some(n=>n.props.accessibilityLabel==='Export CSV'),false);
  assert.equal(tree.root.findAllByType('Pressable').some(n=>n.props.accessibilityLabel==='CA access'),false);
  await act(async()=>tree.unmount());
});
test('view-only document details disable posting and editing and do not fetch supporting files', async () => {
  const permissions=['books.invoice.view'];
  const env=environment({ mocks: workspaceMocks({role:'CA',isFounder:false,permissions,can:p=>permissions.includes(p)}) });
  const Detail=env.load(p('src/screens/books/DocumentDetail.tsx')).default;
  let tree; await act(async()=>{tree=create(React.createElement(Detail,{document:{id:'doc',number:'INV/1',kind:'invoice',status:'draft',date:'2026-10-26',contact_snapshot:contact,lines:[],tax_breakup:{cgst:0,sgst:0,igst:0}},onClose(){},onRefresh:async()=>{},onEdit(){},onEntity(){},onConverted(){}}));});
  const buttons=tree.root.findAllByType('Pressable');
  assert.equal(buttons.find(n=>n.props.accessibilityLabel==='Post document').props.disabled,true);
  assert.equal(buttons.find(n=>n.props.accessibilityLabel==='Void document').props.disabled,true);
  assert.equal(buttons.some(n=>n.props.accessibilityLabel==='Edit draft'),false);
  assert.equal(buttons.some(n=>n.props.accessibilityLabel==='Print / save PDF'),false);
  await act(async()=>tree.unmount());
});
test('owner grant editor starts empty, selects required viewing, saves exact choices and shows temporary password once', async () => {
  const previous=global.window; global.window={location:{origin:'http://localhost'}};
  try {
    const env=environment({ get:async url=>url==='/access/options'?{companies:[{id:'nexsyrus-id',name:'Nexsyrus'}],leads:[]}:url==='/access/catalog'?[{key:'invoice',label:'Invoices',actions:[{key:'view',label:'View',permission:'books.invoice.view'},{key:'post',label:'Post / finalize',permission:'books.invoice.post'}]}]:[], post:async(url,body)=>{env.calls.push({url,body});return{...body,temporary_password:'one-time-secret-test'};}, mocks:{...workspaceMocks({isFounder:true,role:'FOUNDER',permissions:[],can:()=>true}),'expo-clipboard':{setStringAsync:async()=>{}}} });
    const Screen=env.load(p('src/screens/books/BooksAccessScreen.tsx')).default;let tree;
    await act(async()=>{tree=create(React.createElement(Screen));}); await press(tree,'Create CA account');
    assert.equal(tree.root.findAllByType('Switch').every(s=>!s.props.value),true);
    await input(tree,'Full name','CA Murali'); await input(tree,'CA email','ca.murali@nexsyrus.com');
    await act(async()=>tree.root.findAllByType('Switch').find(s=>s.props.accessibilityLabel==='Allow Nexsyrus').props.onValueChange(true));
    const post=tree.root.findAllByType('Switch').find(s=>s.props.accessibilityLabel==='Post / finalize');await act(async()=>post.props.onValueChange(true));
    assert.equal(tree.root.findAllByType('Switch').every(s=>s.props.value),true);
    await press(tree,'Save CA access'); assert.deepEqual([...env.calls[0].body.company_access[0].permissions].sort(),['books.invoice.post','books.invoice.view']);
    assert.match(textOf(tree.toJSON()),/one-time-secret-test/); await press(tree,'I have saved it');assert.doesNotMatch(textOf(tree.toJSON()),/one-time-secret-test/);
    await act(async()=>tree.unmount());
  } finally { global.window=previous; }
});
test('CA direct routes allow Books and password settings, but deny founder access management and school pages', async () => {
  let pathname='/books';
  const env=environment({mocks:{...workspaceMocks({role:'CA',isFounder:false,permissions:[],can:()=>false,roleLabel:'Chartered Accountant'}),'expo-router':{usePathname:()=>pathname,useRouter:()=>({replace(){}})}}});
  const Guard=env.load(p('src/components/auth/AppRouteGuard.tsx')).AppRouteGuard;
  let tree;await act(async()=>{tree=create(React.createElement(Guard,null,React.createElement('Text',null,'Private child')));});assert.match(textOf(tree.toJSON()),/Private child/);
  pathname='/books/access';await act(async()=>tree.update(React.createElement(Guard,null,React.createElement('Text',null,'Private child'))));assert.match(textOf(tree.toJSON()),/Access Restricted/);assert.doesNotMatch(textOf(tree.toJSON()),/Private child/);
  pathname='/schools';await act(async()=>tree.update(React.createElement(Guard,null,React.createElement('Text',null,'Private child'))));assert.match(textOf(tree.toJSON()),/Access Restricted/);
  pathname='/books/account';await act(async()=>tree.update(React.createElement(Guard,null,React.createElement('Text',null,'Private child'))));assert.match(textOf(tree.toJSON()),/Private child/);
  await act(async()=>tree.unmount());
});

test('lead CA can open team management but remains blocked from platform user management', async () => {
  let pathname='/books/access';
  const env=environment({mocks:{...workspaceMocks({role:'CA_LEAD',isFounder:false,permissions:['books.invoice.view'],can:p=>p.startsWith('books.'),roleLabel:'Lead CA'}),'expo-router':{usePathname:()=>pathname,useRouter:()=>({replace(){}})}}});
  const Guard=env.load(p('src/components/auth/AppRouteGuard.tsx')).AppRouteGuard;
  let tree;await act(async()=>{tree=create(React.createElement(Guard,null,React.createElement('Text',null,'CA team controls')));});assert.match(textOf(tree.toJSON()),/CA team controls/);
  pathname='/users';await act(async()=>tree.update(React.createElement(Guard,null,React.createElement('Text',null,'Platform user controls'))));assert.match(textOf(tree.toJSON()),/Access Restricted/);assert.doesNotMatch(textOf(tree.toJSON()),/Platform user controls/);
  await act(async()=>tree.unmount());
});
test('lead CA team editor offers company-specific assignments without the ability to appoint leads', async () => {
  const previous=global.window;global.window={location:{origin:'http://localhost'}};
  try {
    const env=environment({ get:async url=>url==='/access/options'?{companies:[{id:'syrus',name:'Nexsyrus'},{id:'maxx',name:'Nexmaxx'}],leads:[]}:url==='/access/catalog'?[{key:'invoice',label:'Invoices',actions:[{key:'view',label:'View',permission:'books.invoice.view'}]}]:[],post:async(url,body)=>{env.calls.push({url,body});return {...body,temporary_password:'temporary'};},mocks:{...workspaceMocks({role:'CA_LEAD',isFounder:false,permissions:[],can:()=>true}),'expo-clipboard':{setStringAsync:async()=>{}}} });
    const Screen=env.load(p('src/screens/books/BooksAccessScreen.tsx')).default;let tree;await act(async()=>{tree=create(React.createElement(Screen));});await press(tree,'Create CA account');
    assert.equal(tree.root.findAllByType('Pressable').some(b=>b.props.accessibilityLabel==='Accounting role'),false);
    await input(tree,'Full name','Team CA');await input(tree,'CA email','team@example.test');
    await act(async()=>tree.root.findAllByType('Switch').find(s=>s.props.accessibilityLabel==='Allow Nexmaxx').props.onValueChange(true));
    await act(async()=>tree.root.findAllByType('Switch').find(s=>s.props.accessibilityLabel==='View').props.onValueChange(true));
    await press(tree,'Save CA access');assert.equal(env.calls[0].body.role,'CA');assert.deepEqual(env.calls[0].body.company_access,[{company_id:'maxx',permissions:['books.invoice.view']}]);
    await act(async()=>tree.unmount());
  } finally {global.window=previous;}
});
test('company switching remounts records under the new API scope and uses that company permissions', async () => {
  const scopes=[],seen=[];
  const auth={user:{id:'lead'},role:'CA_LEAD',permissions:['books.invoice.view'],mustChangePassword:false};
  const env=environment({setBooksCompany:id=>scopes.push(id),get:async()=>[{id:'maxx',code:'nexmaxx',name:'Nexmaxx',permissions:['books.reports.view']},{id:'syrus',code:'nexsyrus',name:'Nexsyrus',permissions:['books.invoice.view']}],mocks:{...workspaceMocks(auth)}});
  // Load the real provider for this test, rather than the screen-boundary mock.
  const mocks={...workspaceMocks(auth)};delete mocks[p('src/screens/books/BooksCompanyContext.tsx')];
  const load=loader({'expo-router':{useLocalSearchParams:()=>({company:'nexsyrus'})},'react-native':native,'lucide-react-native':new Proxy({},{get:()=>()=>null}),[p('src/contexts/ThemeContext.tsx')]:fixtureThemeContext,[p('src/api/books.ts')]:env.api,...mocks});
  const {default:Workspace,useBooksAccess}=load(p('src/screens/books/BooksCompanyContext.tsx'));
  function Records(){const {can}=useBooksAccess();React.useEffect(()=>{seen.push('mounted');return()=>seen.push('unmounted');},[]);return React.createElement('Text',null,can('books.invoice.view')?'Invoice records':'Report records');}
  let tree;await act(async()=>{tree=create(React.createElement(Workspace,null,React.createElement(Records)));});assert.match(textOf(tree.toJSON()),/Invoice records/);assert.equal(scopes.at(-1),'syrus');
  await press(tree,'Company books');const option=tree.root.findAllByType('Pressable').find(b=>textOf(b)==='Nexmaxx');assert.ok(option);await act(async()=>option.props.onPress());assert.match(textOf(tree.toJSON()),/Report records/);assert.equal(scopes.at(-1),'maxx');assert.deepEqual(seen,['mounted','unmounted','mounted']);
  await act(async()=>tree.unmount());
});
test('finance connections review retains the import dialog on failure and updates counts after retry', async () => {
  let attempts=0;
  const snapshot={summary:[{source_type:'expense',label:'Operating expenses',eligible:2,unlinked:2,unlinked_amount:'10000'}],rows:[],limit:200};
  const env=environment({get:async()=>snapshot,post:async()=>{attempts++;if(attempts===1)throw new Error('Import unavailable');return{...snapshot,imported:2,summary:[{...snapshot.summary[0],unlinked:0}]};}});
  const Component=env.load(p('src/screens/books/FinanceConnections.tsx')).default;
  let tree;await act(async()=>{tree=create(React.createElement(Component));});
  await press(tree,'Review existing records');assert.match(textOf(tree.toJSON()),/opening balances/);
  await press(tree,'Connect next 200 records');assert.match(textOf(tree.toJSON()),/Import unavailable/);
  await press(tree,'Connect next 200 records');assert.equal(attempts,2);assert.match(textOf(tree.toJSON()),/2 existing record/);assert.match(textOf(tree.toJSON()),/Up to date/);
  await act(async()=>tree.unmount());
});
test('finance connection viewing grants do not expose historical import actions', async () => {
  const auth={role:'CA',isFounder:false,can:p=>p==='books.connections.view',permissions:['books.connections.view']};
  const env=environment({get:async()=>({summary:[{source_type:'expense',label:'Expenses',eligible:1,unlinked:1,unlinked_amount:'10000'}],rows:[],limit:200}),mocks:workspaceMocks(auth)});
  const Component=env.load(p('src/screens/books/FinanceConnections.tsx')).default;
  let tree;await act(async()=>{tree=create(React.createElement(Component));});
  assert.equal(tree.root.findAllByType('Pressable').some(b=>b.props.accessibilityLabel==='Review existing records'),false);
  await act(async()=>tree.unmount());
});

test('report dates stay compact, apply only confirmed valid ranges, and discard cancelled edits', async () => {
  const env = environment();
  const Filter = env.load(p('src/screens/books/BooksDateFilter.tsx')).default;
  const changes = [];
  function Harness() {
    const [value, setValue] = React.useState({ from: '2026-04-01', to: '2026-10-26' });
    return React.createElement(Filter, { value, fiscalStart: '2026-04-01', today: '2026-10-26', onChange: next => { changes.push(next); setValue(next); } });
  }
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Harness)); });
    assert.equal(tree.root.findAllByType('TextInput').length, 0);
    assert.match(textOf(tree.root), /THIS FINANCIAL YEAR/);
    await press(tree, 'Change dates');
    await input(tree, 'From (YYYY-MM-DD)', '2026-10-01');
    await press(tree, 'Cancel');
    assert.equal(changes.length, 0);
    await press(tree, 'Change dates');
    assert.equal(tree.root.findAllByType('TextInput').find(n => n.props.accessibilityLabel === 'From (YYYY-MM-DD)').props.value, '2026-04-01');
    await input(tree, 'From (YYYY-MM-DD)', '2026-02-30');
    await press(tree, 'Apply dates');
    assert.match(textOf(tree.root), /Enter valid dates/);
    assert.equal(changes.length, 0);
    await input(tree, 'From (YYYY-MM-DD)', '2026-11-01');
    await press(tree, 'Apply dates');
    assert.match(textOf(tree.root), /start date must be on or before/);
    await input(tree, 'From (YYYY-MM-DD)', '2026-10-01');
    await press(tree, 'Apply dates');
    assert.equal(changes.length, 1);
    assert.equal(changes[0].from, '2026-10-01');
    assert.equal(changes[0].to, '2026-10-26');
    assert.equal(tree.root.findAllByType('TextInput').length, 0);
    assert.match(textOf(tree.root), /REPORTING PERIOD/);
    await press(tree, 'Change dates');
    await press(tree, 'This financial year');
    assert.equal(changes.length, 1);
    await press(tree, 'Apply dates');
    assert.equal(changes[1].from, '2026-04-01');
    assert.match(textOf(tree.root), /THIS FINANCIAL YEAR/);
  } finally { await act(async () => tree?.unmount()); }
});

test('Books navigation can collapse without changing the selected module or exposing date inputs', async () => {
  const env = environment({
    get: async url => url === '/bootstrap'
      ? { settings: { organization_name: 'Nexsyrus', fiscal_year_month: 4 }, stats: { contacts: 0, items: 0, documents: 0 } }
      : url === '/lookups' ? { contacts: [], items: [], accounts: [], payments: [], projects: [] }
      : url === '/dashboard' ? { from: '2026-04-01', to: '2026-10-26', receivables: 0, payables: 0, cash: 0, profit: 0, cashflow: [] } : [],
    mocks: workspaceMocks({ role: 'FOUNDER', isFounder: true, permissions: [], can: () => true, refreshSessionProfile: async () => {} }),
  });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Screen)); });
    await act(async () => new Promise(resolve => setTimeout(resolve, 30)));
    assert.equal(tree.root.findAllByType('ScrollView').filter(n => n.props.accessibilityLabel === 'Books navigation').length, 1);
    assert.equal(tree.root.findAllByType('TextInput').length, 0);
    await press(tree, 'Hide Books navigation');
    assert.equal(tree.root.findAllByType('ScrollView').filter(n => n.props.accessibilityLabel === 'Books navigation').length, 0);
    assert.match(textOf(tree.root), /TOTAL RECEIVABLES/);
    await press(tree, 'Show Books navigation');
    assert.equal(tree.root.findAllByType('ScrollView').filter(n => n.props.accessibilityLabel === 'Books navigation').length, 1);
    assert.equal(tree.root.findByProps({ accessibilityLabel: 'Books content' }).props.nestedScrollEnabled, true);
  } finally { await act(async () => tree?.unmount()); }
});

function statementFixture() {
  return { organization_name:'Test Books',currency:'INR',from:'2026-04-01',to:'2026-04-30',income:10001,expenses:2502,profit:7499,cash:100000,assets:130001,liabilities:2502,equity:100000,retained:27499,
    receivables:30001,payables:2502,aging_as_of:'2026-10-30',aging:[],taxes:[],cashflow:[],
    trial:[{code:'1010',name:'Bank',type:'asset',is_cash:true,opening_balance:90000,balance:100000,period_debit:'10000',period_credit:'0',debit:'100000',credit:'0'}],
    profit_loss:{income:[{code:'4000',name:'Sales',type:'income',amount:10001}],expenses:[{code:'5000',name:'Operating expenses',type:'expense',amount:2502}]},
    balance_sheet:{as_of:'2026-04-30',assets:[{code:'1010',name:'Bank',type:'asset',amount:100000}],liabilities:[],equity:[],total_assets:130001,total_liabilities:2502,owner_equity:100000,prior_earnings:20000,period_earnings:7499,accumulated_earnings:27499,total_equity:127499,liabilities_and_equity:130001,difference:0},
    cash_flow:{method:'direct',opening_cash:90000,closing_cash:100000,net_change:10000,difference:0,classification_complete:false,
      activities:[{activity:'operating',inflow:10000,outflow:0,net:10000,journal_count:1},{activity:'unclassified',inflow:0,outflow:0,net:0,journal_count:1}]} };
}
test('financial statements render subtotals, reconciliation, cash review and account drilldowns; export follows selected tab', async () => {
  const exports=[], opened=[];
  const base=environment(), exportHelpers=base.load(p('src/screens/books/export.ts'));
  const env=environment({mocks:{[p('src/screens/books/export.ts')]:{...exportHelpers,saveCsv:async(rows,filename)=>exports.push({rows,filename})}}});
  const Reports=env.load(p('src/screens/books/ReportsView.tsx')).default;
  let tree;try {
    await act(async()=>{tree=create(React.createElement(Reports,{report:statementFixture(),onDocument(){},onAccount:a=>opened.push(a.code),canExport:true}));});
    assert.match(textOf(tree.root),/Total income: INR 100.01/); assert.match(textOf(tree.root),/Net profit: INR 74.99/);
    const sales=tree.root.findAllByType('Pressable').find(b=>b.props.accessibilityRole==='button' && textOf(b).includes('Sales'));
    await act(async()=>sales.props.onPress()); assert.deepEqual(opened,['4000']);
    await press(tree,'Export statement'); assert.equal(exports[0].rows.at(-1).amount_inr,'74.99');
    await press(tree,'Balance sheet'); assert.match(textOf(tree.root),/Earnings before period: INR 200.00/);
    assert.match(textOf(tree.root),/Balanced: assets equal/); await press(tree,'Export statement');
    assert.equal(exports[1].rows.find(r=>r.name==='Total equity').amount_inr,'1274.99');
    await press(tree,'Cash flow'); assert.match(textOf(tree.root),/classification needs review/);
    assert.match(textOf(tree.root),/Opening cash and bank: INR 900.00/); assert.match(textOf(tree.root),/Cash reconciles/);
    await press(tree,'Export statement'); assert.equal(exports[2].rows[0].basis,'Cash · direct method');
    assert.equal(exports[2].rows.find(r=>r.name==='Closing cash').amount_inr,'1000.00');
    await press(tree,'Ledger accounts'); assert.match(textOf(tree.root),/Opening balance/); assert.match(textOf(tree.root),/Closing balance/);
    await press(tree,'Export statement'); assert.equal(exports[3].rows[0].opening_inr,'900.00');
  } finally {await act(async()=>tree?.unmount());}
});
test('report exports escape formulas and include report dates, totals and negative balances', () => {
  const env=environment(), {reportRows}=env.load(p('src/screens/books/export.ts')), {toCsv}=env.load(p('src/screens/books/csv.ts'));
  const r=statementFixture();r.profit=-1;r.profit_loss.income[0].name='=HYPERLINK("malicious")';
  const rows=reportRows(r,'Profit & loss');assert.equal(rows.at(-1).amount_inr,'-0.01');assert.equal(rows[0].from,r.from);
  assert.match(toCsv(rows),/'=HYPERLINK/);
  assert.match(toCsv(rows),/"-0.01"/);assert.doesNotMatch(toCsv(rows),/"'-0.01"/);
  assert.match(toCsv([{name:'-SUM(1,2)'}]),/"'-SUM/);
});
test('ledger paginates, recovers from failed pages and saves the server snapshot export', async () => {
  const calls=[],exports=[]; let fail=true;
  const env=environment({exportCsv:async params=>{calls.push(params);return 'full ledger CSV';},get:async(url,params)=>{
    calls.push({url,...params});
    if(params.page===2 && params.page_size!==500 && fail){fail=false;throw new Error('Ledger temporarily unavailable');}
    const total=params.page_size===500?501:201, count=params.page_size===500?(params.page===1?500:1):1;
    return {account:{code:'1010',name:'Bank',type:'asset',is_cash:true},...params,page_size:params.page_size||100,total,opening_balance:1000,period_debit:501,period_credit:0,closing_balance:1501,
      data:Array.from({length:count},(_,i)=>({id:`${params.page}-${i}`,date:'2026-04-01',reference:`Entry ${params.page}-${i}`,source:'manual',notes:'',debit:'1',credit:'0',running_balance:1001+i}))};
  },mocks:{[p('src/screens/books/export.ts')]:{saveCsvText:async(csv,filename)=>exports.push({csv,filename})}}});
  const Ledger=env.load(p('src/screens/books/LedgerView.tsx')).default;
  let tree;try{
    await act(async()=>{tree=create(React.createElement(Ledger,{account:{code:'1010',name:'Bank'},dates:{from:'2026-04-01',to:'2026-04-30'},canExport:true,onClose(){}}));});
    assert.match(textOf(tree.toJSON()),/Opening balance: INR 10.00/);assert.match(textOf(tree.toJSON()),/Running balance/);
    await press(tree,'Next ledger page');assert.match(textOf(tree.toJSON()),/temporarily unavailable/);
    await press(tree,'Retry ledger');assert.match(textOf(tree.toJSON()),/Page 2 of 3/);
    await press(tree,'Previous ledger page');assert.match(textOf(tree.toJSON()),/Page 1 of 3/);
    await press(tree,'Export full ledger');assert.equal(exports[0].csv,'full ledger CSV');
    assert.equal(exports[0].filename,'books-ledger-1010-2026-04-01-2026-04-30.csv');
    assert.deepEqual(calls.find(c=>c.module==='ledger'),{module:'ledger',account_code:'1010',from:'2026-04-01',to:'2026-04-30'});
    assert.equal(calls.filter(c=>c.page_size===500).length,0);
  }finally{await act(async()=>tree?.unmount());}
});
test('ledger hides export and classification actions without grants, surfaces failed server exports', async () => {
  let requests=0;const env=environment({exportCsv:async()=>{throw new Error('Export unavailable. Retry.');},get:async(url,params)=>{requests++;return{account:{code:'1010',is_cash:true},...params,page_size:params.page_size||100,total:501,opening_balance:0,period_debit:501,period_credit:0,closing_balance:501,data:[]};},mocks:{[p('src/screens/books/export.ts')]:{saveCsvText:async()=>assert.fail('Failed export must not save')}}});
  const Ledger=env.load(p('src/screens/books/LedgerView.tsx')).default;
  let tree;try{
    const props={account:{code:'1010',name:'Bank'},dates:{from:'2026-04-01',to:'2026-04-30'},canExport:false,onClose(){}};
    await act(async()=>{tree=create(React.createElement(Ledger,props));});
    assert.equal(tree.root.findAllByType('Pressable').some(b=>b.props.accessibilityLabel==='Export full ledger'),false);
    assert.equal(tree.root.findAllByType('Pressable').some(b=>b.props.accessibilityLabel==='Save cash flow classification'),false);
    await act(async()=>tree.update(React.createElement(Ledger,{...props,canExport:true})));
    await press(tree,'Export full ledger');assert.match(textOf(tree.toJSON()),/Export unavailable. Retry./);
  }finally{await act(async()=>tree?.unmount());}
});
test('account managers can retry classification changes without losing their selected activity', async () => {
  let classification=null, attempts=0, changed=0; const writes=[];
  const env=environment({get:async()=>({account:{code:'1500',name:'Equipment',type:'asset',is_cash:false,cash_flow_activity:classification},page:1,page_size:100,total:0,opening_balance:0,period_debit:0,period_credit:0,closing_balance:0,data:[]}),put:async(url,body)=>{attempts++;writes.push({url,body});if(attempts===1)throw new Error('Classification save failed');classification=body.cash_flow_activity;}});
  const Ledger=env.load(p('src/screens/books/LedgerView.tsx')).default;
  let tree;try{
    await act(async()=>{tree=create(React.createElement(Ledger,{account:{code:'1500',name:'Equipment'},dates:{from:'2026-04-01',to:'2026-04-30'},canManage:true,canExport:false,onClose(){},onChanged:()=>changed++}));});
    await press(tree,'Account cash flow activity');
    const option=tree.root.findAllByType('Pressable').find(b=>b.props.role==='radio'&&textOf(b)==='investing');
    await act(async()=>option.props.onPress());await press(tree,'Save cash flow classification');
    assert.match(textOf(tree.root),/Classification save failed/);
    await press(tree,'Save cash flow classification');assert.equal(attempts,2);assert.equal(changed,1);
    assert.equal(writes[1].url,'/accounts/1500/reporting');assert.equal(writes[1].body.cash_flow_activity,'investing');
  }finally{await act(async()=>tree?.unmount());}
});
test('INR formatting preserves every paisa for large totals and negative balances', () => {
  const {money,decimal}=environment().load(p('src/utils/booksMoney.ts'));
  assert.equal(decimal(9007199254740990),'90071992547409.90');
  assert.equal(decimal('9007199254740991'),'90071992547409.91');
  assert.equal(money('9007199254740991'),'₹9,00,71,99,25,47,409.91');
  assert.equal(money(-123456789),'₹-12,34,567.89');assert.equal(money(-1),'₹-0.01');
  assert.equal(money('00001'),'₹0.01');assert.equal(money(0),'₹0.00');assert.equal(decimal(null),'0.00');
  assert.equal(money('invalid'),'—');assert.throws(()=>decimal('1.5'),/integer paise/);
});

test('workspace exports active filters through the server and retries errors without saving partial rows', async () => {
  const calls = [], saved = []; let fail = true;
  const env = environment({
    exportCsv: async params => { calls.push(params); if (fail) throw new Error('Export failed. Retry.'); return 'all 120 invoices'; },
    get: async url => {
      if (url === '/bootstrap') return { settings: { organization_name: 'Company' }, stats: {} };
      if (url === '/lookups') return { contacts: [], items: [], accounts: [], payments: [], projects: [] };
      if (url === '/documents') return { data: [], total: 120 };
      return [];
    },
    mocks: {
      'expo-router': { useRouter: () => ({ setParams() {} }), useLocalSearchParams: () => ({ module: 'invoice' }) },
      'expo-sharing': {},
      [p('src/screens/books/export.ts')]: { saveCsvText: async (csv, filename) => saved.push({ csv, filename }) },
      [p('src/api/superAdminClient.ts')]: { superAdminClient: {} },
    },
  });
  const Screen = env.load(p('src/screens/books/BooksScreen.tsx')).default;
  let tree;
  try {
    await act(async () => { tree = create(React.createElement(Screen)); });
    await act(async () => new Promise(r => setTimeout(r, 20)));
    await press(tree, 'Export CSV');
    assert.match(textOf(tree.toJSON()), /Export failed. Retry./); assert.equal(saved.length, 0);
    fail = false; await press(tree, 'Export CSV');
    assert.equal(saved[0].csv, 'all 120 invoices');
    assert.deepEqual(calls[1], { module: 'invoice', search: '', status: '' });
    assert.match(textOf(tree.toJSON()), /All matching records are included across every page/);
  } finally { await act(async () => tree?.unmount()); }
});

test('web export saves a UTF-8 CSV file with one BOM and releases its download URL', async () => {
  const previous = { document: global.document, create: URL.createObjectURL, revoke: URL.revokeObjectURL, timer: global.setTimeout };
  let blob, clicked = 0, removed = 0, released, cleanup, anchor;
  try {
    global.document = { createElement: () => (anchor = { click() { clicked++; }, remove() { removed++; } }), body: { appendChild() {} } };
    URL.createObjectURL = value => { blob = value; return 'blob:books'; };
    URL.revokeObjectURL = value => { released = value; };
    global.setTimeout = fn => { cleanup = fn; };
    const { saveCsvText } = environment().load(p('src/screens/books/export.ts'));
    await saveCsvText('\uFEFF"name"\r\n"తెలుగు"', '../books.csv');
    assert.equal(Buffer.from(await blob.arrayBuffer()).toString('utf8'), '\uFEFF"name"\r\n"తెలుగు"');
    assert.equal(blob.type, 'text/csv;charset=utf-8'); assert.equal(clicked, 1); assert.equal(removed, 1);
    assert.equal(anchor.download, '..-books.csv'); assert.equal(released, undefined);
    cleanup(); assert.equal(released, 'blob:books');
  } finally {
    global.document = previous.document; URL.createObjectURL = previous.create; URL.revokeObjectURL = previous.revoke; global.setTimeout = previous.timer;
  }
});

test('mobile export shares an actual CSV file and removes the temporary file after success or failure', async () => {
  for (const fails of [false, true]) {
    const writes = [], shares = [], deleted = [];
    const load = loader({
      'react-native': { Platform: { OS: 'android' } },
      [p('src/api/books.ts')]: { decimal: n => String(n) },
      'expo-file-system/legacy': {
        cacheDirectory: 'file:///cache/', EncodingType: { UTF8: 'utf8' },
        makeDirectoryAsync: async () => {},
        writeAsStringAsync: async (...args) => writes.push(args),
        deleteAsync: async (...args) => deleted.push(args),
      },
      'expo-sharing': { isAvailableAsync: async () => true, shareAsync: async (...args) => { shares.push(args); if (fails) throw new Error('Sharing failed'); } },
    });
    const { saveCsvText } = load(p('src/screens/books/export.ts'));
    if (fails) await assert.rejects(saveCsvText('a,b', 'books.csv'), /Sharing failed/);
    else await saveCsvText('a,b', 'books.csv');
    assert.match(writes[0][0], /^file:\/\/\/cache\/books-export-.*\/books.csv$/);
    assert.equal(writes[0][1], '\uFEFFa,b'); assert.equal(shares[0][0], writes[0][0]);
    assert.equal(shares[0][1].mimeType, 'text/csv'); assert.equal(deleted.length, 1);
  }
});
