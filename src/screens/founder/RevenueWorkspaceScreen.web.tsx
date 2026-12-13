import React, { useLayoutEffect, useRef } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { answerRevenueRequest, revenueViewUrl } from './revenueWorkspaceBridge';

export default function RevenueWorkspaceScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const frame = useRef<HTMLIFrameElement>(null);
  const url = revenueViewUrl(window.location.origin);
  url.searchParams.set('parent', window.location.origin);
  const origin = url.origin;

  useLayoutEffect(() => {
    const lifetime = new AbortController();
    async function onMessage(event: MessageEvent) {
      const windowInFrame = frame.current?.contentWindow;
      if (!windowInFrame || event.source !== windowInFrame || event.origin !== origin) return;
      const reply = await answerRevenueRequest({
        request: event.data,
        signal: lifetime.signal,
        openDeal: (id) => router.push({ pathname: '/(app)/sales/deal/[id]', params: { id } } as never),
      });
      if (reply && !lifetime.signal.aborted) windowInFrame.postMessage(reply, origin);
    }
    window.addEventListener('message', onMessage);
    return () => {
      lifetime.abort();
      window.removeEventListener('message', onMessage);
    };
  }, [origin, router, user?.id]);

  return (
    <iframe
      key={user?.id}
      ref={frame}
      title="SchoolIMS Revenue OS"
      src={url.toString()}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-same-origin allow-forms allow-downloads"
      style={{ border: 0, display: 'block', width: '100%', height: '100%', background: '#f8f7f5' }}
    />
  );
}
