import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MotionSection } from '../../components/ui/MotionSection';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { useTheme } from '../../contexts/ThemeContext';
import { workspaceUi } from '../../constants/layout';
import { getCardTone, salesColors, type CardTone } from '../../constants/experienceColors';
import { SalesPanel, salesStyles, useSalesLayout } from '../sales/salesUi';

export const territoryStyles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: workspaceUi.pageGutter, paddingBottom: 48, gap: workspaceUi.sectionGap, width: '100%', maxWidth: 1512, alignSelf: 'center' },
  phone: { padding: workspaceUi.phoneGutter, paddingBottom: 32, gap: 16 },
  section: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: workspaceUi.cardPadding, gap: workspaceUi.phoneGutter / 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: workspaceUi.phoneGutter / 2 },
  field: { minWidth: 140, flexGrow: 1, flexBasis: 165 },
  title: workspaceUi.pageTitle,
  subtitle: workspaceUi.sectionTitle,
  info: workspaceUi.body,
  caption: workspaceUi.caption,
});

export function useTerritoryLayout() {
  const { wide, compact, palette } = useSalesLayout();
  return { wide, compact, palette: { ...palette, heroText: salesColors.heroInk } };
}

export function useTerritoryPageStyle() {
  const { compact } = useTerritoryLayout();
  return [territoryStyles.content, compact && territoryStyles.phone];
}

export function Page({ title, children, scrollRef }: {
  title?: string;
  children: React.ReactNode;
  scrollRef?: React.Ref<ScrollView>;
}) {
  const { palette } = useSalesLayout();
  const pageStyle = useTerritoryPageStyle();
  return <ScrollView ref={scrollRef} style={[territoryStyles.page, { backgroundColor: palette.canvas }]}
    keyboardShouldPersistTaps="handled" contentContainerStyle={pageStyle}>
    {title && <MotionSection><Text accessibilityRole="header" style={[territoryStyles.title,{color:palette.ink}]}>{title}</Text></MotionSection>}
    {children}
  </ScrollView>;
}

export function Section({title,description,tone,children}: {title:string;description?:string;tone?:CardTone;children:React.ReactNode}) {
  return <SalesPanel title={title} description={description} tone={tone}>{children}</SalesPanel>;
}

export function Copy({children,tone='default'}: {children:React.ReactNode;tone?:'default'|'strong'|'error'|'success'|'warning'}) {
  const {colors,isDark} = useTheme();
  const {palette} = useSalesLayout();
  const color = tone === 'default' ? palette.muted : tone === 'strong' ? palette.ink :
    tone === 'success' ? getCardTone('mint', isDark).accent : colors[tone];
  return <Text accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined} style={[territoryStyles.info,{color},tone === 'strong' && {fontWeight:'700'}]}>{children}</Text>;
}

export function Busy() {
  const { palette } = useTerritoryLayout();
  return <View accessibilityLabel="Loading territory data" accessibilityRole="progressbar" style={{ gap: 12, paddingVertical: 8 }}>
    {[68, 100, 86].map((width) => <View key={width}
      style={{ width: `${width}%`, height: 12, borderRadius: 6, backgroundColor: palette.line }} />)}
  </View>;
}

export function Choice<T extends string>({items,value,onChange}: {
  items: ReadonlyArray<readonly [T,string]>; value:T; onChange:(value:T)=>void;
}) {
  const {palette} = useSalesLayout();
  return <View style={territoryStyles.row}>
    {items.map(([key,label]) => {
      const selected = value === key;
      return <MotionPressable key={key} accessibilityRole="button" accessibilityState={{selected}}
        onPress={() => onChange(key)} hoverColor={selected ? undefined : palette.inset}
        style={({focused}) => [salesStyles.tab,{maxWidth:'100%',
          backgroundColor:selected ? palette.inset : palette.surface,
          borderColor:selected || focused ? palette.action : palette.line,
        }]}>
        <Text style={[salesStyles.tabLabel,{flexShrink:1,color:selected ? palette.action : palette.ink}]}>{label}</Text>
      </MotionPressable>;
    })}
  </View>;
}

export function formatTime(value?: string) {
  return value ? new Intl.DateTimeFormat('en-IN',{
    timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',
  }).format(new Date(value)) : '';
}

export function formatDay(value: string) {
  return new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',weekday:'short',day:'numeric',month:'short'})
    .format(new Date(`${value}T12:00:00+05:30`));
}

export function indiaDate() {
  const parts = new Intl.DateTimeFormat('en-CA',{
    timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',
  }).formatToParts(new Date());
  return ['year','month','day'].map((part) => parts.find((item)=>item.type===part)?.value).join('-');
}

export function indiaTime(date: string,time: string) {
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('Enter a valid date and 24-hour time');
  return new Date(`${date}T${time}:00+05:30`).toISOString();
}

export function rupees(value?: string|number|null) {
  return value == null ? 'Pending' : new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(value));
}
