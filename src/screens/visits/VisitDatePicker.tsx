import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { brandColors } from '../../constants/experienceColors';
import { Button } from '../../components/ui/Button';
import { formatDay, indiaDate } from '../territory/territoryUi';
import { useSalesLayout } from '../sales/salesUi';

export function visitDateOffset(days: number, start = indiaDate()) {
  const date = new Date(`${start}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function VisitDatePicker({ label, value, onChange, earliest, latest, allowClear = true, dateOnly = false }: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  earliest: string;
  latest: string;
  allowClear?: boolean;
  dateOnly?: boolean;
}) {
  const { palette } = useSalesLayout();
  const [open, setOpen] = useState(false);
  const initial = value && value >= earliest && value <= latest ? value : earliest;
  const [month, setMonth] = useState(initial.slice(0, 7));
  const calendarMonth = month >= earliest.slice(0, 7) && month <= latest.slice(0, 7) ? month : initial.slice(0, 7);
  const first = new Date(`${calendarMonth}-01T12:00:00Z`);
  const year = first.getUTCFullYear();
  const index = first.getUTCMonth();
  const offset = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const shiftMonth = (delta: number) => setMonth(new Date(Date.UTC(year, index + delta, 1)).toISOString().slice(0, 7));

  const title = value ? `${label} · ${formatDay(value)}` : label;

  return (
    <View style={styles.container}>
      <View style={styles.controls}>
        <Button title={value && dateOnly ? formatDay(value) : title} variant="outline" size="sm"
          accessibilityLabel={title} accessibilityState={{ expanded: open }} style={{ maxWidth: '100%' }}
          leftIcon={<CalendarDays color={palette.blue} size={17} />}
          onPress={() => { if (!open) setMonth(initial.slice(0, 7)); setOpen(!open); }} />
        {!!value && allowClear && <Button title="Clear" variant="ghost" size="sm" accessibilityLabel={`Clear ${label.replace(/^Choose /, '').toLowerCase()}`}
          onPress={() => { onChange(''); setOpen(false); }} />}
      </View>
      {open && (
        <View style={[styles.calendar, { borderColor: palette.line, backgroundColor: palette.surface }]}>
          <View style={styles.month}>
            <Button icon={<ChevronLeft size={18} color={palette.ink} />} accessibilityLabel="Previous month" variant="ghost" size="sm"
              disabled={calendarMonth <= earliest.slice(0, 7)} onPress={() => shiftMonth(-1)} />
            <Text accessibilityLiveRegion="polite" style={{ color: palette.ink, fontWeight: '700' }}>
              {new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)}
            </Text>
            <Button icon={<ChevronRight size={18} color={palette.ink} />} accessibilityLabel="Next month" variant="ghost" size="sm"
              disabled={calendarMonth >= latest.slice(0, 7)} onPress={() => shiftMonth(1)} />
          </View>
          <View style={styles.grid}>
            {['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((day) => (
              <Text key={day} style={[styles.cell, styles.weekday, { color: palette.muted }]}>{day}</Text>
            ))}
            {Array.from({ length: offset + days }, (_, position) => {
              const day = position - offset + 1;
              if (day < 1) return <View key={position} style={styles.cell} />;
              const date = `${calendarMonth}-${String(day).padStart(2, '0')}`;
              const selected = date === value;
              const disabled = date < earliest || date > latest;
              return <MotionPressable key={position} accessibilityRole="button" accessibilityLabel={formatDay(date)}
                accessibilityState={{ selected, disabled }} disabled={disabled}
                onPress={() => { onChange(date); setOpen(false); }}
                style={({ focused, hovered }) => [styles.cell, styles.day, {
                  // Override the web touch minimum inline so seven columns fit a narrow phone.
                  minWidth: 0,
                  backgroundColor: selected ? palette.actionFill : focused || hovered ? palette.inset : palette.surface,
                  opacity: disabled ? 0.4 : 1,
                }]}>
                <Text style={{ color: selected ? brandColors.white : palette.ink, fontWeight: selected ? '800' : '500' }}>{day}</Text>
              </MotionPressable>;
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  calendar: { width: '100%', maxWidth: 360, borderWidth: 1, borderRadius: 12, padding: 4 },
  month: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%' },
  weekday: { textAlign: 'center', paddingVertical: 6 },
  day: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
});
