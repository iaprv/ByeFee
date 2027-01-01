import { Check, Copy, Mail } from 'lucide-react';
import { useState } from 'react';
import LinkButton from '@/components/ui/link-button';
import { ModalDialog } from './ModalDialog';

interface PricingSectionProps {
  onStart: () => void;
}

const SUPPORT_EMAIL = 'byefee.in@gmail.com';

const CURRENT_FEATURES = [
  'Up to 100 subscriptions and free trials',
  'Cancel-by dates, payment calendar, and calendar reminders',
  'Fill from screenshot on your device and private proof storage',
  'Download or restore your saved data anytime',
  'Saves automatically in your browser — optional sign-in to keep on other devices',
];

const UPCOMING_FEATURES = [
  'Everything available in ByeFee today',
  'WhatsApp alerts before renewals and trial ends',
  'Email alerts with cancel-by date and simple cancel steps',
  'Choose 7, 3, or 1 day early reminders',
  'English or Hinglish alert messages',
  'Pricing details launching soon',
];

export function PricingSection({ onStart }: PricingSectionProps) {
  const [waitlistOpen, setWaitlistOpen] = useState(false);
  const [preferredChannels, setPreferredChannels] = useState<'both' | 'whatsapp' | 'email'>('both');
  const [copied, setCopied] = useState(false);

  const channelLabel =
    preferredChannels === 'both'
      ? 'WhatsApp & Email'
      : preferredChannels === 'whatsapp'
        ? 'WhatsApp'
        : 'Email';

  const mailtoHref = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
    'ByeFee early access request'
  )}&body=${encodeURIComponent(
    `Hi ByeFee,\n\nPlease notify me when pricing and automated alerts launch.\nAlerts I want: ${channelLabel}\n`
  )}`;

  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      id="pricing"
      className="relative max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 py-16 lg:py-24 border-t border-black/[0.08] scroll-mt-24"
    >
      <div className="max-w-2xl mb-10 lg:mb-12">
        <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-black mb-2.5">
          <span className="accent-yellow-dot" aria-hidden="true" />
          <span>Pricing</span>
        </p>
        <h2 className="font-display font-bold text-[clamp(2rem,3.5vw,3rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-3">
          Launching soon.
        </h2>
        <p className="text-[16px] leading-[1.6] text-black">
          Pricing plans are not live yet — start tracking your subscriptions and trials right now in your browser while we get everything ready.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-5xl">
        {/* Available now */}
        <div className="liquid-glass-card rounded-[16px] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-bold text-[22px] tracking-[-0.02em] text-black">
                    ByeFee
                  </h3>
                  <span className="rounded-full border border-black/20 px-2.5 py-0.5 text-[12px] font-medium text-black">
                    Available now
                  </span>
                </div>
                <p className="text-[14px] leading-[1.5] text-black/75 mt-1">
                  Saves automatically in your browser. Optional sign-in to keep your list on other devices.
                </p>
              </div>
            </div>

            <ul className="space-y-2.5">
              {CURRENT_FEATURES.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 text-[14px] leading-[1.5] text-black"
                >
                  <Check className="w-4 h-4 text-black shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <LinkButton
              btnText="Add your first plan"
              mobileText="Add your first plan"
              textColor="currentColor"
              hoverColor="currentColor"
              clickedColor="currentColor"
              compact={false}
              disableNavigation
              liquidGlass
              onClick={onStart}
              iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
              className="inline-flex items-center justify-center rounded-full px-6 h-12 text-[14px] sm:text-[15px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            />
            <span className="text-[12px] text-black/65">No account needed</span>
          </div>
        </div>

        {/* Upcoming */}
        <div className="liquid-glass-card accent-card-blue rounded-[16px] p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display font-bold text-[22px] tracking-[-0.02em] text-black">
                    ByeFee Plus
                  </h3>
                  <span className="rounded-full accent-blue-solid px-2.5 py-0.5 text-[12px] font-medium tracking-[0.02em]">
                    Launching soon
                  </span>
                </div>
                <p className="text-[14px] leading-[1.5] text-black/75 mt-1">
                  Automated WhatsApp and email alerts before you get charged.
                </p>
              </div>
            </div>

            <ul className="space-y-2.5">
              {UPCOMING_FEATURES.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 text-[14px] leading-[1.5] text-black"
                >
                  <Check className="w-4 h-4 text-black shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <LinkButton
              btnText="Notify me"
              mobileText="Notify me"
              textColor="currentColor"
              hoverColor="currentColor"
              clickedColor="currentColor"
              compact={false}
              disableNavigation
              liquidGlass
              onClick={() => setWaitlistOpen(true)}
              iconClassName="size-4 max-[1025px]:size-4 max-md:size-4"
              className="inline-flex items-center justify-center rounded-full px-6 h-12 text-[14px] sm:text-[15px] max-[1025px]:text-[14px] max-md:text-[14px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            />
            <span className="text-[12px] text-black/65">Launching soon</span>
          </div>
        </div>
      </div>

      {waitlistOpen && (
        <ModalDialog title="ByeFee Plus — Launching soon" onClose={() => setWaitlistOpen(false)}>
          <div className="space-y-5 text-[14px] leading-[1.6] text-black">
            <p>
              Pricing and automated <strong>WhatsApp</strong> and <strong>email</strong> alerts are launching soon. Nothing is billed today.
            </p>

            <div className="space-y-2">
              <p className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/70">
                Alert channels you want
              </p>
              <div className="flex flex-wrap gap-2">
                {([
                  ['both', 'WhatsApp & Email'],
                  ['whatsapp', 'WhatsApp only'],
                  ['email', 'Email only'],
                ] as const).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPreferredChannels(key)}
                    aria-pressed={preferredChannels === key}
                    className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium border transition-colors cursor-pointer ${
                      preferredChannels === key
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-black border-black/20 hover:border-black'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-[14px] bg-black/[0.04] border border-black/10 p-3.5 text-[13px] text-black">
              Alerts requested: <strong>{channelLabel}</strong> · Pricing launching soon
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <a
                href={mailtoHref}
                className="accent-blue-solid inline-flex items-center justify-center gap-2 rounded-full px-5 py-2.5 text-[14px] font-medium cursor-pointer transition-colors"
              >
                <Mail className="w-4 h-4" aria-hidden="true" />
                <span>Request via email</span>
              </a>
              <button
                type="button"
                onClick={() => void handleCopyEmail()}
                className="liquid-glass-btn-subtle inline-flex items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[14px] font-medium text-black cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copy email</span>
                  </>
                )}
              </button>
            </div>

            {copied && (
              <p role="status" className="text-[12px] text-black">
                Copied {SUPPORT_EMAIL} to your clipboard.
              </p>
            )}
          </div>
        </ModalDialog>
      )}
    </section>
  );
}
