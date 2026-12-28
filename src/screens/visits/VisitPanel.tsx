import React, { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Check, ChevronDown, ChevronUp, ListChecks, LocateFixed, MapPinCheck } from 'lucide-react-native';
import { Card } from '../../components/ui/Card';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { MotionSection } from '../../components/ui/MotionSection';
import { getCardTone } from '../../constants/experienceColors';
import { borderRadius, workspaceUi } from '../../constants/layout';
import { hasCompleteChecklist, visitTasks } from '../../content/salesFieldGuide';
import { FieldSteps } from '../field/fieldUi';
import { useSalesLayout } from '../sales/salesUi';
import { Page } from '../territory/territoryUi';

// The field route and school profile each own a scroll view. Keep visit actions
// outside it on phones so the next step stays reachable even with the form open.
const FooterContext = createContext<((footer: ReactNode) => void) | null>(null);

export function VisitPage(props: React.ComponentProps<typeof Page>) {
  const { palette, compact } = useSalesLayout();
  const { height } = useWindowDimensions();
  const [footer, setFooter] = useState<ReactNode>(null);
  const dock = compact && height >= 480;
  return (
    <FooterContext.Provider value={dock ? setFooter : null}>
      <Page {...props} />
      {dock && footer && (
        <View style={[styles.dock, { backgroundColor: palette.surface, borderTopColor: palette.line }]}>
          {footer}
        </View>
      )}
    </FooterContext.Provider>
  );
}

function VisitFooter({ children }: { children: ReactNode }) {
  const setFooter = useContext(FooterContext);
  useLayoutEffect(() => {
    if (!setFooter) return;
    setFooter(children);
    return () => setFooter(null);
  }, [children, setFooter]);
  return setFooter ? null : children;
}

export type VisitChecks = {
  checked: string[];
  onChange: (checked: string[]) => void;
};

function Checklist({ checks, busy, review }: { checks: VisitChecks; busy: boolean; review: boolean }) {
  const { palette, wide, isDark } = useSalesLayout();
  const [open, setOpen] = useState(review && !hasCompleteChecklist(checks.checked));
  const expanded = wide || open;
  const done = getCardTone('mint', isDark);
  const count = visitTasks.filter(task => checks.checked.includes(task.id)).length;
  const paint = count === visitTasks.length ? done : getCardTone(review ? 'honey' : 'blue', isDark);
  const Toggle = expanded ? ChevronUp : ChevronDown;
  const header = (
    <>
      <ListChecks size={21} color={paint.accent} />
      <View style={styles.grow}>
        <Text style={[styles.checkTitle, { color: paint.ink }]}>Visit checklist</Text>
        {!expanded && count < visitTasks.length && (
          <Text style={[workspaceUi.caption, { color: paint.muted }]}>Required to save</Text>
        )}
      </View>
      <Text accessibilityLiveRegion="polite" style={[styles.count, { backgroundColor: paint.surface, color: paint.accent }]}>
        {count} of {visitTasks.length}
      </Text>
      {!wide && <Toggle size={18} color={paint.accent} />}
    </>
  );
  return (
    <View style={[styles.guide, wide && styles.side, { backgroundColor: paint.panel, borderColor: paint.border }]}>
      {wide ? <View style={styles.checkHeader}>{header}</View> : (
        <MotionPressable accessibilityRole="button" accessibilityLabel="Visit checklist"
          accessibilityState={{ expanded }} accessibilityValue={{ text: `${count} of ${visitTasks.length} required tasks` }} onPress={() => setOpen(!open)} style={styles.checkHeader}>
          {header}
        </MotionPressable>
      )}
      {expanded && <>
        <Text style={[styles.caption, { color: paint.muted }]}>All five tasks are required, even if there was no meeting.</Text>
        {visitTasks.map(({ id, label }) => {
          const checked = checks.checked.includes(id);
          return (
            <MotionPressable key={id} accessibilityRole="checkbox" accessibilityLabel={label}
              accessibilityState={{ checked, disabled: busy }} disabled={busy}
              onPress={() => checks.onChange(checked ? checks.checked.filter(v => v !== id) : [...checks.checked, id])}
              style={({ focused }) => [styles.checkRow, { borderTopColor: paint.border, backgroundColor: focused ? paint.surface : 'transparent' }]}>
              <View style={[styles.box, { borderColor: checked ? done.accent : paint.accent,
                backgroundColor: checked ? done.accent : palette.surface }]}>
                {checked && <Check size={14} strokeWidth={3} color={done.panel} />}
              </View>
              <Text style={[styles.item, { color: checked ? done.accent : paint.ink }]}>{label}</Text>
            </MotionPressable>
          );
        })}
      </>}
    </View>
  );
}

export function VisitPanel({ step, title, children, actions, checks, busy }: {
  step: number;
  title: string;
  children: ReactNode;
  actions: ReactNode;
  checks: VisitChecks;
  busy: boolean;
}) {
  const { palette, wide, compact } = useSalesLayout();
  const checklist = <Checklist key={step} checks={checks} busy={busy} review={step === 3} />;
  return (
    <View style={[styles.layout, wide && styles.columns]}>
      <Card accentEdge={false} variant="outlined" style={[styles.main, wide && styles.grow, compact && styles.phone]}>
        <FieldSteps labels={['Location', 'Meeting', 'Follow-up', 'Review']} current={step} />
        {!wide && checklist}
        <MotionSection transitionKey={step} style={styles.content}>
          <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.title, { color: palette.ink }]}>
            {title}
          </Text>
          {children}
        </MotionSection>
        <VisitFooter>{actions}</VisitFooter>
      </Card>
      {wide && checklist}
    </View>
  );
}

export function LocationStatus({ ready = false, title, detail }: { ready?: boolean; title: string; detail: string }) {
  const { isDark, palette } = useSalesLayout();
  const tone = getCardTone(ready ? 'mint' : 'blue', isDark);
  const Icon = ready ? MapPinCheck : LocateFixed;
  return (
    <View style={styles.location}>
      <View style={[styles.pin, { backgroundColor: tone.surface }]}><Icon color={tone.accent} size={24} /></View>
      <View style={styles.grow}>
        <Text style={[styles.status, { color: ready ? tone.accent : palette.ink }]}>{title}</Text>
        <Text style={[workspaceUi.body, { color: palette.muted }]}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { gap: workspaceUi.sectionGap },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { gap: 20 },
  grow: { flex: 1, minWidth: 0 },
  phone: { gap: 16, padding: workspaceUi.cardPadding },
  content: { gap: 16 },
  title: { ...workspaceUi.sectionTitle, fontWeight: '700', fontSize: 20, lineHeight: 26 },
  guide: { borderRadius: borderRadius.md, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4 },
  side: { width: '33%', maxWidth: 390, padding: 16, borderRadius: workspaceUi.cardRadius },
  checkHeader: { flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 44 },
  checkTitle: { ...workspaceUi.body, fontWeight: '700' },
  count: { ...workspaceUi.caption, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 4, borderRadius: borderRadius.full },
  caption: { ...workspaceUi.caption, paddingBottom: 12 },
  checkRow: { flexDirection: 'row', gap: 12, minHeight: 48, paddingVertical: 12, borderTopWidth: 1 },
  box: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  item: { ...workspaceUi.body, flex: 1 },
  location: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  pin: { width: 48, height: 48, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center' },
  status: { ...workspaceUi.body, fontWeight: '700' },
  dock: { borderTopWidth: 1, paddingVertical: 12, paddingHorizontal: workspaceUi.phoneGutter },
});
