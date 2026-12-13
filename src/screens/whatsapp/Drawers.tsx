import React, { useEffect, useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { failure, formatTime, Lead, Message, Settings, whatsapp } from '../../api/whatsapp';
import { Drawer } from '../../components/ui/Drawer';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Skeleton } from '../../components/ui/Skeleton';
import { Copy } from '../territory/territoryUi';
import { SalesBadge, SalesHeading, useSalesLayout } from '../sales/salesUi';
import { styles as s } from './styles';

export function SettingsDrawer({
  initial,
  timezone,
  close,
  saved,
}: {
  initial: Settings;
  timezone: string;
  close: () => void;
  saved: (settings: Settings) => void;
}) {
  const [form, setForm] = useState(initial);
  const [keywords, setKeywords] = useState(initial.keywords.join(', '));
  const [first, setFirst] = useState(String(initial.followup_1_delay_hours));
  const [second, setSecond] = useState(String(initial.followup_2_delay_hours));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    setBusy(true);
    setError('');
    try {
      const values = await whatsapp.save({
        ...form,
        keywords: keywords
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
        brochure_file_url: form.brochure_file_url?.trim() || null,
        followup_1_delay_hours: Number(first),
        followup_2_delay_hours: Number(second),
      });
      saved(values);
    } catch (err) {
      setError(failure(err));
    } finally {
      setBusy(false);
    }
  }
  function field(key: keyof Settings, label: string, multiline = false) {
    return (
      <Input
        label={label}
        value={String(form[key] ?? '')}
        multiline={multiline}
        autoCapitalize={key === 'brochure_file_url' ? 'none' : 'sentences'}
        containerStyle={multiline ? undefined : s.field}
        style={multiline ? s.multiline : undefined}
        onChangeText={(value) => setForm((previous) => ({ ...previous, [key]: value }))}
      />
    );
  }
  return (
    <Drawer visible width={600} onClose={close} title="Automation settings">
      <View style={s.stack}>
        <SalesHeading
          title="Automated messages"
          description={form.enabled ? 'Welcome and follow-ups enabled' : 'All automated sends paused'}
          action={
            <Switch
              accessibilityLabel="Automated messages"
              value={form.enabled}
              onValueChange={(enabled) => setForm((previous) => ({ ...previous, enabled }))}
            />
          }
        />
        <Input label="Keywords, separated by commas" value={keywords} onChangeText={setKeywords} />
        {field('welcome_message', 'Welcome message', true)}
        {field('brochure_file_url', 'Brochure PDF link (optional)')}
        <Copy>Use a direct, public HTTPS link. The PDF must be 8 MB or smaller.</Copy>
        <SalesHeading title="Follow-up hours" description={timezone + '  ·  24-hour clock'} />
        <View style={s.row}>
          {field('business_hours_start', 'Start (HH:MM)')}
          {field('business_hours_end', 'End (HH:MM)')}
        </View>
        <Input label="Hours after first contact" keyboardType="number-pad" value={first} onChangeText={setFirst} />
        {field('followup_1_message', 'First follow-up', true)}
        <Input
          label="Hours after first follow-up"
          keyboardType="number-pad"
          value={second}
          onChangeText={setSecond}
        />
        {field('followup_2_message', 'Second follow-up', true)}
        {error ? <Copy tone="error">{error}</Copy> : null}
        <Button title="Save settings" loading={busy} onPress={save} />
        <Button title="Cancel" variant="ghost" onPress={close} disabled={busy} />
      </View>
    </Drawer>
  );
}

const sender = { client: 'Client', human: 'Team', bot: 'Bot' } as const;
function Bubble({ item, timezone }: { item: Message; timezone: string }) {
  const { palette } = useSalesLayout();
  const incoming = item.direction === 'inbound';
  return (
    <View
      style={[
        s.bubble,
        {
          alignSelf: incoming ? 'flex-start' : 'flex-end',
          backgroundColor: incoming ? palette.surface : palette.inset,
          borderColor: palette.line,
        },
      ]}
    >
      <View style={s.row}>
        <SalesBadge
          tone={incoming ? 'blue' : item.sender_type === 'human' ? 'mint' : 'lavender'}
          label={sender[item.sender_type]}
        />
        <Text style={[s.caption, { color: palette.muted }]}>{formatTime(item.created_at, timezone)}</Text>
      </View>
      {item.message_type === 'document' && <Copy>Document</Copy>}
      <Text selectable style={[s.body, { color: palette.ink }]}>
        {item.body}
      </Text>
      {item.delivery_state !== 'recorded' && (
        <Copy tone="warning">Delivery unconfirmed. Check the phone before resuming.</Copy>
      )}
    </View>
  );
}

export function ChatDrawer({ lead, timezone, close }: { lead: Lead; timezone: string; close: () => void }) {
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [data, setData] = useState<{ messages: Message[]; more: boolean }>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    setData(undefined);
    setError('');
    whatsapp
      .messages(lead.id, page)
      .then((value) => {
        if (live) setData(value);
      })
      .catch((err) => {
        if (live) setError(failure(err));
      });
    return () => {
      live = false;
    };
  }, [lead.id, page, reload]);
  return (
    <Drawer visible width={540} title={lead.client_name} onClose={close}>
      <View style={s.stack}>
        <View style={s.spread}>
          <Copy>
            {lead.phone ? '+' + lead.phone : lead.chat_id} · {timezone}
          </Copy>
          <Button size="sm" variant="ghost" title="Refresh chat" onPress={() => setReload((n) => n + 1)} />
        </View>
        {error ? (
          <Copy tone="error">{error}</Copy>
        ) : !data ? (
          <Skeleton height={100} />
        ) : (
          <>
            {data.more && (
              <Button variant="outline" title="Older messages" onPress={() => setPage((n) => n + 1)} />
            )}
            {!data.messages.length && <Copy>No messages recorded.</Copy>}
            {data.messages.map((item) => (
              <Bubble key={item.id} item={item} timezone={timezone} />
            ))}
            {page > 1 && <Button variant="outline" title="Newer messages" onPress={() => setPage((n) => n - 1)} />}
          </>
        )}
      </View>
    </Drawer>
  );
}
