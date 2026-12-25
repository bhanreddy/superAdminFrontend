const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const path = require('node:path');
const { act, create } = require('react-test-renderer');
const { uiLoader, frontend, pressable, textOf } = require('./helpers.cjs');
const p = (rel) => path.join(frontend, rel);
const payload = 'SIMS1P-' + 'F'.repeat(32);
async function setup(t, { empty = false, publish = true, allowed = true } = {}) {
  const calls = [];
  let appState;
  const pool = { id: 'pool', revision: 3, capacity: 100, grade: '2', subject: 'math', edition: '2027-28' };
  const chapter = { book_id: 'math-grade-2', chapter_id: 'adding' };
  const page = {
    ...chapter,
    id: 'id',
    slot: 17,
    revision: 6,
    destination: 'LEARNING_ACTIVITY',
    label: '2/math/2027-28/017',
    page: 15,
    placement_id: 'page17',
    title: 'Addition',
    media_state: empty ? 'pending' : 'published',
    version: empty ? null : 5,
    lesson: empty
      ? undefined
      : {
          kind: 'LEARNING_ACTIVITY',
          schema: 1,
          title: 'Sums',
          instruction: 'Try this.',
          layout: 'cards',
          accent: 'ink',
          background: 'sky',
          typography: 'rounded',
          print: { style: 'compact', caption: 'Add', cue: 'Scan' },
          first: null,
          elements: [
            {
              type: 'text',
              title: 'Try this',
              id: 'one',
              hidden: false,
              icon: 'book',
              text: 'Count to three.',
            },
          ],
        },
  };
  let stale = false;
  const api = {
    async post(url, body, opt) {
      assert.ok(opt.headers['Idempotency-Key']);
      calls.push({ url, body });
      const ok = (data) => ({ data: { data } });
      if (url === '/qr/lookup') {
        if (body.payload !== payload) throw { response: { data: { code: 'QR_NOT_FOUND' } } };
        assert.equal(body.editor, true);
        return ok({
          slot: 17,
          pool_id: 'pool',
          placement: empty ? null : 'id',
          editor: {
            ready: true,
            issuanceEnabled: true,
            canPublish: publish,
            environment: 'production',
            detail: {
              pool,
              assignments: empty ? [] : [{ ...page }],
              history: [],
              books: [chapter],
              assets: [],
            },
          },
        });
      }
      if (url === '/qr/pool/lessonBind') {
        assert.equal(body.first, 17);
        assert.equal(body.last, 17);
        assert.equal(body.book_id, chapter.book_id);
        empty = false;
        return ok({ count: 1 });
      }
      assert.equal(body.id, page.id);
      assert.equal(body.revision, page.revision);
      if (stale) throw { response: { data: { code: 'STALE_REVISION' } } };
      if (url === '/qr/pool/lessonSavePublish') {
        assert.equal(body.previewed, true);
        assert.equal(publish, true);
        page.lesson = body.lesson;
        page.draft = null;
        page.version = page.revision + 1;
        page.media_state = 'published';
        page.revision += 2;
        return ok({ version: page.version });
      }
      if (url === '/qr/pool/lessonDraft') {
        page.draft = { ...body.lesson, version: ++page.revision, kind: 'LEARNING_ACTIVITY' };
        return ok({ version: page.revision });
      }
      assert.fail(url);
    },
  };
  const nav = { addListener: () => () => {} };
  const load = uiLoader({
    'expo-crypto': { randomUUID: require('node:crypto').randomUUID },
    'react-native': {
      Platform: { OS: 'android' },
      KeyboardAvoidingView: 'KeyboardAvoidingView',
      ActivityIndicator: 'ActivityIndicator',
      AppState: {
        currentState: 'active',
        addEventListener: (key, fn) => {
          appState = fn;
          return { remove() {} };
        },
      },
      useWindowDimensions: () => ({ width: 390, height: 800 }),
      TextInput: 'TextInput',
    },
    'expo-camera': {
      CameraView: 'Camera',
      Camera: { getCameraPermissionsAsync: async () => ({ granted: allowed, canAskAgain: false }) },
    },
    'expo-router': {
      useLocalSearchParams: () => ({ scan: '1' }),
      useRouter: () => ({}),
      useNavigation: () => nav,
      useFocusEffect: (fn) => React.useEffect(fn, [fn]),
    },
    [p('src/components/ui/Button.tsx')]: { Button: 'Button' },
    [p('src/components/media/SmartPreview.tsx')]: { SmartPreview: 'Preview' },
    [p('src/components/media/smartFiles.ts')]: { root: '/qr' },
    [p('src/api/superAdminClient.ts')]: { superAdminClient: api },
  });
  const Screen = load(p('app/(app)/smartqr.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(React.createElement(Screen));
  });
  t.after(async () => act(async () => tree.unmount()));
  const find = (title) =>
    tree.root.findAllByType('Button').find((b) => b.props.title === title) || pressable(tree.root, title);
  const click = async (title) => {
    const b = find(title);
    assert.ok(b && !b.props.disabled, title + ' should be enabled');
    await act(async () => {
      await b.props.onPress();
    });
  };
  const edit = async (label, text) =>
    act(async () =>
      tree.root
        .findAllByType('TextInput')
        .find((x) => x.props.accessibilityLabel === label)
        .props.onChangeText(text),
    );
  const camera = () => tree.root.findAllByType('Camera')[0];
  const scan = async (data = payload) => {
    const handle = camera().props.onBarcodeScanned;
    await act(async () => {
      handle({ data });
      handle({ data });
    });
  };
  return {
    scan,
    camera,
    click,
    edit,
    find,
    calls,
    page,
    screen: () => textOf(tree.toJSON()),
    setStale: () => {
      stale = true;
    },
    state: (v) => act(() => appState(v)),
  };
}
test('physical book scan opens only the matching edit sheet, confirms a live save then reloads its version', async (t) => {
  const f = await setup(t);
  assert.equal(f.calls.length, 0);
  f.state('background');
  assert.equal(f.camera(), undefined);
  await act(async () => f.state('active'));
  await f.scan();
  assert.equal(f.calls.length, 1);
  assert.equal(f.camera(), undefined);
  assert.match(f.screen(), /2027-28 · 2 · math · 017/);
  assert.match(f.screen(), /math-grade-2 \/ adding/);
  await f.edit('Activity text', 'Count to five.');
  await f.click('Scan another');
  assert.match(f.screen(), /Discard unsaved/);
  await f.click('Keep editing');
  await f.click('Preview & publish');
  assert.match(f.screen(), /Count to five/);
  assert.equal(f.calls.length, 1);
  await f.edit('Activity text', 'Count to six.');
  assert.equal(f.find('Save & publish'), undefined);
  await f.click('Preview & publish');
  await f.click('Save & publish');
  assert.equal(f.calls.length, 3);
  assert.equal(f.calls[1].body.lesson.elements[0].text, 'Count to six.');
  assert.equal(f.calls[2].url, '/qr/lookup');
  assert.match(f.screen(), /Version 7 is live/);
  await f.click('Scan another');
  assert.ok(f.camera());
  await f.scan();
  assert.match(f.screen(), /Published v7/);
});
test('an unused book QR requires chapter selection and explicit confirmation for just one slot', async (t) => {
  const f = await setup(t, { empty: true });
  await f.scan();
  await f.click('math-grade-2 / adding');
  await f.click('Assign this QR');
  assert.equal(f.calls.length, 1);
  await f.click('Confirm assignment');
  assert.equal(f.calls[1].url, '/qr/pool/lessonBind');
  await f.click('+ Text');
  await f.edit('Activity text', 'Find two triangles.');
  await f.click('Preview & publish');
  await f.click('Save & publish');
  assert.match(f.screen(), /is live/);
});
test('reject arbitrary links and review tokens locally, then handle a wrong registry and a stale update', async (t) => {
  const f = await setup(t);
  for (const data of ['https://example.org', 'SIMS1R-' + '1'.repeat(32), payload + ' ']) {
    await f.scan(data);
    assert.equal(f.calls.length, 0);
    await f.click('Scan again');
  }
  await f.scan(payload.replace('1P-', '1T-'));
  assert.match(f.screen(), /No match/);
  await f.click('Scan again');
  await f.scan();
  await f.edit('Activity text', 'Count to 100.');
  await f.click('Preview & publish');
  f.setStale();
  await f.click('Save & publish');
  assert.match(f.screen(), /Someone changed/);
  assert.equal(f.page.version, 5);
  await f.click('Scan another');
  await f.click('Discard changes');
  assert.ok(f.camera());
});
test('denied camera access leaves manual input usable and an author without publish permission saves only a draft', async (t) => {
  const f = await setup(t, { allowed: false, publish: false });
  assert.match(f.screen(), /Allow camera access/);
  await f.click('Enter QR value instead');
  await f.edit('Book QR value', payload);
  await f.click('Open edit sheet');
  await f.edit('Activity text', 'Count to ten.');
  assert.equal(f.find('Preview & publish'), undefined);
  await f.click('Save lesson draft');
  assert.equal(f.page.version, 5);
  assert.equal(f.page.draft.elements[0].text, 'Count to ten.');
  assert.match(f.screen(), /Draft saved/);
});
