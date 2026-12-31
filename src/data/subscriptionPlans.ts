import {
  BillingCycle,
  dateToIso,
  getIntervalMonths,
  parseIsoDate,
  SubscriptionCategory,
} from '../types';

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

export const SUBSCRIPTION_CATALOG: PlatformCatalogEntry[] = [
  {
    name: 'Netflix',
    category: 'Streaming',
    plans: [
      { id: 'netflix-mobile', label: 'Mobile', amount: 149, billingCycle: 'monthly', summary: '480p on 1 phone or tablet' },
      { id: 'netflix-basic', label: 'Basic', amount: 199, billingCycle: 'monthly', summary: '720p on 1 screen' },
      { id: 'netflix-standard', label: 'Standard', amount: 499, billingCycle: 'monthly', summary: '1080p on 2 screens' },
      { id: 'netflix-premium', label: 'Premium', amount: 649, billingCycle: 'monthly', summary: '4K on 4 screens' },
    ],
  },
  {
    name: 'Amazon Prime',
    aliases: ['prime', 'prime video', 'amazon prime video'],
    category: 'Streaming',
    plans: [
      { id: 'prime-monthly', label: 'Prime Monthly', amount: 299, billingCycle: 'monthly', summary: 'Full Prime benefits' },
      { id: 'prime-quarterly', label: 'Prime 3 months', amount: 599, billingCycle: 'quarterly', summary: 'Billed every 3 months' },
      { id: 'prime-yearly', label: 'Prime Yearly', amount: 1499, billingCycle: 'yearly', summary: 'Full Prime for 1 year' },
      { id: 'prime-lite', label: 'Prime Lite', amount: 799, billingCycle: 'yearly', summary: 'Yearly with limited screens' },
    ],
  },
  {
    name: 'JioHotstar',
    aliases: ['hotstar', 'disney+ hotstar', 'jio hotstar'],
    category: 'Streaming',
    plans: [
      { id: 'hotstar-mobile-q', label: 'Mobile (3 mo)', amount: 149, billingCycle: 'quarterly', summary: '1 mobile screen' },
      { id: 'hotstar-mobile-y', label: 'Mobile (Yearly)', amount: 499, billingCycle: 'yearly', summary: '1 mobile screen' },
      { id: 'hotstar-super-q', label: 'Super (3 mo)', amount: 299, billingCycle: 'quarterly', summary: '2 screens, Full HD' },
      { id: 'hotstar-super-y', label: 'Super (Yearly)', amount: 899, billingCycle: 'yearly', summary: '2 screens, Full HD' },
      { id: 'hotstar-premium-m', label: 'Premium (Monthly)', amount: 299, billingCycle: 'monthly', summary: '4 screens, ad-free' },
      { id: 'hotstar-premium-y', label: 'Premium (Yearly)', amount: 1499, billingCycle: 'yearly', summary: '4 screens, ad-free' },
    ],
  },
  {
    name: 'YouTube Premium',
    aliases: ['youtube', 'yt premium'],
    category: 'Streaming',
    plans: [
      { id: 'yt-student', label: 'Student', amount: 89, billingCycle: 'monthly', summary: 'For verified students' },
      { id: 'yt-individual', label: 'Individual', amount: 149, billingCycle: 'monthly', summary: '1 account, ad-free' },
      { id: 'yt-family', label: 'Family', amount: 299, billingCycle: 'monthly', summary: 'Up to 5 family members' },
    ],
  },
  {
    name: 'Spotify',
    aliases: ['spotify premium'],
    category: 'Music',
    plans: [
      { id: 'spotify-student', label: 'Student', amount: 59, billingCycle: 'monthly', summary: '1 student account' },
      { id: 'spotify-individual', label: 'Individual', amount: 119, billingCycle: 'monthly', summary: '1 account, ad-free' },
      { id: 'spotify-duo', label: 'Duo', amount: 149, billingCycle: 'monthly', summary: '2 accounts' },
      { id: 'spotify-family', label: 'Family', amount: 179, billingCycle: 'monthly', summary: 'Up to 6 accounts' },
    ],
  },
  {
    name: 'SonyLIV',
    aliases: ['sony liv'],
    category: 'Streaming',
    plans: [
      { id: 'sonyliv-mobile-y', label: 'Mobile Only (Yearly)', amount: 699, billingCycle: 'yearly', summary: '1 mobile device' },
      { id: 'sonyliv-premium-m', label: 'Premium (Monthly)', amount: 399, billingCycle: 'monthly', summary: 'All devices' },
      { id: 'sonyliv-premium-y', label: 'Premium (Yearly)', amount: 1499, billingCycle: 'yearly', summary: 'All devices' },
    ],
  },
  {
    name: 'ZEE5',
    aliases: ['zee 5', 'zee5 all access'],
    category: 'Streaming',
    plans: [
      { id: 'zee5-all-m', label: 'Monthly', amount: 299, billingCycle: 'monthly', summary: 'All access' },
      { id: 'zee5-all-y', label: 'Yearly', amount: 1499, billingCycle: 'yearly', summary: 'All access' },
    ],
  },
  {
    name: 'ChatGPT',
    aliases: ['openai', 'chatgpt plus'],
    category: 'Software',
    plans: [
      { id: 'chatgpt-plus', label: 'Plus', amount: 1999, billingCycle: 'monthly', summary: 'Monthly subscription' },
    ],
  },
];

export function findCatalogEntry(appName: string): PlatformCatalogEntry | undefined {
  const q = appName.trim().toLowerCase();
  if (!q) return undefined;
  return SUBSCRIPTION_CATALOG.find((entry) => {
    const primary = entry.name.toLowerCase();
    if (q === primary || q.includes(primary) || primary.includes(q)) return true;
    return entry.aliases?.some((a) => q === a || q.includes(a)) ?? false;
  });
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
