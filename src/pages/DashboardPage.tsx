import { CalendarPlus } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { GlassSegments } from '../components/GlassSegments';
import { HoldToConfirm } from '../components/HoldToConfirm';
import { PaymentCalendarCard } from '../components/PaymentCalendarCard';
import { SavingsCardPanel } from '../components/SavingsCardModal';
import { SpendingInsights } from '../components/SpendingInsights';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import LinkButton from '@/components/ui/link-button';
import { useAuth } from '../context/AuthContext';
import { findGuideForSubscriptionName } from '../data/guides';
import { findPlatformPlans, PLANS_DISCLAIMER, PLANS_LAST_CHECKED } from '../data/plans';
import {
  defaultLocalReminders,
  deleteLocalSubscription,
  dismissLocalPriceRiseAlert,
  markLocalTrialKept,
  saveLocalReminderSettings,
  saveLocalUsageCheckIn,
  toggleLocalSubscriptionCancelled,
  updateLocalProfile,
} from '../lib/localDataService';
import { buildGoogleCalendarUrl, REMINDER_HELPER_NOTE } from '../lib/reminderHelpers';
import {
  calculateTotals,
  cancelByDate,
  CURRENCIES,
  type CurrencyCode,
  daysUntil,
  downloadIcsReminders,
  formatCycleLabel,
  formatDisplayDate,
  formatMoney,
  formatPaymentRailBadge,
  getCurrentMonthKey,
  getDuplicateActiveIds,
  getIntervalMonths,
  getPaymentRail,
  getPriceRiseInfo,
  getTodayStart,
  getTrialCountdown,
  isExpiredTrial,
  isSubCancelled,
  nextPaymentDate,
  occurrenceAfter,
  parseIsoDate,
  PAYMENT_RAIL_META,
  type Subscription,
  type SubscriptionCategory,
  toAnnualAmount,
} from '../types';

type FilterTab = 'All' | 'Active' | 'Trials';

interface DashboardPageProps {
  onAdd: (initialName?: string) => void;
}

const BTN_PRIMARY =
  'liquid-glass-cta min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-4 py-2 text-[13.5px] font-medium text-white cursor-pointer disabled:opacity-60 text-center';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-3 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-60 text-center';

const EMPTY_STATE_APPS = [
  'Netflix',
  'Amazon Prime',
  'JioHotstar',
  'YouTube Premium',
  'Spotify',
  'SonyLIV',
  'ZEE5',
  'ChatGPT',
  'Other',
];

const JUMP_LINKS = [
  { id: 'attention', label: 'Attention' },
  { id: 'my-list', label: 'My list' },
  { id: 'money', label: 'Money' },
  { id: 'save', label: 'Save' },
  { id: 'spending', label: 'Spending' },
  { id: 'calendar', label: 'Calendar' },
];

function parseCreatedAtDate(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return new Date(value.getFullYear(), value.getMonth(), value.getDate());
  }
  if (typeof value === 'string') {
    const dt = new Date(value);
    if (!Number.isNaN(dt.getTime())) {
      return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
    }
    return null;
  }
  if (typeof value === 'object') {
    const obj = value as { toDate?: () => Date; seconds?: number };
    if (typeof obj.toDate === 'function') {
      const dt = obj.toDate();
      if (dt instanceof Date && !Number.isNaN(dt.getTime())) {
        return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
      }
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const dt = new Date(obj.seconds * 1000);
      if (!Number.isNaN(dt.getTime())) {
        return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate());
      }
    }
  }
  return null;
}

function estimatePaidSoFar(
  sub: Subscription
): { amount: number; label: string; hasEstimate: true } | { hasEstimate: false; label: string } {
  const cancelled = isSubCancelled(sub);
  if (sub.trial && !cancelled) {
    return { amount: 0, label: 'free trial, estimate', hasEstimate: true };
  }
  const startDate = parseCreatedAtDate(sub.createdAt);
  if (!startDate) {
    return { hasEstimate: false, label: 'Add start date to estimate' };
  }
  const endDate =
    cancelled && sub.cancelledOn ? parseIsoDate(sub.cancelledOn) : getTodayStart();
  if (endDate < startDate) {
    return { hasEstimate: true, amount: 0, label: `estimate since ${formatDisplayDate(startDate)}` };
  }
  let cycles = 0;
  if (sub.billingCycle === 'weekly') {
    const diffDays = Math.floor((endDate.getTime() - startDate.getTime()) / 86400000);
    cycles = Math.floor(diffDays / 7) + 1;
  } else {
    const interval = getIntervalMonths(sub.billingCycle, sub.billingIntervalMonths);
    let cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
    while (cursor <= endDate && cycles < 500) {
      cycles += 1;
      const nextMonth = startDate.getMonth() + cycles * interval;
      const lastDay = new Date(startDate.getFullYear(), nextMonth + 1, 0).getDate();
      cursor = new Date(
        startDate.getFullYear(),
        nextMonth,
        Math.min(startDate.getDate(), lastDay)
      );
    }
  }
  return {
    hasEstimate: true,
    amount: Math.max(0, cycles) * sub.amount,
    label: `estimate since ${formatDisplayDate(startDate)}`,
  };
}

function getNext30DaysTotal(subs: Subscription[]): number {
  const today = getTodayStart();
  const limit = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
  let total = 0;
  subs.forEach((sub) => {
    if (isSubCancelled(sub) || isExpiredTrial(sub)) return;
    if (sub.trial) {
      const dt = parseIsoDate(sub.nextRenewalDate);
      if (dt >= today && dt <= limit) total += sub.amount;
      return;
    }
    for (let step = 0; step < 60; step += 1) {
      const dt = occurrenceAfter(sub, step);
      if (dt > limit) break;
      if (dt >= today) total += sub.amount;
    }
  });
  return total;
}

function formatOverlapNames(names: string[]): string {
  if (names.length === 2) return `${names[0]} and ${names[1]}`;
  if (names.length > 2) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return names[0] ?? '';
}

interface SubscriptionRowProps {
  sub: Subscription;
  currency: CurrencyCode;
  isBusy: boolean;
  isDuplicate: boolean;
  currentMonthKey: string;
  onToggleCancel: (subId: string, currentlyCancelled: boolean, amount: number) => void;
  onDelete: (subId: string, name: string) => void;
  onKeepTrial: (subId: string, amount: number) => void;
  onUsageCheckIn: (subId: string, answer: 'yes' | 'no') => void;
  onRemindMe: (sub: Subscription) => void;
}

const SubscriptionRow = memo(function SubscriptionRow({
  sub,
  currency,
  isBusy,
  isDuplicate,
  currentMonthKey,
  onToggleCancel,
  onDelete,
  onKeepTrial,
  onUsageCheckIn,
  onRemindMe,
}: SubscriptionRowProps) {
  const cancelled = isSubCancelled(sub);
  const expiredTrial = isExpiredTrial(sub);
  const trialInfo = getTrialCountdown(sub);
  const priceRise = getPriceRiseInfo(sub);
  const checkedThisMonth = sub.lastUsedCheckMonth === currentMonthKey;
  const matchedGuide = findGuideForSubscriptionName(sub.name);
  const guideHref = matchedGuide ? `/guides/${matchedGuide.slug}` : '/guides';
  const rail = getPaymentRail(sub);
  const railBadge = formatPaymentRailBadge(sub);
  const railRevokePath = PAYMENT_RAIL_META[rail].revokePath;
  const annualAmt = toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const cycleText = formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths);
  const payDate = nextPaymentDate(sub);
  const cDate = cancelByDate(sub);
  const daysToCancel = daysUntil(cDate);
  const daysToPay = daysUntil(payDate);
  const paidEstimate = estimatePaidSoFar(sub);

  const daysLeftText = cancelled
    ? 'Cancelled'
    : expiredTrial
      ? 'Trial ended'
      : daysToPay < 0
        ? 'Past due'
        : daysToPay === 0
          ? 'Due today'
          : daysToCancel <= 0
            ? 'Cancel today'
            : daysToCancel === 1
              ? '1 day left'
              : `${daysToCancel} days left`;

  const urgent = !cancelled && (expiredTrial || daysToCancel <= 3 || daysToPay <= 3);

  return (
    <li className="py-5 first:pt-1 last:pb-1 space-y-3.5 min-w-0">
      {/* Name + badges */}
      <div className="flex flex-wrap items-start justify-between gap-2 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={`/sub/${sub.id}`}
              className="font-semibold text-[16px] sm:text-[17px] text-black hover:underline underline-offset-4 break-words"
            >
              {sub.name}
            </a>
            {sub.trial && !cancelled && (
              <span className="text-[11px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                Trial{trialInfo ? ` · ${trialInfo.countdownLabel}` : ''}
              </span>
            )}
            {cancelled && (
              <span className="text-[11px] uppercase tracking-[0.04em] font-semibold border border-black/25 px-1.5 py-0.5 rounded-[5px] text-black/75">
                Cancelled
              </span>
            )}
            {isDuplicate && (
              <span className="text-[11px] uppercase tracking-[0.04em] font-semibold bg-black text-white px-1.5 py-0.5 rounded-[5px]">
                Duplicate
              </span>
            )}
            {priceRise && (
              <span className="text-[11px] uppercase tracking-[0.04em] font-semibold border border-black/25 bg-white px-1.5 py-0.5 rounded-[5px] text-black">
                +<span className="font-mono">{formatMoney(priceRise.extraPerYear, currency)}</span>/yr
              </span>
            )}
          </div>
          <p className="text-[12px] text-black/65 mt-0.5 break-words">{sub.category}</p>
        </div>

        <p className="font-mono font-bold text-[17px] tabular-nums text-black">
          {formatMoney(sub.amount, currency)}
          <span className="font-sans text-[12px] font-medium text-black/65 ml-1">
            / {cycleText.toLowerCase()}
          </span>
        </p>
      </div>

      {/* Full always-visible metadata grid */}
      <dl className="grid grid-cols-2 md:grid-cols-4 gap-x-3 gap-y-2.5 text-[12.5px] rounded-[14px] bg-black/[0.03] border border-black/10 p-3">
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">Price</dt>
          <dd className="font-mono font-semibold text-black tabular-nums mt-0.5 break-words">
            {formatMoney(sub.amount, currency)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">How often</dt>
          <dd className="font-medium text-black mt-0.5 break-words">{cycleText}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">Next payment</dt>
          <dd className="font-mono font-medium text-black tabular-nums mt-0.5 break-words">
            {cancelled ? '—' : formatDisplayDate(payDate)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">Cancel-by date</dt>
          <dd className="font-mono font-medium text-black tabular-nums mt-0.5 break-words">
            {cancelled ? '—' : expiredTrial ? 'Ended' : formatDisplayDate(cDate)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">Days left</dt>
          <dd
            className={`mt-0.5 break-words ${
              urgent ? 'font-semibold text-black underline underline-offset-2' : 'font-medium text-black'
            }`}
          >
            {daysLeftText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">Yearly cost</dt>
          <dd className="font-mono font-semibold text-black tabular-nums mt-0.5 break-words">
            {formatMoney(annualAmt, currency)}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">
            Paid so far (estimate)
          </dt>
          <dd className="mt-0.5 break-words">
            {paidEstimate.hasEstimate ? (
              <>
                <span className="font-mono font-semibold text-black tabular-nums">
                  {formatMoney(paidEstimate.amount, currency)}
                </span>
                <span className="block text-[11px] text-black/60">{paidEstimate.label}</span>
              </>
            ) : (
              <span className="text-black/75">{paidEstimate.label}</span>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] uppercase tracking-[0.05em] text-black/60">How I pay</dt>
          <dd className="font-medium text-black mt-0.5 break-words">
            {railBadge}
            <span className="block text-[11px] font-normal text-black/60 mt-0.5 break-words">
              {railRevokePath}
            </span>
          </dd>
        </div>
      </dl>

      {/* Usage check-in */}
      {!cancelled && (
        <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-black">
          {!checkedThisMonth ? (
            <>
              <span>Still using this?</span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onUsageCheckIn(sub.id, 'yes')}
                className="liquid-glass-btn-subtle min-h-[36px] px-3.5 py-1 rounded-full text-[12px] text-black font-medium cursor-pointer disabled:opacity-50"
              >
                Yes
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onUsageCheckIn(sub.id, 'no')}
                className="liquid-glass-btn-subtle min-h-[36px] px-3.5 py-1 rounded-full text-[12px] text-black font-medium cursor-pointer disabled:opacity-50"
              >
                No
              </button>
            </>
          ) : sub.lastUsedAnswer === 'no' ? (
            <>
              <span>Marked not using this month.</span>
              <a href={`/sub/${sub.id}`} className="underline underline-offset-2 font-semibold">
                Review &amp; cancel
              </a>
            </>
          ) : (
            <span className="text-black/75">Checked this month: still using.</span>
          )}
        </div>
      )}

      {/* Action buttons: 2x2 grid at 360px, flex-wrap on larger screens — never cut off */}
      <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
        <a href={guideHref} className={BTN_SUBTLE}>
          How to cancel
        </a>
        <button
          type="button"
          disabled={cancelled}
          onClick={() => onRemindMe(sub)}
          className={BTN_SUBTLE}
        >
          Remind me
        </button>
        <a href={`/sub/${sub.id}`} className={BTN_SUBTLE}>
          Edit
        </a>
        <button
          type="button"
          disabled={isBusy}
          className={BTN_SUBTLE}
          onClick={() => onToggleCancel(sub.id, cancelled, sub.amount)}
        >
          {cancelled ? 'Undo cancel' : 'I cancelled it'}
        </button>
        {expiredTrial && (
          <button
            type="button"
            disabled={isBusy}
            className={`${BTN_PRIMARY} col-span-2 sm:col-span-1`}
            onClick={() => onKeepTrial(sub.id, sub.amount)}
          >
            I kept it
          </button>
        )}
        <div className="col-span-2 sm:col-span-1 flex items-center sm:ml-auto">
          <HoldToConfirm
            title="Hold to remove"
            committedTitle="Removed"
            disabled={isBusy}
            confirmDelayMs={720}
            style={{ height: 44 }}
            ariaLabel={`Hold to remove ${sub.name}`}
            onConfirm={() => onDelete(sub.id, sub.name)}
          />
        </div>
      </div>
    </li>
  );
});

export function DashboardPage({ onAdd }: DashboardPageProps) {
  const {
    user,
    isLocalMode,
    activeUid,
    dataLoading,
    dataError,
    profile,
    reminders,
    subscriptions,
    refreshUserData,
    signOut,
  } = useAuth();
  const [filter, setFilter] = useState<FilterTab>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [calendarMsg, setCalendarMsg] = useState('');
  const [savingReminders, setSavingReminders] = useState(false);
  const [legacyCount, setLegacyCount] = useState(0);

  // In-dashboard budget editor
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);
  const [budgetMsg, setBudgetMsg] = useState('');

  useEffect(() => {
    try {
      const raw = localStorage.getItem('byefee-v1');
      if (!raw) {
        setLegacyCount(0);
        return;
      }
      const parsed = JSON.parse(raw) as { subs?: unknown[] };
      setLegacyCount(Array.isArray(parsed?.subs) ? parsed.subs.length : 0);
    } catch {
      setLegacyCount(0);
    }
  }, []);

  const activeSubscriptions = subscriptions;
  const dashboardSubscriptions = useMemo(
    () => activeSubscriptions.filter((s) => !isSubCancelled(s)),
    [activeSubscriptions]
  );
  const currency = profile?.currency ?? 'INR';
  const currencySymbol =
    CURRENCIES.find((c) => c.code === currency)?.symbol ?? '₹';
  const monthlyBudget = profile?.monthlyBudget ?? 0;
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const effectiveLoading = !isLocalMode && dataLoading;
  const effectiveError = isLocalMode ? '' : dataError;
  const totals = useMemo(() => calculateTotals(activeSubscriptions), [activeSubscriptions]);
  const dailyCost = totals.year / 365;
  const next30DaysTotal = useMemo(
    () => getNext30DaysTotal(activeSubscriptions),
    [activeSubscriptions]
  );

  const endedTrials = useMemo(() => {
    return activeSubscriptions
      .filter((s) => isExpiredTrial(s))
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }, [activeSubscriptions]);

  const dueSoonItems = useMemo(() => {
    return activeSubscriptions
      .filter((s) => !isSubCancelled(s) && !isExpiredTrial(s))
      .map((sub) => {
        const payDate = nextPaymentDate(sub);
        const cDate = cancelByDate(sub);
        const daysToPay = daysUntil(payDate);
        const daysToCancel = daysUntil(cDate);
        return { sub, payDate, cDate, daysToPay, daysToCancel };
      })
      .filter((item) => item.daysToPay <= 7 || item.daysToCancel <= 7)
      .sort((a, b) => a.daysToCancel - b.daysToCancel);
  }, [activeSubscriptions]);

  const duplicateIds = useMemo(
    () => getDuplicateActiveIds(activeSubscriptions),
    [activeSubscriptions]
  );

  // Section 4: Ways to save (strictly from entries + src/data/plans.ts)
  const yearlySwitchSavings = useMemo(() => {
    if (currency !== 'INR') return [];
    const results: {
      sub: Subscription;
      tierLabel: string;
      currentAnnual: number;
      yearlyAmount: number;
      savingPerYear: number;
    }[] = [];
    for (const sub of activeSubscriptions) {
      if (isSubCancelled(sub) || sub.trial || sub.billingCycle === 'yearly') continue;
      const entry = findPlatformPlans(sub.name);
      if (!entry) continue;
      const matchedCurrent = entry.plans.find(
        (p) => p.billingCycle === sub.billingCycle && Math.abs(p.amount - sub.amount) < 0.01
      );
      if (!matchedCurrent) continue;
      const yearlyPlan = entry.plans.find(
        (p) => p.label === matchedCurrent.label && p.billingCycle === 'yearly'
      );
      if (!yearlyPlan) continue;
      const currentAnnual = toAnnualAmount(
        sub.amount,
        sub.billingCycle,
        sub.billingIntervalMonths
      );
      const savingPerYear = currentAnnual - yearlyPlan.amount;
      if (savingPerYear > 0) {
        results.push({
          sub,
          tierLabel: matchedCurrent.label,
          currentAnnual,
          yearlyAmount: yearlyPlan.amount,
          savingPerYear,
        });
      }
    }
    return results.sort((a, b) => b.savingPerYear - a.savingPerYear);
  }, [activeSubscriptions, currency]);

  const notUsingSubs = useMemo(
    () =>
      activeSubscriptions.filter(
        (s) => !isSubCancelled(s) && s.lastUsedAnswer === 'no'
      ),
    [activeSubscriptions]
  );

  const notUsingYearlyTotal = useMemo(
    () =>
      notUsingSubs.reduce(
        (sum, s) => sum + toAnnualAmount(s.amount, s.billingCycle, s.billingIntervalMonths),
        0
      ),
    [notUsingSubs]
  );

  const overlapGroups = useMemo(() => {
    const byCategory = new Map<SubscriptionCategory, Subscription[]>();
    activeSubscriptions.forEach((s) => {
      if (isSubCancelled(s)) return;
      const list = byCategory.get(s.category) ?? [];
      list.push(s);
      byCategory.set(s.category, list);
    });
    const groups: {
      category: SubscriptionCategory;
      subs: Subscription[];
      annualTotal: number;
    }[] = [];
    byCategory.forEach((subs, category) => {
      if (subs.length >= 2) {
        const annualTotal = subs.reduce(
          (sum, s) => sum + toAnnualAmount(s.amount, s.billingCycle, s.billingIntervalMonths),
          0
        );
        groups.push({ category, subs, annualTotal });
      }
    });
    return groups.sort((a, b) => b.annualTotal - a.annualTotal);
  }, [activeSubscriptions]);

  const filterTabs = useMemo(() => {
    let trialCount = 0;
    for (const s of dashboardSubscriptions) {
      if (s.trial) trialCount += 1;
    }
    return [
      { key: 'All', label: 'All', count: dashboardSubscriptions.length },
      { key: 'Active', label: 'Active', count: dashboardSubscriptions.length },
      { key: 'Trials', label: 'Trials', count: trialCount },
    ];
  }, [dashboardSubscriptions]);

  const activeFilterIdx = useMemo(
    () => filterTabs.findIndex((t) => t.key === filter),
    [filterTabs, filter]
  );

  const filteredSubs = useMemo(() => {
    return dashboardSubscriptions
      .filter((s) => {
        if (filter === 'Trials') return s.trial;
        return true;
      })
      .sort((a, b) => nextPaymentDate(a).getTime() - nextPaymentDate(b).getTime());
  }, [dashboardSubscriptions, filter]);

  const handleToggleCancel = useCallback(
    async (subId: string, currentlyCancelled: boolean, amount: number) => {
      const targetName =
        activeSubscriptions.find((s) => s.id === subId)?.name ?? 'subscription';
      if (isLocalMode || !user) {
        try {
          toggleLocalSubscriptionCancelled(subId, !currentlyCancelled, amount);
          await refreshUserData();
          setStatusMsg(
            !currentlyCancelled
              ? `${targetName} removed from your dashboard.`
              : `${targetName} is back on your list.`
          );
        } catch (err) {
          setStatusMsg(err instanceof Error ? err.message : 'Could not update subscription status.');
        }
        return;
      }
      if (!user.emailVerified) return;
      setBusyId(subId);
      setStatusMsg('');
      try {
        const { toggleSubscriptionCancelled } = await import('../lib/dataService');
        await toggleSubscriptionCancelled(user.uid, subId, !currentlyCancelled, amount);
        await refreshUserData();
        setStatusMsg(
          !currentlyCancelled
            ? `${targetName} removed from your dashboard.`
            : `${targetName} is back on your list.`
        );
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not update subscription status.');
      } finally {
        setBusyId(null);
      }
    },
    [activeSubscriptions, isLocalMode, user, refreshUserData]
  );

  const handleDeleteSubscription = useCallback(
    async (subId: string, name: string) => {
      if (isLocalMode || !user) {
        try {
          await deleteLocalSubscription(subId);
          await refreshUserData();
          setStatusMsg(`${name} removed from your dashboard.`);
        } catch (err) {
          setStatusMsg(err instanceof Error ? err.message : 'Could not remove subscription.');
        }
        return;
      }
      if (!user.emailVerified) return;
      setBusyId(subId);
      setStatusMsg('');
      try {
        const { deleteSubscription } = await import('../lib/dataService');
        await deleteSubscription(user.uid, subId);
        await refreshUserData();
        setStatusMsg(`${name} removed from your dashboard.`);
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not remove subscription.');
      } finally {
        setBusyId(null);
      }
    },
    [isLocalMode, user, refreshUserData]
  );

  const handleKeepTrial = useCallback(
    async (subId: string, amount: number) => {
      if (isLocalMode || !user) {
        try {
          markLocalTrialKept(subId, amount);
          await refreshUserData();
          setStatusMsg('Converted trial to active plan.');
        } catch (err) {
          setStatusMsg(err instanceof Error ? err.message : 'Could not update trial status.');
        }
        return;
      }
      if (!user.emailVerified) return;
      setBusyId(subId);
      setStatusMsg('');
      try {
        const { markTrialKept } = await import('../lib/dataService');
        await markTrialKept(user.uid, subId, amount);
        await refreshUserData();
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not update trial status.');
      } finally {
        setBusyId(null);
      }
    },
    [isLocalMode, user, refreshUserData]
  );

  const handleUsageCheckIn = useCallback(
    async (subId: string, answer: 'yes' | 'no') => {
      if (isLocalMode || !user) {
        try {
          saveLocalUsageCheckIn(subId, currentMonthKey, answer);
          await refreshUserData();
          setStatusMsg(
            answer === 'yes'
              ? 'Saved: still using this month.'
              : 'Saved: marked not using this month. See "Ways to save" below.'
          );
        } catch (err) {
          setStatusMsg(err instanceof Error ? err.message : 'Could not save your check-in.');
        }
        return;
      }
      if (!user.emailVerified) return;
      setBusyId(subId);
      setStatusMsg('');
      try {
        const { saveUsageCheckIn } = await import('../lib/dataService');
        await saveUsageCheckIn(user.uid, subId, currentMonthKey, answer);
        await refreshUserData();
        setStatusMsg(
          answer === 'yes'
            ? 'Saved: still using this month.'
            : 'Saved: marked not using this month. See "Ways to save" below.'
        );
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not save your check-in.');
      } finally {
        setBusyId(null);
      }
    },
    [isLocalMode, user, currentMonthKey, refreshUserData]
  );

  const handleDismissPriceRise = useCallback(
    async (subId: string) => {
      if (isLocalMode || !user) {
        dismissLocalPriceRiseAlert(subId);
        await refreshUserData();
        return;
      }
      if (!user.emailVerified) return;
      setBusyId(subId);
      setStatusMsg('');
      try {
        const { dismissPriceRiseAlert } = await import('../lib/dataService');
        await dismissPriceRiseAlert(user.uid, subId);
        await refreshUserData();
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not dismiss price rise alert.');
      } finally {
        setBusyId(null);
      }
    },
    [isLocalMode, user, refreshUserData]
  );

  const reminderSettings = reminders ?? { ...defaultLocalReminders(), uid: activeUid };

  const nextUpcomingSub = useMemo(() => {
    const todayStart = getTodayStart();
    return [...dashboardSubscriptions]
      .filter((s) => cancelByDate(s) >= todayStart)
      .sort((a, b) => nextPaymentDate(a).getTime() - nextPaymentDate(b).getTime())[0];
  }, [dashboardSubscriptions]);

  const persistReminderUpdate = useCallback(
    async (patch: Partial<typeof reminderSettings>) => {
      if (!isLocalMode && user && !user.emailVerified) {
        setCalendarMsg('Verify your email to save reminder settings.');
        return;
      }
      setSavingReminders(true);
      setCalendarMsg('');
      try {
        if (isLocalMode || !user) {
          saveLocalReminderSettings(patch);
        } else {
          const { saveReminderSettings } = await import('../lib/dataService');
          await saveReminderSettings({ ...reminderSettings, ...patch, uid: user.uid });
        }
        await refreshUserData();
      } catch (err) {
        console.error(err);
        setCalendarMsg('Could not save reminder settings right now.');
      } finally {
        setSavingReminders(false);
      }
    },
    [isLocalMode, user, reminderSettings, refreshUserData]
  );

  const handleToggleLeadDay = (day: number, checked: boolean) => {
    const nextDays = checked
      ? Array.from(new Set([...reminderSettings.leadDays, day])).sort((a, b) => b - a)
      : reminderSettings.leadDays.filter((d) => d !== day);
    void persistReminderUpdate({ leadDays: nextDays });
  };

  const handlePushAllToCalendar = useCallback(() => {
    const selectedDays = Array.from(
      new Set([...reminderSettings.leadDays.filter((d) => d > 0), 3, 1])
    );
    const ok = downloadIcsReminders(
      subscriptions,
      selectedDays,
      reminderSettings.hinglish,
      currency
    );
    setCalendarMsg(
      ok
        ? `Phone calendar file downloaded. ${REMINDER_HELPER_NOTE}`
        : 'Add an upcoming subscription first.'
    );
  }, [reminderSettings, subscriptions, currency]);

  const handleRemindMe = useCallback(
    (sub: Subscription) => {
      const leadDays = reminders?.leadDays ?? [3, 1];
      const hinglish = Boolean(reminders?.hinglish);
      const ok = downloadIcsReminders([sub], leadDays, hinglish, currency);
      setStatusMsg(
        ok
          ? `Downloaded calendar reminder for ${sub.name}.`
          : `No upcoming payment date found for ${sub.name}.`
      );
    },
    [reminders, currency]
  );

  const handleOpenBudgetEditor = () => {
    setBudgetDraft(monthlyBudget > 0 ? String(monthlyBudget) : '');
    setBudgetMsg('');
    setEditingBudget(true);
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = budgetDraft.trim();
    const parsed = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1000000) {
      setBudgetMsg('Enter a valid amount between 0 and 1,000,000.');
      return;
    }
    const nextBudget = Math.round(parsed);
    const displayName = profile?.displayName ?? user?.displayName ?? '';
    setSavingBudget(true);
    setBudgetMsg('');
    try {
      if (isLocalMode || !user) {
        updateLocalProfile({
          displayName,
          currency,
          monthlyBudget: nextBudget,
        });
      } else {
        const { updateUserProfile } = await import('../lib/dataService');
        await updateUserProfile(user.uid, {
          displayName,
          currency,
          monthlyBudget: nextBudget,
        });
      }
      await refreshUserData();
      setEditingBudget(false);
      setBudgetMsg(
        nextBudget === 0
          ? 'Monthly budget cleared.'
          : `Monthly budget updated to ${formatMoney(nextBudget, currency)}.`
      );
    } catch (err) {
      console.error(err);
      setBudgetMsg('Could not save your budget. Please try again.');
    } finally {
      setSavingBudget(false);
    }
  };

  const handleImportLegacy = async () => {
    if (!user || !user.emailVerified) return;
    setImporting(true);
    setStatusMsg('');
    try {
      const { importLegacyLocalData } = await import('../lib/dataService');
      const count = await importLegacyLocalData(user.uid);
      await refreshUserData();
      setLegacyCount(0);
      setStatusMsg(`Imported ${count} item${count === 1 ? '' : 's'} into your ByeFee account.`);
    } catch (err) {
      console.error(err);
      setStatusMsg('Could not import browser data. Please try again.');
    } finally {
      setImporting(false);
    }
  };

  const handleJump = (sectionId: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    const el = document.getElementById(sectionId);
    if (!el) return;
    e.preventDefault();
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const greetingName = (profile?.displayName || user?.displayName || '').split(' ')[0];
  const hasAttentionItems = endedTrials.length > 0 || dueSoonItems.length > 0;

  return (
    <AppShell
      active="dashboard"
      title={greetingName ? `Hi, ${greetingName}` : 'Your subscriptions'}
      intro="Everything on one page — cancel dates, your list, money, ways to save, spending, and calendar."
    >
      {/* Top jump links */}
      <nav aria-label="Dashboard sections" className="flex flex-wrap gap-1.5 sm:gap-2 mb-5">
        {JUMP_LINKS.map((link) => (
          <a
            key={link.id}
            href={`#${link.id}`}
            onClick={handleJump(link.id)}
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-full px-3 py-1.5 text-[12px] sm:text-[13px] font-medium text-black whitespace-nowrap"
          >
            {link.label}
          </a>
        ))}
      </nav>

      {isLocalMode ? (
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-5 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-black">Saved on this device</p>
            <p className="text-[12.5px] text-black/70 mt-0.5">
              Without signing in, your list stays only on this device. Clearing browser data will delete it.
            </p>
          </div>
          <a href="/auth" className={BTN_SUBTLE}>
            Sign in
          </a>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 text-[13px] text-black/75">
          <span className="truncate">
            Signed in as <strong className="text-black">{user?.email}</strong>
          </span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-[13px] font-medium text-black underline underline-offset-4 hover:opacity-70 cursor-pointer"
          >
            Sign out
          </button>
        </div>
      )}

      {/* Prominent phone calendar push card */}
      <section
        aria-labelledby="push-calendar-heading"
        className="liquid-glass-card rounded-[20px] p-4 sm:p-6 mb-6 space-y-3.5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="push-calendar-heading"
              className="font-display font-bold text-[19px] sm:text-[21px] text-black"
            >
              Push to phone calendar
            </h2>
            <p className="text-[13px] text-black/75 mt-0.5 max-w-[56ch]">
              Save alerts before every upcoming payment and trial end. Works with Google, Apple, and Outlook Calendar.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handlePushAllToCalendar}
              disabled={dashboardSubscriptions.length === 0}
              className={`${BTN_PRIMARY} gap-2 flex-1 sm:flex-initial`}
            >
              <CalendarPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Push to phone calendar</span>
            </button>
            {nextUpcomingSub && (
              <a
                href={buildGoogleCalendarUrl(nextUpcomingSub, currency)}
                target="_blank"
                rel="noopener noreferrer"
                className={`${BTN_SUBTLE} flex-1 sm:flex-initial`}
              >
                Google Calendar
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-2 border-t border-black/10 text-[13px] text-black">
          <span className="font-medium text-black/70">Remind me:</span>
          {[7, 3, 1].map((day) => (
            <label key={day} className="inline-flex items-center gap-1.5 cursor-pointer min-h-[36px]">
              <input
                type="checkbox"
                disabled={savingReminders}
                checked={reminderSettings.leadDays.includes(day)}
                onChange={(e) => handleToggleLeadDay(day, e.target.checked)}
                className="accent-black w-4 h-4 rounded cursor-pointer"
              />
              <span>{day}d before</span>
            </label>
          ))}
          <label className="inline-flex items-center gap-1.5 cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              disabled={savingReminders}
              checked={reminderSettings.hinglish}
              onChange={(e) => void persistReminderUpdate({ hinglish: e.target.checked })}
              className="accent-black w-4 h-4 rounded cursor-pointer"
            />
            <span>Hinglish</span>
          </label>
        </div>

        {calendarMsg && (
          <p role="status" className="text-[13px] font-medium text-black break-words">
            {calendarMsg}
          </p>
        )}
      </section>

      {!isLocalMode && <VerifyEmailBanner />}

      {!isLocalMode && legacyCount > 0 && user?.emailVerified && (
        <div className="liquid-glass-card rounded-[20px] p-5 mb-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] text-black min-w-0">
            Found <strong className="text-black">{legacyCount}</strong> older item
            {legacyCount === 1 ? '' : 's'} saved on this device. Move them into your ByeFee account?
          </p>
          <button
            type="button"
            disabled={importing}
            onClick={handleImportLegacy}
            className={BTN_PRIMARY}
          >
            {importing ? 'Moving…' : 'Move to my account'}
          </button>
        </div>
      )}

      {statusMsg && (
        <p role="status" className="text-[13px] font-medium text-black mb-5 break-words">
          {statusMsg}
        </p>
      )}

      {/* 1. Needs your attention */}
      <section
        id="attention"
        aria-labelledby="attention-heading"
        className="scroll-mt-24 mb-6"
      >
        <h2
          id="attention-heading"
          className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-3"
        >
          Needs your attention
        </h2>
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-6 overflow-hidden">
          {effectiveLoading && dashboardSubscriptions.length === 0 ? (
            <p className="text-[14px] text-black">Checking upcoming cancel dates…</p>
          ) : effectiveError ? (
            <p className="text-[14px] text-black">{effectiveError}</p>
          ) : !hasAttentionItems ? (
            <p className="text-[14px] text-black/80">
              {dashboardSubscriptions.length === 0
                ? 'Nothing due in the next 7 days. Add a subscription below to track cancel dates and trial endings.'
                : 'Nothing needs your attention — no cancel dates or trials ending in the next 7 days.'}
            </p>
          ) : (
            <ul className="divide-y divide-black/15">
              {endedTrials.map((sub) => {
                const isBusy = busyId === sub.id;
                return (
                  <li
                    key={`ended-${sub.id}`}
                    className="py-3.5 first:pt-0 last:pb-0 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <a
                          href={`/sub/${sub.id}`}
                          className="font-semibold text-[15px] text-black hover:underline underline-offset-4 break-words"
                        >
                          {sub.name}
                        </a>
                        <span className="ml-2 text-[11px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                          Trial ended
                        </span>
                        <p className="text-[12.5px] text-black/75 mt-0.5">
                          Ended{' '}
                          <span className="font-mono">{formatDisplayDate(sub.nextRenewalDate)}</span>{' '}
                          · did you keep it?
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[14.5px] tabular-nums text-black">
                        {formatMoney(sub.amount, currency)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
                      <button
                        type="button"
                        disabled={isBusy}
                        className={BTN_PRIMARY}
                        onClick={() => void handleKeepTrial(sub.id, sub.amount)}
                      >
                        I kept it
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        className={BTN_SUBTLE}
                        onClick={() => void handleToggleCancel(sub.id, false, sub.amount)}
                      >
                        I cancelled it
                      </button>
                    </div>
                  </li>
                );
              })}

              {dueSoonItems.map(({ sub, payDate, cDate, daysToCancel, daysToPay }) => {
                const isBusy = busyId === sub.id;
                const timingLabel =
                  daysToPay < 0
                    ? `Payment past due (${formatDisplayDate(payDate)})`
                    : daysToPay === 0
                      ? `Payment due today (${formatDisplayDate(payDate)})`
                      : daysToCancel <= 0
                        ? `Cancel today (${formatDisplayDate(cDate)}) · charges ${formatDisplayDate(payDate)}`
                        : daysToCancel === 1
                          ? `Cancel in 1 day (${formatDisplayDate(cDate)}) · charges ${formatDisplayDate(payDate)}`
                          : `Cancel in ${daysToCancel} days (${formatDisplayDate(cDate)}) · charges ${formatDisplayDate(payDate)}`;
                return (
                  <li
                    key={`due-${sub.id}`}
                    className="py-3.5 first:pt-0 last:pb-0 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="min-w-0">
                        <a
                          href={`/sub/${sub.id}`}
                          className="font-semibold text-[15px] text-black hover:underline underline-offset-4 break-words"
                        >
                          {sub.name}
                        </a>
                        {sub.trial && (
                          <span className="ml-2 text-[11px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                            Trial ending
                          </span>
                        )}
                        <p className="text-[12.5px] text-black/80 mt-0.5 break-words">
                          {timingLabel}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[14.5px] tabular-nums text-black">
                        {formatMoney(sub.amount, currency)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full">
                      <a href={`/sub/${sub.id}`} className={BTN_SUBTLE}>
                        Review
                      </a>
                      <button
                        type="button"
                        disabled={isBusy}
                        className={BTN_SUBTLE}
                        onClick={() => void handleToggleCancel(sub.id, false, sub.amount)}
                      >
                        I cancelled it
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* 2. Add subscription and my list */}
      <section
        id="my-list"
        aria-labelledby="my-list-heading"
        className="scroll-mt-24 mb-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div>
            <h2
              id="my-list-heading"
              className="font-display font-bold text-[21px] sm:text-[23px] text-black"
            >
              Add subscription
            </h2>
            <p className="text-[12.5px] text-black/65 mt-0.5">
              My list — soonest payment first. Every detail and action is shown right on each entry.
            </p>
          </div>
          <LinkButton
            btnText="Add subscription"
            mobileText="Add subscription"
            textColor="currentColor"
            hoverColor="currentColor"
            clickedColor="currentColor"
            compact={false}
            disableNavigation
            liquidGlass
            onClick={() => onAdd('')}
            iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
            className="inline-flex items-center justify-center rounded-full px-5 h-11 text-[14px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
          />
        </div>

        {dashboardSubscriptions.length > 0 && (
          <div className="mb-3 overflow-x-auto pb-1">
            <GlassSegments
              variant="ink"
              ariaLabel="Filter subscriptions"
              items={filterTabs}
              activeIndex={activeFilterIdx}
              onSelect={(_, item) => setFilter(item.key as FilterTab)}
            />
          </div>
        )}

        {duplicateIds.size > 0 && (
          <div
            role="alert"
            className="liquid-glass-card rounded-[16px] p-4 mb-3 text-[13.5px] text-black"
          >
            <strong>Duplicate plan warning:</strong> {duplicateIds.size} active entries share the same app name. Review the ones marked <strong>Duplicate</strong> below so you don’t pay twice.
          </div>
        )}

        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-7 overflow-hidden">
          {effectiveLoading && dashboardSubscriptions.length === 0 ? (
            <p className="text-[15px] text-black py-6 text-center">Loading your list…</p>
          ) : effectiveError ? (
            <div role="alert" className="py-6 text-center space-y-3">
              <p className="text-[15px] font-medium text-black">{effectiveError}</p>
              <button
                type="button"
                disabled={effectiveLoading}
                onClick={() => void refreshUserData()}
                className={BTN_PRIMARY}
              >
                {effectiveLoading ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          ) : dashboardSubscriptions.length === 0 ? (
            <div className="py-6 px-1 text-center space-y-5">
              <div className="space-y-1.5 max-w-md mx-auto">
                <h3 className="font-display font-bold text-[18px] sm:text-[22px] text-black">
                  Nothing here yet. Tap an app you pay for.
                </h3>
                <p className="text-[12.5px] sm:text-[14px] text-black/70 leading-[1.5]">
                  No sign-in needed. Your list saves right on this device.
                </p>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-w-md mx-auto">
                {EMPTY_STATE_APPS.map((appName) => (
                  <button
                    key={appName}
                    type="button"
                    onClick={() => onAdd(appName === 'Other' ? '' : appName)}
                    className="min-h-[40px] sm:min-h-[44px] rounded-[12px] border border-black/20 bg-white hover:border-black px-2.5 py-2 text-[12.5px] sm:text-[13px] font-medium text-black cursor-pointer transition-colors"
                  >
                    {appName}
                  </button>
                ))}
              </div>
            </div>
          ) : filteredSubs.length === 0 ? (
            <p className="text-[15px] text-black/70 py-6 text-center">
              No subscriptions match the “{filter}” filter.
            </p>
          ) : (
            <ul className="divide-y divide-black/15">
              {filteredSubs.map((sub) => (
                <SubscriptionRow
                  key={sub.id}
                  sub={sub}
                  currency={currency}
                  isBusy={busyId === sub.id}
                  isDuplicate={duplicateIds.has(sub.id)}
                  currentMonthKey={currentMonthKey}
                  onToggleCancel={handleToggleCancel}
                  onDelete={handleDeleteSubscription}
                  onKeepTrial={handleKeepTrial}
                  onUsageCheckIn={handleUsageCheckIn}
                  onRemindMe={handleRemindMe}
                />
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 3. Your money */}
      <section
        id="money"
        aria-labelledby="money-heading"
        className="scroll-mt-24 mb-6"
      >
        <h2
          id="money-heading"
          className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-3"
        >
          Your money
        </h2>
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-7 space-y-5 overflow-hidden">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div className="rounded-[14px] border border-black/10 bg-black/[0.03] p-3.5 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.05em] text-black/65">Monthly</p>
              <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums mt-1 break-words">
                {effectiveError ? '—' : formatMoney(totals.month, currency)}
              </p>
            </div>
            <div className="rounded-[14px] border border-black/10 bg-black/[0.03] p-3.5 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.05em] text-black/65">Yearly</p>
              <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums mt-1 break-words">
                {effectiveError ? '—' : formatMoney(totals.year, currency)}
              </p>
            </div>
            <div className="rounded-[14px] border border-black/10 bg-black/[0.03] p-3.5 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.05em] text-black/65">Daily</p>
              <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums mt-1 break-words">
                {effectiveError ? '—' : formatMoney(dailyCost, currency)}
              </p>
            </div>
            <div className="rounded-[14px] border border-black/10 bg-black/[0.03] p-3.5 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.05em] text-black/65">Next 30 days</p>
              <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums mt-1 break-words">
                {effectiveError ? '—' : formatMoney(next30DaysTotal, currency)}
              </p>
            </div>
            <div className="rounded-[14px] border border-black/10 bg-black/[0.03] p-3.5 col-span-2 sm:col-span-1 min-w-0">
              <p className="text-[11px] uppercase tracking-[0.05em] text-black/65">Budget left</p>
              <p className="font-mono font-bold text-[18px] sm:text-[20px] text-black tabular-nums mt-1 break-words">
                {effectiveError
                  ? '—'
                  : monthlyBudget <= 0
                    ? 'Not set'
                    : totals.month > monthlyBudget
                      ? `-${formatMoney(totals.month - monthlyBudget, currency)}`
                      : formatMoney(monthlyBudget - totals.month, currency)}
              </p>
            </div>
          </div>

          {!effectiveError && !effectiveLoading && (
            <div className="pt-4 border-t border-black/10 space-y-3">
              {monthlyBudget > 0 && (() => {
                const budgetRatio = (totals.month / monthlyBudget) * 100;
                const clampedWidth = Math.min(100, Math.max(0, budgetRatio));
                const isOverBudget = budgetRatio > 100;
                const isNearBudget = budgetRatio > 80 && !isOverBudget;
                const diffAmount = Math.abs(totals.month - monthlyBudget);

                return (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 text-[13px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-black">Monthly budget</span>
                        {isOverBudget && (
                          <span className="text-[11px] uppercase tracking-[0.05em] font-semibold bg-black text-white px-2 py-0.5 rounded-[5px]">
                            Over 100%
                          </span>
                        )}
                        {isNearBudget && (
                          <span className="text-[11px] uppercase tracking-[0.05em] font-semibold border border-black/25 text-black px-2 py-0.5 rounded-[5px]">
                            Above 80%
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-black tabular-nums">
                        <strong>{formatMoney(totals.month, currency)}</strong> /{' '}
                        <strong>{formatMoney(monthlyBudget, currency)}</strong> (
                        {Math.round(budgetRatio)}%)
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-valuenow={Math.round(budgetRatio)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Monthly spend compared to budget"
                      className="w-full h-3 rounded-full bg-black/10 overflow-hidden"
                    >
                      <div
                        className={`h-full rounded-full transition-[width] duration-300 ${
                          isOverBudget ? 'bg-black' : isNearBudget ? 'bg-black/85' : 'bg-black/70'
                        }`}
                        style={{ width: `${clampedWidth}%` }}
                      />
                    </div>
                    <p
                      className={`text-[13px] text-black ${
                        isOverBudget || isNearBudget ? 'font-semibold' : ''
                      }`}
                    >
                      {isOverBudget
                        ? `Over your monthly budget by ${formatMoney(diffAmount, currency)}.`
                        : isNearBudget
                          ? `Above 80% of your monthly budget (${formatMoney(diffAmount, currency)} left).`
                          : `${formatMoney(diffAmount, currency)} left in your monthly budget.`}
                    </p>
                  </div>
                );
              })()}

              {!editingBudget ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {monthlyBudget <= 0 && (
                    <p className="text-[13.5px] text-black/75">
                      Set a monthly budget to see how much you have left each month.
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={handleOpenBudgetEditor}
                    className={BTN_SUBTLE}
                  >
                    {monthlyBudget > 0 ? 'Adjust budget' : 'Set budget'}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => void handleSaveBudget(e)}
                  className="rounded-[14px] border border-black/15 bg-white p-3.5 space-y-3"
                >
                  <label
                    htmlFor="dashboard-budget-input"
                    className="block text-[13px] font-semibold text-black"
                  >
                    Monthly budget ({currencySymbol}) — enter 0 to clear
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1 min-w-0">
                      <span
                        aria-hidden="true"
                        className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-[14px] text-black/70"
                      >
                        {currencySymbol}
                      </span>
                      <input
                        id="dashboard-budget-input"
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={1000000}
                        step={1}
                        value={budgetDraft}
                        onChange={(e) => setBudgetDraft(e.target.value)}
                        placeholder="e.g. 2000"
                        className="w-full min-h-[44px] rounded-[12px] border border-black/25 bg-white pl-9 pr-3 py-2 font-mono text-[14px] text-black focus:outline-2 focus:outline-offset-0 focus:outline-black"
                      />
                    </div>
                    <div className="grid grid-cols-2 sm:flex gap-2">
                      <button
                        type="submit"
                        disabled={savingBudget}
                        className={BTN_PRIMARY}
                      >
                        {savingBudget ? 'Saving…' : 'Save budget'}
                      </button>
                      <button
                        type="button"
                        disabled={savingBudget}
                        onClick={() => {
                          setEditingBudget(false);
                          setBudgetMsg('');
                        }}
                        className={BTN_SUBTLE}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {budgetMsg && (
                <p role="status" className="text-[13px] font-medium text-black">
                  {budgetMsg}
                </p>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 4. Ways to save */}
      <section
        id="save"
        aria-labelledby="save-heading"
        className="scroll-mt-24 mb-6"
      >
        <h2
          id="save-heading"
          className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-3"
        >
          Ways to save
        </h2>
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-7 space-y-6 overflow-hidden">
          {/* 4a. Yearly plan saving for same tier from plans.ts */}
          <div className="pb-5 border-b border-black/10 space-y-2.5">
            <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Switch to yearly (same tier)
            </h3>
            {currency !== 'INR' ? (
              <p className="text-[14px] text-black/75">
                Yearly plan comparisons are only available in INR because the built-in price list stores INR prices only.
              </p>
            ) : yearlySwitchSavings.length === 0 ? (
              <p className="text-[14px] text-black/75">
                No matching yearly-plan savings found for your exact current tiers in our price list. (Only exact app, cycle, and tier matches from our price list are shown — we never guess.)
              </p>
            ) : (
              <ul className="divide-y divide-black/15">
                {yearlySwitchSavings.map(({ sub, tierLabel, currentAnnual, yearlyAmount, savingPerYear }) => (
                  <li
                    key={sub.id}
                    className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-black break-words">
                        {sub.name} ({tierLabel})
                      </p>
                      <p className="text-[12.5px] text-black/75 mt-0.5 break-words">
                        Paying{' '}
                        <span className="font-mono text-black">
                          {formatMoney(currentAnnual, currency)}/yr
                        </span>{' '}
                        on {formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths).toLowerCase()} vs{' '}
                        <span className="font-mono text-black">
                          {formatMoney(yearlyAmount, currency)}/yr
                        </span>{' '}
                        yearly.
                      </p>
                    </div>
                    <span className="font-mono font-bold text-[15px] text-black tabular-nums">
                      Save {formatMoney(savingPerYear, currency)}/yr
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11.5px] text-black/60">
              Source: ByeFee plan list (last checked {PLANS_LAST_CHECKED}). {PLANS_DISCLAIMER}
            </p>
          </div>

          {/* 4b. Marked "not using" */}
          <div className="pb-5 border-b border-black/10 space-y-2.5">
            <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Entries you marked “not using”
            </h3>
            {notUsingSubs.length === 0 ? (
              <p className="text-[14px] text-black/75">
                None marked “not using” yet. Tap <strong>No</strong> next to “Still using this?” on any entry in your list to calculate how much you would save each year.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-[14.5px] text-black">
                  If you cancel the{' '}
                  <strong>
                    {notUsingSubs.length} {notUsingSubs.length === 1 ? 'entry' : 'entries'}
                  </strong>{' '}
                  you marked “not using”, you would save{' '}
                  <strong className="font-mono">
                    {formatMoney(notUsingYearlyTotal, currency)}/year
                  </strong>
                  .
                </p>
                <ul className="divide-y divide-black/15">
                  {notUsingSubs.map((sub) => (
                    <li
                      key={sub.id}
                      className="py-2.5 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2"
                    >
                      <a
                        href={`/sub/${sub.id}`}
                        className="text-[14px] font-medium text-black hover:underline underline-offset-4 break-words"
                      >
                        {sub.name}
                      </a>
                      <span className="font-mono text-[13.5px] font-semibold text-black tabular-nums">
                        {formatMoney(
                          toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths),
                          currency
                        )}
                        /yr
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* 4c. Possible overlaps worded as a question */}
          <div className="space-y-2.5">
            <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Possible overlaps
            </h3>
            {overlapGroups.length === 0 ? (
              <p className="text-[14px] text-black/75">
                No overlapping categories found across your active subscriptions.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {overlapGroups.map((group) => (
                  <li
                    key={group.category}
                    className="rounded-[14px] border border-black/15 bg-black/[0.03] p-3.5 text-[14px] text-black break-words"
                  >
                    Are you still using{' '}
                    <strong>{formatOverlapNames(group.subs.map((s) => s.name))}</strong>?{' '}
                    {group.subs.length === 2 ? 'Both' : `All ${group.subs.length}`} are in{' '}
                    <strong>{group.category}</strong> and cost{' '}
                    <span className="font-mono font-semibold">
                      {formatMoney(group.annualTotal, currency)}/year
                    </span>{' '}
                    together.
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* 5. Your spending */}
      {!effectiveError && (
        <section
          id="spending"
          aria-labelledby="spending-heading"
          className="scroll-mt-24 mb-6"
        >
          <h2
            id="spending-heading"
            className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-3"
          >
            Your spending
          </h2>
          <SpendingInsights
            subscriptions={activeSubscriptions}
            currency={currency}
            busyId={busyId}
            onDismissPriceRise={(subId) => void handleDismissPriceRise(subId)}
          />
        </section>
      )}

      {/* 6. Calendar and savings card */}
      {!effectiveError && (
        <section
          id="calendar"
          aria-labelledby="dashboard-calendar-heading"
          className="scroll-mt-24 space-y-5"
        >
          <div>
            <h2
              id="dashboard-calendar-heading"
              className="font-display font-bold text-[21px] sm:text-[23px] text-black"
            >
              Calendar and savings card
            </h2>
            <p className="text-[12.5px] text-black/65 mt-0.5">
              Tap any day to see upcoming payments and trial end dates.
            </p>
          </div>
          <PaymentCalendarCard />
          <SavingsCardPanel subscriptions={activeSubscriptions} currency={currency} />
        </section>
      )}
    </AppShell>
  );
}
