import React, { useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ScrollViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { LucideIcon } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';

export function FinanceScroll({ contentContainerStyle, style, scrollRef, ...props }: ScrollViewProps & { scrollRef?: React.Ref<ScrollView> }) {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  return <ScrollView
    ref={scrollRef}
    keyboardShouldPersistTaps="handled"
    style={[styles.scroll, { backgroundColor: colors.background }, style]}
    contentContainerStyle={[styles.page, { padding: width < 768 ? 12 : 22 }, contentContainerStyle]}
    {...props}
  />;
}

export function FinanceHeader({ title, description, icon: Icon, actions, category = 'Finance' }: {
  title: string;
  description?: string;
  icon: LucideIcon;
  actions?: React.ReactNode;
  category?: string;
}) {
  return <MotionSection>
    <LinearGradient colors={['#101F2D', '#102F36', '#134940']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
      <View pointerEvents="none" accessible={false} style={styles.art}>
        {[118, 160, 202, 244, 286, 328].map((size) => (
          <View key={size} style={[styles.orbit, { width: size, height: size, borderRadius: size / 2, top: 35 - size / 2, right: 14 - size / 2 }]} />
        ))}
      </View>
      <View style={styles.headingGroup}>
        <View style={styles.heroIcon}><Icon size={22} color="#A9E8CE" strokeWidth={1.8} /></View>
        <View style={styles.heading}>
          <Text style={styles.category}>{category}</Text>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          {description && <Text style={styles.description}>{description}</Text>}
        </View>
      </View>
      {actions && <View style={styles.actions}>{actions}</View>}
    </LinearGradient>
  </MotionSection>;
}

export function FinanceAction({ label, icon: Icon, onPress, secondary = false, disabled = false, onHero = false }: {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
  onHero?: boolean;
}) {
  const { colors } = useTheme();
  const ink = onHero ? (secondary ? '#E2F4ED' : '#0C3329') : (secondary ? colors.textPrimary : '#FFFFFF');
  return <MotionPressable
    accessibilityRole="button"
    accessibilityLabel={label}
    disabled={disabled}
    onPress={onPress}
    style={({ hovered }) => [styles.action, {
      opacity: disabled ? 0.5 : 1,
      backgroundColor: onHero
        ? secondary ? (hovered ? '#FFFFFF28' : '#FFFFFF12') : hovered ? '#D0F8E8' : '#AFEBCE'
        : secondary ? (hovered ? colors.hover : colors.surface) : hovered ? colors.primaryHover : colors.primaryFill,
      borderColor: onHero ? '#FFFFFF32' : secondary ? colors.border : 'transparent',
    }]}
  >
    {Icon && <Icon size={16} color={ink} />}
    <Text style={{ color: ink, fontSize: 13, fontWeight: '700' }}>{label}</Text>
  </MotionPressable>;
}

export type FinanceMetric = {
  label: string;
  value: string;
  icon: LucideIcon;
  hint?: string;
  color?: string;
};

export function FinanceMetrics({ metrics }: { metrics: FinanceMetric[] }) {
  const { colors } = useTheme();
  return <MotionSection index={1} style={styles.metrics}>
    {metrics.map(({ label, value, icon: Icon, hint, color = colors.primary }) => (
      <View key={label} style={[styles.metric, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.metricTop}>
          <Text style={[styles.metricLabel, { color: colors.textSecondary }]}>{label}</Text>
          <View style={[styles.metricIcon, { backgroundColor: color + '18' }]}><Icon size={16} color={color} /></View>
        </View>
        <Text style={[styles.metricValue, { color: colors.textPrimary }]}>{value}</Text>
        {hint && <Text style={[styles.metricHint, { color: colors.textSecondary }]}>{hint}</Text>}
      </View>
    ))}
  </MotionSection>;
}

type TabItem<T> = { key: T; label: string; icon?: LucideIcon; count?: number };

export function FinanceTabs<T extends string>({ items, value, onChange, label }: {
  items: readonly TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  const { colors, reducedMotion } = useTheme();
  const tabRefs = useRef(new Map<T, View>());
  const selectedIndex = items.findIndex((item) => item.key === value);
  const [width, setWidth] = useState(0);
  const segmentWidth = Math.max(0, width - 8) / items.length;
  const position = useSharedValue(Math.max(0, selectedIndex));
  useEffect(() => {
    const index = Math.max(0, selectedIndex);
    position.value = reducedMotion ? index : withTiming(index, { duration: 280 });
  }, [position, reducedMotion, selectedIndex]);
  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.value * segmentWidth }],
  }), [segmentWidth]);

  const navigateWithKey = (key: string, index: number) => {
    switch (key) {
      case 'ArrowLeft': return (index - 1 + items.length) % items.length;
      case 'ArrowRight': return (index + 1) % items.length;
      case 'Home': return 0;
      case 'End': return items.length - 1;
      default: return undefined;
    }
  };

  return <View accessibilityRole="tablist" accessibilityLabel={label} onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={[styles.tabs, { backgroundColor: colors.background, borderColor: colors.border }]}>
    {segmentWidth > 0 && selectedIndex >= 0 && <Animated.View pointerEvents="none" style={[styles.indicator, { width: segmentWidth, backgroundColor: colors.surface, borderColor: colors.border }, indicatorStyle]} />}
    {items.map(({ key, label: text, icon: Icon, count }, index) => {
      const selected = value === key;
      const tone = selected ? colors.primary : colors.textSecondary;
      const webProps = Platform.OS === 'web' ? {
        tabIndex: selected || (selectedIndex < 0 && index === 0) ? 0 as const : -1 as const,
        dataSet: { financeTab: 'true' },
        onKeyDown: (event: React.KeyboardEvent) => {
          const targetIndex = navigateWithKey(event.key, index);
          if (targetIndex === undefined) return;
          const target = items[targetIndex].key;
          event.preventDefault();
          tabRefs.current.get(target)?.focus();
          onChange(target);
        },
      } : {};
      return <MotionPressable
        {...webProps}
        key={key}
        ref={(element) => {
          if (element) tabRefs.current.set(key, element);
          else tabRefs.current.delete(key);
        }}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        aria-selected={selected}
        onPress={() => onChange(key)}
        style={({ hovered }) => [styles.tab, hovered && !selected && { backgroundColor: colors.hover }]}
      >
        {Icon && width >= 420 && <Icon size={16} color={tone} />}
        <Text style={[styles.tabLabel, { color: tone }]}>{text}</Text>
        {count !== undefined && width >= 420 && <Text style={{ color: tone, fontSize: 11 }}>{count}</Text>}
      </MotionPressable>;
    })}
  </View>;
}

export function FinanceEmpty({ title, description, icon: Icon, action }: {
  title: string;
  description?: string;
  icon: LucideIcon;
  action?: React.ReactNode;
}) {
  const { colors } = useTheme();
  return <View style={styles.empty}>
    <View style={[styles.emptyIcon, { backgroundColor: colors.primaryMuted }]}><Icon size={23} color={colors.primary} /></View>
    <Text style={{ color: colors.textPrimary, fontSize: 17, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
    {description && <Text style={{ color: colors.textSecondary, fontSize: 13, lineHeight: 19, textAlign: 'center' }}>{description}</Text>}
    {action}
  </View>;
}

const styles = StyleSheet.create({
  scroll: { flex: 1, minHeight: 0, minWidth: 0 },
  page: { gap: 14, flexGrow: 1 },
  hero: { position: 'relative', overflow: 'hidden', borderRadius: 19, padding: 20, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 16 },
  art: { ...StyleSheet.absoluteFillObject },
  orbit: { position: 'absolute', borderWidth: 1, borderColor: '#B7FFDE25' },
  headingGroup: { flexGrow: 1, flexShrink: 1, flexBasis: 290, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 14 },
  heading: { flex: 1, minWidth: 0, gap: 4 },
  heroIcon: { width: 45, height: 45, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 1, borderColor: '#BCFFE138', backgroundColor: '#BCFFE111' },
  category: { color: '#A9E8CE', fontSize: 10, fontWeight: '800', letterSpacing: 1.6, textTransform: 'uppercase' },
  title: { color: '#F4FCF9', fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.9 },
  description: { color: '#C9DDD9', fontSize: 13, lineHeight: 19 },
  actions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 10, borderWidth: 1 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  metric: { flexGrow: 1, flexShrink: 1, flexBasis: 136, minWidth: 0, gap: 5, paddingHorizontal: 14, paddingVertical: 12, borderWidth: 1, borderRadius: 14 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  metricLabel: { fontSize: 12, fontWeight: '600', flexShrink: 1 },
  metricIcon: { width: 29, height: 29, justifyContent: 'center', alignItems: 'center', borderRadius: 8 },
  metricValue: { fontSize: 22, fontWeight: '800', letterSpacing: -0.55, fontVariant: ['tabular-nums'] },
  metricHint: { fontSize: 11, lineHeight: 16 },
  tabs: { position: 'relative', flexDirection: 'row', padding: 3, borderWidth: 1, borderRadius: 12 },
  indicator: { position: 'absolute', top: 3, bottom: 3, left: 3, borderRadius: 9, borderWidth: 1 },
  tab: { flex: 1, minHeight: 44, minWidth: 0, paddingHorizontal: 4, borderRadius: 9, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  tabLabel: { fontSize: 13, lineHeight: 16, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
  empty: { minHeight: 158, alignItems: 'center', justifyContent: 'center', paddingVertical: 22, paddingHorizontal: 16, gap: 8 },
  emptyIcon: { width: 43, height: 43, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
