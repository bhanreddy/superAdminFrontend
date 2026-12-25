import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { isFounderOrSuperAdmin, isTaskWorkspaceRole } from '../../src/constants/rbac';
import SalesHome from '../../src/screens/sales/SalesHome';
import {workspaceEnabled} from '../../src/services/salesWorkspace';
import ExecutiveDashboard from '../../src/screens/dashboard/ExecutiveDashboard';
import SalesManagerDashboard from '../../src/screens/dashboards/SalesManagerDashboard';
import SalesExecutiveDashboard from '../../src/screens/dashboards/SalesExecutiveDashboard';
import ImplementationDashboard from '../../src/screens/dashboards/ImplementationDashboard';
import SupportDashboard from '../../src/screens/dashboards/SupportDashboard';
import GenericRoleDashboard from '../../src/screens/dashboards/GenericRoleDashboard';
import { useTerritory } from '../../src/contexts/TerritoryContext';
import { FounderSalesDashboard } from '../../src/screens/territory/SalesOverview';
import { Busy, Page } from '../../src/screens/territory/territoryUi';

/** Routing owns role selection; data and presentation live in their feature modules. */
export default function DashboardScreen() {
  const { role, mustChangePassword } = useAuth();
  const { today, loading } = useTerritory();
  if (isTaskWorkspaceRole(role)) return <Redirect href={'/(app)/tasks' as never} />;
  if (role === 'CA' || role === 'CA_LEAD')
    return (
      <Redirect
        href={
          (mustChangePassword ? '/(app)/books/account' : '/(app)/books') as any
        }
      />
    );
  if (workspaceEnabled && (role === 'SALES_EXECUTIVE' || role === 'SALES_MANAGER' || role === 'TERRITORY_SUPER_ADMIN'))
    return <SalesHome />;
  if (role === 'TERRITORY_SUPER_ADMIN') return <Redirect href={'/(app)/territory' as never} />;
  if (isFounderOrSuperAdmin(role)) {
    if (today?.label) return workspaceEnabled ? <SalesHome /> : <FounderSalesDashboard />;
    if (loading && !today) return <Page title="Dashboard"><Busy /></Page>;
    return <ExecutiveDashboard />;
  }
  if (role === 'SALES_MANAGER') return <SalesManagerDashboard />;
  if (role === 'SALES_EXECUTIVE') return <SalesExecutiveDashboard />;
  if (role === 'IMPLEMENTATION_MANAGER' || role === 'IMPLEMENTATION_EXECUTIVE')
    return <ImplementationDashboard />;
  if (
    role === 'SUPPORT_MANAGER' ||
    role === 'SUPPORT_EXECUTIVE' ||
    role === 'TECHNICAL_SUPPORT'
  )
    return <SupportDashboard />;
  return <GenericRoleDashboard />;
}
