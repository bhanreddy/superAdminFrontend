import React, { memo, useCallback, useState } from 'react';
import { FlatList, Image, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MessagesSquare, ShieldCheck, Smartphone } from 'lucide-react-native';
import { failure, formatTime, Lead, LeadAction, Session, Settings, whatsapp } from '../../api/whatsapp';
import { Button } from '../../components/ui/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { getCardTone } from '../../constants/experienceColors';
import { SalesBadge, SalesHero, SalesPanel, useSalesLayout } from '../sales/salesUi';
import { Choice, Copy } from '../territory/territoryUi';
import { SettingsDrawer, ChatDrawer } from './Drawers';
import { styles as s } from './styles';

const sessionLabels = {
  connected: 'Connected',
  connecting: 'Connecting',
  disconnected: 'Disconnected',
  qr_ready: 'Scan QR code',
  logged_out: 'Logged out',
};
const statusLabels = {
  new: 'New',
  replied: 'Replied',
  qualified: 'Qualified',
  completed: 'Completed',
  stopped: 'Stopped',
};
const filters = [['', 'All'], ...Object.entries(statusLabels)] as [string, string][];
const keyFor = (lead: Lead) => lead.id;

function Connection({ session, refresh }: { session: Session; refresh: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { palette, isDark } = useSalesLayout();
  const warning = getCardTone('honey', isDark);
  const online = session.status === 'connected';
  const pair = session.status === 'qr_ready' || session.status === 'connecting';
  async function change(disconnect: boolean) {
    setBusy(true);
    setError('');
    try {
      await (disconnect ? whatsapp.logout() : whatsapp.connect());
      setConfirm(false);
      refresh();
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }
  return (
    <SalesPanel
      title="WhatsApp Business"
      action={
        <SalesBadge label={sessionLabels[session.status]} tone={online ? 'mint' : pair ? 'lavender' : 'slate'} />
      }
    >
      {session.testMode && (
        <View style={[s.banner, { backgroundColor: warning.surface }]}>
          <ShieldCheck size={22} color={warning.accent} />
          <Text style={[s.body, s.cell, { color: warning.accent }]}>
            <Text style={s.name}>Test mode is on. </Text>
            {session.allowlistCount
              ? 'Only allowlisted numbers can receive automated messages.'
              : 'The allowlist is empty. All automated messages are blocked.'}
          </Text>
        </View>
      )}
      {!session.automationEnabled && (
        <Copy tone="warning">Automated sends are disabled in the server configuration.</Copy>
      )}
      {!session.configured && <Copy tone="error">The server is missing its WhatsApp configuration.</Copy>}
      <View style={s.spread}>
        <View style={s.row}>
          <Smartphone color={palette.action} size={22} />
          <View style={[s.group, { flexShrink: 1 }]}>
            <Copy tone="strong">
              {online
                ? session.connectedPhone
                  ? '+' + session.connectedPhone
                  : 'Phone linked'
                : pair
                ? 'Open WhatsApp Business → Linked devices → Link a device.'
                : 'Link your business phone to start receiving enquiries.'}
            </Copy>
            {session.lastConnectedAt && (
              <Copy>Last connected {formatTime(session.lastConnectedAt, session.timezone)}</Copy>
            )}
          </View>
        </View>
        {!online && !pair && (
          <Button
            title="Connect / Show QR"
            disabled={!session.configured}
            loading={busy}
            onPress={() => change(false)}
          />
        )}
        {(online || pair) && !confirm && (
          <Button variant="outline" title="Disconnect / Logout" onPress={() => setConfirm(true)} />
        )}
      </View>
      {session.status === 'qr_ready' && session.qrDataUrl && (
        <Image
          accessibilityLabel="Scan this QR code with WhatsApp Business"
          resizeMode="contain"
          style={s.qr}
          source={{ uri: session.qrDataUrl }}
        />
      )}
      {confirm && (
        <View style={s.stack}>
          <Copy>
            Disconnect this device and delete its saved session keys? You will need to scan a new QR code.
          </Copy>
          <View style={s.row}>
            <Button variant="danger" title="Confirm logout" loading={busy} onPress={() => change(true)} />
            <Button variant="ghost" title="Cancel" onPress={() => setConfirm(false)} />
          </View>
        </View>
      )}
      {error ? <Copy tone="error">{error}</Copy> : null}
    </SalesPanel>
  );
}

type RowProps = {
  lead: Lead;
  timezone: string;
  busy: boolean;
  open: (lead: Lead) => void;
  update: (id: string, action: LeadAction) => void;
};
const LeadRow = memo(function LeadRow({ lead, timezone, busy, open, update }: RowProps) {
  const { wide, palette } = useSalesLayout();
  const paused = lead.automation_paused && lead.status === 'new';
  const next = paused ? 'Paused' : formatTime(lead.next_followup_at, timezone);
  const action = paused ? 'Resume' : 'Pause';
  return (
    <View style={[s.line, wide && s.columns, { borderColor: palette.line, backgroundColor: palette.surface }]}>
      <View style={wide ? s.contact : s.group}>
        <Text selectable style={[s.name, { color: palette.ink }]}>
          {lead.client_name}
        </Text>
        <Text selectable style={[s.caption, { color: palette.muted }]}>
          {lead.phone ? '+' + lead.phone : lead.chat_id}
        </Text>
        {lead.phone && lead.chat_id.endsWith('@lid') && (
          <Text selectable style={[s.caption, { color: palette.muted }]}>
            {lead.chat_id}
          </Text>
        )}
      </View>
      <View style={wide ? s.cell : s.row}>
        <SalesBadge
          label={statusLabels[lead.status]}
          tone={lead.status === 'qualified' ? 'mint' : lead.status === 'new' ? 'blue' : 'slate'}
        />
        <Copy>{lead.keyword_matched}</Copy>
      </View>
      <View style={wide ? s.cell : s.row}>
        <Copy tone="strong">{lead.followup_step} of 2 sent</Copy>
        <Copy>
          {!wide && lead.next_followup_at ? 'Next ' : ''}
          {next}
        </Copy>
      </View>
      <View style={wide ? s.actions : s.row}>
        <Button title="View chat" size="sm" variant="outline" onPress={() => open(lead)} />
        {lead.status === 'new' && (
          <Button
            title={action}
            accessibilityLabel={action + ' automation'}
            size="sm"
            disabled={busy}
            variant="ghost"
            onPress={() => update(lead.id, paused ? 'resume' : 'pause')}
          />
        )}
        {lead.status !== 'qualified' && (
          <Button
            title="Qualify"
            accessibilityLabel="Mark qualified"
            size="sm"
            disabled={busy}
            variant="secondary"
            onPress={() => update(lead.id, 'qualify')}
          />
        )}
      </View>
    </View>
  );
});

export default function WhatsAppScreen() {
  const { wide, compact, palette } = useSalesLayout();
  const [session, setSession] = useState<Session>();
  const [settings, setSettings] = useState<Settings>();
  const [editing, setEditing] = useState(false);
  const [chat, setChat] = useState<Lead>();
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('');
  const [keyword, setKeyword] = useState('');
  const [data, setData] = useState<Awaited<ReturnType<typeof whatsapp.leads>>>();
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((n) => n + 1), []);
  const timezone = session?.timezone || 'Asia/Kolkata';

  useFocusEffect(
    useCallback(() => {
      let live = true;
      let timer: ReturnType<typeof setTimeout>;
      async function poll() {
        let ms = 4000;
        try {
          const next = await whatsapp.session();
          if (!live) return;
          setSession(next);
          setConnectionError('');
          if (next.status === 'connected') ms = 15000;
          if (next.status === 'connecting' || next.status === 'qr_ready') ms = 2000;
        } catch (err) {
          if (live) {
            setSession(undefined);
            setConnectionError(failure(err));
          }
        }
        if (live) timer = setTimeout(poll, ms);
      }
      void poll();
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [version])
  );

  useFocusEffect(
    useCallback(() => {
      let live = true;
      setError('');
      setData(undefined);
      Promise.all([whatsapp.settings(), whatsapp.leads(status, keyword, page)])
        .then(([values, list]) => {
          if (!live) return;
          setSettings(values);
          setData(list);
        })
        .catch((err) => {
          if (live) setError(failure(err));
        });
      return () => {
        live = false;
      };
    }, [status, keyword, page, version])
  );

  const update = useCallback(
    async (id: string, action: LeadAction) => {
      setBusy(id);
      setNotice('');
      try {
        await whatsapp.update(id, action);
        setNotice(
          action === 'qualify'
            ? 'Lead qualified. Follow-ups stopped.'
            : action === 'pause'
            ? 'Follow-ups paused.'
            : 'Follow-ups resumed.'
        );
        refresh();
      } catch (err) {
        setError(failure(err));
      } finally {
        setBusy('');
      }
    },
    [refresh]
  );

  const renderItem = useCallback(
    ({ item }: { item: Lead }) => (
      <LeadRow lead={item} busy={busy === item.id} timezone={timezone} open={setChat} update={update} />
    ),
    [busy, timezone, update]
  );
  const keywords = Array.from(new Set([...(settings?.keywords || []), ...(data?.keywords || [])]));
  const enabled = settings?.enabled && session?.automationEnabled;
  return (
    <View style={{ flex: 1, backgroundColor: palette.canvas }}>
      <FlatList
        data={data?.leads || []}
        keyExtractor={keyFor}
        renderItem={renderItem}
        initialNumToRender={8}
        contentContainerStyle={[s.page, compact && s.phone]}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={s.stack}>
            <SalesHero
              context="Sales & relationships"
              title="WhatsApp Automation"
              icon={MessagesSquare}
              subtitle={
                settings && session
                  ? enabled
                    ? `Follow-ups run from ${settings.business_hours_start} to ${settings.business_hours_end} · ${timezone}`
                    : 'Automated messages are off.'
                  : undefined
              }
              action={settings ? { label: 'Automation settings', onPress: () => setEditing(true) } : undefined}
            />
            {connectionError ? (
              <Copy tone="error">{connectionError}</Copy>
            ) : session ? (
              <Connection session={session} refresh={refresh} />
            ) : (
              <Skeleton height={144} />
            )}
            <SalesPanel
              title="Leads & follow-ups"
              description={timezone}
              action={<Button variant="outline" size="sm" title="Refresh" onPress={refresh} />}
            >
              <View style={s.row}>
                <Text style={[s.label, { color: palette.muted }]}>Status</Text>
                <Choice
                  items={filters}
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    setPage(1);
                  }}
                />
              </View>
              <View style={s.row}>
                <Text style={[s.label, { color: palette.muted }]}>Keyword</Text>
                <Choice<string>
                  items={[['', 'All keywords'], ...keywords.map((k) => [k, k] as const)]}
                  value={keyword}
                  onChange={(v) => {
                    setKeyword(v);
                    setPage(1);
                  }}
                />
              </View>
              {error ? <Copy tone="error">{error}</Copy> : !!notice && <Copy tone="success">{notice}</Copy>}
            </SalesPanel>
            {wide && !!data?.leads.length && (
              <View style={[s.line, s.columns, { borderColor: palette.line }]}>
                <View style={s.contact}>
                  <Copy>Client / contact</Copy>
                </View>
                <View style={s.cell}>
                  <Copy>Status / keyword</Copy>
                </View>
                <View style={s.cell}>
                  <Copy>Step / next follow-up</Copy>
                </View>
                <View style={s.actions}>
                  <Copy>Actions</Copy>
                </View>
              </View>
            )}
          </View>
        }
        ListEmptyComponent={
          error ? null : !data ? (
            <Skeleton height={100} />
          ) : (
            <View style={s.empty}>
              <MessagesSquare color={palette.action} size={30} />
              <Copy tone="strong">
                {status || keyword || page > 1 ? 'No leads on this page.' : 'No WhatsApp leads yet.'}
              </Copy>
              {status || keyword || page > 1 ? (
                <Button
                  title="Show all leads"
                  variant="outline"
                  onPress={() => {
                    setPage(1);
                    setStatus('');
                    setKeyword('');
                  }}
                />
              ) : (
                <Copy>New conversations appear here when a message matches a keyword.</Copy>
              )}
            </View>
          )
        }
        ListFooterComponent={
          page > 1 || data?.more ? (
            <View style={[s.spread, s.foot]}>
              <Button
                variant="outline"
                disabled={page <= 1}
                title="Previous"
                onPress={() => setPage((n) => n - 1)}
              />
              <Copy>Page {page}</Copy>
              <Button
                variant="outline"
                disabled={!data?.more}
                title="Next"
                onPress={() => setPage((n) => n + 1)}
              />
            </View>
          ) : null
        }
      />
      {chat && <ChatDrawer lead={chat} timezone={timezone} close={() => setChat(undefined)} />}
      {editing && settings && (
        <SettingsDrawer
          initial={settings}
          timezone={timezone}
          close={() => setEditing(false)}
          saved={(values) => {
            setSettings(values);
            setEditing(false);
            setNotice('Automation settings saved.');
            refresh();
          }}
        />
      )}
    </View>
  );
}
