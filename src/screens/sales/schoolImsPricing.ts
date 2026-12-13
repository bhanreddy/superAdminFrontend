export const plans = ['Core', 'Standard', 'Premium'] as const;
export type SchoolImsPlan = (typeof plans)[number];

export const schoolImsTiers = [
  { below: 300, label: '1–299', rates: { Core: 19, Standard: 25, Premium: 29 } },
  { below: 700, label: '300–699', rates: { Core: 15, Standard: 21, Premium: 24 } },
  { below: 900, label: '700–899', rates: { Core: 14, Standard: 19, Premium: 22 } },
  { below: 1200, label: '900–1,199', rates: { Core: 13, Standard: 18, Premium: 21 } },
  { below: 1500, label: '1,200–1,499', rates: { Core: 12, Standard: 16, Premium: 19 } },
  { below: Infinity, label: '1,500+', rates: { Core: 9, Standard: 12, Premium: 15 } },
] as const;

export function estimateSchoolImsPricing(enrollment: string, plan: SchoolImsPlan) {
  const digits = enrollment.replace(/[\s,]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  const students = Number(digits);
  if (!Number.isSafeInteger(students) || students < 1) return null;

  const tier = schoolImsTiers.find((entry) => students < entry.below)!;
  const rate = tier.rates[plan];
  const monthly = students * rate;
  const annual = monthly * 12;
  if (!Number.isSafeInteger(annual)) return null;
  return { students, tier, rate, monthly, annual };
}

export type SchoolImsEstimate = NonNullable<ReturnType<typeof estimateSchoolImsPricing>>;
