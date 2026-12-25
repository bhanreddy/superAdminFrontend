import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { ChevronLeft, ScanLine } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from '../ui/Button';
import { BookCamera } from './BookCamera';

export function BookScanSheet({
  label,
  title,
  busy,
  dirty,
  notice,
  error,
  onRead,
  reset,
  children,
}: {
  label?: string;
  title?: string;
  busy: boolean;
  dirty: boolean;
  notice: string;
  error: string;
  onRead: (value: string) => Promise<void>;
  reset: () => void;
  children?: React.ReactNode;
}) {
  const { colors: c } = useTheme();
  const router = useRouter(),
    navigation = useNavigation();
  const [focused, focus] = useState(false),
    [foreground, active] = useState(AppState.currentState === 'active');
  const [manual, type] = useState(false),
    [value, enter] = useState(''),
    [warning, warn] = useState('');
  const [discard, confirmDiscard] = useState<(() => void) | null>(null);
  const consumed = useRef(false),
    allowExit = useRef(false),
    sheet = useRef<ScrollView>(null);
  const callback = useRef(onRead);
  callback.current = onRead;
  useFocusEffect(
    useCallback(() => {
      focus(true);
      return () => focus(false);
    }, []),
  );
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => active(state === 'active'));
    return () => sub.remove();
  }, []);
  useEffect(
    () =>
      navigation.addListener('beforeRemove', (event) => {
        if (allowExit.current || (!busy && !dirty)) return;
        event.preventDefault();
        if (!busy)
          confirmDiscard(() => () => {
            allowExit.current = true;
            navigation.dispatch(event.data.action);
          });
      }),
    [navigation, busy, dirty],
  );
  useEffect(() => {
    if (Platform.OS !== 'web' || !dirty) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', prevent);
    return () => window.removeEventListener('beforeunload', prevent);
  }, [dirty]);
  useEffect(() => {
    if (!label || notice) sheet.current?.scrollTo({ y: 0, animated: false });
  }, [label, notice]);
  const back = () => {
    // The on-screen back action already asked about dirty edits.
    allowExit.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/(app)' as never);
  };
  const restart = () => {
    consumed.current = false;
    warn('');
    type(false);
    enter('');
    reset();
  };
  const ask = (action: () => void) => (dirty ? confirmDiscard(() => action) : action());
  const read = useCallback((raw: string) => {
    if (consumed.current) return;
    consumed.current = true;
    if (typeof raw !== 'string' || raw.length !== 39 || !/^SIMS1[PST]-[0-9A-F]{32}$/.test(raw)) {
      warn(
        'Use the QR printed in a NexMaxx book. Review codes, links and other QR codes cannot open lessons here.',
      );
      return;
    }
    warn('');
    enter('');
    void callback.current(raw);
  }, []);
  const fail = useCallback((s: string) => {
    consumed.current = true;
    warn(s);
  }, []);
  const issue = warning || error;
  const button = (label: string, action: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={busy}
      onPress={() => ask(action)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, opacity: busy ? 0.45 : 1 }}
    >
      {action === back ? (
        <ChevronLeft size={20} color={c.primary} />
      ) : (
        <ScanLine size={18} color={c.primary} />
      )}
      <Text style={{ color: c.primary, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1, backgroundColor: c.background }}
    >
      <View style={{ width: '100%', maxWidth: 820, alignSelf: 'center', flex: 1 }}>
        <View
          style={{
            paddingHorizontal: 16,
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            minHeight: 54,
          }}
        >
          {button('Back', back)}
          {label ? (
            button('Scan another', restart)
          ) : (
            <Text style={{ color: c.textSecondary, fontWeight: '700' }}>NexMaxx SmartQR</Text>
          )}
        </View>
        {discard && (
          <View style={{ padding: 16, gap: 10, backgroundColor: c.card }}>
            <Text style={{ color: c.textPrimary, fontWeight: '600' }}>
              Discard unsaved changes to this page?
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Button size="sm" title="Keep editing" onPress={() => confirmDiscard(null)} />
              <Button
                size="sm"
                title="Discard changes"
                variant="outline"
                onPress={() => {
                  confirmDiscard(null);
                  discard();
                }}
              />
            </View>
          </View>
        )}
        {label && (
          <View
            style={{
              padding: 16,
              gap: 5,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              backgroundColor: c.card,
              borderBottomWidth: 1,
              borderColor: c.border,
            }}
          >
            <Text style={{ color: c.primary, fontWeight: '700', fontSize: 13 }}>{label}</Text>
            <Text
              numberOfLines={2}
              accessibilityRole="header"
              style={{ fontSize: 21, fontWeight: '800', color: c.textPrimary }}
            >
              {title}
            </Text>
            {!!notice && (
              <Text accessibilityLiveRegion="polite" style={{ color: c.textSecondary }}>
                {notice}
              </Text>
            )}
            {busy && <ActivityIndicator color={c.primary} />}
          </View>
        )}
        {!!issue && (
          <View style={{ gap: 8, padding: 14, backgroundColor: c.card }}>
            <Text accessibilityLiveRegion="assertive" style={{ color: c.error, lineHeight: 20 }}>
              {issue}
            </Text>
            {!label && <Button title="Scan again" variant="outline" onPress={restart} />}
          </View>
        )}
        <ScrollView
          ref={sheet}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 60, gap: 14 }}
          pointerEvents={discard || busy ? 'none' : 'auto'}
        >
          {label ? (
            children
          ) : (
            <View style={{ padding: 18, gap: 14, maxWidth: 460, width: '100%', alignSelf: 'center' }}>
              <Text
                accessibilityRole="header"
                style={{ fontSize: 25, fontWeight: '800', color: c.textPrimary }}
              >
                Scan a book QR
              </Text>
              <Text style={{ color: c.textSecondary, lineHeight: 21 }}>
                Centre one code in the frame. Check the class, subject and page before editing.
              </Text>
              {busy ? (
                <View style={{ padding: 45, gap: 12 }}>
                  <ActivityIndicator color={c.primary} />
                  <Text style={{ color: c.textSecondary, textAlign: 'center' }}>Finding this page…</Text>
                </View>
              ) : (
                !manual &&
                !issue && (
                  <View
                    style={{
                      width: '100%',
                      aspectRatio: 1,
                      borderRadius: 22,
                      overflow: 'hidden',
                      backgroundColor: '#10243A',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    {focused && foreground && <BookCamera read={read} fail={fail} />}
                    <View
                      pointerEvents="none"
                      style={{
                        position: 'absolute',
                        width: '62%',
                        aspectRatio: 1,
                        borderWidth: 2,
                        borderColor: '#70EAC4',
                        borderRadius: 16,
                      }}
                    />
                  </View>
                )
              )}
              {!busy &&
                (manual ? (
                  <>
                    <TextInput
                      accessibilityLabel="Book QR value"
                      autoCapitalize="none"
                      autoCorrect={false}
                      placeholder="Paste the 39-character QR value"
                      placeholderTextColor={c.textSecondary}
                      style={{
                        color: c.textPrimary,
                        borderColor: c.border,
                        borderRadius: 12,
                        borderWidth: 1,
                        padding: 14,
                        backgroundColor: c.card,
                      }}
                      value={value}
                      onChangeText={(v) => {
                        consumed.current = false;
                        warn('');
                        enter(v);
                      }}
                    />
                    <Button title="Open edit sheet" disabled={!value} onPress={() => read(value)} />
                    <Button title="Use camera" variant="outline" onPress={restart} />
                  </>
                ) : (
                  <Button
                    title="Enter QR value instead"
                    variant="outline"
                    onPress={() => {
                      restart();
                      type(true);
                    }}
                  />
                ))}
              <Text style={{ fontSize: 13, lineHeight: 19, color: c.textSecondary }}>
                Only the QR value is sent to SchoolIMS. Camera images stay on this device.
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
