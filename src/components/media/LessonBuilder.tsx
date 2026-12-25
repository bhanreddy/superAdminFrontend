import React, { useRef, useState } from 'react';
import { View, Text, Platform } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { SmartPreview } from './SmartPreview';
import { smartVideoFormat } from '../../utils/mediaLinks';

const labels = {
  model3d: '3D explanation',
  match: 'Match pairs',
  sequence: 'Put in order',
  reading: 'Read with Nexy',
  video: 'Video',
  audio: 'Audio',
  image: 'Picture',
  text: 'Text',
  story: 'Story',
  vocabulary: 'Vocabulary',
  quiz: 'Quiz',
  practice: 'Practice',
};
type Kind = keyof typeof labels;
const icons: Record<Kind, string> = {
  model3d: 'star',
  match: 'quiz',
  sequence: 'pencil',
  reading: 'mic',
  video: 'play',
  image: 'image',
  audio: 'music',
  story: 'book',
  text: 'book',
  practice: 'pencil',
  vocabulary: 'star',
  quiz: 'quiz',
};
const symbols: Record<string, string> = {
  mic: '🎙',
  play: '▶',
  image: '▧',
  music: '♫',
  book: '📖',
  pencil: '✎',
  star: '★',
  quiz: '?',
};
const palette: Record<string, string> = {
  ink: '#14335B',
  pine: '#006556',
  wine: '#902649',
  violet: '#5A3DA2',
};
const papers: Record<string, string> = {
  paper: '#FFF5E4',
  sky: '#E8F4FF',
  mint: '#E3F7ED',
  white: '#FFFFFF',
};
type Unit = { turn: string; text: string };
type Element = {
  id: string;
  type: Kind;
  mode?: string;
  shape?: string;
  color?: string;
  a?: number;
  b?: number;
  c?: number;
  steps?: string[];
  prompts?: string[];
  answers?: string[];
  title: string;
  hidden: boolean;
  icon: string;
  url?: string;
  alt?: string;
  text?: string;
  example?: string;
  explanation?: string;
  options?: string[];
  hints?: string[];
  answer?: number;
  anchor?: string;
  goal?: string;
  printed?: string;
  selection?: {
    anchor: string;
    sourceHash: string;
    from: number;
    to: number;
    reviewed: true;
    excerpt: string;
  };
  units?: Unit[];
  media?: { source_id?: string; url?: string; format?: string };
  start?: number;
};
export type Lesson = {
  schema: 1;
  title: string;
  instruction: string;
  first: string | null;
  layout: string;
  accent: string;
  background: string;
  typography: string;
  print: { style: string; caption: string; cue: string };
  elements: Element[];
};
type Slot = {
  readingSources?: {
    units: Unit[];
    anchor: string;
    sourceHash: string;
    locator: string;
    revision: number;
    goal: string;
  }[];
  id: string;
  book_id: string;
  label: string;
  title: string;
  revision: number;
  destination?: string;
  scannerOrigin?: string;
  version?: number;
  lesson?: Lesson;
  media_state: string;
  draft?: { version: number };
  slot: number | null;
};
type Props = {
  scanned?: boolean;
  canPublishNow?: boolean;
  onDirty?: (value: boolean) => void;
  expanding?: boolean;
  pendingExpansion?: boolean;
  subject?: string;
  starters?: Element[];
  page: Slot;
  poolRevision: number;
  pages: Slot[];
  templates: { name: string; id: string; book_id: string }[];
  history: { action: string; change: Record<string, unknown>; created_at: string }[];
  btn: (label: string, fn: () => Promise<void>, primary?: boolean, disabled?: boolean) => React.ReactNode;
  field: (label: string, value: string, change: (s: string) => void, multi?: boolean) => React.ReactNode;
  text: (s: string) => React.ReactNode;
  title: (s: string) => React.ReactNode;
  save: (op: string, data: object) => Promise<void>;
  reload: () => Promise<void>;
  review: (data: object) => Promise<{ svg: string; expires_at: string }>;
};
function element(type: Kind): Element {
  const base = { id: randomUUID(), type, title: labels[type], hidden: false, icon: icons[type] };
  switch (type) {
    case 'model3d':
      return {
        ...base,
        mode: 'solid',
        shape: 'cube',
        color: 'blue',
        a: 2,
        b: 3,
        c: 2,
        text: 'Drag to explore. Follow each step.',
      };
    case 'sequence':
      return { ...base, text: 'Put the steps in order.', steps: ['', ''], explanation: '' };
    case 'match':
      return {
        ...base,
        text: 'Choose the matching word for each item.',
        prompts: ['', ''],
        answers: ['', ''],
        explanation: '',
      };
    case 'video':
      return { ...base, media: { url: '', format: 'auto' }, start: 0 };
    case 'reading':
      return {
        ...base,
        anchor: 'line-1',
        goal: 'Read each phrase.',
        printed: '',
        units: [{ turn: 'child', text: '' }],
      };
    case 'audio':
      return { ...base, url: 'builtin:voice', text: '' };
    case 'image':
      return { ...base, url: 'builtin:ball', alt: 'A red ball', text: '' };
    case 'quiz':
      return { ...base, text: '', options: ['', ''], answer: 0, explanation: '' };
    case 'vocabulary':
      return { ...base, text: '', example: '' };
    case 'practice':
      return { ...base, text: '', explanation: '' };
    default:
      return { ...base, text: '' };
  }
}
function initial(page: Slot): Lesson {
  const saved = (page.draft || page.lesson) as (Lesson & { version?: number; kind?: string }) | undefined;
  if (saved?.elements) {
    const { kind, version, ...doc } = saved;
    return doc;
  }
  return {
    schema: 1,
    title: page.title.slice(0, 120),
    instruction: 'Choose an activity.',
    first: null,
    layout: 'cards',
    accent: 'ink',
    background: 'sky',
    typography: 'rounded',
    print: { style: 'illustrated', caption: page.title.slice(0, 120), cue: 'Scan in SchoolIMS' },
    elements: [],
  };
}
function problem(l: Lesson) {
  const valid = (v?: string) => !!v?.trim() && v.length <= 120;
  if (!valid(l.title) || !valid(l.print.caption) || !valid(l.print.cue) || l.instruction.length > 360)
    return 'Use a title and both print labels up to 120 characters. Instructions can have 360 characters.';
  if (!l.elements.some((e) => !e.hidden)) return 'Add at least one visible activity.';
  for (const [i, e] of l.elements.entries()) {
    const name = 'Activity ' + (i + 1);
    if (e.mode === 'fraction' && (e.a! > e.b! || e.b! < 2))
      return name + ' needs at least two equal parts. Shaded parts cannot exceed the total.';
    if (e.mode === 'volume' && e.a! * e.b! * e.c! > 80) return name + ' can contain up to 80 cubes.';
    for (const words of [e.steps, e.prompts, e.answers]) {
      if (
        words &&
        (words.length < 2 ||
          words.length > 8 ||
          words.some((w) => !valid(w)) ||
          new Set(words.map((w) => w.trim().toLowerCase())).size !== words.length)
      )
        return name + ' needs 2 to 8 distinct, non-empty items per list.';
    }
    if (e.prompts && e.prompts.length !== e.answers?.length)
      return name + ' needs the same number of prompts and answers.';
    if (!valid(e.title)) return name + ' needs a short heading.';
    if (
      e.media &&
      !e.media.source_id &&
      (!smartVideoFormat(e.media.url || '', e.media.format || 'auto') ||
        !Number.isInteger(e.start) ||
        e.start! < 0 ||
        e.start! > 86399)
    )
      return name + ' needs a valid video and start time.';
    if (
      e.units &&
      (!valid(e.anchor) ||
        !valid(e.goal) ||
        !e.units.some((u) => u.turn === 'child') ||
        e.units.some((u) => !u.text.trim() || u.text.length > 300))
    )
      return name + ' needs a book reference, goal and complete reading lines, including a child turn.';
    if (
      e.type === 'image' &&
      (!valid(e.alt) || !(e.url === 'builtin:ball' || /^https:\/\/.+\.(png|jpe?g|webp)$/i.test(e.url || '')))
    )
      return name + ' needs an image and description.';
    if (
      e.type === 'audio' &&
      !(e.url === 'builtin:voice' || /^https:\/\/.+\.(mp3|wav|m4a)$/i.test(e.url || ''))
    )
      return name + ' needs an audio file or device voice.';
    if (
      (e.text !== undefined && e.type !== 'image' && !e.text.trim()) ||
      (e.example !== undefined && !e.example.trim()) ||
      (e.explanation !== undefined && !e.explanation.trim())
    )
      return name + ' has blank text.';
    if (
      e.options &&
      (e.options.some((o) => !valid(o)) ||
        new Set(e.options.map((o) => o.toLowerCase().trim())).size !== e.options.length)
    )
      return name + ' needs distinct choices.';
    if (e.hints?.some((h) => h.length > 300)) return name + ' needs hints of 300 characters or less.';
  }
  return '';
}
const row = { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' } as const;
const box = { borderWidth: 1, borderColor: '#899EA9', borderRadius: 14, padding: 14, gap: 12 } as const;
export function LessonBuilder({
  scanned = false,
  canPublishNow = false,
  onDirty,
  expanding = false,
  pendingExpansion = false,
  subject = 'English',
  starters = [],
  page,
  pages,
  poolRevision,
  templates,
  history,
  btn,
  field,
  text,
  title,
  save,
  review,
  reload,
}: Props) {
  const [lesson, setLesson] = useState(() => initial(page)),
    [focus, setFocus] = useState(0),
    [dirty, setDirty] = useState(false);
  const [showLayout, layoutSettings] = useState(!scanned);
  const [showHistory, historyOptions] = useState(!scanned);
  const [showReview, reviewOptions] = useState(!scanned || !canPublishNow);
  const [adding, add] = useState(!scanned || lesson.elements.length === 0);
  const [confirmLive, confirm] = useState(false);
  const [reason, ticket] = useState(scanned ? 'BookQR-' + page.slot + '-r' + page.revision : ''),
    [template, name] = useState(''),
    [apply, pick] = useState(''),
    [ids, check] = useState<string[]>([]);
  const [school, setSchool] = useState(''),
    [reviewer, setReviewer] = useState(''),
    [preview, setPreview] = useState<{ svg: string; expires_at: string }>();
  const dragging = useRef(-1);
  const { elements, print } = lesson,
    active = elements[focus],
    color = palette[lesson.accent];
  const issue = problem(lesson),
    blocked = !/^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$/.test(reason);
  const ref = { id: page.id, revision: page.revision },
    decision = { ...ref, reason };
  const update = (patch: Partial<Lesson>) => {
    setDirty(true);
    onDirty?.(true);
    confirm(false);
    setPreview(undefined);
    setLesson({ ...lesson, ...patch });
  };
  const replace = (next: Element[], i = focus) => {
    setFocus(Math.max(0, Math.min(next.length - 1, i)));
    update({
      elements: next,
      first: next.some((e) => !e.hidden && e.id === lesson.first) ? lesson.first : null,
    });
  };
  const edit = (patch: Partial<Element>) =>
    replace(elements.map((e, i) => (i === focus ? { ...e, ...patch } : e)));
  const editChoices = (options: string[], answer: number, hints?: string[]) => {
    const aligned = options.map((_, i) => (i === answer ? '' : hints?.[i] || ''));
    edit({ options, answer, hints: aligned.some(Boolean) ? aligned : undefined });
  };
  const move = (i: number, j: number) => {
    if (i < 0 || j < 0 || i === j || j >= elements.length || i >= elements.length) return;
    const next = elements.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    replace(next, j);
  };
  const option = (s: string, fn: () => void, on = false, disabled = false) =>
    btn(
      s,
      async () => {
        fn();
      },
      on,
      disabled,
    );
  const choices = (label: string, values: string[], value: string, onChange: (v: string) => void) => (
    <View style={{ gap: 6 }}>
      {text(label)}
      <View style={row}>
        {values.map((v) => (
          <View key={v}>{option(v, () => onChange(v), v === value)}</View>
        ))}
      </View>
    </View>
  );
  const list = elements
    .filter((e) => !e.hidden)
    .sort((a, b) => Number(b.id === lesson.first) - Number(a.id === lesson.first));
  const scannerOnly = expanding || pendingExpansion || !!page.scannerOrigin;
  const eligible = pages.filter(
    (p) =>
      p.book_id === page.book_id &&
      p.slot &&
      !p.draft &&
      !p.scannerOrigin &&
      (!p.destination || p.destination === 'LEARNING_ACTIVITY'),
  );
  const saved = templates.filter((t) => t.book_id === page.book_id);
  const archive = history.filter(
    (h) => h.change.id === page.id || (Array.isArray(h.change.ids) && h.change.ids.includes(page.id)),
  );
  const approved = archive.find(
    (h) =>
      h.action === 'lessonApproved' &&
      h.change.revision === page.revision &&
      h.change.version === page.draft?.version &&
      h.change.enabled,
  );
  const units = (items: Unit[]) =>
    edit({ selection: undefined, units: items, printed: items.map((u) => u.text).join('') });
  const grid = lesson.layout === 'grid';
  const sizeControl = (label: string, k: 'a' | 'b' | 'c') =>
    choices(
      label,
      Array.from({ length: k === 'c' ? 5 : 8 }, (_, i) => String(i + 1)),
      String(active?.[k]),
      (v) => edit({ [k]: Number(v) }),
    );
  const changeMedia = (url: string, format = 'auto') => edit({ media: { url, format } });
  return (
    <>
      {title(subject + ' lesson builder')}
      {text(
        page.label +
          '   ·   ' +
          page.media_state +
          '   ·   Published v' +
          (page.version ?? '—') +
          '   ·   Draft v' +
          (page.draft?.version ?? '—'),
      )}
      {text(
        scannerOnly
          ? 'Scan Book only. Publishing keeps the same QR and original audience. Future edits use this builder. Each version has its own progress.'
          : 'Students can use Scan Book and E-Content. Each published version starts its own progress.',
      )}
      {pendingExpansion && (
        <>
          {text(
            'To return to the standalone editor before publishing, enter a change ticket and cancel this expansion. The previous draft is restored if there was one.',
          )}
          {btn('Cancel expansion', () => save('lessonCancelExpansion', decision), false, blocked || dirty)}
        </>
      )}
      <View style={row}>
        {field('Lesson heading', lesson.title, (title) => update({ title }))}
        {field('Instructions', lesson.instruction, (instruction) => update({ instruction }))}
      </View>
      {scanned && (
        <View style={row}>
          {option('Layout', () => layoutSettings(!showLayout), showLayout)}
          {option('Add activity', () => add(!adding), adding)}
        </View>
      )}
      {showLayout && (
        <View style={row}>
          <View style={{ flexGrow: 2, flexBasis: 390, flexShrink: 1, gap: 12 }}>
            {choices('Layout', ['cards', 'grid', 'page', 'steps'], lesson.layout, (layout) =>
              update({ layout }),
            )}
            {choices('Accent', Object.keys(palette), lesson.accent, (accent) => update({ accent }))}
            {choices('Background', Object.keys(papers), lesson.background, (background) =>
              update({ background }),
            )}
            {choices('Type', ['rounded', 'serif', 'large'], lesson.typography, (typography) =>
              update({ typography }),
            )}
          </View>
          <View
            style={{
              ...box,
              backgroundColor: papers[lesson.background],
              flexGrow: 1,
              flexBasis: 285,
              maxWidth: 410,
            }}
          >
            <Text style={{ color, fontWeight: '700', fontSize: 12 }}>
              MOBILE LAYOUT · {list.length} ACTIVITIES
            </Text>
            <Text style={{ color, fontSize: 24, fontWeight: '700' }}>{lesson.title}</Text>
            <Text style={{ color }}>{lesson.instruction}</Text>
            <View style={row}>
              {list.map((e, i) => (
                <View
                  key={e.id}
                  style={{
                    ...box,
                    width: grid ? '47%' : '100%',
                    backgroundColor: '#FFFFFF',
                    minHeight: lesson.layout === 'page' ? 120 : 55,
                  }}
                >
                  <Text
                    style={{
                      color,
                      fontWeight: '700',
                      fontSize: lesson.typography === 'large' ? 22 : 17,
                      fontFamily: lesson.typography === 'serif' ? 'serif' : undefined,
                    }}
                  >
                    {lesson.layout === 'steps' ? i + 1 + '. ' : ''}
                    {symbols[e.icon]} {e.title}
                  </Text>
                  {(list.length === 1 || lesson.first === e.id) && <Text style={{ color }}>Opens first</Text>}
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
      {adding && (
        <>
          {!!starters.length && (
            <View style={box}>
              {title(subject + ' examples')}
              {text(
                'Choose an example to add an editable activity. Check the wording and level for this class before publishing.',
              )}
              <View style={row}>
                {starters.map((e) => (
                  <View key={e.id}>
                    {option(
                      e.title,
                      () => replace([...elements, { ...e, id: randomUUID() }], elements.length),
                      false,
                      elements.length >= 24,
                    )}
                  </View>
                ))}
              </View>
            </View>
          )}
          {title('Add an activity')}
          <View style={row}>
            {(Object.keys(labels) as Kind[]).map((type) => (
              <View key={type}>
                {option(
                  '+ ' + labels[type],
                  () => replace([...elements, element(type)], elements.length),
                  false,
                  elements.length >= 24,
                )}
              </View>
            ))}
          </View>
        </>
      )}
      {!!elements.length &&
        text(
          scanned
            ? 'Tap an activity to edit. Use the arrows to reorder.'
            : 'Drag a row or use the arrows. Choose a heading to edit its contents.',
        )}
      {elements.map((e, i) => {
        const line = (
          <View style={row}>
            {option(i + 1 + '  ' + e.title + (e.hidden ? ' · Hidden' : ''), () => setFocus(i), focus === i)}
            {option('↑', () => move(i, i - 1), false, !i)}
            {option('↓', () => move(i, i + 1), false, i === elements.length - 1)}
            {option(e.hidden ? 'Show' : 'Hide', () =>
              replace(
                elements.map((x) => (x === e ? { ...e, hidden: !e.hidden } : x)),
                i,
              ),
            )}
            {option(
              'Duplicate',
              () =>
                replace(
                  [...elements.slice(0, i + 1), { ...e, id: randomUUID() }, ...elements.slice(i + 1)],
                  i + 1,
                ),
              false,
              elements.length >= 24,
            )}
            {option('Delete', () =>
              replace(
                elements.filter((x) => x !== e),
                i,
              ),
            )}
            {!e.hidden &&
              option(
                lesson.first === e.id ? 'Clear first' : 'Open first',
                () => update({ first: lesson.first === e.id ? null : e.id }),
                lesson.first === e.id,
              )}
          </View>
        );
        return Platform?.OS === 'web' ? (
          React.createElement(
            'div',
            {
              key: e.id,
              draggable: true,
              style: { cursor: 'grab' },
              onDragStart: (event: React.DragEvent) => {
                dragging.current = i;
                event.dataTransfer.setData('text/plain', e.id);
              },
              onDragEnd: () => {
                dragging.current = -1;
              },
              onDragOver: (event: React.DragEvent) => event.preventDefault(),
              onDrop: (event: React.DragEvent) => {
                event.preventDefault();
                move(dragging.current, i);
                dragging.current = -1;
              },
            },
            line,
          )
        ) : (
          <View key={e.id}>{line}</View>
        );
      })}
      {active && (
        <View style={box}>
          {title(focus + 1 + '  /  ' + labels[active.type])}
          <View style={row}>{field('Activity heading', active.title, (title) => edit({ title }))}</View>
          {choices('Icon', Object.keys(symbols), active.icon, (icon) => edit({ icon }))}
          {active.media && (
            <>
              {active.media.source_id ? text('Saved video · enter a new link to replace it.') : null}
              <View style={row}>
                {field('YouTube or CDN link', active.media.url || '', (url) =>
                  changeMedia(url, active.media?.format),
                )}
                {field('Start seconds', String(active.start), (v) => {
                  if (/^\d{0,5}$/.test(v)) edit({ start: Number(v) });
                })}
              </View>
              {!active.media.source_id &&
                choices('Format', ['auto', 'mp4', 'hls', 'dash'], active.media.format || 'auto', (f) =>
                  changeMedia(active.media?.url || '', f),
                )}
              {text('DASH needs Android. Use MP4 or HLS to support both platforms.')}
            </>
          )}
          {active.units && (
            <>
              <View style={row}>
                {field('Book reference', active.anchor || '', (anchor) =>
                  edit({ anchor, selection: undefined }),
                )}
                {field('Reading goal', active.goal || '', (goal) => edit({ goal, selection: undefined }))}
              </View>
              {text('Keep spaces and punctuation between phrases. Check the joined text against the book.')}
              {text(
                active.selection
                  ? 'Bound to the reviewed book excerpt. Editing its words or turns clears the binding.'
                  : 'Nexy currently guides English passages. Free text is limited to tests. Choose a reviewed source for book use.',
              )}
              {page.readingSources?.map((s) => {
                const excerpt = s.units.map((u) => u.text).join('');
                return (
                  <View key={s.sourceHash} style={box}>
                    {text(s.locator + ' · revision ' + s.revision)}
                    {text(excerpt)}
                    {option(
                      'Use reviewed excerpt',
                      () =>
                        edit({
                          units: s.units,
                          anchor: s.anchor,
                          goal: s.goal,
                          printed: excerpt,
                          selection: {
                            anchor: s.anchor,
                            sourceHash: s.sourceHash,
                            from: 0,
                            to: s.units.length,
                            reviewed: true,
                            excerpt,
                          },
                        }),
                      s.sourceHash === active.selection?.sourceHash,
                    )}
                  </View>
                );
              })}
              {active.units.map((u, i) => (
                <View key={i} style={box}>
                  {choices('Turn ' + (i + 1), ['child', 'partner', 'direction'], u.turn, (turn) =>
                    units(active.units!.map((x, j) => (j === i ? { ...u, turn } : x))),
                  )}
                  <View style={row}>
                    {field('Phrase ' + (i + 1), u.text, (v) =>
                      units(active.units!.map((x, j) => (j === i ? { ...u, text: v } : x))),
                    )}
                    {option(
                      'Remove phrase',
                      () => units(active.units!.filter((_, j) => j !== i)),
                      false,
                      active.units!.length === 1,
                    )}
                  </View>
                </View>
              ))}
              {option(
                'Add phrase',
                () => units([...active.units!, { text: '', turn: 'child' }]),
                false,
                active.units.length >= 64,
              )}
              {text('Joined text · ' + active.printed)}
            </>
          )}
          {active.url !== undefined && (
            <>
              <View style={row}>
                {field(
                  active.type === 'audio'
                    ? 'HTTPS audio · MP3, M4A or WAV'
                    : 'HTTPS picture · PNG, JPEG or WebP',
                  active.url,
                  (url) => edit({ url }),
                )}
                {option(active.type === 'audio' ? 'Use device voice' : 'Use red ball', () =>
                  edit(
                    active.type === 'audio'
                      ? { url: 'builtin:voice' }
                      : { url: 'builtin:ball', alt: 'A red ball' },
                  ),
                )}
                {active.alt !== undefined && field('Image description', active.alt, (alt) => edit({ alt }))}
              </View>
              {text(
                'Use a stable public HTTPS file with no query string. Device voice uses an installed Android voice. Other devices offer partner practice. Supply a recording for both platforms.',
              )}
            </>
          )}
          {active.text !== undefined && (
            <View style={row}>
              {field(
                active.type === 'quiz' ? 'Question' : 'Activity text',
                active.text,
                (text) => edit({ text }),
                true,
              )}
            </View>
          )}
          {active.type === 'model3d' && (
            <>
              {choices(
                '3D model',
                ['solid', 'addition', 'groups', 'fraction', 'volume'],
                active.mode!,
                (mode) => edit({ mode }),
              )}
              {active.mode === 'solid' ? (
                choices(
                  'Solid',
                  ['cube', 'cuboid', 'pyramid', 'cylinder', 'cone', 'sphere'],
                  active.shape!,
                  (shape) => edit({ shape }),
                )
              ) : (
                <>
                  {sizeControl(
                    (
                      {
                        addition: 'First group',
                        groups: 'Rows',
                        fraction: 'Shaded parts',
                        volume: 'Width',
                      } as Record<string, string>
                    )[active.mode!],
                    'a',
                  )}
                  {sizeControl(
                    (
                      {
                        addition: 'Add this many',
                        groups: 'Blocks per row',
                        fraction: 'Total equal parts',
                        volume: 'Depth',
                      } as Record<string, string>
                    )[active.mode!],
                    'b',
                  )}
                  {active.mode === 'volume' && sizeControl('Layers', 'c')}
                  {text(
                    'Generated result · ' +
                      (active.mode === 'fraction'
                        ? active.a + '/' + active.b
                        : active.mode === 'groups'
                          ? active.a! * active.b!
                          : active.mode === 'addition'
                            ? active.a! + active.b!
                            : active.a! * active.b! * active.c!),
                  )}
                </>
              )}
              {choices('Model colour', ['blue', 'coral', 'jade', 'gold'], active.color!, (color) =>
                edit({ color }),
              )}
              {text(
                'SchoolIMS generates the model and a three-step explanation from these settings. Use the review QR to turn it on a phone.',
              )}
            </>
          )}
          {active.steps && (
            <View style={row}>
              {field(
                'Correct order · one item per line',
                active.steps.join('\n'),
                (v) => edit({ steps: v.split(/\r?\n/) }),
                true,
              )}
            </View>
          )}
          {active.prompts && active.answers && (
            <>
              {text(
                'Keep each prompt and its correct answer on the same line number. The app shuffles the answer choices.',
              )}
              <View style={row}>
                {field(
                  'Prompts · one per line',
                  active.prompts.join('\n'),
                  (v) => edit({ prompts: v.split(/\r?\n/) }),
                  true,
                )}
                {field(
                  'Matching answers · one per line',
                  active.answers.join('\n'),
                  (v) => edit({ answers: v.split(/\r?\n/) }),
                  true,
                )}
              </View>
            </>
          )}
          {active.example !== undefined && (
            <View style={row}>
              {field('Example sentence', active.example, (example) => edit({ example }))}
            </View>
          )}
          {active.options?.map((o, i) => (
            <View style={row} key={i}>
              {field('Choice ' + (i + 1), o, (v) =>
                edit({ options: active.options!.map((x, j) => (j === i ? v : x)) }),
              )}
              {option(
                active.answer === i ? 'Correct' : 'Mark correct',
                () => editChoices(active.options!, i, active.hints),
                active.answer === i,
              )}
              {option(
                'Remove choice',
                () =>
                  editChoices(
                    active.options!.filter((_, j) => i !== j),
                    active.answer === i ? 0 : active.answer! > i ? active.answer! - 1 : active.answer!,
                    active.hints?.filter((_, j) => i !== j),
                  ),
                false,
                active.options!.length <= 2,
              )}
              {active.answer !== i &&
                field('Hint for choice ' + (i + 1) + ' (optional)', active.hints?.[i] || '', (v) =>
                  editChoices(
                    active.options!,
                    active.answer!,
                    active.options!.map((_, j) => (i === j ? v : active.hints?.[j] || '')),
                  ),
                )}
            </View>
          ))}
          {active.options &&
            option(
              'Add choice',
              () => editChoices([...active.options!, ''], active.answer!, active.hints),
              false,
              active.options.length >= 6,
            )}
          {active.explanation !== undefined && (
            <View style={row}>
              {field('Answer explanation', active.explanation, (explanation) => edit({ explanation }))}
            </View>
          )}
        </View>
      )}
      {!scanned && (
        <View style={box}>
          {title('Book artwork')}
          {choices(
            'Print treatment',
            ['illustrated', 'compact', 'standalone', 'workbook'],
            print.style,
            (style) => update({ print: { ...print, style } }),
          )}
          {print.style === 'standalone' ? (
            text('29 mm symbol only.')
          ) : (
            <View style={row}>
              {field('Print caption', print.caption, (caption) => update({ print: { ...print, caption } }))}
              {field('Scan cue', print.cue, (cue) => update({ print: { ...print, cue } }))}
            </View>
          )}
          {text(
            'Illustrated uses 150 × 38 mm. Compact and monochrome workbook use 73 × 33 mm. The QR and white border stay fixed. Check the exported artwork for shortened labels.',
          )}
        </View>
      )}
      {title(scanned ? 'Save this lesson' : 'Save and review')}
      {issue && text(issue)}
      <View style={row}>
        {field('Change ticket', reason, (value) => {
          ticket(value);
          confirm(false);
        })}
        {btn(
          'Save lesson draft',
          () => save('lessonDraft', { ...decision, lesson, ...(expanding ? { expand: true } : {}) }),
          !canPublishNow,
          blocked || !!issue || (scanned && !dirty && !!page.version),
        )}
      </View>
      {blocked &&
        text('Use a ticket such as ENG-001. Letters, digits, dots, dashes and underscores are allowed.')}
      {canPublishNow &&
        !confirmLive &&
        btn(
          'Preview & publish',
          async () => confirm(true),
          true,
          blocked || !!issue || (!dirty && !page.draft),
        )}
      {canPublishNow && confirmLive && (
        <View style={box}>
          {title('Confirm what learners will see')}
          {text(page.label + ' · ' + lesson.layout + ' · ' + list.length + ' visible of ' + elements.length)}
          {title(lesson.title)}
          {!!lesson.instruction && text(lesson.instruction)}
          {list.map((e, i) => (
            <View key={e.id} style={{ gap: 5 }}>
              {title(i + 1 + '. ' + e.title)}
              {text(labels[e.type] + (lesson.first === e.id ? ' · Opens first' : ''))}
              {!!e.text && text(e.text)}
              {!!e.example && text(e.example)}
              {!!e.printed && text(e.printed)}
              {!!e.media &&
                text((e.media.url?.split('?')[0] || 'Saved video') + ' · starts at ' + e.start + 's')}
              {!!e.url && text(e.url)}
              {!!e.mode && text([e.mode, e.shape, e.a, e.b, e.c].join(' · '))}
              {!!e.options && text(e.options.join(' / '))}
              {!!e.options && e.answer !== undefined && text('Correct answer · ' + e.options[e.answer])}
              {e.hints?.map((hint, i) =>
                hint ? <View key={i}>{text('Hint for ' + e.options?.[i] + ' · ' + hint)}</View> : null,
              )}
              {!!e.steps && text(e.steps.join(' → '))}
              {!!e.prompts && text(e.prompts.join(' / '))}
              {!!e.answers && text(e.answers.join(' / '))}
              {!!e.explanation && text(e.explanation)}
            </View>
          ))}
          {text(
            'Saving publishes immediately for everyone with access to this lesson. The printed QR stays the same.' +
              (page.draft ? ' This replaces the pending draft.' : ''),
          )}
          <View style={row}>
            {btn('Keep editing', async () => confirm(false))}
            {btn(
              'Save & publish',
              () => save('lessonSavePublish', { ...decision, lesson, previewed: true }),
              true,
              blocked || !!issue,
            )}
          </View>
        </View>
      )}
      {dirty && !canPublishNow && text('Save changes before reviewing, publishing or applying a template.')}
      {scanned &&
        canPublishNow &&
        page.draft &&
        option(
          showReview ? 'Hide staff review' : 'Use staff review',
          () => reviewOptions(!showReview),
          showReview,
        )}
      {page.draft && showReview && (
        <>
          {text(
            'For an exact preview, scan the one-use code in SchoolIMS with the assigned staff account. Finish every activity and approve this version.',
          )}
          <View style={row}>
            {field('Reviewer user ID', reviewer, setReviewer)}
            {field('Reviewer school ID', school, setSchool)}
            {btn(
              'Request review QR',
              async () => setPreview(await review({ ...ref, reviewer, school_id: Number(school) })),
              false,
              dirty || !reviewer || !Number(school),
            )}
          </View>
          {preview && !approved && <SmartPreview key={preview.expires_at} {...preview} />}
          {approved
            ? text('Approved in SchoolIMS · ' + new Date(approved.created_at).toLocaleString())
            : btn('Check review status', reload, false, dirty)}
          {btn(
            'Publish reviewed draft',
            () => save('lessonPublish', decision),
            true,
            blocked || dirty || !approved,
          )}
        </>
      )}
      {!!page.version &&
        btn(
          'Disable lesson',
          () => save('disable', decision),
          false,
          blocked || dirty || page.media_state === 'disabled',
        )}
      {!scannerOnly && !scanned && (
        <>
          {title('Reusable templates')}
          {(page.draft || page.version) && (
            <View style={row}>
              {field('Template name', template, name)}
              {btn(
                'Save as template',
                () => save('lessonTemplate', { ...decision, name: template }),
                false,
                blocked || dirty || !template.trim(),
              )}
            </View>
          )}
          {!!saved.length && (
            <>
              {text(
                'Apply a template to up to 100 placements in this book. Existing drafts are excluded. Each placement keeps its printed QR and requires separate review.',
              )}
              <View style={row}>
                {saved.map((t) => (
                  <View key={t.id}>{option(t.name, () => pick(t.id), t.id === apply)}</View>
                ))}
              </View>
              {apply && (
                <>
                  <View style={row}>
                    {option('Select first 100', () => check(eligible.slice(0, 100).map((p) => p.id)))}
                    {option('Clear selection', () => check([]))}
                  </View>
                  <View style={row}>
                    {eligible.map((p) => (
                      <View key={p.id}>
                        {option(
                          p.label,
                          () => check(ids.includes(p.id) ? ids.filter((id) => id !== p.id) : [...ids, p.id]),
                          ids.includes(p.id),
                          ids.length >= 100 && !ids.includes(p.id),
                        )}
                      </View>
                    ))}
                  </View>
                  {btn(
                    'Create ' + ids.length + ' drafts',
                    () => save('lessonApply', { revision: poolRevision, ids, template: apply, reason }),
                    true,
                    dirty || blocked || !ids.length,
                  )}
                </>
              )}
            </>
          )}
        </>
      )}
      {scanned
        ? option('Version history', () => historyOptions(!showHistory), showHistory)
        : title('Version history')}
      {showHistory &&
        archive.map((h) => (
          <View key={h.created_at + h.action} style={row}>
            {text(
              ((
                {
                  lessonDraft: 'Draft saved',
                  lessonCancelExpansion: 'Expansion cancelled',
                  lessonApproved: 'Approved in SchoolIMS',
                  lessonPublish: 'Published',
                  lessonSavePublish: 'Published from book scan',
                  lessonRestore: 'Restored as draft',
                  lessonApply: 'Template applied',
                  lessonTemplate: 'Template saved',
                  review: 'Preview requested',
                  disable: 'Disabled',
                } as Record<string, string>
              )[h.action] || h.action) +
                (h.change.version ? ' v' + h.change.version : '') +
                '  ·  ' +
                new Date(h.created_at).toLocaleString() +
                '  ·  ' +
                (h.change.reason || ''),
            )}
            {!expanding &&
              ['lessonDraft', 'lessonRestore', 'lessonPublish', 'lessonSavePublish'].includes(h.action) &&
              Number(h.change.version) > 0 &&
              btn(
                'Restore v' + h.change.version + ' as draft',
                () => save('lessonRestore', { ...decision, version: h.change.version }),
                false,
                blocked || dirty,
              )}
          </View>
        ))}
    </>
  );
}
