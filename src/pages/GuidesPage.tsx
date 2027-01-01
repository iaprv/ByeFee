import { ArrowRight, BadgeCheck, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import {
  CANCEL_GUIDES,
  GuidePayMethod,
  LIST_PAYMENT_METHODS,
  MYUPI_NOTE,
} from '../data/guides';
import { PAYMENT_RAIL_META } from '../types';

function renderStepText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) =>
    part.startsWith('**') && part.endsWith('**') ? (
      <strong key={idx} className="font-semibold text-black">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={idx}>{part}</span>
    )
  );
}

export function GuidesPage() {
  const [query, setQuery] = useState('');
  const [method, setMethod] = useState<GuidePayMethod>('UPI AutoPay');

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CANCEL_GUIDES;
    return CANCEL_GUIDES.filter(
      (g) => g.name.toLowerCase().includes(q) || g.category.toLowerCase().includes(q)
    );
  }, [query]);

  const activeRailMeta = PAYMENT_RAIL_META[method];

  return (
    <AppShell
      title="Cancel guides"
      intro="Simple steps to cancel subscriptions and stop automatic payments."
    >
      {/* Search box */}
      <div className="liquid-glass-card rounded-[20px] p-4 sm:p-6 mb-8">
        <label htmlFor="guide-search" className="block text-[14px] font-semibold text-black mb-2">
          Which app do you want to cancel?
        </label>
        <div className="relative max-w-md">
          <Search
            className="w-4 h-4 text-black/55 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            id="guide-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Netflix, Amazon Prime, Spotify, ChatGPT…"
            className="metallic-input w-full min-h-[44px] rounded-[12px] pl-10 pr-4 py-2.5 text-[14px]"
          />
        </div>
      </div>

      {/* 1. Apps first */}
      <section aria-labelledby="guides-apps-heading" className="mb-10">
        <h2
          id="guides-apps-heading"
          className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-3"
        >
          Apps
        </h2>

        {filteredGuides.length === 0 ? (
          <div className="liquid-glass-card rounded-[20px] p-6 sm:p-8 text-center space-y-3">
            <p className="text-[15px] font-medium text-black">
              No guide matches “{query.trim()}”.
            </p>
            <p className="text-[14px] text-black/70">
              Use the payment method steps below to cancel any app.
            </p>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center rounded-[12px] px-4 py-2 text-[14px] font-medium cursor-pointer"
            >
              Clear search
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {filteredGuides.map((guide) => (
              <a
                key={guide.slug}
                href={`/guides/${guide.slug}`}
                className="group apple-tile rounded-[20px] p-4 sm:p-5 flex flex-col justify-between gap-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black min-w-0"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                    <span className="text-[11.5px] uppercase tracking-[0.05em] text-black/65 font-semibold">
                      {guide.category}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.04em] font-semibold px-1.5 py-0.5 rounded-[5px] ${
                        guide.verified
                          ? 'bg-black text-white'
                          : 'border border-black/20 text-black/70'
                      }`}
                    >
                      {guide.verified && (
                        <BadgeCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span>{guide.verified ? 'Verified' : 'Not yet checked'}</span>
                    </span>
                  </div>
                  <h3 className="font-display font-bold text-[19px] tracking-[-0.02em] text-black break-words">
                    {guide.name}
                  </h3>
                  <p className="text-[12px] text-black/75 mt-1.5 leading-[1.45] break-words">
                    Ways: {guide.cancelWays.join(', ')}
                  </p>
                  {guide.verified && guide.lastChecked && (
                    <p className="text-[11.5px] text-black/60 mt-1">
                      Last verified: <span className="font-mono">{guide.lastChecked}</span>
                    </p>
                  )}
                </div>
                <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-black">
                  <span>View steps</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* 2. Payment methods second */}
      <section aria-labelledby="guides-methods-heading" className="mb-10">
        <h2
          id="guides-methods-heading"
          className="font-display font-bold text-[21px] sm:text-[23px] text-black mb-1.5"
        >
          Payment methods
        </h2>
        <p className="text-[14px] text-black/75 mb-4">
          Pick how you pay to see general cancel steps for any app.
        </p>

        <div className="liquid-glass-card rounded-[20px] p-4 sm:p-7 space-y-5 overflow-hidden">
          <div
            role="tablist"
            aria-label="Payment methods"
            className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-wrap gap-2"
          >
            {LIST_PAYMENT_METHODS.map((opt) => {
              const active = method === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMethod(opt.key)}
                  className={`min-h-[44px] rounded-[12px] px-3.5 py-2 text-[13px] font-medium text-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    active
                      ? 'liquid-glass-cta text-white'
                      : 'liquid-glass-btn-subtle text-black'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="rounded-[14px] border border-black/15 bg-black/[0.03] p-4">
            <p className="text-[11.5px] uppercase tracking-[0.06em] font-semibold text-black/65">
              {activeRailMeta.where}
            </p>
            <p className="text-[14px] font-medium text-black mt-1 break-words">
              {activeRailMeta.revokePath}
            </p>
          </div>

          <ol className="list-decimal pl-5 space-y-2.5 text-[14.5px] leading-[1.6] text-black">
            {activeRailMeta.steps.map((step) => (
              <li key={step} className="break-words">
                {renderStepText(step)}
              </li>
            ))}
          </ol>

          {method === 'UPI AutoPay' && (
            <div className="border-t border-black/[0.1] pt-5 space-y-2">
              <h3 className="font-display font-bold text-[17px] text-black">
                {MYUPI_NOTE.title}
              </h3>
              <p className="text-[14px] text-black/75">{MYUPI_NOTE.intro}</p>
              <ol className="list-decimal pl-5 space-y-1.5 text-[14px] leading-[1.55] text-black">
                {MYUPI_NOTE.steps.map((step) => (
                  <li key={step} className="break-words">
                    {renderStepText(step)}
                  </li>
                ))}
              </ol>
            </div>
          )}

          <p className="text-[12px] text-black/65">
            Never share your UPI PIN, OTP, password, or card number with anyone claiming to cancel for you.
          </p>
        </div>
      </section>

      {/* 3. Legal rules moved below guides under "Your rights" */}
      <section
        aria-labelledby="your-rights-heading"
        className="liquid-glass-card rounded-[20px] border border-black/15 p-5 sm:p-7 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-[12px] border border-black/15 bg-black/[0.04] p-2.5 text-black shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2
              id="your-rights-heading"
              className="font-display font-bold text-[20px] sm:text-[22px] text-black"
            >
              Your rights
            </h2>
            <p className="text-[14px] text-black/80 mt-1 leading-[1.55]">
              In India, you can pause or cancel automatic payments for free anytime, and your bank or UPI app must warn you at least 24 hours before charging you.
            </p>
          </div>
        </div>

        <ul className="space-y-2.5 text-[14px] leading-[1.6] text-black pl-1 pt-1">
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              Payments up to <strong className="font-mono">₹15,000</strong> can renew automatically without asking for an OTP every time (higher limit applies to insurance, mutual funds, and credit card bills).
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              Your bank or UPI app must notify you at least <strong>24 hours</strong> before charging you, giving you time to pause or cancel.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              Setting up or cancelling automatic payments is <strong>free</strong>, and cancelling requires your own UPI PIN or OTP.
            </span>
          </li>
        </ul>
      </section>
    </AppShell>
  );
}
