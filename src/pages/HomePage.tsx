import { useMemo } from 'react';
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

const THREE_STEPS = [
  {
    number: '1',
    title: 'Add it',
    text: 'Pick an app and date.',
  },
  {
    number: '2',
    title: 'Get reminded',
    text: 'See your cancel date and save a reminder.',
  },
  {
    number: '3',
    title: 'Cancel in time',
    text: 'Follow simple steps before you get charged.',
  },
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
        className="max-w-[960px] mx-auto px-5 sm:px-8 pt-8 sm:pt-16 pb-10 sm:pb-14"
      >
        <div className="flex flex-col items-center text-center w-full max-w-[720px] mx-auto">
          {hasSavedEntries ? (
            <>
              <p className="text-[14px] font-semibold text-black/70 mb-2">
                Your next payment
              </p>

              {nextPayment && nextStatus ? (
                <div className="liquid-glass-card rounded-[16px] p-5 sm:p-6 w-full max-w-[480px] mx-auto mb-5 text-center">
                  <h1 className="font-display font-bold text-[clamp(1.75rem,4vw,2.75rem)] leading-[1.08] tracking-[-0.03em] text-black mb-2">
                    {nextStatus.text}
                  </h1>
                  <p className="text-[16px] leading-[1.5] text-black">
                    <span className="font-semibold">{nextPayment.name}</span>
                    {' · '}
                    <span className="font-mono font-semibold tabular-nums">
                      {formatMoney(nextPayment.amount, currency)}
                    </span>{' '}
                    on {formatDisplayDate(nextPayment.nextRenewalDate)}
                  </p>
                </div>
              ) : (
                <div className="liquid-glass-card rounded-[16px] p-5 sm:p-6 w-full max-w-[480px] mx-auto mb-5 text-center">
                  <h1 className="font-display font-bold text-[clamp(1.75rem,4vw,2.5rem)] leading-[1.08] tracking-[-0.03em] text-black mb-2">
                    All clear right now
                  </h1>
                  <p className="text-[16px] leading-[1.5] text-black">
                    No upcoming payments in your list.
                  </p>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3 mb-3">
                <LinkButton
                  href="/dashboard"
                  btnText="See my list"
                  mobileText="See my list"
                  liquidGlass
                  className="px-7 min-h-[48px] h-[52px] text-[16px] font-medium"
                />
                <button
                  type="button"
                  onClick={() => onAdd('')}
                  className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-full px-5 min-h-[48px] h-[52px] text-[16px] font-medium text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  Add another
                </button>
              </div>

              <p className="text-[14px] text-black/75">
                Free. No sign-up. No bank details.
              </p>
            </>
          ) : (
            <>
              <h1 className="font-display font-bold text-[clamp(2rem,5vw,3.75rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-5 sm:mb-6 max-w-[16ch] mx-auto">
                Never pay for a forgotten subscription again
              </h1>

              <div className="w-full max-w-[660px] mx-auto mb-5 sm:mb-6">
                <p className="text-[16px] font-medium text-black mb-3">
                  Pick an app to start
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  {POPULAR_APPS.map((app) => (
                    <button
                      key={app.label}
                      type="button"
                      onClick={() => onAdd(app.value)}
                      className="liquid-glass-btn-subtle min-h-[48px] px-4 py-2.5 rounded-[12px] text-[16px] leading-[1.2] font-medium text-black text-center cursor-pointer inline-flex items-center justify-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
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
                className="w-full sm:w-auto px-7 min-h-[48px] h-[52px] text-[16px] font-medium mb-3"
              />

              <p className="text-[14px] font-medium text-black/75">
                Free. No sign-up. No bank details.
              </p>
            </>
          )}
        </div>
      </section>

      <section
        aria-label="How ByeFee works in three steps"
        className="max-w-[960px] mx-auto px-5 sm:px-8 py-8 sm:py-12 border-t border-black/10"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4">
          {THREE_STEPS.map((step) => (
            <div key={step.number} className="liquid-glass-card rounded-[16px] p-5 text-center">
              <p className="font-mono font-bold text-[14px] accent-blue-icon mb-1">
                Step {step.number}
              </p>
              <h2 className="font-display font-bold text-[20px] tracking-[-0.02em] text-black mb-1">
                {step.title}
              </h2>
              <p className="text-[16px] leading-[1.5] text-black/80">{step.text}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
