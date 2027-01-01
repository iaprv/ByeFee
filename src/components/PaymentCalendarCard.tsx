import { CalendarPlus, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { DatePill } from './DatePill';
import {
  downloadIcsReminders,
  formatMoney,
  formatPaymentRailBadge,
  getOccurrencesInMonth,
  getTodayStart,
} from '../types';

interface PaymentCalendarCardProps {
  onAdd?: (initialName?: string) => void;
  className?: string;
}

const BTN_SUBTLE =
  'liquid-glass-btn-subtle inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium text-black cursor-pointer disabled:opacity-50';
const BTN_PRIMARY =
  'liquid-glass-cta inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium text-white cursor-pointer disabled:opacity-50';

export function PaymentCalendarCard({ onAdd, className = '' }: PaymentCalendarCardProps) {
  const { dataLoading, dataError, profile, reminders, subscriptions, refreshUserData } = useAuth();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [exportStatus, setExportStatus] = useState('');

  const today = getTodayStart();
  const currentMonthDate = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const currency = profile?.currency ?? 'INR';
  const monthLabel = currentMonthDate.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const shortMonthLabel = currentMonthDate.toLocaleDateString('en-IN', {
    month: 'short',
  });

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

  const visibleEvents = useMemo(() => {
    if (selectedDay === null) return events;
    return events.filter((ev) => ev.day === selectedDay);
  }, [events, selectedDay]);

  const shiftMonth = (delta: number) => {
    setMonthOffset((m) => m + delta);
    setSelectedDay(null);
  };

  const pillDate = useMemo(() => {
    if (selectedDay !== null) return new Date(year, month, selectedDay);
    if (monthOffset === 0) return today;
    return new Date(year, month, 1);
  }, [selectedDay, year, month, monthOffset, today]);

  const handlePillChange = useCallback(
    (date: Date) => {
      const nextOffset =
        (date.getFullYear() - today.getFullYear()) * 12 +
        (date.getMonth() - today.getMonth());
      setMonthOffset(nextOffset);
      setSelectedDay(date.getDate());
    },
    [today]
  );

  const hasPaymentOnDay = useCallback(
    (date: Date) =>
      subscriptions.some((sub) =>
        getOccurrencesInMonth(sub, date.getFullYear(), date.getMonth()).includes(date.getDate())
      ),
    [subscriptions]
  );

  const handleExportIcs = () => {
    const leadDays = reminders?.leadDays ?? [3, 1];
    const hinglish = Boolean(reminders?.hinglish);
    const ok = downloadIcsReminders(subscriptions, leadDays, hinglish, currency);
    setExportStatus(
      ok
        ? 'Downloaded your calendar file with 3-day and 1-day alerts and cancel steps.'
        : 'Add an upcoming subscription or trial first.'
    );
  };

  return (
    <div className={`liquid-glass-card rounded-[20px] p-5 sm:p-8 ${className}`}>
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/[0.08]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center w-9 h-9 rounded-full text-black cursor-pointer"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <DatePill
            label="Jump to date"
            value={pillDate}
            onChange={handlePillChange}
            markedDays={hasPaymentOnDay}
            align="center"
          />
          <button
            type="button"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center w-9 h-9 rounded-full text-black cursor-pointer"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
          {monthOffset !== 0 && (
            <button
              type="button"
              className={BTN_SUBTLE}
              onClick={() => {
                setMonthOffset(0);
                setSelectedDay(null);
              }}
            >
              Today
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleExportIcs}
          disabled={subscriptions.length === 0}
          className={BTN_PRIMARY}
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          <span>Add to calendar</span>
        </button>
      </div>

      {exportStatus && (
        <p role="status" className="text-[13px] font-medium text-black mt-3">
          {exportStatus}
        </p>
      )}

      <div className="flex flex-wrap items-baseline justify-between gap-2 py-4 mb-2">
        <p className="text-[12px] uppercase tracking-[0.06em] font-medium text-black/65">
          {monthLabel} total
        </p>
        <p className="font-mono font-bold text-[22px] sm:text-[26px] tracking-[-0.02em] text-black tabular-nums">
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
          const isSelected = selectedDay === dayNum;
          const dueLabel = hasCharge ? formatMoney(dayDue, currency) : '';
          return (
            <button
              key={dayNum}
              type="button"
              onClick={() => setSelectedDay((prev) => (prev === dayNum ? null : dayNum))}
              title={hasCharge ? `${dayNum} ${shortMonthLabel}: ${dueLabel} due` : undefined}
              aria-label={hasCharge ? `Day ${dayNum}, ${dueLabel} due` : `Day ${dayNum}`}
              aria-pressed={isSelected}
              className={`min-h-[46px] sm:min-h-[58px] px-0.5 py-1.5 sm:py-2 rounded-[10px] font-mono tabular-nums flex flex-col items-center justify-center gap-0.5 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                hasCharge
                  ? 'bg-black text-white font-semibold'
                  : 'text-black hover:bg-black/[0.05]'
              } ${isToday && !hasCharge ? 'accent-blue-ring font-semibold' : ''} ${
                isSelected
                  ? hasCharge
                    ? 'ring-2 ring-black ring-offset-2 ring-offset-white'
                    : 'bg-black/[0.08] font-semibold'
                  : ''
              }`}
            >
              <span className="leading-none">{dayNum}</span>
              {hasCharge && (
                <span className="text-[12px] leading-tight font-medium opacity-95 truncate max-w-full px-0.5">
                  {dueLabel}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6 pt-5 border-t border-black/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <p className="text-[12px] uppercase tracking-[0.06em] font-medium text-black/65">
            {selectedDay !== null
              ? `Payments on ${selectedDay} ${shortMonthLabel}`
              : `Upcoming in ${monthLabel}`}
          </p>
          {selectedDay !== null && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="text-[12px] font-medium text-black underline underline-offset-4 hover:opacity-65 cursor-pointer"
            >
              Show all
            </button>
          )}
        </div>

        <ul className="divide-y divide-black/10">
          {dataLoading && subscriptions.length === 0 ? (
            <li className="text-[14px] text-black py-3">Loading payments…</li>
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
          ) : subscriptions.length === 0 ? (
            <li className="py-4 flex flex-wrap items-center justify-between gap-4">
              <p className="text-[14px] text-black/75">
                No subscriptions yet. Add your plans to see upcoming charge dates on the calendar.
              </p>
              {onAdd && (
                <button
                  type="button"
                  onClick={() => onAdd('')}
                  className={BTN_SUBTLE}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Add a plan</span>
                </button>
              )}
            </li>
          ) : visibleEvents.length === 0 ? (
            <li className="text-[14px] text-black/70 py-3">
              {selectedDay !== null
                ? `No payments on ${selectedDay} ${shortMonthLabel}.`
                : `No payments scheduled in ${monthLabel}.`}
            </li>
          ) : (
            visibleEvents.map((ev, idx) => (
              <li
                key={`${ev.sub.id}-${ev.day}-${idx}`}
                className="flex items-center justify-between gap-4 py-3 text-[14px]"
              >
                <a
                  href={`/sub/${ev.sub.id}`}
                  className="text-black hover:underline underline-offset-4 transition-colors truncate"
                >
                  <span className="font-mono font-semibold text-black mr-2 tabular-nums">
                    {ev.day} {shortMonthLabel}
                  </span>
                  {ev.sub.name}
                  <span className="ml-2 text-[12px] uppercase tracking-[0.04em] border border-black/20 px-1.5 py-0.5 rounded-[5px] text-black/75">
                    {formatPaymentRailBadge(ev.sub)}
                  </span>
                  {ev.sub.trial && (
                    <span className="ml-2 text-[12px] uppercase px-1.5 py-0.5 rounded-[5px] accent-yellow-soft font-semibold">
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
    </div>
  );
}
