import { liquidChromeProps } from './liquidMaterial';
import { MotionPressable } from './MotionPressable';
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Modal,
  TouchableWithoutFeedback,
  Dimensions,
} from 'react-native';
import { Animated } from '../../utils/accessibleAnimation';
import { MoreVertical } from 'lucide-react-native';
import { useTheme, clayStyle } from '../../contexts/ThemeContext';

const MENU_MARGIN = 8;
const MENU_WIDTH = 224;
const ROW_HEIGHT = 44;
const MENU_INSET = 14;

interface MenuItem {
  label: string;
  icon?: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
}

interface KebabMenuProps {
  items: MenuItem[];
}

export const KebabMenu = React.memo(function KebabMenu({ items }: KebabMenuProps) {
  const { colors, clayShadows } = useTheme();
  const [open, setOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number; width: number; maxHeight: number } | null>(null);
  const triggerRef = useRef<View>(null);
  const scaleAnim = useRef(new Animated.Value(0.92)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (open) {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, tension: 320, friction: 18, useNativeDriver: true }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 140, useNativeDriver: true }),
      ]).start();
    } else {
      scaleAnim.setValue(0.92);
      opacityAnim.setValue(0);
    }
  }, [open]);

  const handleOpen = () => {
    if (!triggerRef.current) return;

    triggerRef.current.measureInWindow((x, y, width, height) => {
      const viewport = Platform.OS === 'web' && typeof window !== 'undefined'
        ? { width: window.innerWidth, height: window.innerHeight }
        : Dimensions.get('window');
      const menuWidth = Math.min(MENU_WIDTH, viewport.width - MENU_MARGIN * 2);
      const estimatedHeight = items.length * ROW_HEIGHT + MENU_INSET;
      const triggerTop = Number.isFinite(y) ? y : MENU_MARGIN;
      const triggerRight = (Number.isFinite(x) ? x : 0) + (Number.isFinite(width) ? width : 0);
      const triggerBottom = triggerTop + (Number.isFinite(height) ? height : ROW_HEIGHT);
      const above = Math.max(0, triggerTop - MENU_MARGIN * 2);
      const below = Math.max(0, viewport.height - triggerBottom - MENU_MARGIN * 2);
      const openAbove = below < estimatedHeight && above > below;
      const maxHeight = Math.min(estimatedHeight, openAbove ? above : below);
      setMenuPos({
        width: menuWidth,
        top: openAbove ? triggerTop - MENU_MARGIN - maxHeight : triggerBottom + MENU_MARGIN,
        right: Math.max(MENU_MARGIN, Math.min(viewport.width - menuWidth - MENU_MARGIN, viewport.width - triggerRight)),
        maxHeight,
      });
      setOpen(true);
    });
  };

  const handleClose = () => setOpen(false);

  const handleItemPress = (item: MenuItem) => {
    handleClose();
    item.onPress();
  };

  return (
    <View style={sty.root}>
      <MotionPressable
        accessibilityRole="button"
        accessibilityLabel="More actions"
        accessibilityState={{ expanded: open }} aria-expanded={open}
        ref={triggerRef as any}
        onPress={handleOpen}
        style={({ pressed }) => [
          sty.trigger,
          {
            backgroundColor: colors.clayInnerLight,
          },
          clayStyle(clayShadows.subtle),
          pressed && { transform: [{ scale: 0.93 }] },
          Platform.OS === 'web' ? { transition: 'all 0.2s ease', cursor: 'pointer' } as any : {},
        ]}
        hitSlop={8}
      >
        <MoreVertical size={16} color={colors.textSecondary} />
      </MotionPressable>

      <Modal
        visible={open}
        transparent
        animationType="none"
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        <TouchableWithoutFeedback onPress={handleClose}>
          <View style={sty.overlay} />
        </TouchableWithoutFeedback>

        {menuPos && (
          <Animated.View
            {...liquidChromeProps}
            style={[
              sty.menu,
              {
                ...menuPos,
                backgroundColor: colors.card,
                borderColor: colors.clayBorderColor,
                borderWidth: 1,
                opacity: opacityAnim,
                transform: [{ scale: scaleAnim }],
              },
              clayStyle(clayShadows.clayElevated),
            ] as any}
          >
            <ScrollView style={sty.menuScroll} bounces={false} keyboardShouldPersistTaps="handled">
            {items.map((item, i) => (
              <MotionPressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={item.label}
                onPress={() => handleItemPress(item)}
                style={({ pressed }) => [
                  sty.menuItem,
                  pressed && { backgroundColor: colors.hover },
                  i === 0 && { borderTopLeftRadius: 17, borderTopRightRadius: 17 },
                  i === items.length - 1 && { borderBottomLeftRadius: 17, borderBottomRightRadius: 17 },
                  Platform.OS === 'web' ? { transition: 'background-color 0.15s ease', cursor: 'pointer' } as any : {},
                ]}
              >
                {item.icon && <View style={sty.menuIcon}>{item.icon}</View>}
                <Text
                  style={[
                    sty.menuLabel,
                    { color: item.danger ? colors.error : colors.textPrimary },
                  ]}
                >
                  {item.label}
                </Text>
              </MotionPressable>
            ))}
            </ScrollView>
          </Animated.View>
        )}
      </Modal>
    </View>
  );
});

const sty = StyleSheet.create({
  root: {
    position: 'relative',
  },
  trigger: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
  } as any,
  menu: {
    position: 'absolute',
    borderRadius: 18,
    paddingVertical: 6,
    ...(Platform.OS === 'web'
      ? { transformOrigin: 'top right' }
      : {}),
  } as any,
  menuScroll: { flexGrow: 0 },
  menuItem: {
    minHeight: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 11,
    marginHorizontal: 6,
  },
  menuIcon: {
    flexShrink: 0,
    width: 20,
    alignItems: 'center',
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
});
