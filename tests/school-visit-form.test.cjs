const assert = require('node:assert/strict');
const test = require('node:test');
const { join } = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { uiLoader, frontend, textOf } = require('./helpers.cjs');

test('the visit form selects brochure interests, visit dates, and conditional details without typing', () => {
  const palette = { ink: '#123', muted: '#345', surface: '#fff', inset: '#eee', action: '#900', line: '#ccc' };
  const load = uiLoader({
    'react-native': { View: 'View', Text: 'Text', Pressable: 'Pressable', StyleSheet: { create: (styles) => styles } },
    [join(frontend, 'src/components/ui/Button.tsx')]: {
      Button: ({ title, onPress, disabled, ...props }) => React.createElement('Button', { onPress, disabled, ...props }, title),
    },
    [join(frontend, 'src/components/ui/MotionPressable.tsx')]: { MotionPressable: 'Pressable' },
    [join(frontend, 'src/screens/sales/salesUi.tsx')]: {
      salesStyles: { tab: {}, tabLabel: {} }, useSalesLayout: () => ({ palette }),
    },
    [join(frontend, 'src/screens/territory/territoryUi.tsx')]: {
      territoryStyles: { row: {} }, indiaDate: () => '2026-12-07', formatDay: (date) => date,
      Section: ({ children }) => React.createElement('View', null, children),
      Copy: ({ children }) => React.createElement('Text', null, children),
      Choice: ({ items, onChange }) => items.map(([key, label]) =>
        React.createElement('Chip', { key, onPress: () => onChange(key), accessibilityLabel: key }, label)),
    },
  });
  const { SchoolVisitForm } = load(join(frontend, 'src/screens/visits/SchoolVisitForm.tsx'));
  let saved;
  function Form() {
    const [value, onChange] = React.useState({});
    return React.createElement(SchoolVisitForm, {
      value, onChange, contacts: [], canSchedule: true, busy: false, onSave: () => { saved = value; },
    });
  }
  let screen;
  act(() => { screen = create(React.createElement(Form)); });
  function choose(label) {
    const option = screen.root.findAll((node) => ['Chip', 'Button', 'Pressable'].includes(node.type) &&
      (node.props.accessibilityLabel === label || textOf(node) === label))[0];
    assert.ok(option, label);
    act(() => option.props.onPress());
  }

  choose('Demo delivered');
  assert.equal(screen.root.findAllByType('TextInput').length, 0);
  choose('Features of interest');
  choose('Automated fee reminders');
  choose('Live bus tracking and stop alerts');
  choose('Purchase and ERP details');
  choose('YES');
  choose('Edunext');
  choose('Continue');
  choose('Revisit');
  const reviewButton = () => screen.root.findAllByType('Button').find((node) => textOf(node) === 'Review visit');
  assert.equal(reviewButton().props.disabled, true);
  choose('Choose next visit date');
  choose('2026-12-12');
  assert.equal(reviewButton().props.disabled, false);
  choose('Review visit');
  assert.match(textOf(screen.root), /Automated fee reminders/);
  assert.match(textOf(screen.root), /2026-12-12/);
  choose('Save visit'); // Even a direct call to the disabled handler must be rejected.
  assert.equal(saved, undefined);
  const { visitTasks } = load(join(frontend, 'src/content/salesFieldGuide.ts'));
  for (const task of visitTasks) choose(task.label);
  choose('Save visit');
  assert.deepEqual(saved.checklist, visitTasks.map(task => task.id));
  assert.equal(saved.outcome, 'DEMO');
  assert.deepEqual(saved.brochure_interests, ['FEE_RECOVERY', 'LIVE_BUS']);
  assert.equal(saved.next_visit_date, '2026-12-12');
  assert.equal(saved.next_action, 'REVISIT');
  assert.equal(saved.vendor, 'EDUNEXT');
  choose('Back');
  choose('Clear next visit date');
  assert.equal(reviewButton().props.disabled, true);
});
