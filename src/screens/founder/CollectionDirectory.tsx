import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { Building2, ChevronLeft, ChevronRight, History, Plus, Search, Stethoscope, X } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatInr } from '../../services/founderSupabase';
import type { BillingClient } from '../../api/billing';
import { FinanceAction, FinanceEmpty } from '../finance/FinanceUi';
import { Select } from '../books/BooksUi';
import { clientKey, clientType, filterClients } from './collectionModel';

export type DirectoryProps = {
  clients: BillingClient[];
  clientsLoading: boolean;
  clientsWarning: string | null;
  reloadClients: () => void;
};

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return <View style={[s.search, { backgroundColor: colors.surface, borderColor: focused ? colors.primary : colors.border }]}>
    <Search color={colors.textSecondary} size={17} />
    <TextInput accessibilityLabel={label} placeholder={label} value={value} onChangeText={onChange}
      onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} autoCapitalize="none" autoCorrect={false}
      placeholderTextColor={colors.textSecondary} style={[s.flex, { color: colors.textPrimary, fontSize: 14, paddingVertical: 9 }]} />
    {value.length > 0 && <MotionPressable accessibilityLabel="Clear search" accessibilityRole="button" hitSlop={8} onPress={() => onChange('')}>
      <X color={colors.textSecondary} size={17} />
    </MotionPressable>}
  </View>;
}

export function Pager({ page, size, total, setPage }: {
  page: number; size: number; total: number; setPage: (page: number) => void;
}) {
  const { colors } = useTheme();
  if (total <= size) return null;
  return <View style={[s.pager, { borderColor: colors.border }]}>
    <Text accessibilityLiveRegion="polite" style={{ color: colors.textSecondary, fontSize: 12 }}>
      {page * size + 1}–{Math.min((page + 1) * size, total)} of {total}
    </Text>
    <View style={s.line}>
      <FinanceAction secondary label="Previous" icon={ChevronLeft} disabled={!page} onPress={() => setPage(page - 1)} />
      <FinanceAction secondary label="Next" icon={ChevronRight} disabled={(page + 1) * size >= total} onPress={() => setPage(page + 1)} />
    </View>
  </View>;
}

export function LoadWarning({ text, retry, loading }: { text: string; retry: () => void; loading: boolean }) {
  const { colors } = useTheme();
  return <View style={[s.line, { padding: 12, backgroundColor: colors.warningDim, borderRadius: 10 }]}>
    <Text accessibilityRole="alert" style={{ color: colors.warning, flex: 1, lineHeight: 19, fontSize: 13 }}>{text}</Text>
    <FinanceAction label="Retry" secondary disabled={loading} onPress={retry} />
  </View>;
}

export function ClientIdentity({ client, showType = true }: { client: BillingClient; showType?: boolean }) {
  const { colors } = useTheme();
  const medical = client.kind === 'medical';
  const Icon = medical ? Stethoscope : Building2;
  return <View style={[s.line, s.flex]}>
    <View style={[s.icon, { backgroundColor: medical ? colors.primaryMuted : colors.infoDim }]}>
      <Icon size={19} color={medical ? colors.primary : colors.info} />
    </View>
    <View style={[s.flex, { gap: 4 }]}>
      <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '700' }}>{client.name}</Text>
      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>
        {[showType && clientType(client.kind), client.code, client.cluster_id, !client.is_active && 'Inactive'].filter(Boolean).join(' · ')}
      </Text>
    </View>
  </View>;
}

export function ClientDirectory({ directory, compact, onRecord, onHistory, onPageChange }: {
  directory: DirectoryProps;
  compact: boolean;
  onRecord?: (client: BillingClient) => void;
  onHistory?: (client: BillingClient) => void;
  onPageChange?: () => void;
}) {
  const { colors } = useTheme();
  const { clients, clientsLoading, clientsWarning, reloadClients } = directory;
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState('ALL');
  const [index, setPage] = useState(0);
  const filtered = useMemo(() => filterClients(clients, query, kind), [clients, query, kind]);
  const schoolCount = useMemo(() => clients.filter(c => c.kind === 'school').length, [clients]);
  const picking = !onHistory;
  const size = picking ? 6 : 25;
  const page = Math.max(0, Math.min(index, Math.ceil(filtered.length / size) - 1));
  const reset = () => { setPage(0); setQuery(''); setKind('ALL'); };
  const typeOptions = [
    { value: 'ALL', label: `All clients (${clients.length})` },
    { value: 'school', label: `Schools (${schoolCount})` },
    { value: 'medical', label: `Medical shops (${clients.length - schoolCount})` },
  ];

  return <View>
    <View style={[s.filters, picking ? { paddingBottom: 10 } : { padding: 14 }]}>
      <SearchBox value={query} onChange={v => { setQuery(v); setPage(0); }} label={picking ? "Find a client by name or code" : "Search name, code or cluster"} />
      <View style={s.typePicker}>
        <Select label={picking ? "Choose client type" : "Client type"} compact value={kind} options={typeOptions} onChange={v => { setKind(v); setPage(0); }} />
      </View>
    </View>
    {clientsWarning && <LoadWarning text={clientsWarning} retry={reloadClients} loading={clientsLoading} />}
    {clientsLoading && !clients.length ? <View accessibilityLabel="Loading clients" accessibilityRole="progressbar" style={s.pad}>
      <Skeleton height={184} borderRadius={10} />
    </View> : !filtered.length ? <FinanceEmpty icon={Search}
      title={clients.length ? 'No matching clients' : clientsWarning ? 'Client list unavailable' : 'No clients yet'}
      description={clients.length ? 'Try another name, code or cluster.' : 'Schools and medical shops from active clusters appear here.'}
      action={clients.length ? <FinanceAction secondary label="Clear filters" onPress={reset} /> : undefined} />
      : <>
        {!compact && <View style={[s.row, { backgroundColor: colors.background, borderColor: colors.border, paddingVertical: 9 }]}>
          {['Client', 'Type', 'Monthly fee', 'Actions'].map((label, i) =>
            <Text key={label} style={[[s.flex, s.type, s.fee, s.actions][i], s.head, { color: colors.textSecondary }]}>{label}</Text>)}
        </View>}
        {filtered.slice(page * size, (page + 1) * size).map(client => {
          const identity = <ClientIdentity client={client} showType={compact} />;
          if (picking) return <MotionPressable key={clientKey(client)} accessibilityRole="button"
            accessibilityLabel={`Select ${client.name}, ${clientType(client.kind)}, ${client.cluster_id}`}
            onPress={() => onRecord?.(client)} style={({ hovered }) => [s.row, { borderColor: colors.border, paddingHorizontal: 2, backgroundColor: hovered ? colors.hover : colors.surface }]}>
            {identity}<ChevronRight size={17} color={colors.textSecondary} />
          </MotionPressable>;
          return <View key={clientKey(client)} style={[s.row, { borderColor: colors.border }, compact && s.stack]}>
            <View style={[s.line, !compact && s.flex]}>
              {identity}
              {compact && client.monthly_fee != null && <Text style={{ color: colors.textSecondary, fontSize: 12, maxWidth: '35%', textAlign: 'right' }}>{formatInr(Number(client.monthly_fee), 2)} / mo</Text>}
            </View>
            {!compact && <>
              <Text style={[s.type, { color: colors.textSecondary }]}>{clientType(client.kind)}</Text>
              <Text style={[s.fee, { color: colors.textPrimary, fontWeight: '600' }]}>{client.monthly_fee == null ? '—' : formatInr(Number(client.monthly_fee), 2)}</Text>
            </>}
            <View style={[s.line, !compact && s.actions, { justifyContent: 'flex-end', flexWrap: 'wrap' }]}>
              <MotionPressable accessibilityRole="button" accessibilityLabel={`History for ${client.name}`} onPress={() => onHistory(client)}
                style={({ hovered }) => [s.link, { backgroundColor: hovered ? colors.hover : 'transparent' }]}>
                <History color={colors.textSecondary} size={15} /><Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>History</Text>
              </MotionPressable>
              {onRecord && <MotionPressable accessibilityRole="button" accessibilityLabel={`Record payment for ${client.name}`} onPress={() => onRecord(client)}
                style={({ hovered }) => [s.link, { backgroundColor: hovered ? colors.active : colors.primaryMuted }]}>
                <Plus color={colors.primary} size={16} /><Text style={{ color: colors.primary, fontSize: 13, fontWeight: '700' }}>Record</Text>
              </MotionPressable>}
            </View>
          </View>;
        })}
        <Pager page={page} size={size} total={filtered.length} setPage={next => { setPage(next); onPageChange?.(); }} />
      </>}
  </View>;
}

const s = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, alignItems: 'center' },
  typePicker: { minWidth: 0, flexGrow: 1, flexBasis: 172, flexShrink: 1 },
  search: { flexBasis: 235, flexGrow: 5, flexShrink: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', borderWidth: 1, gap: 9, paddingHorizontal: 12, borderRadius: 10, minHeight: 40 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 17, paddingVertical: 12, borderTopWidth: 1 },
  stack: { flexDirection: 'column', alignItems: 'stretch', gap: 8, paddingHorizontal: 13 },
  head: { textTransform: 'uppercase', fontWeight: '700', fontSize: 11, letterSpacing: 0.6 },
  type: { width: 100, fontSize: 13 },
  fee: { width: 125, textAlign: 'right', fontSize: 14, fontVariant: ['tabular-nums'] },
  actions: { width: 210, textAlign: 'right' },
  pad: { padding: 12 },
  pager: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', alignItems: 'center', padding: 14, borderTopWidth: 1 },
  icon: { borderRadius: 11, width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 9, paddingHorizontal: 11, gap: 6 },
});
