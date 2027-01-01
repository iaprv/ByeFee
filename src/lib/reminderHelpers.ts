import { findGuideForSubscriptionName } from '../data/guides';
import {
  type BillingCycle,
  type CurrencyCode,
  dateToIso,
  formatDisplayDate,
  formatMoney,
  getTodayIso,
  nextPaymentDate,
  parseIsoDate,
  type Subscription,
} from '../types';

const POST_SAVE_PROMPT_KEY = 'byefee-post-save-prompted';

export const REMINDER_HELPER_NOTE = 'Save it in your calendar to get the alert.';

export interface ResultSummary {
  headline: string;
  subtext: string;
  urgent: boolean;
  payDateIso: string;
  reminderDateIso: string;
  daysToPay: number;
  guideHref: string;
  guideUrl: string;
  guideName: string | null;
}

function getLocalTodayStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function diffCalendarDays(target: Date, base: Date): number {
  const t = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const b = new Date(base.getFullYear(), base.getMonth(), base.getDate()).getTime();
  return Math.round((t - b) / 86400000);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function toGoogleCalendarDate(iso: string): string {
  return iso.replace(/-/g, '');
}

export function buildCancelGuideLink(name: string): {
  href: string;
  absoluteUrl: string;
  guideName: string | null;
} {
  const matched = findGuideForSubscriptionName(name);
  if (matched) {
    return {
      href: `/guides/${matched.slug}`,
      absoluteUrl: `https://byefee.in/guides/${matched.slug}`,
      guideName: matched.name,
    };
  }
  return {
    href: '/guides',
    absoluteUrl: 'https://byefee.in/guides',
    guideName: null,
  };
}

export function buildReminderTitle(
  sub: Pick<Subscription, 'name' | 'amount'>,
  currency: CurrencyCode = 'INR'
): string {
  return `Cancel ${sub.name} today or pay ${formatMoney(sub.amount, currency)}`;
}

export function getRecurrenceRule(
  sub: Pick<Subscription, 'billingCycle' | 'billingIntervalMonths' | 'trial'>
): string | null {
  if (sub.trial) return null;
  const cycle: BillingCycle = sub.billingCycle;
  if (cycle === 'weekly') return 'RRULE:FREQ=WEEKLY';
  if (cycle === 'quarterly') return 'RRULE:FREQ=MONTHLY;INTERVAL=3';
  if (cycle === 'half_yearly') return 'RRULE:FREQ=MONTHLY;INTERVAL=6';
  if (cycle === 'yearly') return 'RRULE:FREQ=YEARLY';
  const interval =
    sub.billingIntervalMonths && sub.billingIntervalMonths > 1
      ? Math.min(12, Math.floor(sub.billingIntervalMonths))
      : 1;
  return interval > 1
    ? `RRULE:FREQ=MONTHLY;INTERVAL=${interval}`
    : 'RRULE:FREQ=MONTHLY';
}

export function getResultSummary(
  sub: Pick<
    Subscription,
    'name' | 'amount' | 'nextRenewalDate' | 'billingCycle' | 'billingIntervalMonths' | 'trial'
  >,
  currency: CurrencyCode = 'INR',
  todayOverride?: Date
): ResultSummary {
  const today = todayOverride
    ? new Date(todayOverride.getFullYear(), todayOverride.getMonth(), todayOverride.getDate())
    : getLocalTodayStart();
  const todayIso = dateToIso(today);

  const payDate = sub.trial
    ? parseIsoDate(sub.nextRenewalDate)
    : nextPaymentDate(sub);
  const payDateIso = dateToIso(payDate);
  const daysToPay = diffCalendarDays(payDate, today);
  const money = formatMoney(sub.amount, currency);
  const guide = buildCancelGuideLink(sub.name);

  if (daysToPay <= 0) {
    return {
      headline: 'Payment due today',
      subtext:
        daysToPay < 0
          ? 'Check your account to see if you were charged.'
          : 'Check if you were charged.',
      urgent: true,
      payDateIso,
      reminderDateIso: todayIso,
      daysToPay,
      guideHref: guide.href,
      guideUrl: guide.absoluteUrl,
      guideName: guide.guideName,
    };
  }

  if (daysToPay === 1) {
    return {
      headline: `Cancel today, or you pay ${money}`,
      subtext: sub.trial
        ? 'Your free trial ends tomorrow.'
        : 'Next payment is tomorrow.',
      urgent: true,
      payDateIso,
      reminderDateIso: todayIso,
      daysToPay,
      guideHref: guide.href,
      guideUrl: guide.absoluteUrl,
      guideName: guide.guideName,
    };
  }

  const rawCancelDate = addDays(payDate, -1);
  const safeCancelDate = rawCancelDate < today ? today : rawCancelDate;
  const cancelDateIso = dateToIso(safeCancelDate);
  const cancelLabel = formatDisplayDate(safeCancelDate);
  const payLabel = formatDisplayDate(payDate);
  const daysToCancel = diffCalendarDays(safeCancelDate, today);

  return {
    headline: `Cancel by ${cancelLabel}, or you pay ${money}`,
    subtext: sub.trial
      ? `Your free trial ends on ${payLabel}.`
      : `Next payment is on ${payLabel}.`,
    urgent: daysToCancel <= 3,
    payDateIso,
    reminderDateIso: cancelDateIso,
    daysToPay,
    guideHref: guide.href,
    guideUrl: guide.absoluteUrl,
    guideName: guide.guideName,
  };
}

export function buildGoogleCalendarUrl(
  sub: Pick<
    Subscription,
    'name' | 'amount' | 'nextRenewalDate' | 'billingCycle' | 'billingIntervalMonths' | 'trial'
  >,
  currency: CurrencyCode = 'INR',
  todayOverride?: Date
): string {
  const summary = getResultSummary(sub, currency, todayOverride);
  const startDate = parseIsoDate(summary.reminderDateIso);
  const endDate = addDays(startDate, 1);

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: buildReminderTitle(sub, currency),
    dates: `${toGoogleCalendarDate(summary.reminderDateIso)}/${toGoogleCalendarDate(dateToIso(endDate))}`,
    details: [
      sub.trial
        ? `Free trial ends on ${formatDisplayDate(summary.payDateIso)}. Cancel today or you pay ${formatMoney(sub.amount, currency)}.`
        : `Next payment on ${formatDisplayDate(summary.payDateIso)}. Cancel today or you pay ${formatMoney(sub.amount, currency)}.`,
      '',
      `Steps to cancel: ${summary.guideUrl}`,
      'Track it in ByeFee: https://byefee.in/dashboard',
    ].join('\n'),
  });

  const recur = getRecurrenceRule(sub);
  if (recur) {
    params.set('recur', recur);
  }

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function hasPostSavePromptBeenShown(): boolean {
  try {
    return localStorage.getItem(POST_SAVE_PROMPT_KEY) === '1';
  } catch {
    return true;
  }
}

export function markPostSavePromptShown(): void {
  try {
    localStorage.setItem(POST_SAVE_PROMPT_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function getLocalReminderTodayIso(): string {
  return getTodayIso();
}
