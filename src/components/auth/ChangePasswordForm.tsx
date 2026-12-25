import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useToast } from '../ui/Toast';

export function ChangePasswordForm() {
  const { role, mustChangePassword, signOut } = useAuth();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const isCA = role === 'CA' || role === 'CA_LEAD';
  const firstSignIn = isCA && mustChangePassword;
  const minLength = isCA ? 12 : 8;

  async function save() {
    if (submitting.current) return;
    if (!firstSignIn && !currentPassword) return setError('Enter your current password.');
    if (newPassword.length < minLength || newPassword.length > 256) {
      return setError(`Use a new password of ${minLength}–256 characters.`);
    }
    if (newPassword === currentPassword) return setError('Choose a password different from your current one.');
    if (newPassword !== confirmation) return setError('The new passwords do not match.');

    submitting.current = true;
    setBusy(true);
    setError('');
    try {
      await authService.changePassword(newPassword, firstSignIn ? undefined : currentPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      await signOut();
      showToast('Password changed. Sign in with your new password.', 'success');
      router.replace(isCA ? '/(auth)/ca-login' : '/(auth)/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change your password. Try again.');
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  const fieldProps = { secureTextEntry: true, autoCapitalize: 'none' as const, autoCorrect: false, editable: !busy, maxLength: 256 };
  return (
    <View style={styles.form}>
      {!firstSignIn && <Input {...fieldProps} label="Current password" autoComplete="current-password"
        value={currentPassword} onChangeText={setCurrentPassword} />}
      <Input {...fieldProps} label="New password" autoComplete="new-password"
        value={newPassword} onChangeText={setNewPassword} />
      <Input {...fieldProps} label="Confirm new password" autoComplete="new-password" returnKeyType="done"
        value={confirmation} onChangeText={setConfirmation} onSubmitEditing={() => void save()} />
      <Text style={[styles.help, { color: colors.textSecondary }]}>
        Use {minLength}–256 characters. You’ll sign in again after saving.
      </Text>
      {!!error && <Text accessibilityRole="alert" style={[styles.help, { color: colors.error }]}>{error}</Text>}
      <Button title="Save password" loading={busy} onPress={() => void save()} style={styles.action} />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 14 },
  help: { fontSize: 13, lineHeight: 19 },
  action: { alignSelf: 'flex-start' },
});
