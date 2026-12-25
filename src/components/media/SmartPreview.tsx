import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { SvgXml } from 'react-native-svg';

export function SmartPreview({ svg, expires_at }: { svg: string; expires_at: string }) {
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    const timeout = setTimeout(() => setExpired(true), Math.max(0, Date.parse(expires_at) - Date.now()));
    return () => clearTimeout(timeout);
  }, [expires_at]);
  return expired ? (
    <Text>Review expired. Request a new QR.</Text>
  ) : (
    <SvgXml xml={svg} width={228} height={228} />
  );
}
