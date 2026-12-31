import { ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { BYEFEE_FAQS } from '../data/faq';
import { useReveal } from '../hooks/useReveal';

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const listReveal = useReveal();

  return (
    <section
      id="faq"
      className="relative max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 py-16 lg:py-24 border-t border-black/[0.08] scroll-mt-24"
    >
      <div className="max-w-2xl mb-10 lg:mb-12">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-black mb-2.5">
          FAQ
        </p>
        <h2 className="font-display font-bold text-[clamp(2rem,3.5vw,3rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-3">
          Straight answers before you start
        </h2>
        <p className="text-[16px] leading-[1.6] text-black">
          Quick answers on privacy, cancelling, reminders, and your data. Need more? Check{' '}
          <a href="#/guides" className="underline underline-offset-4 hover:opacity-70">
            Guides
          </a>{' '}
          or{' '}
          <a href="#/help" className="underline underline-offset-4 hover:opacity-70">
            Help
          </a>
          .
        </p>
      </div>

      <div
        ref={listReveal.ref}
        className={`reveal liquid-glass-card rounded-[20px] divide-y divide-black/[0.08] max-w-4xl ${
          listReveal.visible ? 'is-visible' : ''
        }`}
      >
        {BYEFEE_FAQS.map((item, idx) => {
          const isOpen = openIndex === idx;
          const panelId = `faq-panel-${idx}`;
          const btnId = `faq-btn-${idx}`;
          return (
            <div key={item.q}>
              <button
                id={btnId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                className="w-full flex items-center justify-between gap-4 px-6 sm:px-8 py-5 text-left cursor-pointer hover:bg-black/[0.02] transition-colors rounded-[inherit] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black"
              >
                <span className="font-display font-semibold text-[16px] sm:text-[18px] leading-[1.35] text-black">
                  {item.q}
                </span>
                <ChevronDown
                  className={`w-5 h-5 shrink-0 text-black transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={btnId}
                  className="px-6 sm:px-8 pb-6 text-[15px] leading-[1.65] text-black max-w-[68ch]"
                >
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
