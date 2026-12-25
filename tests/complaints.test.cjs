const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { frontend, textOf, uiLoader } = require('./helpers.cjs');

global.IS_REACT_ACT_ENVIRONMENT = true;

function ticket(id, title) {
  return { id, title, school_id: 101, status: 'OPEN', priority: 'MEDIUM', description: 'Support request', created_at: '2026-12-24' };
}

async function render(t, role, getTickets) {
  const calls = [];
  const source = (file) => path.join(frontend, 'src', file);
  const Picker = Object.assign(({ children, ...props }) => React.createElement('Picker', props, children), {
    Item: 'PickerItem',
  });
  const load = uiLoader({
    '@react-native-picker/picker': { Picker },
    [source('components/ui/ScreenHeader.tsx')]: { ScreenHeader: 'ScreenHeader' },
    [source('components/ui/Button.tsx')]: { Button: 'Button' },
    [source('hooks/useAuth.ts')]: { useAuth: () => ({ role, can: (permission) => permission === 'complaints.read' }) },
    [source('services/apiService.ts')]: { superAdminApi: {
      getSupportSchools: async () => ({ data: [{ id: 101, name: 'School A', can_create: false }] }),
      getSupportTickets: (params) => {
        calls.push(params);
        return getTickets(params);
      },
    } },
  });
  const { default: ComplaintsScreen } = load(source('screens/complaints/ComplaintsScreen.tsx'));
  let tree;
  await act(async () => { tree = create(React.createElement(ComplaintsScreen)); });
  t.after(() => act(async () => tree.unmount()));
  const picker = () => tree.root.findByType('Picker');
  return {
    calls,
    queueOptions: () => picker().findAllByType('PickerItem').map((item) => item.props.value),
    select: (value) => act(async () => picker().props.onValueChange(value)),
    text: () => textOf(tree.root),
  };
}

test('the complaint screen requests a school only when explicitly selected and discards a stale queue response', async (t) => {
  let resolveMine;
  const mine = new Promise((resolve) => { resolveMine = resolve; });
  const view = await render(t, 'SUPPORT_EXECUTIVE', ({ scope }) =>
    scope === 'mine' ? mine : Promise.resolve({ data: [ticket('school', 'School A complaint')] }));
  assert.deepEqual(view.calls, [{ scope: 'mine' }]);
  assert.deepEqual(view.queueOptions(), ['mine', 'assigned', 'school:101']);

  await view.select('school:101');
  assert.deepEqual(view.calls[1], { scope: 'school', school_id: 101 });
  assert.match(view.text(), /School A complaint/);
  await act(async () => resolveMine({ data: [ticket('mine', 'Old queue result')] }));
  assert.doesNotMatch(view.text(), /Old queue result/);
});

test('platform administrators get an explicit all-schools option and still start in the personal queue', async (t) => {
  const view = await render(t, 'SUPER_ADMIN', async () => ({ data: [] }));
  assert.deepEqual(view.calls, [{ scope: 'mine' }]);
  assert.ok(view.queueOptions().includes('all'));
  await view.select('all');
  assert.deepEqual(view.calls[1], { scope: 'all' });
});
