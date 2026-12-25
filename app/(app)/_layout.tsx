import React from "react";
import { NotificationProvider } from "../../src/contexts/NotificationContext";
import { useAuth } from "../../src/hooks/useAuth";
import { useCluster } from "../../src/contexts/ClusterContext";
import { Stack } from "expo-router";
import { DashboardLayout } from "../../src/components/layout/DashboardLayout";
import { AppRouteGuard } from "../../src/components/auth/AppRouteGuard";
import { TerritoryProvider } from "../../src/contexts/TerritoryProvider";

/**
 * The (app) group layout.
 *
 * Uses <Stack> so that detail pages (schools/[id], etc.) properly push
 * onto the navigation stack. DashboardLayout provides the persistent
 * sidebar + topbar shell around all screens in this group.
 *
 * Detail screens fill the content area; root SafeAreaView handles insets.
 */
export default function AppLayout() {
  const { user, role, permissions, assignedSchools, loading } = useAuth();
  const { selectedCluster } = useCluster();
  // Mount the keyed navigator once after session restore so a cold task link
  // does not reset to the dashboard when the guest identity changes.
  if (loading) return null;
  return (
    <NotificationProvider
      key={`${user?.id || "guest"}:${selectedCluster?.cluster_id || "default"}:${role}:${permissions.join(",")}:${assignedSchools.join(",")}`}
    >
      <TerritoryProvider>
        <DashboardLayout>
          <AppRouteGuard>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: "none",
                contentStyle: { backgroundColor: "transparent" },
              }}
            />
          </AppRouteGuard>
        </DashboardLayout>
      </TerritoryProvider>
    </NotificationProvider>
  );
}
