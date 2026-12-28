import React, { useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, type LucideIcon } from 'lucide-react-native';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { brandColors, getCardTone } from '../../constants/experienceColors';
import { borderRadius, workspaceUi } from '../../constants/layout';
import { useSalesLayout } from '../sales/salesUi';
import { Choice, Copy, territoryStyles } from '../territory/territoryUi';

export type Options = ReadonlyArray<readonly [string, string]>;

export function VisitOptions({ items, icons, value, onChange, label }: {
  items: Options;
  icons: Record<string, LucideIcon>;
  value?: string;
  onChange: (value: string) => void;
  label: string;
}) {
  const { palette, compact } = useSalesLayout();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.grid}>
      {items.map(([id, title]) => {
        const selected = value === id;
        const Icon = icons[id];
        const color = selected ? palette.action : palette.ink;
        return (
          <MotionPressable key={id} accessibilityRole="radio" accessibilityState={{ checked: selected }}
            accessibilityLabel={title} onPress={() => onChange(id)}
            style={({ focused, hovered }) => [styles.option, compact && styles.phoneOption, {
              backgroundColor: selected || hovered ? palette.inset : palette.surface,
              borderColor: focused || selected ? palette.action : palette.line,
            }]}>
            <Icon size={21} color={selected ? color : palette.blue} />
            <Text style={[styles.label, { color }, compact && styles.phoneLabel]}>{title}</Text>
            <View style={[styles.radio, compact && styles.corner, {
              borderColor: selected ? palette.actionFill : palette.icon,
              backgroundColor: selected ? palette.actionFill : 'transparent',
            }]}>
              {selected && <Check size={12} strokeWidth={3} color={brandColors.white} />}
            </View>
          </MotionPressable>
        );
      })}
    </View>
  );
}

export function DetailGroup({ title, icon: Icon, summary, children }: {
  title: string; icon: LucideIcon; summary?: string; children: ReactNode;
}) {
  const { palette, isDark } = useSalesLayout();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const tone = getCardTone(summary ? 'mint' : 'slate', isDark);
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: palette.line }}>
      <MotionPressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ expanded }}
        accessibilityHint={summary} onPress={() => setExpanded(!expanded)}
        style={({ focused, hovered }) => [styles.detail, (hovered || focused) && { backgroundColor: tone.panel }]}>
        <View style={[styles.icon, { backgroundColor: tone.surface }]}><Icon size={18} color={tone.accent} /></View>
        <View style={styles.grow}>
          <Text style={[styles.label, { color: palette.ink }]}>{title}</Text>
          {!!summary && <Text numberOfLines={2} style={[workspaceUi.caption, { color: tone.accent }]}>{summary}</Text>}
        </View>
        <Chevron size={18} color={palette.muted} />
      </MotionPressable>
      {expanded && <View style={styles.details}>{children}</View>}
    </View>
  );
}

export function Single({ label, items, value, onChange }: {
  label: string; items: Options; value?: string; onChange: (value: string) => void;
}) {
  return <View style={styles.group}>
    <Copy tone="strong">{label}</Copy>
    <Choice items={items} value={value ?? ''} onChange={onChange} />
  </View>;
}

export function Multiple({ label, items, values = [], onChange, max = items.length }: {
  label: string; items: Options; values?: string[]; onChange: (values: string[]) => void; max?: number;
}) {
  const { palette } = useSalesLayout();
  return <View style={styles.group}>
    <Copy>{label}</Copy>
    <View style={territoryStyles.row}>
      {items.map(([key, title]) => {
        const checked = values.includes(key);
        const disabled = !checked && values.length >= max;
        return <MotionPressable key={key} accessibilityRole="checkbox" accessibilityLabel={title}
          accessibilityState={{ checked, disabled }} disabled={disabled}
          onPress={() => onChange(checked ? values.filter(value => value !== key) : [...values, key])}
          style={({ focused, hovered }) => [styles.multi, {
            backgroundColor: checked || hovered ? palette.inset : palette.surface,
            borderColor: checked || focused ? palette.action : palette.line,
            opacity: disabled ? 0.5 : 1,
          }]}>
          <View style={[styles.square, { borderColor: checked ? palette.actionFill : palette.icon,
            backgroundColor: checked ? palette.actionFill : 'transparent' }]}>
            {checked && <Check color={brandColors.white} size={12} strokeWidth={3} />}
          </View>
          <Text style={[workspaceUi.body, { flexShrink: 1, color: checked ? palette.action : palette.ink }]}>{title}</Text>
        </MotionPressable>;
      })}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  option: { flexBasis: '46%', flexGrow: 1, minWidth: 0, minHeight: 62, flexDirection: 'row', gap: 12,
    alignItems: 'center', borderWidth: 1, borderRadius: borderRadius.md, padding: 16 },
  phoneOption: { flexDirection: 'column', alignItems: 'flex-start', padding: 12, gap: 8 },
  label: { ...workspaceUi.body, fontWeight: '600', flexShrink: 1 },
  phoneLabel: { lineHeight: 18 },
  radio: { marginLeft: 'auto', borderRadius: borderRadius.full, width: 16, height: 16, borderWidth: 1,
    alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', top: 14, right: 12 },
  detail: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, minHeight: 56 },
  icon: { width: 34, height: 34, borderRadius: borderRadius.sm, alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
  details: { gap: 16, paddingBottom: 16 },
  group: { gap: 8 },
  multi: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', paddingVertical: 8, paddingHorizontal: 12,
    minHeight: 44, borderRadius: borderRadius.sm, borderWidth: 1 },
  square: { width: 16, height: 16, borderWidth: 1, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
});
