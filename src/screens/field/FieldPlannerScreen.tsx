import { workspaceUi } from '../../constants/layout';
import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Calendar, Search, X } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { useTerritory } from '../../contexts/TerritoryContext';
import { fieldVisitApi } from '../../services/fieldVisitService';
import { GlassCard, SkeletonActionList } from '../founder/founderUi';
import { salesFilledProps, SalesBadge, SalesEmpty, SalesHero, SalesPanel, SalesTabs, salesStyles, useSalesLayout } from '../sales/salesUi';
import { Button } from '../../components/ui/Button';

function localDate(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}

function labelFor(date: string) {
  const tomorrow = localDate(1);
  const today = localDate(0);
  const pretty = new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  if (date === tomorrow) return `Tomorrow · ${pretty}`;
  if (date === today) return `Today · ${pretty}`;
  return pretty;
}

const TIMES = ['09:00', '10:30', '12:00', '14:00', '16:00'];

export default function FieldPlannerScreen() {
  const { colors } = useTheme();
  const { palette, wide } = useSalesLayout();
  const router = useRouter();
  const { role } = useAuth();
  const { today } = useTerritory();
  const personalTerritory = role === 'TERRITORY_SUPER_ADMIN' || Boolean(today?.label);
  const [date, setDate] = useState(localDate(1));
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [plan, setPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [priority, setPriority] = useState('MEDIUM');
  const [time, setTime] = useState('10:30');
  const [note, setNote] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState('');

  const load = useCallback(async (planDate: string) => {
    setLoading(true);
    try {
      const res: any = await fieldVisitApi.getPlan(planDate);
      setPlan(res?.data ?? res);
    } catch {
      setPlan(null);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { load(date); }, [date, load]);

  const search = async () => {
    if (query.trim().length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const res: any = await fieldVisitApi.searchSchools(query.trim());
      const rows = res?.data ?? res;
      const list = Array.isArray(rows) ? rows : [];
      setResults(list);
      setSearched(true);
      return list;
    } catch {
      Alert.alert('Search failed', 'School search needs a connection. Try again when you are online.');
      return [];
    } finally { setSearching(false); }
  };

  const add = async (school: any) => {
    try {
      await fieldVisitApi.addPlanStop({
        date,
        school_account_id: school.id,
        priority,
        appointment_time: time,
        research_note: note,
        contact_name: school.contact_name,
        contact_phone: school.contact_phone || school.phone,
      });
      setNote('');
      setQuery('');
      setResults([]);
      setSearched(false);
      setSelectedId(null);
      setFormMessage('');
      load(date);
    } catch (e: any) {
      const message = e?.response?.data?.error || 'This school may already be on the plan.';
      setFormMessage(message);
      Alert.alert('Could not add school', message);
    }
  };

  const save = async () => {
    const name = query.trim();
    if (name.length < 2 && !selectedId) {
      setFormMessage('Enter the school name, then save.');
      return;
    }
    setSaving(true);
    setFormMessage('');
    try {
      let school = results.find((row) => row.id === selectedId) || null;
      if (!school && name.length >= 2) {
        const list = await search();
        const wanted = name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        school = (list || []).find((row) => row.name?.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() === wanted) || null;
      }
      if (!school) {
        const range = note.match(/(\d[\d,]*)\s*\+/)?.[1]?.replace(/,/g, '');
        try {
          const created: any = await fieldVisitApi.createSchool({
            name,
            student_range: range ? `${range}+` : null,
            create_anyway_reason: 'Researched and added from the day planner',
          });
          const account = created?.account || created;
          school = { id: account.id, name: account.name, phone: account.phone };
        } catch (createError: any) {
          const matches = createError?.response?.data?.details?.matches;
          if (createError?.response?.status === 409 && matches?.[0]?.id) {
            school = matches[0];
          } else {
            throw createError;
          }
        }
      }
      await add(school);
    } catch (e: any) {
      setFormMessage(e?.response?.data?.error || 'Could not save this plan. Try again.');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: string) => {
    try {
      await fieldVisitApi.removePlanStop(id);
      load(date);
    } catch (e: any) {
      Alert.alert('Could not remove', e?.response?.data?.error || 'Visited stops stay on the day.');
    }
  };

  const stops = plan?.stops || [];

  return (
    <ScrollView style={{ backgroundColor: palette.canvas }} keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: 120, gap: 16 }}>
      <SalesHero title="Plan school visits" icon={Calendar} subtitle="Choose a date, find a school, and set an appointment and priority." />
      <SalesTabs items={[1, 0, 2].map((offset) => {
        const key = localDate(offset);
        return { key, label: labelFor(key) };
      })} value={date} onChange={setDate} accessibilityLabel="Plan date" />
      <View style={{ flexDirection: wide ? 'row' : 'column', alignItems: wide ? 'flex-start' : 'stretch', gap: 16 }}>
        <SalesPanel title="Add a school stop" tone="blue" style={wide ? { flex: 1, minWidth: 0 } : undefined}>
          <View style={styles.searchRow}>
            <TextInput accessibilityLabel="School name, area, or district" value={query} onChangeText={(value) => { setQuery(value); setSelectedId(null); }} onSubmitEditing={search}
              placeholder="Name, area, or district" placeholderTextColor="rgba(150,150,160,0.7)"
              style={[styles.input, { color: colors.textPrimary, borderColor: colors.glassBorder }]} />
            <Pressable {...salesFilledProps} accessibilityLabel="Search" accessibilityRole="button" onPress={search} style={[styles.searchBtn, salesStyles.heroButton]}>
              <Search size={16} color="#fff" />
            </Pressable>
          </View>
          {searching ? <SkeletonActionList count={2} /> : null}
          {!searching && searched && results.length === 0 ? (
            <Text style={[styles.meta, { color: colors.textSecondary, marginTop: 12 }]}>No school matches that search. Try a shorter name or a district.</Text>
          ) : null}
          {!searching && results.map((school) => (
            <Pressable accessibilityRole="button" key={school.id} accessibilityState={{ selected: selectedId === school.id }} onPress={() => { setSelectedId(school.id); setQuery(school.name); }}
              style={[styles.result, { borderColor: selectedId === school.id ? colors.primary : colors.glassBorder, borderWidth: selectedId === school.id ? 1.5 : 0, borderTopWidth: 1 }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.textPrimary }]}>{school.name}</Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {[school.locality_raw, school.district_raw].filter(Boolean).join(' · ') || 'Area not on file'}
                  {school.contact_name ? ` · ${school.contact_name}` : ''}
                  {school.sales_stage ? ` · ${school.sales_stage}` : ''}
                  {school.total_students ? ` · ${school.total_students} students` : ''}
                </Text>
              </View>
            </Pressable>
          ))}
          <Text style={[styles.label, { color: colors.textSecondary }]}>Appointment</Text>
          <View style={styles.chips}>
            {TIMES.map((slot) => (
              <Pressable accessibilityRole="button" key={slot} onPress={() => setTime(slot)}
                style={[styles.chip, { borderColor: time === slot ? palette.action : 'rgba(150,150,160,0.35)' }]}>
                <Text style={{ color: time === slot ? palette.action : colors.textSecondary, fontWeight: '700', fontSize: 12 }}>{slot}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Priority</Text>
          <View style={styles.chips}>
            {['HIGH', 'MEDIUM', 'LOW'].map((level) => (
              <Pressable accessibilityRole="button" key={level} onPress={() => setPriority(level)}
                style={[styles.chip, { borderColor: priority === level ? colors.warning : 'rgba(150,150,160,0.35)' }]}>
                <Text style={{ color: priority === level ? colors.warning : colors.textSecondary, fontWeight: '700', fontSize: 12 }}>{level}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput accessibilityLabel="Visit research note" value={note} onChangeText={setNote} placeholder="Why this school — renewal, size, who to meet"
            placeholderTextColor="rgba(150,150,160,0.7)"
            style={[styles.input, { color: colors.textPrimary, borderColor: colors.glassBorder, marginTop: 8 }]} />
          <Button {...salesFilledProps} title="Save to plan" onPress={save} loading={saving} style={salesStyles.heroButton} />
          {formMessage ? <Text accessibilityRole="alert" style={[styles.meta, { color: colors.error }]}>{formMessage}</Text> : null}
        </SalesPanel>

        <SalesPanel title="Planned school stops" description={`${labelFor(date)} · ${stops.length} ${stops.length === 1 ? 'school' : 'schools'}`}
          style={wide ? { flex: 1, minWidth: 0 } : undefined}>
        {loading ? <SkeletonActionList count={2} /> : stops.length === 0 ? (
          <SalesEmpty icon={Calendar} title="No stops planned" description="Add the first school for this day." />
        ) : stops.map((stop: any, index: number) => (
          <GlassCard key={stop.id} style={styles.stop}>
            <View style={styles.stopTop}>
              <Text style={[styles.index, { color: colors.primary }]}>{index + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.textPrimary }]}>{stop.school_name}</Text>
                <Text style={[styles.meta, { color: colors.textSecondary }]}>
                  {stop.appointment_at ? new Date(stop.appointment_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Time open'}
                  {stop.area ? ` · ${stop.area}` : ''}
                </Text>
                <SalesBadge label={`${stop.priority || 'MEDIUM'} priority`} tone={stop.priority === 'HIGH' ? 'honey' : 'blue'} />
                {stop.research_note ? <Text style={[styles.meta, { color: colors.textPrimary }]}>{stop.research_note}</Text> : null}
              </View>
              <Pressable accessibilityLabel="Remove planned stop" accessibilityRole="button" onPress={() => remove(stop.id)} style={styles.removeBtn}>
                <X size={16} color={colors.error} />
              </Pressable>
            </View>
          </GlassCard>
        ))}

          <Button title={personalTerritory ? 'Open My Territory' : 'Open today’s visits'} variant="outline"
            onPress={() => router.push((personalTerritory ? { pathname: '/(app)/territory', params: { tab: 'days' } } : '/(app)/field/today') as never)} />
        </SalesPanel>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: workspaceUi.chipRadius, borderWidth: 1.5 },
  label: { fontSize: 12, fontWeight: '600', marginTop: 10, marginBottom: 6 },
  searchRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
  input: { flex: 1, borderWidth: 1, borderRadius: workspaceUi.controlRadius, paddingHorizontal: 12, paddingVertical: 12, fontSize: 16 },
  searchBtn: { width: 46, minHeight: 44, borderRadius: workspaceUi.controlRadius, alignItems: 'center', justifyContent: 'center' },
  result: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 12, marginTop: 12 },
  name: { fontSize: 14.5, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2, lineHeight: 16 },
  stop: { padding: 14, marginBottom: 10 },
  stopTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  index: { fontSize: 16, fontWeight: '800', width: 18 },
  removeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
