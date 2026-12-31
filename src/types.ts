export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'CAD' | 'AUD';

export type SubscriptionCategory =
  | 'Streaming'
  | 'Software'
  | 'Cloud'
  | 'Music'
  | 'Fitness'
  | 'News'
  | 'Shopping'
  | 'Utilities'
  | 'Other';

export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'half_yearly' | 'yearly';

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled';

export type PayViaMethod =
  | 'UPI AutoPay'
  | 'Card'
  | 'Google Play'
  | 'Apple App Store'
  | 'Other';

export type PaymentRail =
  | 'UPI AutoPay'
  | 'Card e-mandate'
  | 'Google Play'
  | 'Apple Subscriptions'
  | 'Netbanking SI'
  | 'Direct Billing';

export type UPIAppTag = 'PhonePe' | 'GPay' | 'Paytm' | 'BHIM' | 'Other';

export type UPICapType = 'fixed' | 'variable';

export type SubscriptionPlan = 'keep' | 'cancel';

export type EventType =
  | 'created'
  | 'renewed'
  | 'updated'
  | 'paused'
  | 'cancelled'
  | 'reactivated'
  | 'proof_added'
  | 'price_change';

export type TicketType = 'help' | 'contact' | 'complaint';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  currency: CurrencyCode;
  monthlyBudget: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderSettings {
  uid: string;
  emailEnabled: boolean;
  inAppEnabled: boolean;
  daysBefore: 1 | 3 | 7 | 14;
  leadDays: number[];
  hinglish: boolean;
  lastCheckup: string;
  priceHikeAlerts: boolean;
  weeklyDigest: boolean;
  quietHoursEnabled: boolean;
  reminderTime: string;
  updatedAt?: unknown;
}

export interface Subscription {
  id: string;
  ownerId: string;
  name: string;
  category: SubscriptionCategory;
  amount: number;
  billingCycle: BillingCycle;
  billingIntervalMonths?: number;
  nextRenewalDate: string;
  status: SubscriptionStatus;
  trial: boolean;
  payVia: PayViaMethod;
  paymentRail?: PaymentRail;
  upiApp?: UPIAppTag;
  mandateRef?: string;
  upiCapType?: UPICapType;
  mandateValidUntil?: string;
  plan: SubscriptionPlan;
  cancelledOn: string;
  paymentMethod: string;
  vendorUrl: string;
  cancelSteps: string;
  notes: string;
  proofRef: string;
  proofDate: string;
  proofNote: string;
  reminderDaysBefore: 0 | 1 | 3 | 7 | 14;
  previousAmount?: number;
  priceChangedOn?: string;
  lastUsedCheckMonth?: string;
  lastUsedAnswer?: 'yes' | 'no' | '';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionEvent {
  id: string;
  ownerId: string;
  subId: string;
  type: EventType;
  title: string;
  amount: number;
  eventDate: string;
  details: string;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  ownerId: string;
  type: TicketType;
  subject: string;
  message: string;
  contactEmail: string;
  status: 'open' | 'in_review' | 'resolved';
  createdAt?: unknown;
}

export const CURRENCIES: { code: CurrencyCode; label: string; symbol: string }[] = [
  { code: 'INR', label: 'Indian Rupee (₹)', symbol: '₹' },
  { code: 'USD', label: 'US Dollar ($)', symbol: '$' },
  { code: 'EUR', label: 'Euro (€)', symbol: '€' },
  { code: 'GBP', label: 'British Pound (£)', symbol: '£' },
  { code: 'CAD', label: 'Canadian Dollar (CA$)', symbol: 'CA$' },
  { code: 'AUD', label: 'Australian Dollar (A$)', symbol: 'A$' },
];

export const CATEGORIES: SubscriptionCategory[] = [
  'Streaming',
  'Software',
  'Cloud',
  'Music',
  'Fitness',
  'News',
  'Shopping',
  'Utilities',
  'Other',
];

export const PAY_VIA_OPTIONS: PayViaMethod[] = [
  'UPI AutoPay',
  'Card',
  'Google Play',
  'Apple App Store',
  'Other',
];

export const PAYMENT_RAILS: PaymentRail[] = [
  'UPI AutoPay',
  'Card e-mandate',
  'Google Play',
  'Apple Subscriptions',
  'Netbanking SI',
  'Direct Billing',
];

export const UPI_APP_TAGS: UPIAppTag[] = ['PhonePe', 'GPay', 'Paytm', 'BHIM', 'Other'];

export interface PaymentRailMeta {
  where: string;
  revokePath: string;
  steps: string[];
}

export const PAYMENT_RAIL_META: Record<PaymentRail, PaymentRailMeta> = {
  'UPI AutoPay': {
    where: 'Inside your UPI app',
    revokePath: 'UPI app → Profile → Autopay → Select merchant → Pause/Revoke',
    steps: [
      'Open the UPI app used to approve AutoPay (PhonePe, GPay, Paytm, or BHIM).',
      'Go to Profile → Autopay / Mandates.',
      'Select this merchant and tap Pause or Revoke mandate (approve with UPI PIN).',
      'Also cancel inside the service’s own app or website and save proof.',
    ],
  },
  'Card e-mandate': {
    where: 'Card issuer portal / SIHub',
    revokePath: 'Card app / NetBanking → E-mandates / Recurring payments → Cancel',
    steps: [
      'Open your bank’s card app or Internet Banking (or issuer e-mandate portal).',
      'Go to E-mandates / Standing Instructions / Recurring Payments.',
      'Find this merchant and revoke or cancel the mandate (OTP/AFA required).',
      'Also cancel inside the merchant’s billing settings and save confirmation.',
    ],
  },
  'Google Play': {
    where: 'Google Play Store',
    revokePath: 'Play Store → Profile → Payments & subscriptions → Subscriptions',
    steps: [
      'Open Google Play Store and tap your profile icon.',
      'Go to Payments & subscriptions → Subscriptions.',
      'Select this subscription and tap Cancel subscription.',
      'Save the confirmation email or screenshot.',
    ],
  },
  'Apple Subscriptions': {
    where: 'iOS / Apple ID Settings',
    revokePath: 'iOS Settings → Apple ID → Subscriptions → Cancel',
    steps: [
      'Open iPhone/iPad Settings and tap your name (Apple ID).',
      'Tap Subscriptions.',
      'Select this subscription and tap Cancel Subscription.',
      'Save a screenshot showing the expiry date.',
    ],
  },
  'Netbanking SI': {
    where: 'Bank NetBanking',
    revokePath: 'NetBanking → Payments → Standing Instructions / Auto-debit → Stop',
    steps: [
      'Log in to your bank’s NetBanking portal or mobile banking app.',
      'Open Payments / BillPay → Standing Instructions or Auto-debit mandates.',
      'Select this merchant and choose Delete / Cancel / Stop SI (verify with OTP).',
      'Keep the reference number or confirmation screenshot.',
    ],
  },
  'Direct Billing': {
    where: 'Merchant website / app',
    revokePath: 'Merchant app/site → Account / Billing → Cancel plan',
    steps: [
      'Sign in to the merchant’s website or app directly.',
      'Open Account, Membership, or Billing settings and cancel auto-renewal.',
      'If no button exists, email support requesting written cancellation.',
      'Save the confirmation reply or screenshot as proof.',
    ],
  },
};

export function paymentRailToPayVia(rail: PaymentRail): PayViaMethod {
  switch (rail) {
    case 'UPI AutoPay':
      return 'UPI AutoPay';
    case 'Card e-mandate':
      return 'Card';
    case 'Google Play':
      return 'Google Play';
    case 'Apple Subscriptions':
      return 'Apple App Store';
    case 'Netbanking SI':
    case 'Direct Billing':
    default:
      return 'Other';
  }
}

export function payViaToPaymentRail(payVia: PayViaMethod): PaymentRail {
  switch (payVia) {
    case 'UPI AutoPay':
      return 'UPI AutoPay';
    case 'Card':
      return 'Card e-mandate';
    case 'Google Play':
      return 'Google Play';
    case 'Apple App Store':
      return 'Apple Subscriptions';
    case 'Other':
    default:
      return 'Direct Billing';
  }
}

export function getPaymentRail(
  sub: Pick<Subscription, 'payVia' | 'paymentRail'>
): PaymentRail {
  if (sub.paymentRail && (PAYMENT_RAILS as readonly string[]).includes(sub.paymentRail)) {
    return sub.paymentRail;
  }
  return payViaToPaymentRail(sub.payVia);
}

export function formatPaymentRailBadge(
  sub: Pick<Subscription, 'payVia' | 'paymentRail' | 'upiApp'>
): string {
  const rail = getPaymentRail(sub);
  if (rail === 'UPI AutoPay' && sub.upiApp) {
    return `UPI AutoPay · ${sub.upiApp}`;
  }
  return rail;
}

export function isPaymentRail(val: unknown): val is PaymentRail {
  return typeof val === 'string' && (PAYMENT_RAILS as readonly string[]).includes(val);
}

export function isUpiAppTag(val: unknown): val is UPIAppTag {
  return typeof val === 'string' && (UPI_APP_TAGS as readonly string[]).includes(val);
}

export function isUpiCapType(val: unknown): val is UPICapType {
  return val === 'fixed' || val === 'variable';
}

export function clampIntervalMonths(val: unknown): number | undefined {
  const n = Math.round(Number(val));
  if (!Number.isFinite(n) || n < 1 || n > 12) return undefined;
  return n;
}

export const POPULAR_APPS: string[] = [
  'Netflix',
  'Amazon Prime',
  'JioHotstar',
  'YouTube Premium',
  'Spotify',
  'Apple Music',
  'ChatGPT',
  'Canva',
  'Google One',
  'iCloud+',
  'Gym',
];

export interface QuickAddApp {
  name: string;
  category: SubscriptionCategory;
}

export const INDIAN_QUICK_ADD_APPS: QuickAddApp[] = [
  { name: 'Netflix', category: 'Streaming' },
  { name: 'Amazon Prime', category: 'Streaming' },
  { name: 'JioHotstar', category: 'Streaming' },
  { name: 'SonyLIV', category: 'Streaming' },
  { name: 'ZEE5', category: 'Streaming' },
  { name: 'YouTube Premium', category: 'Streaming' },
  { name: 'Spotify', category: 'Music' },
  { name: 'Apple Music', category: 'Music' },
  { name: 'ChatGPT', category: 'Software' },
  { name: 'Canva', category: 'Software' },
  { name: 'Google One', category: 'Cloud' },
  { name: 'iCloud+', category: 'Cloud' },
  { name: 'Gym', category: 'Fitness' },
];

export const CANCEL_STEPS_BY_PAY_VIA: Record<PayViaMethod, string[]> = {
  'UPI AutoPay': PAYMENT_RAIL_META['UPI AutoPay'].steps,
  'Google Play': PAYMENT_RAIL_META['Google Play'].steps,
  'Apple App Store': PAYMENT_RAIL_META['Apple Subscriptions'].steps,
  Card: PAYMENT_RAIL_META['Card e-mandate'].steps,
  Other: PAYMENT_RAIL_META['Direct Billing'].steps,
};

export const CYCLES_PER_YEAR: Record<BillingCycle, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  half_yearly: 2,
  yearly: 1,
};

export function getCyclesPerYear(cycle: BillingCycle, intervalMonths?: number): number {
  if (cycle === 'weekly') return 52;
  const clamped = clampIntervalMonths(intervalMonths);
  if (clamped) return 12 / clamped;
  return CYCLES_PER_YEAR[cycle] ?? 12;
}

export function getIntervalMonths(cycle: BillingCycle, intervalMonths?: number): number {
  const clamped = clampIntervalMonths(intervalMonths);
  if (clamped) return clamped;
  if (cycle === 'quarterly') return 3;
  if (cycle === 'half_yearly') return 6;
  if (cycle === 'yearly') return 12;
  return 1;
}

export function inferCategory(name: string): SubscriptionCategory {
  const n = name.toLowerCase();
  if (/netflix|hotstar|prime video|sony|zee|hulu|max|crunchyroll|disney|paramount|youtube/.test(n)) {
    return 'Streaming';
  }
  if (/spotify|jiosaavn|apple music|music|gaana|wynk/.test(n)) {
    return 'Music';
  }
  if (/icloud|google one|dropbox|drive|cloud/.test(n)) {
    return 'Cloud';
  }
  if (/gym|fit|cult|peloton/.test(n)) {
    return 'Fitness';
  }
  if (/news|times|hindu|mint/.test(n)) {
    return 'News';
  }
  if (/swiggy|zomato|amazon|flipkart|shopping/.test(n)) {
    return 'Shopping';
  }
  if (/chatgpt|claude|adobe|notion|canva|duolingo|xbox|software/.test(n)) {
    return 'Software';
  }
  if (/airtel|jio|wifi|broadband|bill/.test(n)) {
    return 'Utilities';
  }
  return 'Other';
}

export function formatMoney(amount: number, currency: CurrencyCode = 'INR'): string {
  const rounded = Math.round(amount);
  if (currency === 'INR') {
    return `₹${rounded.toLocaleString('en-IN')}`;
  }
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: rounded % 1 === 0 ? 0 : 2,
    }).format(amount);
  } catch {
    return `₹${rounded.toLocaleString('en-IN')}`;
  }
}

export function formatCycleLabel(cycle: BillingCycle, intervalMonths?: number): string {
  if (cycle === 'weekly') return 'Weekly';
  const clamped = clampIntervalMonths(intervalMonths);
  if (clamped) {
    if (clamped === 1) return 'Monthly';
    if (clamped === 12) return 'Yearly';
    return `Every ${clamped} months`;
  }
  if (cycle === 'quarterly') return 'Every 3 months';
  if (cycle === 'half_yearly') return 'Every 6 months';
  if (cycle === 'yearly') return 'Yearly';
  return 'Monthly';
}

export function toAnnualAmount(
  amount: number,
  cycle: BillingCycle,
  intervalMonths?: number
): number {
  return amount * getCyclesPerYear(cycle, intervalMonths);
}

export function toMonthlyAmount(
  amount: number,
  cycle: BillingCycle,
  intervalMonths?: number
): number {
  return toAnnualAmount(amount, cycle, intervalMonths) / 12;
}

export function getTodayIso(): string {
  return dateToIso(new Date());
}

export function dateToIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(isoDate: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return new Date();
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getTodayStart(): Date {
  return parseIsoDate(getTodayIso());
}

export function addDaysIso(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() + days);
  return dateToIso(now);
}

export function formatDisplayDate(dateOrIso: Date | string): string {
  const dt = typeof dateOrIso === 'string' ? parseIsoDate(dateOrIso) : dateOrIso;
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function occurrenceAfter(
  sub: Pick<Subscription, 'nextRenewalDate' | 'billingCycle' | 'billingIntervalMonths'>,
  step: number
): Date {
  const start = parseIsoDate(sub.nextRenewalDate);
  if (sub.billingCycle === 'weekly') {
    return new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7 * step);
  }
  const monthsPerCycle = getIntervalMonths(sub.billingCycle, sub.billingIntervalMonths);
  const monthOffset = start.getMonth() + step * monthsPerCycle;
  const lastDayOfTarget = new Date(start.getFullYear(), monthOffset + 1, 0).getDate();
  return new Date(start.getFullYear(), monthOffset, Math.min(start.getDate(), lastDayOfTarget));
}

export function isSubCancelled(sub: Pick<Subscription, 'cancelledOn' | 'status'>): boolean {
  return Boolean(sub.cancelledOn) || sub.status === 'cancelled';
}

export function nextPaymentDate(
  sub: Pick<Subscription, 'nextRenewalDate' | 'billingCycle' | 'billingIntervalMonths' | 'trial'>
): Date {
  if (sub.trial) return parseIsoDate(sub.nextRenewalDate);
  const today = getTodayStart();
  let step = 0;
  while (occurrenceAfter(sub, step) < today && step < 400) {
    step += 1;
  }
  return occurrenceAfter(sub, step);
}

export function cancelByDate(
  sub: Pick<Subscription, 'nextRenewalDate' | 'billingCycle' | 'billingIntervalMonths' | 'trial'>
): Date {
  const next = nextPaymentDate(sub);
  return new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
}

export function daysUntil(dateOrIso: Date | string): number {
  const target = typeof dateOrIso === 'string' ? parseIsoDate(dateOrIso) : dateOrIso;
  const today = getTodayStart();
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

export function isExpiredTrial(
  sub: Pick<Subscription, 'trial' | 'cancelledOn' | 'status' | 'nextRenewalDate'>
): boolean {
  return sub.trial && !isSubCancelled(sub) && parseIsoDate(sub.nextRenewalDate) < getTodayStart();
}

export function getCancelStatus(sub: Subscription): { text: string; urgent: boolean } {
  if (isSubCancelled(sub)) return { text: 'Cancelled', urgent: false };
  if (isExpiredTrial(sub)) return { text: 'Trial ended. Did you keep it?', urgent: true };
  const cDate = cancelByDate(sub);
  const diff = daysUntil(cDate);
  if (diff < 0) return { text: 'Payment due today. Check your account.', urgent: true };
  if (diff === 0) return { text: 'Cancel today', urgent: true };
  return { text: `Cancel by ${formatDisplayDate(cDate)}`, urgent: diff <= 3 };
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getTrialCountdown(sub: Subscription): {
  daysLeft: number;
  countdownLabel: string;
  warningText: string;
  urgent: boolean;
} | null {
  if (!sub.trial || isSubCancelled(sub)) return null;
  const endDays = daysUntil(sub.nextRenewalDate);
  const cDate = cancelByDate(sub);
  const cancelDays = daysUntil(cDate);
  if (endDays < 0) {
    return {
      daysLeft: endDays,
      countdownLabel: 'Trial ended',
      warningText: 'Check your account and mark whether you kept or cancelled it.',
      urgent: true,
    };
  }
  const countdownLabel =
    endDays === 0 ? 'Ends today' : endDays === 1 ? '1 day left' : `${endDays} days left`;
  const warningText =
    cancelDays <= 0
      ? `Cancel today (${formatDisplayDate(cDate)}) to avoid being charged.`
      : `Cancel by ${formatDisplayDate(cDate)} to avoid being charged.`;
  return {
    daysLeft: endDays,
    countdownLabel,
    warningText,
    urgent: cancelDays <= 3,
  };
}

export function getPriceRiseInfo(sub: Subscription): {
  previousAmount: number;
  currentAmount: number;
  deltaPerCycle: number;
  extraPerYear: number;
} | null {
  if (isSubCancelled(sub)) return null;
  const prev = Number(sub.previousAmount) || 0;
  if (prev <= 0 || sub.amount <= prev) return null;
  const deltaPerCycle = sub.amount - prev;
  return {
    previousAmount: prev,
    currentAmount: sub.amount,
    deltaPerCycle,
    extraPerYear: toAnnualAmount(deltaPerCycle, sub.billingCycle, sub.billingIntervalMonths),
  };
}

export function normalizePlanKey(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function findDuplicateActivePlans(
  subs: Subscription[],
  candidateName: string,
  excludeId?: string
): Subscription[] {
  const key = normalizePlanKey(candidateName);
  if (!key) return [];
  return subs.filter(
    (s) =>
      s.id !== excludeId &&
      !isSubCancelled(s) &&
      normalizePlanKey(s.name) === key
  );
}

export function getDuplicateActiveIds(subs: Subscription[]): Set<string> {
  const groups = new Map<string, string[]>();
  subs.forEach((s) => {
    if (isSubCancelled(s)) return;
    const key = normalizePlanKey(s.name);
    if (!key) return;
    const list = groups.get(key) ?? [];
    list.push(s.id);
    groups.set(key, list);
  });
  const dupes = new Set<string>();
  groups.forEach((ids) => {
    if (ids.length > 1) {
      ids.forEach((id) => dupes.add(id));
    }
  });
  return dupes;
}

export function calculateTotals(subs: Subscription[]): {
  month: number;
  year: number;
  saved: number;
} {
  let activeYear = 0;
  let savedYear = 0;
  subs.forEach((s) => {
    const annual = toAnnualAmount(s.amount, s.billingCycle, s.billingIntervalMonths);
    if (isSubCancelled(s)) {
      savedYear += annual;
    } else {
      activeYear += annual;
    }
  });
  return { month: activeYear / 12, year: activeYear, saved: savedYear };
}

export function getOccurrencesInMonth(
  sub: Subscription,
  year: number,
  month: number
): number[] {
  if (isSubCancelled(sub)) return [];
  const start = parseIsoDate(sub.nextRenewalDate);
  const endOfMonth = new Date(year, month + 1, 0);
  const days: number[] = [];
  for (let step = 0; step < 400; step += 1) {
    const dt = sub.trial ? start : occurrenceAfter(sub, step);
    if (dt > endOfMonth) break;
    if (dt.getFullYear() === year && dt.getMonth() === month) {
      days.push(dt.getDate());
    }
    if (sub.trial) break;
  }
  return days;
}

export function formatReminderMessage(
  sub: Subscription,
  hinglish: boolean,
  currency: CurrencyCode = 'INR',
  paymentDateOverride?: Date
): string {
  const payDate = formatDisplayDate(paymentDateOverride ?? nextPaymentDate(sub));
  const money = formatMoney(sub.amount, currency);
  return hinglish
    ? `${payDate} ko ${sub.name} ka ${money} katega. Rakhna hai ya band karna hai?`
    : `${sub.name} will charge ${money} on ${payDate}. Keep it or cancel it?`;
}

export function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ICS_RENEWAL_COUNTS: Record<BillingCycle, number> = {
  weekly: 52,
  monthly: 12,
  quarterly: 4,
  half_yearly: 2,
  yearly: 2,
};

export function downloadIcsReminders(
  subs: Subscription[],
  leadDays: number[] = [3, 1],
  hinglish: boolean = false,
  currency: CurrencyCode = 'INR'
): boolean {
  const toIcsDate = (d: Date) => dateToIso(d).replace(/-/g, '');
  const escapeIcs = (s: string) =>
    s
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/([;,])/g, '\\$1');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');
  const today = getTodayStart();

  // Always include 72h (decision window) and 24h (final cancel/skip window) alarms.
  const extraLeadDays = Array.from(
    new Set(
      leadDays
        .filter((d) => Number.isFinite(d) && d > 0 && d !== 3 && d !== 1)
        .map((d) => Math.floor(d))
    )
  ).sort((a, b) => b - a);

  const events = subs.flatMap((s) => {
    if (isSubCancelled(s)) return [];

    const payDates: Date[] = [];
    if (s.trial) {
      const payDate = parseIsoDate(s.nextRenewalDate);
      if (payDate >= today) {
        payDates.push(payDate);
      }
    } else {
      const count = ICS_RENEWAL_COUNTS[s.billingCycle] ?? 12;
      let step = 0;
      while (step < 1000 && payDates.length < count) {
        const payDate = occurrenceAfter(s, step);
        if (payDate >= today) {
          payDates.push(payDate);
        }
        step += 1;
      }
    }

    const rail = getPaymentRail(s);
    const meta = PAYMENT_RAIL_META[rail];
    const railDetail = formatPaymentRailBadge(s);
    const mandateLine = s.mandateRef ? `Mandate ref: ${s.mandateRef}` : '';
    const summaryLabel = s.trial
      ? `ByeFee: ${s.name} trial ends (${formatMoney(s.amount, currency)})`
      : `ByeFee: ${s.name} renews (${formatMoney(s.amount, currency)})`;

    return payDates.flatMap((payDate) => {
      const end = new Date(payDate.getFullYear(), payDate.getMonth(), payDate.getDate() + 1);
      const baseMsg = formatReminderMessage(s, hinglish, currency, payDate);
      const descLines = [
        baseMsg,
        `Payment rail: ${railDetail}`,
        ...(mandateLine ? [mandateLine] : []),
        `How to cancel/revoke: ${meta.revokePath}`,
        ...meta.steps.map((step, i) => `${i + 1}. ${step}`),
      ];
      const desc = descLines.join('\n');

      const decisionAlarm = [
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcs(`72h decision window — ${s.name} (${railDetail}): ${meta.revokePath}`)}`,
        'TRIGGER:-PT72H',
        'END:VALARM',
      ];
      const finalAlarm = [
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcs(`24h final cancel/skip window — ${s.name} (${railDetail}): ${meta.revokePath}`)}`,
        'TRIGGER:-PT24H',
        'END:VALARM',
      ];
      const extraAlarms = extraLeadDays.flatMap((days) => [
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcs(`${days}d reminder — ${baseMsg}`)}`,
        `TRIGGER:-PT${days * 24}H`,
        'END:VALARM',
      ]);

      return [
        'BEGIN:VEVENT',
        `UID:${s.id}-${toIcsDate(payDate)}@byefee`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${toIcsDate(payDate)}`,
        `DTEND;VALUE=DATE:${toIcsDate(end)}`,
        `SUMMARY:${escapeIcs(summaryLabel)}`,
        `DESCRIPTION:${escapeIcs(desc)}`,
        ...extraAlarms,
        ...decisionAlarm,
        ...finalAlarm,
        'END:VEVENT',
      ];
    });
  });

  if (!events.length) return false;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ByeFee//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  downloadFile('byefee-reminders.ics', ics, 'text/calendar');
  return true;
}

export interface ComplaintFollowUp {
  label: string;
  isoDate: string;
  displayDate: string;
  note: string;
}

export interface ComplaintDraftOptions {
  chargeDate?: string;
  transactionRef?: string;
  proofRef?: string;
}

export function buildComplaintDraft(
  sub: Subscription,
  currency: CurrencyCode = 'INR',
  options: ComplaintDraftOptions = {}
): { subject: string; body: string; followUps: ComplaintFollowUp[] } {
  const chargeIso =
    options.chargeDate && isValidIsoDate(options.chargeDate) ? options.chargeDate : getTodayIso();
  const baseDate = parseIsoDate(chargeIso);

  const addDays = (offset: number): ComplaintFollowUp['isoDate'] => {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    return dateToIso(dt);
  };

  const cancelledPhrase = sub.cancelledOn
    ? ` on ${formatDisplayDate(new Date(sub.cancelledOn))}`
    : '';
  const refLine = options.transactionRef?.trim()
    ? `Transaction / UTR reference: ${options.transactionRef.trim()}`
    : 'Transaction / UTR reference: [add if shown in your bank or UPI app]';
  const proofLine = options.proofRef?.trim()
    ? `Cancellation proof file (saved on my device): ${options.proofRef.trim()}`
    : 'Cancellation proof: [attach your screenshot or confirmation email]';

  const d0 = addDays(0);
  const d3 = addDays(3);
  const d7 = addDays(7);
  const d30 = addDays(30);

  const followUps: ComplaintFollowUp[] = [
    {
      label: 'Day 0 — Send complaint',
      isoDate: d0,
      displayDate: formatDisplayDate(d0),
      note: `Email or raise a ticket with ${sub.name} and attach your cancellation proof.`,
    },
    {
      label: 'Day 3 — First follow-up',
      isoDate: d3,
      displayDate: formatDisplayDate(d3),
      note: `If ${sub.name} has not replied or confirmed a refund, reply on the same thread asking for an update.`,
    },
    {
      label: 'Day 7 — Bank / UPI dispute',
      isoDate: d7,
      displayDate: formatDisplayDate(d7),
      note: `If unresolved, raise a dispute in your ${sub.payVia} app, card issuer, or bank using the complaint thread and proof.`,
    },
    {
      label: 'Day 30 — Ombudsman review',
      isoDate: d30,
      displayDate: formatDisplayDate(d30),
      note: 'If a regulated bank or UPI dispute is still unresolved after 30 days, check RBI Integrated Ombudsman (cms.rbi.org.in).',
    },
  ];

  const subject = `Charged after cancellation: ${sub.name} (${formatMoney(sub.amount, currency)})`;
  const body = [
    `Subject: ${subject}`,
    '',
    'Hello,',
    '',
    `I cancelled my ${sub.name} (${sub.billingCycle}) subscription${cancelledPhrase}. I was still charged ${formatMoney(sub.amount, currency)} on ${formatDisplayDate(chargeIso)} through ${sub.payVia}.`,
    '',
    refLine,
    proofLine,
    '',
    'Please stop any future recurring charges immediately and refund this amount to my original payment method. Please confirm in writing with a ticket/reference number.',
    '',
    'If I do not receive a confirmation within 3 days, I will follow up on this request and, if unresolved after 7 days, escalate the charge through my bank or payment app.',
    '',
    'Thank you.',
    '',
    '---',
    'Personal follow-up schedule (remove before sending):',
    ...followUps.map((f) => `- ${f.displayDate}: ${f.label} — ${f.note}`),
  ].join('\n');

  return { subject, body, followUps };
}

export function downloadComplaintDraft(
  sub: Subscription,
  currency: CurrencyCode = 'INR',
  options: ComplaintDraftOptions = {}
): void {
  const { body } = buildComplaintDraft(sub, currency, options);
  downloadFile(
    `complaint-${sub.name.replace(/\W+/g, '-')}.txt`,
    body,
    'text/plain'
  );
}

export function downloadFollowUpIcs(sub: Subscription, followUps: ComplaintFollowUp[]): void {
  const toIcsDate = (iso: string) => iso.replace(/-/g, '');
  const escapeIcs = (s: string) => s.replace(/([\\;,])/g, '\\$1');
  const stamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, '');

  const events = followUps.flatMap((f, idx) => {
    const start = parseIsoDate(f.isoDate);
    const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    return [
      'BEGIN:VEVENT',
      `UID:${sub.id}-followup-${idx}@byefee`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${f.isoDate.replace(/-/g, '')}`,
      `DTEND;VALUE=DATE:${toIcsDate(dateToIso(end))}`,
      `SUMMARY:${escapeIcs(`ByeFee follow-up: ${sub.name} — ${f.label}`)}`,
      `DESCRIPTION:${escapeIcs(f.note)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcs(`${sub.name}: ${f.note}`)}`,
      'TRIGGER:-PT0M',
      'END:VALARM',
      'END:VEVENT',
    ];
  });

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ByeFee//EN',
    ...events,
    'END:VCALENDAR',
  ].join('\r\n');

  downloadFile(`followups-${sub.name.replace(/\W+/g, '-')}.ics`, ics, 'text/calendar');
}

export function isValidIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export function sanitizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
