import { MotionPressable } from '../../components/ui/MotionPressable';
import React, { useMemo } from 'react';
import { MetricValue } from '../../components/ui/MetricValue';
import { borderRadius } from '../../constants/theme';
import { Text, View } from 'react-native';

import { Picker } from '@react-native-picker/picker';

import {
  ds,
  DashboardLink,
  EmptyNote,
  Panel,
  ResourceStatus,
  SectionHeading,
  useDashboardPalette,
} from './DashboardPrimitives';
import { dashboardStyles as st } from './dashboardStyles';
import {
  money,
  number,
  PERIODS,
  spendComposition,
  type FinancePeriod,
} from './dashboardModel';
import type { DashboardData } from './useDashboardData';

export function FinancialPulse({
  resource,
  period,
  onPeriodChange,
  phone,
  wide,
  onNavigate,
}: {
  resource: DashboardData['financial'];
  period: FinancePeriod;
  onPeriodChange: (period: FinancePeriod) => void;
  phone: boolean;
  wide: boolean;
  onNavigate: (route: string) => void;
}) {
  const p = useDashboardPalette('honey');
  const financial = resource.data;
  return (
    <Panel tone="honey" style={{ flex: wide ? 1.7 : undefined }}>
      <SectionHeading
        title="Financial summary"
        action={
          <DashboardLink
            accessibilityLabel="Open financial reports"
            label={phone ? 'Reports' : 'View reports'}
            onPress={() => onNavigate('/(app)/books?module=reports')}
          />
        }
      />
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: 5,
          marginTop: 0,
          marginBottom: 14,
        }}
      >
        {PERIODS.map((option) => (
          <MotionPressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected: period === option.value }}
            aria-pressed={period === option.value}
            onPress={() => onPeriodChange(option.value)}
            style={{
              minHeight: 44,
              paddingHorizontal: phone ? 4 : 14,
              flexBasis: phone ? '45%' : undefined,
              flexGrow: phone ? 1 : 0,
              alignItems: 'center',
              borderRadius: borderRadius.sm,
              justifyContent: 'center',
              backgroundColor:
                period === option.value ? p.inset : 'transparent',
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: period === option.value ? p.action : p.muted,
              }}
            >
              {option.label}
            </Text>
          </MotionPressable>
        ))}
      </View>
      <ResourceStatus resource={resource} label="financial summary">
        <Text style={{ color: p.muted, fontSize: 13 }}>
          Posted revenue ·{' '}
          {PERIODS.find((o) => o.value === period)?.label.toLowerCase()}
        </Text>
        <MetricValue
          value={money(financial?.revenue)}
          maxFontSize={phone ? 32 : 38}
          style={{ color: p.ink, letterSpacing: -1.25, marginVertical: 6 }}
        />
        <Text style={{ color: p.muted, fontSize: 12, lineHeight: 18 }}>
          Billing receipts are shown separately.
        </Text>
        <View style={[st.financialMetrics, { borderColor: p.line }]}>
          {[
            ['Expenses', money(financial?.expenses)],
            ['Net profit', money(financial?.net_profit)],
            [
              'Profit margin',
              financial?.profit_margin == null
                ? '—'
                : `${number(financial.profit_margin).toFixed(1)}%`,
            ],
          ].map(([label, value]) => (
            <View
              key={label}
              style={{ flex: 1, minWidth: phone ? 105 : 120, gap: 9 }}
            >
              <Text style={{ color: p.muted, fontSize: 11 }}>{label}</Text>
              <MetricValue
                value={value}
                maxFontSize={21}
                style={{ color: p.ink, fontWeight: '600' }}
              />
            </View>
          ))}
        </View>
      </ResourceStatus>
    </Panel>
  );
}
export function SpendComposition({
  resource,
}: {
  resource: DashboardData['analytics'];
}) {
  const p = useDashboardPalette('honey');
  const spend = useMemo(
    () => spendComposition(resource.data?.expenseV2Rows || []),
    [resource.data],
  );
  const spendTotal = spend.reduce((n, r) => n + r.amount, 0);
  return (
    <Panel tone="honey" style={{ flex: 1 }}>
      <SectionHeading title="Spending this month" />
      <ResourceStatus label="spending categories" resource={resource}>
        {spend.length ? (
          <View style={{ gap: 17 }}>
            {spend.slice(0, 5).map((r) => (
              <View key={r.label} style={{ gap: 8 }}>
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <Text style={{ color: p.ink, fontSize: 13, flex: 1 }}>
                    {r.label.replaceAll('_', ' ')}
                  </Text>
                  <Text style={{ color: p.muted, fontSize: 13 }}>
                    {money(r.amount)}
                  </Text>
                </View>
                <View
                  style={{
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: p.inset,
                  }}
                >
                  <View
                    style={{
                      height: 5,
                      borderRadius: 3,
                      width: `${(r.amount / spendTotal) * 100}%`,
                      backgroundColor: p.action,
                    }}
                  />
                </View>
              </View>
            ))}
            <Text style={{ color: p.muted, fontSize: 11 }}>
              Approved operating expenses · current calendar month
            </Text>
          </View>
        ) : (
          <EmptyNote
            title="No approved spend to break down."
            detail="Categories appear as this month's operating expenses are approved."
          />
        )}
      </ResourceStatus>
    </Panel>
  );
}
export function BillingContext({
  financial: financialResource,
  units,
  period,
  unit,
  onUnitChange,
}: {
  financial: DashboardData['financial'];
  units: DashboardData['units'];
  period: FinancePeriod;
  unit: string;
  onUnitChange: (unit: string) => void;
}) {
  const p = useDashboardPalette('honey');
  const financial = financialResource.data;
  return (
    <Panel tone="honey" style={{ flex: 1 }}>
      <SectionHeading title="Billing receipts" />
      <ResourceStatus resource={financialResource} label="billing receipts">
        <Text style={{ color: p.muted, fontSize: 12 }}>
          Client billing collected ·{' '}
          {PERIODS.find((o) => o.value === period)?.label.toLowerCase()}
        </Text>
        <Text
          style={{
            color: p.ink,
            fontSize: 32,
            fontWeight: '500',
            marginVertical: 12,
            letterSpacing: -1,
          }}
        >
          {money(financial?.client_billing_collected)}
        </Text>
      </ResourceStatus>
      <Text style={[ds.body, { color: p.muted, marginBottom: 12 }]}>
        Select a business unit to see its collections. The totals above cover
        all units.
      </Text>
      <ResourceStatus resource={units} label="business units">
        <View
          style={{
            borderWidth: 1,
            borderColor: p.line,
            borderRadius: borderRadius.md,
            overflow: 'hidden',
          }}
        >
          <Picker
            accessibilityLabel="Collection business unit"
            selectedValue={unit}
            onValueChange={(value) => onUnitChange(String(value))}
            style={{
              color: p.ink,
              backgroundColor: p.surface,
              minHeight: 46,
            }}
            dropdownIconColor={p.muted}
          >
            <Picker.Item label="All business units" value="ALL" />
            {(units.data || []).map((u) => (
              <Picker.Item key={u.id} label={u.name} value={u.id} />
            ))}
          </Picker>
        </View>
      </ResourceStatus>
      {unit !== 'ALL' && financial ? (
        <Text style={{ color: p.action, fontSize: 13, marginTop: 12 }}>
          Selected unit collections:{' '}
          {financial.business_unit_collections == null
            ? '—'
            : money(financial.business_unit_collections)}
        </Text>
      ) : null}
    </Panel>
  );
}
