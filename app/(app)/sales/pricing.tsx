import React from 'react';
import { Calculator } from 'lucide-react-native';
import { Page } from '../../../src/screens/territory/territoryUi';
import { SalesHero } from '../../../src/screens/sales/salesUi';
import { SchoolImsPricingCalculator } from '../../../src/screens/sales/SchoolImsPricingCalculator';

export default function Pricing() {
  return (
    <Page>
      <SalesHero
        title="Pricing calculator"
        icon={Calculator}
        context="Sales tools"
        subtitle="Compare plans here. Create the official quotation inside a deal."
      />
      <SchoolImsPricingCalculator initialOpen />
    </Page>
  );
}
