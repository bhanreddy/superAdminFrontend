import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { workspaceUi } from '../../constants/layout';
import { errorText, territoryApi } from '../../services/territoryService';
import { Copy, useTerritoryLayout } from './territoryUi';

export function MandalFilter({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { palette } = useTerritoryLayout();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [mandals, setMandals] = useState<string[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open || mandals) return;
    const controller = new AbortController();
    setError('');
    territoryApi.schoolMandals(controller.signal).then((options) => {
      if (!controller.signal.aborted) setMandals(options);
    }).catch((cause) => {
      if (!controller.signal.aborted) setError(errorText(cause));
    });
    return () => controller.abort();
  }, [open, mandals, attempt]);

  const query = search.trim().toLowerCase();
  const options = ['', ...(mandals ?? [])].filter((mandal) => (mandal || 'All mandals').toLowerCase().includes(query));

  return <View style={styles.field}>
    <Text style={[styles.label, { color: palette.ink }]}>Mandal</Text>
    <Button title={value || 'All mandals'} accessibilityLabel={`Mandal, ${value || 'All mandals'}`}
      accessibilityState={{ expanded: open }} variant="outline" style={styles.trigger}
      rightIcon={<ChevronDown size={16} color={palette.muted} />}
      onPress={() => { setSearch(''); setOpen(!open); }} />
    {open && <View style={[styles.menu, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Input accessibilityLabel="Search mandals" placeholder="Search mandals" value={search} onChangeText={setSearch}
        containerStyle={styles.search} autoCorrect={false} />
      <ScrollView accessibilityLabel="Mandal options" style={styles.options} nestedScrollEnabled keyboardShouldPersistTaps="handled">
        {options.map((mandal) => <MotionPressable key={mandal} accessibilityRole="radio"
          accessibilityState={{ checked: mandal === value }} onPress={() => { onChange(mandal); setOpen(false); }}
          style={({ hovered, focused }) => [styles.option, (hovered || focused || mandal === value) && { backgroundColor: palette.inset }]}>
          <Text style={[styles.optionText, { color: palette.ink }]}>{mandal || 'All mandals'}</Text>
          {mandal === value && <Check size={16} color={palette.action} />}
        </MotionPressable>)}
        {mandals && options.length === 0 && <Copy>No matching mandals</Copy>}
      </ScrollView>
      {error ? <><Copy tone="error">{error}</Copy>
        <Button title="Retry mandals" size="sm" variant="outline" onPress={() => setAttempt((previous) => previous + 1)} />
      </> : !mandals && <Copy>Loading mandals…</Copy>}
    </View>}
  </View>;
}

const styles = StyleSheet.create({
  field: { width: '100%', maxWidth: 360 },
  label: { marginBottom: 8, fontSize: 14, fontWeight: '600' },
  trigger: { justifyContent: 'space-between', minHeight: 46 },
  menu: { marginTop: 6, borderWidth: 1, borderRadius: workspaceUi.controlRadius, padding: 8, gap: 6 },
  search: { marginBottom: 0 },
  options: { maxHeight: 216, flexGrow: 0 },
  option: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 10, gap: 8, borderRadius: workspaceUi.chipRadius },
  optionText: { flexShrink: 1, fontSize: 14 },
});
