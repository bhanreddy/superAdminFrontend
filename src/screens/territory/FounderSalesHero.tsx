import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowRight, ArrowUpRight, CalendarDays, CircleCheck, type LucideIcon } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { salesColors } from '../../constants/experienceColors';
import { borderRadius, theme } from '../../constants/theme';
import { SalesIcon, salesFilledProps, salesStyles, useSalesLayout } from '../sales/salesUi';

type NextAction = { label: string; school: string; detail?: string; title: string; icon: LucideIcon; onPress: () => void };

export function FounderSalesHero({ date, next, onCompany }: {
  date: string;
  next?: NextAction;
  onCompany: () => void;
}) {
  const { compact, wide } = useSalesLayout();
  const companyLink = (
    <MotionPressable accessibilityRole="button" onPress={onCompany}
      hoverColor={styles.companyActive.backgroundColor}
      style={({ focused }) => [styles.company, focused && styles.companyActive]}>
      <Text style={styles.companyText}>Company dashboard</Text>
      <ArrowUpRight size={16} color="#D9CFFF" />
    </MotionPressable>
  );
  return (
    <MotionSection style={[styles.hero, wide && styles.heroWide, compact && styles.heroCompact]}>
      <LinearGradient pointerEvents="none" colors={['#191B38', '#27234E', '#443477']}
        locations={[0, 0.54, 1]} start={{ x: 0, y: 0.34 }} end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" aria-hidden style={styles.orbits}>
        <View style={styles.orbitMiddle}><View style={styles.orbitInner} /></View>
      </View>
      <View style={[styles.intro, wide && styles.introWide]}>
        {date ? (
          <View style={styles.date}>
            <CalendarDays size={15} color="#CFC4FF" />
            <Text style={styles.dateText}>{date}</Text>
          </View>
        ) : null}
        <Text accessibilityRole="header" aria-level={1} style={[styles.title, compact && styles.titleCompact]}>
          SchoolIMS sales
        </Text>
        <Text style={styles.subtitle}>Follow-ups, school visits, and territory coverage</Text>
        {wide && companyLink}
      </View>
      <View style={[styles.next, wide && styles.nextWide]}>
        <View style={styles.nextHead}>
          <SalesIcon icon={next?.icon ?? CircleCheck} tone={next ? 'lavender' : 'mint'} />
          <View style={styles.nextCopy}>
            <Text style={styles.nextCaption}>{next?.label ?? 'Today’s action queue'}</Text>
            <Text style={styles.nextSchool}>{next?.school ?? 'You’re all caught up'}</Text>
            {next?.detail ? <Text style={styles.nextDetail}>{next.detail}</Text> : null}
          </View>
        </View>
        {next && (
          <Button {...salesFilledProps} title={next.title} size="md"
            rightIcon={<ArrowRight size={17} color={salesColors.heroInk} />}
            style={[salesStyles.heroButton, styles.nextButton]} onPress={next.onPress} />
        )}
      </View>
      {!wide && companyLink}
    </MotionSection>
  );
}

const heroBorder = '#E5DDFF30';
const styles = StyleSheet.create({
  hero: {
    overflow: 'hidden', borderRadius: borderRadius.xl, backgroundColor: '#27234E',
    padding: 28, gap: 22, borderWidth: 1, borderColor: '#342A58',
  },
  heroWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 32, gap: 28, minHeight: 226 },
  heroCompact: { borderRadius: borderRadius.lg, padding: 16, paddingBottom: 8, gap: 12 },
  intro: { gap: 8, minWidth: 0 },
  introWide: { flex: 1 },
  date: {
    minHeight: 28, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center',
    gap: 7, borderRadius: borderRadius.full, borderWidth: 1, borderColor: heroBorder,
    backgroundColor: '#E5DDFF0D', paddingHorizontal: 9, paddingVertical: 4,
  },
  dateText: { ...theme.typography.caption, color: '#E6DFFF', fontSize: 12, fontWeight: '600', flexShrink: 1 },
  title: { ...theme.typography.h1, color: '#FFFFFF', fontSize: 46, lineHeight: 51, letterSpacing: -1.65 },
  titleCompact: { fontSize: 33, lineHeight: 38, letterSpacing: -1.15 },
  subtitle: { ...theme.typography.bodySmall, color: '#DDD6F4', lineHeight: 21 },
  company: {
    alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 8, marginLeft: -8, borderRadius: borderRadius.xs,
  },
  companyActive: { backgroundColor: '#E5DDFF18' },
  companyText: { ...theme.typography.bodySmall, color: '#F5F0FF', fontWeight: '600' },
  next: {
    borderRadius: borderRadius.md, borderWidth: 1, borderColor: heroBorder,
    backgroundColor: '#16152B80', minWidth: 0, padding: 14, gap: 13,
  },
  nextWide: { flexBasis: '38%', maxWidth: 460, padding: 18 },
  nextHead: { flexDirection: 'row', alignItems: 'flex-start', gap: 11 },
  nextCopy: { flex: 1, minWidth: 0, gap: 3 },
  nextCaption: { ...theme.typography.caption, fontSize: 12, fontWeight: '700', color: '#D9CFFF' },
  nextSchool: { ...theme.typography.h4, lineHeight: 22, color: '#FFFFFF', fontWeight: '700' },
  nextDetail: { ...theme.typography.caption, color: '#DDD6F4', lineHeight: 18 },
  nextButton: { alignSelf: 'stretch', backgroundColor: '#5A41C8' },
  orbits: {
    position: 'absolute', right: -112, top: -194, width: 510, height: 510, borderRadius: 255,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#D4C8FF2E',
    backgroundColor: '#BAA0FF08',
  },
  orbitMiddle: {
    width: 390, height: 390, borderRadius: 195, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#D4C8FF26', backgroundColor: '#BAA0FF0B',
  },
  orbitInner: { width: 272, height: 272, borderRadius: 136, borderWidth: 1, borderColor: '#D4C8FF26' },
});
