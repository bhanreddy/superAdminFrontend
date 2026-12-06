const assert = require('node:assert/strict');
const { test } = require('node:test');
const { join } = require('node:path');
const { frontend, loader } = require('./helpers.cjs');

function loadService(platform, post) {
  const storage = new Map();
  return loader({
    'react-native': {Platform:{OS:platform}},
    'expo-document-picker': {},
    'expo-file-system': {},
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
  const draft={
    outcome:'DM_UNAVAILABLE',contact_name:'Principal',notes:'Next week',next_action:'Call again',
    follow_at:'2026-12-08T10:00:00+05:30',qualification:{},location_note:'No fix',gps:null,
    client_key:'retry-visit',event_time:'2026-12-06T18:55:00+05:30',
  };
  assert.equal(await submitVisit('arun','office-a',draft),'queued');
  assert.equal(await restoreVisit('naveen','office-a'),null);
  const queued=await restoreVisit('arun','office-a');
  connected=true;
  assert.equal(await submitVisit('arun','office-a',queued.payload),'saved');
  assert.equal(sent[0][1].client_key,draft.client_key);
  assert.equal(sent[0][1].expected_actor_id,'arun');
  assert.equal(await restoreVisit('arun','office-a'),null);
});
