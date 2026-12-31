import { ArrowRight, Search, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PaymentMethodTabs } from '../components/PaymentMethodTabs';
import {
  CANCEL_GUIDES,
  GuidePayMethod,
  MYUPI_NOTE,
} from '../data/guides';
import { PAYMENT_RAIL_META } from '../types';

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
      intro="Cancellation checklists across UPI AutoPay, Card e-mandate, Google Play, Apple Subscriptions, Netbanking SI, and Direct Billing."
    >
      {/* Know Your AutoPay Rights Card — India E-mandate Framework, 2026 */}
      <section
        aria-labelledby="autopay-rights-heading"
        className="liquid-glass-card rounded-[20px] border border-black/15 p-5 sm:p-7 mb-8 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-[12px] border border-black/15 bg-black/[0.04] p-2.5 text-black shrink-0">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/65">
              Know your AutoPay rights
            </p>
            <h2
              id="autopay-rights-heading"
              className="font-display font-bold text-[20px] sm:text-[22px] text-black mt-0.5"
            >
              Digital Payments – E-mandate Framework, 2026
            </h2>
            <p className="text-[12.5px] text-black/65 mt-0.5">
              Effective April 21, 2026 · Summary for Indian recurring payments
            </p>
          </div>
        </div>

        <ul className="space-y-2.5 text-[14px] leading-[1.6] text-black pl-1">
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              Recurring payments up to <strong className="font-mono">₹15,000</strong> go through without per-cycle OTP/AFA (higher <strong className="font-mono">₹1,00,000</strong> limit applies only to insurance premiums, mutual fund SIPs, and credit card bill payments).
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              Issuers must send a pre-debit notification at least <strong>24 hours</strong> before charging (except FASTag and NCMC auto-replenish) with an opt-out option, plus a post-debit notification.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="mt-2 h-1.5 w-1.5 rounded-full bg-black shrink-0" aria-hidden="true" />
            <span>
              E-mandates are <strong>free for customers</strong>, must have a specified <strong>validity period</strong>, and withdrawing or modifying a mandate requires <strong>AFA (UPI PIN/OTP)</strong>.
            </span>
          </li>
        </ul>
      </section>

      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-6 mb-8">
        <label htmlFor="guide-search" className="block text-[13px] font-medium text-black mb-2">
          Find an app or category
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
            placeholder="Search Netflix, Amazon Prime, Spotify, ChatGPT…"
            className="metallic-input w-full rounded-[12px] pl-10 pr-4 py-2.5 text-[14px]"
          />
        </div>
      </div>

      {filteredGuides.length === 0 ? (
        <div className="liquid-glass-card rounded-[20px] p-8 text-center space-y-3 mb-10">
          <p className="text-[15px] font-medium text-black">
            No guide matches “{query.trim()}”.
          </p>
          <p className="text-[14px] text-black/70">
            You can still use the general payment-rail steps below for any subscription.
          </p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="liquid-glass-btn-subtle inline-flex items-center justify-center rounded-[12px] px-4 py-2 text-[14px] font-medium cursor-pointer"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {filteredGuides.map((guide) => (
            <a
              key={guide.slug}
              href={`#/guides/${guide.slug}`}
              className="group apple-tile rounded-[20px] p-5 flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-1.5 mb-2">
                  <span className="text-[10px] uppercase tracking-[0.05em] text-black/65 font-semibold">
                    {guide.category}
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.04em] border border-black/20 px-1.5 py-0.5 rounded-[5px] text-black/70">
                    {guide.verified ? 'Verified' : 'Not yet verified'}
                  </span>
                </div>
                <h2 className="font-display font-bold text-[19px] tracking-[-0.02em] text-black">
                  {guide.name}
                </h2>
                <p className="text-[11px] text-black/60 mt-1">
                  Last checked: <span className="font-mono">{guide.lastChecked}</span>
                </p>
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

      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-8 space-y-6">
        <div>
          <h2 className="font-display font-bold text-[22px] text-black mb-2">
            General steps by payment rail
          </h2>
          <p className="text-[14px] text-black/75 mb-5">
            Pick how the subscription is billed to see where the mandate lives and how to revoke it.
          </p>

          <PaymentMethodTabs value={method} onChange={setMethod} className="mb-5" />

          <div className="rounded-[14px] border border-black/15 bg-black/[0.03] p-4 mb-5">
            <p className="text-[11px] uppercase tracking-[0.06em] font-semibold text-black/65">
              {activeRailMeta.where}
            </p>
            <p className="text-[14px] font-medium text-black mt-1">
              {activeRailMeta.revokePath}
            </p>
          </div>

          <ol className="list-decimal pl-5 space-y-2.5 text-[15px] leading-[1.6] text-black">
            {activeRailMeta.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <div className="border-t border-black/[0.1] pt-5">
          <h3 className="font-display font-bold text-[18px] text-black mb-1.5">
            {MYUPI_NOTE.title}
          </h3>
          <p className="text-[14px] text-black/75 mb-3">{MYUPI_NOTE.intro}</p>
          <ol className="list-decimal pl-5 space-y-1.5 text-[14px] leading-[1.55] text-black">
            {MYUPI_NOTE.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        <p className="text-[12px] text-black/65">
          Never share your UPI PIN, OTP, password, or card number with anyone claiming to cancel for you.
        </p>
      </div>
    </AppShell>
  );
}
