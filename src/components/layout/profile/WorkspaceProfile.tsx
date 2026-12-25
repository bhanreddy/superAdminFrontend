import React, { useMemo, useState } from 'react';
import { Image, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { getDocumentAsync } from 'expo-document-picker';
import { Camera, ChevronRight, ContactRound, KeyRound, Moon, RotateCw, Sun, X } from 'lucide-react-native';
import { MotionPressable } from '../../ui/MotionPressable';
import { useTheme } from '../../../contexts/ThemeContext';
import { salesColors } from '../../../constants/experienceColors';
import { borderRadius, theme } from '../../../constants/theme';
import { lanyardBrand, profileDetails, profileInitials, type WorkspaceProfileProps } from './profileDetails';
import { checkProfilePhotoSize, profilePhotoHelp, profilePhotoTypes, useProfilePhoto } from './useProfilePhoto';

function Badge({ profile, photo }: { profile: WorkspaceProfileProps; photo: string | null }) {
  const { isDark, reducedMotion } = useTheme();
  const paint = salesColors[isDark ? 'dark' : 'light'];
  const [flipped, setFlipped] = useState(false);
  const [backHeight, setBackHeight] = useState(368);
  const rotation = useSharedValue(0);
  const swing = useSharedValue(0);
  const pull = useSharedValue(0);
  React.useEffect(() => {
    swing.value = reducedMotion ? 0 : withSpring(0, { damping: 15, stiffness: 150, velocity: -44 });
  }, [reducedMotion, swing]);
  const grab = useMemo(() => Gesture.Pan().enabled(!reducedMotion).activeOffsetX([-8, 8]).failOffsetY([-12, 12])
    .onUpdate((event) => {
      swing.value = Math.max(-12, Math.min(12, event.translationX / 8));
      pull.value = Math.max(-12, Math.min(32, event.translationY * 0.38));
    })
    .onFinalize(() => {
      swing.value = withSpring(0, { damping: 15, stiffness: 150 });
      pull.value = withSpring(0, { damping: 17, stiffness: 160 });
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
    transform: [{ perspective: 1000 }, { rotateY: `${180 - rotation.value}deg` }],
  }));
  const flip = () => {
    const destination = flipped ? 0 : 180;
    setFlipped(!flipped);
    rotation.value = reducedMotion ? destination : withTiming(destination, { duration: 440, easing: Easing.bezier(.25, .75, .2, 1) });
  };
  const cardPaint = { backgroundColor: paint.surface, borderColor: paint.line };
  const caption = (label: string) => <View style={[styles.captionRow, { borderColor: paint.line }]}>
    <RotateCw size={13} color={paint.action} />
    <Text style={[styles.caption, { color: paint.action }]}>{label}</Text>
  </View>;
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
            style={[styles.face, cardPaint, { minHeight: backHeight }, frontMotion]}>
            <LinearGradient colors={['#5A43AB', '#21173E']} style={styles.cover}>
              <View style={styles.wordmark}><ContactRound size={15} color="#F2EBFF" /><Text style={styles.wordmarkText}>NexSyrus</Text></View>
              <LinearGradient colors={['#7761CE', '#38257B']} style={styles.portrait}>
                <Text style={styles.initials}>{profileInitials(profile.name)}</Text>
                {photo && <Image source={{ uri: photo }} style={styles.photo} fadeDuration={0} />}
              </LinearGradient>
            </LinearGradient>
            <Text style={[styles.name, { color: paint.ink }]}>{profile.name}</Text>
            {profile.role && <Text style={[styles.role, { color: paint.action }]}>{profile.role}</Text>}
            {profile.workspace && <Text style={[styles.caption, { color: paint.muted }]}>{profile.workspace}</Text>}
            {profile.employeeId && <Text style={[styles.employee, { color: paint.ink }]}>
              <Text style={{ color: paint.muted }}>Employee ID </Text>{profile.employeeId}
            </Text>}
            {caption('View details')}
          </Animated.View>
          <Animated.View accessibilityElementsHidden={!flipped} importantForAccessibility={!flipped ? 'no-hide-descendants' : 'auto'}
            onLayout={({ nativeEvent }) => setBackHeight(nativeEvent.layout.height)}
            style={[styles.face, styles.back, cardPaint, backMotion]}>
            <View style={[styles.detailsHeading, { backgroundColor: paint.inset }]}>
              <ContactRound size={17} color={paint.action} /><Text style={[styles.role, { color: paint.action }]}>Account details</Text>
            </View>
            {profileDetails(profile).map(([label, value]) => <View key={label}>
              <Text style={[theme.typography.caption, { color: paint.muted }]}>{label}</Text>
              <Text style={[theme.typography.bodySmall, { color: paint.ink }]}>{value}</Text>
            </View>)}
            {caption('Back to portrait')}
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
  const { photo, busy, notice, uploadPhoto } = useProfilePhoto(profile.accountId);
  const close = () => setOpen(false);
  const choosePhoto = () => uploadPhoto(async () => {
    const result = await getDocumentAsync({ type: profilePhotoTypes, copyToCacheDirectory: true });
    if (result.canceled) return null;
    const file = result.assets[0];
    checkProfilePhotoSize(file.size);
    const form = new FormData();
    form.append('photo', { uri: file.uri, name: file.name, type: file.mimeType || 'application/octet-stream' } as unknown as Blob);
    return form;
  });
  return <>
    <MotionPressable accessibilityRole="button" accessibilityLabel="Open account ID" onPress={() => setOpen(true)} style={styles.trigger}>
      <LinearGradient colors={[salesColors.heroEnd, salesColors.heroStart]} style={styles.avatar}>
        <Text style={styles.avatarText}>{profileInitials(profile.name)}</Text>
        {photo && <Image source={{ uri: photo }} style={styles.photo} fadeDuration={0} />}
      </LinearGradient>
      {!profile.compact && <View style={styles.triggerCopy}>
        <Text numberOfLines={1} style={[theme.typography.label, { color: paint.ink }]}>{profile.name}</Text>
        <Text numberOfLines={1} style={[theme.typography.caption, { color: paint.muted }]}>{profile.role || profile.employeeId}</Text>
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
          <ScrollView contentContainerStyle={styles.drawerContent}>
            {open && <Badge profile={profile} photo={photo} />}
            {!!profile.accountId && <View style={styles.photoSettings}>
              <View style={[styles.photoRow, { backgroundColor: paint.surface, borderColor: paint.line }]}>
                <View style={[styles.photoIcon, { backgroundColor: paint.inset }]}><Camera size={18} color={paint.action} /></View>
                <View style={styles.photoCopy}>
                  <Text style={[styles.role, { color: paint.ink }]}>Profile photo</Text>
                  <Text style={[styles.caption, { color: paint.muted }]}>{profilePhotoHelp}</Text>
                </View>
                <MotionPressable onPress={choosePhoto} disabled={busy} accessibilityRole="button" accessibilityHint={profilePhotoHelp}
                  accessibilityState={{ busy, disabled: busy }} style={styles.photoButton}>
                  <Text style={styles.photoButtonLabel}>{busy ? 'Saving…' : photo ? 'Change photo' : 'Upload photo'}</Text>
                </MotionPressable>
              </View>
              <Text accessibilityLiveRegion="polite" style={[styles.caption, { color: notice?.error ? colors.error : paint.muted }]}>{notice?.text}</Text>
              {profile.onChangePassword && <MotionPressable accessibilityRole="button"
                onPress={() => { close(); profile.onChangePassword?.(); }}
                style={[styles.photoRow, { backgroundColor: paint.surface, borderColor: paint.line }]}>
                <View style={[styles.photoIcon, { backgroundColor: paint.inset }]}><KeyRound size={18} color={paint.action} /></View>
                <Text style={[styles.role, { color: paint.ink, flex: 1 }]}>Change password</Text>
                <ChevronRight size={17} color={paint.muted} />
              </MotionPressable>}
            </View>}
          </ScrollView>
        </View>
      </GestureHandlerRootView>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  trigger: { flexDirection: 'row', alignItems: 'center', minHeight: 44, minWidth: 44, paddingHorizontal: 5, gap: 8 },
  triggerCopy: { maxWidth: 150, gap: 2 },
  avatar: { width: 34, height: 34, borderRadius: borderRadius.sm, justifyContent: 'center', alignItems: 'center', overflow: 'hidden' },
  avatarText: { fontSize: 12, color: salesColors.heroInk, fontWeight: '700' },
  modal: { flex: 1, alignItems: 'flex-end' },
  drawer: { flex: 1, width: '100%', maxWidth: 548, borderLeftWidth: 1 },
  drawerHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8, gap: 8, borderBottomWidth: 1 },
  drawerTitle: { ...theme.typography.body, fontWeight: '700', flex: 1 },
  iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  drawerContent: { paddingHorizontal: 16, paddingBottom: 22 },
  lanyard: { alignSelf: 'center', width: '100%', maxWidth: 316, transformOrigin: 'center top' },
  straps: { height: 98, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 20 },
  strap: { width: 19, height: 112, borderRadius: 4, backgroundColor: '#23252E', justifyContent: 'center', alignItems: 'center' },
  strapLeft: { transform: [{ rotateZ: '-21deg' }] },
  strapRight: { transform: [{ rotateZ: '21deg' }] },
  strapText: { color: '#E5E7EF', fontWeight: '700', fontSize: 8, width: 70, textAlign: 'center', transform: [{ rotateZ: '90deg' }] },
  clip: { width: 26, height: 22, alignSelf: 'center', backgroundColor: '#CCC7DF', borderRadius: 6, borderColor: '#8B88A5', borderWidth: 2 },
  cardStack: { position: 'relative' },
  face: { minHeight: 368, padding: 13, gap: 5, borderRadius: 22, borderWidth: 1, backfaceVisibility: 'hidden' },
  back: { position: 'absolute', top: 0, left: 0, right: 0, padding: 16, gap: 5 },
  cover: { height: 175, paddingTop: 25, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  wordmark: { position: 'absolute', top: 11, left: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  wordmarkText: { fontSize: 11, fontWeight: '700', color: '#F2EBFF' },
  portrait: { width: 108, height: 108, borderRadius: 54, borderWidth: 2, borderColor: '#E4D7FF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  initials: { fontSize: 38, fontWeight: '700', color: salesColors.heroInk },
  name: { ...theme.typography.h3, fontWeight: '700', marginTop: 8 },
  role: { ...theme.typography.bodySmall, fontWeight: '700' },
  caption: { ...theme.typography.caption },
  employee: { ...theme.typography.caption, marginTop: 3, fontWeight: '600' },
  captionRow: { paddingTop: 10, marginTop: 'auto', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6 },
  detailsHeading: { padding: 9, borderRadius: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  photoSettings: { width: '100%', maxWidth: 414, alignSelf: 'center', marginTop: 46, gap: 6 },
  photoRow: { padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 15, borderWidth: 1 },
  photoIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  photoCopy: { flex: 1, gap: 2 },
  photoButton: { minHeight: 44, paddingHorizontal: 10, borderRadius: 9, backgroundColor: salesColors.actionFill, justifyContent: 'center' },
  photoButtonLabel: { fontSize: 12, fontWeight: '700', color: salesColors.heroInk },
});
