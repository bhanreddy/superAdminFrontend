const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { frontend, uiLoader, pressable, textOf } = require('./helpers.cjs');

const load = uiLoader({
  [path.join(frontend, 'src/api/crmClient.ts')]: { crmClient: {} },
  'react-native': {
    SafeAreaView: 'SafeAreaView',
    FlatList: ({ data, renderItem, ListHeaderComponent, ListEmptyComponent }) =>
      React.createElement('View', null, ListHeaderComponent,
        data.length ? data.map(item => React.cloneElement(renderItem({ item }), { key: item.id })) : ListEmptyComponent),
  },
});
const { catalogueRows, CatalogueButton, schoolPlanLabel } =
  load(path.join(frontend, 'src/screens/sales/SchoolImsCatalogue.tsx'));

test('plan scope accumulates once per feature and keeps sample workflows out of quotes', () => {
  const included = new Set();
  for (const plan of ['Core', 'Premium', 'Elite']) {
    const additions = catalogueRows(plan, 'New in plan', '');
    assert.ok(additions.length > 0);
    for (const row of additions) {
      assert.equal(row.tier, plan);
      assert.equal(included.has(row.id), false);
      included.add(row.id);
    }
    assert.deepEqual(new Set(catalogueRows(plan, 'Included', '').map(r => r.id)), included);
  }
  const excluded = catalogueRows('Core', 'Excluded', '');
  assert.ok(excluded.some(r => r.id === 'checkout'));
  assert.ok(excluded.some(r => r.id === 'weekend'));
  assert.ok(excluded.every(r => !included.has(r.id)));
  assert.equal(schoolPlanLabel('menu.insurance'), 'Outside plans');
  assert.equal(schoolPlanLabel('nav.fees'), 'From Premium');
  assert.equal(schoolPlanLabel('school_copilot'), 'From Elite');
});

test('API aliases, nested routers, loops, dynamic paths and controls are searchable', () => {
  const find = query => catalogueRows('Elite', 'Included', query).map(r => r.id);
  assert.deepEqual(find('GET /api/v1/fees/collection-access'), ['hours']);
  assert.deepEqual(find('/api/v1/transport/trips/:tripId/stops/:stopId/skip'), ['trips']);
  assert.deepEqual(find('/api/v1/results/teacher-marks-analysis/context'), ['marksAnalysis']);
  assert.deepEqual(find('/api/v1/assessment-attempts/:id/submit'), ['assessment']);
  assert.deepEqual(find('/api/v1/curriculum/assessment-attempts/:id/submit'), ['assessment']);
  assert.ok(find('/admin/events/[id]/report').includes('eventReport'));
  assert.ok(catalogueRows('Core', 'Controls', 'after hours').some(r => r.id === 'hours'));
  assert.equal(catalogueRows('Core', 'Included', 'OMR').length, 0);
});

test('the comparison opens on the quoted tier, shows evidence and lets the user clear an empty search', () => {
  let view;
  const press = label => act(() => { pressable(view.root, label).props.onPress(); });
  const search = text => act(() => { view.root.findByType('TextInput').props.onChangeText(text); });
  act(() => { view = create(React.createElement(CatalogueButton, { plan: 'Core' })); });
  try {
    press('Explore Core features');
    press('Controls');
    search('after hours');
    press('After-hours fee collection lock');
    assert.match(textOf(view.root), /feeCollectionAccess.test.js/);
    search('OMR');
    assert.match(textOf(view.root), /No matches/);
    press('Show all features');
    assert.match(textOf(view.root), /OMR scanning and review/);
    press('Close feature comparison');
    assert.doesNotMatch(textOf(view.root), /OMR scanning/);
  } finally { act(() => view.unmount()); }
});

test('browsing Elite inside a Premium deal keeps the middle-band quote and submits version 2', () => {
  const { DealCommercials } = load(path.join(frontend, 'src/screens/sales/DealCommercials.tsx'));
  const commands = [];
  let view;
  const press = label => act(() => { pressable(view.root, label).props.onPress(); });
  const props = {
    deal: { proposals: [], school: { students: 500 } }, editable: true, busy: false,
    run: body => commands.push(body),
  };
  act(() => { view = create(React.createElement(DealCommercials, props)); });
  try {
    const contact = view.root.findAllByType('TextInput').find(input =>
      input.props.accessibilityLabel === 'Sales contact phone or email');
    act(() => contact.props.onChangeText('sales@example.test'));
    press('Explore Premium features');
    const elite = view.root.findAllByType('Pressable').find(el => el.props.accessibilityLabel === 'Elite');
    act(() => elite.props.onPress());
    assert.match(textOf(view.root), /OMR scanning/);
    press('Close feature comparison');
    assert.equal(commands.length, 0);
    assert.match(textOf(view.root), /1,26,000/);
    press('Save list-price quote');
    assert.equal(commands.length, 1);
    assert.equal(commands[0].plan, 'Premium');
    assert.equal(commands[0].plan_version, 2);
    assert.equal(commands[0].students, 500);
  } finally { act(() => view.unmount()); }
});
