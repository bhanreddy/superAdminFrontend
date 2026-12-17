import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarDays, Plus, RefreshCw } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionSection } from '../../components/ui/MotionSection';
import { brandColors } from '../../constants/experienceColors';
import { borderRadius, theme, workspaceUi } from '../../constants/theme';
import { CampusScene } from './CampusScene';
import { useDashboardPalette } from './DashboardPrimitives';

interface Props {
  fullName?: string;
  width: number;
  refreshing: boolean;
  onRefresh: () => void;
  onAdd?: () => void;
  actionLabel?: string;
  identity?: string;
}

export function DashboardHeader({
  fullName,
  width,
  refreshing,
  onRefresh,
  onAdd,
  actionLabel = "Add school",
  identity,
}: Props) {
  const p = useDashboardPalette();
  const phone = width < 600;
  const date = new Date();
  const time =
    date.getHours() < 12
      ? 'morning'
      : date.getHours() < 17
      ? 'afternoon'
      : 'evening';
  const name = fullName?.trim();
  const displayName =
    name &&
    (/^super admin$/i.test(name) ? (phone ? '' : name) : name.split(/\s+/)[0]);
  const sceneWidth = phone ? Math.min(width, 350) : Math.min(width * 0.64, 696);
  return (
    <MotionSection
      style={[
        styles.banner,
        { backgroundColor: p.sky },
        phone && styles.mobile,
      ]}
    >
      <CampusScene width={sceneWidth} compact={phone} />
      <View style={[styles.dateRow, { maxWidth: phone ? '100%' : '60%' }]}>
        <CalendarDays size={16} color={p.muted} />
        <Text style={[styles.date, { color: p.muted }]}>
          {identity ? identity + '  ·  ' : ''}{date.toLocaleDateString('en-IN', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
            year: 'numeric',
          })}
        </Text>
      </View>
      <Text
        accessibilityRole="header"
        style={[
          styles.title,
          { color: p.ink, maxWidth: phone ? '100%' : '54%' },
          width < 840 && workspaceUi.phoneTitle,
          width >= 840 && width < 1040 && workspaceUi.pageTitle,
          phone && { letterSpacing: -0.65 },
        ]}
      >
        Good {time}
        {displayName ? `, ${displayName}` : ''}
      </Text>
      <View style={[styles.actions, phone && { marginTop: 12 }]}>
        {onAdd && (
          <Button
            title={actionLabel}
            leftIcon={<Plus size={18} color={brandColors.white} />}
            size="sm"
            style={styles.add}
            onPress={onAdd}
          />
        )}
        <Button
          title={phone ? undefined : 'Refresh'}
          accessibilityLabel="Refresh"
          variant="outline"
          size="sm"
          leftIcon={<RefreshCw size={15} color={p.ink} />}
          loading={refreshing}
          style={[
            styles.refresh,
            phone && { minWidth: 44 },
            { backgroundColor: p.surface, borderColor: p.line },
          ]}
          onPress={onRefresh}
        />
      </View>
    </MotionSection>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: workspaceUi.cardRadius,
    overflow: 'hidden',
    justifyContent: 'center',
    minHeight: 180,
    paddingHorizontal: theme.spacing['2xl'],
    paddingVertical: theme.spacing.lg,
  },
  mobile: {
    paddingHorizontal: theme.spacing.md,
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    minHeight: 148,
  },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  date: { flexShrink: 1, fontSize: 13, lineHeight: 20, fontWeight: '500' },
  title: {
    ...theme.typography.h1,
    lineHeight: 42,
    letterSpacing: -1.1,
    marginTop: 6,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  add: { borderRadius: borderRadius.sm },
  refresh: { borderRadius: borderRadius.sm, minWidth: 108 },
});
