import React, { useEffect, useState } from 'react';
import { Linking, Text, View, ActivityIndicator } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import { Button } from '../ui/Button';

export type CameraProps = { read: (value: string) => void; fail: (message: string) => void };
let permission: ReturnType<typeof Camera.requestCameraPermissionsAsync> | undefined;

// The route is entered only through an explicit scan action. Share a pending
// permission prompt if the OS briefly backgrounds the app while presenting it.
export function BookCamera({ read, fail }: CameraProps) {
  const [status, set] = useState<'asking' | 'granted' | 'denied'>('asking');
  const [torch, light] = useState(false);
  useEffect(() => {
    let live = true;
    async function request() {
      try {
        const prev = await Camera.getCameraPermissionsAsync();
        if (!live) return;
        const result =
          prev.granted || !prev.canAskAgain
            ? prev
            : await (permission ??= Camera.requestCameraPermissionsAsync().finally(() => {
                permission = undefined;
              }));
        if (live) set(result.granted ? 'granted' : 'denied');
      } catch {
        if (live) fail('Camera unavailable. Enter the printed value below.');
      }
    }
    void request();
    return () => {
      live = false;
    };
  }, [fail]);
  if (status === 'asking') return <ActivityIndicator color="#fff" accessibilityLabel="Opening camera" />;
  if (status === 'denied')
    return (
      <View style={{ padding: 20, gap: 16 }}>
        <Text style={{ color: '#fff', textAlign: 'center' }}>
          Allow camera access in Settings or enter the QR value below.
        </Text>
        <Button
          title="Open settings"
          onPress={() =>
            void Linking.openSettings().catch(() => fail('Open the camera settings for SuperAdmin.'))
          }
        />
      </View>
    );
  return (
    <>
      <CameraView
        style={{ position: 'absolute', top: 0, left: 0, bottom: 0, right: 0 }}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onMountError={() => fail('The camera could not start. Close other camera apps and retry.')}
        onBarcodeScanned={({ data }) => read(data)}
      />
      <View style={{ position: 'absolute', bottom: 12, alignSelf: 'center' }}>
        <Button size="sm" title={torch ? 'Light off' : 'Light on'} onPress={() => light(!torch)} />
      </View>
    </>
  );
}
