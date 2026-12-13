export const plans = ['Core', 'Premium', 'Elite'] as const;
export type SchoolImsPlan = (typeof plans)[number];

// Unversioned, immutable proposals used Premium for the highest price band.
export type SavedPlan = SchoolImsPlan | 'Basic' | 'Standard';
export function revisionPlan(snapshot: { plan: SavedPlan; plan_version?: number }): SchoolImsPlan {
  if (snapshot.plan === 'Basic') return 'Core';
  if (snapshot.plan === 'Standard') return 'Premium';
  if (snapshot.plan === 'Premium' && (snapshot.plan_version ?? 1) < 2) return 'Elite';
  return snapshot.plan;
}

export const schoolImsTiers = [
  { below: 300, label: '1–299', rates: { Core: 19, Premium: 25, Elite: 29 } },
  { below: 700, label: '300–699', rates: { Core: 15, Premium: 21, Elite: 24 } },
  { below: 900, label: '700–899', rates: { Core: 14, Premium: 19, Elite: 22 } },
  { below: 1200, label: '900–1,199', rates: { Core: 13, Premium: 18, Elite: 21 } },
  { below: 1500, label: '1,200–1,499', rates: { Core: 12, Premium: 16, Elite: 19 } },
  { below: Infinity, label: '1,500+', rates: { Core: 9, Premium: 12, Elite: 15 } },
] as const;

export function estimateSchoolImsPricing(enrollment: string, plan: SchoolImsPlan) {
  if (!plans.includes(plan)) return null;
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
