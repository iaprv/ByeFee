import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import LinkButton from '@/components/ui/link-button';
import { PaymentCalendarCard } from '../components/PaymentCalendarCard';
import { SpendingInsights } from '../components/SpendingInsights';
import { GlassSegments } from '../components/GlassSegments';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import { findGuideForSubscriptionName } from '../data/guides';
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
  'liquid-glass-cta min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-5 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60';
const BTN_SUBTLE =
  'liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-3.5 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-60';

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
  const guideHref = matchedGuide ? `/guides/${matchedGuide.slug}` : '/guides';
  const rail = getPaymentRail(sub);
  const railBadge = formatPaymentRailBadge(sub);
  const railRevokePath = PAYMENT_RAIL_META[rail].revokePath;
  const monthlyAmt = toMonthlyAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const annualAmt = toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
  const cycleText = formatCycleLabel(sub.billingCycle, sub.billingIntervalMonths);

  return (
    <li className="py-4 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <a href={`/sub/${sub.id}`} className="min-w-0 flex-1 group">
          <span className="flex flex-wrap items-center gap-2 font-semibold text-[16px] text-black group-hover:underline underline-offset-4 transition-colors">
            <span className="truncate">{sub.name}</span>
            {sub.trial && !cancelled && (
              <span className="text-[12px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
                Trial{trialInfo ? ` · ${trialInfo.countdownLabel}` : ''}
              </span>
            )}
            {isDuplicate && (
              <span className="text-[12px] uppercase tracking-[0.04em] font-semibold bg-black text-white px-1.5 py-0.5 rounded-[5px]">
                Duplicate
              </span>
            )}
            {priceRise && (
              <span className="text-[12px] uppercase tracking-[0.04em] font-semibold border border-black/25 bg-white px-1.5 py-0.5 rounded-[5px] text-black">
                +<span className="font-mono">{formatMoney(priceRise.extraPerYear, currency)}</span>/yr
              </span>
            )}
          </span>
          <span
            className={`block text-[13px] mt-0.5 ${
              status.urgent ? 'font-semibold text-black underline underline-offset-2' : 'text-black'
            }`}
          >
            {trialInfo ? trialInfo.warningText : status.text}
          </span>
          <span className="block text-[12px] text-black/65 mt-0.5">
            {railBadge} · {railRevokePath}
          </span>
        </a>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <span className="text-right">
            <span className="block font-mono font-semibold text-[16px] tabular-nums text-black">
              {formatMoney(sub.amount, currency)}
            </span>
            <span className="block text-[12px] uppercase tracking-[0.04em] text-black/70">
              {cycleText}
            </span>
            <span className="block font-mono text-[12px] text-black/60 tabular-nums">
              {formatMoney(monthlyAmt, currency)}/mo · {formatMoney(annualAmt, currency)}/yr
            </span>
          </span>

          <a href={guideHref} className={BTN_SUBTLE}>
            How to cancel
          </a>

          <button
            type="button"
            disabled={isBusy}
            className={BTN_SUBTLE}
            onClick={() => onToggleCancel(sub.id, cancelled, sub.amount)}
          >
            {cancelled ? 'Undo cancel' : 'I cancelled it'}
          </button>

          {isExpiredTrial(sub) && (
            <button
              type="button"
              disabled={isBusy}
              className={BTN_PRIMARY}
              onClick={() => onKeepTrial(sub.id, sub.amount)}
            >
              I kept it
            </button>
          )}
        </div>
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
  const [lastCancelled, setLastCancelled] = useState<{
    id: string;
    name: string;
    amount: number;
  } | null>(null);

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
      const targetName =
        activeSubscriptions.find((s) => s.id === subId)?.name ?? 'subscription';
      if (isLocalMode || !user) {
        try {
          toggleLocalSubscriptionCancelled(subId, !currentlyCancelled, amount);
          await refreshUserData();
          if (!currentlyCancelled) {
            setLastCancelled({ id: subId, name: targetName, amount });
            setStatusMsg('');
          } else {
            setLastCancelled((prev) => (prev?.id === subId ? null : prev));
            setStatusMsg(`${targetName} is back on your list.`);
          }
        } catch (err) {
          setLastCancelled(null);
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
        if (!currentlyCancelled) {
          setLastCancelled({ id: subId, name: targetName, amount });
        } else {
          setLastCancelled((prev) => (prev?.id === subId ? null : prev));
          setStatusMsg(`${targetName} is back on your list.`);
        }
      } catch (err) {
        console.error(err);
        setLastCancelled(null);
        setStatusMsg('Could not update subscription status.');
      } finally {
        setBusyId(null);
      }
    },
    [activeSubscriptions, isLocalMode, user, refreshUserData]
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
        const { saveUsageCheckIn } = await import('../lib/dataService');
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

  const nextCancelInfo = useMemo(() => {
    if (!nextCancelSub) return null;
    const cDate = cancelByDate(nextCancelSub);
    const diff = daysUntil(cDate);
    const countdown =
      diff < 0
        ? 'Payment due today'
        : diff === 0
          ? 'Cancel today'
          : diff === 1
            ? '1 day left'
            : `${diff} days left`;
    return { cDate, diff, countdown, urgent: diff <= 3, trial: getTrialCountdown(nextCancelSub) };
  }, [nextCancelSub]);

  const greetingName = (profile?.displayName || user?.displayName || '').split(' ')[0];

  return (
    <AppShell
      active="dashboard"
      title={greetingName ? `Hi, ${greetingName}` : 'Your subscriptions'}
      intro="Soonest cancel-by date first. Click any entry for steps, proof and price memory."
    >
      {isLocalMode && (
        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-5 mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-black">
              Saved on this device
            </p>
            <p className="text-[12.5px] text-black/70 mt-0.5">
              Without signing in, your list stays only on this device. Clearing browser data will delete it.
            </p>
          </div>
          <a href="/profile" className={BTN_SUBTLE}>
            Settings &amp; sign in
          </a>
        </div>
      )}

      {!isLocalMode && <VerifyEmailBanner />}

      {!isLocalMode && legacyCount > 0 && user?.emailVerified && (
        <div className="liquid-glass-card rounded-[20px] p-5 mb-5 flex flex-wrap items-center justify-between gap-4">
          <p className="text-[14px] text-black">
            Found <strong className="text-black">{legacyCount}</strong> older item{legacyCount === 1 ? '' : 's'} saved on this device. Move them into your ByeFee account?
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

      {/* 1. Add button + filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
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
          className="inline-flex items-center justify-center rounded-full px-6 h-12 text-[14px] sm:text-[15px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
        />

        {activeSubscriptions.length > 0 && (
          <GlassSegments
            variant="ink"
            ariaLabel="Filter subscriptions"
            items={filterTabs}
            activeIndex={activeFilterIdx}
            onSelect={(_, item) => setFilter(item.key as FilterTab)}
          />
        )}
      </div>

      {lastCancelled && (
        <div
          role="status"
          className="liquid-glass-card rounded-[16px] px-4 py-3 mb-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-[14px] font-medium text-black">
            Marked <strong>{lastCancelled.name}</strong> as cancelled.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busyId === lastCancelled.id}
              onClick={() =>
                void handleToggleCancel(lastCancelled.id, true, lastCancelled.amount)
              }
              className={BTN_SUBTLE}
            >
              Undo
            </button>
            <button
              type="button"
              onClick={() => setLastCancelled(null)}
              className="min-h-[44px] px-2 text-[13px] text-black/75 underline underline-offset-4 cursor-pointer hover:text-black"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {statusMsg && (
        <p role="status" className="text-[13px] font-medium text-black mb-4">
          {statusMsg}
        </p>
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
              These free trials are past their end date and are paused from alerts until you choose.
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
                      href={`/sub/${sub.id}`}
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
                      I cancelled it
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* 2. List (soonest first) */}
      <div className="liquid-glass-card rounded-[20px] p-4 sm:p-8 mb-5">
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
          <div className="py-8 px-2 text-center space-y-5">
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="font-display font-bold text-[22px] sm:text-[24px] text-black">
                Nothing here yet. Tap an app you pay for.
              </h2>
              <p className="text-[14px] text-black/70 leading-[1.55]">
                No sign-in needed. Your list saves right on this device.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-2 max-w-md mx-auto">
              {EMPTY_STATE_APPS.map((appName) => (
                <button
                  key={appName}
                  type="button"
                  onClick={() => onAdd(appName === 'Other' ? '' : appName)}
                  className="min-h-[44px] rounded-[12px] border border-black/20 bg-white hover:border-black px-2.5 py-2 text-[13px] font-medium text-black cursor-pointer transition-colors"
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
                onKeepTrial={handleKeepTrial}
                onUsageCheckIn={handleUsageCheckIn}
              />
            ))}
          </ul>
        )}
      </div>

      {/* 3. Next payment */}
      {!effectiveError && nextCancelSub && nextCancelInfo && (
        <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7 mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black mb-1">
              Next payment{nextCancelSub.trial ? ' · Free trial' : ''}
            </p>
            <p className="font-display font-bold text-[22px] sm:text-[26px] leading-[1.15] text-black truncate">
              {nextCancelSub.name}{' '}
              <span className="font-mono font-semibold text-[18px] sm:text-[20px] tabular-nums">
                · {formatMoney(nextCancelSub.amount, currency)}
              </span>
            </p>
            <p className="text-[13px] text-black mt-1">
              {nextCancelInfo.diff < 0 ? (
                <strong>Payment due today</strong>
              ) : (
                <>
                  <strong>{nextCancelInfo.countdown}</strong> · Cancel by{' '}
                  <span className="font-mono">{formatDisplayDate(nextCancelInfo.cDate)}</span>
                </>
              )}
            </p>
            {nextCancelInfo.trial && (
              <p className="text-[13px] font-medium text-black mt-1">
                {nextCancelInfo.trial.warningText}
              </p>
            )}
          </div>
          <a href={`/sub/${nextCancelSub.id}`} className={BTN_PRIMARY}>
            How to cancel
          </a>
        </div>
      )}

      {/* 4. Monthly total */}
      <div className="grid sm:grid-cols-2 gap-4 mb-5">
        <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7">
          <p className="text-[12px] uppercase tracking-[0.05em] text-black">Monthly total</p>
          <p className="font-mono font-bold text-[26px] sm:text-[30px] tracking-[-0.02em] text-black tabular-nums mt-1.5">
            {effectiveError ? '—' : formatMoney(totals.month, currency)}
          </p>
        </div>
        <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7">
          <p className="text-[12px] uppercase tracking-[0.05em] text-black">Yearly total</p>
          <p className="font-mono font-bold text-[26px] sm:text-[30px] tracking-[-0.02em] text-black tabular-nums mt-1.5">
            {effectiveError ? '—' : formatMoney(totals.year, currency)}
          </p>
        </div>
      </div>

      {/* 5. Monthly budget */}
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
                    <span className="text-[12px] uppercase tracking-[0.05em] font-semibold bg-black text-white px-2 py-0.5 rounded-[5px]">
                      Over 100%
                    </span>
                  )}
                  {isNearBudget && (
                    <span className="text-[12px] uppercase tracking-[0.05em] font-semibold border border-black/25 text-black px-2 py-0.5 rounded-[5px]">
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
                  className={`h-full rounded-full transition-[width] duration-300 ${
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
                  href="/profile"
                  className="text-[12.5px] font-medium underline underline-offset-4 hover:opacity-70"
                >
                  Adjust budget
                </a>
              </div>
            </section>
          );
        })() : (
          <div className="liquid-glass-card rounded-[20px] px-5 py-4 mb-5 flex flex-wrap items-center justify-between gap-2 text-[14px] text-black">
            <span>Set a monthly budget to see how much you spend each month.</span>
            <a href="/profile" className="font-medium underline underline-offset-4 hover:opacity-70">
              Set budget in Profile
            </a>
          </div>
        )
      )}

      {/* 6. Savings */}
      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-7 mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[12px] uppercase tracking-[0.05em] text-black">Saved by cancelling (per year)</p>
          <p className="font-mono font-bold text-[26px] sm:text-[30px] tracking-[-0.02em] text-black tabular-nums mt-1.5">
            {effectiveError ? '—' : formatMoney(totals.saved, currency)}
          </p>
        </div>
        {!effectiveError && (
          <button
            type="button"
            onClick={() => setShowSavingsCard(true)}
            className={BTN_SUBTLE}
          >
            Share savings card
          </button>
        )}
      </div>

      {/* Price rise alerts & duplicate warnings */}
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
                <a href={`/sub/${sub.id}`} className={BTN_SUBTLE}>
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

      {duplicateIds.size > 0 && (
        <div
          role="alert"
          className="liquid-glass-card rounded-[20px] p-4 mb-5 text-[14px] text-black"
        >
          <strong>Duplicate plan warning:</strong> {duplicateIds.size} active entries share the same app name. Review the ones marked <strong>Duplicate</strong> above so you don’t pay twice.
        </div>
      )}

      {/* Due in the next 7 days */}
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
              <p className="text-[12px] text-black mt-0.5">
                Save these dates in your calendar to get reminder alerts.
              </p>
            </div>
            <a href="/reminders" className={BTN_SUBTLE}>
              Get reminders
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
                  daysToPay <= 0
                    ? 'Payment due today'
                    : daysToCancel <= 0
                      ? `Cancel today · charges ${formatDisplayDate(payDate)}`
                      : daysToCancel === 1
                        ? `Cancel in 1 day (${formatDisplayDate(cDate)})`
                        : `Cancel in ${daysToCancel} days (${formatDisplayDate(cDate)})`;
                return (
                  <li key={sub.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <a
                        href={`/sub/${sub.id}`}
                        className="font-semibold text-[15px] text-black hover:underline underline-offset-4"
                      >
                        {sub.name}
                      </a>
                      {sub.trial && (
                        <span className="ml-2 text-[12px] uppercase tracking-[0.04em] font-semibold accent-yellow-soft px-1.5 py-0.5 rounded-[5px]">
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
                      <a href={`/sub/${sub.id}`} className={BTN_SUBTLE}>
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

      {/* 7. Insights */}
      {!effectiveError && <SpendingInsights subscriptions={activeSubscriptions} currency={currency} />}

      {/* 8. Calendar */}
      {!effectiveError && (
        <section
          id="calendar"
          aria-labelledby="dashboard-calendar-heading"
          className="mt-6 scroll-mt-24"
        >
          <div className="mb-3">
            <h2
              id="dashboard-calendar-heading"
              className="font-display font-bold text-[21px] sm:text-[23px] text-black"
            >
              Payment calendar
            </h2>
            <p className="text-[12.5px] text-black/65 mt-0.5">
              Tap any day to see upcoming payments and trial end dates.
            </p>
          </div>
          <PaymentCalendarCard onAdd={onAdd} />
        </section>
      )}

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
            + Other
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
