import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Pause, Play } from 'lucide-react-native';

const PHOTOS = [
  require('../../../assets/sign-in/campus.jpg'),
  require('../../../assets/sign-in/finance.jpg'),
  require('../../../assets/sign-in/staff.jpg'),
];

export function SignInPhotos({ reducedMotion }: { reducedMotion: boolean }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoplay, setAutoplay] = useState<boolean | null>(null);
  const playing = autoplay ?? !reducedMotion;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setActiveIndex((index) => (index + 1) % PHOTOS.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [playing]);

  return (
    <View style={styles.frame}>
      {PHOTOS.map((source, index) => (
        <Image
          key={index}
          accessible={false}
          source={source}
          resizeMode="cover"
          style={[styles.photo, { opacity: index === activeIndex ? 1 : 0 }]}
        />
      ))}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={playing ? 'Pause photo slideshow' : 'Play photo slideshow'}
        onPress={() => setAutoplay(!playing)}
        style={styles.playback}
      >
        {playing ? <Pause size={16} color="#fff" /> : <Play size={16} color="#fff" />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    maxWidth: 500,
    height: 235,
    marginTop: 16,
    borderRadius: 14,
    backgroundColor: '#792729',
    overflow: 'hidden',
  },
  photo: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  playback: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
  },
});
