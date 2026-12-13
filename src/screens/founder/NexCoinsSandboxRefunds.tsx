import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { isAxiosError } from 'axios';
import { superAdminClient } from '../../api/superAdminClient';
import { Input } from '../../components/ui/Input';
import { useTheme } from '../../contexts/ThemeContext';
import { GlassCard, PrimaryGradientButton } from './founderUi';

const base = '/api/super-admin/nex-coins-sandbox';
const endpoint = `${base}/refunds`;
const uuid = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;
type Action = 'approve' | 'decline' | 'recheck';
type Refund = { id: string; orderId: string; state: string; principalPaise: string; amountPaise: string | null };
type Wallet = { balanceUnits: string; orders: { id: string; state: string; principalPaise: string; createdAt: string }[] };
const actionName: Record<Action, string> = { approve: 'Approve refund', decline: 'Decline refund', recheck: 'Recheck PhonePe status' };

function formatPaise(value: string) {
  const amount = BigInt(value);
  return `₹${new Intl.NumberFormat('en-IN').format(amount / 100n)}.${String(amount % 100n).padStart(2, '0')}`;
}

function formatCoins(value: string) {
  const units = BigInt(value);
  const decimals = String(units % 10_000n).padStart(4, '0').replace(/0+$/, '').padEnd(2, '0');
  return `${new Intl.NumberFormat('en-IN').format(units / 10_000n)}.${decimals}`;
}

export default function NexCoinsSandboxRefunds() {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [schoolId, setSchoolId] = useState('');
  const [activeSchool, setActiveSchool] = useState('');
  const [list, setList] = useState<Refund[]>([]);
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [orderId, setOrderId] = useState('');
  const [principalPaise, setPrincipal] = useState('');
  const [reason, setReason] = useState('');
  const [review, setReview] = useState<{ id: string; orderId: string; action: Action; amount: string } | null>(null);
  const [reviewReason, setReviewReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const busyLock = useRef(false);
  const requestKey = useRef<{ input: string; id: string } | null>(null);
  const schoolValid = /^[1-9]\d{0,8}$/.test(schoolId);
  const canRequest = Boolean(activeSchool && activeSchool === schoolId && uuid.test(orderId) && /^[1-9]\d{0,8}$/.test(principalPaise) && reason.trim().length >= 4);

  async function run(task: () => Promise<void>) {
    if (busyLock.current) return;
    busyLock.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try { await task(); } catch (cause) {
      const message = isAxiosError(cause) ? cause.response?.data?.error : null;
      setError(typeof message === 'string' ? message : 'Sandbox finance is temporarily unavailable.');
    } finally {
      busyLock.current = false;
      setBusy(false);
    }
  }

  async function load(school: string) {
    const [refunds, overview] = await Promise.all([
      superAdminClient.get<{ data: Refund[] }>(`${endpoint}/${school}`),
      superAdminClient.get<{ data: Wallet }>(`${base}/wallets/${school}`),
    ]);
    setList(refunds.data.data);
    setWallet(overview.data.data);
    setActiveSchool(school);
  }

  function requestRefund() {
    if (!canRequest) return;
    void run(async () => {
      const fields = { orderId, principalPaise, reason: reason.trim() };
      const input = JSON.stringify({ ...fields, schoolId });
      if (requestKey.current?.input !== input) requestKey.current = { input, id: globalThis.crypto.randomUUID() };
      const { data } = await superAdminClient.post<{ data: Refund }>(`${endpoint}/${schoolId}`, fields, {
        headers: { 'Idempotency-Key': requestKey.current.id },
      });
      setList((rows) => [data.data, ...rows.filter((row) => row.id !== data.data.id)]);
      setStatus('Refund requested. A separate operator must review it.');
      setOrderId('');
      setPrincipal('');
      setReason('');
      requestKey.current = null;
    });
  }

  function confirmReview() {
    if (!review || reviewReason.trim().length < 4 || activeSchool !== schoolId) return;
    void run(async () => {
      const { data } = await superAdminClient.post<{ data: Refund }>(`${endpoint}/${schoolId}/${review.id}/review`, {
        action: review.action, reason: reviewReason.trim(),
      });
      setList((rows) => rows.map((row) => row.id === data.data.id ? data.data : row));
      setReview(null);
      setReviewReason('');
      setStatus('Refund review recorded.');
      await load(schoolId).catch(() => setError('Reload the wallet to see the latest balance.'));
    });
  }

  return <GlassCard style={styles.card}>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}>
      <Text accessibilityRole="header" style={[styles.heading, { color: colors.textPrimary }]}>Nex Coins sandbox refunds</Text>
    </Pressable>
    {open && <View style={styles.content}>
      <Input label="Synthetic school ID" value={schoolId} inputMode="numeric" maxLength={9} editable={!busy} onChangeText={(value) => {
        setSchoolId(value); setActiveSchool(''); setList([]); setWallet(null); setReview(null); setStatus(''); setError('');
      }} />
      <PrimaryGradientButton label="Load wallet and refunds" disabled={busy || !schoolValid} onPress={() => run(() => load(schoolId))} />
      {!!error && <Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text>}
      {!!status && <Text accessibilityLiveRegion="polite" style={{ color: colors.textPrimary }}>{status}</Text>}
      {!!activeSchool && activeSchool === schoolId && <>
        {wallet && <View style={[styles.row, { borderColor: colors.border }]}>
          <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>Available balance · {formatCoins(wallet.balanceUnits)} Nex Coins</Text>
          {wallet.orders.filter((order) => order.state === 'completed').slice(0, 5).map((order) => (
            <View key={order.id} style={styles.actions}>
              <Text selectable style={{ color: colors.textSecondary }}>{order.id} · {formatPaise(order.principalPaise)} principal</Text>
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => setOrderId(order.id)}>
                <Text style={{ color: colors.primary, fontWeight: '700' }}>Use this order</Text>
              </Pressable>
            </View>
          ))}
        </View>}
        <View style={styles.content}>
          <Input label="Completed payment order ID" value={orderId} maxLength={36} editable={!busy} onChangeText={setOrderId} />
          <Input label="Refund principal in paise" value={principalPaise} inputMode="numeric" maxLength={9} editable={!busy} onChangeText={setPrincipal} />
          <Input label="Refund reason" value={reason} maxLength={240} editable={!busy} onChangeText={setReason} />
          <PrimaryGradientButton label="Request refund" onPress={requestRefund} disabled={busy || !canRequest} />
        </View>
        {list.length === 0 && <Text style={{ color: colors.textSecondary }}>No refund requests for this school.</Text>}
        {list.map((refund) => (
          <View key={refund.id} style={[styles.row, { borderColor: colors.border }]}>
            <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{formatPaise(refund.amountPaise ?? refund.principalPaise)} · {refund.state}</Text>
            <Text selectable style={{ color: colors.textSecondary }}>Order {refund.orderId}</Text>
            <View style={styles.actions}>
              {(refund.state === 'requested' ? ['approve', 'decline'] as const : refund.state === 'review' ? ['recheck'] as const : []).map((action) => (
                <Pressable key={action} accessibilityRole="button" disabled={busy} onPress={() => {
                  setReview({ id: refund.id, orderId: refund.orderId, amount: formatPaise(refund.amountPaise ?? refund.principalPaise), action });
                  setReviewReason('');
                }}><Text style={{ color: colors.primary, fontWeight: '700' }}>{actionName[action]}</Text></Pressable>
              ))}
            </View>
          </View>
        ))}
        {review && <View style={[styles.row, { borderColor: colors.border }]}>
          <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{actionName[review.action]} · {review.amount}</Text>
          <Text style={{ color: colors.textSecondary }}>Order {review.orderId}</Text>
          <Input label="Review reason" value={reviewReason} maxLength={240} editable={!busy} onChangeText={setReviewReason} />
          <PrimaryGradientButton label={actionName[review.action]} onPress={confirmReview} disabled={busy || reviewReason.trim().length < 4} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => setReview(null)}><Text style={{ color: colors.primary }}>Cancel</Text></Pressable>
        </View>}
      </>}
    </View>}
  </GlassCard>;
}

const styles = StyleSheet.create({
  card: { marginBottom: 16 }, heading: { fontSize: 17, fontWeight: '800' }, content: { gap: 10, marginTop: 10 },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, gap: 8 }, actions: { flexDirection: 'row', gap: 15, flexWrap: 'wrap' },
});
