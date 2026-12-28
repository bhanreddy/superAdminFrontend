import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, ListChecks } from 'lucide-react-native';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { getCardTone } from '../../constants/experienceColors';
import { borderRadius, workspaceUi } from '../../constants/layout';
import { visitTasks } from '../../content/salesFieldGuide';
import type { VisitChecklistRecord } from '../../types/visitChecklist';
import { useSalesLayout } from '../sales/salesUi';

const timestamp = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata',
});

export function visitTimestamp(value?: string | null) {
  return value && Number.isFinite(Date.parse(value)) ? timestamp.format(new Date(value)) + ' IST' : '';
}

export function RecordedChecklist({ record, title, subtitle, rep }: {
  record?: VisitChecklistRecord | null;
  title?: string;
  subtitle?: string;
  rep?: string;
}) {
  const { isDark } = useSalesLayout();
  const [open, setOpen] = useState(false);
  const ids = record?.checklist;
  const recorded = Array.isArray(ids);
  const count = visitTasks.filter(task => ids?.includes(task.id)).length;
  const status = recorded ? `${count} of ${visitTasks.length} tasks` : 'No checklist recorded';
  const paint = getCardTone(recorded ? (count === visitTasks.length ? 'mint' : 'honey') : 'blue', isDark);
  const Toggle = open ? ChevronUp : ChevronDown;
  const confirmed = visitTimestamp(record?.checklist_confirmed_at);
  const onBehalf = rep && record?.checklist_confirmed_by && rep !== record.checklist_confirmed_by;
  const header = <>
    <View style={styles.grow}>
      {title && <Text style={[styles.title, { color: paint.ink }]}>{title}</Text>}
      {subtitle && <Text style={[workspaceUi.caption, { color: paint.muted }]}>{subtitle}</Text>}
      <View style={styles.status}>
        <ListChecks size={18} color={paint.accent} />
        <Text style={[styles.count, { color: paint.accent }]}>{status}</Text>
      </View>
    </View>
    {recorded && <Toggle size={18} color={paint.accent} />}
  </>;
  return <View style={[styles.card, { backgroundColor: paint.panel, borderColor: paint.border }]}>
    {recorded ? <MotionPressable accessibilityRole="button" accessibilityState={{ expanded: open }}
      accessibilityLabel={[title || 'Visit checklist', subtitle, status].filter(Boolean).join(', ')}
      onPress={() => setOpen(!open)} style={styles.header}>{header}</MotionPressable>
      : <View style={styles.header}>{header}</View>}
    {recorded && open && <View style={[styles.details, { borderTopColor: paint.border }]}>
      {visitTasks.map(({ id, label }) => {
        const checked = ids.includes(id);
        const Icon = checked ? CheckCircle2 : Circle;
        return <View key={id} style={styles.item} accessible
          accessibilityLabel={`${checked ? 'Completed' : 'Incomplete'}. ${label}`}>
          <Icon size={18} color={checked ? paint.accent : paint.muted} />
          <Text style={[workspaceUi.body, { flex: 1, color: paint.ink }]}>{label}</Text>
        </View>;
      })}
      {!!confirmed && <Text style={[workspaceUi.caption, { color: paint.muted }]}>
        {onBehalf ? 'Saved on behalf of this rep' : 'Saved in CRM'} · {confirmed}
      </Text>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: borderRadius.md, paddingHorizontal: 14 },
  header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 12 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  title: { ...workspaceUi.body, fontWeight: '700' },
  status: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  count: { ...workspaceUi.caption, fontWeight: '700', flexShrink: 1 },
  details: { gap: 12, paddingVertical: 14, borderTopWidth: 1 },
  item: { flexDirection: 'row', gap: 10 },
});
