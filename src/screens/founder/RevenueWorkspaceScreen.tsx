import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { URL } from 'react-native-url-polyfill';
import WebView, { type WebViewMessageEvent } from 'react-native-webview';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useRouter } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { getCrmBaseUrl } from '../../api/crmClient';
import { answerRevenueRequest, type RevenueDownload } from './revenueWorkspaceBridge';

async function shareFile(file: RevenueDownload) {
  if (
    !FileSystem.cacheDirectory || !/^(schools\.(csv|xlsx|json)|google-ads\.csv)$/.test(file?.name) ||
    typeof file.data !== 'string' || !(await Sharing.isAvailableAsync())
  ) throw new Error('Export sharing is unavailable on this device.');
  const uri = FileSystem.cacheDirectory + file.name;
  await FileSystem.writeAsStringAsync(uri, file.data, { encoding: FileSystem.EncodingType.Base64 });
  try {
    await Sharing.shareAsync(uri);
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {});
  }
}

export default function RevenueWorkspaceScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { colors } = useTheme();
  const view = useRef<WebView>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const base = getCrmBaseUrl();
  const url = base ? base + '/api/super-admin/revenue-os/view/index.html?host=native' : '';
  const source = useMemo(() => ({ uri: url }), [url]);
  const lifetime = useMemo(() => new AbortController(), [user?.id, url, attempt]);
  useEffect(() => () => lifetime.abort(), [lifetime]);

  function trustedDocument(target: string) {
    return target.split('#', 1)[0] === url;
  }
  async function handleMessage(event: WebViewMessageEvent) {
    if (!trustedDocument(event.nativeEvent.url)) return;
    let request: unknown;
    try { request = JSON.parse(event.nativeEvent.data); } catch { return; }
    const reply = await answerRevenueRequest({
      request,
      signal: lifetime.signal,
      openDeal: (id) => router.push({ pathname: '/(app)/sales/deal/[id]', params: { id } } as never),
      shareFile,
    });
    if (!reply || lifetime.signal.aborted) return;
    const detail = JSON.stringify(reply).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    view.current?.injectJavaScript(
      `window.dispatchEvent(new CustomEvent('nexsyrus-revenue-result', { detail: ${detail} })); true;`
    );
  }

  if (!url || failed) {
    return (
      <View style={styles.center}>
        <Text style={{ color: colors.textPrimary }}>{url ? 'Revenue OS could not load.' : 'The SuperAdmin API is unavailable.'}</Text>
        {url ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => { setFailed(false); setAttempt((count) => count + 1); }}
            style={styles.retry}
          >
            <Text style={{ color: colors.primaryFill }}>Retry</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <WebView
      key={`${user?.id}:${attempt}`}
      ref={view}
      style={styles.surface}
      source={source}
      originWhitelist={[new URL(url).origin]}
      onShouldStartLoadWithRequest={(request) => trustedDocument(request.url)}
      onMessage={handleMessage}
      onError={() => setFailed(true)}
      onHttpError={(event) => {
        if (trustedDocument(event.nativeEvent.url)) setFailed(true);
      }}
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      allowFileAccess={false}
      setSupportMultipleWindows={false}
      mixedContentMode="never"
      incognito
      startInLoadingState
      renderLoading={() => (
        <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: colors.background }]}>
          <ActivityIndicator color={colors.primaryFill} accessibilityLabel="Loading Revenue OS" />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  surface: { flex: 1, backgroundColor: '#f8f7f5' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
});
