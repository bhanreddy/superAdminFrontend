import React, { useEffect, useRef, useState } from 'react';
import {
  Image, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Check, ChevronRight, Maximize, Minimize, ReceiptText, X } from 'lucide-react-native';
import { schoolSalesTracks, words, type PlaybookLanguage, type SalesTrackId } from '../../../content/schoolSalesPlaybook';
import { coverPhotos, PlaybookReveal, trackColors, WorkflowArt } from './visuals';

const bookFont = Platform.select({ web: 'Georgia, serif', ios: 'Georgia', android: 'serif' });
const dim = '#B8CBC3';
const white = '#FAF8F0';

const deckLabels = {
  exit: words('Exit', 'ముగించు'),
  back: words('Back', 'వెనక్కి'),
  next: words('Next', 'తదుపరి'),
  done: words('Finish', 'ముగించు'),
  slide: words('Slide', 'స్లైడ్'),
  sample: words('Sample fee payment', 'నమూనా ఫీజు చెల్లింపు'),
  due: words('Fee due', 'చెల్లించాల్సిన ఫీజు'),
  paid: words('Received', 'అందిన మొత్తం'),
  balance: words('Balance', 'బకాయి'),
  receipt: words('Sample receipt DEMO-001', 'నమూనా రసీదు DEMO-001'),
  record: words('Record sample payment', 'నమూనా చెల్లింపు నమోదు'),
  reset: words('Reset example', 'మళ్లీ మొదలుపెట్టు'),
  reconcile: words('Sample balance check', 'నమూనా బకాయి తనిఖీ'),
  sourceBalance: words('Source balance', 'పాత రికార్డులో బకాయి'),
  importedBalance: words('Trial import balance', 'నమూనా దిగుమతిలో బకాయి'),
  compare: words('Reveal trial balance', 'దిగుమతి బకాయి చూపించు'),
  match: words('The sample balances match', 'నమూనా బకాయిలు సరిపోలాయి'),
};

function FeeExample({ language }: { language: PlaybookLanguage }) {
  const [recorded, setRecorded] = useState(false);
  const rows = [
    { label: deckLabels.due[language], value: '₹1,500' },
    { label: deckLabels.paid[language], value: recorded ? '₹1,000' : '₹0' },
    { label: deckLabels.balance[language], value: recorded ? '₹500' : '₹1,500' },
  ];
  return (
    <View style={styles.fee}>
      <View style={styles.feeHeader}>
        <View style={styles.receiptIcon}><ReceiptText size={24} color="#123A31" /></View>
        <Text style={styles.feeTitle}>{deckLabels.sample[language]}</Text>
      </View>
      <View accessibilityLiveRegion="polite">
        {rows.map(({ label, value }, index) => (
          <View key={label} style={[styles.feeRow, index === 2 && styles.feeBalance]}>
            <Text style={styles.feeLabel}>{label}</Text>
            <Text style={styles.feeAmount}>{value}</Text>
          </View>
        ))}
        {recorded && <View style={styles.receiptReady}>
          <Check size={16} color="#24664F" /><Text style={styles.receiptLabel}>{deckLabels.receipt[language]}</Text>
        </View>}
      </View>
      <Pressable accessibilityRole="button" onPress={() => setRecorded((value) => !value)}
        style={({ pressed }) => [styles.feeButton, recorded && styles.feeReset, pressed && styles.pressed]}>
        <Text style={[styles.feeButtonText, recorded && { color: '#174D42' }]}>
          {recorded ? deckLabels.reset[language] : deckLabels.record[language]}
        </Text>
        {!recorded && <ArrowRight size={17} color="#FFFFFF" />}
      </Pressable>
    </View>
  );
}

function ReconciliationExample({ language }: { language: PlaybookLanguage }) {
  const [revealed, setRevealed] = useState(false);
  return (
    <View style={styles.fee}>
      <View style={styles.feeHeader}>
        <View style={styles.receiptIcon}><ReceiptText size={24} color="#123A31" /></View>
        <Text style={styles.feeTitle}>{deckLabels.reconcile[language]}</Text>
      </View>
      <View accessibilityLiveRegion="polite">
        <View style={styles.feeRow}>
          <Text style={styles.feeLabel}>{deckLabels.sourceBalance[language]}</Text>
          <Text style={styles.feeAmount}>₹500</Text>
        </View>
        <View style={[styles.feeRow, revealed && styles.feeBalance]}>
          <Text style={styles.feeLabel}>{deckLabels.importedBalance[language]}</Text>
          <Text style={styles.feeAmount}>{revealed ? '₹500' : '—'}</Text>
        </View>
        {revealed && <View style={styles.receiptReady}>
          <Check size={16} color="#24664F" /><Text style={styles.receiptLabel}>{deckLabels.match[language]}</Text>
        </View>}
      </View>
      <Pressable accessibilityRole="button" onPress={() => setRevealed((value) => !value)}
        style={({ pressed }) => [styles.feeButton, revealed && styles.feeReset, pressed && styles.pressed]}>
        <Text style={[styles.feeButtonText, revealed && { color: '#174D42' }]}>
          {deckLabels[revealed ? 'reset' : 'compare'][language]}
        </Text>
        {!revealed && <ArrowRight size={17} color="#FFFFFF" />}
      </Pressable>
    </View>
  );
}

type Props = { trackId: SalesTrackId; reducedMotion: boolean; onClose: () => void };

export default function SchoolPresentation({ trackId, reducedMotion, onClose }: Props) {
  const { width, height } = useWindowDimensions();
  const stacked = width < 920;
  const compact = width < 560;
  const coverHeight = stacked ? (compact ? 224 : 340) : Math.min(510, (width - 154) * 0.37, Math.max(200, height - 240));
  const track = schoolSalesTracks[trackId];
  const palette = trackColors[trackId];
  const [language, setLanguage] = useState<PlaybookLanguage>('en');
  const [index, setIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const requestedFullscreen = useRef(false);
  const open = useRef(true);
  const scroll = useRef<ScrollView>(null);
  const slide = track.slides[index];
  const last = index === track.slides.length - 1;
  const canFullscreen = Platform.OS === 'web' && typeof document !== 'undefined' && document.fullscreenEnabled;

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [index]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const navigate = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if ((event.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]')) return;
      switch (event.key) {
        case 'ArrowLeft':
        case 'PageUp':
          setIndex((previous) => Math.max(0, previous - 1));
          break;
        case 'ArrowRight':
        case 'PageDown':
          setIndex((previous) => Math.min(track.slides.length - 1, previous + 1));
          break;
        case 'Home':
          setIndex(0);
          break;
        case 'End':
          setIndex(track.slides.length - 1);
          break;
        default:
          return;
      }
      event.preventDefault();
    };
    document.addEventListener('keydown', navigate);
    return () => document.removeEventListener('keydown', navigate);
  }, [track.slides.length]);

  useEffect(() => {
    if (!canFullscreen) return;
    open.current = true;
    const sync = () => setFullscreen(document.fullscreenElement === document.documentElement);
    sync();
    document.addEventListener('fullscreenchange', sync);
    return () => {
      open.current = false;
      document.removeEventListener('fullscreenchange', sync);
      if (requestedFullscreen.current && document.fullscreenElement === document.documentElement) {
        void document.exitFullscreen().catch(() => {});
      }
    };
  }, [canFullscreen]);

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        requestedFullscreen.current = false;
      } else {
        requestedFullscreen.current = true;
        await document.documentElement.requestFullscreen();
        if (!open.current && document.fullscreenElement === document.documentElement) await document.exitFullscreen();
      }
    } catch {
      requestedFullscreen.current = false;
    }
  };

  const photo = coverPhotos[trackId];
  return (
    <Modal visible transparent={false} animationType="none" presentationStyle="fullScreen" statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']} onRequestClose={onClose}>
      <SafeAreaView style={[styles.root, trackId === 'existing' && { backgroundColor: '#211C17' }]}>
        <StatusBar hidden />
        <View style={[styles.header, compact && styles.compactHeader]}>
          <View>
            <Text style={styles.wordmark}>SchoolIMS</Text>
            {!compact && <Text style={[styles.headerTrack, { color: palette.accent }]}>{track.label}</Text>}
          </View>
          <View style={styles.utilities}>
            <Pressable accessibilityRole="button" accessibilityLabel={language === 'en' ? 'Show slides in Telugu' : 'Show slides in English'}
              onPress={() => setLanguage((previous) => previous === 'en' ? 'te' : 'en')}
              style={({ pressed }) => [styles.utility, pressed && styles.pressed]}>
              <Text style={styles.utilityText}>{language === 'en' ? 'తెలుగు' : 'English'}</Text>
            </Pressable>
            {canFullscreen && <Pressable accessibilityRole="button" accessibilityLabel={fullscreen ? 'Exit full screen' : 'Enter full screen'}
              onPress={toggleFullscreen} style={({ pressed }) => [styles.utility, pressed && styles.pressed]}>
              {fullscreen ? <Minimize size={18} color={white} /> : <Maximize size={18} color={white} />}
            </Pressable>}
            <Pressable accessibilityRole="button" accessibilityLabel="Exit presentation" onPress={onClose}
              style={({ pressed }) => [styles.utility, pressed && styles.pressed]}>
              <X size={19} color={white} />{!compact && <Text style={styles.utilityText}>{deckLabels.exit[language]}</Text>}
            </Pressable>
          </View>
        </View>

        <ScrollView ref={scroll} style={styles.scroll} contentContainerStyle={[styles.scrollBody, compact && styles.compactBody]}>
          <PlaybookReveal key={slide.id} reducedMotion={reducedMotion}>
            <View style={[styles.layout, stacked && styles.stacked]}>
              <View style={[styles.copy, !stacked && styles.desktopColumn]}>
                <Text style={[styles.chapter, { color: palette.accent }]}>{slide.chapter[language]}</Text>
                <Text accessibilityRole="header" style={[styles.title, {
                  fontSize: compact ? 41 : stacked ? 58 : width > 1320 ? 76 : 62,
                  fontFamily: language === 'en' ? bookFont : undefined,
                }]}>{slide.title[language]}</Text>
                <Text style={[styles.body, compact && { fontSize: 17, lineHeight: 26 }]}>{slide.body[language]}</Text>
                {slide.visual === 'photo' && <View style={styles.coverPrompt}>
                  <ChevronRight size={18} color={palette.accent} />
                  <Text style={[styles.coverQuestion, { color: palette.accent }]}>{slide.steps[0][language]}</Text>
                </View>}
              </View>
              <View style={stacked ? styles.stackedVisual : styles.desktopColumn}>
                {slide.visual === 'photo' && <View style={[styles.photoFrame, { height: coverHeight }]}>
                  <Image source={photo.source} accessibilityLabel={photo.description} resizeMode="cover" style={styles.photo} />
                </View>}
                {slide.visual === 'fee' && <FeeExample language={language} />}
                {slide.visual === 'reconcile' && <ReconciliationExample language={language} />}
                {slide.visual !== 'photo' && slide.visual !== 'fee' && slide.visual !== 'reconcile' && <View style={styles.workflow}>
                  <WorkflowArt track={trackId} variant={slide.visual} reducedMotion={reducedMotion} />
                  <View style={styles.workflowSteps}>
                    {slide.steps.map((step, position) => (
                      <View key={step.en} style={[styles.workflowStep, position > 0 && styles.workflowStepBorder]}>
                        <View style={[styles.stepMarker, { backgroundColor: palette.paper }]}>
                          <Text style={[styles.stepMarkerText, { color: palette.ink }]}>{position + 1}</Text>
                        </View>
                        <Text style={styles.workflowLabel}>{step[language]}</Text>
                      </View>
                    ))}
                  </View>
                </View>}
              </View>
            </View>
          </PlaybookReveal>
        </ScrollView>
        <View style={[styles.footer, compact && styles.compactFooter]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Previous slide" disabled={index === 0} accessibilityState={{ disabled: index === 0 }}
            onPress={() => setIndex((previous) => Math.max(0, previous - 1))}
            style={({ pressed }) => [styles.control, index === 0 && styles.disabled, pressed && styles.pressed]}>
            <ArrowLeft size={18} color={white} />{!compact && <Text style={styles.utilityText}>{deckLabels.back[language]}</Text>}
          </Pressable>
          <View style={styles.pagination}>
            <View style={styles.slideSegments}>
              {track.slides.map((item, position) => {
                const marker = <View style={[styles.segment, { backgroundColor: index === position ? palette.accent : '#597169' }]} />;
                return compact
                  ? <View key={item.id} style={styles.segmentTarget} aria-hidden>{marker}</View>
                  : <Pressable accessibilityRole="button" accessibilityLabel={`${deckLabels.slide[language]} ${position + 1}, ${item.chapter[language]}`}
                      accessibilityState={{ selected: index === position }} onPress={() => setIndex(position)} key={item.id}
                      style={styles.segmentTarget}>{marker}</Pressable>;
              })}
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.pageNumber}>{index + 1} / {track.slides.length}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={last ? 'Finish presentation' : 'Next slide'}
            onPress={last ? onClose : () => setIndex((previous) => Math.min(track.slides.length - 1, previous + 1))}
            style={({ pressed }) => [styles.control, { backgroundColor: palette.accent, borderColor: palette.accent }, pressed && styles.pressed]}>
            {(!compact || last) && <Text style={[styles.utilityText, { color: palette.ink }]}>{deckLabels[last ? 'done' : 'next'][language]}</Text>}
            {last ? <Check size={18} color={palette.ink} /> : <ArrowRight size={18} color={palette.ink} />}
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#101D1A' },
  header: { minHeight: 74, paddingHorizontal: 40, borderBottomWidth: 1, borderBottomColor: '#FFFFFF24', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 },
  compactHeader: { minHeight: 59, paddingHorizontal: 16 },
  wordmark: { color: white, fontWeight: '800', fontSize: 22, letterSpacing: -0.7 },
  headerTrack: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  utilities: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  utility: { minWidth: 44, minHeight: 42, paddingHorizontal: 10, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  utilityText: { color: white, fontSize: 14, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollBody: { flexGrow: 1, justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 1560, paddingVertical: 38, paddingHorizontal: 54 },
  compactBody: { paddingHorizontal: 20, paddingVertical: 24 },
  layout: { flexDirection: 'row', alignItems: 'center', gap: 46 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 26 },
  desktopColumn: { flex: 1, minWidth: 0 },
  copy: { minWidth: 0, gap: 17 },
  chapter: { fontSize: 13, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 2.1 },
  title: { color: white, letterSpacing: -1.5 },
  body: { color: dim, fontSize: 21, lineHeight: 32, maxWidth: 580 },
  coverPrompt: { flexDirection: 'row', gap: 6, alignItems: 'center', marginTop: 3 },
  coverQuestion: { fontSize: 16, lineHeight: 24, fontWeight: '700', flexShrink: 1 },
  stackedVisual: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  photoFrame: { borderRadius: 18, overflow: 'hidden', backgroundColor: '#2A3D35' },
  photo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  workflow: { backgroundColor: '#F9F6EE', borderRadius: 17, overflow: 'hidden' },
  workflowSteps: { flexDirection: 'row' },
  workflowStep: { flex: 1, gap: 8, padding: 12, minWidth: 0 },
  workflowStepBorder: { borderLeftWidth: 1, borderLeftColor: '#1929201C' },
  stepMarker: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  stepMarkerText: { fontSize: 12, fontWeight: '800' },
  workflowLabel: { color: '#213930', fontSize: 14, lineHeight: 20, fontWeight: '700' },
  footer: { minHeight: 76, paddingHorizontal: 40, borderTopWidth: 1, borderTopColor: '#FFFFFF24', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  compactFooter: { minHeight: 66, paddingHorizontal: 14 },
  control: { flexDirection: 'row', minHeight: 44, minWidth: 44, paddingHorizontal: 13, gap: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#FFFFFF40', borderRadius: 9 },
  disabled: { opacity: 0.35 },
  pressed: { opacity: 0.75 },
  pagination: { alignItems: 'center', flexShrink: 1 },
  slideSegments: { flexDirection: 'row' },
  segmentTarget: { paddingHorizontal: 3, justifyContent: 'center', minHeight: 26, minWidth: 23 },
  segment: { width: 17, height: 3, borderRadius: 3 },
  pageNumber: { color: dim, fontSize: 11, fontWeight: '700', fontVariant: ['tabular-nums'], paddingBottom: 5 },
  fee: { backgroundColor: '#F9F6EE', borderRadius: 17, padding: 22, gap: 14 },
  feeHeader: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  receiptIcon: { backgroundColor: '#DFEBDF', padding: 10, borderRadius: 12 },
  feeTitle: { color: '#173830', fontSize: 21, fontWeight: '700', flexShrink: 1 },
  feeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 13, borderBottomWidth: 1, borderColor: '#D6DED5', paddingVertical: 13, paddingHorizontal: 7 },
  feeBalance: { borderBottomWidth: 0, backgroundColor: '#E4EEE4', borderRadius: 6, marginTop: 5 },
  feeLabel: { color: '#334D41', fontSize: 16, flexShrink: 1 },
  feeAmount: { color: '#173830', fontWeight: '800', fontSize: 20, fontVariant: ['tabular-nums'] },
  receiptReady: { flexDirection: 'row', gap: 7, alignItems: 'center', marginTop: 12 },
  receiptLabel: { color: '#24664F', fontSize: 14, fontWeight: '700', flexShrink: 1 },
  feeButton: { flexDirection: 'row', backgroundColor: '#174D42', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderRadius: 8, minHeight: 46, paddingHorizontal: 13, paddingVertical: 9 },
  feeReset: { backgroundColor: '#DFEBDF' },
  feeButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', flexShrink: 1 },
});
