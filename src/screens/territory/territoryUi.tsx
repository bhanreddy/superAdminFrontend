import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { workspaceUi } from '../../constants/layout';

export const territoryStyles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: workspaceUi.pageGutter, gap: workspaceUi.sectionGap, width: '100%', maxWidth: 1120, alignSelf: 'center' },
  phone: { padding: workspaceUi.phoneGutter },
  section: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: workspaceUi.cardPadding, gap: workspaceUi.phoneGutter / 2 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: workspaceUi.phoneGutter / 2 },
  field: { minWidth: 140, flexGrow: 1, flexBasis: 165 },
  listRow: { paddingVertical: workspaceUi.phoneGutter / 2, borderBottomWidth: StyleSheet.hairlineWidth, gap: 4 },
  title: workspaceUi.pageTitle,
  subtitle: workspaceUi.sectionTitle,
  info: workspaceUi.body,
  caption: workspaceUi.caption,
});

export function useTerritoryPageStyle() {
  const { width } = useWindowDimensions();
  return [territoryStyles.content, width < 600 && territoryStyles.phone];
}

export function Page({ title, children }: {title: string; children: React.ReactNode}) {
  const { colors } = useTheme();
  const pageStyle = useTerritoryPageStyle();
  return <ScrollView style={territoryStyles.page} keyboardShouldPersistTaps="handled" contentContainerStyle={pageStyle}>
    <Text accessibilityRole="header" style={[territoryStyles.title,{color:colors.textPrimary}]}>{title}</Text>
    {children}
  </ScrollView>;
}

export function Section({title,children}: {title:string;children:React.ReactNode}) {
  const {colors} = useTheme();
  return <View style={[territoryStyles.section,{backgroundColor:colors.surface,borderColor:colors.border}]}>
    <Text accessibilityRole="header" style={[territoryStyles.subtitle,{color:colors.textPrimary}]}>{title}</Text>
    {children}
  </View>;
}

export function Copy({children,tone='default'}: {children:React.ReactNode;tone?:'default'|'strong'|'error'|'success'|'warning'}) {
  const {colors} = useTheme();
  const color = tone === 'default' ? colors.textSecondary : tone === 'strong' ? colors.textPrimary : colors[tone];
  return <Text accessibilityLiveRegion={tone === 'error' ? 'polite' : undefined} style={[territoryStyles.info,{color}]}>{children}</Text>;
}

export function Busy() {
  return <View accessibilityLabel="Loading territory data" accessibilityRole="progressbar"><ActivityIndicator /></View>;
}

export function Choice<T extends string>({items,value,onChange}: {
  items: ReadonlyArray<readonly [T,string]>; value:T; onChange:(value:T)=>void;
}) {
  return <View style={territoryStyles.row}>
    {items.map(([key,label]) => <Button key={key} variant={value===key?'secondary':'outline'} size="sm"
      accessibilityState={{selected:value===key}} title={label} onPress={() => onChange(key)} />)}
  </View>;
}

export function formatTime(value?: string) {
  return value ? new Intl.DateTimeFormat('en-IN',{
    timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'numeric',minute:'2-digit',
  }).format(new Date(value)) : '';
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
