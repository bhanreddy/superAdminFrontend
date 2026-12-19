import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { Check, type LucideIcon } from 'lucide-react-native';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { brandColors, getCardTone } from '../../constants/experienceColors';
import { useSalesLayout } from '../sales/salesUi';

// Decorative contour lines and a dotted school route, independent of live GPS data.
function RouteArt({ compact }: { compact: boolean }) {
  return (
    <View pointerEvents="none" aria-hidden style={[styles.art, compact && styles.smallArt]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 460 178"
        preserveAspectRatio={compact ? 'xMaxYMid slice' : 'xMaxYMid meet'}
      >
        <G fill="none" stroke="#91C9D5" opacity={0.16}>
          {Array.from({ length: 16 }, (_, i) => (
            <Path
              key={i}
              transform={`translate(${i * 9},${i * 6})`}
              d="M4 195C10 94 55 106 64 57C73 8 163 41 185 12S184 -66 287 -69S419 -50 480 -92"
            />
          ))}
          {Array.from({ length: 10 }, (_, i) => (
            <Path
              key={i}
              transform={`translate(${i * -7},${i * -7})`}
              d="M245 254C269 186 360 223 378 168C396 113 419 113 457 117Q500 126 539 70"
            />
          ))}
        </G>
        <Path
          d="M68 188Q97 115 156 123T249 87C277 24 326 83 373 101"
          fill="none"
          stroke="#F5D99C"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeDasharray="3 7"
        />
        {[
          [156, 123],
          [249, 87],
        ].map(([cx, cy]) => (
          <Circle key={cx} cx={cx} cy={cy} r={5} fill="#F5D99C" stroke="#192B46" strokeWidth={2} />
        ))}
        <Circle cx={373} cy={101} r={45} fill="#82D0CD" opacity={0.1} />
        <Circle cx={373} cy={101} r={31} fill="none" stroke="#82D0CD" opacity={0.35} />
        <Circle cx={373} cy={101} r={7} fill="#FFDB9F" />
        <G transform="translate(373 52)">
          <Path
            d="M0 46C-6 37 -28 17 -28 0A28 28 0 1 1 28 0C28 17 6 37 0 46Z"
            fill="#ED7969"
            stroke="#FFF0D1"
            strokeWidth={2}
          />
          <Path d="M-16 0L0 -13L16 0H12V11H-12V0Z" fill="#FFF4DF" />
          <Path d="M-4 11V3H4V11Z" fill="#B52E35" />
          <Circle cy={-3} r={3} fill="#B52E35" />
        </G>
      </Svg>
    </View>
  );
}

export function FieldHeader({
  title,
  context,
  subtitle,
  actions,
  children,
}: {
  title: string;
  context: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  const { compact } = useSalesLayout();
  return (
    <MotionSection style={[styles.header, compact && styles.phoneHeader]}>
      <RouteArt compact={compact} />
      <View style={{ gap: 6, paddingRight: compact ? 76 : '32%' }}>
        <Text style={styles.context}>{context.toUpperCase()}</Text>
        <Text accessibilityRole="header" style={[styles.title, compact && styles.phoneTitle]}>
          {title}
        </Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {children}
      {actions && <View style={styles.actions}>{actions}</View>}
    </MotionSection>
  );
}

export function FieldAction({
  title,
  icon: Icon,
  onPress,
  secondary,
}: {
  title: string;
  icon: LucideIcon;
  onPress: () => void;
  secondary?: boolean;
}) {
  const color = secondary ? '#FFFCF7' : brandColors.navyDeep;
  return (
    <MotionPressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ hovered, focused }) => [
        styles.action,
        secondary && styles.secondary,
        (hovered || focused) && { borderColor: '#F6D77A', backgroundColor: secondary ? '#34516F' : '#F6D77A' },
      ]}
    >
      <Icon size={17} color={color} />
      <Text style={[styles.actionTitle, { color }]}>{title}</Text>
    </MotionPressable>
  );
}

export function FieldTabs<T extends string>({
  items,
  value,
  onChange,
  accessibilityLabel,
}: {
  items: ReadonlyArray<{ key: T; label: string; icon: LucideIcon }>;
  value: T;
  onChange: (key: T) => void;
  accessibilityLabel: string;
}) {
  const { palette, compact } = useSalesLayout();
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
      style={[styles.tabs, { borderColor: palette.line, backgroundColor: palette.surface }]}
    >
      {items.map(({ key, label, icon: Icon }) => {
        const selected = key === value;
        const color = selected ? '#FFFCF7' : palette.muted;
        return (
          <MotionPressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => onChange(key)}
            style={({ focused, hovered }) => [
              styles.tab,
              compact && styles.phoneTab,
              {
                borderColor: focused ? palette.action : 'transparent',
                backgroundColor: selected ? palette.actionFill : hovered ? palette.inset : 'transparent',
              },
            ]}
          >
            <Icon size={18} color={color} />
            <Text style={[styles.tabLabel, { color, fontSize: compact ? 11 : 14 }]}>{label}</Text>
          </MotionPressable>
        );
      })}
    </View>
  );
}

export function FieldNumber({ index, done, current }: { index: number; done?: boolean; current?: boolean }) {
  const { isDark } = useSalesLayout();
  const paint = getCardTone(done ? 'mint' : current ? 'crimson' : 'slate', isDark);
  return (
    <View style={[styles.number, { backgroundColor: paint.surface }]}>
      {done ? (
        <Check size={17} color={paint.accent} />
      ) : (
        <Text style={{ fontSize: 14, fontWeight: '700', color: paint.accent }}>{index}</Text>
      )}
    </View>
  );
}

export function FieldSteps({ labels, current }: { labels: string[]; current: number }) {
  const { palette } = useSalesLayout();
  const finished = current >= labels.length;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={finished ? 'All steps complete' : labels[current]}
      accessibilityValue={{ min: 0, max: labels.length, now: current }}
      style={styles.steps}
    >
      {labels.map((label, i) => (
        <View key={label} style={styles.step}>
          <View style={styles.track}>
            <View
              style={[styles.connector, i > 0 && { backgroundColor: i <= current ? palette.blue : palette.line }]}
            />
            <FieldNumber index={i + 1} done={i < current} current={i === current} />
            <View
              style={[
                styles.connector,
                i < labels.length - 1 && { backgroundColor: i < current ? palette.blue : palette.line },
              ]}
            />
          </View>
          <Text
            style={[
              styles.stepTitle,
              { color: i === current ? palette.action : i < current ? palette.ink : palette.muted },
            ]}
          >
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: brandColors.navy,
    padding: 24,
    borderRadius: 22,
    overflow: 'hidden',
    gap: 15,
    justifyContent: 'center',
    minHeight: 138,
  },
  phoneHeader: { padding: 17, gap: 12, minHeight: 112, borderRadius: 18 },
  art: { position: 'absolute', width: '42%', height: '100%', right: 0, top: 0, maxWidth: 550 },
  smallArt: { width: 103, height: 112, right: -6 },
  context: { color: '#F6D99D', fontWeight: '700', fontSize: 11, letterSpacing: 1.35, lineHeight: 16 },
  title: { fontWeight: '700', fontSize: 32, lineHeight: 38, color: '#FFFCF7', letterSpacing: -0.9 },
  phoneTitle: { fontSize: 24, lineHeight: 29, letterSpacing: -0.55 },
  subtitle: { fontSize: 14, lineHeight: 20, color: '#D0DDEA' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: '#FFFCF7',
    borderColor: '#FFFCF7',
  },
  secondary: { backgroundColor: '#263E5B', borderColor: '#607691' },
  actionTitle: { fontSize: 13, fontWeight: '700', flexShrink: 1 },
  tabs: { flexDirection: 'row', padding: 4, gap: 3, borderWidth: 1, borderRadius: 17 },
  tab: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    minHeight: 46,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 13,
  },
  phoneTab: { flexDirection: 'column', paddingVertical: 7, gap: 4, minHeight: 54 },
  tabLabel: { textAlign: 'center', fontWeight: '700', flexShrink: 1 },
  steps: { flexDirection: 'row', paddingVertical: 4 },
  step: { flex: 1, alignItems: 'center', gap: 6 },
  stepTitle: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  track: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  connector: { height: 2, flex: 1 },
  number: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
});
