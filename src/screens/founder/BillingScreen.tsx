import { workspaceUi } from '../../constants/layout';
import { brandColors, experienceColors } from '../../constants/experienceColors';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Modal,
  Pressable,
  ActivityIndicator,
  Platform,
  Alert,
  Share,
  KeyboardAvoidingView,
  useWindowDimensions,
  TextInput,
  Switch,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  FileText,
  Plus,
  Trash2,
  X,
  ExternalLink,
  Ban,
  RefreshCw,
  Settings2,
  Send,
  Save,
  Building2,
  IndianRupee,
  ReceiptText,
  Search,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  WalletCards,
  Stethoscope,
} from 'lucide-react-native';
import { MotionSection } from '../../components/ui/MotionSection';
import { MotionPressable } from '../../components/ui/MotionPressable';
import { liquidBackdropProps } from '../../components/ui/liquidMaterial';
import { FinanceAction, FinanceEmpty, FinanceHeader, FinanceMetrics, FinanceScroll, FinanceTabs } from '../finance/FinanceUi';
import { Select as BooksSelect } from '../books/BooksUi';
import { Input } from '../../components/ui/Input';
import { useTheme } from '../../contexts/ThemeContext';
import {
  GlassCard,
  PrimaryGradientButton,
} from './founderUi';
import * as billing from '../../api/billing';
import type {
  BillingConfig,
  BillingDocument,
  DocumentType,
  DocumentStatus,
  IssueDocumentInput,
  LineItemInput,
  PreviewResult,
  BillingClient,
} from '../../api/billing';
import { CollectionsTab } from './CollectionsScreen';
import NexCoinsSandboxRefunds from './NexCoinsSandboxRefunds';

/* ── Helpers ──────────────────────────────────────────────────────────────── */
const money = (n: number | string | null | undefined) => {
  if (n === null || n === undefined || n === '') return '—';
  return `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const STATUS_META: Record<DocumentStatus, { label: string; color: string; bg: string }> = {
  draft: { label: 'Draft', color: '#FB923C', bg: 'rgba(251,146,60,0.15)' },
  issued: { label: 'Issued', color: '#335F90', bg: 'rgba(51, 95, 144, 0.15)' },
  cancelled: { label: 'Cancelled', color: brandColors.rose, bg: 'rgba(244,63,94,0.15)' },
};

const TYPE_META: Record<DocumentType, { label: string; color: string; bg: string }> = {
  tax_invoice: { label: 'Tax Invoice', color: brandColors.violet, bg: 'rgba(124,111,255,0.15)' },
  receipt: { label: 'Receipt', color: '#38C8F4', bg: 'rgba(56,200,244,0.15)' },
};

const emptyLine = (): LineItemInput => ({ description: '', quantity: '1', rate: '' });

/* ── Small UI atoms ───────────────────────────────────────────────────────── */
function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <View style={[st.badge, { backgroundColor: bg }]}>
      <Text style={[st.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

function Segmented({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (k: any) => void;
  options: { key: string; label: string }[];
}) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[st.segWrap, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : colors.surface }]}>
      {options.map((o) => {
        const active = o.key === value;
        return (
          <Pressable accessibilityRole="button"
            key={o.key}
            onPress={() => onChange(o.key)}
            style={[
              st.segBtn,
              active && { backgroundColor: colors.primaryFill },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
            ]}
          >
            <Text style={[st.segText, { color: active ? '#FFF' : colors.textSecondary }]} numberOfLines={1}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={st.kvRow}>
      <Text style={[st.kvLabel, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[st.kvValue, { color: colors.textPrimary, fontWeight: strong ? '800' : '600' }]}>{value}</Text>
    </View>
  );
}

function DetailMetric({ label, value }: { label: string; value: string }) {
  const { colors, isDark } = useTheme();
  return (
    <View style={[st.detailMetric, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.035)' : '#FFFFFF' }]}>
      <Text style={[st.detailMetricLabel, { color: colors.textTertiary ?? colors.textSecondary }]}>{label}</Text>
      <Text style={[st.detailMetricValue, { color: colors.textPrimary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const BILLING_TABS = [
  { key: 'subscriptions', label: 'Subscriptions', icon: Building2 },
  { key: 'documents', label: 'Documents', icon: ReceiptText },
  { key: 'collections', label: 'Collections', icon: WalletCards },
] as const;
type BillingSection = (typeof BILLING_TABS)[number]['key'];

function billingSection(tab?: string): BillingSection {
  return BILLING_TABS.find((item) => item.key === tab)?.key ?? 'subscriptions';
}

export default function BillingScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { width } = useWindowDimensions();
  const [contentWidth, setContentWidth] = useState(width);
  const compact = contentWidth < 660;

  const [configLoading, setConfigLoading] = useState(true);
  const [config, setConfig] = useState<BillingConfig | null>(null);
  const [docs, setDocs] = useState<BillingDocument[]>([]);
  const [clients, setClients] = useState<BillingClient[]>([]);
  const [clientsLoading, setClientsLoading] = useState(true);
  const [clientsWarning, setClientsWarning] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<'all' | DocumentType>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | DocumentStatus>('all');

  const [showCreate, setShowCreate] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [detail, setDetail] = useState<BillingDocument | null>(null);
  const [section, setSection] = useState<BillingSection>(() => billingSection(tab));
  const [clientSearch, setClientSearch] = useState('');
  const changeSection = useCallback((next: BillingSection) => {
    setSection(next);
    if (billingSection(tab) !== next) router.setParams({ tab: next });
  }, [router, tab]);

  const documentRequest = useRef(0);
  const loadList = useCallback(async () => {
    const request = ++documentRequest.current;
    setLoading(true);
    setListError(null);
    try {
      const filters: billing.DocumentListFilters = { page: 1, page_size: 100 };
      if (typeFilter !== 'all') filters.document_type = typeFilter;
      if (statusFilter !== 'all') filters.status = statusFilter;
      const res = await billing.listDocuments(filters);
      if (request === documentRequest.current) setDocs(res.data);
    } catch (err) {
      const e = billing.toBillingError(err);
      if (request === documentRequest.current) setListError(e.message);
    } finally {
      if (request === documentRequest.current) setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void loadList();
    return () => { documentRequest.current += 1; };
  }, [loadList]);

  const clientRequest = useRef(0);
  const loadClients = useCallback(async () => {
    const request = ++clientRequest.current;
    setClientsLoading(true);
    try {
      const result = await billing.listClients();
      if (request !== clientRequest.current) return;
      setClients(result.data);
      setClientsWarning(result.cluster_unreachable ? 'Some client lists are unavailable. Results may be incomplete.'
        : result.subscriptions_unavailable ? 'Some subscription amounts may be out of date.' : null);
    } catch (err) {
      if (request === clientRequest.current) setClientsWarning(billing.toBillingError(err).message);
    } finally {
      if (request === clientRequest.current) setClientsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadClients();
    return () => { clientRequest.current += 1; };
  }, [loadClients]);

  useEffect(() => {
    setSection(billingSection(tab));
  }, [tab]);

  useEffect(() => {
    billing
      .getConfig()
      .then(setConfig)
      .catch((err) => {
        const e = billing.toBillingError(err);
        // Non-fatal — surfaced inside the create form when supplier identity is missing.
        console.warn('[billing] config load failed:', e.code, e.message);
      })
      .finally(() => setConfigLoading(false));
  }, []);

  const supplierReady = Boolean(config?.supplier_gstin && config?.supplier_state_code);
  const activeClients = useMemo(() => clients.filter((client) => client.is_active), [clients]);
  const schoolCount = useMemo(() => clients.filter((client) => client.kind === 'school').length, [clients]);
  const medicalCount = useMemo(() => clients.filter((client) => client.kind === 'medical').length, [clients]);
  const configuredClients = useMemo(() => clients.filter((client) => client.monthly_fee !== null), [clients]);
  const monthlyRevenue = useMemo(() => activeClients.reduce((sum, client) => sum + Number(client.monthly_fee || 0), 0), [activeClients]);
  const issuedRevenue = useMemo(() => docs.filter((doc) => doc.status === 'issued').reduce((sum, doc) => sum + Number(doc.total_amount || 0), 0), [docs]);
  const visibleClients = useMemo(() => {
    const query = clientSearch.trim().toLowerCase();
    if (!query) return clients;
    return clients.filter((client) => `${client.name} ${client.code || ''} ${client.cluster_id}`.toLowerCase().includes(query));
  }, [clients, clientSearch]);

  const onIssued = useCallback(
    (doc: BillingDocument) => {
      setShowCreate(false);
      changeSection('documents');
      if (typeFilter !== 'all' || statusFilter !== 'all') {
        setTypeFilter('all');
        setStatusFilter('all');
      } else {
        setDocs((prev) => [doc, ...prev.filter((item) => item.id !== doc.id)]);
      }
    },
    [changeSection, typeFilter, statusFilter],
  );

  const onCancelled = useCallback((doc: BillingDocument) => {
    setDocs((prev) => statusFilter === 'issued' ? prev.filter((d) => d.id !== doc.id) : prev.map((d) => (d.id === doc.id ? doc : d)));
    setDetail(doc);
  }, [statusFilter]);

  const onConfigSaved = useCallback((c: BillingConfig) => {
    setConfig(c);
    setShowConfig(false);
  }, []);

  const filtersActive = typeFilter !== 'all' || statusFilter !== 'all';
  const clientsUnavailable = !clients.length && (clientsLoading || Boolean(clientsWarning));
  const panelStyle = { backgroundColor: colors.surface, borderColor: colors.border };
  const navigation = <>
    {Platform.OS === 'web' && process.env.EXPO_PUBLIC_NEX_COINS_FINANCE_SANDBOX_PREVIEW === 'true' && <NexCoinsSandboxRefunds />}
    <FinanceTabs items={BILLING_TABS} value={section} onChange={changeSection} label="Billing sections" />
  </>;
  const settings = <FinanceAction onHero secondary label={width < 370 ? 'Settings' : 'Billing settings'}
    icon={width < 370 ? undefined : Settings2} onPress={() => setShowConfig(true)} />;
  const configDialog = showConfig && <ConfigModal config={config} onClose={() => setShowConfig(false)} onSaved={onConfigSaved} />;
  if (section === 'collections') {
    return <>
      <CollectionsTab
        clients={clients} clientsLoading={clientsLoading} clientsWarning={clientsWarning} reloadClients={loadClients}
        navigation={navigation} settings={settings}
      />
      {configDialog}
    </>;
  }
  const createAction = <FinanceAction onHero label="New document" icon={Plus} onPress={() => setShowCreate(true)} />;

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <FinanceScroll onLayout={(event) => setContentWidth(event.nativeEvent.layout.width)}>
        <FinanceHeader
          title="Client Billing"
          description="Manage subscription plans, issue invoices and track collections."
          icon={WalletCards}
          actions={<>
            {settings}
            {createAction}
          </>}
        />

        <FinanceMetrics metrics={[
          { label: 'Active clients', value: clientsUnavailable ? '—' : String(activeClients.length), icon: Building2 },
          { label: 'Monthly recurring', value: clientsUnavailable ? '—' : money(monthlyRevenue), icon: IndianRupee },
          { label: 'Plans configured', value: clientsUnavailable ? '—' : `${configuredClients.length} / ${clients.length}`, icon: CheckCircle2 },
          { label: 'Issued value in view', value: loading || listError ? '—' : money(issuedRevenue), icon: ReceiptText, color: colors.info },
        ]} />

        {navigation}

        <MotionSection transitionKey={section} style={{ gap: 12 }}>
          {section === 'subscriptions' && (
            <View style={[st.ledger, panelStyle]}>
              <View style={st.toolbar}>
                <View style={st.toolbarTitle}>
                  <Text accessibilityRole="header" style={[st.sectionHeading, { color: colors.textPrimary }]}>Client subscriptions</Text>
                  <Text style={[st.sectionSub, { color: colors.textSecondary }]}>
                    {clientSearch.trim() ? `${visibleClients.length} of ${clients.length} clients` : `${schoolCount} schools · ${medicalCount} medical shops`}
                  </Text>
                </View>
                <View style={[st.searchShell, { borderColor: colors.border, backgroundColor: colors.inputBg }]}>
                  <Search size={17} color={colors.textSecondary} />
                  <TextInput
                    accessibilityLabel="Search clients"
                    value={clientSearch}
                    onChangeText={setClientSearch}
                    placeholder="Search clients or clusters"
                    placeholderTextColor={colors.textTertiary}
                    style={[st.searchInput, { color: colors.textPrimary }]}
                  />
                  {!!clientSearch && <MotionPressable accessibilityLabel="Clear search" accessibilityRole="button" onPress={() => setClientSearch('')} style={st.clearSearch}><X size={16} color={colors.textSecondary} /></MotionPressable>}
                </View>
              </View>
              {clientsWarning && (
                <View style={[st.inlineNotice, { backgroundColor: colors.warningDim }]}>
                  <Text style={{ color: colors.warning, flex: 1, fontSize: 13 }}>{clientsWarning}</Text>
                  <FinanceAction label="Retry" secondary disabled={clientsLoading} onPress={loadClients} />
                </View>
              )}
              {!compact && !clientsLoading && visibleClients.length > 0 && (
                <View style={[st.ledgerHead, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Text style={[st.columnLabel, { flex: 1, color: colors.textSecondary }]}>Client</Text>
                  <Text style={[st.columnLabel, st.amountColumn, { color: colors.textSecondary }]}>Monthly fee</Text>
                  <Text style={[st.columnLabel, st.statusColumn, { color: colors.textSecondary }]}>Client status</Text>
                  <View style={st.chevron} />
                </View>
              )}
              {clientsLoading && !clients.length ? (
                <ActivityIndicator accessibilityLabel="Loading clients" color={colors.primary} style={st.loading} />
              ) : !visibleClients.length ? (
                <FinanceEmpty
                  icon={clientSearch.trim() ? Search : Building2}
                  title={clientSearch.trim() ? 'No matching clients' : 'No clients found'}
                  description={clientSearch.trim() ? 'Try a different name, school code or cluster.' : 'Schools and medical shops appear here when they’re available from your clusters.'}
                  action={clientSearch.trim() ? <FinanceAction secondary label="Clear search" onPress={() => setClientSearch('')} /> : undefined}
                />
              ) : visibleClients.map((client) => (
                <SubscriptionClientCard key={`${client.kind}:${client.cluster_id}:${client.id}`} client={client} onChanged={loadClients} compact={compact} />
              ))}
            </View>
          )}

          {section === 'documents' && <>
            {!supplierReady && !configLoading && (
              <View style={[st.inlineNotice, { backgroundColor: colors.warningDim }]}>
                <Text style={{ color: colors.warning, flex: 1, fontSize: 13 }}>Add a supplier GSTIN and state code in Billing settings before issuing documents.</Text>
                <FinanceAction secondary label="Configure supplier" onPress={() => setShowConfig(true)} />
              </View>
            )}
            <View style={[st.ledger, panelStyle]}>
              <View style={st.toolbar}>
                <View style={st.toolbarTitle}>
                  <Text accessibilityRole="header" style={[st.sectionHeading, { color: colors.textPrimary }]}>Billing documents</Text>
                  <Text style={[st.sectionSub, { color: colors.textSecondary }]}>{loading ? 'Loading documents…' : listError ? 'Unable to load documents' : `${docs.length} ${docs.length === 1 ? 'document' : 'documents'} in view`}</Text>
                </View>
                <View style={st.documentFilters}>
                  <View style={{ flex: 1, minWidth: 0 }}><BooksSelect compact label="Type" value={typeFilter} onChange={(value) => setTypeFilter(value as typeof typeFilter)}
                    options={[{ value: 'all', label: 'All types' }, { value: 'tax_invoice', label: 'Tax invoice' }, { value: 'receipt', label: 'Receipt' }]} /></View>
                  <View style={{ flex: 1, minWidth: 0 }}><BooksSelect compact label="Status" value={statusFilter} onChange={(value) => setStatusFilter(value as typeof statusFilter)}
                    options={[{ value: 'all', label: 'All statuses' }, { value: 'draft', label: 'Draft' }, { value: 'issued', label: 'Issued' }, { value: 'cancelled', label: 'Cancelled' }]} /></View>
                </View>
              </View>
              {loading ? (
                <ActivityIndicator accessibilityLabel="Loading documents" color={colors.primary} style={st.loading} />
              ) : listError ? (
                <FinanceEmpty icon={FileText} title="Documents could not load" description={listError} action={<FinanceAction secondary label="Retry" onPress={loadList} />} />
              ) : !docs.length ? (
                <FinanceEmpty icon={ReceiptText} title={filtersActive ? 'No matching documents' : 'No billing documents yet'}
                  description={filtersActive ? 'Change your filters to see more documents.' : 'Issue an invoice or a receipt to start your billing history.'}
                  action={filtersActive
                    ? <FinanceAction secondary label="Clear filters" onPress={() => { setTypeFilter('all'); setStatusFilter('all'); }} />
                    : <FinanceAction label="New document" onPress={() => setShowCreate(true)} />} />
              ) : docs.map((d) => (
                <MotionPressable accessibilityRole="button" accessibilityLabel={`Open ${d.document_number}`} key={d.id} onPress={() => setDetail(d)}
                  hoverColor={colors.hover} style={({ pressed }) => [st.docRow, { borderColor: colors.border, backgroundColor: pressed ? colors.hover : colors.surface }]}>
                  {!compact && <View style={[st.schoolAvatar, { backgroundColor: colors.infoDim }]}><ReceiptText size={19} color={colors.info} /></View>}
                  <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                    <Text style={[st.docNumber, { color: colors.textPrimary }]} numberOfLines={1}>{d.document_number}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={1}>{d.client_legal_name}</Text>
                    <Text style={{ color: colors.textTertiary, fontSize: 11 }}>{d.issued_at ? new Date(d.issued_at).toLocaleDateString('en-IN') : '—'} · FY {d.financial_year}</Text>
                  </View>
                  {!compact && <Badge {...TYPE_META[d.document_type]} />}
                  <View style={{ alignItems: 'flex-end', gap: 5 }}>
                    <Text style={[st.docAmount, { color: colors.textPrimary }]}>{money(d.total_amount)}</Text>
                    <Badge label={STATUS_META[d.status].label} color={d.status === 'issued' ? colors.success : d.status === 'draft' ? colors.warning : colors.error}
                      bg={d.status === 'issued' ? colors.successDim : d.status === 'draft' ? colors.warningDim : colors.errorDim} />
                  </View>
                  {!compact && <ChevronRight size={17} color={colors.textSecondary} />}
                </MotionPressable>
              ))}
            </View>
          </>}
        </MotionSection>
      </FinanceScroll>

      {showCreate && (
        <CreateDocumentModal
          config={config}
          clients={clients}
          clientsLoading={clientsLoading}
          supplierReady={supplierReady}
          onClose={() => setShowCreate(false)}
          onIssued={onIssued}
        />
      )}

      {detail && (
        <DocumentDetailModal
          document={detail}
          onClose={() => setDetail(null)}
          onCancelled={onCancelled}
        />
      )}

      {configDialog}
    </View>
  );
}

function SubscriptionClientCard({ client, onChanged, compact }: { client: BillingClient; onChanged: () => void; compact: boolean }) {
  const { colors } = useTheme();
  const [fee, setFee] = useState(client.monthly_fee == null ? '' : String(client.monthly_fee));
  const [link, setLink] = useState(client.payment_link || '');
  const [planName, setPlanName] = useState(client.plan_name || 'NexSyrus School ERP');
  const [amountDue, setAmountDue] = useState(String(client.amount_due || ''));
  const [dueDate, setDueDate] = useState(client.next_due_date ? String(client.next_due_date).slice(0, 10) : '');
  const [cycle, setCycle] = useState<BillingClient['billing_cycle']>(client.billing_cycle || 'monthly');
  const [status, setStatus] = useState<BillingClient['subscription_status']>(client.subscription_status || 'active');
  const [reminderEnabled, setReminderEnabled] = useState(Boolean(client.reminder_enabled));
  const [reminderMessage, setReminderMessage] = useState(client.reminder_message || '');
  const [busy, setBusy] = useState<'save' | 'send' | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    setFee(client.monthly_fee == null ? '' : String(client.monthly_fee));
    setLink(client.payment_link || '');
    setPlanName(client.plan_name || 'NexSyrus School ERP');
    setAmountDue(String(client.amount_due || ''));
    setDueDate(client.next_due_date ? String(client.next_due_date).slice(0, 10) : '');
    setCycle(client.billing_cycle || 'monthly');
    setStatus(client.subscription_status || 'active');
    setReminderEnabled(Boolean(client.reminder_enabled));
    setReminderMessage(client.reminder_message || '');
  }, [client]);

  const editedSettings = () => ({
    plan_name: planName.trim() || (client.kind === 'medical' ? 'Medical POS' : 'NexSyrus School ERP'),
    billing_cycle: cycle,
    subscription_status: status,
    next_due_date: dueDate.trim() || null,
    amount_due: amountDue.trim() === '' ? 0 : Number(amountDue),
    reminder_enabled: reminderEnabled,
    reminder_message: reminderMessage.trim() || null,
  });

  const save = async () => {
    const amount = fee.trim() === '' ? null : Number(fee);
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) return Alert.alert('Invalid fee', 'Enter zero or a positive monthly fee.');
    setBusy('save');
    try {
      const settings = editedSettings();
      if (!Number.isFinite(Number(settings.amount_due)) || Number(settings.amount_due) < 0) return Alert.alert('Invalid due amount', 'Enter zero or a positive amount due.');
      if (reminderMessage.trim().length > 280) return Alert.alert('Reminder too long', 'Keep the reminder within 280 characters.');
      await billing.updateClient(client, amount, link.trim() || null, settings);
      onChanged();
    } catch (err) { Alert.alert('Could not save', billing.toBillingError(err).message); }
    finally { setBusy(null); }
  };

  const send = async () => {
    if (client.kind !== 'school') return Alert.alert('Messaging unavailable', 'Medical shop messaging is not connected yet. The subscription and payment link can still be saved here.');
    if (!/^https:\/\//i.test(link.trim())) return Alert.alert('Payment link required', 'Enter a secure https payment link first.');
    setBusy('send');
    try {
      const amount = fee.trim() === '' ? null : Number(fee);
      await billing.updateClient(client, amount, link.trim(), editedSettings());
      await billing.sendPaymentLink(client, link.trim());
      Alert.alert('Sent', `Payment link sent to the admin of ${client.name}. It is now visible in Messages.`);
      onChanged();
    } catch (err) { Alert.alert('Could not send', billing.toBillingError(err).message); }
    finally { setBusy(null); }
  };

  return (
    <View style={{ borderTopWidth: 1, borderColor: colors.border }}>
      <MotionPressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        accessibilityLabel={`${client.name}, monthly fee ${money(client.monthly_fee)}, ${client.is_active ? 'active' : 'inactive'}`}
        onPress={() => setExpanded((value) => !value)}
        hoverColor={colors.hover}
        style={({ pressed }) => [st.clientSummary, { backgroundColor: expanded || pressed ? colors.hover : colors.surface }]}
      >
        <View style={[st.schoolAvatar, { backgroundColor: client.kind === 'medical' ? colors.infoDim : colors.primaryMuted }]}>
          {client.kind === 'medical' ? <Stethoscope size={19} color={colors.info} /> : <Text style={{ color: colors.primary, fontSize: 15, fontWeight: '800' }}>{client.name.slice(0, 2).toUpperCase()}</Text>}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <Text style={[st.schoolName, { color: colors.textPrimary }]} numberOfLines={compact ? 2 : 1}>{client.name}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12 }} numberOfLines={1}>{client.kind === 'medical' ? 'Medical shop' : 'School'} · {client.code || client.cluster_id}{client.code ? ` · ${client.cluster_id}` : ''}</Text>
          {compact && <Text style={[st.feeValue, { color: colors.textPrimary }]}>{money(client.monthly_fee)}{client.monthly_fee != null && <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '500' }}> / month</Text>}</Text>}
        </View>
        {!compact && <Text style={[st.amountColumn, st.feeValue, { color: colors.textPrimary }]}>{money(client.monthly_fee)}</Text>}
        <View style={!compact && st.statusColumn}><Badge label={client.is_active ? 'Active' : 'Inactive'} color={client.is_active ? colors.success : colors.textSecondary} bg={client.is_active ? colors.successDim : colors.background} /></View>
        <View style={[st.chevron, { backgroundColor: expanded ? colors.primaryMuted : colors.background }]}><ChevronDown size={16} color={expanded ? colors.primary : colors.textSecondary} style={{ transform: [{ rotate: expanded ? '180deg' : '0deg' }] }} /></View>
      </MotionPressable>
      {expanded && <MotionSection transitionKey="expanded" style={[st.clientEditor, { borderTopColor: colors.border, backgroundColor: colors.inputBg }]}>
        <Text style={[st.editorHint, { color: colors.textSecondary }]}>{client.kind === 'school' ? 'Configure the school portal, amount due and a courteous reminder. PhonePe checkout is created securely when the admin pays.' : 'The shop owner sees this monthly fee in Medical POS before paying with PhonePe.'}</Text>
        <View style={[st.clientFields, compact && { flexDirection: 'column' }]}>
          <Input containerStyle={compact ? { width: '100%' } : { flex: 1.2, minWidth: 220 }} label="Plan name" value={planName} onChangeText={setPlanName} placeholder={client.kind === 'medical' ? 'Medical POS' : 'NexSyrus School ERP'} />
          <Input containerStyle={compact ? { width: '100%' } : { flex: 0.8, minWidth: 150 }} label="Amount due (₹)" keyboardType="decimal-pad" value={amountDue} onChangeText={setAmountDue} placeholder="0" />
          <Input containerStyle={compact ? { width: '100%' } : { flex: 0.8, minWidth: 160 }} label="Next due date" value={dueDate} onChangeText={setDueDate} placeholder="YYYY-MM-DD" />
        </View>
        <Text style={[st.miniLabel, { color: colors.textSecondary }]}>BILLING CYCLE</Text>
        <View style={st.choiceRow}>{(['monthly', 'quarterly', 'annual', 'custom'] as const).map((value) => <Pressable accessibilityRole="button" key={value} onPress={() => setCycle(value)} style={[st.choiceChip, { borderColor: cycle === value ? colors.primary : colors.border, backgroundColor: cycle === value ? colors.infoDim : 'transparent' }]}><Text style={{ color: cycle === value ? colors.primary : colors.textSecondary, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' }}>{value}</Text></Pressable>)}</View>
        <Text style={[st.miniLabel, { color: colors.textSecondary }]}>SUBSCRIPTION STATUS</Text>
        <View style={st.choiceRow}>{(['trial', 'active', 'past_due', 'paused', 'cancelled'] as const).map((value) => <Pressable accessibilityRole="button" key={value} onPress={() => setStatus(value)} style={[st.choiceChip, { borderColor: status === value ? colors.primary : colors.border, backgroundColor: status === value ? colors.infoDim : 'transparent' }]}><Text style={{ color: status === value ? colors.primary : colors.textSecondary, fontSize: 11, fontWeight: '800', textTransform: 'capitalize' }}>{value.replace('_', ' ')}</Text></Pressable>)}</View>
        <View style={[st.clientFields, compact && { flexDirection: 'column' }]}>
          <Input containerStyle={compact ? { width: '100%' } : { flex: 0.7, minWidth: 150 }} label="Monthly fee (₹)" keyboardType="decimal-pad" value={fee} onChangeText={setFee} placeholder="Set fee" />
          <Input containerStyle={compact ? { width: '100%' } : { flex: 1.3, minWidth: 240 }} label="Secure payment link" autoCapitalize="none" value={link} onChangeText={setLink} placeholder="https://..." />
        </View>
        {client.kind === 'school' && <View style={[st.reminderEditor, { borderColor: colors.border }]}>
          <View style={st.reminderToggleRow}><View style={{ flex: 1 }}><Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800' }}>Show payment reminder</Text><Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 3 }}>Displays a gentle notice on the school admin dashboard and billing portal.</Text></View><Switch value={reminderEnabled} onValueChange={setReminderEnabled} trackColor={{ false: colors.textSecondary, true: colors.primary }} /></View>
          {reminderEnabled && <Input label="Respectful reminder message" value={reminderMessage} onChangeText={setReminderMessage} placeholder="When convenient, please review the subscription amount due. Thank you." multiline />}
        </View>}
        <View style={[st.cardActions, compact && { flexDirection: 'column-reverse' }]}>
          <Pressable accessibilityRole="button" disabled={busy !== null} onPress={save} style={[st.outlineBtn, compact && { width: '100%' }, { borderColor: colors.border, opacity: busy ? 0.6 : 1 }]}>
            <Save size={15} color={colors.textSecondary} /><Text style={{ color: colors.textSecondary, fontWeight: '700' }}>{busy === 'save' ? 'Saving…' : 'Save changes'}</Text>
          </Pressable>
          {client.kind === 'school' && <Pressable accessibilityRole="button" disabled={busy !== null} onPress={send} style={[st.sendBtn, compact && { width: '100%' }, { opacity: busy ? 0.6 : 1 }]}>
            <LinearGradient colors={[colors.primaryFill, colors.primaryFill]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <Send size={15} color="#FFF" /><Text style={{ color: '#FFF', fontWeight: '800' }}>{busy === 'send' ? 'Sending…' : 'Send payment link'}</Text>
          </Pressable>}
        </View>
      </MotionSection>}
    </View>
  );
}

/* ── Supplier config modal ────────────────────────────────────────────────── */
function ConfigModal({
  config,
  onClose,
  onSaved,
}: {
  config: BillingConfig | null;
  onClose: () => void;
  onSaved: (c: BillingConfig) => void;
}) {
  const { colors, reducedMotion } = useTheme();

  const [legalName, setLegalName] = useState(config?.supplier_legal_name ?? '');
  const [gstin, setGstin] = useState(config?.supplier_gstin ?? '');
  const [stateCode, setStateCode] = useState(config?.supplier_state_code ?? '');
  const [address, setAddress] = useState(config?.supplier_address ?? '');
  const [logoUrl, setLogoUrl] = useState(config?.supplier_logo_url ?? '');
  const [prefix, setPrefix] = useState(config?.invoice_prefix ?? 'NEX');
  const [rate, setRate] = useState(String(config?.default_gst_rate ?? '18'));
  const [sac, setSac] = useState(config?.default_sac_code ?? '');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const gstinValid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim());

  // State code is the first 2 digits of the GSTIN — keep it in sync as you type.
  useEffect(() => {
    const g = gstin.trim();
    if (g.length >= 2) setStateCode(g.slice(0, 2));
  }, [gstin]);

  const canSave = !saving && (gstin.trim() === '' || gstinValid);

  const onSave = async () => {
    if (!canSave) return;
    setSaving(true);
    setErr(null);
    try {
      const patch: any = {
        supplier_legal_name: legalName.trim() || null,
        supplier_gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        supplier_state_code: stateCode.trim() || (gstin.trim() ? gstin.trim().slice(0, 2) : null),
        supplier_address: address.trim() || null,
        supplier_logo_url: logoUrl.trim() || null,
        invoice_prefix: prefix.trim() || 'NEX',
        default_gst_rate: rate.trim() ? Number(rate) : null,
        default_sac_code: sac.trim() || null,
      };
      const updated = await billing.updateConfig(patch);
      onSaved(updated);
    } catch (e) {
      const be = billing.toBillingError(e);
      setErr(`${be.message} (${be.code})`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible animationType={reducedMotion ? 'none' : 'fade'} transparent onRequestClose={onClose}>
      <View style={st.modalRoot}>
        <Pressable {...liquidBackdropProps} accessibilityRole="button" style={st.modalBackdrop} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[st.modalSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <View style={[st.modalHead, { borderBottomColor: colors.border }]}>
            <Text style={[st.modalTitle, { color: colors.textPrimary }]}>Supplier / Billing Config</Text>
            <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <X size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
            <Text style={{ color: colors.textTertiary ?? colors.textSecondary, fontSize: 12, marginBottom: 14 }}>
              These details appear on every issued document and drive the CGST/SGST vs IGST split. GSTIN and state code are required before issuing.
            </Text>

            <Input label="Supplier legal name" value={legalName} onChangeText={setLegalName} placeholder="NexSyrus Technologies Pvt Ltd" />
            <Input
              label="Supplier GSTIN"
              required
              autoCapitalize="characters"
              value={gstin}
              onChangeText={(t) => setGstin(t.toUpperCase())}
              placeholder="29ABCDE1234F1Z5"
              error={gstin.length > 0 && !gstinValid ? 'Invalid GSTIN format' : undefined}
            />
            <Input
              label="Supplier state code (2-digit)"
              keyboardType="number-pad"
              maxLength={2}
              value={stateCode}
              onChangeText={setStateCode}
              placeholder="29"
            />
            <Input label="Supplier address" value={address} onChangeText={setAddress} placeholder="Street, City, State, PIN" multiline />
            <Input
              label="Logo URL (optional)"
              autoCapitalize="none"
              value={logoUrl}
              onChangeText={setLogoUrl}
              placeholder="https://… or data:image/png;base64,…  (blank = bundled logo)"
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Input containerStyle={{ flex: 1 }} label="Invoice prefix" autoCapitalize="characters" value={prefix} onChangeText={(t) => setPrefix(t.toUpperCase())} placeholder="NEX" />
              <Input containerStyle={{ flex: 1 }} label="Default GST rate (%)" keyboardType="decimal-pad" value={rate} onChangeText={setRate} placeholder="18" />
            </View>
            <Input label="Default SAC code" value={sac} onChangeText={setSac} placeholder="Confirm with CA before first invoice" />

            {err && <Text style={{ color: brandColors.rose, fontSize: 12, marginTop: 10 }}>{err}</Text>}

            <View style={{ height: 16 }} />
            <PrimaryGradientButton label={saving ? 'Saving…' : 'Save Config'} onPress={onSave} disabled={!canSave} />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/* ── Create modal ─────────────────────────────────────────────────────────── */
function CreateDocumentModal({
  config,
  clients,
  clientsLoading,
  supplierReady,
  onClose,
  onIssued,
}: {
  config: BillingConfig | null;
  clients: BillingClient[];
  clientsLoading: boolean;
  supplierReady: boolean;
  onClose: () => void;
  onIssued: (doc: BillingDocument) => void;
}) {
  const { colors, isDark, reducedMotion } = useTheme();

  const [docType, setDocType] = useState<DocumentType>('receipt');
  const [legalName, setLegalName] = useState('');
  const [address, setAddress] = useState('');
  const [gstin, setGstin] = useState('');
  const [selectedClient, setSelectedClient] = useState<BillingClient | null>(null);
  const [nameFocused, setNameFocused] = useState(false);
  const nameBlurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [gstRate, setGstRate] = useState(String(config?.default_gst_rate ?? '18'));
  const [items, setItems] = useState<LineItemInput[]>([emptyLine()]);

  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [previewErr, setPreviewErr] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [issueErr, setIssueErr] = useState<string | null>(null);
  const [invoiceOptions, setInvoiceOptions] = useState<BillingDocument[]>([]);
  const [settleInvoice, setSettleInvoice] = useState<BillingDocument | null>(null);
  const [invoiceError, setInvoiceError] = useState('');
  useEffect(() => {
    let current = true;
    setInvoiceOptions([]); setInvoiceError('');
    if (docType !== 'receipt' || !legalName.trim()) { setSettleInvoice(null); return; }
    const timer = setTimeout(() => { void billing.outstandingInvoices(legalName.trim()).then(rows => { if (current) setInvoiceOptions(rows); }).catch(() => { if (current) setInvoiceError('Outstanding invoices could not be loaded. Change the customer name to retry.'); }); }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [docType, legalName]);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (config?.default_gst_rate != null) setGstRate(String(config.default_gst_rate));
  }, [config?.default_gst_rate]);

  useEffect(() => () => {
    if (nameBlurTimer.current) clearTimeout(nameBlurTimer.current);
  }, []);

  const gstinValid = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(gstin.trim());

  const nameSuggestions = useMemo(() => {
    const query = legalName.trim().toLowerCase();
    const ranked = query
      ? clients.filter((client) =>
          `${client.name} ${client.code || ''} ${client.cluster_id} ${client.kind}`.toLowerCase().includes(query),
        )
      : clients;
    return ranked.slice(0, 8);
  }, [clients, legalName]);

  const showNameSuggestions = nameFocused && (legalName.trim().length > 0 || clients.length > 0);

  const onLegalNameChange = (value: string) => {
    setLegalName(value); setSettleInvoice(null);
    if (selectedClient && value.trim().toLowerCase() !== selectedClient.name.trim().toLowerCase()) {
      setSelectedClient(null);
    }
  };

  const pickClient = (client: BillingClient) => {
    if (nameBlurTimer.current) clearTimeout(nameBlurTimer.current);
    setSelectedClient(client); setSettleInvoice(null);
    setLegalName(client.name);
    setAddress(client.address || '');
    setNameFocused(false);
  };

  const itemsValid = items.length > 0 && items.every(
    (it) => it.description.trim() && Number(it.quantity) > 0 && Number(it.rate) >= 0,
  );

  const baseValid =
    legalName.trim().length > 0 &&
    address.trim().length > 0 &&
    itemsValid &&
    (docType === 'receipt' || gstinValid);

  const buildInput = useCallback((): IssueDocumentInput => {
    const input: IssueDocumentInput = {
      document_type: docType,
      settles_invoice_id: docType === 'receipt' ? settleInvoice?.id || null : null,
      client: {
        legal_name: legalName.trim(),
        billing_address: address.trim(),
        gstin: gstin.trim() ? gstin.trim().toUpperCase() : null,
        id: selectedClient?.id ?? null,
        kind: selectedClient?.kind ?? null,
        cluster_id: selectedClient?.cluster_id ?? null,
      },
      line_items: items.map((it) => ({
        description: it.description.trim(),
        quantity: Number(it.quantity),
        rate: Number(it.rate),
      })),
    };
    if (docType === 'tax_invoice') input.gst_rate = Number(gstRate);
    if (docType === 'receipt' && settleInvoice) input.client = { legal_name: settleInvoice.client_legal_name, billing_address: settleInvoice.client_billing_address, gstin: settleInvoice.client_gstin, id: settleInvoice.client_id, kind: settleInvoice.client_kind, cluster_id: settleInvoice.client_cluster_id };
    return input;
  }, [docType, legalName, address, gstin, items, gstRate, selectedClient, settleInvoice]);

  // Debounced live preview (server-side computation is the source of truth).
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!baseValid || !supplierReady) {
      setPreview(null);
      return;
    }
    debounceRef.current = setTimeout(() => {
      billing
        .previewDocument(buildInput())
        .then((p) => {
          setPreview(p);
          setPreviewErr(null);
        })
        .catch((err) => {
          const e = billing.toBillingError(err);
          setPreview(null);
          setPreviewErr(e.message);
        });
    }, 450);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [baseValid, supplierReady, buildInput]);

  const updateItem = (idx: number, patch: Partial<LineItemInput>) => {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  };
  const addItem = () => setItems((prev) => [...prev, emptyLine()]);
  const removeItem = (idx: number) => setItems((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));

  const onIssue = async () => {
    if (!baseValid || issuing) return;
    setIssuing(true);
    setIssueErr(null);
    try {
      const doc = await billing.issueDocument(buildInput());
      if (doc.portal_sync_warning) {
        Alert.alert('Receipt issued, portal sync pending', doc.portal_sync_warning);
      }
      onIssued(doc);
    } catch (err) {
      const e = billing.toBillingError(err);
      setIssueErr(`${e.message} (${e.code})`);
    } finally {
      setIssuing(false);
    }
  };

  return (
    <Modal visible animationType={reducedMotion ? 'none' : 'fade'} transparent onRequestClose={onClose}>
      <View style={st.modalRoot}>
        <Pressable {...liquidBackdropProps} accessibilityRole="button" style={st.modalBackdrop} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[st.modalSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
        >
          <View style={[st.modalHead, { borderBottomColor: colors.border }]}>
            <Text style={[st.modalTitle, { color: colors.textPrimary }]}>New Billing Document</Text>
            <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <X size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={{ padding: 18, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={[st.fieldLabel, { color: colors.textSecondary }]}>Document Type</Text>
            <Segmented
              value={docType}
              onChange={(k) => setDocType(k)}
              options={[
                { key: 'tax_invoice', label: 'Tax Invoice' },
                { key: 'receipt', label: 'Receipt' },
              ]}
            />
            <Text style={{ color: colors.textTertiary ?? colors.textSecondary, fontSize: 11, marginTop: 6 }}>
              {docType === 'tax_invoice'
                ? 'Full GST tax invoice — client GSTIN required, CGST/SGST or IGST computed.'
                : 'Plain payment receipt — no GST breakup, GSTIN optional.'}
            </Text>

            <View style={{ height: 18 }} />
            <View style={{ zIndex: 20 }}>
              <Input
                label="Client legal / billing name"
                required
                value={legalName}
                onChangeText={onLegalNameChange}
                placeholder="Search school or medical shop"
                autoCorrect={false}
                autoComplete="off"
                onFocus={() => {
                  if (nameBlurTimer.current) clearTimeout(nameBlurTimer.current);
                  setNameFocused(true);
                }}
                onBlur={() => {
                  if (nameBlurTimer.current) clearTimeout(nameBlurTimer.current);
                  nameBlurTimer.current = setTimeout(() => setNameFocused(false), 180);
                }}
                containerStyle={showNameSuggestions || selectedClient ? { marginBottom: 8 } : undefined}
              />
              {showNameSuggestions && (
                <View
                  style={[
                    st.suggestPanel,
                    {
                      borderColor: colors.border,
                      backgroundColor: isDark ? experienceColors.dark.surface : brandColors.white,
                    },
                  ]}
                >
                  {clientsLoading ? (
                    <View style={st.suggestEmpty}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Loading clients…</Text>
                    </View>
                  ) : nameSuggestions.length === 0 ? (
                    <View style={st.suggestEmpty}>
                      <Text style={{ color: colors.textSecondary, fontSize: 12, textAlign: 'center' }}>
                        No matching clients. You can still enter a custom billing name.
                      </Text>
                    </View>
                  ) : (
                    <ScrollView
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                      style={{ maxHeight: 240 }}
                    >
                    {nameSuggestions.map((client) => {
                      const active =
                        selectedClient?.id === client.id &&
                        selectedClient?.cluster_id === client.cluster_id &&
                        selectedClient?.kind === client.kind;
                      return (
                        <Pressable
                          key={`${client.kind}:${client.cluster_id}:${client.id}`}
                          accessibilityRole="button"
                          onPressIn={() => pickClient(client)}
                          style={({ pressed }) => [
                            st.suggestRow,
                            {
                              backgroundColor: active
                                ? isDark
                                  ? colors.infoDim
                                  : colors.infoDim
                                : pressed
                                  ? isDark
                                    ? 'rgba(255,255,255,0.05)'
                                    : colors.infoDim
                                  : 'transparent',
                            },
                            Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
                          ]}
                        >
                          <View
                            style={[
                              st.suggestAvatar,
                              {
                                backgroundColor:
                                  client.kind === 'medical' ? colors.infoDim : colors.infoDim,
                              },
                            ]}
                          >
                            {client.kind === 'medical' ? (
                              <Stethoscope size={14} color={brandColors.blue} />
                            ) : (
                              <Text style={{ color: brandColors.violet, fontSize: 11, fontWeight: '900' }}>
                                {client.name.slice(0, 2).toUpperCase()}
                              </Text>
                            )}
                          </View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800' }} numberOfLines={1}>
                              {client.name}
                            </Text>
                            <Text style={{ color: colors.textSecondary, fontSize: 11, marginTop: 2 }} numberOfLines={1}>
                              {client.kind === 'medical' ? 'Medical shop' : 'School'}
                              {client.code ? ` · ${client.code}` : ''} · {client.cluster_id}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                    </ScrollView>
                  )}
                </View>
              )}
              {selectedClient ? (
                <Text style={{ color: colors.textTertiary ?? colors.textSecondary, fontSize: 11, marginBottom: 16 }}>
                  Linked to {selectedClient.kind === 'medical' ? 'medical shop' : 'school'} {selectedClient.name}
                  {selectedClient.address ? ' · address filled' : ''}
                </Text>
              ) : null}
            </View>
            <Input label="Billing address" required value={address} onChangeText={setAddress} placeholder="Street, City, State, PIN" multiline />

            {docType === 'tax_invoice' && (
              <Input
                label="Client GSTIN"
                required
                autoCapitalize="characters"
                value={gstin}
                onChangeText={(t) => setGstin(t.toUpperCase())}
                placeholder="29ABCDE1234F1Z5"
                error={gstin.length > 0 && !gstinValid ? 'Invalid GSTIN format' : undefined}
              />
            )}
            {docType === 'receipt' && (
              <Input
                label="Client GSTIN (optional)"
                autoCapitalize="characters"
                value={gstin}
                onChangeText={(t) => setGstin(t.toUpperCase())}
                placeholder="Leave blank if not applicable"
              />
            )}
            {docType === 'receipt' && <View style={{ gap: 10, marginBottom: 16 }}>
              <BooksSelect label="Receipt applies to" value={settleInvoice?.id || ''} options={[{ value: '', label: 'Standalone non-GST sale' }, ...invoiceOptions.map(doc => ({ value: doc.id, label: `${doc.document_number} · ${money(Number(doc.outstanding_amount))} outstanding` }))]} onChange={id => {
                const invoice = invoiceOptions.find(doc => doc.id === id) || null;
                setSettleInvoice(invoice);
                if (invoice) { setAddress(invoice.client_billing_address); setGstin(invoice.client_gstin || ''); setItems([{ description: `Payment for ${invoice.document_number}`, quantity: 1, rate: Number(invoice.outstanding_amount) }]); }
              }} />
              <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 19 }}>{settleInvoice ? 'This receipt settles the selected invoice in Books. Change the amount below for a partial payment.' : 'Choose an existing invoice when collecting its payment. Standalone receipts record new non-GST revenue.'}</Text>
              {!!invoiceError && <Text style={{ color: brandColors.rose, fontSize: 12 }}>{invoiceError}</Text>}
            </View>}
            {docType === 'tax_invoice' && (
              <Input
                label="GST rate (%)"
                keyboardType="decimal-pad"
                value={gstRate}
                onChangeText={setGstRate}
                placeholder="18"
              />
            )}

            <View style={{ height: 8 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[st.fieldLabel, { color: colors.textSecondary, marginBottom: 0 }]}>Line Items</Text>
              <Pressable accessibilityRole="button" onPress={addItem} style={[st.addBtn, { borderColor: colors.primary }]} hitSlop={6}>
                <Plus size={14} color={colors.primary} />
                <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 12 }}>Add</Text>
              </Pressable>
            </View>

            {items.map((it, idx) => (
              <View key={idx} style={[st.itemCard, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.02)' : colors.surface }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '700' }}>Item {idx + 1}</Text>
                  {items.length > 1 && (
                    <Pressable accessibilityLabel="Move down" accessibilityRole="button" onPress={() => removeItem(idx)} hitSlop={8}>
                      <Trash2 size={15} color={brandColors.rose} />
                    </Pressable>
                  )}
                </View>
                <Input label="Description" value={it.description} onChangeText={(t) => updateItem(idx, { description: t })} placeholder="Annual SaaS subscription" />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Input containerStyle={{ flex: 1 }} label="Qty" keyboardType="decimal-pad" value={String(it.quantity)} onChangeText={(t) => updateItem(idx, { quantity: t })} />
                  <Input containerStyle={{ flex: 1.4 }} label="Rate (₹)" keyboardType="decimal-pad" value={String(it.rate)} onChangeText={(t) => updateItem(idx, { rate: t })} placeholder="0.00" />
                </View>
              </View>
            ))}

            {/* Live preview */}
            <View style={{ height: 6 }} />
            <GlassCard>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: 14 }}>Live Preview</Text>
                <RefreshCw size={14} color={colors.textSecondary} />
              </View>
              {!supplierReady ? (
                <Text style={{ color: '#FB923C', fontSize: 12 }}>Configure supplier GSTIN to compute totals.</Text>
              ) : previewErr ? (
                <Text style={{ color: brandColors.rose, fontSize: 12 }}>{previewErr}</Text>
              ) : !preview ? (
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Fill in valid details to see the computed total.</Text>
              ) : (
                <View>
                  <Row label={docType === 'tax_invoice' ? 'Taxable value' : 'Subtotal'} value={money(preview.taxable_value)} />
                  {preview.igst_amount != null && (
                    <Row label={`IGST (${preview.igst_rate}%)`} value={money(preview.igst_amount)} />
                  )}
                  {preview.cgst_amount != null && (
                    <Row label={`CGST (${preview.cgst_rate}%)`} value={money(preview.cgst_amount)} />
                  )}
                  {preview.sgst_amount != null && (
                    <Row label={`SGST (${preview.sgst_rate}%)`} value={money(preview.sgst_amount)} />
                  )}
                  <View style={{ height: 6 }} />
                  <Row label="Total" value={money(preview.total_amount)} strong />
                </View>
              )}
            </GlassCard>

            {issueErr && (
              <Text style={{ color: brandColors.rose, fontSize: 12, marginTop: 12 }}>{issueErr}</Text>
            )}

            <View style={{ height: 16 }} />
            <PrimaryGradientButton
              label={issuing ? 'Issuing…' : 'Issue Document'}
              onPress={onIssue}
              disabled={!baseValid || !supplierReady || issuing}
            />
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

/* ── Detail modal ─────────────────────────────────────────────────────────── */
function DocumentDetailModal({
  document,
  onClose,
  onCancelled,
}: {
  document: BillingDocument;
  onClose: () => void;
  onCancelled: (doc: BillingDocument) => void;
}) {
  const { colors, isDark, reducedMotion } = useTheme();
  const [doc, setDoc] = useState<BillingDocument>(document);
  const [cancelling, setCancelling] = useState(false);
  const [actionErr, setActionErr] = useState<string | null>(null);

  // The list endpoint returns a lightweight column subset (no line_items / tax
  // breakup); hydrate the full record by id when the detail opens.
  useEffect(() => {
    let alive = true;
    billing
      .getDocument(document.id)
      .then((full) => {
        if (alive) setDoc(full);
      })
      .catch((err) => {
        if (alive) {
          const e = billing.toBillingError(err);
          setActionErr(`${e.message} (${e.code})`);
        }
      });
    return () => {
      alive = false;
    };
  }, [document.id]);

  const lineItems = doc.line_items ?? [];
  const issuedDisplay = doc.issued_at ? new Date(doc.issued_at).toLocaleDateString('en-IN') : '—';
  const issuedFullDisplay = doc.issued_at ? new Date(doc.issued_at).toLocaleString('en-IN') : '—';
  const statusMeta = STATUS_META[doc.status];
  const typeMeta = TYPE_META[doc.document_type];

  const openDocument = async () => {
    setActionErr(null);
    try {
      const html = await billing.fetchDocumentHtml(doc.id);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const blob = new Blob([html], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
      } else {
        // Native: no headless print engine bundled — share a text summary.
        await Share.share({
          message: `${doc.document_number} · ${doc.client_legal_name} · ${money(doc.total_amount)}`,
        });
      }
    } catch (err) {
      const e = billing.toBillingError(err);
      setActionErr(`${e.message} (${e.code})`);
    }
  };

  const confirmCancel = () => {
    const run = async () => {
      setCancelling(true);
      setActionErr(null);
      try {
        const updated = await billing.cancelDocument(doc.id);
        if (updated.portal_sync_warning) {
          Alert.alert('Cancelled, portal sync pending', updated.portal_sync_warning);
        }
        setDoc(updated);
        onCancelled(updated);
      } catch (err) {
        const e = billing.toBillingError(err);
        setActionErr(`${e.message} (${e.code})`);
      } finally {
        setCancelling(false);
      }
    };
    if (Platform.OS === 'web') {
      run();
    } else {
      Alert.alert('Cancel document', 'This marks the document cancelled (it is never deleted). Continue?', [
        { text: 'Keep', style: 'cancel' },
        { text: 'Cancel document', style: 'destructive', onPress: run },
      ]);
    }
  };

  return (
    <Modal visible animationType={reducedMotion ? 'none' : 'fade'} transparent onRequestClose={onClose}>
      <View style={st.modalRoot}>
        <Pressable {...liquidBackdropProps} accessibilityRole="button" style={st.modalBackdrop} onPress={onClose} />
        <View style={[st.modalSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={[st.modalHead, { borderBottomColor: colors.border }]}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[st.modalTitle, { color: colors.textPrimary }]} numberOfLines={1}>{doc.document_number}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
                <Badge {...TYPE_META[doc.document_type]} />
                <Badge {...STATUS_META[doc.status]} />
              </View>
            </View>
            <Pressable accessibilityLabel="Close dialog" accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <X size={22} color={colors.textSecondary} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 32 }} showsVerticalScrollIndicator={false}>
            <View style={[st.billHero, { borderColor: colors.border, backgroundColor: colors.primaryMuted }]}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <View style={[st.billIcon, { backgroundColor: typeMeta.bg }]}>
                    <FileText size={18} color={typeMeta.color} />
                  </View>
                  <Text style={[st.billHeroKicker, { color: colors.textSecondary }]}>{typeMeta.label}</Text>
                  <Text style={[st.billHeroTitle, { color: colors.textPrimary }]} numberOfLines={1}>{doc.document_number}</Text>
                </View>
                <Badge {...statusMeta} />
              </View>
              <View style={[st.billHeroTotal, { borderTopColor: colors.border }]}>
                <Text style={[st.billHeroTotalLabel, { color: colors.textSecondary }]}>
                  {doc.status === 'cancelled' ? 'Cancelled total' : doc.document_type === 'tax_invoice' ? 'Amount payable' : 'Amount received'}
                </Text>
                <Text style={[st.billHeroAmount, { color: colors.textPrimary }]}>{money(doc.total_amount)}</Text>
              </View>
            </View>

            <View style={st.detailMetricGrid}>
              <DetailMetric label="Issued" value={issuedDisplay} />
              <DetailMetric label="Financial year" value={doc.financial_year} />
              <DetailMetric label="Supply state" value={doc.place_of_supply_state_code || '—'} />
            </View>

            <View style={[st.partyPanel, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.035)' : colors.surface }]}>
              <Text style={[st.fieldLabel, { color: colors.textSecondary }]}>Billed To</Text>
              <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: 16 }}>{doc.client_legal_name}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 5, lineHeight: 18 }}>{doc.client_billing_address}</Text>
              {doc.client_gstin ? (
                <View style={[st.gstinChip, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#FFFFFF' }]}>
                  <Text style={{ color: colors.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 0.7 }}>GSTIN</Text>
                  <Text style={{ color: colors.textPrimary, fontSize: 12, fontWeight: '800' }}>{doc.client_gstin}</Text>
                </View>
              ) : null}
            </View>

            <View style={{ height: 18 }} />
            <Text style={[st.fieldLabel, { color: colors.textSecondary }]}>Line Items</Text>
            {lineItems.length === 0 ? (
              <View style={[st.lineItemPremium, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.025)' : colors.surface }]}>
                <Text style={{ color: colors.textSecondary, fontSize: 12 }}>Loading line items…</Text>
              </View>
            ) : (
              lineItems.map((li, i) => (
                <View key={i} style={[st.lineItemPremium, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.025)' : colors.surface }]}>
                  <View style={[st.lineItemIndex, { backgroundColor: typeMeta.bg }]}>
                    <Text style={{ color: typeMeta.color, fontWeight: '900', fontSize: 11 }}>{i + 1}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={{ color: colors.textPrimary, fontWeight: '800', fontSize: 13 }} numberOfLines={2}>{li.description}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 4 }}>
                      Qty {li.quantity} × {money(li.rate)}
                    </Text>
                  </View>
                  <Text style={{ color: colors.textPrimary, fontWeight: '900', fontSize: 14 }}>{money(li.amount)}</Text>
                </View>
              ))
            )}

            <View style={{ height: 12 }} />
            <View style={[st.totalPanel, { borderColor: colors.border, backgroundColor: isDark ? 'rgba(255,255,255,0.035)' : '#FFFFFF' }]}>
              <Row label={doc.document_type === 'tax_invoice' ? 'Taxable value' : 'Subtotal'} value={money(doc.taxable_value)} />
              {doc.igst_amount != null && <Row label={`IGST (${doc.igst_rate}%)`} value={money(doc.igst_amount)} />}
              {doc.cgst_amount != null && <Row label={`CGST (${doc.cgst_rate}%)`} value={money(doc.cgst_amount)} />}
              {doc.sgst_amount != null && <Row label={`SGST (${doc.sgst_rate}%)`} value={money(doc.sgst_amount)} />}
              <View style={[st.totalDivider, { backgroundColor: colors.border }]} />
              <Row label="Total" value={money(doc.total_amount)} strong />
            </View>

            <View style={{ height: 8 }} />
            <Text style={{ color: colors.textTertiary ?? colors.textSecondary, fontSize: 11 }}>
              FY {doc.financial_year} · Issued {issuedFullDisplay} · Place of supply {doc.place_of_supply_state_code}
            </Text>

            {actionErr && <Text style={{ color: brandColors.rose, fontSize: 12, marginTop: 12 }}>{actionErr}</Text>}

            <View style={{ height: 18 }} />
            <Pressable accessibilityRole="button" onPress={openDocument} style={[st.outlineBtn, { borderColor: colors.primary }]}>
              <ExternalLink size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontWeight: '700' }}>
                {Platform.OS === 'web' ? 'Open / Print Document' : 'Share Document'}
              </Text>
            </Pressable>

            {doc.status === 'issued' && (
              <Pressable accessibilityRole="button"
                onPress={confirmCancel}
                disabled={cancelling}
                style={[st.outlineBtn, { borderColor: brandColors.rose, marginTop: 10, opacity: cancelling ? 0.5 : 1 }]}
              >
                <Ban size={16} color={brandColors.rose} />
                <Text style={{ color: brandColors.rose, fontWeight: '700' }}>{cancelling ? 'Cancelling…' : 'Cancel Document'}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const st = StyleSheet.create({
  ledger: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  toolbar: { paddingHorizontal: 15, paddingVertical: 13, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  toolbarTitle: { flexGrow: 1, flexShrink: 1, flexBasis: 205, minWidth: 0 },
  sectionHeading: { fontSize: 18, fontWeight: '800', letterSpacing: -0.35 },
  sectionSub: { fontSize: 12, marginTop: 4 },
  documentFilters: { flexGrow: 1, flexShrink: 1, flexBasis: 320, maxWidth: 430, flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  searchShell: { flexGrow: 1, flexShrink: 1, flexBasis: 280, maxWidth: 440, minHeight: 44, borderRadius: 10, borderWidth: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 4, gap: 8 },
  searchInput: { flex: 1, minWidth: 0, minHeight: 42, fontSize: 14 },
  clearSearch: { minHeight: 34, minWidth: 36, justifyContent: 'center', alignItems: 'center' },
  ledgerHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 15, borderTopWidth: 1, minHeight: 37 },
  columnLabel: { fontSize: 11, letterSpacing: 0.4, fontWeight: '700', textTransform: 'uppercase' },
  amountColumn: { width: 142, textAlign: 'right' },
  statusColumn: { width: 106, alignItems: 'center', textAlign: 'center' },
  clientSummary: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 15, paddingVertical: 8 },
  schoolAvatar: { width: 37, height: 37, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  schoolName: { fontSize: 14, fontWeight: '700', letterSpacing: -0.15 },
  feeValue: { fontSize: 14, fontWeight: '800', fontVariant: ['tabular-nums'] },
  chevron: { width: 27, height: 27, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  inlineNotice: { paddingHorizontal: 14, paddingVertical: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 9, borderRadius: 10 },
  loading: { minHeight: 110 },
  clientEditor: { borderTopWidth: 1, padding: 14 },
  editorHint: { fontSize: 11, lineHeight: 16, marginBottom: 8 },
  clientFields: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  miniLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8, marginTop: 12, marginBottom: 7 },
  choiceRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceChip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  reminderEditor: { borderWidth: 1, borderRadius: 16, padding: 12, marginTop: 14, gap: 10 },
  reminderToggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', marginTop: 2 },
  sendBtn: { position: 'relative', overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 13, borderRadius: workspaceUi.controlRadius },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
  badgeText: { fontSize: 10, fontWeight: '800', letterSpacing: 0.3, textTransform: 'uppercase' },
  segWrap: { flexDirection: 'row', borderWidth: 1, borderRadius: 12, padding: 3, gap: 3 },
  segBtn: { flex: 1, paddingVertical: 9, borderRadius: workspaceUi.controlRadius, alignItems: 'center', justifyContent: 'center' },
  segText: { fontSize: 12, fontWeight: '700' },
  kvRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 },
  kvLabel: { fontSize: 13 },
  kvValue: { fontSize: 14 },
  detailMetricGrid: { flexDirection: 'row', gap: 10, marginTop: 12 },
  detailMetric: { flex: 1, borderWidth: 1, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 10, minWidth: 0 },
  detailMetricLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  detailMetricValue: { fontSize: 12, fontWeight: '800' },
  docRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderTopWidth: 1 },
  docNumber: { fontSize: 14, fontWeight: '800', letterSpacing: -0.2 },
  docAmount: { fontSize: 15, fontWeight: '900', letterSpacing: -0.3 },
  billHero: { borderWidth: 1, borderRadius: 22, padding: 16, overflow: 'hidden' },
  billIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  billHeroKicker: { fontSize: 10, fontWeight: '900', letterSpacing: 1.1, textTransform: 'uppercase' },
  billHeroTitle: { fontSize: 19, fontWeight: '900', letterSpacing: -0.45, marginTop: 3 },
  billHeroTotal: { borderTopWidth: 1, marginTop: 16, paddingTop: 14, alignItems: 'flex-end' },
  billHeroTotalLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1, textTransform: 'uppercase' },
  billHeroAmount: { fontSize: 28, fontWeight: '900', letterSpacing: -0.8, marginTop: 3 },
  partyPanel: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: workspaceUi.cardPadding, marginTop: 14 },
  gstinChip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, marginTop: 12 },
  lineItemPremium: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 16, padding: 12, marginBottom: 9 },
  lineItemIndex: { width: 28, height: 28, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  totalPanel: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: 14 },
  totalDivider: { height: 1, marginVertical: 8 },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.55)' },
  modalSheet: {
    maxHeight: '92%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    ...(Platform.OS === 'web'
      ? ({ maxWidth: 560, width: '100%', alignSelf: 'center' } as any)
      : {}),
  },
  modalHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 18,
    borderBottomWidth: 1,
  },
  modalTitle: { fontSize: workspaceUi.sectionTitle.fontSize, fontWeight: workspaceUi.sectionTitle.fontWeight, letterSpacing: -0.3 },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  suggestPanel: {
    borderWidth: 1,
    borderRadius: workspaceUi.cardRadius,
    overflow: 'hidden',
    marginBottom: 16,
    maxHeight: 260,
  },
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(148,163,184,0.22)',
  },
  suggestAvatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestEmpty: {
    paddingHorizontal: 14,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: workspaceUi.controlRadius,
    borderWidth: 1,
  },
  itemCard: { borderWidth: 1, borderRadius: workspaceUi.cardRadius, padding: 12, marginBottom: 10, gap: 2 },
  outlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    borderRadius: workspaceUi.controlRadius,
    borderWidth: 1.5,
  },
});
