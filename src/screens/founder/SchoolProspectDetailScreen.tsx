import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, School } from 'lucide-react-native';
import { salesFilledProps, SalesBadge, SalesHero, SalesPanel, salesStyles, useSalesLayout } from '../sales/salesUi';
import { Button } from '../../components/ui/Button';
import { useTheme } from '../../contexts/ThemeContext';
import { crmService } from '../../services/crmService';
import { GlassCard, bottomTabPad } from './founderUi';

export default function SchoolProspectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const accountId = Array.isArray(id) ? id[0] : id;
  const router = useRouter();
  const { colors } = useTheme();
  const { palette } = useSalesLayout();
  const [bundle, setBundle] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!accountId) return;
    try {
      setBundle(await crmService.getProspect(accountId));
      setError(null);
    } catch (err: any) {
      setError(err?.response?.data?.error || 'This school is not in your scope.');
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  React.useEffect(() => { load(); }, [load]);

  const account = bundle?.account;
  return (
    <ScrollView style={{ backgroundColor: palette.canvas }} contentContainerStyle={{ padding: 16, paddingBottom: bottomTabPad, gap: 16 }}>
        <Button title="Back to prospects" variant="ghost" size="sm" style={{ alignSelf: 'flex-start' }}
          leftIcon={<ArrowLeft size={16} color={palette.action} />}
          onPress={() => router.canGoBack() ? router.back() : router.replace('/(app)/console/school-prospects')} />
        <SalesHero title={account?.name || 'School prospect'} icon={School} subtitle="Profile, decision-makers, and pipeline">
          {!!account && <View style={styles.actions}>
            <SalesBadge label={account.lifecycle_stage || 'Prospect'} tone="blue" />
            <SalesBadge label={bundle.profile_channel === 'no_contact_channel' ? 'No contact channel' : 'Contact on file'}
              tone={bundle.profile_channel === 'no_contact_channel' ? 'honey' : 'mint'} />
          </View>}
        </SalesHero>
        {loading ? <ActivityIndicator color={colors.primary} /> : null}
        {error ? <GlassCard variant="lightweight"><Text accessibilityRole="alert" style={{ color: colors.error }}>{error}</Text></GlassCard> : null}
        {notice ? <GlassCard variant="lightweight"><Text style={{ color: colors.success }}>{notice}</Text></GlassCard> : null}
        {account ? (
          <>
            <SalesPanel title="School profile" tone="blue">
              <Text style={{ color: palette.ink }}>{account.account_type} · {bundle.pipeline === 'not_in_pipeline' ? 'Prospect directory' : 'In the sales pipeline'}</Text>
              <Text style={{ color: palette.muted }}>UDISE {account.udise_code || 'unavailable'} · version {account.row_version}</Text>
              {account.external_client_id ? <SalesBadge label={`Linked tenant ${account.cluster_id} / ${account.external_client_id}`} tone="mint" /> : null}
            </SalesPanel>
            <SalesPanel title="Decision-makers and contacts">
            {(bundle.contacts || []).map((contact: any) => (
              <View key={contact.id} style={[styles.contact, { borderColor: colors.glassBorder, backgroundColor: colors.glassLightweight }]}>
                <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>{contact.full_name || 'Name unknown'}</Text>
                <Text style={{ color: colors.textSecondary }}>{contact.role_title || contact.role_code || 'Role not set'}{contact.is_decision_maker ? ' · Decision maker' : ''}{contact.is_primary ? ' · Primary contact' : ''}</Text>
                <Text style={{ color: colors.textTertiary }}>{contact.phone || 'No phone'} · {contact.email || 'No email'}{contact.do_not_contact ? ' · Do not contact' : ''}</Text>
              </View>
            ))}
            {!bundle.contacts?.length ? <GlassCard variant="lightweight"><Text style={{ color: colors.textSecondary }}>No person has been added. A follow-up task can still be created once it has an owner and a due date.</Text></GlassCard> : null}
            </SalesPanel>
            <SalesPanel title="Linked enquiries" tone="lavender">
            <View style={styles.actions}>
              <Button title="Capture feedback" variant="secondary" style={{ marginBottom: 8 }} onPress={() => router.push(`/(app)/console/field-feedback?capture=1&source_type=account&source_id=${account.id}&account_id=${account.id}&customer_label=${encodeURIComponent(account.name || '')}&context_kind=visit` as never)} />
              <Button {...salesFilledProps} title="Create enquiry" style={salesStyles.heroButton} onPress={async () => {
                try {
                  await crmService.linkProspectEnquiry(account.id, {});
                  setNotice('Enquiry linked.');
                  await load();
                } catch (err: any) {
                  setError(err?.response?.data?.error || 'Enquiry was not created.');
                }
              }} />
            </View>
            {(bundle.enquiries || []).map((enquiry: any) => (
              <Pressable
                key={enquiry.id}
                accessibilityRole="button"
                accessibilityLabel={`Open enquiry ${enquiry.name || enquiry.pipeline_stage_code || ''}`}
                onPress={() => router.push(`/(app)/console/lead/${enquiry.id}` as never)}
                style={({ pressed }) => [styles.contact, { borderColor: colors.glassBorder, opacity: pressed ? 0.84 : 1, minHeight: 44 }]}
              >
                <Text style={{ color: colors.textPrimary }}>{enquiry.name || 'Enquiry'} · {enquiry.pipeline_stage_code} · {enquiry.outcome}</Text>
              </Pressable>
            ))}
            {bundle.restricted_enquiries ? <Text style={{ color: colors.textSecondary }}>Some linked enquiries belong to another owner and are hidden.</Text> : null}
            </SalesPanel>
          </>
        ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  contact: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 16, padding: 14, marginBottom: 8, gap: 4 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
