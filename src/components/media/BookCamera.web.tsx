import React, { useEffect, useRef } from 'react';
import type { CameraProps } from './BookCamera';

// Decode a bounded centre crop locally. No frame leaves the device.
export function BookCamera({ read, fail }: CameraProps) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = video.current;
    if (!el || !navigator.mediaDevices?.getUserMedia) {
      fail('Camera access needs HTTPS and a supported browser. You can enter the value below.');
      return;
    }
    let live = true,
      stream: MediaStream | undefined,
      timer: ReturnType<typeof setTimeout> | undefined;
    const stop = () => {
      if (!live) return;
      live = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      el.srcObject = null;
    };
    async function open() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
        });
        if (!live) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        el!.srcObject = stream;
        await el!.play();
        const { default: decode } = await import('jsqr');
        if (!live) return;
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw Error('canvas');
        const frame = () => {
          if (!live) return;
          try {
            const w = el!.videoWidth,
              h = el!.videoHeight,
              side = Math.min(w, h);
            if (side && el!.readyState >= 2) {
              const n = Math.min(640, side);
              if (canvas.width !== n) canvas.width = canvas.height = n;
              ctx.drawImage(el!, (w - side) / 2, (h - side) / 2, side, side, 0, 0, n, n);
              const qr = decode(ctx.getImageData(0, 0, n, n).data, n, n, { inversionAttempts: 'dontInvert' });
              if (qr) {
                stop();
                read(qr.data);
                return;
              }
            }
            timer = setTimeout(frame, 160);
          } catch {
            stop();
            fail('Cannot read this camera. Try again or enter the printed value.');
          }
        };
        frame();
      } catch {
        if (live) {
          stop();
          fail('Camera unavailable. Allow camera access, retry or enter the QR value below.');
        }
      }
    }
    void open();
    return stop;
  }, [read, fail]);
  return (
    <video
      ref={video}
      aria-label="Book QR camera"
      muted
      playsInline
      style={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover' }}
    />
  );
}
