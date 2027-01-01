import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  daysUntil,
  formatDisplayDate,
  formatMoney,
  formatPaymentRailBadge,
  isExpiredTrial,
  isSubCancelled,
  nextPaymentDate,
  type CurrencyCode,
  type Subscription,
} from '../types';
import { SwipeDeck, type SwipeEdge } from './SwipeDeck';

interface DeckCardItem {
  id: string;
  kicker: string;
  daysLeft: number;
  unitLabel: string;
  title: string;
  detail: string;
  sub?: Subscription;
}

interface UpcomingSwipeDeckProps {
  /** Mini layout sized directly beneath the top-left DatePill on Home desktop. */
  mini?: boolean;
  /** Compact layout sized inside the 300px expanded DatePill calendar panel. */
  compact?: boolean;
  /** Window in days to highlight as due soon. Default 5. */
  windowDays?: number;
  className?: string;
}

function formatDueMeta(sub: Subscription, daysLeft: number, payDate: Date, currency: CurrencyCode): string {
  const amt = formatMoney(sub.amount, currency);
  const rail = formatPaymentRailBadge(sub);
  if (daysLeft <= 0) return `${amt} · Today · ${rail}`;
  if (daysLeft === 1) return `${amt} · Tomorrow · ${rail}`;
  return `${amt} · ${formatDisplayDate(payDate)}`;
}

export function UpcomingSwipeDeck({
  mini = false,
  compact = false,
  windowDays = 5,
  className = '',
}: UpcomingSwipeDeckProps) {
  const { subscriptions, profile } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const currency = profile?.currency ?? 'INR';

  const baseItems = useMemo<DeckCardItem[]>(() => {
    const active = subscriptions
      .filter((s) => !isSubCancelled(s) && !isExpiredTrial(s))
      .map((sub) => {
        const payDate = nextPaymentDate(sub);
        return { sub, payDate, daysLeft: daysUntil(payDate) };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft || b.sub.amount - a.sub.amount);

    const dueSoon = active.filter((item) => item.daysLeft >= 0 && item.daysLeft <= windowDays);
    const source = dueSoon.length > 0 ? dueSoon : active.slice(0, 4);

    if (source.length === 0) {
      return [
        {
          id: 'empty-cta',
          kicker: `NEXT ${windowDays} DAYS`,
          daysLeft: 0,
          unitLabel: 'due',
          title: 'All clear',
          detail: 'Add a plan to track renewals',
        },
      ];
    }

    return source.map(({ sub, payDate, daysLeft }) => {
      const clampedDays = Math.max(0, daysLeft);
      const isSoon = daysLeft <= windowDays;
      return {
        id: sub.id,
        kicker: sub.trial ? 'TRIAL ENDS' : isSoon ? 'DUE SOON' : 'UPCOMING',
        daysLeft: clampedDays,
        unitLabel: clampedDays === 1 ? 'day' : 'days',
        title: sub.name,
        detail: formatDueMeta(sub, daysLeft, payDate, currency),
        sub,
      };
    });
  }, [subscriptions, windowDays, currency]);

  const [cycleOffset, setCycleOffset] = useState(0);

  // Reset cycle order whenever the underlying subscription list changes.
  const baseKey = useMemo(() => baseItems.map((i) => i.id).join('|'), [baseItems]);
  useEffect(() => {
    setCycleOffset(0);
  }, [baseKey]);

  const deckItems = useMemo(() => {
    if (baseItems.length <= 1) return baseItems;
    const shift = ((cycleOffset % baseItems.length) + baseItems.length) % baseItems.length;
    return shift === 0 ? baseItems : [...baseItems.slice(shift), ...baseItems.slice(0, shift)];
  }, [baseItems, cycleOffset]);

  const handleSwipe = useCallback(
    (edge: SwipeEdge) => {
      if (baseItems.length <= 1) return;
      if (edge === 'leading') {
        // Swipe left → previous card
        setCycleOffset((prev) => (prev - 1 + baseItems.length) % baseItems.length);
      } else if (edge === 'trailing') {
        // Swipe right (or tap) → next card
        setCycleOffset((prev) => (prev + 1) % baseItems.length);
      }
    },
    [baseItems.length]
  );

  // Card colors: white / graphite surface and crisp ink with the transparent ship mark in the top-right corner.
  const cardBg = isDark ? '#1c1c1c' : '#ffffff';
  const ink = isDark ? '#fafafa' : '#0a0a0a';
  const hairline = isDark ? 'rgba(250, 250, 250, 0.18)' : 'rgba(10, 10, 10, 0.18)';
  const radius = mini ? 22 : 26;
  const heightClass = mini ? 'h-[168px]' : compact ? 'h-[184px]' : 'h-[260px]';

  return (
    <div className={`w-full ${className}`}>
      <div className={`w-full ${heightClass} pb-6`}>
        <SwipeDeck
          items={deckItems}
          getKey={(item) => item.id}
          visibleCount={3}
          cornerRadius={radius}
          stackOffsetY={mini || compact ? 7 : 9}
          compactBadges={mini || compact}
          leadingBadge={null}
          trailingBadge={null}
          topBadge={null}
          disableTopSwipe
          keepAtLeastOne
          throwOnTap
          tapThrowEdge="trailing"
          onSwipe={handleSwipe}
          className="w-full h-full"
          renderCard={(item) => (
            <div
              style={{
                backgroundColor: cardBg,
                color: ink,
                borderRadius: `${radius}px`,
                border: `0.5px solid ${isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)'}`,
              }}
              className={`relative w-full h-full overflow-hidden flex flex-col justify-between ${
                mini ? 'p-3' : compact ? 'p-3.5' : 'p-5'
              }`}
            >
              {/* Transparent ship artwork in the top-right corner */}
              <img
                src="/assets/byefee-ship.webp"
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                style={{
                  width: mini ? 72 : compact ? 92 : 138,
                  height: 'auto',
                  right: mini ? 6 : compact ? 8 : 14,
                  top: mini ? 6 : compact ? 6 : 10,
                }}
                className="pointer-events-none select-none absolute object-contain"
              />

              <span
                className={`relative z-10 font-medium uppercase tracking-[0.12em] ${
                  mini ? 'text-[8.5px]' : 'text-[10px]'
                }`}
              >
                {item.kicker}
              </span>

              <div className="relative z-10 mt-auto">
                <div className="flex items-baseline gap-1 leading-none">
                  <span
                    className={`font-display font-normal tabular-nums tracking-[-0.06em] ${
                      mini ? 'text-[52px]' : compact ? 'text-[60px]' : 'text-[92px]'
                    }`}
                  >
                    {item.daysLeft}
                  </span>
                  <span className={`font-medium ${mini ? 'text-[11px]' : compact ? 'text-[13px]' : 'text-[14px]'}`}>
                    {item.unitLabel}
                  </span>
                </div>

                <div
                  style={{ backgroundColor: hairline }}
                  className="w-full h-px mt-1"
                  aria-hidden="true"
                />

                <p
                  className={`font-display font-normal tracking-[-0.03em] truncate ${
                    mini ? 'text-[15px] pt-1.5' : compact ? 'text-[18px] pt-1.5' : 'text-[24px] pt-2.5'
                  }`}
                >
                  {item.title}
                </p>
                <p
                  className={`font-medium opacity-65 truncate ${
                    mini ? 'text-[9.5px]' : compact ? 'text-[11px]' : 'text-[13px]'
                  }`}
                >
                  {item.detail}
                </p>
              </div>
            </div>
          )}
        />
      </div>
    </div>
  );
}
