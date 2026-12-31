import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ButtonWithIcon } from '@/components/ui/button-witn-icon';
import { PaymentCalendarCard } from '../components/PaymentCalendarCard';
import { SpendingInsights } from '../components/SpendingInsights';
import { GlassSegments } from '../components/GlassSegments';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { findGuideForSubscriptionName } from '../data/guides';
import {
  dismissPriceRiseAlert,
  getLegacyLocalData,
  importLegacyLocalData,
  markTrialKept,
  saveUsageCheckIn,
  toggleSubscriptionCancelled,
} from '../lib/dataService';
import {
  dismissLocalPriceRiseAlert,
  markLocalTrialKept,
  saveLocalUsageCheckIn,
  toggleLocalSubscriptionCancelled,
} from '../lib/localDataService';
import {
  calculateTotals,
  cancelByDate,
  type CurrencyCode,
  daysUntil,
  formatCycleLabel,
  formatDisplayDate,
  formatMoney,
  formatPaymentRailBadge,
  getCancelStatus,
  getCurrentMonthKey,
  getDuplicateActiveIds,
  getPaymentRail,
  getPriceRiseInfo,
  getTrialCountdown,
  INDIAN_QUICK_ADD_APPS,
  isExpiredTrial,
  isSubCancelled,
  nextPaymentDate,
  PAYMENT_RAIL_META,
  type Subscription,
  toAnnualAmount,
  toMonthlyAmount,
} from '../types';

type FilterTab = 'All' | 'Active' | 'Trials' | 'Cancelled';

const SavingsCardModal = lazy(() =>
  import('../components/SavingsCardModal').then((m) => ({ default: m.SavingsCardModal }))
);

interface DashboardPageProps {
  onAdd: (initialName?: string) => void;
}

const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[15px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer disabled:opacity-60';

interface SubscriptionRowProps {
  sub: Subscription;
  currency: CurrencyCode;
  isBusy: boolean;
  isDuplicate: boolean;
  currentMonthKey: string;
  onToggleCancel: (subId: string, currentlyCancelled: boolean, amount: number) => void;
  onKeepTrial: (subId: string, amount: number) => void;
  onUsageCheckIn: (subId: string, answer: 'yes' | 'no') => void;
}

const SubscriptionRow = memo(function SubscriptionRow({
  sub,
  currency,
  isBusy,
  isDuplicate,
  currentMonthKey,
  onToggleCancel,
  onKeepTrial,
  onUsageCheckIn,
}: SubscriptionRowProps) {
  const status = getCancelStatus(sub);
  const cancelled = isSubCancelled(sub);
  const trialInfo = getTrialCountdown(sub);
  const priceRise = getPriceRiseInfo(sub);
  const checkedThisMonth = sub.lastUsedCheckMonth === currentMonthKey;
  const matchedGuide = findGuideForSubscriptionName(sub.name);
  const guideHref = matchedGuide ? `#/guides/${matchedGuide.slug}` : '#/guides';
  const rail = getPaymentRail(sub);
  const railBadge = formatPaymentRailBadge(sub);
  const railRevokePath = PAYMENT_RAIL_META[rail].revokePath;
  const monthlyAmt = toMonthlyAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const annualAmt = toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const cycleText = formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths);

  return (
    <li className="py-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={`#/sub/${sub.id}`} className="min-w-0 flex-1 group">
          <span className="flex flex-wrap items-center gap-1.5 font-semibold text-black group-hover:underline underline-offset-4 transition-colors">
            <span className="truncate">{sub.name}</span>
            <span className="text-[10px] uppercase tracking-[0.04em] font-semibold border border-black/20 bg-black/[0.03] text-black px-1.5 py-0.5 rounded-[5px]">
              {railBadge}
            </span>
            {sub.trial && !cancelled && (
              <span className="text-[10px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                Trial{trialInfo ? ` · ${trialInfo.countdownLabel}` : ''}
              </span>
            )}
            {isDuplicate && (
              <span className="text-[10px] uppercase tracking-[0.04em] font-semibold bg-black text-white px-1.5 py-0.5 rounded-[5px]">
                Duplicate
              </span>
            )}
            {priceRise && (
              <span className="text-[10px] uppercase tracking-[0.04em] font-semibold border border-black/30 bg-white px-1.5 py-0.5 rounded-[5px] text-black">
                <span className="font-mono">+{formatMoney(priceRise.extraPerYear, currency)}</span>/yr
              </span>
            )}
          </span>
          <span
            className={`block text-[12px] mt-0.5 ${
              status.urgent ? 'font-bold text-black underline underline-offset-2' : 'text-black/70'
            }`}
          >
            {trialInfo ? trialInfo.warningText : status.text}
          </span>
          <span className="block text-[11px] text-black/60 mt-0.5 truncate">
            Revoke: {railRevokePath}
          </span>
        </a>

        <div className="text-right shrink-0">
          <span className="block font-mono font-semibold tabular-nums text-black">
            {formatMoney(sub.amount, currency)}
            <span className="font-sans text-[11.5px] font-normal text-black/65"> {cycleText}</span>
          </span>
          <span className="block font-mono text-[11px] text-black/65 tabular-nums">
            <span className="text-black font-medium">{formatMoney(monthlyAmt, currency)}</span>/mo ·{' '}
            {formatMoney(annualAmt, currency)}/yr
          </span>
        </div>

        <a href={guideHref} className={BTN_SUBTLE}>
          Guide
        </a>

        <button
          type="button"
          disabled={isBusy}
          className={BTN_SUBTLE}
          onClick={() => onToggleCancel(sub.id, cancelled, sub.amount)}
        >
          {cancelled ? 'Restore' : 'I cancelled'}
        </button>

        {isExpiredTrial(sub) && (
          <button
            type="button"
            disabled={isBusy}
            className={BTN_SUBTLE}
            onClick={() => onKeepTrial(sub.id, sub.amount)}
          >
            I kept it
          </button>
        )}
      </div>

      {!cancelled && (
        <div className="flex flex-wrap items-center gap-2 text-[12px] text-black">
          {!checkedThisMonth ? (
            <>
              <span>Still using this?</span>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onUsageCheckIn(sub.id, 'yes')}
                className="liquid-glass-btn-subtle px-3 py-1 rounded-full text-[12px] text-black font-medium cursor-pointer disabled:opacity-50"
              >
                Yes
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onUsageCheckIn(sub.id, 'no')}
                className="liquid-glass-btn-subtle px-3 py-1 rounded-full text-[12px] text-black font-medium cursor-pointer disabled:opacity-50"
              >
                No
              </button>
            </>
          ) : sub.lastUsedAnswer === 'no' ? (
            <>
              <span>Marked not using this month.</span>
              <a href={`#/sub/${sub.id}`} className="underline underline-offset-2 font-semibold">
                Review &amp; cancel
              </a>
            </>
          ) : (
            <span>Checked this month: still using.</span>
          )}
        </div>
      )}
    </li>
  );
});

export function DashboardPage({ onAdd }: DashboardPageProps) {
  const { user, isLocalMode, dataLoading, dataError, profile, subscriptions, refreshUserData } = useAuth();
  const [filter, setFilter] = useState<FilterTab>('All');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [legacyCount, setLegacyCount] = useState(0);
  const [showSavingsCard, setShowSavingsCard] = useState(false);

  useEffect(() => {
    const legacy = getLegacyLocalData();
    setLegacyCount(Array.isArray(legacy?.subs) ? legacy.subs.length : 0);
  }, []);

  const activeSubscriptions = subscriptions;
  const currency = profile?.currency ?? 'INR';
  const monthlyBudget = profile?.monthlyBudget ?? 0;
  const currentMonthKey = useMemo(() => getCurrentMonthKey(), []);
  const effectiveLoading = !isLocalMode && dataLoading;
  const effectiveError = isLocalMode ? '' : dataError;
  const totals = useMemo(() => calculateTotals(activeSubscriptions), [activeSubscriptions]);

  const endedTrials = useMemo(() => {
    return activeSubscriptions
      .filter((s) => isExpiredTrial(s))
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }, [activeSubscriptions]);

  const nextCancelSub = useMemo(() => {
    const active = activeSubscriptions.filter((s) => !isSubCancelled(s) && !isExpiredTrial(s));
    if (active.length === 0) return null;
    return active.sort((a, b) => cancelByDate(a).getTime() - cancelByDate(b).getTime())[0];
  }, [activeSubscriptions]);

  const hasActiveUpcoming = useMemo(
    () => activeSubscriptions.some((s) => !isSubCancelled(s) && !isExpiredTrial(s)),
    [activeSubscriptions]
  );

  const duplicateIds = useMemo(() => getDuplicateActiveIds(activeSubscriptions), [activeSubscriptions]);

  const priceRiseItems = useMemo(
    () =>
      activeSubscriptions
        .map((sub) => ({ sub, info: getPriceRiseInfo(sub) }))
        .filter((x): x is { sub: typeof x.sub; info: NonNullable<typeof x.info> } => Boolean(x.info)),
    [activeSubscriptions]
  );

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

  const filterTabs = useMemo(() => {
    let activeCount = 0;
    let trialCount = 0;
    let cancelledCount = 0;
    for (const s of activeSubscriptions) {
      if (isSubCancelled(s)) {
        cancelledCount += 1;
      } else {
        activeCount += 1;
        if (s.trial) trialCount += 1;
      }
    }
    return [
      { key: 'All', label: 'All', count: activeSubscriptions.length },
      { key: 'Active', label: 'Active', count: activeCount },
      { key: 'Trials', label: 'Trials', count: trialCount },
      { key: 'Cancelled', label: 'Cancelled', count: cancelledCount },
    ];
  }, [activeSubscriptions]);

  const activeFilterIdx = useMemo(
    () => filterTabs.findIndex((t) => t.key === filter),
    [filterTabs, filter]
  );

  const filteredSubs = useMemo(() => {
    return activeSubscriptions
      .filter((s) => {
        const cancelled = isSubCancelled(s);
        if (filter === 'Cancelled') return cancelled;
        if (filter === 'Trials') return s.trial && !cancelled;
        if (filter === 'Active') return !cancelled;
        return true;
      })
      .sort(
        (a, b) =>
          Number(isSubCancelled(a)) - Number(isSubCancelled(b)) ||
          nextPaymentDate(a).getTime() - nextPaymentDate(b).getTime()
      );
  }, [activeSubscriptions, filter]);

  const handleToggleCancel = useCallback(
    async (subId: string, currentlyCancelled: boolean, amount: number) => {
      if (isLocalMode || !user) {
        try {
          toggleLocalSubscriptionCancelled(subId, !currentlyCancelled, amount);
          await refreshUserData();
          setStatusMsg(
            currentlyCancelled ? 'Restored subscription.' : 'Marked as cancelled.'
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
        await toggleSubscriptionCancelled(user.uid, subId, !currentlyCancelled, amount);
        await refreshUserData();
      } catch (err) {
        console.error(err);
        setStatusMsg('Could not update subscription status.');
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
              : 'Saved: marked not using this month. Open the entry to review cancellation steps.'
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
        await saveUsageCheckIn(user.uid, subId, currentMonthKey, answer);
        await refreshUserData();
        setStatusMsg(
          answer === 'yes'
            ? 'Saved: still using this month.'
            : 'Saved: marked not using this month. Open the entry to review cancellation steps.'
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

  const handleImportLegacy = async () => {
    if (!user || !user.emailVerified) return;
    setImporting(true);
    setStatusMsg('');
    try {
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

  const greetingName = user ? profile?.displayName || user.displayName || '' : profile?.displayName || '';
  const nextCancelInfo = useMemo(() => {
    if (!nextCancelSub) return null;
    const cDate = cancelByDate(nextCancelSub);
    const diff = daysUntil(cDate);
    const countdown =
      diff < 0
        ? 'Due today or overdue'
        : diff === 0
          ? 'Cancel today'
          : diff === 1
            ? '1 day left'
            : `${diff} days left`;
    return { cDate, countdown, urgent: diff <= 3, trial: getTrialCountdown(nextCancelSub) };
  }, [nextCancelSub]);

  return (
    <AppShell
      active="dashboard"
      title={greetingName ? `Hello, ${greetingName}` : 'Your dashboard'}
      intro="Soonest payments come first. Tap any entry for details, proof and cancellation steps."
    >
      {isLocalMode && (
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-5 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-medium text-black">
              <strong>Saved on this device</strong> — no account needed.
            </p>
            <p className="text-[12px] text-black/75 mt-0.5">
              Export a JSON backup anytime in Profile, or sign in to sync across devices.
            </p>
          </div>
          <a href="#/profile" className={BTN_SUBTLE}>
            Backup &amp; sync
          </a>
        </div>
      )}

      {!isLocalMode && <VerifyEmailBanner />}

      {!isLocalMode && legacyCount > 0 && user?.emailVerified && (
        <div className="liquid-glass-card rounded-[20px] p-5 mb-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] text-black">
            Found <strong className="text-black">{legacyCount}</strong> saved item{legacyCount === 1 ? '' : 's'} in this browser from the preview. Import them to sync with your cloud account?
          </p>
          <button
            type="button"
            disabled={importing}
            onClick={handleImportLegacy}
            className={BTN_PRIMARY}
          >
            {importing ? 'Importing…' : 'Import to cloud'}
          </button>
        </div>
      )}

      {/* Ended trials requiring confirmation */}
      {!effectiveError && !effectiveLoading && endedTrials.length > 0 && (
        <section
          aria-label="Trial ended: did you keep it?"
          className="liquid-glass-card rounded-[20px] p-5 sm:p-6 mb-5"
        >
          <div className="mb-3">
            <h2 className="font-display font-bold text-[19px] sm:text-[21px] text-black">
              Trial ended: did you keep it? ({endedTrials.length})
            </h2>
            <p className="text-[12px] text-black mt-0.5">
              These free trials are past their end date and are excluded from upcoming alerts until you choose.
            </p>
          </div>
          <ul className="divide-y divide-black/15">
            {endedTrials.map((sub) => {
              const isBusy = busyId === sub.id;
              return (
                <li
                  key={sub.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <a
                      href={`#/sub/${sub.id}`}
                      className="font-semibold text-[15px] text-black hover:underline underline-offset-4"
                    >
                      {sub.name}
                    </a>
                    <p className="text-[12px] text-black mt-0.5">
                      Ended <span className="font-mono">{formatDisplayDate(sub.nextRenewalDate)}</span> ·{' '}
                      <span className="font-mono">{formatMoney(sub.amount, currency)}</span> {sub.billingCycle}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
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
                      I cancelled
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Next cancel-by date spotlight */}
      {!effectiveError && nextCancelSub && nextCancelInfo && (
        <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black mb-1">
              Next cancel-by date{nextCancelSub.trial ? ' · Free trial' : ''}
            </p>
            <p className="font-display font-bold text-[22px] sm:text-[26px] leading-[1.15] text-black truncate">
              {nextCancelSub.name}{' '}
              <span className="font-mono font-semibold text-[18px] sm:text-[20px] tabular-nums">
                · {formatMoney(nextCancelSub.amount, currency)}
              </span>
            </p>
            <p className="text-[13px] text-black mt-1">
              <strong>{nextCancelInfo.countdown}</strong> · Cancel by{' '}
              <span className="font-mono">{formatDisplayDate(nextCancelInfo.cDate)}</span>
            </p>
            {nextCancelInfo.trial && (
              <p className="text-[13px] font-medium text-black mt-1">
                {nextCancelInfo.trial.warningText}
              </p>
            )}
          </div>
          <a href={`#/sub/${nextCancelSub.id}`} className={BTN_PRIMARY}>
            View exit steps
          </a>
        </div>
      )}

      {!effectiveError && !effectiveLoading && !nextCancelSub && (
        <div className="liquid-glass-card rounded-[20px] p-5 mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[14px] text-black">
            <strong>Next cancel-by date:</strong> No upcoming subscriptions or trials yet.
          </p>
          <button type="button" onClick={() => onAdd('')} className={BTN_SUBTLE}>
            Add first plan
          </button>
        </div>
      )}

      {/* Totals & savings jar */}
      <div className="grid sm:grid-cols-3 gap-4 mb-5">
        {[
          ['Per month (average)', totals.month],
          ['Per year', totals.year],
          ['Savings jar (per year)', totals.saved],
        ].map(([label, value]) => (
          <div key={String(label)} className="liquid-glass-card rounded-[20px] p-5 sm:p-7 flex flex-col justify-between gap-3">
            <div>
              <p className="text-[12px] uppercase tracking-[0.05em] text-black">{label}</p>
              <p className="font-mono font-bold text-[26px] sm:text-[30px] tracking-[-0.02em] text-black tabular-nums mt-1.5">
                {effectiveError ? '—' : formatMoney(Number(value), currency)}
              </p>
            </div>
            {label === 'Savings jar (per year)' && !effectiveError && (
              <button
                type="button"
                onClick={() => setShowSavingsCard(true)}
                className="text-[12.5px] font-medium text-black underline underline-offset-4 text-left cursor-pointer hover:opacity-70"
              >
                Share savings card
              </button>
            )}
          </div>
        ))}
      </div>

      {/* Monthly budget progress */}
      {!effectiveError && !effectiveLoading && (
        monthlyBudget > 0 ? (() => {
          const budgetRatio = (totals.month / monthlyBudget) * 100;
          const clampedWidth = Math.min(100, Math.max(0, budgetRatio));
          const isOverBudget = budgetRatio > 100;
          const isNearBudget = budgetRatio > 80 && !isOverBudget;
          const diffAmount = Math.abs(totals.month - monthlyBudget);

          return (
            <section
              aria-label="Monthly budget progress"
              className="liquid-glass-card rounded-[20px] p-5 sm:p-6 mb-5"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display font-bold text-[18px] text-black">
                    Monthly budget
                  </h2>
                  {isOverBudget && (
                    <span className="text-[10px] uppercase tracking-[0.05em] font-semibold bg-black text-white px-2 py-0.5 rounded-[5px]">
                      Over 100%
                    </span>
                  )}
                  {isNearBudget && (
                    <span className="text-[10px] uppercase tracking-[0.05em] font-semibold border border-black/25 text-black px-2 py-0.5 rounded-[5px]">
                      Above 80%
                    </span>
                  )}
                </div>
                <p className="text-[13px] sm:text-[14px] text-black tabular-nums">
                  <span className="font-mono font-semibold">{formatMoney(totals.month, currency)}</span>
                  {' / '}
                  <span className="font-mono font-semibold">{formatMoney(monthlyBudget, currency)}</span>{' '}
                  <span className="font-normal">({Math.round(budgetRatio)}%)</span>
                </p>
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
                  className={`bar-grow-x h-full rounded-full transition-[width] duration-300 ${
                    isOverBudget ? 'bg-black' : isNearBudget ? 'bg-black/85' : 'bg-black/70'
                  }`}
                  style={{ width: `${clampedWidth}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 mt-2.5 text-[13px] text-black">
                <p className={isOverBudget || isNearBudget ? 'font-semibold' : ''}>
                  {isOverBudget
                    ? `Warning: You are over your monthly budget by ${formatMoney(diffAmount, currency)}.`
                    : isNearBudget
                      ? `Warning: You have used over 80% of your budget (${formatMoney(diffAmount, currency)} remaining).`
                      : `${formatMoney(diffAmount, currency)} left in your monthly budget.`}
                </p>
                <a
                  href="#/profile"
                  className="text-[12.5px] font-medium underline underline-offset-4 hover:opacity-70"
                >
                  Adjust budget
                </a>
              </div>
            </section>
          );
        })() : (
          <div className="liquid-glass-card rounded-[20px] px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-2 text-[14px] text-black">
            <span>Set a monthly budget to track your average subscription spend.</span>
            <a href="#/profile" className="font-medium underline underline-offset-4 hover:opacity-70">
              Set budget in Profile
            </a>
          </div>
        )
      )}

      {/* In-app alerts for the next 7 days */}
      {!effectiveError &&
        !effectiveLoading &&
        hasActiveUpcoming && (
        <section
          aria-label="Due in the next 7 days"
          className="liquid-glass-card rounded-[20px] p-5 sm:p-6 mb-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
            <div>
              <h2 className="font-display font-bold text-[19px] text-black">
                Due in the next 7 days
                {dueSoonItems.length > 0 ? ` (${dueSoonItems.length})` : ''}
              </h2>
              <p className="text-[11px] text-black mt-0.5">
                In-app alert only — use your calendar (.ics) for phone or desktop notifications.
              </p>
            </div>
            <a href="#/reminders" className={BTN_SUBTLE}>
              Export calendar (.ics)
            </a>
          </div>

          {dueSoonItems.length === 0 ? (
            <p className="text-[14px] text-black pt-1">
              Nothing due in the next 7 days.
            </p>
          ) : (
            <ul className="divide-y divide-black/15 mt-2">
              {dueSoonItems.map(({ sub, payDate, cDate, daysToCancel, daysToPay }) => {
                const timingLabel =
                  daysToPay < 0
                    ? 'Overdue / check account'
                    : daysToPay === 0
                      ? 'Charges today'
                      : daysToCancel <= 0
                        ? `Cancel today · charges ${formatDisplayDate(payDate)}`
                        : daysToCancel === 1
                          ? `Cancel in 1 day (${formatDisplayDate(cDate)})`
                          : `Cancel in ${daysToCancel} days (${formatDisplayDate(cDate)})`;
                return (
                  <li key={sub.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <a
                        href={`#/sub/${sub.id}`}
                        className="font-semibold text-[15px] text-black hover:underline underline-offset-4"
                      >
                        {sub.name}
                      </a>
                      {sub.trial && (
                        <span className="ml-2 text-[10px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                          Trial
                        </span>
                      )}
                      <p className="text-[12px] text-black mt-0.5">
                        {timingLabel}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-[14px] tabular-nums text-black">
                        {formatMoney(sub.amount, currency)}
                      </span>
                      <a href={`#/sub/${sub.id}`} className={BTN_SUBTLE}>
                        Review
                      </a>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {/* Price rise alerts */}
      {priceRiseItems.length > 0 && (
        <div className="space-y-3 mb-5">
          {priceRiseItems.map(({ sub, info }) => (
            <div
              key={sub.id}
              role="alert"
              className="liquid-glass-card rounded-[20px] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-[14px] text-black">
                <strong>Price rise alert ({sub.name}):</strong>{' '}
                {formatMoney(info.previousAmount, currency)} → {formatMoney(info.currentAmount, currency)}{' '}
                (extra <strong>{formatMoney(info.extraPerYear, currency)}/year</strong>).
              </p>
              <div className="flex flex-wrap gap-2">
                <a href={`#/sub/${sub.id}`} className={BTN_SUBTLE}>
                  Review
                </a>
                <button
                  type="button"
                  disabled={busyId === sub.id}
                  onClick={() => void handleDismissPriceRise(sub.id)}
                  className={BTN_SUBTLE}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Duplicate plan warning */}
      {duplicateIds.size > 0 && (
        <div
          role="alert"
          className="liquid-glass-card rounded-[20px] p-4 mb-5 text-[14px] text-black"
        >
          <strong>Duplicate plan warning:</strong> {duplicateIds.size} active entries share the same plan name. Review the entries marked <strong>Duplicate</strong> below so you don’t pay twice.
        </div>
      )}

      {statusMsg && (
        <p role="status" className="text-[14px] font-medium text-black mb-4">
          {statusMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <GlassSegments
          variant="ink"
          sounds
          ariaLabel="Filter subscriptions"
          items={filterTabs}
          activeIndex={activeFilterIdx}
          onSelect={(_, item) => setFilter(item.key as FilterTab)}
        />

        <ButtonWithIcon
          label="Add subscription"
          onClick={() => onAdd('')}
          size="md"
          icon="plus"
        />
      </div>

      <div className="liquid-glass-card rounded-[20px] p-4 sm:p-8">
        {effectiveLoading && activeSubscriptions.length === 0 ? (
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
        ) : activeSubscriptions.length === 0 ? (
          <div className="py-10 px-2 text-center space-y-6">
            <div className="space-y-2 max-w-md mx-auto">
              <h2 className="font-display font-bold text-[24px] text-black">
                Start tracking your recurring payments
              </h2>
              <p className="text-[14px] text-black/70 leading-[1.55]">
                No login required. Everything stays private on this device with exact AutoPay revoke instructions and dual calendar alarms.
              </p>
            </div>
            <div>
              <ButtonWithIcon
                label="Add first subscription"
                onClick={() => onAdd('')}
                size="md"
                icon="plus"
              />
            </div>
            <div className="pt-2 space-y-2.5 max-w-2xl mx-auto">
              <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/60">
                One-tap India presets
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {INDIAN_QUICK_ADD_APPS.map((app) => (
                  <button
                    key={app.name}
                    type="button"
                    onClick={() => onAdd(app.name)}
                    className="rounded-[10px] border border-black/18 bg-white hover:border-black px-3 py-1.5 text-[12.5px] font-medium text-black cursor-pointer transition-colors"
                  >
                    + {app.name}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => onAdd('')}
                  className="rounded-[10px] border border-dashed border-black/35 hover:border-black px-3 py-1.5 text-[12.5px] font-medium text-black/75 hover:text-black cursor-pointer transition-colors"
                >
                  + Custom
                </button>
              </div>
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
                onKeepTrial={handleKeepTrial}
                onUsageCheckIn={handleUsageCheckIn}
              />
            ))}
          </ul>
        )}
      </div>

      {!effectiveError && (
        <section aria-labelledby="dashboard-calendar-heading" className="mt-6">
          <div className="mb-3">
            <h2
              id="dashboard-calendar-heading"
              className="font-display font-bold text-[21px] sm:text-[23px] text-black"
            >
              Payment calendar
            </h2>
            <p className="text-[12.5px] text-black/65 mt-0.5">
              Tap any day to filter renewals and trial end dates.
            </p>
          </div>
          <PaymentCalendarCard onAdd={onAdd} />
        </section>
      )}

      {!effectiveError && <SpendingInsights subscriptions={activeSubscriptions} currency={currency} />}

      {activeSubscriptions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-6">
          {INDIAN_QUICK_ADD_APPS.map((app) => (
            <button
              key={app.name}
              type="button"
              onClick={() => onAdd(app.name)}
              className={BTN_SUBTLE}
            >
              + {app.name}
            </button>
          ))}
          <button type="button" onClick={() => onAdd('')} className={BTN_SUBTLE}>
            + Custom
          </button>
        </div>
      )}

      {showSavingsCard && (
        <Suspense fallback={null}>
          <SavingsCardModal
            subscriptions={activeSubscriptions}
            currency={currency}
            onClose={() => setShowSavingsCard(false)}
          />
        </Suspense>
      )}
    </AppShell>
  );
}
