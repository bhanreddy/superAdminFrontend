import React, { useEffect, useReducer, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import {
  adminExamples,
  trackHeadlines,
  type SchoolSlide,
} from '../../../school-pitch/decks';
import { initialSession, pitchSession } from '../../../school-pitch/session';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import {
  schoolSalesTracks,
  words,
  type PlaybookLanguage,
  type SalesTrackId,
} from '../../../content/schoolSalesPlaybook';
import { trackColors } from './visuals';
import SchoolFeatureDemo from './SchoolFeatureDemo';
import { nativeChapterPreview } from './chapterThumbnails';

const bookFont = Platform.select({
  web: 'Georgia, serif',
  ios: 'Georgia',
  android: 'serif',
});
const dim = '#B8CBC3';
const white = '#FAF8F0';

const deckLabels = {
  exit: words('Exit', 'ముగించు'),
  next: words('Next', 'తదుపరి'),
  done: words('Finish', 'ముగించు'),
};

const nativePictures = {
  adopt: require('../../../../public/school-pitch/classroom.jpg'),
  close: require('../../../../public/school-pitch/fees.jpg'),
};

function ChapterThumbnail({
  slide,
  language,
}: {
  slide: SchoolSlide;
  language: PlaybookLanguage;
}) {
  return (
    <Image
      accessible={false}
      resizeMode="contain"
      source={nativeChapterPreview(slide, language)}
      style={styles.tileImage}
    />
  );
}

function AdminExample({ language }: { language: PlaybookLanguage }) {
  const { sample, present, collected, pending } = adminExamples;
  const rows = [
    [present, '184 / 200'],
    [collected, '₹48,500'],
    [pending, '1'],
  ] as const;
  return (
    <View style={styles.fee}>
      <Text style={styles.feeTitle}>{sample[language]}</Text>
      {rows.map(([item, value]) => (
        <View key={item.en} style={styles.feeRow}>
          <Text style={styles.feeLabel}>{item[language]}</Text>
          <Text style={styles.feeAmount}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

type Props = {
  trackId: SalesTrackId;
  reducedMotion: boolean;
  onClose: () => void;
};

export default function SchoolPresentation({
  trackId,
  reducedMotion,
  onClose,
}: Props) {
  const { width, height } = useWindowDimensions();
  const stacked = width < 920;
  const compact = width < 560;
  const coverHeight = stacked
    ? compact
      ? 224
      : 340
    : Math.min(510, (width - 154) * 0.37, Math.max(200, height - 240));
  const track = schoolSalesTracks[trackId];
  const palette = trackColors[trackId];
  const [language, setLanguage] = useState<PlaybookLanguage>('en');
  const [session, dispatch] = useReducer(pitchSession, initialSession);
  const { index, recommended, completed, replay } = session;
  const scroll = useRef<ScrollView>(null);
  const slide = track.slides[index ?? recommended];
  const last = index === track.slides.length - 1;
  const previousIndex = useRef<number | null>(null);
  const tiles = useRef<ScrollView>(null);
  const chapterOffsets = useRef<Record<number, number>>({});
  const gridOffset = useRef(0);

  useEffect(() => {
    if (index !== null) scroll.current?.scrollTo({ y: 0, animated: false });
    else if (previousIndex.current !== null && compact) {
      const top = chapterOffsets.current[recommended];
      if (top != null)
        tiles.current?.scrollTo({
          y: Math.max(0, gridOffset.current + top - 18),
          animated: !reducedMotion,
        });
    }
    previousIndex.current = index;
  }, [index, recommended, compact, reducedMotion]);

  function advance() {
    dispatch({ type: 'home', complete: true });
  }
  const swipe = useRef<{ x: number; y: number } | null>(null);
  return (
    <Modal
      visible
      transparent={false}
      animationType="none"
      presentationStyle="fullScreen"
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      onRequestClose={
        index === null ? onClose : () => dispatch({ type: 'home' })
      }
    >
      <SafeAreaView
        style={[
          styles.root,
          trackId === 'existing' && { backgroundColor: '#211C17' },
        ]}
      >
        <StatusBar hidden />
        <View style={[styles.header, compact && styles.compactHeader]}>
          <View>
            <Text style={styles.wordmark}>SchoolIMS</Text>
            {!compact && (
              <Text style={[styles.headerTrack, { color: palette.accent }]}>
                {track.label}
              </Text>
            )}
          </View>
          <View style={styles.utilities}>
            {index !== null && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Replay slide"
                style={styles.utility}
                onPress={() => dispatch({ type: 'replay' })}
              >
                <Text style={styles.utilityText}>↻</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                language === 'en'
                  ? 'Show slides in Telugu'
                  : 'Show slides in English'
              }
              onPress={() =>
                setLanguage((previous) => (previous === 'en' ? 'te' : 'en'))
              }
              style={({ pressed }) => [
                styles.utility,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.utilityText}>
                {language === 'en' ? 'తెలుగు' : 'English'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Exit presentation"
              onPress={onClose}
              style={({ pressed }) => [
                styles.utility,
                pressed && styles.pressed,
              ]}
            >
              <X size={19} color={white} />
              {!compact && (
                <Text style={styles.utilityText}>
                  {deckLabels.exit[language]}
                </Text>
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.scroll}>
          <View
            style={StyleSheet.absoluteFill}
            pointerEvents={index === null ? 'auto' : 'none'}
            accessibilityElementsHidden={index !== null}
            importantForAccessibility={
              index === null ? 'auto' : 'no-hide-descendants'
            }
          >
            <ScrollView ref={tiles} contentContainerStyle={styles.wall}>
              <Text
                accessibilityRole="header"
                style={[styles.utilityText, styles.wallTitle]}
              >
                {trackHeadlines[trackId][language]}
              </Text>
              <Pressable
                accessibilityRole="button"
                style={[styles.control, { backgroundColor: palette.accent }]}
                onPress={() => dispatch({ type: 'open', index: recommended })}
              >
                <Text style={[styles.utilityText, { color: palette.ink }]}>
                  {completed.length === track.slides.length
                    ? words('Revisit chapter 1', 'మొదటి అంశం మళ్లీ చూడండి')[
                        language
                      ]
                    : completed.length
                    ? words('Continue', 'కొనసాగించండి')[language]
                    : words('Start presentation', 'ప్రెజెంటేషన్ మొదలు')[
                        language
                      ]}
                  {'  ↗'}
                </Text>
              </Pressable>
              <Text accessibilityLiveRegion="polite" style={styles.pageNumber}>
                {completed.length} / {track.slides.length}
              </Text>
              <View
                style={styles.tileGrid}
                onLayout={(event) => {
                  gridOffset.current = event.nativeEvent.layout.y;
                }}
              >
                {track.slides.map((chapter, position) => (
                  <Animated.View
                    key={chapter.id}
                    onLayout={(event) => {
                      chapterOffsets.current[position] =
                        event.nativeEvent.layout.y;
                    }}
                    style={{ width: compact ? '48%' : '19%' }}
                    entering={
                      reducedMotion
                        ? undefined
                        : FadeIn.delay(position * 24).duration(330)
                    }
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: position === recommended,
                      }}
                      onPress={() =>
                        dispatch({ type: 'open', index: position })
                      }
                      style={[
                        styles.tile,
                        position === recommended && {
                          borderColor: palette.accent,
                        },
                      ]}
                    >
                      <ChapterThumbnail slide={chapter} language={language} />
                      <View style={styles.tileCopy}>
                        <Text
                          style={[styles.pageNumber, { color: palette.accent }]}
                        >
                          {String(position + 1).padStart(2, '0')}{' '}
                          {completed.includes(position) ? ' ✓' : ''}
                        </Text>
                        <Text style={styles.utilityText}>
                          {chapter.title[language]}
                        </Text>
                      </View>
                    </Pressable>
                  </Animated.View>
                ))}
              </View>
            </ScrollView>
          </View>
          {index !== null && (
            <Animated.View
              key="chapter"
              style={[StyleSheet.absoluteFill, styles.slideLayer]}
              entering={reducedMotion ? undefined : FadeIn.duration(320)}
              exiting={reducedMotion ? undefined : FadeOut.duration(260)}
            >
              <ScrollView
                ref={scroll}
                style={styles.scroll}
                contentContainerStyle={[
                  styles.scrollBody,
                  compact && styles.compactBody,
                ]}
              >
                <View key={slide.id + replay}>
                  <View style={[styles.layout, stacked && styles.stacked]}>
                    <View
                      onTouchStart={(e) => {
                        swipe.current = {
                          x: e.nativeEvent.pageX,
                          y: e.nativeEvent.pageY,
                        };
                      }}
                      onTouchEnd={(e) => {
                        const start = swipe.current;
                        swipe.current = null;
                        if (!start) return;
                        const dx = e.nativeEvent.pageX - start.x,
                          dy = e.nativeEvent.pageY - start.y;
                        if (
                          Math.abs(dx) > 75 &&
                          Math.abs(dx) > 2 * Math.abs(dy)
                        ) {
                          if (dx < 0) advance();
                          else dispatch({ type: 'home', previous: true });
                        }
                      }}
                      style={[styles.copy, !stacked && styles.desktopColumn]}
                    >
                      <Text style={[styles.chapter, { color: palette.accent }]}>
                        {slide.chapter[language]}
                      </Text>
                      <Text
                        accessibilityRole="header"
                        style={[
                          styles.title,
                          {
                            fontSize: compact
                              ? 41
                              : stacked
                              ? 58
                              : width > 1320
                              ? 76
                              : 62,
                            fontFamily:
                              language === 'en' ? bookFont : undefined,
                          },
                        ]}
                      >
                        {slide.title[language]}
                      </Text>
                      <Text
                        style={[
                          styles.body,
                          compact && { fontSize: 17, lineHeight: 26 },
                        ]}
                      >
                        {slide.body[language]}
                      </Text>
                    </View>
                    <View
                      style={
                        stacked ? styles.stackedVisual : styles.desktopColumn
                      }
                    >
                      {slide.feature && (
                        <SchoolFeatureDemo
                          feature={slide.feature}
                          language={language}
                        />
                      )}
                      {slide.visual === 'cover' && (
                        <AdminExample language={language} />
                      )}
                      {(slide.visual === 'adopt' ||
                        slide.visual === 'close') && (
                        <View
                          style={[
                            styles.photoFrame,
                            { height: coverHeight, backgroundColor: '#F9F6EE' },
                          ]}
                        >
                          <Image
                            source={nativePictures[slide.visual]}
                            accessibilityLabel={slide.chapter[language]}
                            resizeMode="contain"
                            style={styles.photo}
                          />
                        </View>
                      )}
                      {slide.visual === 'close' && (
                        <>
                          <Pressable
                            accessibilityRole="link"
                            style={styles.feeButton}
                            onPress={() =>
                              Linking.openURL(
                                'https://schoolims.nexsyrus.com/contact'
                              )
                            }
                          >
                            <Text style={styles.feeButtonText}>
                              {
                                words(
                                  'Book a SchoolIMS walkthrough ↗',
                                  'SchoolIMS డెమో బుక్ చేయండి ↗'
                                )[language]
                              }
                            </Text>
                          </Pressable>
                          <Pressable
                            accessibilityRole="link"
                            style={[styles.feeButton, styles.feeReset]}
                            onPress={() =>
                              Linking.openURL(
                                'https://schoolims.nexsyrus.com/pricing'
                              )
                            }
                          >
                            <Text style={styles.feeLabel}>
                              {
                                words(
                                  'See published plans ↗',
                                  'ప్రస్తుత ప్లాన్లు చూడండి ↗'
                                )[language]
                              }
                            </Text>
                          </Pressable>
                        </>
                      )}
                      {slide.steps.length > 0 && (
                        <View style={styles.workflow}>
                          <View style={styles.workflowSteps}>
                            {slide.steps.map((step, position) => (
                              <View
                                key={step.en}
                                style={[
                                  styles.workflowStep,
                                  position > 0 && styles.workflowStepBorder,
                                ]}
                              >
                                <View
                                  style={[
                                    styles.stepMarker,
                                    { backgroundColor: palette.paper },
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.stepMarkerText,
                                      { color: palette.ink },
                                    ]}
                                  >
                                    {position + 1}
                                  </Text>
                                </View>
                                <Text style={styles.workflowLabel}>
                                  {step[language]}
                                </Text>
                              </View>
                            ))}
                          </View>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
              </ScrollView>
            </Animated.View>
          )}
        </View>
        <View style={[styles.footer, compact && styles.compactFooter]}>
          {index !== null ? (
            <>
              <Pressable
                accessibilityRole="button"
                style={styles.control}
                onPress={() => dispatch({ type: 'home' })}
              >
                <Text style={styles.utilityText}>
                  ⌂ {words('Chapters', 'అంశాలు')[language]}
                </Text>
              </Pressable>
              <Text style={styles.pageNumber}>
                {index + 1} / {track.slides.length}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={advance}
                style={[styles.control, { backgroundColor: palette.accent }]}
              >
                <Text style={[styles.utilityText, { color: palette.ink }]}>
                  {deckLabels[last ? 'done' : 'next'][language]}
                </Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.pageNumber}>
              {words('Choose any chapter', 'ఏ అంశాన్నైనా ఎంచుకోండి')[language]}
            </Text>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  wall: {
    padding: 22,
    gap: 16,
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
  },
  wallTitle: { fontFamily: bookFont, fontSize: 32, fontWeight: '400' },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
    justifyContent: 'space-between',
  },
  slideLayer: { backgroundColor: '#101C27' },
  tileImage: { width: '100%', aspectRatio: 1.92, backgroundColor: '#DBE3EB' },
  tileCopy: { padding: 11, gap: 3, flex: 1 },
  tile: {
    overflow: 'hidden',
    minHeight: 104,
    flex: 1,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#546578',
    backgroundColor: '#182638',
    gap: 10,
  },
  root: { flex: 1, backgroundColor: '#101D1A' },
  header: {
    minHeight: 74,
    paddingHorizontal: 40,
    borderBottomWidth: 1,
    borderBottomColor: '#FFFFFF24',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  compactHeader: { minHeight: 59, paddingHorizontal: 16 },
  wordmark: {
    color: white,
    fontWeight: '800',
    fontSize: 22,
    letterSpacing: -0.7,
  },
  headerTrack: { fontSize: 12, fontWeight: '600', marginTop: 1 },
  utilities: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  utility: {
    minWidth: 44,
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  utilityText: { color: white, fontSize: 14, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollBody: {
    flexGrow: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 1560,
    paddingVertical: 38,
    paddingHorizontal: 54,
  },
  compactBody: { paddingHorizontal: 20, paddingVertical: 24 },
  layout: { flexDirection: 'row', alignItems: 'center', gap: 46 },
  stacked: { flexDirection: 'column', alignItems: 'stretch', gap: 26 },
  desktopColumn: { flex: 1, minWidth: 0 },
  copy: { minWidth: 0, gap: 17 },
  chapter: {
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 2.1,
  },
  title: { color: white, letterSpacing: -1.5 },
  body: { color: dim, fontSize: 21, lineHeight: 32, maxWidth: 580 },
  stackedVisual: { width: '100%', maxWidth: 620, alignSelf: 'center' },
  photoFrame: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#2A3D35',
  },
  photo: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  workflow: {
    backgroundColor: '#F9F6EE',
    borderRadius: 17,
    overflow: 'hidden',
  },
  workflowSteps: { flexDirection: 'row' },
  workflowStep: { flex: 1, gap: 8, padding: 12, minWidth: 0 },
  workflowStepBorder: { borderLeftWidth: 1, borderLeftColor: '#1929201C' },
  stepMarker: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
  },
  stepMarkerText: { fontSize: 12, fontWeight: '800' },
  workflowLabel: {
    color: '#213930',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  footer: {
    minHeight: 76,
    paddingHorizontal: 40,
    borderTopWidth: 1,
    borderTopColor: '#FFFFFF24',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  compactFooter: { minHeight: 66, paddingHorizontal: 14 },
  control: {
    flexDirection: 'row',
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: 13,
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#FFFFFF40',
    borderRadius: 9,
  },
  pressed: { opacity: 0.75 },
  pageNumber: {
    color: dim,
    fontSize: 11,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingBottom: 5,
  },
  fee: { backgroundColor: '#F9F6EE', borderRadius: 17, padding: 22, gap: 14 },
  feeHeader: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  feeTitle: {
    color: '#173830',
    fontSize: 21,
    fontWeight: '700',
    flexShrink: 1,
  },
  feeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 13,
    borderBottomWidth: 1,
    borderColor: '#D6DED5',
    paddingVertical: 13,
    paddingHorizontal: 7,
  },
  feeLabel: { color: '#334D41', fontSize: 16, flexShrink: 1 },
  feeAmount: {
    color: '#173830',
    fontWeight: '800',
    fontSize: 20,
    fontVariant: ['tabular-nums'],
  },
  feeButton: {
    flexDirection: 'row',
    backgroundColor: '#174D42',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderRadius: 8,
    minHeight: 46,
    paddingHorizontal: 13,
    paddingVertical: 9,
  },
  feeReset: { backgroundColor: '#DFEBDF' },
  feeButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
});
