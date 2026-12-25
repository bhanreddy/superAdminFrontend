import React from 'react';
import { Text, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { FinanceHeader, FinanceScroll } from '../finance/FinanceUi';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import { Notice, Panel, ui } from './BooksUi';
import { useFingerprint } from '../../contexts/FingerprintContext';
import { FingerprintSettings } from '../../components/auth/FingerprintSecurity';
import { ChangePasswordForm } from '../../components/auth/ChangePasswordForm';

export default function BooksAccountScreen() {
  const { user, role, mustChangePassword } = useAuth();
  const { colors } = useTheme();
  const { supported: fingerprintSupported } = useFingerprint();
  if (role !== 'CA' && role !== 'CA_LEAD') return <FinanceScroll>
    <FinanceHeader title="CA account" icon={ShieldCheck} />
    <Notice text="Manage accountant accounts from Books → CA access." />
  </FinanceScroll>;

  return <FinanceScroll>
    <FinanceHeader title="My CA account" description={user?.email} icon={ShieldCheck} />
    {mustChangePassword && <Notice text="Choose your own password before opening Books." />}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
      <Panel style={{ flexGrow: 1, flexShrink: 1, flexBasis: 285 }}>
        <Text accessibilityRole="header" style={[ui.title, { color: colors.textPrimary }]}>Change password</Text>
        <ChangePasswordForm />
      </Panel>
      {fingerprintSupported && <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 285, minWidth: 0 }}><FingerprintSettings /></View>}
    </View>
  </FinanceScroll>;
}
