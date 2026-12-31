import { BellRing, CreditCard, RotateCcw, Scissors } from 'lucide-react';
import { useState } from 'react';
import { useReveal } from '../hooks/useReveal';

interface SampleItem {
  id: string;
  name: string;
  category: string;
  monthlyPrice: number;
  renewalDay: string;
  cancelled: boolean;
}

const SAMPLE_TEMPLATES: Omit<SampleItem, 'renewalDay'>[] = [
  { id: 'streambox', name: 'Sample movie plan', category: 'Streaming', monthlyPrice: 499, cancelled: false },
  { id: 'cloudvault', name: 'Sample cloud plan', category: 'Storage', monthlyPrice: 130, cancelled: true },
  { id: 'pulsefit', name: 'Sample gym plan', category: 'Fitness', monthlyPrice: 999, cancelled: true },
  { id: 'newsdesk', name: 'Sample news plan', category: 'News', monthlyPrice: 199, cancelled: false },
  { id: 'soundwave', name: 'Sample music plan', category: 'Audio', monthlyPrice: 119, cancelled: false },
];

const SAMPLE_DAY_OFFSETS = [2, 7, 10, 14, 18];

function formatRelativeRenewal(daysFromToday: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysFromToday);
  const label = date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  return `Renews ${label}`;
}

function buildInitialSamples(): SampleItem[] {
  return SAMPLE_TEMPLATES.map((tpl, index) => ({
    ...tpl,
    renewalDay: formatRelativeRenewal(SAMPLE_DAY_OFFSETS[index] ?? index + 3),
  }));
}

export function FeaturesSection() {
  const [items, setItems] = useState<SampleItem[]>(() => buildInitialSamples());
  const gridReveal = useReveal();

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, cancelled: !item.cancelled } : item))
    );
  };

  const reset = () => setItems(buildInitialSamples());

  const monthlySavings = items
    .filter((i) => i.cancelled)
    .reduce((sum, i) => sum + i.monthlyPrice, 0);
  const activeSpend = items
    .filter((i) => !i.cancelled)
    .reduce((sum, i) => sum + i.monthlyPrice, 0);
  const annualSavings = monthlySavings * 12;

  return (
    <section
      id="features"
      className="relative max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 py-20 lg:py-28 scroll-mt-24"
    >
      <div className="max-w-2xl mb-12 lg:mb-16">
        <p className="font-mono text-[12px] font-semibold uppercase tracking-[0.08em] text-black mb-3">
          Features
        </p>
        <h2 className="font-display font-bold text-[clamp(2rem,3.6vw,3.1rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-4">
          Every recurring charge, out in the open
        </h2>
        <p className="text-[17px] leading-[1.6] tracking-[-0.01em] text-black">
          ByeFee keeps trials, price changes and renewals in one place, so you see them before they reach your statement. Try the sample below.
        </p>
      </div>

      <div ref={gridReveal.ref} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div
          className={`reveal reveal-delay-1 lg:col-span-7 liquid-glass-card rounded-[24px] p-6 sm:p-8 flex flex-col justify-between ${
            gridReveal.visible ? 'is-visible' : ''
          }`}
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-black/[0.08]">
              <div>
                <h3 className="font-display font-bold text-[22px] tracking-[-0.025em] text-black">
                  Try a sample audit
                </h3>
                <p className="font-mono text-[12px] text-black mt-0.5">
                  Sample data. Nothing is really cancelled.
                </p>
              </div>
              <button
                type="button"
                onClick={reset}
                className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[13px] font-medium text-black hover:bg-black/[0.05] active:scale-95 transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw
                  className="w-3.5 h-3.5 transition-transform duration-500 group-hover:-rotate-180"
                  aria-hidden="true"
                />
                <span>Reset</span>
              </button>
            </div>

            <div className="divide-y divide-black/[0.07] mt-2">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-4 py-3.5 sm:py-4 px-2 -mx-2 rounded-[12px] hover:bg-black/[0.02] transition-colors duration-150"
                >
                  <div className="min-w-0 flex-1 basis-[150px]">
                    <p
                      className={`text-[15px] font-medium transition-all duration-200 truncate text-black ${
                        item.cancelled ? 'line-through opacity-45' : ''
                      }`}
                    >
                      {item.name}
                    </p>
                    <p className="font-mono text-[12px] text-black mt-0.5">
                      <span>{item.category}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>{item.cancelled ? 'Marked to cancel' : item.renewalDay}</span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3 sm:gap-4 shrink-0 ml-auto">
                    <span
                      className={`font-mono text-[15px] font-semibold tabular-nums text-black transition-opacity duration-200 ${
                        item.cancelled ? 'opacity-45' : ''
                      }`}
                    >
                      ₹{item.monthlyPrice}
                      <span className="text-[12px] font-normal">/mo</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleItem(item.id)}
                      className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer border ${
                        item.cancelled
                          ? 'bg-white border-black/20 text-black hover:border-black hover:bg-black/[0.04]'
                          : 'bg-black border-black text-white hover:bg-[#1c1c1e]'
                      }`}
                    >
                      {item.cancelled ? 'Keep' : 'Cancel'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-5 border-t border-black/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-5">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-black mb-1">
                Active monthly spend
              </p>
              <p className="font-mono font-bold text-[24px] tracking-[-0.02em] text-black tabular-nums transition-all duration-300">
                ₹{activeSpend.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-black mb-1">
                Monthly savings
              </p>
              <p className="font-mono font-bold text-[24px] tracking-[-0.02em] text-black tabular-nums transition-all duration-300">
                ₹{monthlySavings.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.06em] font-medium text-black mb-1">
                Annualized savings
              </p>
              <p className="font-mono font-bold text-[24px] tracking-[-0.02em] text-black tabular-nums transition-all duration-300">
                ₹{annualSavings.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-5">
          <div
            className={`group reveal reveal-delay-1 flex-1 rounded-[24px] apple-tile p-7 flex flex-col justify-between ${
              gridReveal.visible ? 'is-visible' : ''
            }`}
          >
            <div className="w-10 h-10 rounded-[12px] bg-black text-white flex items-center justify-center mb-5 transition-transform duration-200 group-hover:scale-105">
              <Scissors className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[22px] tracking-[-0.025em] text-black mb-2">
                Cancel-by date and exit plan
              </h3>
              <p className="text-[15px] leading-[1.6] text-black">
                Know the last safe day to leave, with steps for UPI automatic payments, cards, Google Play and the App Store.
              </p>
            </div>
          </div>

          <div
            className={`group reveal reveal-delay-2 flex-1 rounded-[24px] apple-tile p-7 flex flex-col justify-between ${
              gridReveal.visible ? 'is-visible' : ''
            }`}
          >
            <div className="w-10 h-10 rounded-[12px] bg-black text-white flex items-center justify-center mb-5 transition-transform duration-200 group-hover:scale-105">
              <BellRing className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[22px] tracking-[-0.025em] text-black mb-2">
                Early renewal alerts
              </h3>
              <p className="text-[15px] leading-[1.6] text-black">
                Add calendar reminders 7, 3 and 1 days early, in English or Hinglish. Price memory shows what each plan used to cost.
              </p>
            </div>
          </div>

          <div
            className={`group reveal reveal-delay-3 flex-1 rounded-[24px] apple-tile p-7 flex flex-col justify-between ${
              gridReveal.visible ? 'is-visible' : ''
            }`}
          >
            <div className="w-10 h-10 rounded-[12px] bg-black text-white flex items-center justify-center mb-5 transition-transform duration-200 group-hover:scale-105">
              <CreditCard className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display font-bold text-[22px] tracking-[-0.025em] text-black mb-2">
                Proof locker
              </h3>
              <p className="text-[15px] leading-[1.6] text-black">
                Save your cancellation screenshot. If money is still deducted, get a ready complaint draft.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
