import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { ClipboardList, FileText, ListChecks } from 'lucide-react-native';
import type { SalesTrackId, WorkflowVariant } from '../../../content/schoolSalesPlaybook';
import WorkflowScene from './WorkflowScene';

export const coverPhotos: Record<SalesTrackId, { source: ImageSourcePropType; description: string }> = {
  // Haseeb Modi, Unsplash / T921iC2fkJk
  first: { source: require('../../../../assets/sales-playbook/classroom.jpg'), description: 'Rows of wooden desks in a classroom in Chennai' },
  // Jakub Żerdzicki, Unsplash / 1rm4_SojyNM
  existing: { source: require('../../../../assets/sales-playbook/records.jpg'), description: 'A person writing in a notebook beside a laptop' },
};

export const trackColors = {
  first: { accent: '#A8E5CC', deep: '#103530', ink: '#123A31', paper: '#E3EDE5' },
  existing: { accent: '#F4CC9E', deep: '#30271F', ink: '#52351F', paper: '#F3E8DC' },
};

export function PlaybookReveal({ children, reducedMotion }: { children: React.ReactNode; reducedMotion: boolean }) {
  const entrance = useRef(new Animated.Value(reducedMotion ? 1 : 0)).current;
  useEffect(() => {
    if (reducedMotion) {
      entrance.setValue(1);
      return;
    }
    entrance.setValue(0);
    const animation = Animated.timing(entrance, {
      toValue: 1,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [entrance, reducedMotion]);

  return <Animated.View style={{
    opacity: entrance.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }),
    transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [9, 0] }) }],
  }}>{children}</Animated.View>;
}

export function WorkflowArt({ track, variant, reducedMotion }: { track: SalesTrackId; variant: WorkflowVariant; reducedMotion: boolean }) {
  const palette = trackColors[track];
  return (
    <View style={[art.stage, { backgroundColor: palette.paper }]} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
      <View style={art.cards}>
        {[ClipboardList, FileText, ListChecks].map((Icon, index) => (
          <View key={index} style={[art.tile, {
            borderColor: palette.ink + '29',
            backgroundColor: index === 2 ? palette.accent : '#FFFDF7',
            transform: [{ translateY: (1 - index) * 14 }],
          }]}>
            <Icon color={palette.ink} size={29} strokeWidth={1.5} />
            <View style={[art.line, { backgroundColor: palette.ink + '2D' }]} />
          </View>
        ))}
      </View>
      <WorkflowScene track={track} variant={variant} reducedMotion={reducedMotion} />
    </View>
  );
}

const art = StyleSheet.create({
  stage: { aspectRatio: 1.65, overflow: 'hidden', justifyContent: 'center' },
  cards: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 18 },
  tile: { flex: 1, maxWidth: 89, height: 91, borderRadius: 13, borderWidth: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  line: { width: 23, height: 2, borderRadius: 2 },
});
