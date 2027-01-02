import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { NAV_EVENT } from '../lib/router';
import { formatMoney, getOccurrencesInMonth, getTodayStart } from '../types';
import { DatePill } from './DatePill';
import { UpcomingSwipeDeck } from './UpcomingSwipeDeck';

interface TopDatePillProps {
  /** Shows the mini flip card directly underneath the calendar pill on the home page. */
  showMiniCard?: boolean;
}

export function TopDatePill({ showMiniCard = false }: TopDatePillProps) {
  const { subscriptions, profile } = useAuth();
  const [selectedDate, setSelectedDate] = useState<Date>(() => getTodayStart());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [scrolledDown, setScrolledDown] = useState(false);
  const [closeSignal, setCloseSignal] = useState(0);
  const currency = profile?.currency ?? 'INR';

  useEffect(() => {
    const closeOnRoute = () => setCloseSignal((n) => n + 1);
    window.addEventListener(NAV_EVENT, closeOnRoute);
    window.addEventListener('popstate', closeOnRoute);
    window.addEventListener('hashchange', closeOnRoute);
    return () => {
      window.removeEventListener(NAV_EVENT, closeOnRoute);
      window.removeEventListener('popstate', closeOnRoute);
      window.removeEventListener('hashchange', closeOnRoute);
    };
  }, []);

  useEffect(() => {
    if (!showMiniCard) {
      setScrolledDown(false);
      return;
    }
    const onScroll = () => setScrolledDown(window.scrollY > 220);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [showMiniCard]);

  const hasPaymentOnDay = useCallback(
    (date: Date) =>
      subscriptions.some((sub) =>
        getOccurrencesInMonth(sub, date.getFullYear(), date.getMonth()).includes(date.getDate())
      ),
    [subscriptions]
  );

  const dayEvents = useMemo(() => {
    const y = selectedDate.getFullYear();
    const m = selectedDate.getMonth();
    const d = selectedDate.getDate();
    return subscriptions.filter((sub) => getOccurrencesInMonth(sub, y, m).includes(d));
  }, [subscriptions, selectedDate]);

  const formattedDay = selectedDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });

  const hideMiniCard = calendarOpen || scrolledDown;

  return (
    <div className="fixed top-[calc(max(10px,env(safe-area-inset-top))+1px)] sm:top-[21px] left-2.5 sm:left-6 z-[60] flex flex-col items-start">
      <DatePill
        label="Payment calendar"
        value={selectedDate}
        onChange={setSelectedDate}
        onOpenChange={setCalendarOpen}
        closeSignal={closeSignal}
        markedDays={hasPaymentOnDay}
        keepOpenOnPick
        compactOnMobile
        align="start"
        footer={
          <div className="space-y-1.5">
            {dayEvents.length === 0 ? (
              <p className="text-black/65">No payments due on {formattedDay}.</p>
            ) : (
              <ul className="space-y-1 max-h-20 overflow-y-auto">
                {dayEvents.map((sub) => (
                  <li key={sub.id} className="flex items-center justify-between gap-2">
                    <a
                      href={`/sub/${sub.id}`}
                      className="text-black font-medium truncate hover:underline underline-offset-2"
                    >
                      {sub.name}
                    </a>
                    <span className="font-mono font-semibold text-black tabular-nums shrink-0">
                      {formatMoney(sub.amount, currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <a
              href="/dashboard#calendar"
              className="inline-block text-[12px] font-medium accent-blue-icon hover:underline underline-offset-2 pt-0.5"
            >
              Open full calendar in Dashboard →
            </a>
          </div>
        }
        belowPanel={<UpcomingSwipeDeck compact windowDays={5} />}
      />

      {showMiniCard && (
        <div
          aria-hidden={hideMiniCard}
          className={`hidden sm:block mt-2 w-[168px] transition-opacity duration-200 ${
            hideMiniCard ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <UpcomingSwipeDeck mini windowDays={5} />
        </div>
      )}
    </div>
  );
}
