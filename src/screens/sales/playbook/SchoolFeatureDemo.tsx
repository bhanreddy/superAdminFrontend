import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Audio } from 'expo-av';
import {
  words,
  type FeatureId,
  type PlaybookLanguage,
  type Localized,
} from '../../../school-pitch/decks';
import {
  featureDemos,
  paperQuestions,
  type SampleAudio,
} from '../../../school-pitch/featureDemos';

const pictures = {
  'parent.jpg': require('../../../../public/school-pitch/parent.jpg'),
  'parent-language.jpg': require('../../../../public/school-pitch/parent-language.jpg'),
  'bus-map.jpg': require('../../../../public/school-pitch/bus-map.jpg'),
  'exam-chart.jpg': require('../../../../public/school-pitch/exam-chart.jpg'),
  'exam-history.jpg': require('../../../../public/school-pitch/exam-history.jpg'),
};
const audioFiles: Record<SampleAudio, number> = {
  'voice_alert.wav': require('../../../../public/school-pitch/voice_alert.wav'),
  'attendance_absent_alert.wav': require('../../../../public/school-pitch/attendance_absent_alert.wav'),
  'busconfirmation.wav': require('../../../../public/school-pitch/busconfirmation.wav'),
  'sample-telugu-diary.mp3': require('../../../../public/school-pitch/sample-telugu-diary.mp3'),
  'sample-telugu-notice.mp3': require('../../../../public/school-pitch/sample-telugu-notice.mp3'),
  'sample-telugu-complaint.mp3': require('../../../../public/school-pitch/sample-telugu-complaint.mp3'),
};

function SampleSound({
  file,
  label,
  language,
}: {
  file: SampleAudio;
  label?: Localized;
  language: PlaybookLanguage;
}) {
  const sound = useRef<Audio.Sound | null>(null);
  const busy = useRef(false);
  const mounted = useRef(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const current = sound.current;
      sound.current = null;
      if (current) void current.unloadAsync().catch(() => {});
    };
  }, []);

  async function toggle() {
    if (busy.current) return;
    busy.current = true;
    setFailed(false);
    try {
      if (!sound.current) {
        const loaded = await Audio.Sound.createAsync(audioFiles[file]);
        if (!mounted.current) {
          await loaded.sound.unloadAsync();
          return;
        }
        sound.current = loaded.sound;
        sound.current.setOnPlaybackStatusUpdate((status) => {
          if (mounted.current && status.isLoaded) setPlaying(status.isPlaying);
        });
      }
      if (playing) await sound.current.stopAsync();
      else await sound.current.replayAsync();
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      busy.current = false;
    }
  }
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        onPress={toggle}
        style={[styles.button, styles.selected]}
      >
        <Text style={styles.light}>
          {playing
            ? words('Stop playback', 'శబ్దం ఆపండి')[language]
            : `▶ ${
                label?.[language] ??
                words('Play sample', 'నమూనా వినండి')[language]
              }`}
        </Text>
      </Pressable>
      {failed && (
        <Text accessibilityLiveRegion="polite" style={styles.body}>
          {
            words(
              'Audio unavailable. Tap to retry.',
              'ఆడియో అందుబాటులో లేదు. మళ్లీ ప్రయత్నించండి.'
            )[language]
          }
        </Text>
      )}
    </View>
  );
}

export default function SchoolFeatureDemo({
  feature,
  language,
}: {
  feature: FeatureId;
  language: PlaybookLanguage;
}) {
  const demo = featureDemos[feature];
  const [index, setIndex] = useState(0);
  const step = demo.steps[index];
  const picture = step.picture ?? demo.image;
  const t = (en: string, te: string) => words(en, te)[language];

  return (
    <View style={styles.panel}>
      <Text style={styles.sample}>
        {t('SchoolIMS · Interactive sample', 'SchoolIMS · ఇంటరాక్టివ్ నమూనా')}
      </Text>
      <View style={styles.controls}>
        {demo.steps.map((item, position) => (
          <Pressable
            key={item.label.en}
            accessibilityRole="button"
            accessibilityState={{ selected: index === position }}
            onPress={() => setIndex(position)}
            style={[styles.button, index === position && styles.selected]}
          >
            <Text style={index === position ? styles.light : styles.body}>
              {item.label[language]}
            </Text>
          </Pressable>
        ))}
      </View>
      {picture && (
        <View>
          <Image
            source={pictures[picture]}
            resizeMode="contain"
            accessible={false}
            style={styles.picture}
          />
          {feature === 'bus' && (
            <Text
              accessibilityRole="link"
              onPress={() =>
                Linking.openURL('https://www.openstreetmap.org/copyright')
              }
              style={styles.body}
            >
              © OpenStreetMap contributors
            </Text>
          )}
        </View>
      )}
      <View style={styles.result} accessibilityLiveRegion="polite">
        <Text style={styles.title}>{step.title[language]}</Text>
        <Text style={styles.body}>{step.text[language]}</Text>
        {step.details?.map(([label, value]) => (
          <View style={styles.detail} key={label.en}>
            <Text style={styles.body}>{label[language]}</Text>
            <Text style={styles.title}>{value[language]}</Text>
          </View>
        ))}
        {step.audio && (
          <SampleSound
            key={step.audio}
            file={step.audio}
            label={step.audioLabel}
            language={language}
          />
        )}
        {step.paper && (
          <View style={styles.paper}>
            {step.paper === 'science' && (
              <Image
                accessible
                accessibilityLabel={t(
                  'Open electrical circuit diagram',
                  'తెరిచి ఉన్న విద్యుత్ సర్క్యూట్ చిత్రం'
                )}
                source={require('../../../../public/school-pitch/paper-circuit.png')}
                resizeMode="contain"
                style={styles.diagram}
              />
            )}
            {paperQuestions[step.paper].map((line) => (
              <Text key={line.en} style={styles.body}>
                {line[language]}
              </Text>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { padding: 14, gap: 12, borderRadius: 12, backgroundColor: '#FFFCF5' },
  sample: { color: '#243B55', fontWeight: '800', fontSize: 13 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  button: {
    minHeight: 44,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#BACBD9',
    paddingVertical: 7,
    paddingHorizontal: 9,
    justifyContent: 'center',
  },
  selected: { backgroundColor: '#203A56', borderColor: '#203A56' },
  light: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  body: { color: '#243B55', lineHeight: 20, fontSize: 14 },
  title: { color: '#182F49', fontWeight: '700', fontSize: 16 },
  picture: {
    width: '100%',
    height: 180,
    backgroundColor: '#E9EEF4',
    borderRadius: 8,
  },
  result: { gap: 8 },
  detail: {
    gap: 4,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: '#D8E1E9',
  },
  paper: { padding: 12, gap: 8, backgroundColor: '#FFF6E7' },
  diagram: { width: '100%', height: 115 },
});
