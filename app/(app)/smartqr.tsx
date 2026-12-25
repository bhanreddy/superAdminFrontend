import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, View, Text, TextInput, useWindowDimensions } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { BookScanSheet } from '../../src/components/media/BookScanSheet';
import { scanBookRoute } from '../../src/components/media/ScanBookAction';
import { superAdminClient } from '../../src/api/superAdminClient';
import { useTheme } from '../../src/contexts/ThemeContext';
import { Button } from '../../src/components/ui/Button';
import { smartVideoFormat } from '../../src/utils/mediaLinks';
import { importActions, parseExcelRows, type VideoImport } from '../../src/utils/smartQrExcel';
import { LessonBuilder, type Lesson } from '../../src/components/media/LessonBuilder';
import { SmartPreview } from '../../src/components/media/SmartPreview';
import {
  root,
  template,
  downloadTemplate,
  pickCsv,
  pickWorkbook,
  saveBundle,
  saveWorkbook,
  save,
} from '../../src/components/media/smartFiles';

type Choice = { code: string; label: string };
type Catalog = { grades: Choice[]; subjects: Choice[]; target: number };
type Reservation = {
  catalog: Catalog;
  edition: string;
  environment: string;
  snapshot: string;
  pools: number;
  added: number;
  total: number;
  created: number;
  extensions: { label: string; previous: number; added: number }[];
  unchanged: number;
  frozen: string[];
  excelRows: number;
  newExcelHolds: number;
};
type Pool = {
  id: string;
  revision: number;
  grade: string;
  subject: string;
  gradeCode?: string;
  gradeLabel?: string;
  subjectCode?: string;
  subjectLabel?: string;
  edition: string;
  capacity: number;
  excel_through: number;
  used: number;
  frozen: boolean;
};
type ReadingSource = {
  anchor: string;
  sourceHash: string;
  locator: string;
  revision: number;
  chapter: string;
  goal: string;
  mode: string;
  units: { text: string; turn: 'child' | 'partner' | 'direction' }[];
  narration: { licence: string; sha256: string } | null;
};
type Page = {
  destination?: 'VIDEO_LESSON' | 'ENGLISH_FLUENCY' | 'LEARNING_ACTIVITY';
  lesson?: Lesson;
  expansion?: Lesson;
  scannerOrigin?: 'VIDEO_LESSON' | 'ENGLISH_FLUENCY';
  readingSources?: ReadingSource[];
  id: string;
  slot: number | null;
  placement_id: string;
  book_id: string;
  chapter_id: string;
  title: string;
  label: string;
  page: number | null;
  contributor: string;
  revision: number;
  media_state: string;
  version?: number;
  published_provider?: string;
  draft?: {
    kind?: string;
    version: number;
    source_id?: string;
    provider?: string;
    format?: string;
    selection?: { anchor: string; sourceHash: string; excerpt: string; from: number; to: number };
  };
};
type Release = {
  id: string;
  book_id: string;
  revision: number;
  manifest_hash: string;
  pdf_hash: string;
  print_date?: string;
};
type Index = {
  catalog: Catalog;
  pools: Pool[];
  environment: string;
  issuanceEnabled: boolean;
  ready: boolean;
  linksReady: boolean;
  linksConfigured: boolean;
  drmReady: boolean;
  legacy: { id: string; book: string; edition: string; placement_key: string; revision: number }[];
};
type Detail = {
  hasBookAccess?: boolean;
  starters?: Lesson['elements'];
  templates?: { id: string; name: string; book_id: string }[];
  pool: Pool;
  assignments: Page[];
  books: { book_id: string; chapter_id: string }[];
  assets: {
    book_id: string;
    source_id: string;
    title: string;
    state: string;
    delivery: string;
    public_copy: boolean;
    rights_until: string;
  }[];
  history: { actor_id: string; action: string; change: Record<string, unknown>; created_at: string }[];
  releases: Release[];
  csv: string;
};
const get = async <T,>(path = ''): Promise<T> => (await superAdminClient.get(root + path)).data.data;
const sections = ['Placements', 'Map Excel rows', 'Access', 'Import', 'Print', 'History'] as const;
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export default function SmartQR() {
  const { scan } = useLocalSearchParams<{ scan?: string }>();
  return <Workspace key={scan === '1' ? 'phone' : 'registry'} scanning={scan === '1'} />;
}
function Workspace({ scanning }: { scanning: boolean }) {
  const router = useRouter();
  const [located, locate] = useState<{ slot: number; canPublish: boolean }>();
  const scanned = useRef('');
  const [dirty, markDirty] = useState(false);
  const [registering, addChapter] = useState(false);
  const [confirming, confirmChapter] = useState(false);
  const [metaOpen, showMeta] = useState(false);
  const { colors: c } = useTheme(),
    wide = useWindowDimensions().width >= 850;
  const [index, setIndex] = useState<Index>(),
    [detail, setDetail] = useState<Detail>();
  const [section, setSection] = useState<(typeof sections)[number]>('Placements');
  const [form, setForm] = useState<Record<string, string>>({}),
    [selected, select] = useState('');
  const [edit, setEdit] = useState(false),
    [create, setCreate] = useState<'single' | 'edition'>();
  const [reservation, setReservation] = useState<Reservation>();
  const [edition, setEdition] = useState('v1');
  const [lookupValue, setLookupValue] = useState('');
  const printedEnvironment =
    lookupValue.length === 39 && /^SIMS1[PST]-[0-9A-F]{32}$/.test(lookupValue)
      ? ({ P: 'production', S: 'staging', T: 'proof' } as Record<string, string>)[lookupValue[5]]
      : undefined;
  const differentEnvironment = !!printedEnvironment && printedEnvironment !== index?.environment;
  const [searchPools, setSearchPools] = useState('');
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const [plan, setPlan] = useState<{ snapshot: string; requested: number; available: number }>();
  const [videoImport, setVideoImport] = useState<VideoImport>();
  const [preview, setPreview] = useState<{ svg: string; expires_at: string }>();
  const lock = useRef(false),
    keys = useRef(new Map<string, string>());
  const pool = detail?.pool,
    page = detail?.assignments.find((x) => x.id === selected);
  const book_id = form.book || '',
    chapter_id = form.chapter || '';
  const current = index?.pools.find((x) => x.id === pool?.id);
  const catalog = reservation?.catalog ?? index?.catalog;
  const subject = (v: Pool) => [v.gradeLabel || v.grade, v.subjectLabel || v.subject, v.edition].join(' / ');
  const gradeOf = (v: Pool) => v.gradeCode ?? v.grade;
  const allPools = index?.pools ?? [];
  const grades = new Map(index?.catalog?.grades.map((g) => [g.code, g.label]));
  for (const x of allPools) if (!grades.has(gradeOf(x))) grades.set(gradeOf(x), x.gradeLabel || x.grade);
  const query = searchPools.trim().toLowerCase();
  const matches = allPools.filter((x) => {
    if (!query) return !current || gradeOf(x) === gradeOf(current);
    const haystack = [subject(x), x.subject, x.subjectCode].join(' ').toLowerCase();
    return query.split(/\s+/).every((part) => haystack.includes(part));
  });
  const showDetail = matches.some((x) => x.id === pool?.id);
  const set = (k: string, v: string) => {
    if (
      scanning &&
      page &&
      ['url', 'start', 'language', 'first', 'last', 'excerpt', 'title', 'page', 'source', 'passage'].includes(
        k,
      )
    )
      markDirty(true);
    setForm((f) => ({ ...f, [k]: v }));
    setVideoImport(undefined);
    setPreview(undefined);
    setPlan(undefined);
  };
  const switchSection = (s: (typeof sections)[number]) => {
    setSection(s);
    setVideoImport(undefined);
    setEdit(false);
    select('');
    setPreview(undefined);
    setPlan(undefined);
    setNotice('');
    setError('');
  };
  async function scanLookup(value: string, first = false) {
    const hit = await post('lookup', { payload: value, editor: true });
    if (!hit?.editor?.detail) throw Error('This server needs the SmartQR scan editor update.');
    const { detail: next, ...flags } = hit.editor as { detail: Detail; canPublish: boolean } & Index;
    const target = next.assignments[0];
    if (
      !next.pool ||
      next.pool.id !== hit.pool_id ||
      (target?.id ?? null) !== hit.placement ||
      (target && target.slot !== hit.slot) ||
      (!first && selected && target?.id !== selected)
    )
      throw Error('The book assignment changed. Scan the printed page again.');
    scanned.current = value;
    setIndex({ ...flags, pools: [next.pool], legacy: [] });
    setDetail({ ...next, templates: [], releases: [], csv: '' });
    locate({ slot: hit.slot, canPublish: flags.canPublish });
    if (first || !selected) {
      if (target) await choose(target);
      else setForm({});
    }
    return target;
  }
  async function load(id?: string, forEdition?: string) {
    if (scanning) {
      await scanLookup(scanned.current);
      return;
    }
    const next = await get<Index>();
    const candidates = forEdition
      ? next.pools.filter((x) => x.edition.toLowerCase() === forEdition)
      : next.pools;
    const target =
      id ||
      candidates.find(
        (x) => current && gradeOf(x) === gradeOf(current) && x.subjectCode === current.subjectCode,
      )?.id ||
      candidates.find(
        (x) =>
          gradeOf(x) === next.catalog?.grades[0]?.code && x.subjectCode === next.catalog?.subjects[0]?.code,
      )?.id ||
      candidates[0]?.id ||
      next.pools[0]?.id;
    const data = target ? await get<Detail>('/' + target) : undefined;
    setIndex(next);
    setDetail(data);
    setVideoImport(undefined);
    if (target !== pool?.id) {
      setForm({});
      switchSection('Placements');
    }
  }
  useEffect(() => {
    if (!scanning) void run(() => load());
  }, []);
  async function post(op: string, body: unknown) {
    const path =
      op === 'create'
        ? root
        : op === 'provision' || op === 'workbooks' || op === 'lookup'
          ? root + '/' + op
          : root + '/' + pool!.id + '/' + op;
    // Avoid keeping uploaded workbooks and signed links in retry keys.
    const snapshot = op === 'importExcel' ? (body as { snapshot?: string }).snapshot : undefined;
    if (op === 'lookup') {
      const response = await superAdminClient.post(path, body, {
        headers: { 'Idempotency-Key': randomUUID() },
      });
      return response.data.data;
    }
    const fingerprint = path + (op === 'importExcel' ? snapshot || 'preview' : JSON.stringify(body));
    const key = keys.current.get(fingerprint) || randomUUID();
    keys.current.set(fingerprint, key);
    const result = await superAdminClient.post(path, body, { headers: { 'Idempotency-Key': key } });
    keys.current.delete(fingerprint);
    return result.data.data;
  }
  async function run(fn: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    setError('');
    try {
      await fn();
    } catch (e) {
      const data = (
        e as {
          response?: {
            data?: {
              code?: string;
              error: string;
              counts?: { requested: number; available: number; additional: number };
            };
          };
        }
      ).response?.data;
      const counts = data?.counts;
      if (data?.code === 'STALE_REVISION' || data?.code === 'ISSUANCE_BLOCKED') setReservation(undefined);
      setError(
        counts
          ? `Need ${counts.requested} slots. ${counts.available} available. Add ${counts.additional} to this pool.`
          : data?.code === 'QR_NOT_FOUND'
            ? 'No match in this registry. Check whether the book uses a production or test code.'
            : data?.code === 'STALE_REVISION' && scanning
              ? 'Someone changed this page. Your changes were not published. Check your edits and scan again.'
              : data?.error || (e instanceof Error ? e.message : 'Request failed. Retry.'),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const write = async (op: string, body: object) => {
    const result = await post(op, body);
    if (scanning) {
      const fresh = await scanLookup(scanned.current);
      if (fresh) await choose(fresh);
      setPreview(undefined);
      showMeta(false);
      markDirty(false);
      setNotice(
        ['publish', 'readingPublish'].includes(op)
          ? 'Published. Scan this book again in SchoolIMS to open the new version.'
          : op === 'disable'
            ? 'Access disabled.'
            : op === 'metadata'
              ? 'Page details saved.'
              : 'Saved. Content changes go live after publication.',
      );
      return;
    }
    await load(op === 'create' ? result.id : pool?.id);
    setPreview(undefined);
    setPlan(undefined);
    setEdit(false);
    setCreate(undefined);
    setNotice(
      op === 'create'
        ? `Reserved ${result.capacity} QR codes. Download Excel to share the values with your team.`
        : 'Saved. The latest registry is shown below.',
    );
  };
  const card = {
    backgroundColor: c.card,
    borderColor: c.border,
    borderWidth: 1,
    borderRadius: 16,
    padding: 18,
    gap: 14,
  };
  const row = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 } as const;
  const title = (text: string) => (
    <Text style={{ fontWeight: '700', fontSize: 18, color: c.textPrimary }}>{text}</Text>
  );
  const text = (s: string) => (
    <Text selectable style={{ color: c.textSecondary, lineHeight: 21 }}>
      {s}
    </Text>
  );
  const btn = (label: string, fn: () => Promise<void>, primary = false, disabled = false) => (
    <Button
      size="sm"
      variant={primary ? 'primary' : 'outline'}
      title={label}
      disabled={busy || disabled}
      onPress={() => run(fn)}
    />
  );
  const field = (
    label: string,
    value: string,
    onChange: (s: string) => void,
    multi = false,
    locked = false,
  ) => (
    <View
      key={label}
      style={{
        gap: 5,
        minWidth: wide ? 190 : 150,
        flexGrow: 1,
        flexBasis: multi ? '100%' : wide ? '28%' : '45%',
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: '600', color: c.textSecondary }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        multiline={multi}
        autoCorrect={false}
        autoCapitalize="none"
        editable={!locked && !busy}
        style={{
          color: c.textPrimary,
          opacity: locked ? 0.65 : 1,
          borderColor: c.border,
          borderWidth: 1,
          borderRadius: 10,
          padding: 11,
          minHeight: multi ? 128 : 45,
          backgroundColor: c.surface,
        }}
      />
    </View>
  );
  const input = (k: string, label: string, multi = false) =>
    field(label, form[k] || '', (v) => set(k, v), multi);
  const cap = Number(form.capacity);
  const csv = form.csv || template;
  const meta = { title: form.title || '', page: form.page ? Number(form.page) : null };
  const ref = page ? { id: page.id, revision: page.revision } : undefined;
  const decision = { ...ref, reason: form.reason };
  const expanding = !!page?.expansion && form.activity === 'expand';
  const pendingExpansion =
    !!page?.destination &&
    page.destination !== 'LEARNING_ACTIVITY' &&
    page.draft?.kind === 'LEARNING_ACTIVITY';
  const scannerLesson = !!page?.scannerOrigin || expanding || pendingExpansion;
  const learning =
    scannerLesson ||
    page?.destination === 'LEARNING_ACTIVITY' ||
    (!!page?.slot && !page.destination && (form.activity ?? 'lesson') === 'lesson');
  const reading = !learning && (page?.destination === 'ENGLISH_FLUENCY' || form.activity === 'reading');
  const saved = page?.draft?.selection;
  const source =
    page?.readingSources?.find((s) => s.anchor === (form.passage || saved?.anchor)) ??
    page?.readingSources?.[0];
  const from = Number(form.first ?? (saved ? saved.from + 1 : 1)) - 1;
  const to = Number(form.last ?? saved?.to ?? source?.units.length);
  const validRange =
    !!source &&
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= 0 &&
    to > from &&
    to <= source.units.length;
  const selectedUnits = validRange ? source!.units.slice(from, to) : [];
  const excerpt = selectedUnits.map((u) => u.text).join('');
  const appText = form.excerpt ?? saved?.excerpt ?? excerpt;
  const match = validRange && selectedUnits.some((u) => u.turn === 'child') && appText === excerpt;
  const currentDraft =
    match &&
    !!saved &&
    saved.sourceHash === source?.sourceHash &&
    saved.excerpt === excerpt &&
    saved.from === from &&
    saved.to === to;
  const validation = !!form.source && !uuid.test(form.source);
  const format = form.format || 'auto';
  const url = (form.url || '').trim();
  const linkType = smartVideoFormat(url, format);
  const validTime = /^\d+$/.test(form.start || '0') && Number(form.start || 0) < 86400;
  const validLanguage = /^[a-z]{2}(-[A-Z]{2})?$/.test(form.language || '');
  const draftReady = page?.draft?.provider === 'private_drm' ? index?.drmReady : index?.linksReady;
  const providerLabel = (provider?: string) =>
    provider === 'youtube'
      ? 'YouTube'
      : provider === 'direct_url'
        ? 'CDN'
        : provider === 'private_drm'
          ? 'Private DRM'
          : '';
  const saveLink = async () => {
    await post('propose', { ...ref, url, format, language: form.language, start: Number(form.start || 0) });
    await load(pool!.id);
    setForm((f) => ({ ...f, url: '', format: 'auto' }));
    setPreview(undefined);
    markDirty(false);
    setNotice('Video draft saved. Request an in-app review before publishing.');
  };
  const poolRev = { revision: pool?.revision };
  const excelThrough = pool?.excel_through || 0;
  const firstSlot = Number(form.slotFrom || 0),
    lastSlot = Number(form.slotTo || form.slotFrom || 0);
  const occupied = detail?.assignments.some((p) => p.slot && p.slot >= firstSlot && p.slot <= lastSlot);
  const rangeOk =
    /^\d+$/.test(form.slotFrom || '') &&
    /^\d*$/.test(form.slotTo || '') &&
    Number.isInteger(firstSlot) &&
    Number.isInteger(lastSlot) &&
    firstSlot >= 1 &&
    lastSlot >= firstSlot &&
    lastSlot <= (pool?.capacity || 0) &&
    lastSlot - firstSlot < 100 &&
    !occupied;
  const subjectName = current?.subjectLabel || pool?.subject || 'Subject';
  const excelOnly = pool && excelThrough === pool.capacity;
  const canIssue = index?.issuanceEnabled && !pool?.frozen;
  const excel = parseExcelRows(form.excel || '');
  const chapter = detail?.books.find((b) => b.book_id === book_id && b.chapter_id === chapter_id);
  const downloadExcel = async (first: number) => {
    const file = await post('workbook', { ...poolRev, first });
    try {
      await saveWorkbook(file.filename, file.workbook);
    } finally {
      await load(pool!.id);
      setPlan(undefined);
    }
    setNotice(
      'Share one working copy. Assign each row to one designer. Use only column B as plain text in the QR generator.',
    );
  };
  const startReservation = async (mode: 'single' | 'edition') => {
    switchSection('Placements');
    setSearchPools('');
    setEdition(pool?.edition || 'v1');
    setForm(
      mode === 'single' ? { edition: pool?.edition || 'v1', capacity: String(index!.catalog.target) } : {},
    );
    setReservation(undefined);
    setCreate(mode);
  };
  const cancelReservation = async () => {
    setReservation(undefined);
    setCreate(undefined);
    setForm({});
  };
  const previewEdition = async () => {
    setReservation(undefined);
    const result: Reservation = await post('provision', { edition: edition.trim() });
    setEdition(result.edition);
    setReservation(result);
  };
  const reserveEdition = async () => {
    if (!reservation?.added) return;
    const result: Reservation = await post('provision', {
      edition: reservation.edition,
      snapshot: reservation.snapshot,
    });
    setReservation(undefined);
    await load(undefined, result.edition);
    await previewEdition();
    setNotice(
      `Reserved ${result.added.toLocaleString()} new QR codes for ${result.edition}. Existing values are unchanged.`,
    );
  };
  const downloadEdition = async () => {
    if (!reservation || reservation.added || reservation.frozen.length) return;
    const { archive, files } = await post('workbooks', {
      edition: reservation.edition,
      snapshot: reservation.snapshot,
    });
    setReservation(undefined);
    const name = [
      reservation.environment.toUpperCase(),
      reservation.edition.replace(/[^a-z0-9_-]/gi, '_'),
      'workbooks',
    ].join('-');
    try {
      await saveBundle(name, archive);
    } finally {
      await load(undefined, reservation.edition);
    }
    await cancelReservation();
    setNotice(
      `Downloaded ${files} Excel files plus the textbook agent CSV and JSON. Use the fixed payload column only.`,
    );
  };
  const mapExcel = async (learning = false) => {
    const result = await post('assignExcel', {
      ...poolRev,
      book_id,
      chapter_id,
      rows: excel.rows,
      ...(learning ? { learning: true } : {}),
    });
    await load(pool!.id);
    setForm({ book: book_id, chapter: chapter_id });
    switchSection('Placements');
    setNotice(`Mapped ${result.assignments.length} QR codes. Choose Edit placement to configure activities.`);
  };
  const filter = (value: string, k: string) => value.toLowerCase().includes((form[k] || '').toLowerCase());
  const choose = async (p?: Page) => {
    setForm((f) => ({
      book: p?.book_id || f.book,
      chapter: p?.chapter_id || f.chapter,
      title: p?.title || '',
      page: String(p?.page ?? ''),
      anchor: p?.placement_id || '',
      language: 'en',
    }));
    select(p?.id || '');
    setEdit(true);
    setPreview(undefined);
  };
  const findPrinted = async () => {
    const hit = await post('lookup', { payload: lookupValue });
    setLookupValue('');
    setSearchPools('');
    await load(hit.pool_id);
    switchSection('Placements');
    const slot = String(hit.slot).padStart(3, '0');
    const label = [hit.environment.toUpperCase(), hit.edition, hit.grade, hit.subject, slot].join(' / ');
    setForm(
      hit.placement ? { search: '/' + slot, lookupId: hit.placement } : { slotFrom: slot, slotTo: slot },
    );
    setNotice(
      label +
        (hit.placement
          ? ' · Already assigned. Edit the existing placement below.'
          : ' · Reserved only. Check the book and chapter before assigning this slot.'),
    );
  };
  const uploadExcel = async () => {
    setVideoImport(undefined);
    const file = await pickWorkbook();
    if (!file) return;
    const request = {
      workbook: file.workbook,
      revision: pool!.revision,
      ...(section === 'Map Excel rows' && chapter ? { book_id, chapter_id } : {}),
    };
    if (section !== 'Map Excel rows') setForm({});
    switchSection('Map Excel rows');
    const preview = await post('importExcel', request);
    setVideoImport({ name: file.name, request, preview });
  };
  const applyExcel = async () => {
    if (!videoImport) return;
    const result = await post('importExcel', {
      ...videoImport.request,
      snapshot: videoImport.preview.snapshot,
    });
    setVideoImport(undefined);
    await load(pool!.id);
    setForm({});
    switchSection('Placements');
    setNotice(
      `Saved ${result.drafts} video drafts. ${result.unchanged} unchanged. ${result.skipped} blank links skipped. Review each draft in SchoolIMS before publishing.`,
    );
  };
  const updateCap = (n: number, frozen: boolean) => write('capacity', { ...poolRev, capacity: n, frozen });
  const rights = (enabled: boolean) =>
    write('entitlement', {
      ...poolRev,
      book_id,
      school_id: Number(form.school),
      class_id: form.class,
      enabled,
    });
  const grant = (enabled: boolean) => write('grant', { ...poolRev, book_id, actor_id: form.actor, enabled });
  const verify = async (r: Release) => {
    const result = await post('reconcile', {
      release_id: r.id,
      manifest_hash: r.manifest_hash,
      pdf_hash: r.pdf_hash,
      ...(r.print_date ? { final_pdf_hash: form['final-' + r.id] } : {}),
    });
    setNotice(
      result.approved
        ? 'The supplied final PDF hash matches the approved registry snapshot.'
        : 'Snapshot matches. Print approval is still blocked.',
    );
  };
  const editor = pool && detail && (
    <View style={card}>
      {scanning && page && (
        <View style={row}>
          {text(page.book_id + ' / ' + page.chapter_id + (page.page ? ' · p. ' + page.page : ''))}
          {btn(metaOpen ? 'Close details' : 'Page details', async () => showMeta(!metaOpen), false, dirty)}
        </View>
      )}
      {scanning &&
        page &&
        detail.hasBookAccess === false &&
        text(
          'No class has access to this book yet. Open SmartQR → Access and grant the intended school and class.',
        )}
      {(!scanning || metaOpen) && (
        <>
          {title(page ? page.label : 'Claim a placement')}
          {text('Save the placement ID in the editable book first. Never copy an ID to a different concept.')}
          {!page ? (
            <View style={row}>
              {input('book', 'Book ID')}
              {input('chapter', 'Chapter ID')}
              {input('anchor', 'Placement ID')}
              {input('concept', 'Concept ID')}
            </View>
          ) : (
            text(page.book_id + ' · ' + page.chapter_id + ' · ' + page.placement_id)
          )}
          <View style={row}>
            {input('title', 'Editorial title')}
            {input('page', 'Provisional page')}
          </View>
          <View style={row}>
            {btn(
              page ? 'Save metadata' : 'Claim slot',
              () =>
                page
                  ? write('metadata', { ...ref, ...meta })
                  : write('claim', {
                      placements: [
                        {
                          placement_id: form.anchor,
                          concept_id: form.concept || form.anchor,
                          book_id,
                          chapter_id,
                          ...meta,
                        },
                      ],
                    }),
              true,
              !meta.title || !form.anchor || !book_id || !chapter_id,
            )}
            {!scanning && btn('Back to placements', async () => switchSection('Placements'))}
            {scanning &&
              btn('Cancel details', async () => {
                showMeta(false);
                markDirty(false);
                await choose(page);
              })}
          </View>
        </>
      )}
      {(!scanning || !metaOpen) && (
        <>
          {page && page.slot && !page.destination && (
            <View style={row}>
              {btn(
                subjectName + ' lesson builder',
                async () => set('activity', 'lesson'),
                learning,
                scanning && dirty,
              )}
              {btn(
                'Video lesson',
                async () => set('activity', 'video'),
                !reading && !learning,
                scanning && dirty,
              )}
              {pool.subject === 'eng' &&
                btn('Fluency Improver', async () => set('activity', 'reading'), reading, scanning && dirty)}
            </View>
          )}
          {page?.expansion && (
            <>
              {text(
                'Keep this printed QR and its scanner-only access. Start with the current draft or published activity. Students keep the published version until the new lesson is reviewed and published.',
              )}
              {expanding
                ? btn('Back to standalone editor', async () => set('activity', ''), false, scanning && dirty)
                : btn(
                    'Add activities to this QR',
                    async () => {
                      setPreview(undefined);
                      set('activity', 'expand');
                    },
                    true,
                    scanning && dirty,
                  )}
            </>
          )}
          {page &&
            !learning &&
            page.destination === 'VIDEO_LESSON' &&
            (page.draft?.provider || page.published_provider) === 'private_drm' &&
            text(
              'Private DRM playback stays in the protected video editor. It cannot be copied into a lesson.',
            )}
          {page && reading && (
            <>
              {title('Fluency Improver · Read with Nexy')}
              {text(
                `${page.media_state} · published v${page.version ?? '—'} · draft v${page.draft?.version ?? '—'}`,
              )}
              {!source ? (
                text('No matching English source. Check the edition, book, chapter and placement ID.')
              ) : (
                <>
                  <View style={row}>
                    {page.readingSources?.map((s) => (
                      <View key={s.anchor}>
                        {btn(
                          s.chapter + ' · ' + s.locator,
                          async () => set('passage', s.anchor),
                          s === source,
                        )}
                      </View>
                    ))}
                  </View>
                  {text(`${source.anchor} · source v${source.revision} · ${source.mode} · ${source.goal}`)}
                  {text(
                    source.narration
                      ? source.narration.licence + ' · ' + source.narration.sha256
                      : 'Installed offline voice or read together',
                  )}
                  <View style={row}>
                    {field('First phrase', String(form.first ?? from + 1), (v) => set('first', v))}
                    {field('Last phrase', String(form.last ?? to), (v) => set('last', v))}
                  </View>
                  {source.units.map((u, i) => (
                    <View key={i}>{text(`${i + 1} · ${u.turn} · ${u.text}`)}</View>
                  ))}
                  <View style={[row, { alignItems: 'flex-start' }]}>
                    <View style={{ flex: 1, minWidth: 230, gap: 10 }}>
                      {title('Printed excerpt')}
                      {text(excerpt)}
                    </View>
                    <View style={{ flex: 1, minWidth: 230, gap: 10 }}>
                      {title('App preview')}
                      {field('Exact app text', appText, (v) => set('excerpt', v), true)}
                    </View>
                  </View>
                  {!match &&
                    text(
                      'Check the phrase range, punctuation, spaces and line breaks. Include a child turn.',
                    )}
                  {saved &&
                    !currentDraft &&
                    text('The saved draft differs from this preview. Save and review a new revision.')}
                  {btn(
                    'Confirm text and turns · save draft',
                    () =>
                      write('readingDraft', {
                        ...ref,
                        selection: {
                          anchor: source.anchor,
                          sourceHash: source.sourceHash,
                          from,
                          to,
                          excerpt: appText,
                          reviewed: true,
                        },
                      }),
                    true,
                    !match,
                  )}
                </>
              )}
              <View style={row}>
                {input('reason', 'Change ticket')}
                {btn(
                  'Approve reading',
                  () => write('readingApprove', decision),
                  false,
                  !currentDraft || !form.reason,
                )}
                {btn(
                  'Publish reading',
                  () => write('readingPublish', decision),
                  true,
                  !currentDraft || !form.reason,
                )}
                {btn('Disable', () => write('disable', decision), false, !form.reason)}
              </View>
              {title('Reading history')}
              {detail.history
                .filter((h) => h.change.id === page.id && h.action.startsWith('reading'))
                .map((h, i) => (
                  <View style={row} key={i}>
                    {text(h.action + ' · v' + h.change.version + ' · ' + h.created_at)}
                    {h.action === 'readingPublish' &&
                      btn(
                        'Restore v' + h.change.version + ' as draft',
                        () => write('readingRestore', { ...decision, version: h.change.version }),
                        false,
                        !form.reason,
                      )}
                  </View>
                ))}
            </>
          )}
          {page && learning && (
            <LessonBuilder
              key={page.id + '-' + page.revision + '-' + pool.revision}
              page={expanding ? { ...page, draft: undefined, lesson: page.expansion } : page}
              expanding={expanding}
              pendingExpansion={pendingExpansion}
              scanned={scanning}
              canPublishNow={
                scanning &&
                located?.canPublish &&
                page.destination === 'LEARNING_ACTIVITY' &&
                page.media_state !== 'disabled'
              }
              onDirty={scanning ? markDirty : undefined}
              pages={detail.assignments}
              subject={subjectName}
              starters={detail.starters || []}
              templates={detail.templates || []}
              history={detail.history}
              poolRevision={pool.revision}
              btn={btn}
              field={field}
              title={title}
              text={text}
              reload={() => load(pool.id)}
              review={(data) => post('review', data)}
              save={async (op, data) => {
                const result = await post(op, data);
                if (op === 'lessonCancelExpansion') set('activity', '');
                if (scanning) {
                  const publishing = op === 'lessonSavePublish' || op === 'lessonPublish';
                  let fresh: Page | undefined;
                  try {
                    fresh = await scanLookup(scanned.current);
                  } catch {
                    throw Error(
                      'The server saved this change but the page could not be reloaded. Scan again to verify the current version.',
                    );
                  }
                  if (publishing && (fresh?.media_state !== 'published' || fresh.version !== result.version))
                    throw Error('The live version changed. Scan again to check what learners will see.');
                  markDirty(false);
                  setPreview(undefined);
                  setNotice(
                    publishing
                      ? 'Version ' +
                          result.version +
                          (detail.hasBookAccess === false
                            ? ' published. Grant book access before scanning in SchoolIMS.'
                            : ' is live. Scan this page again in SchoolIMS.')
                      : op === 'disable'
                        ? 'Lesson disabled.'
                        : op === 'lessonCancelExpansion'
                          ? 'Expansion cancelled.'
                          : 'Draft saved. ' +
                            (fresh?.version
                              ? 'SchoolIMS still shows the last published version.'
                              : 'Publish when ready for the first scan.'),
                  );
                  return;
                }
                await load(pool.id);
                setPreview(undefined);
                setNotice(
                  op === 'lessonPublish'
                    ? scannerLesson
                      ? 'Published on the same QR. Scanner-only access is unchanged.'
                      : 'Published. Both Scan Book and E-Content now use this version.'
                    : 'Saved. The latest registry is shown below.',
                );
              }}
            />
          )}
          {page && !reading && !learning && (
            <>
              {title('Lesson video')}
              {text(
                `${page.media_state} · current v${page.version ?? '—'} ${providerLabel(page.published_provider)} · draft v${page.draft?.version ?? '—'} ${providerLabel(page.draft?.provider)}`,
              )}
              <View style={row}>
                {btn('Video link', async () => set('sourceMode', 'link'), form.sourceMode !== 'drm')}
                {btn('Private DRM', async () => set('sourceMode', 'drm'), form.sourceMode === 'drm')}
              </View>
              <View style={row}>
                {input('language', 'Language')}
                {input('start', 'Start seconds')}
              </View>
              {(!validTime || !validLanguage) &&
                text('Use a language such as en or te and a whole number of seconds from 0 to 86399.')}
              {form.sourceMode !== 'drm' ? (
                <>
                  {text(
                    'Paste a YouTube video or a direct HTTPS video link from any CDN. Use a stable URL that permits playback in the app.',
                  )}
                  {input('url', 'YouTube or CDN video URL')}
                  <View style={row}>
                    {['auto', 'mp4', 'hls', 'dash'].map((mode) => (
                      <View key={mode}>
                        {btn(
                          mode === 'auto' ? 'Auto' : mode === 'mp4' ? 'Direct file' : mode.toUpperCase(),
                          async () => set('format', mode),
                          mode === format,
                        )}
                      </View>
                    ))}
                  </View>
                  {url && !linkType ? (
                    <Text style={{ color: c.error }}>
                      Invalid video URL. For YouTube choose Auto and paste a single video link.
                    </Text>
                  ) : (
                    linkType && text('Detected · ' + linkType)
                  )}
                  {text(
                    'SchoolIMS requires a scan. The host may also allow playback outside the app. Signed links stop working when they expire.',
                  )}
                  {!index?.linksConfigured &&
                    text('Configure the media encryption key on the SchoolIMS API to save links.')}
                  {btn(
                    'Save video draft',
                    saveLink,
                    true,
                    !index?.linksConfigured || !linkType || !validTime || !validLanguage,
                  )}
                </>
              ) : (
                <>
                  {text('Use a private master with verified rights and a compatible licence service.')}
                  {input('intake', 'Signed packaging envelope JSON', true)}
                  {btn(
                    'Record upload status',
                    () => write('ingest', JSON.parse(form.intake)),
                    false,
                    !form.intake,
                  )}
                  {detail.assets
                    .filter((a) => a.book_id === page.book_id && a.delivery === 'private_drm')
                    .map((a) => (
                      <View key={a.source_id}>
                        {text(
                          a.title +
                            ' · ' +
                            a.state +
                            ' · rights until ' +
                            a.rights_until +
                            (a.public_copy ? ' · public copy flagged' : ''),
                        )}
                        {btn(
                          'Select ' + a.title,
                          async () => set('source', a.source_id),
                          false,
                          a.public_copy || a.state !== 'ready',
                        )}
                      </View>
                    ))}
                  <View style={row}>
                    {input('source', 'Private source UUID')}
                    {input('evidence', 'Evidence SHA-256')}
                  </View>
                  {validation && (
                    <Text style={{ color: c.error }}>
                      This source is incompatible. Select a private DRM asset.
                    </Text>
                  )}
                  {btn(
                    'Propose replacement',
                    () =>
                      write('propose', {
                        ...ref,
                        source_id: form.source,
                        language: form.language,
                        start: Number(form.start || 0),
                        evidence_hash: form.evidence,
                      }),
                    true,
                    !validLanguage ||
                      !validTime ||
                      !uuid.test(form.source) ||
                      !/^[a-f0-9]{64}$/.test(form.evidence),
                  )}
                </>
              )}
              {title('Review and publish')}
              {page.draft && !draftReady && text('Playback is unavailable for this draft’s provider.')}
              <View style={row}>
                {input('reviewer', 'Reviewer user ID')}
                {input('school', 'Reviewer school ID')}
                {btn(
                  'Request review QR',
                  async () =>
                    setPreview(
                      await post('review', {
                        ...ref,
                        reviewer: form.reviewer,
                        school_id: Number(form.school),
                      }),
                    ),
                  false,
                  !draftReady || !page.draft || !uuid.test(form.reviewer) || !form.school,
                )}
              </View>
              {preview && <SmartPreview key={preview.expires_at} {...preview} />}
              <View style={row}>
                {input('reason', 'Change ticket')}
                {input('version', 'Prior version')}
                {btn(
                  'Restore as draft',
                  () => write('restore', { ...decision, version: Number(form.version) }),
                  false,
                  !form.reason || !form.version,
                )}
                {btn(
                  'Publish reviewed draft',
                  () => write('publish', decision),
                  true,
                  !draftReady || !page.draft || !form.reason,
                )}
                {btn('Disable', () => write('disable', decision), false, !form.reason)}
              </View>
            </>
          )}
        </>
      )}
    </View>
  );
  if (scanning) {
    const slot = located?.slot;
    const reset = () => {
      scanned.current = '';
      locate(undefined);
      setIndex(undefined);
      setDetail(undefined);
      select('');
      setEdit(false);
      setForm({});
      setNotice('');
      setError('');
      setPreview(undefined);
      markDirty(false);
      addChapter(false);
      confirmChapter(false);
      showMeta(false);
      keys.current.clear();
    };
    const idOk = (v: string) => /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,99}$/.test(v);
    return (
      <BookScanSheet
        label={
          pool && slot
            ? [
                index?.environment.toUpperCase(),
                pool.edition,
                pool.grade,
                pool.subject,
                String(slot).padStart(3, '0'),
              ].join(' · ')
            : undefined
        }
        title={page ? page.lesson?.title || page.title : 'Assign this QR'}
        busy={busy}
        dirty={dirty}
        notice={notice}
        error={error}
        reset={reset}
        onRead={(value) =>
          run(async () => {
            await scanLookup(value, true);
          })
        }
      >
        {page
          ? editor
          : pool &&
            detail &&
            slot && (
              <View style={card}>
                {title('Choose the printed chapter')}
                {text(
                  'This code is reserved. Check the page before assigning it. The book and chapter are permanent.',
                )}
                {!canIssue &&
                  text('Assignments are paused for this pool. Check issuance and playback in SmartQR.')}
                {detail.books.map((b) => (
                  <View key={b.book_id + '/' + b.chapter_id}>
                    {btn(
                      b.book_id + ' / ' + b.chapter_id,
                      async () => {
                        setForm({ book: b.book_id, chapter: b.chapter_id });
                        addChapter(false);
                        confirmChapter(false);
                      },
                      b === chapter,
                    )}
                  </View>
                ))}
                {canIssue &&
                  !registering &&
                  btn('Register a chapter', async () => {
                    addChapter(true);
                    confirmChapter(false);
                    setForm({});
                  })}
                {registering && (
                  <>
                    {input('book', 'Book ID')}
                    {input('chapter', 'Chapter ID')}
                    {btn(
                      'Register chapter',
                      async () => {
                        await post('register', { ...poolRev, book_id, chapter_id });
                        await load(pool.id);
                        setForm({ book: book_id, chapter: chapter_id });
                        addChapter(false);
                        setNotice('Chapter registered. Confirm the printed page before assigning.');
                      },
                      true,
                      !idOk(book_id) || !idOk(chapter_id) || !!chapter,
                    )}
                  </>
                )}
                {!!chapter && !registering && (
                  <>
                    {text(
                      'Slot ' + slot + ' · ' + book_id + ' / ' + chapter_id + ' · Scan Book and E-Content',
                    )}
                    {!confirming ? (
                      btn('Assign this QR', async () => confirmChapter(true), true, !canIssue)
                    ) : (
                      <>
                        {text(
                          'Only this one code will be assigned. Learners still need book access from SmartQR → Access.',
                        )}
                        {btn(
                          'Confirm assignment',
                          async () => {
                            await post('lessonBind', {
                              ...poolRev,
                              book_id,
                              chapter_id,
                              first: slot,
                              last: slot,
                            });
                            const bound = await scanLookup(scanned.current);
                            if (!bound || bound.book_id !== book_id || bound.chapter_id !== chapter_id)
                              throw Error('Recheck the assignment by scanning again.');
                            setNotice(
                              'Page assigned. Publish a lesson to make it available to eligible learners.',
                            );
                          },
                          true,
                          !canIssue,
                        )}
                        {btn('Cancel', async () => confirmChapter(false))}
                      </>
                    )}
                  </>
                )}
              </View>
            )}
      </BookScanSheet>
    );
  }
  return (
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentContainerStyle={{
        padding: wide ? 26 : 14,
        gap: 16,
        width: '100%',
        maxWidth: 1240,
        alignSelf: 'center',
      }}
    >
      <View style={row}>
        <Text style={{ color: c.textPrimary, fontSize: 26, fontWeight: '800', flexGrow: 1 }}>
          NexMaxx SmartQR
        </Text>
        <Text
          style={{
            backgroundColor: c.primaryDim,
            color: c.primary,
            fontWeight: '700',
            padding: 10,
            borderRadius: 10,
          }}
        >
          Scan Book and E-Content · {index?.environment || 'Off'}
        </Text>
        {btn('Scan & edit a book QR', async () => router.push(scanBookRoute as never), true)}
        {btn('Refresh', async () => {
          switchSection(section);
          setReservation(undefined);
          await load(pool?.id);
        })}
        {!create &&
          btn(
            'Reserve QR codes',
            () => startReservation('single'),
            false,
            !index?.issuanceEnabled || !index.catalog,
          )}
        {!create &&
          btn(
            'All classes & subjects',
            () => startReservation('edition'),
            true,
            !index?.issuanceEnabled || !index.catalog,
          )}
      </View>
      {index &&
        !index.issuanceEnabled &&
        text('QR issuance is off. Reservations and Excel downloads are paused.')}
      {!index?.ready && text('Playback is off. Review, publication and production printing are paused.')}
      {!!error && (
        <Text accessibilityLiveRegion="assertive" style={{ color: c.error }}>
          {error}
        </Text>
      )}
      {!!notice && text(notice)}
      {create === 'edition' && catalog && (
        <View style={card}>
          {title(
            `${catalog.grades[0].label} to ${catalog.grades[catalog.grades.length - 1].label} · All subjects`,
          )}
          {text(
            `${catalog.grades.length} classes × ${catalog.subjects.length} subjects × ${catalog.target} codes per pool. Larger pools keep every code.`,
          )}
          {text(catalog.grades.map((g) => g.label).join(' · '))}
          {text(catalog.subjects.map((s) => s.label).join(' · '))}
          <View style={row}>
            {field('Print edition', edition, (value) => {
              setEdition(value);
              setReservation(undefined);
              setNotice('');
            })}
            {btn(
              'Preview edition',
              previewEdition,
              !reservation,
              !index?.issuanceEnabled || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,99}$/.test(edition.trim()),
            )}
            {btn('Close', cancelReservation)}
          </View>
          {reservation && (
            <>
              {title(
                `${reservation.environment.toUpperCase()} · ${reservation.edition} · ${reservation.total.toLocaleString()} codes after reservation`,
              )}
              {text(
                `${reservation.pools} pools · ${reservation.created} new · ${reservation.extensions.length} to extend · ${reservation.unchanged} unchanged`,
              )}
              {reservation.extensions.map((x) => (
                <View key={x.label}>{text(`${x.label} · ${x.previous} → ${x.previous + x.added}`)}</View>
              ))}
              {reservation.added > 0 ? (
                <>
                  {text('Reservations are permanent. Excel downloads are a separate step.')}
                  <View style={row}>
                    {btn(
                      `Reserve ${reservation.added.toLocaleString()} new codes`,
                      reserveEdition,
                      true,
                      !index?.issuanceEnabled,
                    )}
                  </View>
                </>
              ) : reservation.frozen.length > 0 ? (
                text(
                  'All codes are reserved. Check frozen pools under Access before downloading the ZIP. ' +
                    reservation.frozen.join(', '),
                )
              ) : (
                <>
                  {text(
                    `All pools are ready. One ZIP includes ${reservation.pools} Excel files with slots 1–${catalog.target} in each. The Textbook-agent folder contains the same fixed values in CSV and JSON. Encode only the 39-character payload. Download extra slots from individual pools.`,
                  )}
                  {text(
                    `Downloading sets aside ${reservation.newExcelHolds.toLocaleString()} more rows for Excel. Automatic claims will skip them. Keep one working copy per pool.`,
                  )}
                  {text(
                    reservation.environment === 'production'
                      ? 'Print approval is still required.'
                      : 'Test values only. Keep them out of published books.',
                  )}
                  <View style={row}>
                    {btn('Download Excel ZIP', downloadEdition, true, !index?.issuanceEnabled)}
                  </View>
                </>
              )}
            </>
          )}
        </View>
      )}
      {create === 'single' && catalog && (
        <View style={card}>
          {title('Reserve QR codes')}
          {text(
            'Choose one class and subject. Reservations are permanent. You can increase the quantity later.',
          )}
          <View style={row}>
            {catalog.grades.map((g) => (
              <View key={g.code}>
                {btn(g.label, async () => set('grade', g.code), form.grade === g.code)}
              </View>
            ))}
          </View>
          <View style={row}>
            {catalog.subjects.map((s) => (
              <View key={s.code}>
                {btn(s.label, async () => set('subject', s.code), form.subject === s.code)}
              </View>
            ))}
          </View>
          <View style={row}>
            {input('edition', 'Print edition')}
            {input('capacity', 'Number of QR codes')}
          </View>
          <View style={row}>
            {btn(
              'Reserve',
              () =>
                write('create', {
                  grade: form.grade.trim(),
                  subject: form.subject.trim(),
                  edition: form.edition.trim(),
                  capacity: cap,
                }),
              true,
              !index?.issuanceEnabled ||
                !form.grade?.trim() ||
                !form.subject?.trim() ||
                !form.edition?.trim() ||
                !Number.isInteger(cap) ||
                cap < 1 ||
                cap > 5000,
            )}
            {btn('Cancel', cancelReservation)}
          </View>
        </View>
      )}
      {!create && (
        <View style={card}>
          {allPools.length > 0 && (
            <>
              <View style={row}>
                {Array.from(grades, ([code, label]) => {
                  const first =
                    allPools.find((p) => gradeOf(p) === code && p.edition === pool?.edition) ??
                    allPools.find((p) => gradeOf(p) === code);
                  if (!first) return null;
                  return (
                    <View key={code}>
                      {btn(
                        label,
                        async () => {
                          setSearchPools('');
                          await load(first.id);
                        },
                        !query && !!current && gradeOf(current) === code,
                      )}
                    </View>
                  );
                })}
              </View>
              {field('Search all classes, subjects and editions', searchPools, setSearchPools)}
              {!matches.length && text('No matching pools. Clear the search or choose a class.')}
            </>
          )}
          <View style={row}>
            {matches.map((x) => (
              <View key={x.id}>
                {btn(
                  subject(x) + ' · ' + x.used + '/' + x.capacity,
                  async () => {
                    await load(x.id);
                    setSearchPools('');
                  },
                  x.id === pool?.id,
                )}
              </View>
            ))}
          </View>
          {!index?.pools.length &&
            text('Reserve QR codes for a class, subject and edition to download their values in Excel.')}
          {showDetail && pool && detail && current && (
            <>
              <View style={row}>
                {title(subject(current))}
                {text(
                  `${detail.assignments.filter((a) => a.slot !== null).length} assigned · ${pool.capacity} reserved · revision ${pool.revision} · ${pool.frozen ? 'Allocation frozen' : 'Open'}`,
                )}
              </View>
              <View style={row}>
                {Array.from({ length: Math.ceil(pool.capacity / 5000) }, (_, i) => {
                  const first = 1 + i * 5000;
                  const last = Math.min(first + 4999, pool.capacity);
                  return (
                    <View key={first}>
                      {btn(
                        pool.capacity > 5000 ? `Download Excel ${first}–${last}` : 'Download Excel',
                        () => downloadExcel(first),
                        true,
                        !canIssue || first > excelThrough + 1,
                      )}
                    </View>
                  );
                })}
                {excelThrough > 0 &&
                  !excelOnly &&
                  pool.capacity - excelThrough <= 5000 &&
                  btn(
                    `Only new rows (${excelThrough + 1}–${pool.capacity})`,
                    () => downloadExcel(excelThrough + 1),
                    false,
                    !canIssue,
                  )}
                {excelThrough > 0 &&
                  btn(
                    'Upload Excel',
                    uploadExcel,
                    true,
                    !canIssue || !index?.linksConfigured || !detail.books.length,
                  )}
                {text(
                  index?.environment === 'production'
                    ? 'Print approval is still required.'
                    : 'Test values only. Keep them out of published books.',
                )}
              </View>
              {text(
                excelOnly
                  ? !detail.books.length
                    ? 'Register a book and chapter under Access to assign a fixed value or import video links.'
                    : !index?.linksConfigured
                      ? 'Use Assign learning activities for E-Content. To upload video links, configure encryption on the SchoolIMS API.'
                      : 'Use Assign learning activities for both Scan Book and E-Content. Excel video imports stay scanner-only. Add activities later from Edit placement.'
                  : 'Downloading sets aside the exported rows for your team. Automatic assignments will skip them.',
              )}
              <View style={row}>
                {sections
                  .filter((s) => s !== 'Map Excel rows' || excelThrough > 0)
                  .map((s) => (
                    <View key={s}>{btn(s, async () => switchSection(s), s === section)}</View>
                  ))}
              </View>
            </>
          )}
        </View>
      )}
      {!create && showDetail && pool && detail && (
        <>
          {section === 'Access' && (
            <>
              <View style={card}>
                {title('Capacity')}
                {text('Pool ID · ' + pool.id)}
                {text('Raising the quota adds permanent slots. Existing pages keep their identity.')}
                <View style={row}>
                  {input('capacity', 'New capacity')}
                  {btn(
                    'Raise capacity',
                    () => updateCap(cap, pool.frozen),
                    true,
                    !Number.isInteger(cap) || cap <= pool.capacity,
                  )}
                  {btn(pool.frozen ? 'Resume allocation' : 'Freeze allocation', () =>
                    updateCap(pool.capacity, !pool.frozen),
                  )}
                </View>
              </View>
              <View style={card}>
                {title('Book register')}
                {text('Use NexMaxx IDs when available. Register each chapter before allocating placements.')}
                <View style={row}>
                  {input('book', 'Book ID')}
                  {input('chapter', 'Chapter ID')}
                  {btn(
                    'Register chapter',
                    () => write('register', { ...poolRev, book_id, chapter_id }),
                    true,
                    !book_id || !chapter_id,
                  )}
                </View>
                {detail.books.map((b) => (
                  <View key={b.book_id + '/' + b.chapter_id}>
                    {btn(b.book_id + ' · ' + b.chapter_id, async () => {
                      set('book', b.book_id);
                      set('chapter', b.chapter_id);
                    })}
                  </View>
                ))}
                {title('Contributor access')}
                {text('The workforce account also needs the smartqr.agent permission.')}
                <View style={row}>
                  {input('actor', 'Workforce user ID')}
                  {btn('Grant book', () => grant(true), true, !book_id || !uuid.test(form.actor))}
                  {btn('Revoke book', () => grant(false), false, !book_id || !uuid.test(form.actor))}
                </View>
                {title('Learner access')}
                {text('Only actively enrolled students in this school and class can use this book.')}
                <View style={row}>
                  {input('school', 'School ID')}
                  {input('class', 'Class UUID')}
                  {btn(
                    'Allow class',
                    () => rights(true),
                    true,
                    !book_id || !form.school || !uuid.test(form.class),
                  )}
                  {btn(
                    'Revoke class',
                    () => rights(false),
                    false,
                    !book_id || !form.school || !uuid.test(form.class),
                  )}
                </View>
              </View>
              {!!index?.legacy.length && (
                <View style={card}>
                  {title('Quarantined printed links')}
                  {text(
                    'Confirm the original book and concept before binding. The existing URL stays fixed. Replace the media and review it again.',
                  )}
                  {input('concept', 'Original concept ID')}
                  {index.legacy.map((r) => (
                    <View key={r.id}>
                      {text(r.book + ' · ' + r.edition + ' · ' + r.placement_key)}
                      {btn(
                        'Bind original placement',
                        () =>
                          write('adopt', {
                            id: r.id,
                            revision: r.revision,
                            book_id,
                            chapter_id,
                            concept_id: form.concept,
                          }),
                        false,
                        !book_id || !chapter_id || !form.concept || r.edition !== pool.edition,
                      )}
                    </View>
                  ))}
                </View>
              )}
            </>
          )}
          {section === 'Map Excel rows' && videoImport && (
            <View style={card}>
              {title('Review video mappings')}
              {text(videoImport.name)}
              {text(
                `${videoImport.preview.created} new placements · ${videoImport.preview.drafts} video drafts · ${videoImport.preview.rows.length - videoImport.preview.drafts} unchanged · ${videoImport.preview.skipped} blank links skipped`,
              )}
              {text(
                'Check the book, chapter and topic for each QR. Published videos stay live until their replacements are reviewed and published.',
              )}
              {videoImport.preview.rows.some((r) => r.action === 'replace_draft') && (
                <Text style={{ color: c.error }}>
                  Saving will replace the drafts marked below. They will need a new review.
                </Text>
              )}
              <View style={row}>
                {btn('Save video drafts', applyExcel, true, !canIssue || !videoImport.preview.drafts)}
                {btn('Cancel import', async () => setVideoImport(undefined))}
              </View>
              {videoImport.preview.rows.map((r) => (
                <View key={r.slot} style={{ borderTopWidth: 1, borderColor: c.border, paddingTop: 10 }}>
                  <Text
                    style={{ color: c.textPrimary, fontWeight: '600' }}
                  >{`${String(r.slot).padStart(3, '0')} · ${r.title}`}</Text>
                  {text(
                    `Row ${r.row} · ${r.book_id} / ${r.chapter_id} · p. ${r.page ?? '—'} · ${providerLabel(r.provider)}${r.provider === 'youtube' ? '' : ' ' + r.format.toUpperCase()} · ${importActions[r.action]}`,
                  )}
                </View>
              ))}
            </View>
          )}
          {section === 'Map Excel rows' && !videoImport && (
            <View style={card}>
              {title('Map Excel rows')}
              {text(
                'Use Upload Excel above to preview all video links. Select a default chapter below for blank IDs, or fill in Chapter ID and Book ID for each row.',
              )}
              <View style={row}>
                {detail.books.map((b) => (
                  <View key={b.book_id + '/' + b.chapter_id}>
                    {btn(
                      b.book_id + ' · ' + b.chapter_id,
                      async () => {
                        set('book', chapter === b ? '' : b.book_id);
                        set('chapter', chapter === b ? '' : b.chapter_id);
                      },
                      chapter === b,
                    )}
                  </View>
                ))}
                {btn('Register a chapter', async () => switchSection('Access'))}
              </View>
              {title('Placements without video links')}
              {text('For topics only, choose one chapter and paste columns A to D. This step is optional.')}
              {input('excel', 'Paste Excel rows (slot, QR value, topic, page)', true)}
              {!!excel.error && (
                <Text accessibilityLiveRegion="assertive" style={{ color: c.error }}>
                  {excel.error}
                </Text>
              )}
              {excel.rows.length > 0 && (
                <>
                  {text(
                    `${excel.rows.length} rows for ${chapter ? book_id + ' / ' + chapter_id : 'a chapter you select above'}. Check the topics before saving.`,
                  )}
                  {excel.rows.map((r) => (
                    <View key={r.slot}>
                      {text(`${String(r.slot).padStart(3, '0')} · ${r.title} · p. ${r.page ?? '—'}`)}
                    </View>
                  ))}
                </>
              )}
              {btn(
                'Save Excel placements',
                () => mapExcel(),
                false,
                !chapter || !excel.rows.length || !canIssue,
              )}
              {btn(
                'Map as multi-activity lessons',
                () => mapExcel(true),
                true,
                !chapter || !excel.rows.length || !canIssue,
              )}
              {text(
                'Multi-activity lessons open through Scan Book and E-Content. This permanently selects the access policy for these slots.',
              )}
            </View>
          )}
          {section === 'Import' && excelOnly && (
            <View style={card}>
              {text(
                'All slots are set aside for Excel. Use Map Excel rows for those codes. Increase capacity under Access for additional automatic claims.',
              )}
              {btn('Go to Excel mapping', async () => switchSection('Map Excel rows'))}
            </View>
          )}
          {section === 'Import' && !excelOnly && (
            <View style={card}>
              {title('Bulk placements')}
              {text(
                'Save stable IDs in the source first. Import claims new placements and returns existing ones unchanged.',
              )}
              <View style={row}>
                {btn('Download template', downloadTemplate)}
                {btn('Choose CSV', async () => {
                  const file = await pickCsv();
                  if (file) set('csv', file);
                })}
              </View>
              {field('Placement CSV', csv, (v) => set('csv', v), true)}
              {plan && text(`${plan.requested} new placements · ${plan.available} slots available`)}
              <View style={row}>
                {btn('Dry run', async () => setPlan(await post('csv', { csv })))}
                {btn(
                  'Apply reviewed batch',
                  () => write('csv', { csv, snapshot: plan?.snapshot }),
                  true,
                  !plan,
                )}
              </View>
            </View>
          )}
          {section === 'Placements' && !edit && (
            <View style={card}>
              <View style={row}>
                {field('Printed QR value (39 characters)', lookupValue, setLookupValue)}
                {btn('Find printed QR', findPrinted, false, !printedEnvironment || differentEnvironment)}
              </View>
              {text(
                differentEnvironment
                  ? printedEnvironment === 'production'
                    ? 'Production prefix. Open the production registry to verify this value.'
                    : 'This is a ' + printedEnvironment + ' code. Keep it out of production books.'
                  : lookupValue && !printedEnvironment
                    ? 'Use the exact 39-character value from column B. Do not change the prefix or add spaces.'
                    : 'Paste the exact value from column B or a decoded symbol. Lookup does not assign or change the QR.',
              )}
              <View style={row}>
                {field('Book, title or page', form.search || '', (search) =>
                  setForm((f) => ({ ...f, search, lookupId: '' })),
                )}
                {input('contributor', 'Contributor ID')}
                {input('status', 'Media status')}
                {!excelOnly && btn('Assign placement', () => choose(), true, pool.frozen)}
              </View>
              {detail.assignments.filter((x) => x.slot).length < pool.capacity && (
                <View style={card}>
                  {title(subjectName + ' · Assign fixed QR values')}
                  {text(
                    'Select a registered chapter and the exact slot numbers from the textbook file. One slot or a range of up to 100 can be assigned. The book and chapter are permanent.',
                  )}
                  {!detail.books.length && btn('Register chapter', async () => switchSection('Access'))}
                  <View style={row}>
                    {detail.books.map((b) => (
                      <View key={b.book_id + '/' + b.chapter_id}>
                        {btn(
                          b.book_id + ' / ' + b.chapter_id,
                          async () => {
                            set('book', b.book_id);
                            set('chapter', b.chapter_id);
                          },
                          chapter === b,
                        )}
                      </View>
                    ))}
                  </View>
                  <View style={row}>
                    {input('slotFrom', 'First slot')}
                    {input('slotTo', 'Last slot (optional)')}
                    {pool.capacity >= 100 &&
                      !detail.assignments.some((p) => p.slot && p.slot <= 100) &&
                      btn('Select 001–100', async () => {
                        set('slotFrom', '001');
                        set('slotTo', '100');
                      })}
                  </View>
                  {!!form.slotFrom &&
                    !rangeOk &&
                    text(
                      occupied
                        ? 'At least one slot is assigned. Select a free range.'
                        : 'Use whole slot numbers within the pool, up to 100 at once.',
                    )}
                  {rangeOk &&
                    !!chapter &&
                    text(
                      subjectName +
                        ' · ' +
                        book_id +
                        ' / ' +
                        chapter_id +
                        ' · ' +
                        (lastSlot - firstSlot + 1) +
                        ' fixed values for Scan Book and E-Content',
                    )}
                  {btn(
                    'Assign learning activities',
                    async () => {
                      await write('lessonBind', {
                        ...poolRev,
                        book_id,
                        chapter_id,
                        first: firstSlot,
                        last: lastSlot,
                      });
                      set('slotFrom', '');
                      set('slotTo', '');
                    },
                    true,
                    !rangeOk || !canIssue || !chapter,
                  )}
                </View>
              )}
              {!detail.assignments.length &&
                text(
                  excelThrough
                    ? 'Assign fixed values above, or use Map Excel rows to include topics and page numbers.'
                    : 'Download Excel to share the codes now, or register a chapter under Access to assign placements automatically.',
                )}
              {detail.assignments
                .filter(
                  (x) =>
                    (form.lookupId
                      ? x.id === form.lookupId
                      : filter([x.title, x.label, x.book_id, x.page, x.placement_id].join(' '), 'search')) &&
                    filter(x.contributor, 'contributor') &&
                    filter(x.media_state, 'status'),
                )
                .map((x) => (
                  <View
                    key={x.id}
                    style={[row, { borderTopWidth: 1, borderColor: c.border, paddingTop: 12 }]}
                  >
                    <View style={{ flexGrow: 1, gap: 4 }}>
                      {title(x.lesson?.title || x.title)}
                      {text(
                        `${x.label} · ${x.book_id} · p. ${x.page ?? '—'} · ${x.media_state} ${x.scannerOrigin ? 'Scan only · activities' : x.destination === 'LEARNING_ACTIVITY' ? 'E-Content' : x.destination === 'ENGLISH_FLUENCY' ? 'Read with Nexy' : providerLabel(x.published_provider)}${x.draft ? ' · draft v' + x.draft.version + ' ' + providerLabel(x.draft.provider) : ''}`,
                      )}
                    </View>
                    {btn('Edit placement', () => choose(x))}
                  </View>
                ))}
            </View>
          )}
          {section === 'Placements' && edit && editor}
          {section === 'Print' && (
            <View style={card}>
              {title('Book exports')}
              {text(
                'One book per archive. Verify the manifest, final PDF, pagination and physical paper before release.',
              )}
              {detail.assignments.some((p) => p.destination === 'LEARNING_ACTIVITY') &&
                text(
                  'Lesson exports include SVG and PNG files, a contact sheet, an Excel tracker and published artwork. Test inventory cannot be printed in books.',
                )}
              {index?.environment === 'production' && (
                <View style={row}>
                  {input('reason', 'Page map approval ticket')}
                  {btn(
                    'Approve placement map',
                    () => write('approveMap', { ...poolRev, book_id, reason: form.reason }),
                    false,
                    !form.reason || !book_id,
                  )}
                </View>
              )}
              <View style={row}>
                {input('book', 'Book ID')}
                {[false, true].map((plain) => (
                  <View key={String(plain)}>
                    {btn(
                      plain ? 'Export plain' : 'Export branded',
                      async () => {
                        const result = await post('export', { ...poolRev, book_id, plain });
                        await saveBundle(result.release_id, result.archive);
                        await load(pool.id);
                      },
                      !plain,
                      !book_id || (!index?.ready && index?.environment === 'production'),
                    )}
                  </View>
                ))}
              </View>
              {btn('Download placement CSV', () => save('placements.csv', detail.csv))}
              {detail.releases.map((r) => (
                <View key={r.id} style={{ gap: 6 }}>
                  {title(r.book_id + ' · revision ' + r.revision)}
                  {text(r.id + ' · ' + (r.print_date || 'Unapproved'))}
                  {text('Manifest SHA-256 · ' + r.manifest_hash)}
                  {text('Symbols PDF SHA-256 · ' + r.pdf_hash)}
                  {r.print_date && input('final-' + r.id, 'SHA-256 from the final book PDF')}
                  {btn(
                    'Reconcile',
                    () => verify(r),
                    false,
                    !!r.print_date && !/^[0-9a-f]{64}$/.test(form['final-' + r.id]),
                  )}
                </View>
              ))}
              {index?.environment === 'production' && (
                <>
                  {input('approval', 'Signed print evidence JSON', true)}
                  {btn(
                    'Approve verified release',
                    () => write('approve', JSON.parse(form.approval)),
                    false,
                    !index.ready || !form.approval,
                  )}
                </>
              )}
            </View>
          )}
          {section === 'History' && (
            <View style={card}>
              {title('Audit history')}
              {detail.history.map((h, i) => (
                <View key={i}>
                  {text(h.created_at + ' · ' + h.actor_id)}
                  {title(h.action)}
                  {text(JSON.stringify(h.change))}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </ScrollView>
  );
}
