import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Check, X } from 'lucide-react-native';
import { requestKey } from '../../api/books';
import type { BillingClient } from '../../api/billing';
import { Input } from '../../components/ui/Input';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { useTheme } from '../../contexts/ThemeContext';
import * as db from '../../services/founderSupabase';
import type { CollectionPaymentMode, CollectionRow } from '../../types/founder';
import { Action, Dialog, Field, FormRow, Notice, Select } from '../books/BooksUi';
import { ClientDirectory, ClientIdentity, LoadWarning, type DirectoryProps } from './CollectionDirectory';
import { clientRef, clientType, collectionName, collectionPeriod, currentPeriod, parseCollectionAmount, paymentLabels } from './collectionModel';

type DialogProps = { onClose: () => void; onSaved: (message: string, client?: BillingClient) => void };
type UnitProps = { options: { value: string; label: string }[]; loading: boolean; error: string; retry: () => void };
const monthOptions = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1), label: new Date(2000, i, 1).toLocaleDateString('en-IN', { month: 'long' }),
}));

function useSubmission() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const submit = async (action: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e: any) {
      setError(e?.response?.data?.error || e?.message || 'Could not save this collection. Please try again.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { error, setError, busy, submit };
}

export function NewCollectionDialog({ initialClient, directory, units, onClose, onSaved }: DialogProps & {
  initialClient?: BillingClient; directory: DirectoryProps; units: UnitProps;
}) {
  const { colors } = useTheme();
  const { error, setError, busy, submit } = useSubmission();
  const [client, setClient] = useState(initialClient);
  const [choosing, setChoosing] = useState(!initialClient);
  const [requestId] = useState(() => requestKey());
  const [unit, setUnit] = useState('');
  const [amount, setAmount] = useState('');
  const [period, setPeriod] = useState(currentPeriod);
  const [method, setMethod] = useState<CollectionPaymentMode>('UPI');
  const [notes, setNotes] = useState('');
  const preset = directory.clientsWarning ? 0 : Number(client?.monthly_fee || 0);
  const choose = (selection?: BillingClient) => {
    setClient(selection);
    setUnit('');
    setAmount('');
    setNotes('');
    setPeriod(currentPeriod());
    setMethod('UPI');
    setError('');
    setChoosing(false);
  };

  if (choosing) return <Dialog title="Choose a client" maxWidth={560} onClose={onClose}
    footer={<Action secondary label="Use a business unit only" onPress={() => choose()} />}>
    <ClientDirectory directory={directory} compact onRecord={choose} />
  </Dialog>;

  const save = () => {
    const value = parseCollectionAmount(amount);
    if (!client && !unit) return setError('Select a business unit.');
    if (!value) return setError('Enter a positive amount with up to two decimal places.');
    if (!/^[2-9]\d{3}$/.test(period.year)) return setError('Enter a four-digit year from 2000 onwards.');
    void submit(async () => {
      const row = await db.createCollection({
        request_id: requestId, business_unit_id: unit || null, client: client && clientRef(client),
        amount: value, payment_mode: method, month: Number(period.month), year: Number(period.year), notes: notes.trim() || null,
      });
      const name = client?.name || units.options.find(option => option.value === unit)?.label;
      onSaved(`${db.formatInr(value, 2)} for ${name} · ${row.status === 'PENDING' ? 'Submitted for approval' : 'Already recorded'}`, client);
    });
  };

  return <Dialog title="New collection" maxWidth={570} busy={busy} onClose={onClose}
    footer={<>
      {!!error && <View style={{ width: '100%' }}><Notice error text={error} /></View>}
      <Action secondary label="Cancel" onPress={onClose} disabled={busy} />
      <Action label={busy ? 'Saving…' : 'Save collection'} onPress={save} disabled={busy || (!client && !unit)} />
    </>}>
    <View style={[s.source, { backgroundColor: colors.background }]}>
      {client ? <ClientIdentity client={client} /> : <Text style={[s.grow, s.label, { color: colors.textPrimary }]}>Business unit only</Text>}
      <Action secondary label="Change" onPress={() => setChoosing(true)} disabled={busy} />
    </View>
    {units.error ? <LoadWarning text={units.error} retry={units.retry} loading={units.loading} />
      : units.options.length > 0 ? <Select label={client ? 'Business unit (optional)' : 'Business unit'} value={unit}
        options={[{ value: '', label: client ? 'No business unit' : 'Choose a business unit' }, ...units.options]} onChange={setUnit} />
      : !client && <Notice text={units.loading ? 'Loading business units…' : 'Add a business unit in Finance or choose a client.'} />}
    <View style={{ gap: 6 }}>
      <Input label="Amount received (₹)" placeholder="0.00" keyboardType="decimal-pad" value={amount} editable={!busy} onChangeText={setAmount}
        containerStyle={{ marginBottom: 0 }} />
      {preset > 0 && <MotionPressable accessibilityRole="button" onPress={() => setAmount(preset.toFixed(2))}
        disabled={busy} style={{ alignSelf: 'flex-start', paddingVertical: 6 }} hitSlop={4}>
        <Text style={[s.label, { color: colors.primary }]}>Use monthly fee · {db.formatInr(preset, 2)}</Text>
      </MotionPressable>}
    </View>
    <View style={{ gap: 9 }}>
      <Text style={[s.label, { color: colors.textPrimary }]}>Payment method</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel="Payment method" style={s.wrap}>
        {(Object.keys(paymentLabels) as CollectionPaymentMode[]).map(key => {
          const selected = method === key;
          return <MotionPressable key={key} accessibilityRole="radio" accessibilityState={{ checked: selected }} disabled={busy}
            onPress={() => setMethod(key)} style={[s.method, {
              backgroundColor: selected ? colors.primaryMuted : colors.surface, borderColor: selected ? colors.primary : colors.border,
            }]}>
            <Text style={[s.label, { color: selected ? colors.primary : colors.textSecondary }]}>{paymentLabels[key]}</Text>
          </MotionPressable>;
        })}
      </View>
    </View>
    <FormRow>
      <Select label="Billing month" value={period.month} options={monthOptions} onChange={month => setPeriod({ ...period, month })} />
      <View style={{ flexGrow: 1, flexBasis: 110, minWidth: 0 }}>
        <Input label="Year" keyboardType="number-pad" maxLength={4} value={period.year} onChangeText={year => setPeriod({ ...period, year })}
          containerStyle={{ marginBottom: 0 }} />
      </View>
    </FormRow>
    <Field label="Reference or notes (optional)" placeholder="Transaction ID, cheque number or note" maxLength={500} value={notes} onChange={setNotes} />
    <Text style={{ color: colors.textSecondary, lineHeight: 18, fontSize: 12 }}>
      Approval posts this payment to Books. Use a receipt in Documents to settle an invoice instead.
    </Text>
  </Dialog>;
}

export function CollectionDetails({ row, canReview, onClose, onSaved }: DialogProps & {
  row: CollectionRow; canReview: boolean;
}) {
  const { colors } = useTheme();
  const { error, setError, busy, submit } = useSubmission();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const review = canReview && row.status === 'PENDING';
  const decide = () => void submit(async () => {
    if (rejecting) await db.rejectCollection(row.id, reason.trim());
    else await db.approveCollection(row.id);
    onSaved(`${collectionName(row)} · Collection ${rejecting ? 'rejected' : 'approved'}`);
  });
  const fields = [
    ['Status', row.status.charAt(0) + row.status.slice(1).toLowerCase()],
    ['Business unit', row.business_unit_name || row.business_units?.name],
    ['Billing period', collectionPeriod(row)],
    ['Payment method', row.payment_mode && paymentLabels[row.payment_mode]],
    ['Receipt number', row.receipt_number],
    ['Recorded', new Date(row.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })],
    ['Reference or notes', row.notes],
    ['Rejection reason', row.rejection_reason],
  ];
  return <Dialog title={rejecting ? 'Reject collection' : review ? 'Review collection' : 'Collection details'} maxWidth={510} busy={busy}
    onClose={onClose} footer={review ? <>
      <Action secondary disabled={busy} label={rejecting ? 'Back' : 'Reject'} onPress={() => { setRejecting(!rejecting); setError(''); }}
        icon={!rejecting && <X size={15} color={colors.error} />} />
      <Action danger={rejecting} label={rejecting ? 'Confirm rejection' : 'Approve'} disabled={busy || (rejecting && !reason.trim())}
        icon={!rejecting && <Check size={15} color="#fff" />} onPress={decide} />
    </> : <Action secondary label="Close" onPress={onClose} />}>
    <View style={[s.summary, { backgroundColor: colors.background }]}>
      <Text style={[s.label, { color: colors.textPrimary }]}>{collectionName(row)}</Text>
      {row.client_kind && <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
        {[clientType(row.client_kind), row.client_code, row.client_cluster_id].filter(Boolean).join(' · ')}
      </Text>}
      <Text style={{ fontSize: 26, fontWeight: '800', color: colors.textPrimary }}>{db.formatInr(Number(row.amount), 2)}</Text>
    </View>
    <View style={{ gap: 14 }}>
      {fields.map(([label, value]) => value ? <View style={{ flexDirection: 'row', gap: 10 }} key={label}>
        <Text style={{ width: '35%', color: colors.textSecondary, fontSize: 13 }}>{label}</Text>
        <Text selectable style={[s.grow, s.label, { color: colors.textPrimary, textAlign: 'right' }]}>{value}</Text>
      </View> : null)}
    </View>
    {rejecting ? <Field multiline label="Reason for rejection" value={reason} onChange={setReason} maxLength={500} placeholder="Explain what needs to be corrected" />
      : review && <Notice text="Approval posts this payment to Books. Check that it hasn’t already been recorded as a receipt." />}
    {!!error && <Notice error text={error} />}
  </Dialog>;
}

const s = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  label: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, padding: 12 },
  summary: { gap: 6, padding: 16, borderRadius: 12 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  method: { borderRadius: 9, borderWidth: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, flexGrow: 1 },
});
