import {
  BillingCycle,
  dateToIso,
  getIntervalMonths,
  parseIsoDate,
  SubscriptionCategory,
} from '../types';

export const PLANS_LAST_CHECKED = '31 December 2026';
export const PLANS_DISCLAIMER = 'Prices can change. Please check in the app.';

export interface PlatformPlanOption {
  id: string;
  label: string;
  amount: number;
  billingCycle: BillingCycle;
  summary: string;
}

export interface PlatformCatalogEntry {
  name: string;
  aliases?: string[];
  category: SubscriptionCategory;
  plans: PlatformPlanOption[];
}

export type TrialDurationKey = '7d' | '14d' | '30d' | '90d';

export const TRIAL_DURATIONS: { key: TrialDurationKey; label: string; days: number }[] = [
  { key: '7d', label: '7 days', days: 7 },
  { key: '14d', label: '14 days', days: 14 },
  { key: '30d', label: '1 month (30 days)', days: 30 },
  { key: '90d', label: '3 months (90 days)', days: 90 },
];

export const HOW_OFTEN_OPTIONS: { value: BillingCycle | 'custom'; label: string; shortLabel: string }[] = [
  { value: 'weekly', label: 'Weekly', shortLabel: 'week' },
  { value: 'monthly', label: 'Monthly', shortLabel: 'month' },
  { value: 'quarterly', label: 'Every 3 months', shortLabel: '3 months' },
  { value: 'half_yearly', label: 'Every 6 months', shortLabel: '6 months' },
  { value: 'yearly', label: 'Yearly', shortLabel: 'year' },
  { value: 'custom', label: 'Other', shortLabel: 'custom' },
];

export const SUBSCRIPTION_PLANS: PlatformCatalogEntry[] = [
  {
    name: 'Netflix',
    category: 'Streaming',
    plans: [
      { id: 'netflix-mobile', label: 'Mobile', amount: 149, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'netflix-basic', label: 'Basic', amount: 199, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'netflix-standard', label: 'Standard', amount: 499, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'netflix-premium', label: 'Premium', amount: 649, billingCycle: 'monthly', summary: 'Monthly' },
    ],
  },
  {
    name: 'Amazon Prime',
    aliases: ['prime', 'prime video', 'amazon prime video'],
    category: 'Streaming',
    plans: [
      { id: 'prime-monthly', label: 'Prime', amount: 299, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'prime-quarterly', label: 'Prime', amount: 599, billingCycle: 'quarterly', summary: 'Every 3 months' },
      { id: 'prime-yearly', label: 'Prime', amount: 1499, billingCycle: 'yearly', summary: 'Yearly' },
      { id: 'prime-lite', label: 'Prime Lite', amount: 799, billingCycle: 'yearly', summary: 'Yearly' },
      { id: 'prime-shopping', label: 'Shopping Edition', amount: 399, billingCycle: 'yearly', summary: 'Yearly' },
    ],
  },
  {
    name: 'JioHotstar',
    aliases: ['hotstar', 'disney+ hotstar', 'jio hotstar'],
    category: 'Streaming',
    plans: [
      { id: 'hotstar-mobile-m', label: 'Mobile', amount: 79, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'hotstar-mobile-q', label: 'Mobile', amount: 149, billingCycle: 'quarterly', summary: 'Every 3 months' },
      { id: 'hotstar-mobile-y', label: 'Mobile', amount: 499, billingCycle: 'yearly', summary: 'Yearly' },
      { id: 'hotstar-super-m', label: 'Super', amount: 149, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'hotstar-super-q', label: 'Super', amount: 349, billingCycle: 'quarterly', summary: 'Every 3 months' },
      { id: 'hotstar-super-y', label: 'Super', amount: 1099, billingCycle: 'yearly', summary: 'Yearly' },
      { id: 'hotstar-premium-m', label: 'Premium', amount: 299, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'hotstar-premium-q', label: 'Premium', amount: 699, billingCycle: 'quarterly', summary: 'Every 3 months' },
      { id: 'hotstar-premium-y', label: 'Premium', amount: 2199, billingCycle: 'yearly', summary: 'Yearly' },
    ],
  },
  {
    name: 'YouTube Premium',
    aliases: ['youtube', 'yt premium'],
    category: 'Streaming',
    plans: [
      { id: 'yt-individual', label: 'Individual', amount: 149, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'yt-two-person', label: 'Two-person', amount: 219, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'yt-family', label: 'Family', amount: 299, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'yt-student', label: 'Student', amount: 89, billingCycle: 'monthly', summary: 'Monthly' },
    ],
  },
  {
    name: 'Spotify',
    aliases: ['spotify premium'],
    category: 'Music',
    plans: [
      { id: 'spotify-standard', label: 'Standard', amount: 139, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'spotify-platinum', label: 'Platinum', amount: 299, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'spotify-student', label: 'Student', amount: 69, billingCycle: 'monthly', summary: 'Monthly' },
    ],
  },
  {
    name: 'SonyLIV',
    aliases: ['sony liv'],
    category: 'Streaming',
    plans: [
      { id: 'sonyliv-premium-m', label: 'Premium', amount: 399, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'sonyliv-premium-y', label: 'Premium', amount: 1499, billingCycle: 'yearly', summary: 'Yearly' },
      { id: 'sonyliv-mobile-y', label: 'Mobile Only', amount: 699, billingCycle: 'yearly', summary: 'Yearly' },
    ],
  },
  {
    name: 'ZEE5',
    aliases: ['zee 5', 'zee5 all access'],
    category: 'Streaming',
    plans: [
      { id: 'zee5-all-m', label: 'All Access', amount: 299, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'zee5-all-y', label: 'All Access', amount: 1499, billingCycle: 'yearly', summary: 'Yearly' },
    ],
  },
  {
    name: 'ChatGPT',
    aliases: ['openai', 'chatgpt go', 'chatgpt plus'],
    category: 'Software',
    plans: [
      { id: 'chatgpt-go', label: 'Go', amount: 399, billingCycle: 'monthly', summary: 'Monthly' },
      { id: 'chatgpt-plus', label: 'Plus', amount: 1999, billingCycle: 'monthly', summary: 'Monthly' },
    ],
  },
];

// Keep backwards-compatible alias name for clarity if needed.
export const SUBSCRIPTION_CATALOG = SUBSCRIPTION_PLANS;

export function findPlatformPlans(appName: string): PlatformCatalogEntry | undefined {
  const q = appName.trim().toLowerCase();
  if (!q) return undefined;
  return SUBSCRIPTION_PLANS.find((entry) => {
    const primary = entry.name.toLowerCase();
    if (q === primary || q.includes(primary) || primary.includes(q)) return true;
    return entry.aliases?.some((a) => q === a || q.includes(a)) ?? false;
  });
}

export const findCatalogEntry = findPlatformPlans;

export function formatHowOften(cycle: BillingCycle | 'custom', customMonths?: number): string {
  switch (cycle) {
    case 'weekly':
      return 'Weekly';
    case 'monthly':
      return 'Monthly';
    case 'quarterly':
      return 'Every 3 months';
    case 'half_yearly':
      return 'Every 6 months';
    case 'yearly':
      return 'Yearly';
    case 'custom': {
      const m = Math.max(1, Math.round(customMonths ?? 1));
      return m === 1 ? 'Monthly' : `Every ${m} months`;
    }
    default:
      return 'Monthly';
  }
}

export function calculateNextChargeDate(
  purchaseDateIso: string,
  cycle: BillingCycle,
  options: {
    isTrial?: boolean;
    trialDuration?: TrialDurationKey;
    customMonths?: number;
  } = {}
): string {
  const start = parseIsoDate(purchaseDateIso);
  if (options.isTrial) {
    const days =
      TRIAL_DURATIONS.find((d) => d.key === options.trialDuration)?.days ?? 7;
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + days);
    return dateToIso(end);
  }
  if (cycle === 'weekly') {
    const next = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
    return dateToIso(next);
  }
  const monthsToAdd = getIntervalMonths(cycle, options.customMonths);
  const targetMonth = start.getMonth() + monthsToAdd;
  const lastDayOfTarget = new Date(start.getFullYear(), targetMonth + 1, 0).getDate();
  const next = new Date(
    start.getFullYear(),
    targetMonth,
    Math.min(start.getDate(), lastDayOfTarget)
  );
  return dateToIso(next);
}
