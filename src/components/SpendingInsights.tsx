import { AlertTriangle, Clock } from 'lucide-react';
import { useMemo } from 'react';
import {
  calculateTotals,
  CurrencyCode,
  daysUntil,
  formatDisplayDate,
  formatMoney,
  getOccurrencesInMonth,
  getTodayStart,
  isSubCancelled,
  Subscription,
  SubscriptionCategory,
  toAnnualAmount,
  toMonthlyAmount,
} from '../types';

interface SpendingInsightsProps {
  subscriptions: Subscription[];
  currency: CurrencyCode;
}

export function SpendingInsights({ subscriptions, currency }: SpendingInsightsProps) {
  const activeSubs = useMemo(
    () => subscriptions.filter((s) => !isSubCancelled(s)),
    [subscriptions]
  );

  const totals = useMemo(() => calculateTotals(subscriptions), [subscriptions]);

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

  // Rule-based Leak Detector: overlapping categories + free trials ending within 7 days
  const leaks = useMemo(() => {
    const overlaps: {
      category: SubscriptionCategory;
      subs: Subscription[];
      annualTotal: number;
    }[] = [];
    const byCategory = new Map<SubscriptionCategory, Subscription[]>();
    activeSubs.forEach((s) => {
      const list = byCategory.get(s.category) ?? [];
      list.push(s);
      byCategory.set(s.category, list);
    });
    byCategory.forEach((subs, category) => {
      if (subs.length >= 2) {
        const annualTotal = subs.reduce(
          (sum, s) => sum + toAnnualAmount(s.amount, s.billingCycle, s.billingIntervalMonths),
          0
        );
        overlaps.push({ category, subs, annualTotal });
      }
    });
    overlaps.sort((a, b) => b.annualTotal - a.annualTotal);

    const trialsEndingSoon = activeSubs
      .filter((s) => s.trial)
      .map((sub) => ({ sub, daysLeft: daysUntil(sub.nextRenewalDate) }))
      .filter(({ daysLeft }) => daysLeft >= 0 && daysLeft <= 7)
      .sort((a, b) => a.daysLeft - b.daysLeft);

    return { overlaps, trialsEndingSoon };
  }, [activeSubs]);

  const maxTrend = Math.max(1, ...monthlyTrend.map((m) => m.amount));
  const hasLeaks = leaks.overlaps.length > 0 || leaks.trialsEndingSoon.length > 0;

  return (
    <div className="space-y-5 mt-6">
      {/* Rule-based Leak Detector */}
      <section
        aria-labelledby="leak-detector-heading"
        className="liquid-glass-card rounded-[20px] p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Leak detector
            </p>
            <h2
              id="leak-detector-heading"
              className="font-display font-bold text-[20px] sm:text-[22px] text-black mt-0.5"
            >
              {hasLeaks ? 'Spot possible leaks before they renew' : 'No leaks detected'}
            </h2>
          </div>
          <span className="text-[12px] text-black/60">
            Overlaps &amp; trials ending in 7 days
          </span>
        </div>

        {!hasLeaks ? (
          <p className="text-[14px] text-black/70">
            {activeSubs.length === 0
              ? 'Add your subscriptions to check for overlapping categories and expiring free trials.'
              : 'All clear — no overlapping categories and no free trials ending in the next 7 days.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {leaks.trialsEndingSoon.map(({ sub, daysLeft }) => (
              <a
                key={`trial-${sub.id}`}
                href={`#/sub/${sub.id}`}
                className="rounded-[14px] border border-black bg-white p-4 flex items-start gap-3 hover:bg-black/[0.03] transition-colors"
              >
                <Clock className="w-4 h-4 text-black shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-black">
                    Trial ending {daysLeft === 0 ? 'today' : daysLeft === 1 ? 'tomorrow' : `in ${daysLeft} days`} · {sub.name}
                  </p>
                  <p className="text-[12.5px] text-black/70 mt-0.5">
                    Charges <span className="font-mono text-black font-medium">{formatMoney(sub.amount, currency)}</span> on{' '}
                    <span className="font-mono text-black">{formatDisplayDate(sub.nextRenewalDate)}</span>.
                  </p>
                </div>
              </a>
            ))}

            {leaks.overlaps.map((group) => (
              <div
                key={`overlap-${group.category}`}
                className="rounded-[14px] border border-black/25 bg-black/[0.03] p-4 flex items-start gap-3"
              >
                <AlertTriangle className="w-4 h-4 text-black shrink-0 mt-0.5" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-[13.5px] font-semibold text-black">
                    {group.subs.length} overlapping {group.category} plans
                  </p>
                  <p className="text-[12.5px] text-black/70 mt-0.5">
                    {group.subs.map((s) => s.name).join(', ')} ·{' '}
                    <span className="font-mono text-black font-medium">
                      {formatMoney(group.annualTotal, currency)}/yr
                    </span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Spending Insights with Side-by-Side Monthly & Annual Totals */}
      <section
        aria-labelledby="spending-insights-heading"
        className="liquid-glass-card rounded-[20px] p-5 sm:p-8"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-6">
          <div>
            <h2
              id="spending-insights-heading"
              className="font-display font-bold text-[21px] sm:text-[23px] text-black"
            >
              Spending insights
            </h2>
            <p className="text-[12px] text-black/65 mt-0.5">
              Normalized from weekly, monthly, quarterly, 6-month, yearly, or custom cycles.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[13px]">
            <div className="rounded-[12px] border border-black/15 bg-black/[0.03] px-3.5 py-2">
              <span className="block text-[10px] uppercase tracking-[0.05em] text-black/60">
                Monthly
              </span>
              <span className="font-mono font-bold text-[15px] text-black tabular-nums">
                {formatMoney(totals.month, currency)}
              </span>
            </div>
            <div className="rounded-[12px] border border-black/15 bg-black/[0.03] px-3.5 py-2">
              <span className="block text-[10px] uppercase tracking-[0.05em] text-black/60">
                Annual
              </span>
              <span className="font-mono font-bold text-[15px] text-black tabular-nums">
                {formatMoney(totals.year, currency)}
              </span>
            </div>
          </div>
        </div>

        {activeSubs.length === 0 ? (
          <p className="text-[14px] text-black/70 py-4">
            Add an active subscription or trial to see your upcoming 6-month trend and category split.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div>
              <h3 className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-4">
                Upcoming 6-month schedule
              </h3>
              <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-[170px] pt-6">
                {monthlyTrend.map((point) => {
                  const heightPct =
                    point.amount > 0 ? Math.max(8, Math.round((point.amount / maxTrend) * 100)) : 2;
                  return (
                    <div
                      key={point.label}
                      className="flex flex-col items-center justify-end h-full gap-1.5"
                      title={`${point.label}: ${formatMoney(point.amount, currency)}`}
                    >
                      <span className="font-mono text-[10px] sm:text-[11px] font-medium text-black tabular-nums truncate max-w-full">
                        {point.amount > 0 ? formatMoney(point.amount, currency) : formatMoney(0, currency)}
                      </span>
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`bar-grow-y w-full rounded-t-[8px] transition-all duration-300 ${
                            point.amount > 0 ? 'bg-black' : 'bg-black/15'
                          }`}
                          style={{ height: `${heightPct}%` }}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="font-mono text-[11px] text-black/65 font-medium">
                        {point.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/65 mb-4">
                Category split (monthly / annual)
              </h3>
              <ul className="space-y-3.5">
                {categorySplit.map((row) => (
                  <li key={row.category}>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] mb-1">
                      <span className="font-medium text-black">
                        {row.category}
                        {row.count >= 2 && (
                          <span className="ml-2 text-[10px] uppercase tracking-[0.04em] font-semibold border border-black/25 px-1.5 py-0.5 rounded-[5px] text-black">
                            {row.count} plans
                          </span>
                        )}
                      </span>
                      <span className="text-black/70 tabular-nums font-mono text-[12px]">
                        <span className="font-semibold text-black">
                          {formatMoney(row.monthly, currency)}/mo
                        </span>
                        {' · '}
                        <span>{formatMoney(row.annual, currency)}/yr</span>{' '}
                        <span className="font-sans">({row.percent}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 rounded-full bg-black/10 overflow-hidden">
                      <div
                        className={`bar-grow-x h-full rounded-full transition-all duration-300 ${
                          row.count >= 2 ? 'bg-black' : 'bg-black/75'
                        }`}
                        style={{ width: `${Math.max(4, row.percent)}%` }}
                        aria-hidden="true"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
