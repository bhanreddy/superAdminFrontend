import React, { useEffect, useRef, useState } from 'react';
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowDown, ArrowRight, ArrowUpRight, BookOpen, Check, ChevronDown, ClipboardList, Copy,
  Layers3, ListChecks, MessageCircle, MonitorPlay, NotebookPen, RotateCcw,
} from 'lucide-react-native';
import { useTheme } from '../../../contexts/ThemeContext';
import { useFingerprint } from '../../../contexts/FingerprintContext';
import {
  audienceQuestion, nextActionGuide, objections, outreachScripts, schoolSalesTracks, switchReview,
  type PlaybookLanguage, type SalesTrackId,
} from '../../../content/schoolSalesPlaybook';
import { chapterCoaching } from '../../../content/schoolPitchCoaching';
import SchoolPresentation from './SchoolPresentation';
import { coverPhotos, PlaybookReveal, trackColors } from './visuals';

const palettes = {
  light: { text: '#1A2C25', muted: '#50645B', edge: '#D8E0D8', surface: '#FFFFFF', soft: '#F1F4EF', selected: '#DDECE3', action: '#245941' },
  dark: { text: '#F3F4EC', muted: '#B4C5BC', edge: '#334940', surface: '#1B2B25', soft: '#24372E', selected: '#29463A', action: '#BAE4CE' },
};
type Palette = typeof palettes.light;
const serifFont = Platform.select({ web: 'Georgia, serif', ios: 'Georgia', android: 'serif' });
const trackIds = ['first', 'existing'] as const;
const prepTabs = [
  { id: 'plan', label: 'Visit plan', icon: ClipboardList },
  { id: 'scripts', label: 'Talk tracks', icon: MessageCircle },
  { id: 'chapters', label: 'Chapter coaching', icon: BookOpen },
  { id: 'followUp', label: 'Follow-up', icon: ListChecks },
] as const;
type PrepTab = typeof prepTabs[number]['id'];

function LanguageToggle({ language, onChange, ui }: {
  language: PlaybookLanguage; onChange: (language: PlaybookLanguage) => void; ui: Palette;
}) {
  return (
    <View style={[styles.language, { backgroundColor: ui.soft, borderColor: ui.edge }]}>
      {(['en', 'te'] as const).map((item) => (
        <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: language === item }}
          onPress={() => onChange(item)} style={[styles.languageItem, language === item && { backgroundColor: ui.surface }]}>
          <Text style={[styles.smallStrong, { color: language === item ? ui.action : ui.muted }]}>{item === 'en' ? 'English' : 'తెలుగు'}</Text>
        </Pressable>
      ))}
    </View>
  );
}

function Detail({ title, children, ui }: { title: string; children: React.ReactNode; ui: Palette }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={[styles.detail, { borderColor: ui.edge }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded((value) => !value)}
        style={({ pressed }) => [styles.detailButton, pressed && styles.pressed]}>
        <Text style={[styles.smallStrong, { color: ui.text, flex: 1 }]}>{title}</Text>
        <ChevronDown size={17} color={ui.action} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} />
      </Pressable>
      {expanded && <View style={styles.detailBody}>{children}</View>}
    </View>
  );
}

function VisitPreparation({ trackId, tab, language, onLanguageChange, ui }: {
  trackId: SalesTrackId; tab: PrepTab; language: PlaybookLanguage;
  onLanguageChange: (language: PlaybookLanguage) => void; ui: Palette;
}) {
  const [notice, setNotice] = useState('');
  const track = schoolSalesTracks[trackId];
  const body = [styles.body, { color: ui.muted }];
  const small = [styles.smallStrong, { color: ui.text }];

  const copy = async (value: string, label: string) => {
    try {
      setNotice(await Clipboard.setStringAsync(value) ? `${label} copied.` : 'Clipboard unavailable. You can select and copy the script.');
    } catch {
      setNotice('Clipboard unavailable. You can select and copy the script.');
    }
  };

  const script = (label: string, value: string) => (
    <View key={label} style={[styles.script, { backgroundColor: ui.soft, borderColor: ui.edge }]}>
      <View style={styles.scriptHeader}>
        <Text style={[small, { flex: 1 }]}>{label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`Copy ${label.toLowerCase()}`} onPress={() => copy(value, label)}
          style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}>
          <Copy size={16} color={ui.action} />
        </Pressable>
      </View>
      <Text selectable style={body}>{value}</Text>
    </View>
  );

  if (tab === 'plan') return <>
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text }]}>Run the meeting</Text>
    <Text style={body}>{track.outcome}</Text>
    <View style={styles.timeline}>
      {track.agenda.map((step) => (
        <View key={step.title} style={[styles.agendaRow, { borderColor: ui.edge }]}>
          <View style={[styles.duration, { backgroundColor: ui.selected }]}>
            <Text style={[styles.smallStrong, { color: ui.action }]}>{step.time}</Text>
          </View>
          <View style={styles.agendaCopy}>
            <Text style={small}>{step.title}</Text>
            <Text style={body}>{step.detail}</Text>
          </View>
        </View>
      ))}
    </View>
    <View style={[styles.callout, { backgroundColor: ui.soft }]}>
      <Text style={small}>Who should be in the room?</Text>
      <Text style={body}>The owner or correspondent approves. The principal helps choose the workflow and timing. The office user tries it, and the fee owner verifies balances if fees are in scope.</Text>
    </View>
  </>;

  if (tab === 'chapters') return <>
    <View style={styles.scriptHeader}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text, flex: 1 }]}>Chapter coaching</Text>
      <LanguageToggle language={language} onChange={onLanguageChange} ui={ui} />
    </View>
    <View style={styles.detailList}>
      {chapterCoaching(trackId).map(({ slide, purpose, opener, show, observe, transition }, index) => (
        <Detail key={slide.id} title={`${index + 1}. ${slide.title[language]}`} ui={ui}>
          <Text style={small}>{purpose}</Text>
          {script('Opening question', opener[language])}
          <Text style={small}>Demonstrate</Text><Text style={body}>{show}</Text>
          <Text style={small}>What to observe</Text><Text style={body}>{observe}</Text>
          <Text style={small}>Move the conversation forward</Text><Text style={body}>{transition}</Text>
        </Detail>
      ))}
    </View>
  </>;

  if (tab === 'followUp') return <>
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text }]}>Turn the demo into a decision</Text>
    <Text style={body}>{track.followUp}</Text>
    <View style={styles.detailList}>
      {(trackId === 'existing' ? [switchReview, ...nextActionGuide] : nextActionGuide).map((item) => (
        <Detail title={item.title} ui={ui} key={item.title}><Text style={body}>{item.body}</Text></Detail>
      ))}
    </View>
  </>;

  return <>
    <View style={styles.scriptHeader}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text, flex: 1 }]}>What to say</Text>
      <LanguageToggle language={language} onChange={onLanguageChange} ui={ui} />
    </View>
    <Text style={body}>Use the school’s preferred language. Ask permission before sending a WhatsApp follow-up.</Text>
    {notice !== '' && <Text accessibilityLiveRegion="polite" style={[styles.smallStrong, { color: ui.action }]}>{notice}</Text>}
    {script('First-call routing question', audienceQuestion[language])}
    {track.scripts.map(({ label, copy: value }) => script(label, value[language]))}
    <Detail title="Outreach and WhatsApp scripts" ui={ui}>
      {outreachScripts.map(({ label, copy: value }) => script(label, value[language]))}
    </Detail>
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text, marginTop: 7 }]}>Handle objections</Text>
    {objections.filter((item) => !item.track || item.track === trackId).map((item) => (
      <Detail key={item.question} title={item.question} ui={ui}>
        <Text selectable style={small}>{item.response[language]}</Text>
        <Text style={body}>{item.action}</Text>
      </Detail>
    ))}
  </>;
}

export default function MeetingPlaybook({ onOpenGuide }: { onOpenGuide: () => void }) {
  const { isDark, reducedMotion } = useTheme();
  const { locked, covered } = useFingerprint();
  const privacyLocked = locked || covered;
  const ui = isDark ? palettes.dark : palettes.light;
  const { width: windowWidth } = useWindowDimensions();
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const width = measuredWidth || windowWidth;
  const compact = width < 580;
  const stacked = width < 800;
  const [trackId, setTrackId] = useState<SalesTrackId>('first');
  const [tab, setTab] = useState<PrepTab>('plan');
  const [checks, setChecks] = useState<Record<SalesTrackId, number[]>>({ first: [], existing: [] });
  const [language, setLanguage] = useState<PlaybookLanguage>('te');
  const [presenting, setPresenting] = useState(false);
  const scroll = useRef<ScrollView>(null);
  const prepOffset = useRef(0);
  const track = schoolSalesTracks[trackId];
  const photo = coverPhotos[trackId];
  const palette = trackColors[trackId];
  const checked = checks[trackId];
  const progress = checked.length / track.checks.length;
  const card = { backgroundColor: ui.surface, borderColor: ui.edge };

  useEffect(() => {
    if (privacyLocked) setPresenting(false);
  }, [privacyLocked]);

  const toggleCheck = (index: number) => {
    setChecks((previous) => {
      const current = previous[trackId];
      return { ...previous, [trackId]: current.includes(index) ? current.filter((item) => item !== index) : [...current, index] };
    });
  };

  return (
    <>
      <ScrollView ref={scroll} style={styles.root} contentContainerStyle={styles.scroll}
        onLayout={(event) => setMeasuredWidth(event.nativeEvent.layout.width)}>
        <View style={[styles.workspace, compact && styles.compactWorkspace]}>
          <View style={styles.pageHeader}>
            <View style={styles.pageCopy}>
              <Text style={[styles.pageLabel, { color: ui.action }]}>SchoolIMS Sales</Text>
              <Text accessibilityRole="header" style={[styles.pageTitle, { color: ui.text, fontSize: compact ? 31 : 41 }]}>Sales Playbook</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onOpenGuide}
              style={({ pressed }) => [styles.guideButton, card, pressed && styles.pressed]}>
              <BookOpen size={17} color={ui.action} />
              <Text style={[styles.smallStrong, { color: ui.text }]}>Field guide</Text>
              {!compact && <ArrowUpRight size={15} color={ui.muted} />}
            </Pressable>
          </View>
          <View style={styles.audience}>
            <Text style={[styles.sectionLabel, { color: ui.muted }]}>Choose the school’s current setup</Text>
            <View style={[styles.trackRow, compact && styles.trackStacked]}>
              {trackIds.map((id) => {
                const item = schoolSalesTracks[id];
                const active = id === trackId;
                const Icon = id === 'first' ? NotebookPen : Layers3;
                return (
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} key={id}
                    onPress={() => {
                      if (id !== trackId) { setTrackId(id); setTab('plan'); }
                    }}
                    style={({ pressed }) => [styles.trackButton, card, !compact && styles.trackColumn,
                      active && { borderColor: ui.action, backgroundColor: ui.selected }, pressed && styles.pressed]}>
                    <View style={[styles.trackIcon, { backgroundColor: active ? ui.surface : ui.soft }]}>
                      <Icon size={19} color={ui.action} strokeWidth={1.8} />
                    </View>
                    <View style={styles.trackCopy}>
                      <Text style={[styles.trackLabel, { color: ui.text }]}>{item.label}</Text>
                      <Text style={[styles.trackDetail, { color: ui.muted }]}>{item.context}</Text>
                    </View>
                    <View style={[styles.trackIndicator, { borderColor: active ? ui.action : ui.edge }]}>
                      {active && <View style={[styles.trackDot, { backgroundColor: ui.action }]} />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <PlaybookReveal key={trackId} reducedMotion={reducedMotion}>
            <View style={[styles.hero, { backgroundColor: palette.deep }, stacked && styles.stackedHero]}>
              <View style={[styles.heroCopy, stacked && { width: '100%' }, compact && styles.compactHeroCopy]}>
                <Text style={[styles.heroLabel, { color: palette.accent }]}>{track.duration}</Text>
                <Text accessibilityRole="header" style={[styles.heroTitle, {
                  fontSize: compact ? 39 : width > 1120 ? 63 : 51,
                }]}>{track.headline}</Text>
                <Text style={styles.heroIntro}>{track.intro}</Text>
                <View style={styles.heroActions}>
                  <Pressable accessibilityRole="button" onPress={() => setPresenting(true)}
                    style={({ pressed }) => [styles.heroButton, { backgroundColor: palette.accent }, pressed && styles.pressed]}>
                    <MonitorPlay size={17} color={palette.ink} />
                    <Text style={[styles.heroButtonText, { color: palette.ink }]}>Present to a school</Text>
                    <ArrowRight size={16} color={palette.ink} />
                  </Pressable>
                  <Pressable accessibilityRole="button" onPress={() => scroll.current?.scrollTo({ y: prepOffset.current, animated: !reducedMotion })}
                    style={({ pressed }) => [styles.heroButton, styles.heroSecondary, pressed && styles.pressed]}>
                    <Text style={styles.heroButtonText}>Prepare for a visit</Text><ArrowDown size={15} color="#FFFAED" />
                  </Pressable>
                </View>
              </View>
              <View style={[styles.heroMedia, stacked && { width: '100%', minHeight: compact ? 179 : 260 }]}>
                <Image source={photo.source} accessibilityLabel={photo.description} resizeMode="cover" style={styles.heroPhoto} />
              </View>
            </View>
          </PlaybookReveal>

          <View style={styles.preparation} onLayout={(event) => { prepOffset.current = event.nativeEvent.layout.y; }}>
            <Text accessibilityRole="header" style={[styles.prepTitle, { color: ui.text }]}>Before the visit</Text>
            <View style={[styles.prepColumns, stacked && styles.stackedHero]}>
              <View style={[styles.prepMain, card, !stacked && styles.prepMainColumn]}>
                <View style={[styles.prepNav, { borderColor: ui.edge }]}>
                  {prepTabs.map(({ id, label, icon: Icon }) => (
                    <Pressable accessibilityRole="button" accessibilityState={{ selected: tab === id }}
                      key={id} onPress={() => setTab(id)}
                      style={({ pressed }) => [styles.prepTab, tab === id && { backgroundColor: ui.selected }, pressed && styles.pressed]}>
                      {!compact && <Icon size={16} color={tab === id ? ui.action : ui.muted} />}
                      <Text style={[styles.smallStrong, { color: tab === id ? ui.action : ui.muted }]}>{label}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={[styles.prepContent, compact && { padding: 16 }]}>
                  <PlaybookReveal key={`${trackId}:${tab}`} reducedMotion={reducedMotion}>
                    <View style={styles.contentFlow}>
                      <VisitPreparation trackId={trackId} tab={tab} language={language} onLanguageChange={setLanguage} ui={ui} />
                    </View>
                  </PlaybookReveal>
                </View>
              </View>
              <View style={[styles.readiness, card, stacked && { width: '100%', maxWidth: '100%' }]}>
                <View style={styles.scriptHeader}>
                  <View style={[styles.trackIcon, { backgroundColor: ui.selected }]}><ListChecks size={20} color={ui.action} /></View>
                  <Text accessibilityLiveRegion="polite" style={[styles.smallStrong, { color: ui.action }]}>{checked.length} of {track.checks.length} ready</Text>
                </View>
                <Text accessibilityRole="header" style={[styles.sectionTitle, { color: ui.text }]}>Visit checklist</Text>
                <View style={[styles.progress, { backgroundColor: ui.soft }]} accessibilityRole="progressbar"
                  accessibilityLabel="Visit readiness" accessibilityValue={{ min: 0, max: track.checks.length, now: checked.length }}>
                  <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: ui.action }]} />
                </View>
                {track.checks.map((item, index) => {
                  const complete = checked.includes(index);
                  return (
                    <Pressable key={item} accessibilityRole="checkbox" accessibilityState={{ checked: complete }}
                      onPress={() => toggleCheck(index)} style={({ pressed }) => [styles.checkRow, { borderColor: ui.edge }, pressed && styles.pressed]}>
                      <View style={[styles.checkbox, { borderColor: complete ? ui.action : ui.edge, backgroundColor: complete ? ui.selected : 'transparent' }]}>
                        {complete && <Check size={14} color={ui.action} strokeWidth={2.4} />}
                      </View>
                      <Text style={[styles.body, { color: ui.text, flex: 1 }]}>{item}</Text>
                    </Pressable>
                  );
                })}
                <View style={styles.scriptHeader}>
                  <Text style={[styles.trackDetail, { color: ui.muted, flex: 1 }]}>Checklist for this session</Text>
                  {checked.length > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Reset visit checklist"
                    onPress={() => setChecks((previous) => ({ ...previous, [trackId]: [] }))} style={styles.reset}>
                    <RotateCcw size={15} color={ui.action} /><Text style={[styles.smallStrong, { color: ui.action }]}>Reset</Text>
                  </Pressable>}
                </View>
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
      {presenting && !privacyLocked && <SchoolPresentation trackId={trackId} reducedMotion={reducedMotion} onClose={() => setPresenting(false)} />}
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { alignItems: 'center' },
  workspace: { width: '100%', maxWidth: 1260, gap: 26, paddingBottom: 26 },
  compactWorkspace: { gap: 19, paddingBottom: 20 },
  pageHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', gap: 10 },
  pageCopy: { flex: 1, gap: 4 },
  pageLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  pageTitle: { fontWeight: '800', letterSpacing: -1.35 },
  guideButton: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, minHeight: 44, borderWidth: 1, borderRadius: 9 },
  audience: { gap: 9 },
  sectionLabel: { fontSize: 13, fontWeight: '700' },
  trackRow: { flexDirection: 'row', gap: 12 },
  trackStacked: { flexDirection: 'column', gap: 8 },
  trackColumn: { flex: 1 },
  trackButton: { minWidth: 0, gap: 11, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, minHeight: 67, paddingVertical: 9, paddingHorizontal: 12 },
  trackIcon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 9 },
  trackCopy: { flex: 1, gap: 3 },
  trackLabel: { fontSize: 15, fontWeight: '800' },
  trackDetail: { fontSize: 12, lineHeight: 17 },
  trackIndicator: { width: 17, height: 17, alignItems: 'center', justifyContent: 'center', borderRadius: 9, borderWidth: 1 },
  trackDot: { width: 7, height: 7, borderRadius: 5 },
  hero: { flexDirection: 'row', minHeight: 350, borderRadius: 17, overflow: 'hidden' },
  stackedHero: { flexDirection: 'column' },
  heroCopy: { width: '54%', minWidth: 0, padding: 35, gap: 13, justifyContent: 'center' },
  compactHeroCopy: { padding: 22 },
  heroLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  heroTitle: { fontFamily: serifFont, color: '#FFFAED', letterSpacing: -1.45, maxWidth: 520 },
  heroIntro: { color: '#E2E9DC', fontSize: 16, lineHeight: 24, maxWidth: 405 },
  heroMedia: { width: '46%', minHeight: 295 },
  heroPhoto: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  heroActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9, marginTop: 10 },
  heroButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 8 },
  heroSecondary: { borderWidth: 1, borderColor: '#FFFFFF54' },
  heroButtonText: { color: '#FFFAED', fontSize: 13, fontWeight: '800' },
  pressed: { opacity: 0.75 },
  preparation: { gap: 13, paddingTop: 4 },
  prepTitle: { fontSize: 28, fontWeight: '800', letterSpacing: -0.85 },
  prepColumns: { flexDirection: 'row', gap: 15, alignItems: 'flex-start' },
  prepMainColumn: { flex: 1 },
  prepMain: { alignSelf: 'stretch', minWidth: 0, borderWidth: 1, borderRadius: 13 },
  prepNav: { flexDirection: 'row', flexWrap: 'wrap', padding: 8, gap: 4, borderBottomWidth: 1 },
  prepTab: { minHeight: 42, paddingHorizontal: 9, gap: 6, borderRadius: 7, flexDirection: 'row', alignItems: 'center' },
  prepContent: { padding: 20 },
  contentFlow: { gap: 13 },
  sectionTitle: { fontSize: 21, letterSpacing: -0.35, fontWeight: '800' },
  smallStrong: { fontSize: 13, lineHeight: 18, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 21 },
  timeline: { marginTop: 1 },
  agendaRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, borderTopWidth: 1, paddingVertical: 12 },
  duration: { borderRadius: 6, minWidth: 56, alignItems: 'center', paddingHorizontal: 5, paddingVertical: 5 },
  agendaCopy: { flex: 1, gap: 4 },
  callout: { padding: 12, borderRadius: 8, gap: 5 },
  readiness: { width: '35%', maxWidth: 400, borderWidth: 1, borderRadius: 13, padding: 16, gap: 10 },
  progress: { height: 5, borderRadius: 4, overflow: 'hidden', marginTop: 2 },
  progressFill: { height: '100%', borderRadius: 4 },
  checkRow: { minHeight: 42, flexDirection: 'row', alignItems: 'flex-start', gap: 9, borderBottomWidth: 1, paddingVertical: 8 },
  checkbox: { width: 20, height: 20, borderRadius: 5, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  reset: { flexDirection: 'row', gap: 5, alignItems: 'center', minHeight: 44 },
  script: { borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, paddingTop: 1, paddingBottom: 12, gap: 4 },
  scriptHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 9 },
  copyButton: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginRight: -7 },
  language: { flexDirection: 'row', padding: 3, borderRadius: 8, borderWidth: 1, gap: 2 },
  languageItem: { minHeight: 36, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  detailList: { gap: 8 },
  detail: { borderWidth: 1, borderRadius: 8 },
  detailButton: { flexDirection: 'row', alignItems: 'center', minHeight: 47, paddingHorizontal: 12, paddingVertical: 8, gap: 10 },
  detailBody: { paddingHorizontal: 12, paddingBottom: 12, gap: 8 },
});
