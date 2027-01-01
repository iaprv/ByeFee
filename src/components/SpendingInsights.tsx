import { useMemo } from 'react';
import {
  CurrencyCode,
  formatCycleLabel,
  formatMoney,
  getOccurrencesInMonth,
  getPriceRiseInfo,
  getTodayStart,
  isSubCancelled,
  Subscription,
  SubscriptionCategory,
  toAnnualAmount,
  toMonthlyAmount,
} from '../types';
import { RingBreakdown, type RingBreakdownSlice } from './RingBreakdown';

interface SpendingInsightsProps {
  subscriptions: Subscription[];
  currency: CurrencyCode;
  busyId: string | null;
  onDismissPriceRise: (subId: string) => void;
}

function formatCompactMoney(amount: number, currency: CurrencyCode): string {
  if (amount <= 0) return formatMoney(0, currency);
  const symbol =
    currency === 'INR'
      ? '₹'
      : currency === 'USD'
        ? '$'
        : currency === 'EUR'
          ? '€'
          : currency === 'GBP'
            ? '£'
            : currency === 'CAD'
              ? 'C$'
              : 'A$';
  if (amount >= 100000) {
    return `${symbol}${(amount / 100000).toFixed(amount % 100000 === 0 ? 0 : 1)}L`;
  }
  if (amount >= 1000) {
    const k = amount / 1000;
    return `${symbol}${k >= 10 ? Math.round(k) : k.toFixed(1).replace(/\.0$/, '')}k`;
  }
  return formatMoney(amount, currency);
}

const BTN_SUBTLE =
  'liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-3.5 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-60';

export function SpendingInsights({
  subscriptions,
  currency,
  busyId,
  onDismissPriceRise,
}: SpendingInsightsProps) {
  const activeSubs = useMemo(
    () => subscriptions.filter((s) => !isSubCancelled(s)),
    [subscriptions]
  );

  const biggestSub = useMemo(() => {
    if (activeSubs.length === 0) return null;
    return activeSubs.reduce((best, current) => {
      const bestYear = toAnnualAmount(best.amount, best.billingCycle, best.billingIntervalMonths);
      const currYear = toAnnualAmount(
        current.amount,
        current.billingCycle,
        current.billingIntervalMonths
      );
      return currYear > bestYear ? current : best;
    });
  }, [activeSubs]);

  const monthlyTrend = useMemo(() => {
    const today = getTodayStart();
    const months: { label: string; amount: number }[] = [];
    for (let i = 0; i < 6; i += 1) {
      const target = new Date(today.getFullYear(), today.getMonth() + i, 1);
      const y = target.getFullYear();
      const m = target.getMonth();
      const amount = activeSubs.reduce((sum, sub) => {
        const count = getOccurrencesInMonth(sub, y, m).length;
        return sum + count * sub.amount;
      }, 0);
      months.push({
        label: target.toLocaleDateString('en-IN', { month: 'short' }),
        amount,
      });
    }
    return months;
  }, [activeSubs]);

  const categorySplit = useMemo(() => {
    const map = new Map<SubscriptionCategory, { monthly: number; annual: number; count: number }>();
    let totalMonthly = 0;
    activeSubs.forEach((sub) => {
      const monthly = toMonthlyAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
      const annual = toAnnualAmount(sub.amount, sub.billingCycle, sub.billingIntervalMonths);
      const prev = map.get(sub.category) ?? { monthly: 0, annual: 0, count: 0 };
      map.set(sub.category, {
        monthly: prev.monthly + monthly,
        annual: prev.annual + annual,
        count: prev.count + 1,
      });
      totalMonthly += monthly;
    });
    return Array.from(map.entries())
      .map(([category, vals]) => ({
        category,
        monthly: vals.monthly,
        annual: vals.annual,
        count: vals.count,
        percent: totalMonthly > 0 ? Math.round((vals.monthly / totalMonthly) * 100) : 0,
      }))
      .sort((a, b) => b.monthly - a.monthly);
  }, [activeSubs]);

  const ringSlices = useMemo<RingBreakdownSlice[]>(
    () =>
      categorySplit.map((row) => ({
        id: row.category,
        label: row.category,
        value: row.monthly,
        meta: `${formatMoney(row.annual, currency)}/yr`,
        badge: row.count >= 2 ? `${row.count} plans` : undefined,
      })),
    [categorySplit, currency]
  );

  const priceRiseItems = useMemo(
    () =>
      subscriptions
        .map((sub) => ({ sub, info: getPriceRiseInfo(sub) }))
        .filter(
          (x): x is { sub: Subscription; info: NonNullable<ReturnType<typeof getPriceRiseInfo>> } =>
            Boolean(x.info)
        ),
    [subscriptions]
  );

  const maxTrend = Math.max(1, ...monthlyTrend.map((m) => m.amount));

  return (
    <div className="liquid-glass-card rounded-[20px] p-4 sm:p-8 space-y-7 overflow-hidden">
      {/* Biggest subscription */}
      <div className="pb-6 border-b border-black/10">
        <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-2">
          Biggest subscription
        </h3>
        {!biggestSub ? (
          <p className="text-[14px] text-black/75">
            Add an active subscription to see your largest recurring cost.
          </p>
        ) : (
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="min-w-0">
              <a
                href={`/sub/${biggestSub.id}`}
                className="font-display font-bold text-[20px] sm:text-[22px] text-black hover:underline underline-offset-4 break-words"
              >
                {biggestSub.name}
              </a>
              <p className="text-[13px] text-black/70 mt-0.5">
                {biggestSub.category} ·{' '}
                {formatCycleLabel(biggestSub.billingCycle, biggestSub.billingIntervalMonths)}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="font-mono font-bold text-[19px] sm:text-[21px] text-black tabular-nums">
                {formatMoney(
                  toAnnualAmount(
                    biggestSub.amount,
                    biggestSub.billingCycle,
                    biggestSub.billingIntervalMonths
                  ),
                  currency
                )}
                <span className="font-sans text-[13px] font-medium text-black/70">/yr</span>
              </p>
              <p className="font-mono text-[12.5px] text-black/65 tabular-nums">
                {formatMoney(
                  toMonthlyAmount(
                    biggestSub.amount,
                    biggestSub.billingCycle,
                    biggestSub.billingIntervalMonths
                  ),
                  currency
                )}
                /mo
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Category split ring chart + 6-month chart */}
      {activeSubs.length === 0 ? (
        <p className="text-[14px] text-black/75">
          Add an active subscription or trial to see your category split and upcoming 6-month chart.
        </p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          <div className="min-w-0">
            <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-4">
              Category split (monthly)
            </h3>
            <RingBreakdown
              slices={ringSlices}
              formatValue={(v) => formatMoney(v, currency)}
              totalLabel="Monthly"
              ariaLabel="Spending by category"
            />
          </div>

          <div className="min-w-0">
            <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-4">
              Upcoming 6-month chart
            </h3>
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3 items-end h-[176px] pt-4">
              {monthlyTrend.map((point) => {
                const heightPct =
                  point.amount > 0 ? Math.max(8, Math.round((point.amount / maxTrend) * 100)) : 2;
                return (
                  <div
                    key={point.label}
                    className="flex flex-col items-center justify-end h-full gap-1.5 min-w-0"
                    title={`${point.label}: ${formatMoney(point.amount, currency)}`}
                  >
                    <span className="font-mono text-[10.5px] sm:text-[12px] font-medium text-black tabular-nums leading-none text-center break-all">
                      {formatCompactMoney(point.amount, currency)}
                    </span>
                    <div className="w-full flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-[8px] transition-all duration-300 ${
                          point.amount > 0 ? 'bg-black' : 'bg-black/15'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        aria-hidden="true"
                      />
                    </div>
                    <span className="font-mono text-[11px] sm:text-[12px] text-black/65 font-medium leading-none">
                      {point.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Price changes */}
      <div className="pt-6 border-t border-black/10">
        <h3 className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-3">
          Price changes
        </h3>
        {priceRiseItems.length === 0 ? (
          <p className="text-[14px] text-black/75">
            No price changes recorded yet. Update a subscription’s price when it changes to track it here.
          </p>
        ) : (
          <ul className="divide-y divide-black/15">
            {priceRiseItems.map(({ sub, info }) => (
              <li
                key={sub.id}
                role="alert"
                className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
              >
                <p className="text-[14px] text-black min-w-0 break-words">
                  <strong>{sub.name}:</strong>{' '}
                  <span className="font-mono">
                    {formatMoney(info.previousAmount, currency)} →{' '}
                    {formatMoney(info.currentAmount, currency)}
                  </span>{' '}
                  (extra{' '}
                  <strong className="font-mono">
                    {formatMoney(info.extraPerYear, currency)}/year
                  </strong>
                  )
                </p>
                <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 w-full sm:w-auto">
                  <a href={`/sub/${sub.id}`} className={BTN_SUBTLE}>
                    Review
                  </a>
                  <button
                    type="button"
                    disabled={busyId === sub.id}
                    onClick={() => onDismissPriceRise(sub.id)}
                    className={BTN_SUBTLE}
                  >
                    Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
