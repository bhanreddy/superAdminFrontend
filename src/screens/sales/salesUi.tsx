import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRight, type LucideIcon } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { liquidFillProps, liquidSurfaceProps } from '../../components/ui/liquidMaterial';
import { getCardTone, salesColors, type CardTone } from '../../constants/experienceColors';
import { borderRadius, theme } from '../../constants/theme';
import { useTheme } from '../../contexts/ThemeContext';

export const salesSurfaceProps = liquidSurfaceProps;
export const salesFilledProps = liquidFillProps('strong');

export function useSalesLayout() {
  const { isDark } = useTheme();
  const { width } = useWindowDimensions();
  const { layout } = theme;
  const available = width - (width >= layout.mobileBreakpoint ? layout.sidebarWidth : 0);
  return {
    isDark,
    palette: salesColors[isDark ? 'dark' : 'light'],
    compact: available < 600,
    wide: available >= 900,
  };
}

export function SalesHero({ title, context, subtitle, icon: Icon, action, children }: {
  title: string;
  context?: string;
  subtitle?: string;
  icon: LucideIcon;
  action?: { label: string; onPress: () => void };
  children?: React.ReactNode;
}) {
  const { compact } = useSalesLayout();
  return <MotionSection style={[salesStyles.hero, compact && salesStyles.heroCompact]}>
    <LinearGradient pointerEvents="none" colors={[salesColors.heroHighlight, salesColors.heroStart, salesColors.heroEnd]} locations={[0, 0.56, 1]}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.9 }} style={StyleSheet.absoluteFill} />
    {!compact && <View pointerEvents="none" accessible={false} style={salesStyles.heroDecoration}>
      <View style={salesStyles.heroReflection} /><View style={salesStyles.heroOrbit}><View style={salesStyles.heroInnerOrbit} /></View>
    </View>}
    <View style={salesStyles.heroMain}>
      <View style={salesStyles.heroMark}><Icon size={22} color={salesColors.heroInk} /></View>
      <View style={salesStyles.heroText}>
        {context ? <Text style={salesStyles.heroContext}>{context}</Text> : null}
        <Text accessibilityRole="header" style={[salesStyles.heroTitle, compact && salesStyles.heroTitleCompact]}>{title}</Text>
        {subtitle ? <Text style={salesStyles.heroSubtitle}>{subtitle}</Text> : null}
      </View>
      {action && <Button {...salesFilledProps} title={action.label} onPress={action.onPress} size="sm" style={salesStyles.heroButton}
        rightIcon={<ArrowUpRight size={16} color={salesColors.heroInk} />} />}
    </View>
    {children}
  </MotionSection>;
}

export function SalesHeading({ title, description, action }: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  const { palette } = useSalesLayout();
  return <View style={salesStyles.headingRow}>
    <View style={salesStyles.headingCopy}>
      <Text accessibilityRole="header" style={[salesStyles.heading, { color: palette.ink }]}>{title}</Text>
      {description ? <Text style={[salesStyles.caption, { color: palette.muted }]}>{description}</Text> : null}
    </View>
    {action}
  </View>;
}

export function SalesPanel({ title, description, action, tone, style, children }: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  tone?: CardTone;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { palette } = useSalesLayout();
  return <Card variant="outlined" material="panel" tone={tone} {...salesSurfaceProps}
    style={[salesStyles.panel, { backgroundColor: palette.surface, borderColor: palette.line }, style]}>
    <SalesHeading title={title} description={description} action={action} />
    {children}
  </Card>;
}

export function SalesIcon({ icon: Icon, tone = 'lavender' }: { icon: LucideIcon; tone?: CardTone }) {
  const { isDark } = useTheme();
  const paint = getCardTone(tone, isDark);
  return <View style={[salesStyles.icon, { backgroundColor: paint.surface }]}><Icon size={20} color={paint.accent} /></View>;
}

export function SalesBadge({ label, tone = 'slate' }: { label: string; tone?: CardTone }) {
  const { isDark } = useTheme();
  const paint = getCardTone(tone, isDark);
  return <View style={[salesStyles.badge, { backgroundColor: paint.surface }]}>
    <Text style={[salesStyles.badgeLabel, { color: paint.accent }]}>{label}</Text>
  </View>;
}

export type SalesMetricTile = {
  label: string;
  value: string | number;
  icon?: LucideIcon;
  tone: CardTone;
  detail?: string;
  onPress?: () => void;
};

export function SalesMetrics({ items, columns, neutral = false }: {
  items: ReadonlyArray<SalesMetricTile>;
  columns?: 2;
  neutral?: boolean;
}) {
  const { compact, isDark, palette } = useSalesLayout();
  return <View style={salesStyles.metrics}>
    {items.map(({ label, value, detail, icon: Icon, tone, onPress }) => {
      const paint = getCardTone(tone, isDark);
      const tileStyle = [salesStyles.metric, (compact || columns === 2) && salesStyles.metricCompact,
        neutral && salesStyles.metricNeutral, {
          backgroundColor: neutral ? palette.surface : paint.surface,
          borderColor: neutral ? palette.line : paint.border,
        }];
      const contents = <>
        {(Icon || onPress) && <View style={salesStyles.metricTop}>
          {Icon ? <View style={[salesStyles.metricIcon, { backgroundColor: neutral ? paint.surface : paint.panel }]}><Icon size={18} color={paint.accent} /></View> : <View />}
          {onPress && <ArrowUpRight size={17} color={paint.accent} />}
        </View>}
        <Text style={[salesStyles.metricValue, neutral && salesStyles.metricValueNeutral, { color: neutral ? palette.ink : paint.ink }]}>{value}</Text>
        <Text style={[salesStyles.metricLabel, neutral && salesStyles.metricLabelNeutral, { color: neutral ? palette.muted : paint.ink }]}>{label}</Text>
        {detail ? <Text style={[salesStyles.caption, { color: paint.muted }]}>{detail}</Text> : null}
      </>;
      return onPress ? <MotionPressable key={label} lift={neutral} {...salesSurfaceProps} accessibilityRole="button" accessibilityLabel={`${label}, ${value}${detail ? `, ${detail}` : ''}`}
        onPress={onPress} style={({ hovered, focused }) => [tileStyle, (hovered || focused) && { borderColor: paint.accent }]}>
        {contents}
      </MotionPressable> : <View key={label} {...salesSurfaceProps} style={tileStyle}>{contents}</View>;
    })}
  </View>;
}

export function SalesTabs<T extends string>({ items, value, onChange, accessibilityLabel }: {
  items: ReadonlyArray<{ key: T; label: string; icon?: LucideIcon }>;
  value: T;
  onChange: (key: T) => void;
  accessibilityLabel: string;
}) {
  const { compact, palette } = useSalesLayout();
  return <View accessibilityRole="tablist" accessibilityLabel={accessibilityLabel} {...salesSurfaceProps}
    style={[salesStyles.tabs, compact && items.length >= 4 && salesStyles.tabsCompact,
      { backgroundColor: palette.surface, borderColor: palette.line }]}>
    {items.map(({ key, label, icon: Icon }) => {
      const selected = key === value;
      const color = selected ? palette.action : palette.muted;
      return <MotionPressable key={key} accessibilityRole="tab" accessibilityLabel={label}
        accessibilityState={{ selected }} aria-selected={selected} onPress={() => onChange(key)}
        style={({ focused }) => [salesStyles.tab, compact && (items.length >= 4 ? salesStyles.tabPair : salesStyles.tabCompact), {
          borderColor: selected || focused ? palette.action : 'transparent',
          backgroundColor: selected ? palette.inset : 'transparent',
        }]}>
        {Icon && <Icon size={17} color={color} />}
        <Text style={[salesStyles.tabLabel, { color }]}>{label}</Text>
      </MotionPressable>;
    })}
  </View>;
}

export function SalesEmpty({ title, description, icon, action }: {
  title: string;
  description?: string;
  icon: LucideIcon;
  action?: React.ReactNode;
}) {
  const { palette } = useSalesLayout();
  return <View style={[salesStyles.empty, { backgroundColor: palette.canvas }]}>
    <SalesIcon icon={icon} />
    <View style={salesStyles.headingCopy}>
      <Text style={[salesStyles.metricLabel, { color: palette.ink }]}>{title}</Text>
      {description ? <Text style={[salesStyles.caption, { color: palette.muted }]}>{description}</Text> : null}
    </View>
    {action}
  </View>;
}

export const salesStyles = StyleSheet.create({
  hero: { backgroundColor: salesColors.heroStart, overflow: 'hidden', borderRadius: borderRadius.xl,
    borderBottomWidth: 2, borderBottomColor: salesColors.heroLine, padding: theme.spacing.xl, gap: theme.spacing.lg },
  heroCompact: { padding: theme.spacing.md, gap: theme.spacing.md },
  heroMain: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.md },
  heroMark: { width: 46, height: 46, borderRadius: borderRadius.md, borderColor: salesColors.heroLine,
    borderWidth: 1, backgroundColor: salesColors.heroInset, alignItems: 'center', justifyContent: 'center' },
  heroText: { flex: 1, flexBasis: 180, minWidth: 0, gap: theme.spacing.xs },
  heroContext: { ...theme.typography.overline, color: salesColors.heroMuted },
  heroTitle: { ...theme.typography.h1, fontSize: 40, lineHeight: 46, letterSpacing: -1.4, color: salesColors.heroInk },
  heroTitleCompact: { fontSize: 29, lineHeight: 35, letterSpacing: -0.8 },
  heroSubtitle: { ...theme.typography.bodySmall, lineHeight: 20, color: salesColors.heroMuted },
  heroButton: { alignSelf: 'flex-start', backgroundColor: salesColors.actionFill, borderColor: salesColors.heroLine },
  heroDecoration: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  heroReflection: { position: 'absolute', right: '-6%', top: -180, width: '60%', height: 255,
    borderRadius: borderRadius.full, transform: [{ rotate: '-12deg' }], borderBottomWidth: 1,
    borderColor: salesColors.heroGlint, backgroundColor: '#B9B9FF22' },
  heroOrbit: { position: 'absolute', right: -68, top: -116, width: 332, height: 332, borderRadius: 166,
    borderWidth: 1, borderColor: salesColors.heroLine, alignItems: 'center', justifyContent: 'center' },
  heroInnerOrbit: { width: 238, height: 238, borderRadius: 119, borderWidth: 1, borderColor: salesColors.heroLine },
  headingRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.sm },
  headingCopy: { flex: 1, minWidth: 120, gap: theme.spacing.xs },
  heading: { ...theme.typography.h3, fontWeight: '700' },
  caption: { ...theme.typography.caption, lineHeight: 18 },
  panel: { gap: theme.spacing.md, borderRadius: borderRadius.xl },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm },
  metric: { flex: 1, flexBasis: '22%', minWidth: 112, minHeight: 106, padding: theme.spacing.md,
    gap: theme.spacing.xs, borderWidth: 1, borderBottomWidth: 2, borderRadius: borderRadius.lg },
  metricCompact: { flexBasis: '45%', padding: theme.spacing.sm },
  metricNeutral: { minHeight: 112, gap: 6, borderBottomWidth: 1, padding: 12 },
  metricTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.xs },
  metricIcon: { width: 32, height: 32, borderRadius: borderRadius.sm, alignItems: 'center', justifyContent: 'center' },
  metricValue: { ...theme.typography.h2, fontVariant: ['tabular-nums'] },
  metricValueNeutral: { fontSize: 29, lineHeight: 33, letterSpacing: -0.7 },
  metricLabel: { ...theme.typography.label, fontWeight: '700', lineHeight: 20 },
  metricLabelNeutral: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  icon: { width: 42, height: 42, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center' },
  badge: { borderRadius: borderRadius.full, alignSelf: 'flex-start', paddingHorizontal: theme.spacing.sm, paddingVertical: theme.spacing.xs },
  badgeLabel: { ...theme.typography.caption, fontWeight: '700', fontSize: 12, lineHeight: 17 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'flex-start', maxWidth: '100%',
    gap: theme.spacing.xs, borderRadius: borderRadius.lg, padding: theme.spacing.xs, borderWidth: 1 },
  tabsCompact: { alignSelf: 'stretch' },
  tabPair: { flexBasis: '48%', flexGrow: 1, minWidth: 0 },
  tab: { minHeight: 44, borderRadius: borderRadius.md, borderWidth: 1, paddingHorizontal: theme.spacing.sm,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: theme.spacing.xs },
  tabCompact: { flexGrow: 1, paddingHorizontal: theme.spacing.sm },
  tabLabel: { ...theme.typography.caption, fontWeight: '700', textAlign: 'center' },
  empty: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm, alignItems: 'center',
    borderRadius: borderRadius.lg, padding: theme.spacing.md },
});
