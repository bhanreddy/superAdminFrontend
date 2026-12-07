import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { ContactRound, Moon, Sun, X } from 'lucide-react-native';
import { MotionPressable } from '../../ui/MotionPressable';
import { useTheme } from '../../../contexts/ThemeContext';
import { salesColors } from '../../../constants/experienceColors';
import { borderRadius, theme } from '../../../constants/theme';
import { lanyardBrand, profileDetails, profileInitials, type WorkspaceProfileProps } from './profileDetails';

function Badge({ profile }: { profile: WorkspaceProfileProps }) {
  const { isDark, reducedMotion } = useTheme();
  const paint = salesColors[isDark ? 'dark' : 'light'];
  const [flipped, setFlipped] = useState(false);
  const rotation = useSharedValue(0);
  const swing = useSharedValue(0);
  const pull = useSharedValue(0);
  React.useEffect(() => {
    swing.value = reducedMotion ? 0 : withSequence(withTiming(-8, { duration: 100 }), withSpring(0, { damping: 8, stiffness: 120 }));
  }, [reducedMotion, swing]);
  const grab = useMemo(() => Gesture.Pan().enabled(!reducedMotion).minDistance(8)
    .onUpdate((event) => {
      swing.value = Math.max(-32, Math.min(32, event.translationX / 4));
      pull.value = Math.max(-8, Math.min(66, event.translationY * 0.38));
    })
    .onFinalize(() => {
      swing.value = withSpring(0, { damping: 10, stiffness: 140 });
      pull.value = withSpring(0, { damping: 12, stiffness: 150 });
    }), [reducedMotion, swing, pull]);
  const lanyardMotion = useAnimatedStyle(() => ({
    transform: [{ translateY: pull.value }, { rotateZ: `${swing.value}deg` }],
  }));
  const frontMotion = useAnimatedStyle(() => ({
    opacity: rotation.value < 90 ? 1 : 0,
    transform: [{ perspective: 1000 }, { rotateY: `${-rotation.value}deg` }],
  }));
  const backMotion = useAnimatedStyle(() => ({
    opacity: rotation.value >= 90 ? 1 : 0,
    transform: [{ perspective: 1000 }, { rotateY: `${interpolate(rotation.value, [0, 180], [180, 0])}deg` }],
  }));
  const flip = () => {
    const destination = flipped ? 0 : 180;
    setFlipped(!flipped);
    rotation.value = reducedMotion ? destination : withTiming(destination, { duration: 380 });
  };
  const cardPaint = { backgroundColor: paint.surface, borderColor: paint.line };
  return <Animated.View style={[styles.lanyard, lanyardMotion]}>
    <View style={styles.straps} accessible={false}>
      <View style={[styles.strap, styles.strapLeft]}><Text style={styles.strapText}>{lanyardBrand}</Text></View>
      <View style={[styles.strap, styles.strapRight]}><Text style={styles.strapText}>{lanyardBrand}</Text></View>
    </View>
    <View style={styles.clip} />
    <GestureDetector gesture={grab}>
      <View collapsable={false}>
        <View style={styles.cardStack}>
          <Animated.View accessibilityElementsHidden={flipped} importantForAccessibility={flipped ? 'no-hide-descendants' : 'auto'}
            style={[styles.face, cardPaint, frontMotion]}>
            <LinearGradient colors={[salesColors.heroEnd, salesColors.heroStart]} style={styles.portrait}>
              <Text style={styles.initials}>{profileInitials(profile.name)}</Text>
            </LinearGradient>
            <Text style={[styles.name, { color: paint.ink }]}>{profile.name}</Text>
            {profile.role && <Text style={{ color: paint.muted }}>{profile.role}</Text>}
            {profile.workspace && <Text style={{ color: paint.muted }}>{profile.workspace}</Text>}
            <Text style={[styles.hint, { color: paint.muted }]}>Tap to flip</Text>
          </Animated.View>
          <Animated.View accessibilityElementsHidden={!flipped} importantForAccessibility={!flipped ? 'no-hide-descendants' : 'auto'}
            style={[styles.face, styles.back, cardPaint, backMotion]}>
            <Text style={[styles.name, { color: paint.ink }]}>Account details</Text>
            {profileDetails(profile).map(([label, value]) => <View key={label}>
              <Text style={[theme.typography.caption, { color: paint.muted }]}>{label}</Text>
              <Text selectable style={[theme.typography.bodySmall, { color: paint.ink }]}>{value}</Text>
            </View>)}
          </Animated.View>
        </View>
        <MotionPressable style={StyleSheet.absoluteFill} accessibilityRole="button"
          accessibilityLabel={flipped ? 'Show front of account ID' : 'Show account details'} onPress={flip} />
      </View>
    </GestureDetector>
  </Animated.View>;
}

export function WorkspaceProfile(profile: WorkspaceProfileProps) {
  const { isDark, reducedMotion, toggleTheme, colors } = useTheme();
  const paint = salesColors[isDark ? 'dark' : 'light'];
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return <>
    <MotionPressable accessibilityRole="button" accessibilityLabel="Open account ID" onPress={() => setOpen(true)} style={styles.trigger}>
      <LinearGradient colors={[salesColors.heroEnd, salesColors.heroStart]} style={styles.avatar}>
        <Text style={styles.avatarText}>{profileInitials(profile.name)}</Text>
      </LinearGradient>
      {!profile.compact && <View style={styles.triggerCopy}>
        <Text numberOfLines={1} style={[theme.typography.label, { color: paint.ink }]}>{profile.name}</Text>
        <Text numberOfLines={1} style={[theme.typography.caption, { color: paint.muted }]}>{[profile.role, profile.employeeId].filter(Boolean).join(' · ')}</Text>
      </View>}
    </MotionPressable>
    <Modal visible={open} transparent animationType={reducedMotion ? 'none' : 'fade'} onRequestClose={close}>
      <GestureHandlerRootView style={[styles.modal, { backgroundColor: colors.backdrop }]}>
        <MotionPressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss account ID" onPress={close} />
        <View style={[styles.drawer, { backgroundColor: paint.canvas, borderColor: paint.line }]} accessibilityViewIsModal>
          <View style={[styles.drawerHeader, { borderColor: paint.line, backgroundColor: paint.surface }]}>
            <ContactRound size={21} color={paint.action} />
            <Text accessibilityRole="header" style={[styles.drawerTitle, { color: paint.ink }]}>Nexsyrus ID</Text>
            <MotionPressable accessibilityRole="button" accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'} style={styles.iconButton} onPress={toggleTheme}>
              {isDark ? <Sun size={19} color={paint.action} /> : <Moon size={19} color={paint.action} />}
            </MotionPressable>
            <MotionPressable accessibilityRole="button" accessibilityLabel="Close account ID" style={styles.iconButton} onPress={close}>
              <X size={21} color={paint.muted} />
            </MotionPressable>
          </View>
          <ScrollView contentContainerStyle={styles.drawerContent}>{open && <Badge profile={profile} />}</ScrollView>
        </View>
      </GestureHandlerRootView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', minHeight: 44, minWidth: 44, paddingHorizontal: 5, gap: 8 },
  triggerCopy: { maxWidth: 150, gap: 2 },
  avatar: { width: 34, height: 34, borderRadius: borderRadius.sm, justifyContent: 'center', alignItems: 'center' },
  avatarText: { fontSize: 12, color: salesColors.heroInk, fontWeight: '700' },
  modal: { flex: 1, alignItems: 'flex-end' },
  drawer: { flex: 1, width: '100%', maxWidth: 548, borderLeftWidth: 1 },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 8, borderBottomWidth: 1 },
  drawerTitle: { ...theme.typography.body, fontWeight: '700', flex: 1 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  drawerContent: { paddingHorizontal: 18, paddingBottom: 90 },
  lanyard: { alignSelf: 'center', width: '100%', maxWidth: 316, transformOrigin: 'center top' },
  straps: { height: 98, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20 },
  strap: { width: 19, height: 112, borderRadius: 4, backgroundColor: '#23252E', justifyContent: 'center', alignItems: 'center' },
  strapLeft: { transform: [{ rotateZ: '-21deg' }] },
  strapRight: { transform: [{ rotateZ: '21deg' }] },
  strapText: { color: '#E5E7EF', fontWeight: '700', fontSize: 8, width: 70, textAlign: 'center', transform: [{ rotateZ: '90deg' }] },
  clip: { width: 24, height: 27, alignSelf: 'center', backgroundColor: '#BAC6D3', borderRadius: 6, borderColor: '#8492A5', borderWidth: 3 },
  cardStack: { minHeight: 370 },
  face: { flex: 1, padding: 16, gap: 8, borderRadius: borderRadius.xl, borderWidth: 1, backfaceVisibility: 'hidden' },
  back: { ...StyleSheet.absoluteFillObject, gap: 8 },
  portrait: { height: 177, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 76, fontWeight: '700', color: salesColors.heroInk },
  name: { ...theme.typography.h3, fontWeight: '700' },
  hint: { ...theme.typography.caption, marginTop: 'auto', textAlign: 'center' },
});
