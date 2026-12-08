import { workspaceUi } from '../../constants/layout';
import { brandColors } from '../../constants/experienceColors';
import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Modal,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Plus, Search, X, Building, Phone } from 'lucide-react-native';
import { FinanceAction, FinanceEmpty, FinanceHeader, FinanceScroll } from '../finance/FinanceUi';
import { MotionSection } from '../../components/ui/MotionSection';
import { Input } from '../../components/ui/Input';
import { useTheme } from '../../contexts/ThemeContext';
import * as founderDb from '../../services/founderSupabase';
import type { BusinessUnitRow } from '../../types/founder';
import { styles as ds } from '../../theme/styles';
import { LinearGradient } from 'expo-linear-gradient';

import { pressableWebStyles } from '../../utils/webPressable';
import { safePressHandler } from '../../utils/safePressHandler';

/** Used for monthly gain/loss vs collections (with subscription price as the plan cost baseline). */
const SUBSCRIPTION_PLANS: { value: string; label: string }[] = [
  { value: 'FREE', label: 'Free' },
  { value: 'STARTER', label: 'Starter' },
  { value: 'PRO', label: 'Pro' },
  { value: 'ENTERPRISE', label: 'Enterprise' },
];

const PLAN_VALUES = new Set(SUBSCRIPTION_PLANS.map((p) => p.value));

function parseSubscriptionPrice(v: unknown): number | null {
  if (v == null || v === '') return null;
  const n = typeof v === 'string' ? parseFloat(v) : Number(v);
  return Number.isFinite(n) ? n : null;
}

function subscriptionLabel(plan: string | null | undefined): string {
  if (!plan) return 'Unset';
  const row = SUBSCRIPTION_PLANS.find((p) => p.value === plan);
  return row?.label ?? plan;
}

function normalizePlanForForm(plan: string | null | undefined): string {
  if (plan && PLAN_VALUES.has(plan)) return plan;
  return 'FREE';
}

function phoneDigitCount(s: string): number {
  return s.replace(/\D/g, '').length;
}

async function dialPhone(raw: string) {
  const compact = raw.trim().replace(/\s/g, '');
  if (!compact) return;
  const url = `tel:${compact}`;
  try {
    if (await Linking.canOpenURL(url)) {
      await Linking.openURL(url);
    } else {
      Alert.alert('Cannot open phone', `Call manually: ${raw.trim()}`);
    }
  } catch {
    Alert.alert('Cannot open phone', `Call manually: ${raw.trim()}`);
  }
}

export default function BusinessUnitsScreen() {
  const { colors, isDark, reducedMotion } = useTheme();
  const [units, setUnits] = useState<BusinessUnitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [q, setQ] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editRow, setEditRow] = useState<BusinessUnitRow | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [subscriptionPrice, setSubscriptionPrice] = useState('');
  const [subscriptionPlan, setSubscriptionPlan] = useState<string>('FREE');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const list = await founderDb.listBusinessUnits(true);
      setUnits(list);
    } catch (e: any) {
      setLoadError(e?.message || 'Failed to load units');
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = useMemo(() => units.filter((u) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      u.name.toLowerCase().includes(s) ||
      (u.code || '').toLowerCase().includes(s) ||
      (u.phone || '').toLowerCase().includes(s)
    );
  }), [units, q]);

  const openCreate = () => {
    setEditRow(null);
    setName('');
    setCode('');
    setSubscriptionPrice('');
    setSubscriptionPlan('FREE');
    setPhone('');
    setModalOpen(true);
  };

  const openEdit = (u: BusinessUnitRow) => {
    setEditRow(u);
    setName(u.name);
    setCode(u.code || '');
    const p = parseSubscriptionPrice(u.subscription_price);
    setSubscriptionPrice(p != null ? String(p) : '');
    setSubscriptionPlan(normalizePlanForForm(u.subscription_plan));
    setPhone(u.phone?.trim() ? u.phone.trim() : '');
    setModalOpen(true);
  };

  const save = async () => {
    if (!name.trim()) {
      Alert.alert('Validation', 'Name is required.');
      return;
    }
    if (!code.trim()) {
      Alert.alert('Validation', 'Code is required.');
      return;
    }
    if (!subscriptionPlan || !PLAN_VALUES.has(subscriptionPlan)) {
      Alert.alert('Validation', 'Choose a subscription plan.');
      return;
    }
    if (!subscriptionPrice.trim()) {
      Alert.alert('Validation', 'Subscription price is required (use 0 for Free).');
      return;
    }
    const n = parseFloat(subscriptionPrice.replace(/,/g, ''));
    if (!Number.isFinite(n) || n < 0) {
      Alert.alert('Validation', 'Subscription price must be a non-negative number.');
      return;
    }
    const phoneTrim = phone.trim();
    if (phoneTrim && phoneDigitCount(phoneTrim) < 7) {
      Alert.alert('Validation', 'Phone must include at least 7 digits, or leave blank.');
      return;
    }
    const phonePayload = phoneTrim || null;
    setSaving(true);
    try {
      if (editRow) {
        await founderDb.updateBusinessUnit(editRow.id, {
          name: name.trim(),
          code: code.trim(),
          subscription_price: n,
          subscription_plan: subscriptionPlan,
          phone: phonePayload,
        });
      } else {
        await founderDb.createBusinessUnit({
          name: name.trim(),
          code: code.trim(),
          subscription_price: n,
          subscription_plan: subscriptionPlan,
          phone: phonePayload,
        });
      }
      setModalOpen(false);
      load();
    } catch (e: any) {
      Alert.alert('Error', e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = (u: BusinessUnitRow) => {
    Alert.alert(
      u.is_active ? 'Deactivate unit?' : 'Activate unit?',
      u.name,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          style: u.is_active ? 'destructive' : 'default',
          onPress: async () => {
            try {
              await founderDb.setBusinessUnitActive(u.id, !u.is_active);
              load();
            } catch (e: any) {
              Alert.alert('Error', e?.message || 'Update failed');
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <FinanceScroll>
        <FinanceHeader
          title="Business units"
          description="Manage the units, contacts and plans used to record collections."
          icon={Building}
          actions={<FinanceAction onHero label="Create unit" icon={Plus} onPress={openCreate} />}
        />
        <MotionSection index={1} style={[styles.directory, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.directoryToolbar}>
            <View style={{ flexGrow: 1, gap: 4 }}>
              <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '800' }}>Unit directory</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{loading ? 'Loading units…' : `${filtered.length} ${filtered.length === 1 ? 'unit' : 'units'}`}</Text>
            </View>
            <View style={[styles.searchWrap, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <Search size={16} color={colors.textSecondary} />
              <TextInput
                accessibilityLabel="Search business units"
                placeholder="Search name, code or phone"
                placeholderTextColor={colors.textTertiary}
                value={q}
                onChangeText={setQ}
                style={[ds.inputInChrome, styles.searchIn, { color: colors.textPrimary }]}
              />
            </View>
          </View>
          {loading ? (
            <ActivityIndicator accessibilityLabel="Loading business units" color={colors.primary} style={{ padding: 24 }} />
          ) : loadError ? (
            <FinanceEmpty icon={Building} title="Units could not load" description={loadError} action={<FinanceAction secondary label="Retry" onPress={load} />} />
          ) : !filtered.length ? (
            <FinanceEmpty icon={q ? Search : Building} title={q ? 'No matching units' : 'No business units yet'}
              action={q ? <FinanceAction secondary label="Clear search" onPress={() => setQ('')} /> : undefined} />
          ) : filtered.map((u) => (
            <View key={u.id} style={[styles.directoryRow, { borderColor: colors.border }]}>
              <View style={[styles.unitIcon, { backgroundColor: colors.primaryMuted }]}><Building size={19} color={colors.primary} /></View>
              <View style={{ flexGrow: 1, flexBasis: 170, minWidth: 0, gap: 4 }}>
                <Text style={[styles.nm, { color: colors.textPrimary }]}>{u.name}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{u.code || 'No code'}{u.phone?.trim() ? ` · ${u.phone.trim()}` : ''}</Text>
              </View>
              <View style={{ minWidth: 90, gap: 3 }}>
                <Text style={{ color: colors.textPrimary, fontWeight: '800', fontVariant: ['tabular-nums'] }}>
                  {parseSubscriptionPrice(u.subscription_price) != null ? founderDb.formatInr(parseSubscriptionPrice(u.subscription_price)!, 0) : '—'}
                </Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{subscriptionLabel(u.subscription_plan)}</Text>
              </View>
              <Text style={{ color: u.is_active ? colors.success : colors.textSecondary, fontSize: 12, fontWeight: '700' }}>{u.is_active ? 'Active' : 'Inactive'}</Text>
              <View style={styles.unitActions}>
                {!!u.phone?.trim() && <FinanceAction secondary label="Call" icon={Phone} onPress={() => dialPhone(u.phone!)} />}
                <FinanceAction secondary label="Edit" onPress={() => openEdit(u)} />
                <FinanceAction secondary label={u.is_active ? 'Deactivate' : 'Activate'} onPress={() => toggleActive(u)} />
              </View>
            </View>
          ))}
        </MotionSection>
      </FinanceScroll>

      <Modal visible={modalOpen} animationType={reducedMotion ? 'none' : 'fade'} transparent onRequestClose={() => { if (!saving) setModalOpen(false); }}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalBackdrop}
        >
          {isDark && (
             <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.elevated }]} pointerEvents="none" />
          )}
          <View style={[styles.modalSheet, { backgroundColor: isDark ? '#12151F' : colors.surface, borderTopColor: isDark ? colors.infoDim : colors.border }]}>
            <View style={[styles.sheetHandle, { backgroundColor: isDark ? 'rgba(255,255,255,0.15)' : colors.border }]} />

            <View style={styles.sheetHeaderGroup}>
               <LinearGradient colors={isDark ? [colors.infoDim, colors.infoDim] : [colors.infoDim, 'transparent']} style={styles.sheetIconWrap}>
                 <Building size={18} color={brandColors.blue} />
               </LinearGradient>
               <View style={{ flex: 1, marginLeft: 14 }}>
                 <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
                   {editRow ? 'Edit unit' : 'Create unit'}
                 </Text>
                 <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                   Plan and price tie to monthly collections for gain vs cost. Add a phone number to reach
                   this unit if subscription payment is overdue.
                 </Text>
               </View>
               <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={() => setModalOpen(false)} style={({ pressed }) => [styles.sheetClose, !isDark && { backgroundColor: colors.surface }, ...pressableWebStyles(pressed, { pressedOpacity: 0.85 })]}>
                 <X color={colors.textSecondary} size={18} />
               </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <Input label="Name" value={name} onChangeText={setName} placeholder="Unit name" />
              <Input label="Code" value={code} onChangeText={setCode} placeholder="Short code (required)" />
              <Input
                label="Phone"
                value={phone}
                onChangeText={setPhone}
                placeholder="For calls if subscription isn’t paid (optional)"
                keyboardType="phone-pad"
              />
              <Text style={[styles.formHint, { color: colors.textSecondary, marginTop: -4 }]}>
                Tap Call on the unit card to dial when you need payment follow-up.
              </Text>
              <Input
                label="Subscription price (₹)"
                value={subscriptionPrice}
                onChangeText={setSubscriptionPrice}
                placeholder="Required — use 0 for Free"
                keyboardType="decimal-pad"
              />

              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Subscription plan</Text>
              <Text style={[styles.formHint, { color: colors.textSecondary }]}>
                Tier is used with monthly totals to compare revenue against this unit’s subscription cost.
              </Text>
              <View style={styles.planRow}>
                {SUBSCRIPTION_PLANS.map((p) => {
                  const active = subscriptionPlan === p.value;
                  return (
                    <Pressable accessibilityRole="button"
                      key={p.value}
                      onPress={() => setSubscriptionPlan(p.value)}
                      style={({ pressed }) => [
                        styles.planChip,
                        active && styles.planChipOn,
                        {
                          borderColor: active
                            ? brandColors.blue
                            : isDark
                              ? 'rgba(255,255,255,0.1)'
                              : colors.border,
                          backgroundColor: active
                            ? isDark
                              ? colors.infoDim
                              : colors.infoDim
                            : isDark
                              ? 'rgba(255,255,255,0.04)'
                              : colors.glassBackground,
                        },
                        ...pressableWebStyles(pressed, { pressedOpacity: 0.85 }),
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: active ? brandColors.blue : colors.textSecondary,
                        }}
                      >
                        {p.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable accessibilityRole="button"
                onPress={() => setModalOpen(false)}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : colors.glassBackground,
                    borderColor: isDark ? 'rgba(255,255,255,0.08)' : colors.border,
                  },
                  ...pressableWebStyles(pressed, { pressedOpacity: 0.8 }),
                ]}
              >
                <Text style={[styles.cancelTxt, { color: colors.textSecondary }]}>Cancel</Text>
              </Pressable>
              <Pressable accessibilityRole="button"
                onPress={safePressHandler(save)}
                disabled={saving}
                style={({ pressed }) => [
                  { flex: 1, marginLeft: 12 },
                  ...pressableWebStyles(pressed, { disabled: saving, pressedOpacity: 0.85 }),
                ]}
              >
                <LinearGradient
                  colors={[brandColors.blue, brandColors.blue]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[styles.saveBtn, saving && { opacity: 0.6 }]}
                >
                  <Text style={styles.saveTxt}>{saving ? 'Saving…' : 'Save'}</Text>
                </LinearGradient>
              </Pressable>
            </View>

          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  directory: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  directoryToolbar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', padding: 14, gap: 10 },
  directoryRow: { borderTopWidth: 1, padding: 14, gap: 10, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  unitIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  unitActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },

  searchWrap: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 280,
    maxWidth: 440,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchIn: { flex: 1, fontSize: 16, paddingVertical: 4 },
  nm: { fontSize: 17, fontWeight: '800' },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    marginTop: 4,
  },
  formHint: {
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 10,
    fontWeight: '500',
  },
  planRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  planChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
  },
  planChipOn: {
    borderWidth: 1.5,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalSheet: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: '#12151F',
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 36,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    maxHeight: '92%',
    shadowColor: brandColors.blue,
    shadowOffset: { width: 0, height: -8 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignSelf: 'center',
    marginBottom: 20,
  },
  sheetHeaderGroup: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
  sheetIconWrap: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  sheetClose: { width: 34, height: 34, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.06)', alignItems: 'center', justifyContent: 'center' },
  modalTitle: { fontSize: workspaceUi.sectionTitle.fontSize, fontWeight: workspaceUi.sectionTitle.fontWeight, letterSpacing: -0.3 },
  modalSub: { fontSize: 12, marginTop: 2 },

  modalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
  },
  cancelBtn: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: workspaceUi.controlRadius,
    borderWidth: 1,
  },
  cancelTxt: { fontWeight: '700', fontSize: 14 },
  saveBtn: { paddingVertical: 15, borderRadius: workspaceUi.controlRadius, alignItems: 'center' },
  saveTxt: { color: '#fff', fontWeight: '800', fontSize: 15 },
});
