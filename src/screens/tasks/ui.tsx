import React, { useState, useRef } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Platform } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { brandColors as b } from '../../constants/experienceColors';
import { problem, show, Fields } from '../../api/tasks';
export const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  stack: { gap: 14 },
  grow: { flex: 1, minWidth: 145 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 14, minHeight: 44 },
  card: { borderRadius: 16, borderWidth: 1, padding: 18, gap: 12 },
  page: { gap: 18, paddingBottom: 120 },
});
export function Txt({ children, muted, bold, size = 14, color, style }: any) {
  const { colors } = useTheme();
  return (
    <Text
      selectable
      style={[
        {
          fontSize: size,
          lineHeight: Math.round(size * 1.43),
          fontWeight: bold ? '700' : '400',
          color: color || (muted ? colors.textSecondary : colors.textPrimary),
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}
export function Row({ children, style }: any) {
  return <View style={[s.row, style]}>{children}</View>;
}
export function Card({ children, style }: any) {
  const { colors } = useTheme();
  return (
    <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }, style]}>{children}</View>
  );
}
export function Action({ title, onPress, primary, disabled, icon }: any) {
  return (
    <Button
      title={title}
      size="sm"
      disabled={!!disabled}
      variant={primary ? 'primary' : 'outline'}
      onPress={onPress}
      icon={icon}
    />
  );
}
export function Pill({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const { colors, isDark } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      onPress={onPress}
      style={({ pressed }) => ({
        borderWidth: 1,
        borderColor: active ? b.red : colors.border,
        backgroundColor: active ? (isDark ? b.redNight : b.redSoft) : colors.card,
        borderRadius: 20,
        minHeight: 38,
        paddingHorizontal: 14,
        justifyContent: 'center',
        opacity: pressed ? 0.65 : 1,
      })}
    >
      <Text
        style={{
          fontSize: 13,
          fontWeight: '600',
          color: active ? (isDark ? b.redBright : b.redDark) : colors.textPrimary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function Tag({ value }: { value: string }) {
  const { colors, isDark } = useTheme();
  const [ink, fill] = ['ready', 'done', 'passed'].includes(value)
    ? [colors.success, colors.successDim]
    : ['blocked', 'changes_requested', 'P0', 'revalidation', 'overdue'].includes(value)
    ? [isDark ? b.redBright : b.redDark, isDark ? b.redNight : b.redSoft]
    : ['waiting', 'in_review', 'P1'].includes(value)
    ? [isDark ? b.amberBright : b.amber, isDark ? '#43351F' : b.honeySoft]
    : [colors.textSecondary, colors.inputBg];
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: 9,
        paddingVertical: 5,
        borderRadius: 7,
        backgroundColor: fill,
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: '700', color: ink }}>{show(value)}</Text>
    </View>
  );
}
type Control = {
  label: string;
  value?: string;
  set: (v: string) => void;
  placeholder?: string;
  multi?: boolean;
  items?: string[][];
  blank?: string;
};
export function Field({ label, value, set, placeholder, multi, items, blank }: Control) {
  const { colors } = useTheme();
  const style = { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary };
  return (
    <View style={{ gap: 6, flexGrow: 1, minWidth: multi ? '100%' : 170, maxWidth: '100%' }}>
      <Txt size={13} bold>
        {label}
      </Txt>
      {items ? (
        <View style={[s.input, style, { paddingHorizontal: 3, overflow: 'hidden', justifyContent: 'center' }]}>
          <Picker
            accessibilityLabel={label}
            selectedValue={value || ''}
            onValueChange={(v) => set(String(v))}
            dropdownIconColor={colors.textPrimary}
            style={{
              color: colors.textPrimary,
              backgroundColor: colors.inputBg,
              ...(Platform.OS === 'web' ? { height: 40, borderWidth: 0, fontSize: 14 } : {}),
            }}
            itemStyle={{ color: colors.textPrimary, height: 120 }}
          >
            {blank !== undefined && <Picker.Item value="" label={blank} />}
            {items.map(([id, name]) => (
              <Picker.Item key={id} value={id} label={name} />
            ))}
          </Picker>
        </View>
      ) : (
        <TextInput
          accessibilityLabel={label}
          value={value || ''}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          onChangeText={set}
          multiline={multi}
          autoCapitalize="none"
          style={[s.input, style, multi && { paddingVertical: 10, minHeight: 82, textAlignVertical: 'top' }]}
        />
      )}
    </View>
  );
}
export function useForm(initial: Fields = {}) {
  const [values, setValues] = useState(initial);
  const set = (k: string, v: string) => setValues((x) => ({ ...x, [k]: v }));
  const field = (k: string, label: string, rest: Partial<Control> = {}) => (
    <Field key={k} label={label} value={values[k]} set={(v) => set(k, v)} {...rest} />
  );
  return { values, set, field, setValues };
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [message, set] = useState(''),
    guard = useRef(false);
  async function run(fn: () => Promise<any>) {
    if (guard.current) return;
    guard.current = true;
    setBusy(true);
    set('');
    try {
      await fn();
    } catch (e) {
      set(problem(e));
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }
  return {
    busy,
    run,
    set,
    error: message ? (
      <View accessibilityRole="alert">
        <Txt color={b.rose} bold>
          {message}
        </Txt>
      </View>
    ) : null,
  };
}
