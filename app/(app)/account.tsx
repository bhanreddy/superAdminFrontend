import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { ChangePasswordForm } from '../../src/components/auth/ChangePasswordForm';
import { Card } from '../../src/components/ui/Card';
import { ScreenHeader } from '../../src/components/ui/ScreenHeader';
import { useAuth } from '../../src/hooks/useAuth';

export default function AccountScreen() {
  const { user } = useAuth();
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <ScreenHeader title="Change password" subtitle={user?.email} showBack />
      <Card style={styles.card}>
        <ChangePasswordForm />
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  card: { width: '100%', maxWidth: 520 },
});
