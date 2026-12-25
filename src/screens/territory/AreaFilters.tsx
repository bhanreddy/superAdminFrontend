import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronDown, ChevronUp, Map, MapPin } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { errorText, territoryApi } from '../../services/territoryService';
import { Copy, useTerritoryLayout } from './territoryUi';

type Area = { district: string; mandal: string };
type Field = keyof Area;

export function AreaFilters({ value, onChange }: { value: Area; onChange: (area: Area) => void }) {
  const { palette } = useTerritoryLayout();
  const [open, setOpen] = useState<Field>();
  const [search, setSearch] = useState('');
  const [districts, setDistricts] = useState<string[]>();
  const [mandals, setMandals] = useState<{ district: string; names: string[] }>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const { district } = value;
  const names = open === 'district' ? districts : mandals?.district === district ? mandals.names : undefined;

  useEffect(() => {
    if (!open || names) return;
    const controller = new AbortController();
    const { signal } = controller;
    const request =
      open === 'district' ? territoryApi.schoolDistricts(signal) : territoryApi.schoolMandals(signal, district);
    request
      .then((options) => {
        if (signal.aborted) return;
        if (open === 'district') setDistricts(options);
        else setMandals({ district, names: options });
      })
      .catch((cause) => {
        if (!signal.aborted) setError(errorText(cause));
      });
    return () => controller.abort();
  }, [open, district, names, attempt]);

  const select = (name: string) => {
    if (!open) return;
    setOpen(undefined);
    if (value[open] === name) return;
    onChange(open === 'district' ? { district: name, mandal: '' } : { district, mandal: name });
  };
  const query = search.trim().toLowerCase();
  const options = ['', ...(names ?? [])].filter((name) => (name || `All ${open}s`).toLowerCase().includes(query));
  const labels = { district: 'District', mandal: 'Mandal' };
  return (
    <View style={styles.group}>
      <View style={styles.fields}>
        {(['district', 'mandal'] as const).map((key) => {
          const Icon = key === 'district' ? Map : MapPin;
          const expanded = open === key;
          const Chevron = expanded ? ChevronUp : ChevronDown;
          const title = value[key] || `All ${key}s`;
          return (
            <Button
              key={key}
              title={title}
              accessibilityLabel={`${labels[key]}, ${title}`}
              accessibilityState={{ expanded }}
              variant="outline"
              size="sm"
              style={[
                styles.trigger,
                (expanded || !!value[key]) && { backgroundColor: palette.inset, borderColor: palette.action },
              ]}
              leftIcon={<Icon size={16} color={value[key] ? palette.action : palette.muted} />}
              rightIcon={<Chevron size={15} color={palette.muted} />}
              onPress={() => {
                setError('');
                setSearch('');
                setOpen(expanded ? undefined : key);
              }}
            />
          );
        })}
      </View>
      {open && (
        <View style={[styles.menu, { backgroundColor: palette.surface, borderColor: palette.line }]}>
          <Input
            accessibilityLabel={`Search ${open}s`}
            placeholder={`Search ${open}s`}
            value={search}
            onChangeText={setSearch}
            containerStyle={styles.search}
            autoCorrect={false}
          />
          <ScrollView
            accessibilityLabel={`${labels[open]} options`}
            style={styles.options}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
          >
            {options.map((name) => (
              <MotionPressable
                key={name}
                accessibilityRole="radio"
                accessibilityState={{ checked: name === value[open] }}
                onPress={() => select(name)}
                hoverColor={name === value[open] ? undefined : palette.inset}
                style={({ focused }) => [
                  styles.option,
                  (focused || name === value[open]) && { backgroundColor: palette.inset },
                ]}
              >
                <Text style={[styles.optionText, { color: palette.ink }]}>{name || `All ${open}s`}</Text>
                {name === value[open] && <Check size={16} color={palette.action} />}
              </MotionPressable>
            ))}
            {names && options.length === 0 && <Copy>No matching {open}s</Copy>}
          </ScrollView>
          {error ? (
            <>
              <Copy tone="error">{error}</Copy>
              <Button
                title={`Retry ${open}s`}
                size="sm"
                variant="outline"
                onPress={() => {
                  setError('');
                  setAttempt((n) => n + 1);
                }}
              />
            </>
          ) : (
            !names && <Copy>Loading {open}s…</Copy>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  fields: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  trigger: { justifyContent: 'space-between', flexBasis: 126, flexGrow: 1, paddingHorizontal: 9, minHeight: 46 },
  menu: { borderWidth: 1, borderRadius: 14, padding: 8, gap: 6 },
  search: { marginBottom: 0 },
  options: { maxHeight: 216, flexGrow: 0 },
  option: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    gap: 8,
    borderRadius: 10,
  },
  optionText: { flexShrink: 1, fontSize: 14 },
});
