const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { frontend, loader, uiLoader, pressable } = require('./helpers.cjs');

function loadService(platform, post) {
  const storage = new Map();
  return loader({
    'react-native': {Platform:{OS:platform}},
    'expo-document-picker': {},
    'expo-file-system/legacy': {},
    'expo-sharing': {},
    '@react-native-async-storage/async-storage': {
      setItem: async (key,value)=>storage.set(key,value),
      getItem: async (key)=>storage.get(key)||null,
      removeItem: async (key)=>storage.delete(key),
    },
    [join(frontend,'src/api/crmClient.ts')]:{ crmClient:{post},getCrmBaseUrl:()=>'https://portal.test/' },
  })(join(frontend,'src/services/territoryService.ts'));
}

test('whatsapp direct links encode the message and brochure for web and native', () => {
  for (const platform of ['web','android','ios']) {
    const { whatsappLink,publicBrochureUrl }=loadService(platform);
    const message=`Hello principal 👋\nSchoolIMS brochure\n${publicBrochureUrl('poster-id')}`;
    const link=new URL(whatsappLink('+91 98765-43210',message));
    assert.equal(link.origin,'https://wa.me');
    assert.equal(link.pathname,'/919876543210');
    assert.equal(link.searchParams.get('text'),message);
    assert.throws(()=>whatsappLink('',message),/valid Indian mobile/);
    assert.throws(()=>whatsappLink('040 12345678',message),/valid Indian mobile/);
  }
});

test('offline drafts and retries keep the same visit key within the signed-in user account', async () => {
  let connected = false;
  const sent = [];
  const { submitVisit,restoreVisit }=loadService('android',async (path,payload)=>{
    if(!connected)throw new Error('Offline');
    sent.push([path,payload]);
    return {data:{id:'visit-1'}};
  });
  const checks = ['SCHOOL_PROFILE', 'DECISION_MAKERS', 'PARENT_ACCESS', 'DEMO_TERMS', 'NEXT_STEP'];
  const draft={
    visit_form: {outcome: 'NO_MEETING', reason: 'UNAVAILABLE', checklist: checks},
    outcome:'DM_UNAVAILABLE',contact_name:'Principal',notes:'Next week',next_action:'Call again',
    follow_at:'2026-12-08T10:00:00+05:30',qualification:{},location_note:'No fix',gps:null,
    client_key:'retry-visit',event_time:'2026-12-06T18:55:00+05:30',
  };
  assert.equal(await submitVisit('arun','office-a',draft),'queued');
  assert.equal(await restoreVisit('naveen','office-a'),null);
  const queued=await restoreVisit('arun','office-a');
  assert.deepEqual(queued.payload.visit_form.checklist, checks);
  assert.equal(queued.payload.checks, undefined);
  connected=true;
  assert.equal(await submitVisit('arun','office-a',queued.payload),'saved');
  assert.deepEqual(sent[0][1].visit_form.checklist, checks);
  assert.equal(sent[0][1].checks, undefined);
  assert.equal(sent[0][1].client_key,draft.client_key);
  assert.equal(sent[0][1].expected_actor_id,'arun');
  assert.equal(await restoreVisit('arun','office-a'),null);
});

function schoolDirectory(t, schoolMandals = async () => [], schoolDistricts = async () => []) {
  const requests = [];
  const load = uiLoader({
    'react-native': {
      FlatList: ({ data, ListHeaderComponent, ListFooterComponent }) => React.createElement(
        'SchoolList', { data }, ListHeaderComponent, ListFooterComponent),
    },
    'expo-router': { useLocalSearchParams: () => ({ tab: 'schools' }), useRouter: () => ({}) },
    [join(frontend, 'src/contexts/TerritoryContext.tsx')]: { useTerritory: () => ({}) },
    [join(frontend, 'src/screens/territory/SalesOverview.tsx')]: { useRefreshOnReturn() {} },
    [join(frontend, 'src/screens/territory/TerritoryManagement.tsx')]: {},
    [join(frontend, 'src/screens/territory/TerritoryTrip.tsx')]: {},
    [join(frontend, 'src/services/territoryService.ts')]: {
      errorText: (error) => error.message,
      territoryApi: {
        schools: (params, signal) => new Promise((resolve, reject) => requests.push({ params, signal, resolve, reject })),
        schoolMandals, schoolDistricts,
      },
    },
  });
  const Home = load(join(frontend, 'src/screens/territory/TerritoryHome.tsx')).default;
  let screen;
  act(() => { screen = create(React.createElement(Home)); });
  t.after(() => act(() => screen.unmount()));
  const press = (label) => pressable(screen.root, label).props.onPress();
  const ids = () => screen.root.findByType('SchoolList').props.data.map(({ source_id }) => source_id);
  const resolvePage = (index, ids, next) => act(async () => {
    requests[index].resolve({ rows: ids.map((source_id) => ({ source_id })), next });
  });
  return { screen, requests, press, ids, resolvePage };
}

test('Load more schools requests each cursor once and stops at the last page', async (t) => {
  const { screen, requests, press, ids, resolvePage } = schoolDirectory(t);
  await resolvePage(0, ['A'], 'A');
  const firstPress = pressable(screen.root, 'Load more schools').props.onPress;
  act(() => { firstPress(); firstPress(); firstPress(); });
  assert.deepEqual(requests.map(({ params }) => params.after), [undefined, 'A']);

  await resolvePage(1, ['A', 'B'], 'B');
  act(() => firstPress());
  assert.equal(requests.length, 2);
  assert.deepEqual(ids(), ['A', 'B']);
  act(() => press('Load more schools'));
  await act(async () => { requests[2].reject(new Error('Network error')); });
  act(() => press('Retry'));
  assert.equal(requests[3].params.after, 'B');
  await resolvePage(3, ['C'], null);
  assert.deepEqual(ids(), ['A', 'B', 'C']);
  assert.equal(pressable(screen.root, 'Load more schools'), undefined);
});

test('selecting a searchable Mandal filters immediately and replaces a pending school page', async (t) => {
  let optionRequests = 0;
  const { screen, requests, press, ids, resolvePage } = schoolDirectory(t, async () => {
    optionRequests++;
    return ['Kosgi', 'Maddur'];
  });
  await resolvePage(0, ['A'], 'A');
  act(() => press('Load more schools'));
  await act(async () => press('Mandal, All mandals'));
  act(() => screen.root.findAllByType('TextInput').find((input) =>
    input.props.accessibilityLabel === 'Search mandals').props.onChangeText(' madd '));
  assert.equal(pressable(screen.root, 'Kosgi'), undefined);
  assert.equal(requests.length, 2);
  act(() => press('Maddur'));
  assert.equal(requests[1].signal.aborted, true);
  assert.equal(requests[2].params.mandal, 'Maddur');
  assert.equal(requests[2].params.after, undefined);
  await resolvePage(2, ['M'], 'M');
  await resolvePage(1, ['B'], 'B');
  assert.deepEqual(ids(), ['M']);

  act(() => press('Load more schools'));
  assert.equal(requests[3].params.mandal, 'Maddur');
  assert.equal(requests[3].params.after, 'M');
  await resolvePage(3, ['N'], null);

  act(() => press('Mandal, Maddur'));
  act(() => press('All mandals'));
  assert.equal(requests[4].params.mandal, '');
  assert.equal(requests[4].params.after, undefined);
  assert.equal(optionRequests, 1);
});

test('district search scopes mandals, cancels pending results and keeps the pair through pagination', async (t) => {
  const scopes = [];
  const { screen, requests, press, ids, resolvePage } = schoolDirectory(t, async (_, district) => {
    scopes.push(district);
    return district ? ['Kosgi'] : ['Maddur', 'Kosgi'];
  }, async () => ['Hyderabad', 'Narayanpet']);
  await act(async () => press('Mandal, All mandals'));
  act(() => press('Maddur'));
  await act(async () => press('District, All districts'));
  act(() => screen.root.findByProps({accessibilityLabel:'Search districts', placeholder:'Search districts'}).props.onChangeText(' nAr '));
  assert.equal(pressable(screen.root, 'Hyderabad'), undefined);
  act(() => press('Narayanpet'));
  assert.equal(requests[1].signal.aborted, true);
  assert.equal(requests[2].params.district, 'Narayanpet');
  assert.equal(requests[2].params.mandal, '');
  await act(async () => press('Mandal, All mandals'));
  assert.deepEqual(scopes, ['', 'Narayanpet']);
  assert.equal(pressable(screen.root, 'Maddur'), undefined);
  act(() => press('Kosgi'));
  await resolvePage(3, ['S1'], 'S1');
  await resolvePage(2, ['old'], null);
  assert.deepEqual(ids(), ['S1']);
  act(() => press('Load more schools'));
  assert.equal(requests[4].params.district, 'Narayanpet');
  assert.equal(requests[4].params.mandal, 'Kosgi');
  assert.equal(requests[4].params.after, 'S1');
  act(() => press('Clear filters'));
  assert.equal(requests[5].params.district, '');
  assert.equal(requests[5].params.mandal, '');
  assert.equal(requests[5].params.after, undefined);
});
