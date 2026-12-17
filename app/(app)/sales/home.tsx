import React from 'react';
import { Redirect } from 'expo-router';
import SalesHome from '../../../src/screens/sales/SalesHome';
import { workspaceEnabled } from '../../../src/services/salesWorkspace';

// Founder entry from the company dashboard. Sales staff already land on SalesHome.
export default function FounderSalesHome() {
  return workspaceEnabled ? <SalesHome /> : <Redirect href="/(app)/console" />;
}
