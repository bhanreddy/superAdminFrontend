const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { frontend, uiLoader, loader, pressable, textOf } = require('./helpers.cjs');

const src = (path) => join(frontend, 'src', path);
const services = src('services/territoryService.ts');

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
  assert.ok(button('Continue').props.disabled);
  await press('Capture visit GPS');
  assert.match(textOf(screen.root), /GPS denied/);
  await press('GPS unavailable');
  await press('Continue');
  await press('Meeting held');
  await press('Principal');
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
  await press('Save visit');
  assert.equal(submissions.length, 1);
  const [user, school, payload] = submissions[0];
  assert.equal(user, 'rep');
  assert.equal(school, 'school-1');
  assert.equal(payload.location_note, 'GPS unavailable');
  assert.equal(payload.visit_form.outcome, 'NO_MEETING');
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
