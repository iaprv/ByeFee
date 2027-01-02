import { useMemo } from 'react';
import { FeedbackMotionCard } from '../components/FeedbackMotionCard';
import { HowToUseSection } from '../components/HowToUseSection';
import LinkButton from '@/components/ui/link-button';
import { useAuth } from '../context/AuthContext';
import {
  formatDisplayDate,
  formatMoney,
  getCancelStatus,
  isExpiredTrial,
  isSubCancelled,
} from '../types';

interface HomePageProps {
  onAdd: (initialName?: string) => void;
}

const POPULAR_APPS = [
  { label: 'Netflix', value: 'Netflix' },
  { label: 'Amazon Prime', value: 'Amazon Prime' },
  { label: 'JioHotstar', value: 'JioHotstar' },
  { label: 'YouTube', value: 'YouTube Premium' },
  { label: 'Spotify', value: 'Spotify' },
  { label: 'SonyLIV', value: 'SonyLIV' },
  { label: 'ZEE5', value: 'ZEE5' },
  { label: 'ChatGPT', value: 'ChatGPT' },
  { label: 'Google One', value: 'Google One' },
  { label: 'Apple Music', value: 'Apple Music' },
  { label: 'Other', value: '' },
] as const;

export function HomePage({ onAdd }: HomePageProps) {
  const { subscriptions, profile } = useAuth();
  const currency = profile?.currency ?? 'INR';

  const nextPayment = useMemo(() => {
    const active = subscriptions
      .filter((s) => !isSubCancelled(s) && !isExpiredTrial(s))
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
    return active[0] ?? null;
  }, [subscriptions]);

  const hasSavedEntries = subscriptions.length > 0;
  const nextStatus = nextPayment ? getCancelStatus(nextPayment) : null;

  return (
    <>
      <section
        id="home"
        className="max-w-[960px] mx-auto px-4 sm:px-8 pt-6 sm:pt-16 pb-8 sm:pb-14"
      >
        <div className="flex flex-col items-center text-center w-full max-w-[720px] mx-auto">
          {hasSavedEntries ? (
            <>
              <p className="text-[12px] sm:text-[14px] font-semibold text-black/70 mb-2">
                Your next payment
              </p>

              {nextPayment && nextStatus ? (
                <div className="liquid-glass-card rounded-[16px] p-4 sm:p-6 w-full max-w-[480px] mx-auto mb-4 sm:mb-5 text-center">
                  <h1 className="font-display font-bold text-[clamp(1.5rem,4vw,2.75rem)] leading-[1.08] tracking-[-0.03em] text-black mb-1.5 sm:mb-2">
                    {nextStatus.text}
                  </h1>
                  <p className="text-[13.5px] sm:text-[16px] leading-[1.45] sm:leading-[1.5] text-black break-words">
                    <span className="font-semibold">{nextPayment.name}</span>
                    {' · '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(nextPayment.amount, currency)}
                    </span>{' '}
                    on {formatDisplayDate(nextPayment.nextRenewalDate)}
                  </p>
                </div>
              ) : (
                <div className="liquid-glass-card rounded-[16px] p-4 sm:p-6 w-full max-w-[480px] mx-auto mb-4 sm:mb-5 text-center">
                  <h1 className="font-display font-bold text-[clamp(1.5rem,4vw,2.5rem)] leading-[1.08] tracking-[-0.03em] text-black mb-1.5 sm:mb-2">
                    All clear right now
                  </h1>
                  <p className="text-[13.5px] sm:text-[16px] leading-[1.45] sm:leading-[1.5] text-black">
                    No upcoming payments in your list.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 mb-2.5 sm:mb-3">
                <LinkButton
                  href="/dashboard"
                  btnText="See my list"
                  mobileText="See my list"
                  liquidGlass
                  iconClassName="size-3.5 sm:size-4"
                  className="px-5 sm:px-7 min-h-[42px] sm:min-h-[48px] h-[44px] sm:h-[52px] text-[13.5px] sm:text-[16px] font-medium"
                />
                <button
                  type="button"
                  onClick={() => onAdd('')}
                  className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-full px-4 sm:px-5 min-h-[42px] sm:min-h-[48px] h-[44px] sm:h-[52px] text-[13.5px] sm:text-[16px] font-medium text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  Add another
                </button>
              </div>

              <p className="text-[12px] sm:text-[14px] text-black/75">
                Free. No sign-up. No bank details.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display font-bold text-[clamp(1.65rem,4.8vw,3.75rem)] leading-[1.08] tracking-[-0.035em] text-black text-balance mb-4 sm:mb-6 max-w-[16ch] mx-auto">
                Never pay for a forgotten subscription again
              </h1>

              <div className="w-full max-w-[660px] mx-auto mb-5 sm:mb-6">
                <p className="text-[13px] sm:text-[15.5px] font-medium text-black/85 mb-2.5 sm:mb-3">
                  Pick an app to start
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
                  {POPULAR_APPS.map((app) => (
                    <button
                      key={app.label}
                      type="button"
                      onClick={() => onAdd(app.value)}
                      className="liquid-glass-btn-subtle min-h-[40px] sm:min-h-[48px] px-3 sm:px-4 py-2 sm:py-2.5 rounded-[12px] text-[13px] sm:text-[16px] leading-[1.2] font-medium text-black text-center cursor-pointer inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                    >
                      {app.label}
                    </button>
                  ))}
                </div>
              </div>

              <LinkButton
                btnText="Add my subscription"
                mobileText="Add my subscription"
                disableNavigation
                liquidGlass
                onClick={() => onAdd('')}
                iconClassName="size-3.5 sm:size-4"
                className="w-full sm:w-auto px-5 sm:px-7 min-h-[42px] sm:min-h-[48px] h-[44px] sm:h-[52px] text-[13.5px] sm:text-[16px] font-medium mb-2.5 sm:mb-3"
              />

              <p className="text-[12px] sm:text-[14px] font-medium text-black/75">
                Free. No sign-up. No bank details.
              </p>
            </>
          )}
        </div>
      </section>

      <HowToUseSection />
      <FeedbackMotionCard inline />
    </>
  );
}
