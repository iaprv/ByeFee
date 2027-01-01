import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  daysUntil,
  formatMoney,
  isExpiredTrial,
  isSubCancelled,
  nextPaymentDate,
  type Subscription,
} from '../types';
import { FlipCard } from './FlipCard';

interface UpcomingItem {
  sub: Subscription;
  payDate: Date;
  daysLeft: number;
}

interface UpcomingFlipCardProps {
  /** Mini layout matched to the top-left DatePill calendar pill (168px wide). */
  mini?: boolean;
  /** Compact layout sized to match the 300px expanded DatePill calendar dropdown. */
  compact?: boolean;
  /** Number of days ahead to scan for incoming payments. Default 5. */
  windowDays?: number;
  className?: string;
}

function formatCountdown(days: number, isTrial: boolean, short = false): string {
  if (days <= 0) return short ? 'Today' : isTrial ? 'Trial ends today' : 'Due today';
  if (days === 1) return short ? 'Tomorrow' : isTrial ? 'Trial ends tomorrow' : 'Tomorrow';
  if (short) return `${days}d`;
  return isTrial ? `Trial ends in ${days}d` : `In ${days} days`;
}

function useIsMobileViewport(): boolean {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 639px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    setIsMobile(mq.matches);
    const handler = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  return isMobile;
}

export function UpcomingFlipCard({
  mini = false,
  compact = false,
  windowDays = 5,
  className = '',
}: UpcomingFlipCardProps) {
  const { subscriptions, profile } = useAuth();
  const { theme } = useTheme();
  const isMobile = useIsMobileViewport();
  const isDark = theme === 'dark';
  const currency = profile?.currency ?? 'INR';

  const { dueSoon, totalDue, nextAfter } = useMemo(() => {
    const active: UpcomingItem[] = [];
    let earliestAfter: UpcomingItem | null = null;

    for (const sub of subscriptions) {
      if (isSubCancelled(sub) || isExpiredTrial(sub)) continue;
      const payDate = nextPaymentDate(sub);
      const diff = daysUntil(payDate);
      if (diff >= 0 && diff <= windowDays) {
        active.push({ sub, payDate, daysLeft: diff });
      } else if (diff > windowDays) {
        if (!earliestAfter || diff < earliestAfter.daysLeft) {
          earliestAfter = { sub, payDate, daysLeft: diff };
        }
      }
    }

    active.sort((a, b) => a.daysLeft - b.daysLeft || b.sub.amount - a.sub.amount);
    const sum = active.reduce((acc, item) => acc + item.sub.amount, 0);
    return { dueSoon: active, totalDue: sum, nextAfter: earliestAfter };
  }, [subscriptions, windowDays]);

  const hasDue = dueSoon.length > 0;
  const ink = isDark ? '#fafafa' : '#0a0a0a';
  const subInk = isDark ? 'rgba(250, 250, 250, 0.68)' : 'rgba(10, 10, 10, 0.64)';
  const chipBorder = isDark ? 'rgba(255, 255, 255, 0.22)' : 'rgba(10, 10, 10, 0.16)';
  const accentBlue = isDark ? '#60a5fa' : '#2563eb';
  const divider = isDark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(10, 10, 10, 0.08)';
  const radius = mini ? 18 : compact ? 22 : 26;

  // Crisp Apple Liquid Glass face surfaces
  const frontGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(148deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.09) 100%)',
        backgroundColor: 'rgba(18, 18, 22, 0.62)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.30), inset 0 -1px 0 rgba(255, 255, 255, 0.06)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
      }
    : {
        backgroundImage:
          'linear-gradient(148deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.56) 55%, rgba(255, 255, 255, 0.72) 100%)',
        backgroundColor: 'rgba(255, 255, 255, 0.54)',
        border: '1px solid rgba(255, 255, 255, 0.76)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(0, 0, 0, 0.05)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
      };

  const backGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(148deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.03) 55%, rgba(255, 255, 255, 0.06) 100%)',
        backgroundColor: 'rgba(22, 22, 26, 0.72)',
        border: '1px solid rgba(255, 255, 255, 0.20)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -1px 0 rgba(255, 255, 255, 0.05)',
        backdropFilter: 'blur(26px) saturate(180%)',
        WebkitBackdropFilter: 'blur(26px) saturate(180%)',
      }
    : {
        backgroundImage:
          'linear-gradient(148deg, rgba(245, 245, 244, 0.90) 0%, rgba(235, 235, 232, 0.68) 60%, rgba(242, 242, 240, 0.80) 100%)',
        backgroundColor: 'rgba(240, 240, 238, 0.66)',
        border: '1px solid rgba(255, 255, 255, 0.72)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 rgba(0, 0, 0, 0.05)',
        backdropFilter: 'blur(26px) saturate(180%)',
        WebkitBackdropFilter: 'blur(26px) saturate(180%)',
      };

  const chipStyle = {
    border: `1px solid ${chipBorder}`,
    color: ink,
  };

  const firstItem = dueSoon[0];

  // Mobile: clean static liquid-glass card with no 3D flip effect, showing summary + list directly
  if (isMobile) {
    return (
      <div
        style={{
          ...frontGlassStyle,
          borderRadius: '20px',
          color: ink,
          boxShadow: isDark
            ? 'inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 16px 36px rgba(0, 0, 0, 0.55)'
            : 'inset 0 1px 0 rgba(255, 255, 255, 0.94), 0 12px 28px rgba(0, 0, 0, 0.14)',
        }}
        className={`w-full p-3.5 flex flex-col gap-2.5 ${className}`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            style={chipStyle}
            className="inline-flex items-center h-[24px] px-2 rounded-full text-[10px] font-semibold uppercase tracking-[0.08em] whitespace-nowrap"
          >
            Next {windowDays} days
          </span>
          <span
            style={{
              ...chipStyle,
              color: hasDue ? accentBlue : subInk,
              borderColor: hasDue
                ? isDark
                  ? 'rgba(96, 165, 250, 0.45)'
                  : 'rgba(37, 99, 235, 0.35)'
                : chipBorder,
            }}
            className="inline-flex items-center h-[24px] px-2 rounded-full font-mono text-[10px] font-semibold tabular-nums whitespace-nowrap"
          >
            {hasDue ? `${dueSoon.length} DUE` : 'CLEAR'}
          </span>
        </div>

        {hasDue ? (
          <div className="flex flex-col gap-2">
            <p className="font-display font-semibold text-[24px] tracking-[-0.03em] leading-none tabular-nums">
              {formatMoney(totalDue, currency)}
            </p>
            <ul
              style={{ borderColor: divider }}
              className="border-t pt-2 divide-y max-h-[120px] overflow-y-auto"
            >
              {dueSoon.map(({ sub, daysLeft }) => (
                <li
                  key={sub.id}
                  style={{ borderColor: divider }}
                  className="flex items-center justify-between gap-2 py-1.5 text-[12.5px]"
                >
                  <a
                    href={`/sub/${sub.id}`}
                    className="font-medium truncate hover:underline underline-offset-2"
                  >
                    {sub.name}
                    <span style={{ color: subInk }} className="ml-1.5 text-[11px]">
                      {formatCountdown(daysLeft, sub.trial, true)}
                    </span>
                  </a>
                  <span className="font-mono font-semibold tabular-nums shrink-0">
                    {formatMoney(sub.amount, currency)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div className="flex flex-col gap-0.5">
            <p className="font-display font-semibold text-[18px] tracking-[-0.02em] leading-tight">
              All clear
            </p>
            <p style={{ color: subInk }} className="text-[12px] font-medium">
              {nextAfter
                ? `Next: ${nextAfter.sub.name} (${formatMoney(nextAfter.sub.amount, currency)}) in ${nextAfter.daysLeft}d`
                : `No payments due in the next ${windowDays} days.`}
            </p>
          </div>
        )}
      </div>
    );
  }

  const frontFace = (
    <div
      style={{
        ...frontGlassStyle,
        borderRadius: `${radius}px`,
        color: ink,
      }}
      className={`w-full h-full flex flex-col justify-between ${
        mini ? 'p-2.5' : compact ? 'p-3' : 'p-5 sm:p-6'
      }`}
    >
      {/* Top row keeps center clear for the flat liquid-glass flip hint pill */}
      <div className="flex items-center justify-between gap-1.5">
        <span
          style={chipStyle}
          className={`inline-flex items-center rounded-full font-semibold uppercase tracking-[0.07em] whitespace-nowrap ${
            mini
              ? 'h-[20px] px-1.5 text-[8.5px]'
              : compact
                ? 'h-[26px] px-2 text-[10px]'
                : 'h-[28px] px-2.5 text-[10.5px]'
          }`}
        >
          {mini ? `${windowDays}D` : compact ? `${windowDays} days` : `Next ${windowDays} days`}
        </span>
        <span
          style={{
            ...chipStyle,
            color: hasDue ? accentBlue : subInk,
            borderColor: hasDue
              ? isDark
                ? 'rgba(96, 165, 250, 0.45)'
                : 'rgba(37, 99, 235, 0.35)'
              : chipBorder,
          }}
          className={`inline-flex items-center rounded-full font-mono font-semibold tabular-nums whitespace-nowrap ${
            mini
              ? 'h-[20px] px-1.5 text-[8.5px]'
              : compact
                ? 'h-[26px] px-2 text-[10px]'
                : 'h-[28px] px-2.5 text-[11px]'
          }`}
        >
          {hasDue ? `${dueSoon.length} DUE` : 'OK'}
        </span>
      </div>

      {/* Main summary */}
      <div className="flex flex-col gap-0.5 min-w-0">
        {hasDue ? (
          <>
            <p
              className={`font-display font-semibold tracking-[-0.03em] leading-[1.04] tabular-nums truncate ${
                mini ? 'text-[20px]' : compact ? 'text-[30px]' : 'text-[36px] sm:text-[42px]'
              }`}
            >
              {formatMoney(totalDue, currency)}
            </p>
            <p
              style={{ color: subInk }}
              className={`font-medium truncate ${
                mini ? 'text-[10.5px]' : compact ? 'text-[12.5px]' : 'text-[14px]'
              }`}
            >
              {firstItem
                ? `${firstItem.sub.name} · ${formatCountdown(firstItem.daysLeft, firstItem.sub.trial, mini)}`
                : `${dueSoon.length} due soon`}
            </p>
          </>
        ) : (
          <>
            <p
              className={`font-display font-semibold tracking-[-0.03em] leading-[1.05] ${
                mini ? 'text-[18px]' : compact ? 'text-[26px]' : 'text-[32px] sm:text-[36px]'
              }`}
            >
              All clear
            </p>
            <p
              style={{ color: subInk }}
              className={`font-medium truncate ${
                mini ? 'text-[10.5px]' : compact ? 'text-[12.5px]' : 'text-[14px]'
              }`}
            >
              {nextAfter
                ? mini
                  ? `Next in ${nextAfter.daysLeft}d`
                  : `Next: ${nextAfter.sub.name} in ${nextAfter.daysLeft} days`
                : mini
                  ? `No dues in ${windowDays}d`
                  : `No payments due in ${windowDays} days`}
            </p>
          </>
        )}
      </div>
    </div>
  );

  const backFace = (
    <div
      style={{
        ...backGlassStyle,
        borderRadius: `${radius}px`,
        color: ink,
      }}
      className={`w-full h-full flex flex-col ${mini ? 'p-2.5' : compact ? 'p-3' : 'p-5 sm:p-6'}`}
    >
      {/* Top row keeps center clear for the flat liquid-glass flip hint pill */}
      <div className={`flex items-center justify-between gap-1.5 shrink-0 ${mini ? 'mb-1.5' : 'mb-2'}`}>
        <span
          style={chipStyle}
          className={`inline-flex items-center rounded-full font-semibold uppercase tracking-[0.07em] whitespace-nowrap ${
            mini
              ? 'h-[20px] px-1.5 text-[8.5px]'
              : compact
                ? 'h-[26px] px-2 text-[10px]'
                : 'h-[28px] px-2.5 text-[10.5px]'
          }`}
        >
          {mini ? 'LIST' : 'Details'}
        </span>
        <a
          href="/dashboard#calendar"
          style={{ color: accentBlue }}
          className={`inline-flex items-center font-semibold hover:underline underline-offset-2 whitespace-nowrap ${
            mini ? 'h-[20px] px-0.5 text-[9.5px]' : compact ? 'h-[26px] px-1 text-[11px]' : 'h-[28px] px-2 text-[11.5px]'
          }`}
        >
          {mini ? 'Open →' : 'Calendar →'}
        </a>
      </div>

      {hasDue ? (
        <ul
          style={{ borderColor: divider }}
          className="flex-1 min-h-0 overflow-y-auto divide-y pr-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {dueSoon.map(({ sub, daysLeft }) => (
            <li
              key={sub.id}
              style={{ borderColor: divider }}
              className={`flex items-center justify-between gap-2 ${
                mini ? 'py-1 text-[10.5px]' : compact ? 'py-1.5 text-[12.5px]' : 'py-2 text-[14px]'
              }`}
            >
              <a
                href={`/sub/${sub.id}`}
                className="font-semibold truncate hover:underline underline-offset-2"
              >
                {sub.name}
                {!mini && (
                  <span style={{ color: subInk }} className="ml-1.5 font-medium text-[11px]">
                    {formatCountdown(daysLeft, sub.trial, true)}
                  </span>
                )}
              </a>
              <span className="font-mono font-semibold tabular-nums shrink-0">
                {formatMoney(sub.amount, currency)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex-1 flex flex-col justify-center gap-0.5">
          <p className={`font-medium leading-[1.3] ${mini ? 'text-[10.5px]' : compact ? 'text-[13px]' : 'text-[15px]'}`}>
            {mini ? `No dues in ${windowDays} days.` : `Nothing scheduled in the next ${windowDays} days.`}
          </p>
          {!mini && (
            <p style={{ color: subInk }} className={compact ? 'text-[12px]' : 'text-[13px]'}>
              {nextAfter
                ? `Next: ${nextAfter.sub.name} (${formatMoney(nextAfter.sub.amount, currency)}) in ${nextAfter.daysLeft}d.`
                : 'Add a plan to track its renewal date here.'}
            </p>
          )}
          {mini && nextAfter && (
            <p style={{ color: subInk }} className="text-[9.5px] truncate">
              {nextAfter.sub.name} · {nextAfter.daysLeft}d
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <FlipCard
      ariaLabel={
        hasDue
          ? `${dueSoon.length} upcoming payment${dueSoon.length === 1 ? '' : 's'} totaling ${formatMoney(totalDue, currency)} in the next ${windowDays} days. Activate to flip for details.`
          : `No upcoming payments in the next ${windowDays} days. Activate to flip for details.`
      }
      style={{
        cornerRadius: radius,
        lift: mini ? 0.045 : compact ? 0.04 : 0.055,
        hint: true,
        hintSize: mini ? 'mini' : 'default',
        hintTint: hasDue ? accentBlue : isDark ? 'rgba(255,255,255,0.85)' : '#0a0a0a',
      }}
      front={frontFace}
      back={backFace}
      className={`${
        mini
          ? 'w-full h-[94px]'
          : compact
            ? 'w-full h-[156px]'
            : 'w-full h-[188px] sm:h-[196px]'
      } ${className}`}
    />
  );
}
