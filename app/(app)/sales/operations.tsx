import React from 'react';
import { useAuth } from '../../../src/hooks/useAuth';
import SalesManagerDashboard from '../../../src/screens/dashboards/SalesManagerDashboard';
import SalesExecutiveDashboard from '../../../src/screens/dashboards/SalesExecutiveDashboard';
export default function SalesOperations() {
  return useAuth().role === 'SALES_MANAGER' ? <SalesManagerDashboard /> : <SalesExecutiveDashboard />;
}
