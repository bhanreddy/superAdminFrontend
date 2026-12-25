import { useNotifications } from '../../contexts/NotificationContext';
import { MotionPressable } from '../ui/MotionPressable';
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  useWindowDimensions,
} from 'react-native';
import {
  Menu,
  Layers,
  ChevronDown,
  Sun,
  Moon,
  Bell,
  LogOut,
  MessageCircle,
} from 'lucide-react-native';
import { useRouter, type Href } from 'expo-router';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../hooks/useAuth';
import { useCluster } from '../../contexts/ClusterContext';
import { WorkspaceProfile } from './profile/WorkspaceProfile';
import { liquidChromeProps } from '../ui/liquidMaterial';
import { Breadcrumb } from '../ui/Breadcrumb';
import { workspaceModules } from '../../constants/workspaceDesign';
import { FingerprintSecurityControl } from '../auth/FingerprintSecurity';

interface TopBarProps {
  onMenuPress?: () => void;
  showMenu?: boolean;
}
export const TopBar = React.memo(function TopBar({
  onMenuPress,
  showMenu,
}: TopBarProps) {
  const {
    colors,
    isDark,
    toggleTheme,
    workspaceModule = 'overview',
  } = useTheme();
  const {
    currentAdmin,
    user,
    founder,
    signOut,
    role,
    roleLabel,
    employeeId,
  } = useAuth();
  const { selectedCluster } = useCluster();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { data: notifications, error: notificationError } = useNotifications();
  const compact = width < 600;
  const connectInDrawer = showMenu && Boolean(role) && width < 380;
  const name = currentAdmin?.full_name || founder?.full_name || 'Team member';
  const module = workspaceModules[workspaceModule];
  const dashboard = workspaceModule === 'overview';
  const iconStyle = ({ pressed }: any) => [
    styles.iconButton,
    { opacity: pressed ? 0.75 : 1 },
    Platform.OS === 'web' ? ({ cursor: 'pointer' } as any) : null,
  ];
  return (
    <View
      {...liquidChromeProps}
      style={[
        styles.topbar,
        compact && styles.topbarCompact,
        {
          backgroundColor: colors.topbarBg,
          borderBottomColor: colors.topbarBorder,
          paddingHorizontal: compact ? 10 : 24,
        },
      ]}
    >
      <View style={[styles.left, compact && { gap: 4 }]}>
        {showMenu && (
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel="Open navigation"
            onPress={onMenuPress}
            style={iconStyle}
          >
            <Menu size={21} color={colors.textPrimary} />
          </MotionPressable>
        )}
        <View style={styles.location}>
          {!compact && !dashboard && (
            <View
              style={[
                styles.locationMark,
                { backgroundColor: colors.primaryMuted },
              ]}
            >
              <View
                style={[styles.mark, { backgroundColor: colors.primary }]}
              />
            </View>
          )}
          <View style={{ flexShrink: 1, minWidth: 0 }}>
            <Text
              style={[styles.moduleLabel, { color: colors.textPrimary }, !compact && dashboard && styles.dashboardTitle]}
              numberOfLines={1}
            >
              {compact ? 'NexSyrus' : module.label}
            </Text>
            {!compact && <Breadcrumb />}
          </View>
        </View>
        {selectedCluster &&
          role !== 'CA' &&
          role !== 'CA_LEAD' &&
          (width >= 1100 || (dashboard && width >= 720)) && (
            <MotionPressable
              accessibilityRole="button"
              accessibilityLabel={`Switch cluster: ${selectedCluster.label}`}
              onPress={() => router.push('/cluster-selector' as any)}
              style={styles.cluster}
            >
              <View style={[styles.separator, { backgroundColor: colors.divider }]} />
              <Layers size={16} color={colors.textSecondary} />
              <Text
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  color: colors.textSecondary,
                  fontSize: 12,
                  fontWeight: '600',
                }}
              >
                {selectedCluster.label}
              </Text>
              <ChevronDown size={14} color={colors.textSecondary} />
            </MotionPressable>
          )}
      </View>
      <View style={[styles.right, compact && styles.rightCompact]}>
        <FingerprintSecurityControl />
        {!connectInDrawer && <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="Open NexSyrus Connect"
          onPress={() => router.push('/(app)/connect' as any)}
          style={iconStyle}
        >
          <MessageCircle size={19} color={colors.textSecondary} />
        </MotionPressable>}
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel={
            isDark ? 'Switch to light theme' : 'Switch to dark theme'
          }
          onPress={toggleTheme}
          style={iconStyle}
        >
          {isDark ? (
            <Sun size={19} color={colors.warning} />
          ) : (
            <Moon size={19} color={colors.textSecondary} />
          )}
        </MotionPressable>
        {(
          <MotionPressable
            accessibilityRole="button"
            accessibilityLabel={`Notifications${notifications?.unread ? `, ${notifications.unread} unread` : ""}${notificationError ? ", connection unavailable" : ""}`}
            onPress={() => router.push('/(app)/notifications' as any)}
            style={iconStyle}
          >
            <Bell size={19} color={colors.textSecondary} />
            {!!notifications?.unread && <View style={[styles.badge, { backgroundColor: colors.primaryFill }]}><Text style={{ color: colors.onPrimary, fontSize: 9, fontWeight: '700' }}>{notifications.unread > 99 ? '99+' : notifications.unread}</Text></View>}
            {notificationError && <View style={[styles.connectionDot, { backgroundColor: colors.warning }]} />}
          </MotionPressable>
        )}
        {!compact && (
          <View
            style={[styles.separator, { backgroundColor: colors.divider }]}
          />
        )}
        <WorkspaceProfile key={`${selectedCluster?.cluster_id}:${user?.id}`} name={name} email={user?.email || currentAdmin?.email}
          accountId={user?.id || ''} role={roleLabel} employeeId={employeeId}
          workspace={selectedCluster?.label || 'SuperAdmin'} compact={width < 900}
          onChangePassword={() => router.push((role === 'CA' || role === 'CA_LEAD' ? '/(app)/books/account' : '/(app)/account') as Href)} />
        <MotionPressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          onPress={async () => {
            await signOut();
            if (role === 'CA' || role === 'CA_LEAD')
              router.replace('/(auth)/ca-login' as any);
          }}
          style={iconStyle}
        >
          <LogOut size={18} color={colors.textSecondary} />
        </MotionPressable>
      </View>
    </View>
  );
});
const styles = StyleSheet.create({
  badge: { position: 'absolute', top: 1, right: 0, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center' },
  connectionDot: { position: 'absolute', bottom: 5, right: 5, width: 6, height: 6, borderRadius: 3 },
  topbar: {
    minHeight: 64,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 8,
  },
  topbarCompact: { minHeight: 60, paddingVertical: 5 },
  left: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  location: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
    minWidth: 0,
  },
  locationMark: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: 15,
    height: 15,
    borderRadius: 5,
    transform: [{ rotate: '12deg' }],
  },
  dashboardTitle: { fontSize: 18, letterSpacing: -0.4, fontWeight: '600' },
  moduleLabel: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  right: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0 },
  rightCompact: { gap: 0 },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  cluster: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 1,
    gap: 8,
    paddingRight: 10,
    minHeight: 44,
    borderRadius: 10,
    justifyContent: 'center',
    maxWidth: 230,
  },
  separator: { width: 1, height: 28, marginHorizontal: 10 },
});
