import React, { useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { ShieldCheck } from 'lucide-react-native';
import { FinanceHeader, FinanceScroll } from '../finance/FinanceUi';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useTheme } from '../../contexts/ThemeContext';
import { authService } from '../../services/authService';
import { Action, Notice, Panel, ui } from './BooksUi';
import { message } from '../../api/books';
import { useFingerprint } from '../../contexts/FingerprintContext';
import { FingerprintSettings } from '../../components/auth/FingerprintSecurity';
export default function BooksAccountScreen() {
  const { user, role, mustChangePassword, signOut } = useAuth();
  const { colors } = useTheme();
  const { supported: fingerprintSupported } = useFingerprint();
  const router = useRouter();
  const [password, setPassword] = useState(''), [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function save() {
    setError('');
    if (password.length < 12 || password.length > 256) return setError('Use a password of 12–256 characters.');
    if (password !== confirm) return setError('The passwords do not match.');
    setBusy(true);
    try {
      await authService.changePassword(password);
      setPassword(''); setConfirm('');
      await signOut();
      router.replace('/(auth)/ca-login' as any);
    } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }
  if (role !== 'CA' && role !== 'CA_LEAD') return <FinanceScroll>
    <FinanceHeader title="CA account" icon={ShieldCheck} />
    <Notice text="Manage accountant accounts from Books → CA access." />
  </FinanceScroll>;

  return <FinanceScroll>
    <FinanceHeader title="My CA account" description={user?.email} icon={ShieldCheck} />
    {mustChangePassword && <Notice text="Choose your own password before opening Books. After saving, sign in again with your new password." />}
    {!!error && <Notice error text={error} />}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
      <Panel style={{ flexGrow: 1, flexShrink: 1, flexBasis: 285 }}>
        <Text accessibilityRole="header" style={[ui.title, { color: colors.textPrimary }]}>Change password</Text>
        {['New password', 'Confirm new password'].map((label, i) => <View key={label} style={{ gap: 8 }}>
          <Text style={{ color: colors.textSecondary }}>{label}</Text>
          <TextInput accessibilityLabel={label} value={i ? confirm : password} onChangeText={i ? setConfirm : setPassword} secureTextEntry autoComplete="new-password" style={[ui.input, { color: colors.textPrimary, borderColor: colors.border }]} />
        </View>)}
        <View style={{ alignSelf: 'flex-start' }}>
          <Action label="Save password and sign in again" disabled={busy} onPress={() => void save()} />
        </View>
      </Panel>
      {fingerprintSupported && <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 285, minWidth: 0 }}><FingerprintSettings /></View>}
    </View>
  </FinanceScroll>;
}
