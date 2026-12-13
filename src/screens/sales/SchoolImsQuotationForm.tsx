import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { ArrowLeft, Download } from 'lucide-react-native';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { borderRadius, theme } from '../../constants/theme';
import { useSalesLayout } from './salesUi';
import type { SchoolImsEstimate, SchoolImsPlan } from './schoolImsPricing';
import type { QuotationDetails } from './schoolImsQuotation';

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('en-IN');

export function SchoolImsQuotationForm({ plan, estimate, details, onChange, onBack }: {
  plan: SchoolImsPlan;
  estimate: SchoolImsEstimate;
  details: QuotationDetails;
  onChange: (details: QuotationDetails) => void;
  onBack: () => void;
}) {
  const { palette } = useSalesLayout();
  const { width } = useWindowDimensions();
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const downloading = useRef(false);
  const school = details.school.trim();
  const repName = details.repName.trim();
  const email = details.email.trim();
  const phone = details.phone.trim();
  const schoolError = school ? undefined : 'Enter the school name.';
  const nameError = repName ? undefined : 'Enter the representative’s name.';
  const emailError = !email && !phone ? 'Enter an email address or phone number.'
    : email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? 'Enter a valid email address.' : undefined;
  const phoneValid = /^\+?[\d ().-]+(?:\s*(?:x|ext\.?)\s*\d+)?$/i.test(phone) && phone.replace(/\D/g, '').length >= 7;
  const phoneError = phone && !phoneValid ? 'Enter a valid phone number.' : undefined;

  const update = (field: keyof QuotationDetails) => (value: string) => {
    onChange({ ...details, [field]: value });
    setNotice('');
  };
  const download = async () => {
    if (downloading.current) return;
    setAttempted(true);
    setNotice('');
    if (schoolError || nameError || emailError || phoneError) return;
    downloading.current = true;
    setBusy(true);
    try {
      const { downloadSchoolImsQuotation } = await import('./schoolImsQuotationExport');
      await downloadSchoolImsQuotation({ school, repName, phone, email, plan, estimate, issuedOn: new Date() });
      setNotice(Platform.OS === 'web' ? 'Quotation download started.' : 'Quotation PDF prepared.');
    } catch {
      setNotice('Couldn’t export the quotation. Try again.');
    } finally {
      downloading.current = false;
      setBusy(false);
    }
  };

  const wide = width >= 640;
  return <>
    <View style={[styles.summary, { backgroundColor: palette.inset, borderColor: palette.line }]}>
      <View style={styles.summaryCopy}>
        <Text style={[styles.sectionLabel, { color: palette.ink }]}>{plan} plan</Text>
        <Text style={[styles.detail, { color: palette.muted }]}>
          {number.format(estimate.students)} students · {inr.format(estimate.rate)} per student per month
        </Text>
      </View>
      <Text style={[styles.total, { color: palette.action }]}>{inr.format(estimate.monthly)} / month</Text>
    </View>
    <View style={[styles.form, { backgroundColor: palette.surface, borderColor: palette.line }]}>
      <Input label="School name" required value={details.school} onChangeText={update('school')}
        maxLength={150} placeholder="Enter the school’s name" autoCapitalize="words" editable={!busy}
        error={attempted ? schoolError : undefined} containerStyle={styles.field} />
      <Text accessibilityRole="header" style={[styles.sectionLabel, { color: palette.ink }]}>Sales representative</Text>
      <Text style={[styles.detail, { color: palette.muted }]}>Include an email address or phone number the school can use.</Text>
      <Input label="Representative name" required value={details.repName} onChangeText={update('repName')}
        maxLength={100} autoCapitalize="words" editable={!busy}
        error={attempted ? nameError : undefined} containerStyle={styles.field} />
      <View style={[styles.contactFields, wide && styles.contactRow]}>
        <Input label="Email address" value={details.email} onChangeText={update('email')}
          inputMode="email" autoCapitalize="none" autoCorrect={false} maxLength={254} editable={!busy}
          error={attempted ? emailError : undefined} containerStyle={wide ? styles.contactFieldWide : styles.field} />
        <Input label="Phone number" value={details.phone} onChangeText={update('phone')}
          inputMode="tel" maxLength={40} editable={!busy}
          error={attempted ? phoneError : undefined} containerStyle={wide ? styles.contactFieldWide : styles.field} />
      </View>
    </View>
    <View style={[styles.actions, wide && styles.actionsRow]}>
      <Button title={Platform.OS === 'web' ? 'Download quotation PDF' : 'Save or share PDF'} size="sm"
        loading={busy} onPress={download} rightIcon={<Download size={16} color="#FFFFFF" />} />
      <Button title="Back to pricing" size="sm" variant="outline" disabled={busy} onPress={onBack}
        leftIcon={<ArrowLeft size={16} color={palette.action} />} />
    </View>
    {!!notice && <Text accessibilityLiveRegion="polite" style={[styles.detail, { color: palette.ink }]}>{notice}</Text>}
  </>;
}

const styles = StyleSheet.create({
  summary: { borderWidth: 1, borderRadius: borderRadius.lg, padding: 13, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  summaryCopy: { flexGrow: 1, gap: 2 },
  sectionLabel: { ...theme.typography.label, fontWeight: '800' },
  detail: { ...theme.typography.caption, lineHeight: 18 },
  total: { ...theme.typography.label, fontWeight: '800', fontVariant: ['tabular-nums'] },
  form: { padding: 14, gap: 10, borderWidth: 1, borderRadius: borderRadius.lg },
  field: { marginBottom: 0, minWidth: 0 },
  contactFields: { gap: 10 },
  contactRow: { flexDirection: 'row' },
  contactFieldWide: { marginBottom: 0, minWidth: 0, flex: 1 },
  actions: { gap: 8 },
  actionsRow: { flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'space-between' },
});
