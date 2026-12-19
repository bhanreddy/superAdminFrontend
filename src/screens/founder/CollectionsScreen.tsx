import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import {
  ArrowUpRight, CheckCircle2, ChevronRight, CircleX, Clock3, History, Inbox,
  Plus, RefreshCw, Users, Wallet, X,
} from 'lucide-react-native';
import { FinanceAction, FinanceEmpty, FinanceHeader, FinanceScroll } from '../finance/FinanceUi';
import { Select } from '../books/BooksUi';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { Skeleton } from '../../components/ui/Skeleton';
import { useTheme } from '../../contexts/ThemeContext';
import { useFounderAuth } from '../../hooks/useFounderAuth';
import { useCollections } from '../../hooks/useCollections';
import { formatInr, listBusinessUnits, type CollectionPeriodFilter } from '../../services/founderSupabase';
import type { CollectionRow, CollectionStatus } from '../../types/founder';
import type { BillingClient } from '../../api/billing';
import { ClientDirectory, LoadWarning, Pager, SearchBox, type DirectoryProps } from './CollectionDirectory';
import { CollectionDetails, NewCollectionDialog } from './CollectionDialogs';
import { clientRef, clientType, collectionName, collectionPeriod, paymentLabels } from './collectionModel';

const periods = [
  { value: 'THIS_MONTH', label: 'This month' }, { value: 'LAST_MONTH', label: 'Last month' },
  { value: 'THIS_YEAR', label: 'This year' }, { value: 'ALL', label: 'All time' },
];
const statuses = {
  APPROVED: { label: 'Approved', icon: CheckCircle2, color: 'success', tint: 'successDim' },
  PENDING: { label: 'Pending', icon: Clock3, color: 'warning', tint: 'warningDim' },
  REJECTED: { label: 'Rejected', icon: CircleX, color: 'error', tint: 'errorDim' },
} as const;
const views = [
  { key: 'clients', label: 'Clients', icon: Users },
  { key: 'history', label: 'History', icon: History },
] as const;

type Ledger = ReturnType<typeof useCollections>;
type TabProps = DirectoryProps & { navigation: React.ReactNode; settings: React.ReactNode };

function PaymentSummary({ ledger, approvalsOnly, onSelect, compact }: {
  ledger: Ledger; approvalsOnly: boolean; onSelect: (key: CollectionStatus) => void; compact: boolean;
}) {
  const { colors } = useTheme();
  const { filters, filter, summary, loading } = ledger;
  const horizontal = compact && !approvalsOnly && (!summary || Object.values(summary).every(stat => stat.amount < 100000 && stat.count < 100));
  const scoped = filters.client || filters.business_unit_id || filters.q;
  const title = approvalsOnly ? 'Awaiting review' : scoped ? 'Filtered payments' : 'Payment summary';
  const keys: CollectionStatus[] = approvalsOnly ? ['PENDING'] : ['APPROVED', 'PENDING', 'REJECTED'];
  return <View style={[s.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    <View style={[s.toolbar, { paddingVertical: 10 }]}>
      <Text accessibilityRole="header" style={[s.title, { color: colors.textPrimary }]}>{title}</Text>
      <View style={{ flexBasis: compact ? 133 : 155, flexShrink: 1 }}>
        <Select compact label="Billing period" value={filters.period} options={periods} onChange={period => filter({ period: period as CollectionPeriodFilter })} />
      </View>
    </View>
    <View style={[compact && !horizontal ? s.column : s.line, { padding: 10, paddingTop: 0, gap: horizontal ? 4 : 8 }]}>
      {keys.map(key => {
        const { icon: Icon, color, tint, label } = statuses[key];
        const stat = summary?.[key];
        const selected = filters.status === key;
        const tone = colors[color];
        return <MotionPressable key={key} accessibilityRole="button" accessibilityState={{ selected }}
          accessibilityLabel={`${label} collections, ${stat?.count ?? '—'}, ${stat ? formatInr(stat.amount, 2) : '—'}`}
          disabled={approvalsOnly} onPress={() => onSelect(key)}
          style={({ hovered }) => [s.metric, (!compact || horizontal) && s.flex, horizontal && { paddingHorizontal: 3, paddingVertical: 10 }, {
            borderColor: selected && !approvalsOnly ? tone : colors.border,
            backgroundColor: selected || hovered || horizontal ? colors[tint] : colors.surface,
          }]}>
          {!compact && <View style={[s.metricIcon, { backgroundColor: colors[tint] }]}><Icon size={18} color={tone} /></View>}
          <View style={[s.flex, compact && !horizontal ? s.line : s.column, { gap: 5 }]}>
            <View style={[s.line, { gap: 6 }, horizontal && { justifyContent: 'center', gap: 3 }]}>
              <Text style={[s.label, { color: colors.textSecondary }, horizontal && { color: tone, fontSize: 11 }]}>{label}</Text>
              <Text style={[s.count, { color: tone, backgroundColor: colors[tint] }, horizontal && { paddingHorizontal: 1 }]}>{loading ? '…' : stat?.count ?? '—'}</Text>
            </View>
            <Text style={[s.metricValue, compact && !horizontal && s.smallValue, horizontal && { fontSize: 14, textAlign: 'center' }, { color: colors.textPrimary }]}>
              {loading || !stat ? '—' : formatInr(stat.amount, horizontal && Number.isInteger(stat.amount) ? 0 : 2)}
            </Text>
          </View>
          {!approvalsOnly && !compact && <ArrowUpRight size={15} color={colors.textSecondary} />}
        </MotionPressable>;
      })}
    </View>
  </View>;
}

function LedgerRow({ row, compact, onOpen, canReview }: {
  row: CollectionRow; compact: boolean; onOpen: () => void; canReview: boolean;
}) {
  const { colors } = useTheme();
  const { color, tint, label } = statuses[row.status];
  const name = collectionName(row);
  const amount = formatInr(Number(row.amount), 2);
  const meta = row.client_kind ? [clientType(row.client_kind), row.client_code, row.client_cluster_id, row.business_unit_name]
    : row.receipt_number ? [] : ['Business unit', row.business_unit_code];
  if (row.receipt_number) meta.push(row.receipt_number);
  const method = row.payment_mode ? paymentLabels[row.payment_mode] : '—';
  const badge = <View style={[s.badge, { backgroundColor: colors[tint] }]}>
    <View style={[s.dot, { backgroundColor: colors[color] }]} />
    <Text style={{ color: colors[color], fontSize: 12, fontWeight: '700' }}>{label}</Text>
  </View>;
  return <MotionPressable accessibilityRole="button" onPress={onOpen}
    accessibilityLabel={`${canReview && row.status === 'PENDING' ? 'Review' : 'View'} ${name}, ${label}, ${amount}, ${collectionPeriod(row)}`}
    style={({ hovered }) => [s.row, compact && s.column, { borderColor: colors.border, backgroundColor: hovered ? colors.hover : colors.surface }]}>
    <View style={[s.line, !compact && s.flex]}>
      <View style={[s.flex, { gap: 4 }]}>
        <Text numberOfLines={2} style={[s.name, { color: colors.textPrimary }]}>{name}</Text>
        <Text numberOfLines={1} style={[s.small, { color: colors.textSecondary }]}>{meta.filter(Boolean).join(' · ')}</Text>
      </View>
      {compact && <Text style={[s.amount, { color: colors.textPrimary, maxWidth: '48%' }]}>{amount}</Text>}
    </View>
    {compact ? <View style={s.line}>
      <Text style={[s.flex, s.small, { color: colors.textSecondary }]}>{collectionPeriod(row)} · {method}</Text>
      {badge}
      <ChevronRight color={colors.textSecondary} size={16} />
    </View> : <>
      <Text style={[s.detail, { color: colors.textSecondary }]}>{collectionPeriod(row)}</Text>
      <Text style={[s.detail, { color: colors.textSecondary }]}>{method}</Text>
      <View style={s.detail}>{badge}</View>
      <Text style={[s.sum, s.amount, { color: colors.textPrimary }]}>{amount}</Text>
      <ChevronRight color={colors.textSecondary} size={17} />
    </>}
  </MotionPressable>;
}

function CollectionWorkspace({ tab, approvalsOnly = false }: { tab?: TabProps; approvalsOnly?: boolean }) {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();
  const [available, setAvailable] = useState(width);
  const compact = available < 760;
  const { canApproveReject, canRecordCollection } = useFounderAuth();
  const canCreate = !!tab && canRecordCollection;
  const ledger = useCollections(approvalsOnly);
  const { filter, filters, rows, total, loading, error, refresh } = ledger;
  const [view, setView] = useState<'clients' | 'history'>(tab ? 'clients' : 'history');
  const [client, setClient] = useState<BillingClient>();
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [create, setCreate] = useState<{ client?: BillingClient }>();
  const [selected, setSelected] = useState<CollectionRow>();
  const [units, setUnits] = useState<{ value: string; label: string }[]>([]);
  const [unitsLoading, setUnitsLoading] = useState(true);
  const [unitsError, setUnitsError] = useState('');
  const scrollRef = useRef<ScrollView>(null);
  const listTop = useRef(0);
  const scrollToList = () => scrollRef.current?.scrollTo({ y: Math.max(0, listTop.current - 10), animated: false });
  const unitRequest = useRef(0);
  const reloadUnits = useCallback(async () => {
    const request = ++unitRequest.current;
    setUnitsLoading(true);
    setUnitsError('');
    try {
      const result = await listBusinessUnits(true);
      if (request === unitRequest.current) setUnits(result.map(u => ({ value: u.id, label: u.name + (u.is_active ? '' : ' (inactive)') })));
    } catch {
      if (request === unitRequest.current) setUnitsError('Business units could not load.');
    } finally {
      if (request === unitRequest.current) setUnitsLoading(false);
    }
  }, []);
  useEffect(() => {
    void reloadUnits();
    return () => { unitRequest.current += 1; };
  }, [reloadUnits]);
  useEffect(() => {
    const q = search.trim();
    if (q === (filters.q || '')) return;
    const timer = setTimeout(() => filter({ q }), 250);
    return () => clearTimeout(timer);
  }, [search, filter, filters.q]);

  const refreshAll = () => {
    refresh();
    void reloadUnits();
    tab?.reloadClients();
  };
  const reset = (nextView: typeof view, target?: BillingClient, period: CollectionPeriodFilter = 'ALL') => {
    setSearch('');
    setClient(target);
    setView(nextView);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    filter({
      q: undefined, client: target && clientRef(target), business_unit_id: undefined,
      status: approvalsOnly ? 'PENDING' : 'ALL', period: approvalsOnly || target ? 'ALL' : period,
    });
  };
  const saved = (message: string, target?: BillingClient) => {
    setNotice(message);
    setSelected(undefined);
    if (create) {
      setCreate(undefined);
      reset('history', target, 'ALL');
    } else {
      refresh();
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  };
  const statusFilter = filters.status !== 'ALL' && !approvalsOnly;
  const filtered = !!(search || client || filters.business_unit_id || statusFilter || filters.period !== 'ALL');
  const unitOptions = useMemo(() => [{ value: 'ALL', label: 'All business units' }, ...units], [units]);
  const openCreate = (target?: BillingClient) => {
    setNotice('');
    setCreate({ client: target });
  };

  return <View style={s.flex}>
    <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
    <FinanceScroll scrollRef={scrollRef} onLayout={event => setAvailable(event.nativeEvent.layout.width)}>
      <FinanceHeader title={approvalsOnly ? 'Collection approvals' : 'Collections'} icon={Wallet} category={approvalsOnly ? 'Finance' : 'Client billing'}
        description={available < 600 ? undefined : approvalsOnly ? 'Review pending payments before they post to Books.' : 'Record a payment or check a client’s collection history.'}
        actions={<>
          {tab?.settings}
          {canCreate && <FinanceAction onHero label="New collection" icon={Plus} onPress={() => openCreate(client)} />}
          {approvalsOnly && <FinanceAction onHero secondary label="Refresh" icon={RefreshCw} onPress={refreshAll} disabled={loading} />}
        </>} />
      {tab?.navigation}
      {!!notice && <View style={[s.feedback, { backgroundColor: colors.successDim }]}>
        <CheckCircle2 color={colors.success} size={18} />
        <Text accessibilityLiveRegion="polite" style={[s.flex, s.label, { color: colors.success }]}>{notice}</Text>
        <MotionPressable accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={10} onPress={() => setNotice('')}>
          <X color={colors.success} size={18} />
        </MotionPressable>
      </View>}
      {error ? <LoadWarning text={error} retry={refresh} loading={loading} /> :
        <PaymentSummary ledger={ledger} approvalsOnly={approvalsOnly} compact={available < 690} onSelect={status => {
          setView('history');
          filter({ status: filters.status === status ? 'ALL' : status });
        }} />}
      <View onLayout={event => { listTop.current = event.nativeEvent.layout.y; }} style={[s.panel, { borderColor: colors.border, backgroundColor: colors.surface }]}>
        {!!tab && <View style={[s.toolbar, { borderBottomWidth: 1, borderColor: colors.border }]}>
          <View style={s.line}>
            {views.map(({ key, label, icon: Icon }) => {
              const active = view === key;
              const ink = active ? colors.primary : colors.textSecondary;
              return <MotionPressable key={key} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }}
                style={({ hovered }) => [s.viewButton, { backgroundColor: active ? colors.primaryMuted : hovered ? colors.hover : colors.surface }]}
                onPress={() => { if (!active) reset(key, undefined, filters.period); }}>
                <Icon size={16} color={ink} />
                <Text style={[s.label, { color: ink }]}>{label}</Text>
              </MotionPressable>;
            })}
          </View>
          <MotionPressable accessibilityRole="button" accessibilityLabel="Refresh" disabled={loading || tab.clientsLoading}
            style={({ hovered }) => [s.viewButton, { backgroundColor: hovered ? colors.hover : colors.surface }]} onPress={refreshAll}>
            <RefreshCw size={16} color={colors.textSecondary} />
            {available >= 480 && <Text style={[s.label, { color: colors.textSecondary }]}>{loading || tab.clientsLoading ? 'Refreshing…' : 'Refresh'}</Text>}
          </MotionPressable>
        </View>}
        {view === 'clients' && tab ? <ClientDirectory directory={tab} compact={compact}
          onPageChange={scrollToList} onRecord={canCreate ? openCreate : undefined} onHistory={target => reset('history', target)} />
          : <>
            <View style={s.toolbar}>
              <SearchBox value={search} onChange={setSearch} label="Search names, codes, receipts or notes" />
              <View style={{ minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 180 }}>
                <Select label="Filter by business unit" compact value={filters.business_unit_id || 'ALL'} options={unitOptions}
                  onChange={id => filter({ business_unit_id: id === 'ALL' ? undefined : id })} />
              </View>
            </View>
            {!!unitsError && <LoadWarning text={unitsError} loading={unitsLoading} retry={reloadUnits} />}
            <View style={[s.toolbar, { paddingTop: 0 }]}>
              <Text style={[s.label, { color: colors.textSecondary }]} accessibilityLiveRegion="polite">
                {loading ? 'Loading…' : error ? 'History unavailable' : `${total} ${total === 1 ? 'collection' : 'collections'}`}
                {filters.status !== 'ALL' && ` · ${statuses[filters.status].label}`}
              </Text>
              {client && <MotionPressable accessibilityRole="button" accessibilityLabel="Clear client" style={[s.viewButton, { backgroundColor: colors.infoDim, maxWidth: '100%' }]}
                onPress={() => { setClient(undefined); filter({ client: undefined }); }}>
                <Text numberOfLines={1} style={[s.label, { color: colors.info, flexShrink: 1 }]}>{client.name} · {client.cluster_id}</Text>
                <X size={14} color={colors.info} />
              </MotionPressable>}
              {filtered && <FinanceAction secondary label="Reset filters" onPress={() => reset('history')} />}
            </View>
            {loading ? <View accessibilityLabel="Loading collections" accessibilityRole="progressbar" style={{ padding: 14 }}><Skeleton height={150} borderRadius={10} /></View>
              : error ? null : !rows.length ? <FinanceEmpty icon={Inbox}
                title={approvalsOnly ? 'No pending collections' : filtered ? 'No matching collections' : 'No collections yet'}
                description={filtered ? 'Change the filters to see more payments.' : approvalsOnly ? 'New submissions will appear here.' : undefined}
                action={canCreate ? <FinanceAction secondary label="Record payment" icon={Plus} onPress={() => openCreate(client)} /> : undefined} />
              : <>
                {!compact && <View style={[s.row, { backgroundColor: colors.background, borderColor: colors.border, paddingVertical: 9 }]}>
                  {['Client or unit', 'Period', 'Method', 'Status', 'Amount'].map((title, i) =>
                    <Text key={title} style={[i === 0 ? s.flex : i === 4 ? s.sum : s.detail, s.head, { color: colors.textSecondary }]}>{title}</Text>)}
                  <View style={{ width: 17 }} />
                </View>}
                {rows.map(row => <LedgerRow key={row.id} row={row} compact={compact} canReview={canApproveReject} onOpen={() => setSelected(row)} />)}
                <Pager page={ledger.page} size={ledger.pageSize} total={total} setPage={page => { ledger.setPage(page); scrollToList(); }} />
              </>}
          </>}
      </View>
    </FinanceScroll>
    {create && tab && <NewCollectionDialog initialClient={create.client} directory={tab}
      units={{ options: units, loading: unitsLoading, error: unitsError, retry: reloadUnits }}
      onClose={() => setCreate(undefined)} onSaved={saved} />}
    {selected && <CollectionDetails row={selected} canReview={canApproveReject} onClose={() => setSelected(undefined)} onSaved={saved} />}
  </View>;
}

export function CollectionsTab(props: TabProps) {
  return <CollectionWorkspace tab={props} />;
}

export default function CollectionsScreen({ approvalsOnly = false }: { approvalsOnly?: boolean }) {
  const router = useRouter();
  const { canApproveReject } = useFounderAuth();
  const redirect = !approvalsOnly || !canApproveReject;
  useEffect(() => {
    if (redirect) router.replace({ pathname: '/(app)/console/billing', params: { tab: 'collections' } });
  }, [redirect, router]);
  return redirect ? null : <CollectionWorkspace approvalsOnly />;
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0, minHeight: 0 },
  panel: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  column: { flexDirection: 'column', alignItems: 'stretch' },
  title: { fontSize: 16, fontWeight: '700', flexShrink: 1 },
  toolbar: { padding: 14, gap: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  viewButton: { flexDirection: 'row', gap: 7, minHeight: 40, borderRadius: 9, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  metric: { padding: 12, borderRadius: 12, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  metricIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricValue: { fontSize: 21, fontWeight: '800', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  smallValue: { fontSize: 16, flex: 1, textAlign: 'right' },
  count: { paddingVertical: 2, paddingHorizontal: 6, fontSize: 11, fontWeight: '700', borderRadius: 6 },
  feedback: { padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 10 },
  row: { paddingHorizontal: 15, paddingVertical: 14, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
  head: { textTransform: 'uppercase', fontSize: 11, fontWeight: '700', letterSpacing: 0.6 },
  name: { fontSize: 14, fontWeight: '700' },
  small: { fontSize: 12, lineHeight: 16 },
  detail: { width: 100, fontSize: 13 },
  sum: { width: 140, textAlign: 'right' },
  amount: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  badge: { alignItems: 'center', gap: 6, flexDirection: 'row', paddingVertical: 5, paddingHorizontal: 9, alignSelf: 'flex-start', borderRadius: 8 },
  dot: { height: 6, width: 6, borderRadius: 3 },
});
