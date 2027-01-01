import {
  Cloud,
  CreditCard,
  Dumbbell,
  Music,
  Newspaper,
  Package,
  ShoppingBag,
  Sparkles,
  Tv,
  X,
  Zap,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { findGuideForSubscriptionName } from '../data/guides';
import LinkButton from '@/components/ui/link-button';
import {
  calculateTotals,
  cancelByDate,
  daysUntil,
  formatDisplayDate,
  formatMoney,
  isExpiredTrial,
  isSubCancelled,
  type Subscription,
  type SubscriptionCategory,
} from '../types';
import { WalletStack, type WalletStackPass, type WalletStackTintName } from './WalletStack';

interface DashboardCornerDrawerProps {
  open: boolean;
  onClose: () => void;
  onNavigate?: () => void;
}

const CATEGORY_ICON: Record<SubscriptionCategory, React.ReactNode> = {
  Streaming: <Tv className="w-[18px] h-[18px]" />,
  Music: <Music className="w-[18px] h-[18px]" />,
  Software: <Sparkles className="w-[18px] h-[18px]" />,
  Cloud: <Cloud className="w-[18px] h-[18px]" />,
  Fitness: <Dumbbell className="w-[18px] h-[18px]" />,
  News: <Newspaper className="w-[18px] h-[18px]" />,
  Shopping: <ShoppingBag className="w-[18px] h-[18px]" />,
  Utilities: <Zap className="w-[18px] h-[18px]" />,
  Other: <Package className="w-[18px] h-[18px]" />,
};

const NEUTRAL_CYCLE: WalletStackTintName[] = ['sand', 'sky', 'sage', 'butter', 'lilac'];

function shortDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00`) : date;
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

function buildPassCode(sub: Subscription): string {
  const prefix = sub.name
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 3)
    .padEnd(3, 'X');
  const tail = sub.id
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(-4)
    .padStart(4, '0');
  const day = sub.nextRenewalDate.replace(/-/g, '').slice(-4);
  return `BF-${prefix}-${day}-${tail}`;
}

export function DashboardCornerDrawer({
  open,
  onClose,
  onNavigate,
}: DashboardCornerDrawerProps) {
  const handleNavigate = onNavigate ?? onClose;
  const { isLocalMode, profile, subscriptions } = useAuth();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);
  const exitTimerRef = useRef<number | null>(null);

  const activeList = useMemo(() => {
    return subscriptions
      .filter((s) => !isSubCancelled(s))
      .sort((a, b) => {
        const aExpired = isExpiredTrial(a) ? 0 : 1;
        const bExpired = isExpiredTrial(b) ? 0 : 1;
        if (aExpired !== bExpired) return aExpired - bExpired;
        return cancelByDate(a).getTime() - cancelByDate(b).getTime();
      });
  }, [subscriptions]);

  const currency = profile?.currency ?? 'INR';
  const monthlyBudget = profile?.monthlyBudget ?? 0;
  const totals = useMemo(() => calculateTotals(subscriptions), [subscriptions]);

  // Manage 0.16s fade-out before unmounting (skip delay under reduced motion).
  useEffect(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }

    if (open) {
      setClosing(false);
      setRendered(true);
      return;
    }

    if (!rendered) {
      setSelectedId(null);
      return;
    }

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setClosing(false);
      setRendered(false);
      setSelectedId(null);
      return;
    }

    setClosing(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      setClosing(false);
      setRendered(false);
      setSelectedId(null);
    }, 160);

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [open, rendered]);

  // Close drawer on Escape when no individual pass is expanded.
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !selectedId) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, selectedId, onClose]);

  const passes: WalletStackPass[] = useMemo(() => {
    // Back-to-front: most urgent pass goes LAST so it shows whole at the front, styled red.
    const capped = activeList.slice(0, 6).reverse();
    return capped.map((sub, idx) => {
      const cDate = cancelByDate(sub);
      const diff = daysUntil(cDate);
      const expired = isExpiredTrial(sub);
      const isFrontUrgent =
        idx === capped.length - 1 && (expired || diff <= 3);
      const tint: WalletStackTintName = isFrontUrgent
        ? 'red'
        : NEUTRAL_CYCLE[idx % NEUTRAL_CYCLE.length];

      const headerField = expired
        ? { label: 'Trial ended', value: shortDate(sub.nextRenewalDate) }
        : diff < 0
          ? { label: 'Payment', value: 'Due today' }
          : diff === 0
            ? { label: 'Cancel by', value: 'Today' }
            : diff <= 7
              ? { label: 'Cancel in', value: `${diff}d` }
              : { label: 'Next bill', value: shortDate(sub.nextRenewalDate) };

      const matchedGuide = findGuideForSubscriptionName(sub.name);
      const actionHref = `/sub/${sub.id}`;
      const actionLabel = matchedGuide
        ? 'View details & guide'
        : 'Open subscription';

      return {
        id: sub.id,
        title: sub.name,
        subtitle: `${sub.trial ? 'Free trial · ' : ''}${sub.payVia}`,
        icon: CATEGORY_ICON[sub.category] ?? <CreditCard className="w-[18px] h-[18px]" />,
        tint,
        headerField,
        fields: [
          { label: 'Amount', value: formatMoney(sub.amount, currency) },
          { label: 'Cycle', value: sub.billingCycle.charAt(0).toUpperCase() + sub.billingCycle.slice(1) },
          {
            label: expired ? 'Ended' : diff < 0 ? 'Payment' : 'Cancel by',
            value: expired
              ? formatDisplayDate(sub.nextRenewalDate)
              : diff < 0
                ? 'Due today'
                : formatDisplayDate(cDate),
          },
          { label: 'Status', value: expired ? 'Check trial' : sub.trial ? 'Trial' : 'Active' },
        ],
        code: buildPassCode(sub),
        actionLabel,
        actionHref,
        onAction: () => {
          setSelectedId(null);
          handleNavigate();
        },
      };
    });
  }, [activeList, currency, handleNavigate]);

  if (!rendered) return null;

  const budgetRatio = monthlyBudget > 0 ? (totals.month / monthlyBudget) * 100 : 0;
  const clampedWidth = Math.min(100, Math.max(0, budgetRatio));
  const isOver = budgetRatio > 100;
  const isNear = budgetRatio > 80 && !isOver;

  return (
    <>
      {/* Light click-away backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="drawer-scrim fixed inset-0 z-[55]"
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Dashboard quick wallet"
        className={`${closing ? 'hidden' : ''} pointer-events-auto fixed top-[calc(max(14px,env(safe-area-inset-top))+58px)] sm:top-[84px] left-3 sm:left-6 z-[60] w-[min(410px,calc(100vw-24px))] max-h-[calc(100dvh-96px)] flex flex-col apple-glass-card rounded-[16px] overflow-hidden`}
      >
        {/* Top summary header */}
        <div className="px-5 pt-4 pb-3.5 border-b border-black/[0.08] shrink-0 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="font-display font-bold text-[19px] leading-tight tracking-[-0.02em] text-black">
                  Dashboard
                </h2>
                {isLocalMode && (
                  <span className="text-[12px] uppercase tracking-[0.05em] font-semibold border border-black/25 px-1.5 py-0.5 rounded-[5px] text-black">
                    Local
                  </span>
                )}
              </div>
              <p className="text-[12px] text-black/75 mt-0.5 tabular-nums">
                <span className="font-mono font-medium text-black">{formatMoney(totals.month, currency)}</span>/mo
                {monthlyBudget > 0 ? (
                  <>
                    {' of '}
                    <span className="font-mono font-medium text-black">{formatMoney(monthlyBudget, currency)}</span>
                    {` (${Math.round(budgetRatio)}%)`}
                  </>
                ) : ''}
                {' · '}
                {activeList.length} active
              </p>
            </div>
            <button
              type="button"
              aria-label="Close dashboard panel"
              onClick={onClose}
              className="liquid-glass-btn-subtle inline-flex items-center justify-center w-9 h-9 rounded-full text-black cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {monthlyBudget > 0 && (
            <div className="space-y-1">
              <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-black transition-[width] duration-300"
                  style={{ width: `${clampedWidth}%` }}
                />
              </div>
              {(isOver || isNear) && (
                <p className="text-[12px] font-semibold text-black">
                  {isOver
                    ? `Over monthly budget (${Math.round(budgetRatio)}%)`
                    : `Above 80% of monthly budget (${Math.round(budgetRatio)}%)`}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Interactive WalletStack pass view */}
        <div className="px-4 py-3.5 flex-1 min-h-[280px] flex flex-col">
          {passes.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-[14px] font-medium text-black">
                No active subscriptions yet.
              </p>
              <p className="text-[12.5px] text-black/70">
                Open your dashboard to add plans or trials.
              </p>
            </div>
          ) : (
            <WalletStack
              passes={passes}
              selection={selectedId}
              onSelectionChange={setSelectedId}
              className="max-h-[430px]"
            />
          )}
        </div>

        {/* Footer actions */}
        <div className="px-4 py-3 border-t border-black/[0.08] bg-white/45 flex items-center justify-between gap-2 shrink-0">
          <LinkButton
            href="/calendar"
            btnText="Calendar"
            mobileText="Calendar"
            textColor="currentColor"
            hoverColor="var(--accent-blue)"
            clickedColor="var(--accent-blue)"
            compact={false}
            onClick={handleNavigate}
            iconClassName="size-3.5 max-[1025px]:size-3.5 max-md:size-3.5"
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-full px-3.5 py-2 text-[13px] max-[1025px]:text-[13px] max-md:text-[13px] font-medium text-black cursor-pointer"
          />

          <LinkButton
            href="/dashboard"
            btnText="Open full dashboard"
            mobileText="Open full dashboard"
            textColor="currentColor"
            hoverColor="currentColor"
            clickedColor="currentColor"
            compact={false}
            liquidGlass
            onClick={handleNavigate}
            iconClassName="size-3.5 max-[1025px]:size-3.5 max-md:size-3.5"
            className="inline-flex items-center justify-center rounded-full px-4 h-9 text-[12.5px] max-[1025px]:text-[12.5px] max-md:text-[12.5px] font-medium whitespace-nowrap"
          />
        </div>
      </aside>
    </>
  );
}

