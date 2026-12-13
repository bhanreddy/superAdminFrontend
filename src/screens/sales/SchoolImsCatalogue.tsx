import React, { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Modal, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronUp, Layers, X } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { borderRadius } from '../../constants/layout';
import { catalogue } from '../../content/schoolImsCatalogue';
import { useTheme } from '../../contexts/ThemeContext';
import { plans, type SchoolImsPlan } from './schoolImsPricing';

type Feature = (typeof catalogue)[number];
const filters = ['Included', 'New in plan', 'Controls', 'Excluded'] as const;
type Filter = (typeof filters)[number];
const sellable = (row: Feature) => row.status === 'Included' || row.status === 'Setup';
const index = catalogue.map(row => ({
  row,
  keywords: [row.category, row.name, row.detail, row.tier, row.status, ...row.keys, ...row.routes, ...row.api]
    .join(' ').toLowerCase(),
}));

export function catalogueRows(plan: SchoolImsPlan, filter: Filter, search: string) {
  const terms = search.toLowerCase().trim().split(/\s+/);
  return index.filter(({ row, keywords }) => {
    if (filter === 'Excluded') return !sellable(row) && terms.every(term => keywords.includes(term));
    if (!sellable(row) || plans.indexOf(row.tier as SchoolImsPlan) > plans.indexOf(plan)) return false;
    if (filter === 'New in plan' && row.tier !== plan) return false;
    if (filter === 'Controls' && !row.tests.length) return false;
    return terms.every(term => keywords.includes(term));
  }).map(entry => entry.row);
}

const switchTiers = new Map(catalogue.flatMap(f => f.keys.map(key =>
  [key, sellable(f) ? 'From ' + f.tier : 'Outside plans'] as const)));
export const schoolPlanLabel = (key: string) => switchTiers.get(key);

const FeatureRow = memo(function FeatureRow({ item }: { item: Feature }) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;
  const [limit, setLimit] = useState(8);
  return <View style={[styles.entry, { borderColor: colors.borderSubtle }]}>
    <MotionPressable accessibilityRole="button" accessibilityLabel={item.name}
      accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.entryButton}>
      <View style={styles.grow}>
        <Text style={[styles.small, { color: colors.textSecondary }]}>{item.category} · {item.tier}
          {item.status === 'Setup' ? ' · Requires setup' : !sellable(item) ? ' · ' + item.status : ''}
          {item.tests.length > 0 ? ' · Focused tests' : ''}</Text>
        <Text style={[styles.heading, { color: colors.textPrimary }]}>{item.name}</Text>
        <Text style={[styles.copy, { color: colors.textSecondary }]}>{item.detail}</Text>
      </View>
      <Chevron size={18} color={colors.textSecondary} />
    </MotionPressable>
    {expanded && <View style={[styles.details, { backgroundColor: colors.surface }]}>
      {item.routes.length > 0 && <Text selectable style={[styles.copy, { color: colors.textPrimary }]}>App · {item.routes.join('   ')}</Text>}
      {item.keys.length > 0 && <Text selectable style={[styles.small, { color: colors.textSecondary }]}>Switches · {item.keys.join(', ')}</Text>}
      {item.tests.length > 0 && <Text selectable style={[styles.small, { color: colors.textSecondary }]}>Tests · {item.tests.join('\n')}</Text>}
      {item.api.length > 0 && <>
        <Text selectable style={[styles.small, { color: colors.textPrimary }]}>{item.api.length} API routes{'\n'}{item.api.slice(0, limit).join('\n')}</Text>
        {limit < item.api.length && <Button variant="outline" size="sm" title="Show more routes" onPress={() => setLimit(n => n + 20)} />}
      </>}
    </View>}
  </View>;
});

function Catalogue({ initial, close }: { initial: SchoolImsPlan; close: () => void }) {
  const { colors } = useTheme();
  const [plan, setPlan] = useState(initial);
  const [filter, setFilter] = useState<Filter>('Included');
  const [query, setQuery] = useState('');
  const rows = useMemo(() => catalogueRows(plan, filter, query), [plan, filter, query]);
  const renderRow = useCallback(({ item }: { item: Feature }) => <FeatureRow item={item} />, []);
  const option = (value: string, selected: boolean, choose: () => void) =>
    <MotionPressable key={value} accessibilityRole="button" accessibilityLabel={value}
      accessibilityState={{ selected }} onPress={choose}
      style={[styles.option, { backgroundColor: selected ? colors.textPrimary : colors.surface }]}>
      <Text style={[styles.small, { color: selected ? colors.card : colors.textPrimary }]}>{value}</Text>
    </MotionPressable>;

  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <SafeAreaView style={[styles.root, { backgroundColor: colors.backdrop }]}>
      <View accessibilityViewIsModal style={[styles.dialog, { backgroundColor: colors.card }]}>
        <View style={styles.header}>
          <View style={styles.grow}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.textPrimary }]}>SchoolIMS features</Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>Comparing plans keeps school permissions unchanged.</Text>
          </View>
          <Button variant="ghost" size="sm" accessibilityLabel="Close feature comparison" onPress={close}
            icon={<X size={20} color={colors.textSecondary} />} />
        </View>
        <Input accessibilityLabel="Search features and routes" placeholder="Search features, controls or routes"
          value={query} onChangeText={setQuery} autoCapitalize="none" autoCorrect={false} containerStyle={styles.search} />
        <FlatList data={rows} keyExtractor={item => item.id} renderItem={renderRow}
          keyboardShouldPersistTaps="handled" initialNumToRender={6} windowSize={5} maxToRenderPerBatch={6}
          ListHeaderComponent={<View style={styles.tools}>
            <View style={styles.options}>{plans.map(p => option(p, p === plan && filter !== 'Excluded', () => {
              setPlan(p);
              if (filter === 'Excluded') setFilter('Included');
            }))}</View>
            <View style={styles.options}>{filters.map(value => option(value, value === filter, () => setFilter(value)))}</View>
            <Text accessibilityLiveRegion="polite" style={[styles.small, { color: colors.textSecondary }]}>
              {rows.length} {rows.length === 1 ? 'match' : 'matches'} · {filter === 'Excluded'
                ? 'All plans · Internal or unfinished. Exclude from quotes.'
                : filter === 'Controls' ? 'Controls with focused tests · Tap for evidence'
                : 'Tap a feature for app and API routes'}
            </Text>
          </View>}
          ListEmptyComponent={<View style={styles.tools}>
            <Text style={{ color: colors.textPrimary }}>No matches in this view.</Text>
            <Button title="Show all features" variant="outline" onPress={() => { setQuery(''); setFilter('Included'); setPlan('Elite'); }} />
          </View>} />
      </View>
    </SafeAreaView>
  </Modal>;
}

export function CatalogueButton({ plan }: { plan?: SchoolImsPlan }) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const label = plan ? 'Explore ' + plan + ' features' : 'Compare SchoolIMS plans';
  return <>
    <Button variant="outline" title={label} accessibilityLabel={label} onPress={() => setOpen(true)}
      leftIcon={<Layers size={17} color={colors.textPrimary} />} />
    {open && <Catalogue initial={plan || 'Elite'} close={() => setOpen(false)} />}
  </>;
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  dialog: { width: '96%', maxWidth: 760, height: '94%', maxHeight: 880, paddingHorizontal: 16, paddingBottom: 12, borderRadius: borderRadius.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  grow: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontWeight: '700', fontSize: 20 },
  heading: { fontWeight: '700', fontSize: 16, lineHeight: 22 },
  copy: { fontSize: 14, lineHeight: 21 },
  small: { fontSize: 12, lineHeight: 18, fontWeight: '500' },
  search: { marginBottom: 4 },
  tools: { gap: 8, paddingVertical: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  option: { minHeight: 44, justifyContent: 'center', alignItems: 'center', flexGrow: 1, borderRadius: borderRadius.md, paddingHorizontal: 8 },
  entry: { borderTopWidth: StyleSheet.hairlineWidth },
  entryButton: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  details: { padding: 12, gap: 8, borderRadius: borderRadius.md, marginBottom: 12 },
});
