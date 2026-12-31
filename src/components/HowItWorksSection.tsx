import { useReveal } from '../hooks/useReveal';

const STEPS = [
  {
    number: '01.',
    title: 'Add it by hand',
    description:
      'Pick an app or type any name, with the price and date. No bank login, card number or UPI PIN needed.',
  },
  {
    number: '02.',
    title: 'See your billing calendar',
    description:
      'Your dashboard puts the soonest payment first and shows the last day to cancel.',
  },
  {
    number: '03.',
    title: 'Cancel and keep proof',
    description:
      'Follow the steps to cancel, mark it done and save your proof. Your savings jar grows.',
  },
];

const TRUST_PILLARS = [
  {
    title: 'Your money stays yours',
    text: 'ByeFee never asks for a bank login, card number, UPI PIN or OTP.',
  },
  {
    title: 'Your data stays with you',
    text: 'Everything saves automatically in your browser. Sign in to sync across devices, or delete your data anytime.',
  },
  {
    title: 'Honest about limits',
    text: 'ByeFee reminds and guides you. You stay in control of every cancellation.',
  },
];

export function HowItWorksSection() {
  const topReveal = useReveal();
  const pillarsReveal = useReveal();

  return (
    <section
      id="company"
      className="relative max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 py-16 lg:py-24 border-t border-black/[0.08] scroll-mt-24"
    >
      <div
        ref={topReveal.ref}
        className={`liquid-glass-card p-6 sm:p-8 lg:p-10 mb-6 reveal ${
          topReveal.visible ? 'is-visible' : ''
        }`}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          <div className="lg:col-span-5">
            <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-black mb-2.5">
              <span className="accent-blue-dot" aria-hidden="true" />
              <span>How ByeFee works</span>
            </p>
            <h2 className="font-display font-bold text-[clamp(2rem,3.5vw,3rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-3">
              Built to give you back clarity and cash
            </h2>
            <p className="text-[16px] leading-[1.6] text-black max-w-[42ch]">
              Subscription billing is designed to be easy to start and exhausting to stop. ByeFee balances the ledger with transparent tracking and effortless exits.
            </p>
          </div>

          <div className="lg:col-span-7 divide-y divide-black/[0.08]">
            {STEPS.map((step, idx) => (
              <div
                key={step.number}
                className="py-5 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-2 sm:gap-6"
              >
                <span
                  className={`font-display font-bold text-[15px] tabular-nums shrink-0 w-10 ${
                    idx === 1 ? 'accent-yellow-icon' : 'accent-blue-icon'
                  }`}
                >
                  {step.number}
                </span>
                <div>
                  <h3 className="font-display font-bold text-[20px] tracking-[-0.02em] text-black mb-1">
                    {step.title}
                  </h3>
                  <p className="text-[15px] leading-[1.6] text-black max-w-[54ch]">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div ref={pillarsReveal.ref} className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {TRUST_PILLARS.map((item, idx) => (
          <div
            key={item.title}
            className={`liquid-glass-card p-6 reveal reveal-delay-${idx + 1} ${
              pillarsReveal.visible ? 'is-visible' : ''
            }`}
          >
            <h3 className="font-display font-bold text-[18px] tracking-[-0.02em] text-black mb-1.5">
              {item.title}
            </h3>
            <p className="text-[15px] leading-[1.6] text-black">{item.text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
