const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const React = require('react');
const { act, create } = require('react-test-renderer');
const { loader, frontend, textOf } = require('./helpers.cjs');
const p = (rel) => path.join(frontend, rel);

test('SmartQR reserves and extends pools, reviews CSV and refuses web previews', async () => {
  const catalog = {
    grades: [
      { code: 'NURSERY', label: 'Nursery' },
      { code: '5', label: 'Class 5' },
    ],
    subjects: [
      { code: 'math', label: 'Maths' },
      { code: 'sci', label: 'Science' },
      { code: 'gk', label: 'General Knowledge' },
    ],
    target: 100,
  };
  let complete = false;
  let pool = {
    id: 'pool',
    grade: '5',
    subject: 'sci',
    edition: 'v1',
    capacity: 50,
    used: 1,
    revision: 7,
    excel_through: 0,
  };
  const page = {
    id: 'p',
    slot: 1,
    title: 'Plants',
    label: '5/sci/v1/001',
    book_id: 'book',
    chapter_id: 'chapter',
    contributor: 'editor',
    placement_id: 'demo',
    media_state: 'pending',
    revision: 1,
  };
  const writes = [],
    downloads = [];
  const api = {
    async get(path) {
      return {
        data: {
          data: path.endsWith('/' + pool.id)
            ? {
                pool,
                assignments: pool.used ? [page] : [],
                books: [{ book_id: 'science-book', chapter_id: 'plants' }],
                assets: [],
                history: [],
                releases: [],
              }
            : {
                catalog,
                pools: [
                  { ...pool, gradeLabel: 'Class 5', subjectLabel: 'Science' },
                  {
                    id: 'nursery',
                    grade: 'NURSERY',
                    gradeLabel: 'Nursery',
                    subject: 'gk',
                    subjectLabel: 'General Knowledge',
                    capacity: 100,
                    used: 1,
                    edition: 'v1',
                  },
                ],
                ready: true,
                issuanceEnabled: true,
                linksConfigured: true,
                linksReady: true,
                drmReady: false,
                legacy: [],
                environment: 'proof',
              },
        },
      };
    },
    async post(url, body, options) {
      writes.push({ url, body, key: options.headers['Idempotency-Key'] });
      if (url === '/smartqr/lookup')
        return {
          data: {
            data: {
              pool_id: pool.id,
              grade: pool.grade,
              subject: pool.subject,
              edition: pool.edition,
              environment: 'proof',
              slot: pool.used ? 1 : 7,
              placement: pool.used ? page.id : null,
            },
          },
        };
      if (url === '/smartqr/provision') {
        const result = {
          edition: body.edition,
          environment: 'proof',
          catalog,
          pools: 6,
          added: complete ? 0 : 440,
          created: complete ? 0 : 4,
          total: 600,
          unchanged: complete ? 6 : 1,
          frozen: [],
          extensions: complete ? [] : [{ label: 'Class 5 / Science', previous: 60, added: 40 }],
          newExcelHolds: 540,
          snapshot: complete ? 'ready' : 'initial',
        };
        if (body.snapshot) complete = true;
        return { data: { data: result } };
      }
      if (url === '/smartqr/workbooks') return { data: { data: { files: 6, archive: 'ZIP' } } };
      if (url === '/smartqr') pool = { ...body, id: 'new-pool', used: 0, revision: 1, excel_through: 0 };
      if (url.endsWith('/workbook')) {
        pool = { ...pool, excel_through: pool.capacity, revision: 2 };
        return {
          data: { data: { filename: 'SmartQR-PROOF-Class5-sci.xlsx', workbook: 'UEs=', revision: 2 } },
        };
      }
      if (url.endsWith('/assignExcel')) return { data: { data: { assignments: body.rows } } };
      if (url.endsWith('/importExcel')) {
        const rows = Array.from({ length: 60 }, (_, i) => ({
          row: i + 2,
          slot: i + 1,
          title: 'Topic ' + (i + 1),
          book_id: 'science-book',
          chapter_id: i < 30 ? 'plants' : 'water',
          provider: i % 2 ? 'youtube' : 'direct_url',
          format: i % 2 ? 'youtube' : 'hls',
          action: i === 0 ? 'replace_draft' : 'create',
        }));
        return {
          data: {
            data: body.snapshot
              ? { drafts: 60, unchanged: 0, skipped: 0 }
              : { snapshot: 'reviewed', rows, created: 59, drafts: 60, skipped: 0 },
          },
        };
      }
      return {
        data: { data: url.endsWith('/csv') ? { snapshot: 'hash', requested: 1, available: 49 } : pool },
      };
    },
  };
  const Screen = loader({
    'expo-router': { useLocalSearchParams: () => ({}), useRouter: () => ({}) },
    [p('src/components/media/BookScanSheet.tsx')]: { BookScanSheet: 'BookScanSheet' },
    [p('src/components/media/ScanBookAction.tsx')]: { scanBookRoute: {} },
    'expo-crypto': { randomUUID: () => require('node:crypto').randomUUID() },
    'react-native': {
      Platform: { OS: 'web' },
      Image: 'Image',
      ScrollView: 'ScrollView',
      View: 'View',
      Text: 'Text',
      TextInput: 'TextInput',
      Pressable: 'Pressable',
      useWindowDimensions: () => ({ width: 390, height: 800 }),
    },
    'react-native-svg': { SvgXml: 'SvgXml' },
    [p('src/contexts/ThemeContext.tsx')]: { useTheme: () => ({ colors: {} }) },
    [p('src/components/ui/Button.tsx')]: { Button: 'Button' },
    [p('src/api/superAdminClient.ts')]: { superAdminClient: api },
    [p('src/components/media/SmartPreview.tsx')]: { SmartPreview: 'Preview' },
    [p('src/components/media/smartFiles.ts')]: {
      root: '/smartqr',
      template: 'header',
      saveWorkbook: async (...args) => downloads.push(args),
      saveBundle: async (...args) => downloads.push(args),
      pickWorkbook: async () => ({ name: 'Science.xlsx', workbook: 'UEs=' }),
    },
  })(p('app/(app)/smartqr.tsx')).default;
  let tree;
  await act(async () => {
    tree = create(React.createElement(Screen));
  });
  const button = (title) => tree.root.findAllByType('Button').find((b) => b.props.title === title).props;
  const click = async (title) => {
    assert.equal(button(title).disabled, false);
    await act(async () => {
      await button(title).onPress();
    });
  };
  const edit = (name, v) =>
    act(async () => {
      tree.root
        .findAllByType('TextInput')
        .find((f) => f.props.accessibilityLabel === name)
        .props.onChangeText(v);
    });
  try {
    assert.match(textOf(tree.toJSON()), /Scan Book and E-Content/);
    await click('Access');
    await edit('New capacity', '70');
    await click('Raise capacity');
    assert.equal(writes[0].url, '/smartqr/pool/capacity');
    assert.equal(writes[0].body.capacity, 70);
    assert.equal(writes[0].body.revision, 7);
    await click('Import');
    assert.equal(button('Apply reviewed batch').disabled, true);
    await click('Dry run');
    assert.equal(button('Apply reviewed batch').disabled, false);
    await edit('Placement CSV', 'changed');
    assert.equal(button('Apply reviewed batch').disabled, true);
    await click('Placements');
    pool.subject = 'eng';
    page.readingSources = [
      {
        anchor: 'test',
        chapter: 'Plants',
        locator: 'test page',
        revision: 1,
        mode: 'sentence',
        goal: 'Read the line.',
        sourceHash: 'proof',
        units: [{ turn: 'child', text: 'Plants grow.' }],
      },
    ];
    await click('Edit placement');
    await click('Fluency Improver');
    assert.match(textOf(tree.toJSON()), /Plants grow\./);
    const draft = 'Confirm text and turns · save draft';
    assert.equal(button(draft).disabled, false);
    await edit('Exact app text', 'Plants grow');
    assert.equal(button(draft).disabled, true);
    await edit('Exact app text', 'Plants grow.');
    await edit('Last phrase', '2');
    assert.equal(button(draft).disabled, true);
    await edit('Last phrase', '1');
    assert.equal(button(draft).disabled, false);
    await click('Video lesson');
    pool.subject = 'sci';
    await edit('YouTube or CDN video URL', 'javascript:alert(1)');
    assert.equal(button('Save video draft').disabled, true);
    await edit('YouTube or CDN video URL', 'https://youtu.be/M7lc1UVf-VE?si=sample');
    assert.match(textOf(tree.toJSON()), /Detected · YouTube/);
    await click('Save video draft');
    assert.equal(writes[2].url, '/smartqr/pool/propose');
    assert.deepEqual(writes[2].body, {
      id: 'p',
      revision: 1,
      language: 'en',
      start: 0,
      url: 'https://youtu.be/M7lc1UVf-VE?si=sample',
      format: 'auto',
    });
    await edit('YouTube or CDN video URL', 'https://media.example.org/series.m3u8?sig=abc');
    assert.match(textOf(tree.toJSON()), /HLS playlist/);
    await click('Save video draft');
    await edit('YouTube or CDN video URL', 'https://media.example.net/play?episode=1');
    await click('HLS');
    await click('Save video draft');
    assert.equal(writes[4].body.format, 'hls');
    await click('Private DRM');
    await edit('Private source UUID', 'https://youtu.be/M7lc1UVf-VE');
    assert.equal(button('Propose replacement').disabled, true);
    assert.equal(button('Publish reviewed draft').disabled, true);
    assert.equal(tree.root.findAllByType('Preview').length, 0);
    assert.match(textOf(tree.toJSON()), /incompatible/);
    assert.equal(writes.length, 5);
    assert.notEqual(writes[0].key, writes[1].key);
    await click('Reserve QR codes');
    await click('Class 5');
    await click('Science');
    assert.equal(
      tree.root.findAllByType('TextInput').find((f) => f.props.accessibilityLabel === 'Number of QR codes')
        .props.value,
      '100',
    );
    await edit('Number of QR codes', '60');
    await click('Reserve');
    assert.deepEqual(writes[5].body, { grade: '5', subject: 'sci', edition: 'v1', capacity: 60 });
    await click('Download Excel');
    assert.equal(writes[6].url, '/smartqr/new-pool/workbook');
    assert.deepEqual(writes[6].body, { first: 1, revision: 1 });
    assert.deepEqual(downloads, [['SmartQR-PROOF-Class5-sci.xlsx', 'UEs=']]);
    assert.match(textOf(tree.toJSON()), /column B/);
    await click('Map Excel rows');
    const field = 'Paste Excel rows (slot, QR value, topic, page)';
    const payload = 'SIMS1T-' + 'A'.repeat(32);
    const line = `007\t${payload}\tLeaves\t12`;
    await edit(field, line);
    assert.equal(button('Save Excel placements').disabled, true);
    await click('science-book · plants');
    await edit(field, line + '\r\n' + line);
    assert.match(textOf(tree.toJSON()), /appears twice/);
    assert.equal(button('Save Excel placements').disabled, true);
    await edit(field, line);
    await click('Save Excel placements');
    assert.equal(writes[7].url, '/smartqr/new-pool/assignExcel');
    assert.deepEqual(writes[7].body, {
      revision: 2,
      book_id: 'science-book',
      chapter_id: 'plants',
      rows: [{ slot: 7, payload, title: 'Leaves', page: 12 }],
    });
    await click('Upload Excel');
    assert.equal(writes[8].url, '/smartqr/new-pool/importExcel');
    assert.deepEqual(writes[8].body, { workbook: 'UEs=', revision: 2 });
    assert.match(textOf(tree.toJSON()), /60 video drafts/);
    assert.match(textOf(tree.toJSON()), /Replace draft/);
    assert.match(textOf(tree.toJSON()), /Topic 60/);
    await click('Cancel import');
    assert.equal(writes.length, 9);
    await click('science-book · plants');
    await click('Upload Excel');
    await click('Save video drafts');
    assert.equal(writes.length, 11);
    assert.deepEqual(writes[10].body, {
      workbook: 'UEs=',
      revision: 2,
      snapshot: 'reviewed',
      book_id: 'science-book',
      chapter_id: 'plants',
    });
    assert.notEqual(writes[9].key, writes[10].key);
    assert.match(textOf(tree.toJSON()), /Review each draft/);
    await edit('Search all classes, subjects and editions', 'General Knowledge');
    assert.equal(button('Nursery / General Knowledge / v1 · 1/100').disabled, false);
    assert.ok(!tree.root.findAllByType('Button').some((b) => b.props.title.startsWith('Class 5 / Science')));
    await click('All classes & subjects');
    assert.match(textOf(tree.toJSON()), /2 classes × 3 subjects × 100/);
    await click('Preview edition');
    assert.match(textOf(tree.toJSON()), /60 → 100/);
    await edit('Print edition', 'v2');
    assert.ok(!tree.root.findAllByType('Button').some((b) => b.props.title === 'Reserve 440 new codes'));
    await edit('Print edition', 'v1');
    await click('Preview edition');
    await click('Reserve 440 new codes');
    assert.deepEqual(writes[13].body, { edition: 'v1', snapshot: 'initial' });
    assert.deepEqual(writes[14].body, { edition: 'v1' });
    assert.match(textOf(tree.toJSON()), /540 more rows/);
    await click('Download Excel ZIP');
    assert.deepEqual(writes[15].body, { edition: 'v1', snapshot: 'ready' });
    assert.deepEqual(downloads[1], ['PROOF-v1-workbooks', 'ZIP']);
    assert.match(textOf(tree.toJSON()), /Downloaded 6 Excel files/);
    await click('Placements');
    await click('science-book / plants');
    await edit('First slot', '1e1');
    assert.equal(button('Assign learning activities').disabled, true);
    await edit('First slot', '008');
    await edit('Last slot (optional)', '061');
    assert.equal(button('Assign learning activities').disabled, true);
    await edit('Last slot (optional)', '020');
    await click('Assign learning activities');
    assert.equal(writes.at(-1).url, '/smartqr/new-pool/lessonBind');
    assert.deepEqual(writes.at(-1).body, {
      revision: 2,
      book_id: 'science-book',
      chapter_id: 'plants',
      first: 8,
      last: 20,
    });
    await click('Map Excel rows');
    // The selected chapter is retained after the range was assigned.
    await edit(field, line);
    await click('Map as multi-activity lessons');
    assert.equal(writes.at(-1).url, '/smartqr/new-pool/assignExcel');
    assert.deepEqual(writes.at(-1).body, { ...writes[7].body, learning: true });
    await click('Placements');
    const printed = 'Printed QR value (39 characters)';
    await edit(printed, payload.replace('SIMS1T-', 'SIMS1P-'));
    assert.equal(button('Find printed QR').disabled, true);
    assert.match(textOf(tree.toJSON()), /Open the production registry/);
    await edit(printed, payload.replace('SIMS1T-', 'SIMS1S-'));
    assert.equal(button('Find printed QR').disabled, true);
    assert.match(textOf(tree.toJSON()), /staging code/);
    await edit(printed, payload + ' ');
    assert.equal(button('Find printed QR').disabled, true);
    await edit(printed, payload);
    await click('Find printed QR');
    assert.equal(writes.at(-1).url, '/smartqr/lookup');
    assert.deepEqual(writes.at(-1).body, { payload });
    assert.match(textOf(tree.toJSON()), /Reserved only/);
    assert.equal(button('Assign learning activities').disabled, true);
    await click('science-book / plants');
    await click('Assign learning activities');
    assert.equal(writes.at(-1).body.first, 7);
    assert.equal(writes.at(-1).body.last, 7);
    const source_id = '3b0d3321-bf6a-41a7-bc4d-c1e8684f08ed';
    pool.used = 1;
    page.destination = 'VIDEO_LESSON';
    page.expansion = {
      schema: 1,
      title: 'Plants',
      instruction: 'Choose an activity.',
      first: null,
      layout: 'cards',
      accent: 'ink',
      background: 'sky',
      typography: 'rounded',
      print: { style: 'compact', caption: 'Plants', cue: 'Scan in SchoolIMS' },
      elements: [
        {
          id: 'original',
          title: 'Plants',
          hidden: false,
          type: 'video',
          icon: 'play',
          start: 12,
          media: { source_id },
        },
      ],
    };
    await edit(printed, payload);
    await click('Find printed QR');
    assert.match(textOf(tree.toJSON()), /Already assigned/);
    await click('Edit placement');
    await click('Add activities to this QR');
    await click('+ Text');
    await edit('Activity text', 'Count the leaves.');
    await edit('Change ticket', 'SCI-2');
    await click('Save lesson draft');
    assert.equal(writes.at(-1).url, '/smartqr/new-pool/lessonDraft');
    const expansion = writes.at(-1).body;
    assert.equal(expansion.id, page.id);
    assert.equal(expansion.expand, true);
    assert.equal(expansion.lesson.elements[0].media.source_id, source_id);
    assert.equal(expansion.lesson.elements[0].start, 12);
    assert.equal(expansion.lesson.elements[1].text, 'Count the leaves.');
    page.draft = { ...expansion.lesson, kind: 'LEARNING_ACTIVITY', version: 2 };
    page.revision++;
    delete page.expansion;
    await click('Refresh');
    await click('Edit placement');
    await edit('Change ticket', 'SCI-3');
    await click('Cancel expansion');
    assert.equal(writes.at(-1).url, '/smartqr/new-pool/lessonCancelExpansion');
  } finally {
    await act(async () => tree.unmount());
  }
});

test('Excel paste keeps explicit slot numbers, rejects edits to the QR text and allows unknown page numbers', () => {
  const { parseExcelRows } = loader()(p('src/utils/smartQrExcel.ts'));
  const payload = 'SIMS1T-' + 'F'.repeat(32);
  const line = `060\t${payload}\tRoots\t`;
  assert.match(parseExcelRows(line + '12\tEditor\thttps://example.org/video.mp4').error, /Upload Excel/);
  assert.deepEqual(parseExcelRows('Slot\tQR value\tTopic\tPage\r\n' + line + '\r\n').rows, [
    { slot: 60, payload, title: 'Roots', page: null },
  ]);
  for (const bad of [
    line.replace(payload, payload + ' '),
    line.replace(payload, 'https://example.org/'),
    line + '-3',
    line.replace('Roots', ''),
  ])
    assert.ok(parseExcelRows(bad).error);
});

test('Excel downloads preserve bytes, name and MIME type on web and mobile', async (t) => {
  const native = { Platform: { OS: 'web' } };
  let blob, clicked, written, shared;
  const link = {
    click() {
      clicked = this.download;
    },
    remove() {},
  };
  t.mock.method(URL, 'createObjectURL', (b) => {
    blob = b;
    return 'blob:test';
  });
  const original = global.document;
  global.document = { createElement: () => link, body: { appendChild() {} } };
  t.after(() => {
    if (original) global.document = original;
    else delete global.document;
  });
  const { saveWorkbook } = loader({
    'react-native': native,
    'expo-document-picker': {},
    'expo-file-system/legacy': {
      cacheDirectory: 'file:///',
      EncodingType: { Base64: 'base64' },
      writeAsStringAsync: async (...args) => {
        written = args;
      },
    },
    'expo-sharing': {
      isAvailableAsync: async () => true,
      shareAsync: async (...args) => {
        shared = args;
      },
    },
  })(p('src/components/media/smartFiles.ts'));
  const name = 'SmartQR-PROOF-Class5-sci-v1-001-060-r1.xlsx';
  const mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  await saveWorkbook(name, 'UEs=');
  assert.equal(clicked, name);
  assert.equal(blob.type, mimeType);
  assert.equal(await blob.text(), 'PK');
  native.Platform.OS = 'ios';
  await saveWorkbook(name, 'UEs=');
  assert.deepEqual(written, ['file:///' + name, 'UEs=', { encoding: 'base64' }]);
  assert.deepEqual(shared, ['file:///' + name, { mimeType }]);
  await assert.rejects(saveWorkbook('../other.xlsx', 'UEs='));
});

test('Excel upload uses the picked file on web and native, handles cancel and enforces size and type', async () => {
  const native = { Platform: { OS: 'web' } };
  const asset = { name: 'Class5.xlsx', uri: 'data:application/octet-stream;base64,UEs=', size: 2 };
  let canceled = true;
  const { pickWorkbook } = loader({
    'react-native': native,
    'expo-document-picker': { getDocumentAsync: async () => ({ canceled, assets: [asset] }) },
    'expo-file-system/legacy': {
      EncodingType: { Base64: 'base64' },
      readAsStringAsync: async (uri, options) => {
        assert.equal(uri, 'file:///local');
        assert.equal(options.encoding, 'base64');
        return 'UEs=';
      },
    },
    'expo-sharing': {},
  })(p('src/components/media/smartFiles.ts'));
  assert.equal(await pickWorkbook(), undefined);
  canceled = false;
  assert.deepEqual(await pickWorkbook(), { name: 'Class5.xlsx', workbook: 'UEs=' });
  native.Platform.OS = 'android';
  asset.uri = 'file:///local';
  assert.deepEqual(await pickWorkbook(), { name: 'Class5.xlsx', workbook: 'UEs=' });
  asset.name = 'wrong.xlsm';
  await assert.rejects(pickWorkbook(), /xlsx/);
  asset.name = 'right.xlsx';
  asset.size = 1048577;
  await assert.rejects(pickWorkbook(), /1 MB/);
});

test('English builder edits, drags, duplicates and hides elements and creates scoped template drafts', async () => {
  const id = () => require('node:crypto').randomUUID();
  const { LessonBuilder } = loader({
    'expo-crypto': { randomUUID: id },
    'react-native': { View: 'View', Text: 'Text', Platform: { OS: 'web' } },
    'react-native-svg': { SvgXml: 'SvgXml' },
  })(p('src/components/media/LessonBuilder.tsx'));
  const page = {
    id: id(),
    title: 'Read a line',
    book_id: 'sample',
    slot: 1,
    label: '001',
    revision: 2,
    destination: 'LEARNING_ACTIVITY',
    media_state: 'pending',
  };
  const other = { ...page, id: id(), slot: 2, label: '002' };
  const writes = [];
  const props = {
    page,
    poolRevision: 8,
    pages: [
      page,
      other,
      { ...page, id: id(), book_id: 'unrelated' },
      { ...page, id: id(), draft: { version: 1 } },
      { ...page, id: id(), destination: 'VIDEO_LESSON' },
    ],
    templates: [{ id: 't', name: 'Class words', book_id: 'sample' }],
    history: [],
    text: (s) => s,
    title: (s) => s,
    field: (label, value, change) => React.createElement('input', { label, value, change, key: label }),
    btn: (label, press, primary, disabled) =>
      React.createElement('button', { label, press, primary, disabled }),
    save: async (op, b) => {
      writes.push({ op, b });
    },
  };
  let view;
  const render = async (key) =>
    act(async () => {
      const ui = React.createElement(LessonBuilder, { ...props, key });
      if (view) view.update(ui);
      else view = create(ui);
    });
  const input = (label, value) => act(() => view.root.findByProps({ label }).props.change(value));
  const click = async (label, i = 0) => {
    const b = view.root.findAllByProps({ label })[i];
    assert.ok(b && !b.props.disabled, label + ' must be available');
    await act(async () => {
      await b.props.press();
    });
  };
  await render('builder');
  input('Change ticket', 'ENG-1');
  await click('+ Read with Nexy');
  input('Phrase 1', 'I can run.');
  await click('+ Story');
  input('Activity text', 'I can run fast.');
  await click('Duplicate', 1);
  await click('Hide', 2);
  await click('Open first', 1);
  const rows = view.root.findAllByType('div');
  act(() => {
    rows[1].props.onDragStart({ dataTransfer: { setData() {} } });
    rows[0].props.onDrop({ preventDefault() {} });
  });
  await click('steps');
  await click('wine');
  await click('workbook');
  await click('Save lesson draft');
  const { lesson } = writes[0].b;
  assert.equal(writes[0].op, 'lessonDraft');
  assert.equal(lesson.elements[0].type, 'story');
  assert.equal(lesson.first, lesson.elements[0].id);
  assert.equal(lesson.elements[1].printed, 'I can run.');
  assert.equal(lesson.elements[2].hidden, true);
  assert.notEqual(lesson.elements[0].id, lesson.elements[2].id);
  assert.equal(lesson.print.style, 'workbook');
  assert.equal(lesson.layout, 'steps');
  assert.equal(lesson.accent, 'wine');
  await click('Delete', 2);
  await click('Save lesson draft');
  assert.equal(writes[1].b.lesson.elements.length, 2);
  await render('batch');
  input('Change ticket', 'ENG-2');
  await click('Class words');
  await click('Select first 100');
  await click('Create 2 drafts');
  assert.equal(writes[2].op, 'lessonApply');
  assert.deepEqual(Array.from(writes[2].b.ids), [page.id, other.id]);
  props.subject = 'Maths';
  props.starters = [
    {
      id: 'example',
      type: 'model3d',
      icon: 'star',
      mode: 'addition',
      shape: 'cube',
      a: 3,
      b: 2,
      c: 1,
      title: 'Add blocks',
      text: 'Count both groups.',
      color: 'blue',
      hidden: false,
    },
  ];
  await render('maths');
  input('Change ticket', 'MATH-1');
  await click('Add blocks');
  await click('fraction');
  await click('4', 1);
  await click('jade');
  await click('Save lesson draft');
  const model = writes[3].b.lesson.elements[0];
  assert.equal(model.mode, 'fraction');
  assert.equal(model.a, 3);
  assert.equal(model.b, 4);
  assert.equal(model.color, 'jade');
  await click('+ Match pairs');
  input('Prompts · one per line', 'One\nTwo');
  input('Matching answers · one per line', '1\n2');
  input('Answer explanation', 'Read each pair.');
  await click('Save lesson draft');
  assert.deepEqual(Array.from(writes[4].b.lesson.elements[1].answers), ['1', '2']);
  await click('+ Quiz');
  input('Question', 'What is 4 + 3?');
  input('Choice 1', '7');
  input('Choice 2', '1');
  input('Hint for choice 2 (optional)', 'You subtracted. Try adding.');
  input('Answer explanation', 'Count three more from four.');
  await click('Add choice');
  input('Choice 3', '12');
  input('Hint for choice 3 (optional)', 'Look at the plus sign.');
  await click('Save lesson draft');
  assert.deepEqual(Array.from(writes[5].b.lesson.elements[2].hints), [
    '',
    'You subtracted. Try adding.',
    'Look at the plus sign.',
  ]);
  await click('Remove choice', 1);
  await click('Save lesson draft');
  assert.deepEqual(Array.from(writes[6].b.lesson.elements[2].hints), ['', 'Look at the plus sign.']);
  await click('Mark correct');
  await click('Save lesson draft');
  assert.equal(writes[7].b.lesson.elements[2].hints, undefined);
  await act(async () => view.unmount());
});
