import { ArrowLeft, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PaymentMethodTabs } from '../components/PaymentMethodTabs';
import {
  findGuideBySlug,
  getStepsForMethod,
  GuidePayMethod,
  MYUPI_NOTE,
} from '../data/guides';
import { goBack } from '../lib/router';
import { PAYMENT_RAIL_META } from '../types';

interface GuideDetailPageProps {
  slug: string;
  onAdd: (initialName?: string) => void;
}

const BTN_SUBTLE =
  'liquid-glass-btn-subtle min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-[15px] font-medium text-black cursor-pointer';
const BTN_PRIMARY =
  'liquid-glass-cta min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[14px] px-5 py-3 text-[16px] font-medium text-white cursor-pointer';

export function GuideDetailPage({ slug, onAdd }: GuideDetailPageProps) {
  const guide = findGuideBySlug(slug);
  const [method, setMethod] = useState<GuidePayMethod>('UPI AutoPay');

  useEffect(() => {
    document.title = guide
      ? `How to cancel ${guide.name} — ByeFee`
      : 'Guide Not Found — ByeFee';
  }, [guide]);

  if (!guide) {
    return (
      <AppShell
        title="Guide not found"
        intro="We don’t have a specific guide for that address yet. Browse all guides or follow our general cancel steps."
      >
        <div className="flex flex-wrap gap-3">
          <a href="/guides" className={BTN_PRIMARY}>
            All guides
          </a>
          <a href="/" className={BTN_SUBTLE}>
            Home
          </a>
        </div>
      </AppShell>
    );
  }

  const steps = getStepsForMethod(guide, method);
  const railMeta = PAYMENT_RAIL_META[method];

  return (
    <AppShell
      title={`Cancel ${guide.name}`}
      intro={`${guide.category} · ${guide.note}`}
    >
      <div className="flex flex-wrap items-center gap-2.5 mb-5">
        <span className="text-[12px] uppercase tracking-[0.05em] font-semibold border border-black/25 bg-white px-2.5 py-1 rounded-full text-black">
          {guide.verified ? 'Verified' : 'Not yet verified'}
        </span>
        <span className="text-[12px] text-black/70">
          Last checked: <span className="font-mono text-black">{guide.lastChecked}</span>
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-6">
        <button type="button" onClick={() => goBack('/guides')} className={BTN_SUBTLE}>
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back</span>
        </button>
        <a href="/guides" className={BTN_SUBTLE}>
          All guides
        </a>
        <button type="button" onClick={() => onAdd(guide.name)} className={BTN_PRIMARY}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Track {guide.name}</span>
        </button>
      </div>

      <div className="liquid-glass-card rounded-[20px] p-5 sm:p-8 space-y-6">
        <div>
          <h2 className="font-display font-bold text-[21px] text-black mb-3">
            How do you pay for it?
          </h2>
          <PaymentMethodTabs value={method} onChange={setMethod} />
        </div>

        <div className="rounded-[14px] border border-black/15 bg-black/[0.03] p-4 space-y-1">
          <p className="text-[12px] uppercase tracking-[0.06em] font-semibold text-black/65">
            Where to cancel · {railMeta.where}
          </p>
          <p className="text-[14px] font-medium text-black">
            {railMeta.revokePath}
          </p>
        </div>

        <div>
          <h3 className="font-display font-bold text-[19px] text-black mb-3">
            Steps to cancel
          </h3>
          <ol className="list-decimal pl-5 space-y-2.5 text-[15px] leading-[1.6] text-black">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>

        {method === 'UPI AutoPay' && (
          <div className="rounded-[16px] border border-black/15 bg-white p-5 space-y-2">
            <h3 className="font-display font-bold text-[17px] text-black">
              {MYUPI_NOTE.title}
            </h3>
            <p className="text-[14px] text-black/75">{MYUPI_NOTE.intro}</p>
            <ol className="list-decimal pl-5 space-y-1.5 text-[14px] leading-[1.55] text-black">
              {MYUPI_NOTE.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
        )}

        <div className="border-t border-black/[0.1] pt-5 space-y-2 text-[13px] text-black">
          <p>
            <strong>Before you finish:</strong> save a screenshot or email showing the subscription is cancelled.
          </p>
          <p className="text-[12px]">
            General guidance only. ByeFee is not affiliated with {guide.name} and does not invent or verify app-specific pricing or menus.
          </p>
        </div>
      </div>
    </AppShell>
  );
}
