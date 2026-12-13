import { workspaceUi } from '../../constants/layout';
import { MotionPressable } from '../../components/ui/MotionPressable';
import React from 'react';
import {
  brandColors,
  experienceColors,
  dashboardColors,
  getCardTone,
  type CardTone,
} from '../../constants/experienceColors';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { ArrowUpRight, RefreshCw, AlertCircle } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { borderRadius, theme } from '../../constants/theme';
import type { Resource } from './useDashboardData';

export function useDashboardPalette(tone?: CardTone) {
  const { isDark, colors } = useTheme();
  const palette = isDark ? experienceColors.dark : experienceColors.light;
  const home = dashboardColors[isDark ? 'dark' : 'light'];
  const paint = tone ? getCardTone(tone, isDark) : undefined;
  return {
    ...palette,
    ...home,
    surface: colors?.card || palette.surface,
    inset: paint?.surface || colors?.primaryMuted || palette.inset,
    action: paint?.accent || palette.action,
    actionFill: tone ? getCardTone(tone, false).accent : palette.actionFill,
    ink: colors?.textPrimary || palette.ink,

    highlight: brandColors.honey,
    amber: isDark ? brandColors.amberBright : brandColors.amber,
    amberBg: isDark ? '#3C3327' : brandColors.honeySoft,
    blue: isDark ? brandColors.blueBright : brandColors.blue,
  };
}
export function DashboardLink({
  label,
  accessibilityLabel = label,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  const p = useDashboardPalette();
  return (
    <Button
      title={label}
      accessibilityLabel={accessibilityLabel}
      size="sm"
      variant="outline"
      onPress={onPress}
      rightIcon={<ArrowUpRight size={15} color={p.muted} />}
      style={{ borderColor: p.line, borderRadius: borderRadius.sm }}
    />
  );
}
export function Panel({
  children,
  style,
  tone,
}: {
  children: React.ReactNode;
  style?: ViewStyle | ViewStyle[];
  tone?: CardTone;
}) {
  const p = useDashboardPalette();
  return (
    <Card
      noPadding
      accentEdge={false}
      tone={tone}
      material="neutral"
      style={[
        ds.panel,
        { backgroundColor: p.surface, borderColor: p.line },
        style,
      ]}
    >
      {children}
    </Card>
  );
}
export function SectionHeading({
  title,
  action,
}: {
  title: string;
  action?: React.ReactNode;
}) {
  const p = useDashboardPalette();
  return (
    <View style={ds.headingRow}>
      <View style={{ flexGrow: 1, flexShrink: 1, minWidth: 120 }}>
        <Text
          accessibilityRole="header"
          style={[ds.sectionTitle, { color: p.ink }]}
        >
          {title}
        </Text>
      </View>
      {action}
    </View>
  );
}
export function ResourceStatus({
  resource,
  label,
  children,
  inverse = false,
}: {
  resource: Pick<Resource<unknown>, 'error' | 'loading' | 'data' | 'reload'>;
  label: string;
  children: React.ReactNode;
  inverse?: boolean;
}) {
  const p = useDashboardPalette();
  if (resource.loading && resource.data == null)
    return (
      <View
        accessibilityLabel={`Loading ${label}`}
        accessibilityState={{ busy: true }}
        aria-busy={true}
        style={ds.state}
      >
        <View style={{ width: '100%', gap: 14 }} accessible={false}>
          <Skeleton width="42%" height={14} />
          <Skeleton width="72%" height={34} />
          <Skeleton width="92%" height={12} />
        </View>
        <Text
          style={{
            color: inverse ? brandColors.onNavyMuted : p.muted,
            fontSize: 13,
          }}
        >
          Loading {label}…
        </Text>
      </View>
    );
  if (resource.error)
    return (
      <View
        accessibilityRole="alert"
        style={[ds.state, { backgroundColor: p.amberBg, borderRadius: 14 }]}
      >
        <AlertCircle size={21} color={p.amber} />
        <Text style={{ color: p.ink, fontSize: 14, fontWeight: '600' }}>
          {label} is unavailable
        </Text>
        <Text style={[ds.body, { color: p.muted, textAlign: 'center' }]}>
          Check your connection and try again.
        </Text>
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={`Retry ${label}`}
          onPress={() => void resource.reload()}
          style={ds.button}
        >
          <RefreshCw size={15} color={p.action} />
          <Text style={{ color: p.action, fontWeight: '600' }}>Try again</Text>
        </MotionPressable>
      </View>
    );
  return <>{children}</>;
}
export function EmptyNote({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  const p = useDashboardPalette();
  return (
    <View style={ds.state}>
      <Text
        style={{
          color: p.ink,
          fontSize: 16,
          fontWeight: '600',
          textAlign: 'center',
        }}
      >
        {title}
      </Text>
      <Text
        style={[
          ds.body,
          { color: p.muted, textAlign: 'center', maxWidth: 330 },
        ]}
      >
        {detail}
      </Text>
    </View>
  );
}
export const ds = StyleSheet.create({
  panel: {
    borderWidth: 1,
    borderRadius: borderRadius.md,
    padding: theme.spacing.md,
    minWidth: 0,
  },
  headingRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    fontSize: workspaceUi.sectionTitle.fontSize,
    lineHeight: workspaceUi.sectionTitle.lineHeight,
    fontWeight: workspaceUi.sectionTitle.fontWeight,
    letterSpacing: -0.4,
  },
  body: { fontSize: 13, lineHeight: 21 },
  button: {
    minHeight: 44,
    paddingHorizontal: 15,
    paddingVertical: 11,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
  },
  state: {
    minHeight: 168,
    padding: 22,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
});
