import {
  INDIAN_QUICK_ADD_APPS,
  PAYMENT_RAIL_META,
  PAYMENT_RAILS,
  PaymentRail,
  PayViaMethod,
  payViaToPaymentRail,
  SubscriptionCategory,
} from '../types';

/**
 * Single editable cancel guides file.
 * - Update `lastChecked` (ISO date YYYY-MM-DD) when you review a guide.
 * - Flip `verified` to `true` only after you have personally checked the steps.
 * - All entries intentionally use general payment-rail steps until verified.
 */
export interface CancelGuide {
  slug: string;
  name: string;
  category: SubscriptionCategory;
  verified: boolean;
  lastChecked: string;
  note: string;
  stepsByMethod: Record<GuidePayMethod, string[]>;
}

export type GuidePayMethod = PaymentRail;

export const GUIDE_PAY_METHODS: GuidePayMethod[] = [...PAYMENT_RAILS];

export const MYUPI_NOTE = {
  title: 'Check your active UPI AutoPay apps',
  intro:
    'If you pay through UPI, you can see and pause all active autopay mandates directly inside your UPI app — no PIN or OTP is ever shared with ByeFee.',
  steps: [
    'Open your UPI app (PhonePe, Google Pay, Paytm, or BHIM).',
    'Open Autopay or Automatic Payments from your profile or settings.',
    'Select the app you want to stop and tap Pause or Revoke.',
    'Also cancel inside the app itself, and save a screenshot as proof.',
  ],
};

export function slugifyGuideName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\+/g, '-plus')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const DEFAULT_NOTE =
  'General steps based on how you pay. Exact menu names can differ by app version. Double-check inside the app and save a screenshot after cancelling.';

// Flip `verified: true` and update `lastChecked` after checking each app.
const DEFAULT_LAST_CHECKED = 'Not checked yet';

function buildDefaultStepsByMethod(): Record<GuidePayMethod, string[]> {
  return {
    'UPI AutoPay': [...PAYMENT_RAIL_META['UPI AutoPay'].steps],
    'Card e-mandate': [...PAYMENT_RAIL_META['Card e-mandate'].steps],
    'Google Play': [...PAYMENT_RAIL_META['Google Play'].steps],
    'Apple Subscriptions': [...PAYMENT_RAIL_META['Apple Subscriptions'].steps],
    'Netbanking SI': [...PAYMENT_RAIL_META['Netbanking SI'].steps],
    'Direct Billing': [...PAYMENT_RAIL_META['Direct Billing'].steps],
  };
}

export const CANCEL_GUIDES: CancelGuide[] = INDIAN_QUICK_ADD_APPS.map((app) => ({
  slug: slugifyGuideName(app.name),
  name: app.name,
  category: app.category,
  verified: false,
  lastChecked: DEFAULT_LAST_CHECKED,
  note: DEFAULT_NOTE,
  stepsByMethod: buildDefaultStepsByMethod(),
}));

export function findGuideBySlug(rawSlug: string): CancelGuide | undefined {
  let decoded = rawSlug;
  try {
    decoded = decodeURIComponent(rawSlug);
  } catch {
    decoded = rawSlug;
  }
  const normalized = slugifyGuideName(decoded);
  return CANCEL_GUIDES.find((g) => g.slug === normalized);
}

export function findGuideForSubscriptionName(name: string): CancelGuide | undefined {
  const normalized = slugifyGuideName(name);
  if (!normalized) return undefined;
  return (
    CANCEL_GUIDES.find((g) => g.slug === normalized) ||
    CANCEL_GUIDES.find(
      (g) => normalized.includes(g.slug) || g.slug.includes(normalized)
    )
  );
}

export function getStepsForMethod(
  guide: CancelGuide | undefined,
  method: PaymentRail | PayViaMethod
): string[] {
  const rail: PaymentRail = (PAYMENT_RAILS as readonly string[]).includes(method)
    ? (method as PaymentRail)
    : payViaToPaymentRail(method as PayViaMethod);
  if (guide && rail in guide.stepsByMethod) {
    return guide.stepsByMethod[rail];
  }
  return PAYMENT_RAIL_META[rail].steps;
}
