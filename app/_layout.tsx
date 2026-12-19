import { Slot, useRouter, useSegments } from 'expo-router';
import { useEffect, useState, useMemo } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { ThemeProvider as NavThemeProvider, DefaultTheme as NavDefaultTheme, DarkTheme as NavDarkTheme } from '@react-navigation/native';
import { useAuth } from '../src/hooks/useAuth';
import { useCluster } from '../src/contexts/ClusterContext';
import { ThemeProvider, useTheme } from '../src/contexts/ThemeContext';
import { AuthProvider } from '../src/contexts/AuthContext';
import { ClusterProvider } from '../src/contexts/ClusterContext';
import { ToastProvider } from '../src/components/ui/Toast';
import AppSplash from '../src/components/ui/AppSplash';
import { FingerprintProvider, useFingerprint } from '../src/contexts/FingerprintContext';
import { FingerprintLockGate } from '../src/components/auth/FingerprintSecurity';
import type { ErrorBoundaryProps } from 'expo-router';
import { RouteError } from '../src/components/ui/RouteError';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <RouteError retry={retry} />;
}

function RootLayoutInner() {
  const { colors, isDark } = useTheme();
  const { session, loading, isSuperAdmin, founder, role, status, mustChangePassword, sessionRestoreFailed } = useAuth();
  const fingerprint = useFingerprint();
  const privacyLocked = fingerprint.locked || fingerprint.covered;

  // Expo Router wraps screens in a React Navigation navigator that paints its own
  // background from the *navigation* theme (default: light rgb(242,242,242)). Left
  // as-is it draws a light box over our themed content. Make it transparent so our
  // app background shows through and the shell + content share one surface.
  const navTheme = useMemo(() => {
    const base = isDark ? NavDarkTheme : NavDefaultTheme;
    return { ...base, colors: { ...base.colors, background: 'transparent', card: 'transparent' } };
  }, [isDark]);
  const { isClusterReady, selectedCluster } = useCluster();
  const segments: readonly string[] = useSegments();
  const router = useRouter();
  const [splashDone, setSplashDone] = useState(false);

  // Any authenticated active internal role has access
  const hasAppAccess = Boolean(session && status === 'ACTIVE' && (role || isSuperAdmin || founder));

  useEffect(() => {
    if (loading || !splashDone || !isClusterReady) return;

    const caEntry = segments[0] === '(auth)' && segments[1] === 'ca-login';
    if (session && hasAppAccess && (role === 'CA' || role === 'CA_LEAD')) {
      const onAccount = segments[0] === '(app)' && segments[1] === 'books' && segments[2] === 'account';
      if (mustChangePassword && !onAccount) router.replace('/(app)/books/account' as any);
      else if (!mustChangePassword && (segments[0] === '(auth)' || segments[0] === 'cluster-selector')) router.replace('/(app)/books' as any);
      return;
    }

    // If no cluster selected, redirect to cluster selector
    const onClusterSelector = segments[0] === 'cluster-selector';
    if (!selectedCluster && !caEntry) {
      if (!onClusterSelector) {
        router.replace('/cluster-selector');
      }
      return;
    }

    const inAuthGroup = segments[0] === '(auth)';

    if (!session || !hasAppAccess) {
      if (!inAuthGroup && !onClusterSelector) {
        router.replace('/(auth)/login');
      }
    } else if (session && hasAppAccess) {
      if (inAuthGroup || onClusterSelector) {
        router.replace('/(app)/');
      }
    }
  }, [session, loading, hasAppAccess, segments, router, splashDone, isClusterReady, selectedCluster, role, mustChangePassword]);

  return (
    <NavThemeProvider value={navTheme}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ flex: 1, opacity: privacyLocked ? 0 : 1 }}
          pointerEvents={privacyLocked ? 'none' : 'auto'} accessibilityElementsHidden={privacyLocked}
          importantForAccessibility={privacyLocked ? 'no-hide-descendants' : 'auto'}>
          <Slot />
        </View>
        {/* Show animated splash on initial load */}
        {(!splashDone || !isClusterReady) && (
          <AppSplash onFinish={() => setSplashDone(true)} />
        )}
        {loading && isClusterReady && splashDone && (
          <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
            <Text accessibilityLiveRegion="polite" style={{ color: colors.textPrimary }}>
              {sessionRestoreFailed ? 'Reconnecting to your workspace…' : 'Restoring your session…'}
            </Text>
          </View>
        )}
        <FingerprintLockGate />
      </SafeAreaView>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ClusterProvider>
        <AuthProvider>
          <ThemeProvider>
            <ToastProvider>
              <FingerprintProvider>
                <RootLayoutInner />
              </FingerprintProvider>
            </ToastProvider>
          </ThemeProvider>
        </AuthProvider>
      </ClusterProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
