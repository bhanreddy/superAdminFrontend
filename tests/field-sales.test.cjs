const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { frontend, backend, uiLoader, loader, pressable, textOf } = require('./helpers.cjs');

const src = (path) => join(frontend, 'src', path);
const services = src('services/territoryService.ts');

const { visitChecklist, visitTasks } = loader()(src('content/salesFieldGuide.ts'));
const taskIds = visitTasks.map(task => task.id);

test('the playbook and both CRM submission paths use the same five tasks', () => {
  const { VISIT_TASKS } = require(join(backend, 'src/services/crm/schoolVisitForm.js'));
  assert.equal(taskIds.length, 5);
  assert.deepEqual(taskIds, VISIT_TASKS);
});

async function mount(t, element) {
  let screen;
  await act(async () => {
    screen = create(element);
  });
  t.after(() => act(() => screen.unmount()));
  const button = (name) => pressable(screen.root, name);
  const press = async (name) => {
    const target = button(name);
    assert.ok(target, name);
    assert.ok(!target.props.disabled, name);
    await act(async () => {
      await target.props.onPress();
    });
  };
  return { screen, press, button };
}

test('a school opened from the directory keeps its ID and appointment through the planner and route review', async (t) => {
  const saves = [];
  const navigation = [];
  const load = uiLoader({
    'expo-router': {
      useRouter: () => ({ push: (r) => navigation.push(r) }),
      useLocalSearchParams: () => ({ school: 'campus-a' }),
    },
    [src('contexts/TerritoryContext.tsx')]: {
      useTerritory: () => ({ today: { label: 'Arun' }, refresh: async () => {} }),
    },
    [services]: {
      territoryApi: { school: async (id) => ({ account_id: id, school_name: 'Greenwood', mandal: 'Maddur' }) },
      errorText: String,
    },
    [src('services/fieldVisitService.ts')]: {
      fieldVisitApi: {
        getPlan: async () => ({
          day: { id: 'day-a' },
          stops: saves.map((stop) => ({ ...stop, id: 'v1', school_name: 'Greenwood', status: 'PLANNED' })),
        }),
        addPlanStop: async (stop) => saves.push(stop),
      },
    },
  });
  const Planner = load(src('screens/field/FieldPlannerScreen.tsx')).default;
  const { press, screen, button } = await mount(t, React.createElement(Planner));
  assert.match(textOf(screen.root), /Greenwood/);
  await press('Today');
  await press('14:00');
  await press('High');
  await press('Save to plan');
  assert.equal(saves.length, 1);
  assert.equal(saves[0].date, load(src('screens/territory/territoryUi.tsx')).indiaDate());
  assert.equal(saves[0].school_account_id, 'campus-a');
  assert.equal(saves[0].priority, 'HIGH');
  assert.equal(saves[0].appointment_time, '14:00');
  assert.equal(button('Save to plan'), undefined);
  await press('Review route');
  assert.equal(navigation[0].params.id, 'day-a');
  await press('Remove Greenwood');
  assert.ok(button('Remove stop'));
  await press('Keep stop');
  assert.equal(button('Remove stop'), undefined);
});

test('a failed search cannot silently create a school or submit a stop', async (t) => {
  const load = uiLoader({
    [services]: { errorText: (e) => e.message },
    [src('services/fieldVisitService.ts')]: {
      fieldVisitApi: {
        getPlan: async () => ({ stops: [] }),
        searchSchools: async () => {
          throw new Error('Search offline');
        },
      },
    },
  });
  const Planner = load(src('screens/field/FieldPlannerScreen.tsx')).default;
  const { press, screen, button } = await mount(t, React.createElement(Planner));
  act(() => screen.root.findByType('TextInput').props.onChangeText('Greenwood'));
  await press('Search');
  assert.match(textOf(screen.root), /Search offline/);
  assert.equal(button('Save to plan'), undefined);
  assert.doesNotMatch(textOf(screen.root), /Create school/);
});

test('location exception, changed outcome, reason and follow-up are reviewed before submitting a visit', async (t) => {
  const submissions = [];
  const load = uiLoader({
    [services]: {
      newTerritoryKey: () => 'new-visit',
      errorText: (e) => e.message,
      restoreVisit: async () => null,
      storeVisit: async () => {},
      submitVisit: async (...args) => {
        submissions.push(args);
        return 'saved';
      },
    },
    [src('services/territoryLocation.ts')]: {
      captureTerritoryLocation: async () => {
        throw new Error('GPS denied');
      },
    },
  });
  const { TerritoryVisit } = load(src('screens/territory/TerritoryVisit.tsx'));
  const { press, screen, button } = await mount(
    t,
    React.createElement(TerritoryVisit, {
      school: 'school-1',
      user: 'rep',
      contacts: [],
      onStepChange: () => {},
      onSaved: () => {},
    }),
  );
  assert.equal(button('Continue'), undefined);
  await press('Capture visit GPS');
  assert.match(textOf(screen.root), /GPS denied/);
  await press('GPS unavailable');
  await press('Continue');
  await press('Meeting held');
  await press('Who did you meet?');
  await press('Principal');
  await press('Main needs');
  await press('Fees');
  await press('No meeting');
  assert.ok(button('Continue').props.disabled);
  await press('School closed');
  await press('Continue');
  await press('Call');
  assert.ok(button('Review visit').props.disabled);
  await press('Tomorrow');
  await press('Review visit');
  assert.equal(submissions.length, 0);
  assert.match(textOf(screen.root), /School closed/);
  assert.doesNotMatch(textOf(screen.root), /Principal|Fees/);
  assert.equal(button('Visit checklist').props.accessibilityState.expanded, true);
  assert.equal(button('Save visit').props.disabled, true);
  for (const item of visitChecklist.slice(0, -1)) await press(item);
  assert.equal(button('Save visit').props.disabled, true);
  assert.match(textOf(screen.root), /1 remaining checklist task/);
  await press(visitChecklist.at(-1));
  await press('Save visit');
  assert.equal(submissions.length, 1);
  const [user, school, payload] = submissions[0];
  assert.equal(user, 'rep');
  assert.equal(school, 'school-1');
  assert.equal(payload.location_note, 'GPS unavailable');
  assert.equal(payload.visit_form.outcome, 'NO_MEETING');
  assert.deepEqual(payload.visit_form.checklist, taskIds);
  assert.equal(payload.visit_form.next_action, 'CALL');
  assert.equal(
    payload.visit_form.followup_date,
    load(src('screens/visits/VisitDatePicker.tsx')).visitDateOffset(1),
  );
  assert.equal(payload.visit_form.met_role, undefined);
  assert.match(textOf(screen.root), /Visit saved/);
});

test('day starts queue connection failures and surface server rejections', async () => {
  let status = 403;
  const data = new Map();
  const load = loader({
    '@react-native-async-storage/async-storage': {
      getItem: async (k) => data.get(k),
      setItem: async (k, v) => data.set(k, v),
    },
    [src('api/crmClient.ts')]: {
      crmClient: {
        post: async () => {
          throw Object.assign(new Error('Start failed'), { response: { status } });
        },
      },
    },
  });
  const { fieldVisitApi, getQueue, FieldVisitQueuedError } = load(src('services/fieldVisitService.ts'));
  await assert.rejects(() => fieldVisitApi.startDay({ client_key: 'start-1' }), /Start failed/);
  assert.deepEqual(await getQueue(), []);
  status = 503;
  await assert.rejects(() => fieldVisitApi.startDay({ client_key: 'start-2' }), FieldVisitQueuedError);
  assert.equal((await getQueue())[0].client_key, 'start-2');
});

test('planned visit keeps the playbook checklist through check-in, edit and offline retry', async (t) => {
  const drafts = new Map();
  const submissions = [];
  const navigated = [];
  const visit = { school_account_id: 's1', school_name: 'Greenwood', status: 'PLANNED' };
  class FieldVisitQueuedError extends Error {}
  const load = uiLoader({
    'expo-router': {
      useLocalSearchParams: () => ({ id: 'visit-1' }),
      useRouter: () => ({ replace: route => navigated.push(route) }),
    },
    [services]: { errorText: e => e.message },
    [src('services/territoryLocation.ts')]: {
      captureTerritoryLocation: async () => ({ lat: 12, lng: 77, accuracy: 20 }),
    },
    [src('services/fieldVisitService.ts')]: {
      loadDraft: async (id, key) => drafts.get(id + key),
      saveDraft: async (id, key, data) => drafts.set(id + key, data),
      FieldVisitQueuedError,
      fieldVisitApi: {
        getVisit: async () => ({ ...visit }),
        timeline: async () => [],
        checkIn: async data => {
          assert.equal(data.visit_id, 'visit-1');
          visit.status = 'CHECKED_IN';
          visit.gps_accuracy = data.gps_accuracy;
        },
        completeVisit: async (id, payload) => {
          submissions.push(payload);
          if (submissions.length === 1) throw new FieldVisitQueuedError('Saved offline');
        },
      },
    },
  });
  const Screen = load(src('screens/field/FieldVisitDetailScreen.tsx')).default;
  const { screen, button, press } = await mount(t, React.createElement(Screen));
  await press('Visit checklist');
  for (const item of visitChecklist) assert.equal(button(item).props.accessibilityState.checked, false);
  await press(visitChecklist[0]);
  assert.deepEqual(drafts.get('visit-1school-visit:employee-a').value.checklist, ['SCHOOL_PROFILE']);
  await press('Check in with GPS');
  await press('Visit checklist');
  assert.equal(button(visitChecklist[0]).props.accessibilityState.checked, true);
  await press('Demo delivered');
  await press('Main needs');
  await press('Fees');
  await press('Transport');
  assert.equal(button('Exams').props.disabled, true);
  await press('Continue');
  assert.equal(button('Visit checklist').props.accessibilityState.expanded, false);
  await press('Revisit');
  await press('Tomorrow');
  await press('Review visit');
  assert.match(textOf(screen.root), /GPS ±20 m/);
  assert.equal(button('Edit location'), undefined);
  await press('Edit meeting');
  await press('Declined');
  assert.equal(button('Continue').props.disabled, true);
  await press('Timing');
  await press('Continue');
  await press('Review visit');
  await press('Edit follow-up');
  await press('Call');
  assert.equal(button('Review visit').props.disabled, true);
  await press('In a week');
  await press('Review visit');
  assert.equal(submissions.length, 0);
  for (const item of visitChecklist.slice(1)) await press(item);
  assert.equal(button('Save visit').props.disabled, false);
  await press(visitChecklist.at(-1));
  assert.equal(button('Save visit').props.disabled, true);
  await press(visitChecklist.at(-1));
  await press('Save visit');
  assert.match(textOf(screen.root), /Saved offline/);
  assert.equal(button('Save visit'), undefined);
  await press('Retry visit sync');
  assert.deepEqual(navigated, ['/(app)/field/today']);
  assert.equal(submissions.length, 2);
  assert.deepEqual(submissions[0], submissions[1]);
  const { visit_form } = submissions[0];
  assert.deepEqual(visit_form.needs, ['FEES', 'TRANSPORT']);
  assert.equal(visit_form.outcome, 'DECLINED');
  assert.equal(visit_form.reason, 'TIMING');
  assert.equal(visit_form.next_action, 'CALL');
  assert.equal(visit_form.next_visit_date, undefined);
  assert.deepEqual(visit_form.checklist, taskIds);
  assert.equal(visit_form.checked, undefined);
  assert.equal(submissions[0].checked, undefined);
});

test('school visit restores draft checks, requires a valid location, and resets after saving', async (t) => {
  let item;
  let saved;
  const load = uiLoader({
    [services]: {
      newTerritoryKey: () => 'next',
      errorText: e => e.message,
      restoreVisit: async () => ({ payload: { visit_form: {}, client_key: 'original' }, checks: [item] }),
      storeVisit: async () => {},
      submitVisit: async (user, school, payload) => { saved = payload; return 'saved'; },
    },
    [src('services/territoryLocation.ts')]: {
      captureTerritoryLocation: async () => ({ lat: 12, lng: 77, accuracy: 112, captured_at: new Date().toISOString() }),
    },
  });
  [item] = load(src('content/salesFieldGuide.ts')).visitChecklist;
  const { TerritoryVisit } = load(src('screens/territory/TerritoryVisit.tsx'));
  const { screen, press, button } = await mount(t, React.createElement(TerritoryVisit, {
    school: 'campus', user: 'rep', contacts: [], onStepChange() {}, onSaved() {},
  }));
  await press('Visit checklist');
  assert.equal(button(item).props.accessibilityState.checked, true);
  await press(item);
  assert.equal(button(item).props.accessibilityState.checked, false);
  await press(item);
  await press('Capture visit GPS');
  assert.equal(button('Continue'), undefined);
  assert.ok(button('Retry GPS'));
  await press('GPS accuracy too low');
  await press('Continue');
  await press('Meeting held');
  await press('Continue');
  await press('Review visit');
  await press('Edit location');
  await press('Meeting off campus');
  await press('Continue');
  await press('Continue');
  await press('Review visit');
  assert.match(textOf(screen.root), /Meeting off campus/);
  for (const item of visitChecklist.slice(1)) await press(item);
  await press('Save visit');
  assert.equal(saved.client_key, 'original');
  assert.equal(saved.location_note, 'Meeting off campus');
  assert.deepEqual(saved.visit_form.checklist, taskIds);
  assert.equal(saved.checks, undefined);
  await press('Record another visit');
  await press('Visit checklist');
  assert.equal(button(item).props.accessibilityState.checked, false);
});

test('a linked visit reviews the current task and requires confirmation after the task changes', async (t) => {
  const load = uiLoader();
  const { SchoolVisitForm } = load(src('screens/visits/SchoolVisitForm.tsx'));
  const opportunity = {
    id: 'opportunity-1',
    task_id: 'new-task',
    title: 'Call the principal',
    due_at: new Date(Date.now() + 86400000).toISOString(),
  };
  let saved;
  function Form() {
    const [value, onChange] = React.useState({
      outcome: 'MET',
      checklist: taskIds,
      step_input: { mode: 'keep' },
      next_step: { mode: 'keep', task_id: 'old-task' },
    });
    return React.createElement(SchoolVisitForm, {
      opportunity, value, onChange, contacts: [], canSchedule: false, busy: false, onSave: () => { saved = value; },
    });
  }
  const { screen, button, press } = await mount(t, React.createElement(Form));
  await press('Continue');
  assert.equal(button('Revisit'), undefined);
  assert.ok(button('Review visit').props.disabled);
  assert.match(textOf(screen.root), /deal action changed/);
  await press('Keep action');
  await press('Review visit');
  assert.match(textOf(screen.root), /Keep current action · Call the principal/);
  await press('Save visit');
  assert.deepEqual(saved.next_step, { mode: 'keep', task_id: 'new-task' });
});

test('older offline visits reopen for review without silently completing tasks', async t => {
  const load = uiLoader({
    [services]: {
      newTerritoryKey: () => 'unused',
      errorText: e => e.message,
      restoreVisit: async () => ({
        payload: { visit_form: { outcome: 'NO_MEETING', reason: 'SCHOOL_CLOSED' }, client_key: 'pending' },
        queued: true, checks: [visitChecklist[0], 'unknown'],
      }),
      storeVisit: async () => {},
    },
    [src('services/territoryLocation.ts')]: {},
  });
  const { TerritoryVisit } = load(src('screens/territory/TerritoryVisit.tsx'));
  const { screen, press, button } = await mount(t, React.createElement(TerritoryVisit, {
    school: 'campus', user: 'rep', contacts: [], onStepChange() {}, onSaved() {},
  }));
  assert.match(textOf(screen.root), /Review this offline visit/);
  await press('Visit checklist');
  assert.equal(button(visitChecklist[0]).props.accessibilityState.checked, true);
  for (const item of visitChecklist.slice(1)) assert.equal(button(item).props.accessibilityState.checked, false);
});

test('managers can inspect each visit by rep, page through older visits and distinguish missing records', async t => {
  const calls = [];
  const service = {
    label: s => s,
    money: String,
    salesApi: {
      performance: async () => ({
        team: [{ id: 'rep', owner_id: 'owner', name: 'Alex', role: 'Sales', goals: {}, actual: {} }],
        manage: true, forecast: [], losses: [],
      }),
      visitChecklists: async (...args) => {
        calls.push(args);
        if (args[1] === 10) return { rows: [{ id: 'old', school_name: 'Old school', checklist: null }], next: null };
        return { rows: [{
          id: 'a', school_name: 'Greenwood', checklist: taskIds, outcome: 'NO_MEETING',
          checklist_confirmed_at: '2026-12-01T08:00:00Z', checklist_confirmed_by: 'rep',
        }], next: 10 };
      },
    },
  };
  const load = uiLoader({
    'expo-router': { useFocusEffect: fn => React.useEffect(fn, [fn]), useRouter: () => ({}) },
    [src('services/salesWorkspace.ts')]: service,
    [src('components/ui/Skeleton.tsx')]: { SkeletonCard: () => null },
  });
  const Screen = load(src('screens/sales/SalesPerformance.tsx')).default;
  const { screen, press } = await mount(t, React.createElement(Screen));
  assert.deepEqual(calls, []);
  await press('Visit checklists for Alex');
  assert.deepEqual(calls, [['rep', 0, 'month']]);
  await press('Greenwood, No meeting, 5 of 5 tasks');
  for (const task of visitChecklist) assert.ok(textOf(screen.root).includes(task));
  assert.match(textOf(screen.root), /Saved in CRM/);
  await press('Older visits');
  assert.deepEqual(calls.at(-1), ['rep', 10, 'month']);
  assert.match(textOf(screen.root), /Old schoolNo checklist recorded/);
  assert.doesNotMatch(textOf(screen.root), /5 of 5 tasks/);
  await press('Newer visits');
  await press('All visits');
  assert.deepEqual(calls.at(-1), ['rep', 0, 'all']);
  service.salesApi.performance = async () => ({ team: [{ id: 'rep', name: 'Alex', goals: {}, actual: {} }],
    manage: false, forecast: [], losses: [] });
  const repView = await mount(t, React.createElement(Screen));
  assert.equal(repView.button('Visit checklists for Alex'), undefined);
});
