import { CalendarPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { VerifyEmailBanner } from '../components/VerifyEmailBanner';
import { useAuth } from '../context/AuthContext';
import {
  downloadIcsReminders,
  formatMoney,
  formatPaymentRailBadge,
  getOccurrencesInMonth,
  getTodayStart,
} from '../types';

const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60';

export function CalendarPage() {
  const { isLocalMode, dataLoading, dataError, profile, reminders, subscriptions, refreshUserData } = useAuth();
  const [monthOffset, setMonthOffset] = useState(0);
  const [exportStatus, setExportStatus] = useState('');

  const today = getTodayStart();
  const currentMonthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const currency = profile?.currency ?? 'INR';

  const events = useMemo(() => {
    return subscriptions
      .flatMap((sub) =>
        getOccurrencesInMonth(sub, year, month).map((day) => ({ day, sub }))
      )
      .sort((a, b) => a.day - b.day);
  }, [subscriptions, year, month]);

  const dailyTotals = useMemo(() => {
    const totals = new Map<number, number>();
    events.forEach((ev) => {
      totals.set(ev.day, (totals.get(ev.day) ?? 0) + ev.sub.amount);
    });
    return totals;
  }, [events]);

  const monthTotal = useMemo(
    () => events.reduce((sum, ev) => sum + ev.sub.amount, 0),
    [events]
  );

  const handleExportIcs = () => {
    const leadDays = reminders?.leadDays ?? [3, 1];
    const hinglish = Boolean(reminders?.hinglish);
    const ok = downloadIcsReminders(subscriptions, leadDays, hinglish, currency);
    setExportStatus(
      ok
        ? 'Exported .ics with 72h & 24h alarms, payment rail, and revoke instructions.'
        : 'Add an upcoming subscription or trial first.'
    );
  };

  return (
    <AppShell
      active="calendar"
      title="Payment calendar"
      intro="See which days money will leave your account. Export .ics for 72h decision & 24h cancel alarms."
    >
      {!isLocalMode && <VerifyEmailBanner />}

      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={handleExportIcs}
          disabled={subscriptions.length === 0}
          className={BTN_PRIMARY}
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          <span>Export .ics (72h &amp; 24h alarms)</span>
        </button>
        {exportStatus && (
          <p role="status" className="text-[13px] font-medium text-black">
            {exportStatus}
          </p>
        )}
      </div>

      <div className="liquid-glass-card rounded-[20px] p-4 sm:p-8">
        <div className="flex items-center justify-between gap-2 mb-5">
          <button
            type="button"
            className={BTN_SUBTLE}
            onClick={() => setMonthOffset((m) => m - 1)}
            aria-label="Previous month"
          >
            ←
          </button>
          <h2 className="font-display font-bold text-[17px] sm:text-[20px] text-black text-center">
            {currentMonthDate.toLocaleDateString('en-IN', {
              month: 'long',
              year: 'numeric',
            })}
          </h2>
          <button
            type="button"
            className={BTN_SUBTLE}
            onClick={() => setMonthOffset((m) => m + 1)}
            aria-label="Next month"
          >
            →
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mb-5 pb-4 border-b border-black/[0.08]">
          <p className="text-[12px] uppercase tracking-[0.05em] text-black/65">
            Month total
          </p>
          <p className="font-mono font-bold text-[20px] sm:text-[22px] text-black tabular-nums">
            {dataError ? '—' : formatMoney(monthTotal, currency)}
          </p>
        </div>

        <div className="grid grid-cols-7 gap-1 sm:gap-1.5 text-center text-[12px] sm:text-[13px]">
          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
            <span key={d} className="text-black py-1 font-semibold">
              {d}
            </span>
          ))}
          {Array.from({ length: currentMonthDate.getDay() }, (_, idx) => (
            <span key={`blank-${idx}`} />
          ))}
          {Array.from({ length: daysInMonth }, (_, idx) => {
            const dayNum = idx + 1;
            const dayDue = dailyTotals.get(dayNum) ?? 0;
            const hasCharge = dayDue > 0;
            const isToday = monthOffset === 0 && dayNum === today.getDate();
            const dueLabel = hasCharge ? formatMoney(dayDue, currency) : '';
            return (
              <div
                key={dayNum}
                title={hasCharge ? `${dayNum}: ${dueLabel} due` : undefined}
                aria-label={hasCharge ? `Day ${dayNum}, ${dueLabel} due` : `Day ${dayNum}`}
                className={`min-h-[46px] sm:min-h-[58px] px-0.5 py-1.5 sm:py-2 rounded-[10px] font-mono tabular-nums flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 ${
                  hasCharge
                    ? 'bg-black text-white font-semibold'
                    : 'text-black'
                } ${isToday && !hasCharge ? 'accent-blue-ring font-semibold' : ''}`}
              >
                <span className="leading-none">{dayNum}</span>
                {hasCharge && (
                  <span className="text-[9px] sm:text-[11px] leading-tight font-medium opacity-95 truncate max-w-full px-0.5">
                    {dueLabel}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <ul className="divide-y divide-black/15 mt-6">
          {dataLoading && subscriptions.length === 0 ? (
            <li className="text-[14px] text-black py-2">Loading payments…</li>
          ) : dataError ? (
            <li role="alert" className="py-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-[14px] font-medium text-black">{dataError}</span>
              <button
                type="button"
                disabled={dataLoading}
                onClick={() => void refreshUserData()}
                className={BTN_SUBTLE}
              >
                {dataLoading ? 'Retrying…' : 'Retry'}
              </button>
            </li>
          ) : events.length === 0 ? (
            <li className="text-[14px] text-black/70 py-2">
              No payments this month.
            </li>
          ) : (
            events.map((ev, idx) => (
              <li
                key={`${ev.sub.id}-${ev.day}-${idx}`}
                className="flex items-center justify-between gap-4 py-3 text-[14px]"
              >
                <a
                  href={`#/sub/${ev.sub.id}`}
                  className="text-black hover:underline underline-offset-4 transition-colors truncate"
                >
                  <span className="font-mono font-semibold text-black mr-2 tabular-nums">
                    {ev.day}{' '}
                    {currentMonthDate.toLocaleDateString('en-IN', { month: 'short' })}
                  </span>
                  {ev.sub.name}
                  <span className="ml-2 text-[10px] uppercase tracking-[0.04em] border border-black/20 px-1.5 py-0.5 rounded-[5px] text-black/75">
                    {formatPaymentRailBadge(ev.sub)}
                  </span>
                  {ev.sub.trial && (
                    <span className="ml-2 text-[10px] uppercase px-1.5 py-0.5 rounded-[5px] accent-yellow-soft font-semibold">
                      Trial ends
                    </span>
                  )}
                </a>
                <span className="font-mono font-semibold text-black tabular-nums shrink-0">
                  {formatMoney(ev.sub.amount, currency)}
                </span>
              </li>
            ))
          )}
        </ul>
      </div>
    </AppShell>
  );
}
