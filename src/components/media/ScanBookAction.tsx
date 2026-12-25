import React from 'react';
import { Pressable, View, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { ScanLine, ChevronRight } from 'lucide-react-native';
import { useTheme } from '../../contexts/ThemeContext';

export const scanBookRoute = { pathname: '/(app)/smartqr', params: { scan: '1' } } as const;

export function ScanBookAction() {
  const router = useRouter();
  const { colors: c } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Scan a book QR to edit its lesson"
      onPress={() => router.push(scanBookRoute as never)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 13,
        borderRadius: 16,
        backgroundColor: c.card,
        padding: 14,
        borderWidth: 1,
        borderColor: c.border,
        opacity: pressed ? 0.78 : 1,
      })}
    >
      <View
        style={{
          backgroundColor: c.primary,
          width: 46,
          height: 46,
          borderRadius: 13,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <ScanLine size={26} color={c.onPrimary || '#fff'} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 16, fontWeight: '700', color: c.textPrimary }}>
          Scan &amp; edit a book QR
        </Text>
        <Text style={{ fontSize: 13, color: c.textSecondary }}>Open the NexMaxx lesson on this page</Text>
      </View>
      <ChevronRight size={20} color={c.textSecondary} />
    </Pressable>
  );
}
