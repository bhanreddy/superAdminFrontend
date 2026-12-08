import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, StatusBar } from 'react-native';
import { useRouter } from 'expo-router';
import { Check, X, ChevronLeft, ChevronRight, Plus, TrendingUp, Clock3, RefreshCw, Mailbox, IndianRupee, Wallet } from 'lucide-react-native';
import { FinanceAction, FinanceEmpty, FinanceHeader, FinanceMetrics, FinanceScroll } from '../finance/FinanceUi';
import { Action, Dialog, Field, FormRow, Notice, Select } from '../books/BooksUi';
import { MotionSection } from '../../components/ui/MotionSection';
import { Skeleton } from '../../components/ui/Skeleton';
import { Input } from '../../components/ui/Input';
import { useTheme } from '../../contexts/ThemeContext';
import { useFounderAuth } from '../../hooks/useFounderAuth';
import { useCollections } from '../../hooks/useCollections';
import * as founderDb from '../../services/founderSupabase';
import type { CollectionPaymentMode, CollectionRow } from '../../types/founder';
import type { CollectionPeriodFilter, CollectionStatusFilter } from '../../services/founderSupabase';

const PERIOD_OPTS: { value: CollectionPeriodFilter; label: string }[] = [
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
  { value: 'THIS_YEAR', label: 'This year' },
  { value: 'ALL', label: 'All time' },
];

const STATUS_OPTS: { value: CollectionStatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'APPROVED', label: 'Approved' },
];

const PAYMENT: { value: CollectionPaymentMode; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK', label: 'Bank transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'OTHER', label: 'Other' },
];

interface CollectionCardProps {
  r: CollectionRow;
  canApprove: boolean;
  busy: boolean;
  onApprove: (id: string) => void;
  onReject: (id: string) => void;
}

function CollectionCard({ r, canApprove, busy, onApprove, onReject }: CollectionCardProps) {
  const { colors } = useTheme();
  const approved = r.status === 'APPROVED';
  const rejected = r.status === 'REJECTED';
  const tone = approved ? colors.success : rejected ? colors.error : colors.warning;
  const tint = approved ? colors.successDim : rejected ? colors.errorDim : colors.warningDim;
  const unitName = r.business_unit_name || r.business_units?.name || r.business_unit_id.slice(0, 8);
  const payInfo = PAYMENT.find((p) => p.value === r.payment_mode);
  const date = new Date(r.year, r.month - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });

  return (
    <View style={[styles.collectionRow, { borderTopColor: colors.border }]}>
      <View style={[styles.collectionIcon, { backgroundColor: colors.primaryMuted }]}>
        <IndianRupee size={19} color={colors.primary} />
      </View>
      <View style={styles.collectionMain}>
        <View style={styles.cardLine1}>
          <Text style={[styles.cardUnit, { color: colors.textPrimary }]} numberOfLines={2}>{unitName}</Text>
          <Text style={[styles.cardAmount, { color: colors.textPrimary }]}>{founderDb.formatInr(Number(r.amount), 2)}</Text>
        </View>
        <View style={styles.cardLine2}>
          <Text style={{ color: colors.textSecondary, fontSize: 12, flexShrink: 1 }}>{payInfo?.label || r.payment_mode} · {date}</Text>
          <View style={[styles.statusBadge, { backgroundColor: tint, borderColor: tint }]}>
            <View style={[styles.statusDot, { backgroundColor: tone }]} />
            <Text style={[styles.statusTxt, { color: tone }]}>{r.status.charAt(0) + r.status.slice(1).toLowerCase()}</Text>
          </View>
        </View>

        {canApprove && r.status === 'PENDING' && (
          <View style={styles.actionRow}>
            <FinanceAction secondary label="Approve" icon={Check} onPress={() => onApprove(r.id)} disabled={busy} />
            <FinanceAction secondary label="Reject" icon={X} onPress={() => onReject(r.id)} disabled={busy} />
          </View>
        )}
      </View>
    </View>
  );
}

export default function CollectionsScreen({ approvalsOnly = false, embedded = false }: { approvalsOnly?: boolean; embedded?: boolean }) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { founder, canApproveReject } = useFounderAuth();
  const {
    rows,
    total,
    page,
    totalPages,
    loading,
    error,
    period,
    setPeriod,
    status,
    setStatus,
    unitId: filterUnitId,
    setUnitId: setFilterUnitId,
    setPage,
    refresh,
  } = useCollections(approvalsOnly ? { period: 'ALL', status: 'PENDING' } : undefined);

  useEffect(() => {
    if (approvalsOnly && !canApproveReject) {
      router.replace('/(app)/console/billing?tab=collections' as any);
    }
  }, [approvalsOnly, canApproveReject, router]);

  const [units, setUnits] = useState<{ id: string; name: string }[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [unitId, setUnitId] = useState('');
  const [amount, setAmount] = useState('');
  const [month, setMonth] = useState(String(new Date().getMonth() + 1));
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [payMode, setPayMode] = useState<CollectionPaymentMode>('UPI');
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [actionError, setActionError] = useState('');
  const lock = useRef(false);

  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const list = await founderDb.listBusinessUnits(true);
        setUnits(list.map((u) => ({ id: u.id, name: u.name })));
        if (list[0] && !unitId) setUnitId(list[0].id);
      } catch {
        setUnits([]);
      }
    })();
  }, []);

  const runAction = async (action: () => Promise<void>, onError: (message: string) => void) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    onError('');
    try {
      await action();
      refresh();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'The collection could not be updated.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };

  const submit = () => {
    if (!founder?.id) {
      setDialogError('A founder profile is required to record collections.');
      return;
    }
    const amountValue = Number(amount.replace(/,/g, ''));
    const monthValue = Number(month);
    const yearValue = Number(year);
    if (!unitId || !Number.isFinite(amountValue) || amountValue <= 0 || !Number.isInteger(monthValue) || monthValue < 1 || monthValue > 12 || !Number.isInteger(yearValue) || yearValue < 2000) {
      setDialogError('Choose a business unit and enter a valid amount, month and year.');
      return;
    }
    const founderId = founder.id;
    void runAction(async () => {
      await founderDb.createCollection({
        business_unit_id: unitId,
        amount: amountValue,
        month: monthValue,
        year: yearValue,
        payment_mode: payMode,
        created_by_founder_id: founderId,
      });
      setModalOpen(false);
      setAmount('');
    }, setDialogError);
  };

  const onApprove = (id: string) => {
    if (!founder?.id) return;
    const founderId = founder.id;
    void runAction(() => founderDb.approveCollection(id, founderId), setActionError);
  };

  const closeReject = () => {
    setRejectId(null);
    setRejectReason('');
  };
  const confirmReject = () => {
    if (!rejectId || !founder?.id || !rejectReason.trim()) return;
    const founderId = founder.id;
    void runAction(async () => {
      await founderDb.rejectCollection(rejectId, founderId, rejectReason.trim());
      closeReject();
    }, setDialogError);
  };

  const pageMetrics = useMemo(() => [
    { label: 'Amount on this page', value: founderDb.formatInr(rows.reduce((sum, row) => sum + Number(row.amount), 0), 2), icon: TrendingUp },
    { label: 'Pending on this page', value: String(rows.filter((row) => row.status === 'PENDING').length), icon: Clock3, color: colors.warning },
    { label: 'Approved on this page', value: String(rows.filter((row) => row.status === 'APPROVED').length), icon: Check },
  ], [rows, colors.warning]);

  const filtersActive = !approvalsOnly &&
    (period !== 'THIS_MONTH' || status !== 'ALL' || (filterUnitId !== 'ALL' && filterUnitId !== ''));
  const clearFilters = () => {
    setPeriod('THIS_MONTH');
    setStatus('ALL');
    setFilterUnitId('ALL');
    setPage(0);
  };

  const openCreate = () => {
    setDialogError('');
    setModalOpen(true);
  };
  const openReject = (id: string) => {
    setDialogError('');
    setRejectId(id);
  };
  const title = approvalsOnly ? 'Collection approvals' : 'Collections';
  const createAction = <FinanceAction label="New collection" onHero={!embedded} icon={Plus} onPress={openCreate} disabled={busy} />;
  const content = <>
    {!embedded && <FinanceHeader
      title={title}
      icon={Wallet}
      description={approvalsOnly ? 'Review and approve incoming collections.' : 'Record incoming payments and review collection history.'}
      actions={approvalsOnly ? undefined : createAction}
    />}
    <View style={[styles.ledger, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.ledgerToolbar}>
        <View style={{ flex: 1, minWidth: 106, gap: 4 }}>
          <Text accessibilityRole="header" style={{ color: colors.textPrimary, fontSize: 18, fontWeight: '800' }}>{embedded ? 'Collections' : 'Collection records'}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
            {loading ? 'Loading collections…' : `${total} ${total === 1 ? 'record' : 'records'}`}
          </Text>
        </View>
        <View style={styles.toolbarActions}>
          <FinanceAction secondary label="Refresh" icon={RefreshCw} onPress={refresh} disabled={loading} />
          {embedded && !approvalsOnly && createAction}
        </View>
      </View>
      {!approvalsOnly && (
        <View style={[styles.filterBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.filter}><Select compact label="Period" value={period} options={PERIOD_OPTS} onChange={(value) => { setPage(0); setPeriod(value as CollectionPeriodFilter); }} /></View>
          <View style={styles.filter}><Select compact label="Collection status" value={status} options={STATUS_OPTS} onChange={(value) => { setPage(0); setStatus(value as CollectionStatusFilter); }} /></View>
          <View style={styles.filter}><Select compact label="Business unit" value={filterUnitId} options={[{ value: 'ALL', label: 'All business units' }, ...units.map((unit) => ({ value: unit.id, label: unit.name }))]} onChange={(value) => { setPage(0); setFilterUnitId(value); }} /></View>
          {filtersActive && <FinanceAction secondary label="Reset filters" onPress={clearFilters} />}
        </View>
      )}
      {!!(error || actionError) && <View style={{ padding: 12 }}><Notice error text={error || actionError} /></View>}
      {loading ? (
        <View accessibilityLabel="Loading collections" accessibilityRole="progressbar" style={{ padding: 12 }}>
          <Skeleton height={172} borderRadius={12} />
        </View>
      ) : error ? (
        <FinanceEmpty icon={Mailbox} title="Collections could not load" action={<FinanceAction secondary label="Retry" onPress={refresh} />} />
      ) : !rows.length ? (
        <FinanceEmpty
          icon={Mailbox}
          title={approvalsOnly ? 'No pending collections' : filtersActive ? 'No matching collections' : 'No collections this month'}
          description={approvalsOnly ? 'New collections appear here when they’re ready for review.' : filtersActive ? 'Change the period, status or business unit to broaden your search.' : 'Record a payment or choose a different period.'}
        />
      ) : (
        <>
          <View style={{ padding: 10 }}><FinanceMetrics metrics={pageMetrics} /></View>
          <MotionSection transitionKey={`${period}:${status}:${filterUnitId}:${page}`}>
            {rows.map((r) => <CollectionCard key={r.id} r={r} canApprove={canApproveReject} busy={busy} onApprove={onApprove} onReject={openReject} />)}
          </MotionSection>
          {totalPages > 1 && (
            <View style={[styles.filterBar, { borderColor: colors.border, alignItems: 'center', justifyContent: 'flex-end' }]}>
              <FinanceAction secondary label="Previous" icon={ChevronLeft} onPress={() => setPage(page - 1)} disabled={page === 0} />
              <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, fontSize: 12 }}>{page + 1} / {totalPages}</Text>
              <FinanceAction secondary label="Next" icon={ChevronRight} onPress={() => setPage(page + 1)} disabled={page + 1 >= totalPages} />
            </View>
          )}
        </>
      )}
    </View>
  </>;

  return (
    <View style={embedded ? undefined : { flex: 1, minHeight: 0 }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      {embedded ? content : <FinanceScroll>{content}</FinanceScroll>}

      {modalOpen && (
        <Dialog title="New collection" maxWidth={540} busy={busy} onClose={() => setModalOpen(false)} footer={<>
          <Action secondary label="Cancel" disabled={busy} onPress={() => setModalOpen(false)} />
          <Action label="Save collection" disabled={busy || !unitId} onPress={submit} />
        </>}>
          {!!dialogError && <Notice error text={dialogError} />}
          {units.length ? <Select label="Business unit" value={unitId} options={units.map((unit) => ({ value: unit.id, label: unit.name }))} onChange={setUnitId} />
            : <Notice text="Add a business unit before recording a collection." />}
          <Input label="Amount (₹)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" containerStyle={{ marginBottom: 0 }} />
          <FormRow>
            <Select label="Month" value={month} options={Array.from({ length: 12 }, (_, index) => ({
              value: String(index + 1),
              label: new Date(2000, index, 1).toLocaleDateString('en-IN', { month: 'long' }),
            }))} onChange={setMonth} />
            <View style={{ flexGrow: 1, flexBasis: 150, minWidth: 0 }}>
              <Input label="Year" value={year} onChangeText={setYear} keyboardType="number-pad" placeholder="YYYY" containerStyle={{ marginBottom: 0 }} />
            </View>
          </FormRow>
          <Select label="Payment mode" value={payMode} options={PAYMENT} onChange={(value) => setPayMode(value as CollectionPaymentMode)} />
        </Dialog>
      )}

      {rejectId && (
        <Dialog title="Reject collection" maxWidth={480} busy={busy} onClose={closeReject} footer={<>
          <Action secondary label="Cancel" disabled={busy} onPress={closeReject} />
          <Action danger label="Reject collection" disabled={busy || !rejectReason.trim()} onPress={confirmReject} />
        </>}>
          {!!dialogError && <Notice error text={dialogError} />}
          <Field label="Reason" value={rejectReason} onChange={setRejectReason} placeholder="Explain what needs to be corrected" multiline />
        </Dialog>
      )}
    </View>
  );
}

/** Collections ledger embedded in Billing. */
export function CollectionsTab() {
  return <CollectionsScreen embedded />;
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  ledger: { borderWidth: 1, borderRadius: 16 },
  ledgerToolbar: { padding: 13, gap: 10, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  toolbarActions: { gap: 8, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  filterBar: { flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, padding: 10, gap: 8 },
  filter: { flexGrow: 1, flexShrink: 1, flexBasis: 150, minWidth: 0 },
  collectionRow: { paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  collectionIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  collectionMain: { flex: 1, minWidth: 0 },
  cardLine1: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 5 },
  cardLine2: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  cardUnit: { flex: 1, fontSize: 14, fontWeight: '700' },
  cardAmount: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statusBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 7 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusTxt: { fontSize: 11, fontWeight: '700' },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
});
