import React from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { borderRadius, theme } from '../../constants/theme';
import { Choice, Copy, indiaDate } from '../territory/territoryUi';
import { VisitDatePicker, visitDateOffset } from '../visits/VisitDatePicker';
import { salesFilledProps, useSalesLayout } from './salesUi';
import { salesColors } from '../../constants/experienceColors';
import type { Fields } from '../../services/salesWorkspace';

export function SalesButton(props: React.ComponentProps<typeof Button>) {
  if (props.variant && props.variant !== 'primary') return <Button {...props} />;
  return (
    <Button {...salesFilledProps} {...props} style={[{ backgroundColor: salesColors.actionFill }, props.style]} />
  );
}

const gap = theme.spacing;
export const ui = StyleSheet.create({
  page: {
    padding: gap.md,
    gap: gap.md,
    paddingBottom: gap['4xl'],
    alignSelf: 'center',
    width: '100%',
    maxWidth: 1500,
  },
  group: { gap: gap.md },
  stack: { gap: gap.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: gap.sm },
  spread: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: gap.sm,
  },
  grow: { flex: 1, minWidth: 0 },
  cell: { flex: 1, minWidth: 136, gap: gap.xs },
  half: { flex: 1, minWidth: 245, gap: gap.sm },
  line: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: gap.sm, gap: gap.sm },
  panel: { borderWidth: 1, borderRadius: borderRadius.lg, padding: gap.md, gap: gap.sm },
  title: { ...theme.typography.h3, fontSize: 18, fontWeight: '700' },
  amount: { fontWeight: '700', fontSize: 20, fontVariant: ['tabular-nums'] },
  body: { fontSize: 15, fontWeight: '500', lineHeight: 21 },
  caption: { fontSize: 13, fontWeight: '500', lineHeight: 18 },
  track: { height: 6, borderRadius: borderRadius.md, overflow: 'hidden' },
  button: { minHeight: 44 },
  rail: { gap: gap.sm, paddingVertical: gap.xs },
});
export function Line({ children }: { children: React.ReactNode }) {
  const { palette } = useSalesLayout();
  return <View style={[ui.line, { borderColor: palette.line }]}>{children}</View>;
}
export function Fact({ name, value }: { name: string; value?: string | number | null }) {
  const { palette } = useSalesLayout();
  return (
    <View style={ui.cell}>
      <Text style={[ui.caption, { color: palette.muted }]}>{name}</Text>
      <Text selectable style={[ui.body, { color: palette.ink }]}>
        {value == null || value === '' ? '—' : value}
      </Text>
    </View>
  );
}
export function Call({ phone, onError }: { phone?: string; onError: (text: string) => void }) {
  return phone ? (
    <Button
      variant="outline"
      title="Call"
      style={ui.button}
      onPress={() =>
        Linking.openURL('tel:' + phone.replace(/[^0-9+]/g, '')).catch(() =>
          onError('Calling is unavailable on this device.')
        )
      }
    />
  ) : null;
}
export type FormProps = { fields: Fields; set: (key: string, value: string) => void };
export function Form({
  fields,
  set,
  items,
}: {
  items: readonly (readonly [string, string, ('money' | 'text' | 'long' | 'number' | 'email' | 'tel')?])[];
} & FormProps) {
  return (
    <View style={ui.row}>
      {items.map(([key, name, type]) => (
        <View key={key} style={type === 'long' ? { width: '100%' } : ui.half}>
          <Input
            label={name}
            value={String(fields[key] ?? '')}
            accessibilityLabel={name}
            onChangeText={(v) => set(key, v)}
            inputMode={
              type === 'email'
                ? 'email'
                : type === 'money'
                ? 'decimal'
                : type === 'number'
                ? 'numeric'
                : type === 'tel'
                ? 'tel'
                : 'text'
            }
            autoCapitalize={type === 'email' ? 'none' : 'sentences'}
            maxLength={type === 'long' ? 800 : 180}
            multiline={type === 'long'}
          />
        </View>
      ))}
    </View>
  );
}
export function Day({
  fields,
  set,
  name = 'date',
  title = 'Choose date',
}: FormProps & { name?: string; title?: string }) {
  return (
    <VisitDatePicker
      label={title}
      earliest={indiaDate()}
      latest={visitDateOffset(1095)}
      value={fields[name]}
      onChange={(v) => set(name, v)}
    />
  );
}
export function When(props: FormProps) {
  const { fields, set } = props;
  return (
    <View style={ui.stack}>
      <Day {...props} />
      <Copy>Time in India</Copy>
      <Choice
        items={['09:00', '10:00', '11:00', '14:00', '16:00', '17:00'].map((t) => [t, t] as const)}
        value={fields.time || '10:00'}
        onChange={(v) => set('time', v)}
      />
      <Input
        label="Time (24-hour)"
        value={fields.time ?? '10:00'}
        maxLength={5}
        placeholder="HH:mm"
        onChangeText={(v) => set('time', v)}
      />
    </View>
  );
}
