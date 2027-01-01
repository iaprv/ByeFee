const STEPS = [
  {
    num: '1',
    title: 'Add your plans',
    body: 'Pick an app or free trial, type the amount, and choose the next payment date. No bank login, OTP, or card details ever needed.',
  },
  {
    num: '2',
    title: 'Watch the next 5 days',
    body: 'Check the calendar pill at the top left anytime. The little flip card right under it tells you if any payment is due in the next 5 days.',
  },
  {
    num: '3',
    title: 'Cancel before you get charged',
    body: 'Decide if you want to keep a plan or stop it. Follow our easy cancel guides for UPI, cards, Google Play, or Apple to turn it off in a minute.',
  },
];

export function HowToUseSection() {
  return (
    <section
      id="how-to-use"
      className="relative max-w-[960px] mx-auto px-5 sm:px-8 py-12 sm:py-16 border-t border-black/10 scroll-mt-24"
    >
      <div className="max-w-2xl mb-8 sm:mb-10 mx-auto text-center">
        <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-black/70 mb-2.5">
          How to use
        </p>
        <h2 className="font-display font-bold text-[clamp(1.85rem,3.5vw,2.75rem)] leading-[1.08] tracking-[-0.035em] text-black text-balance mb-3">
          Three easy steps. Zero guesswork.
        </h2>
        <p className="text-[15.5px] leading-[1.6] text-black/75">
          ByeFee helps you stay ahead of auto-debit payments in plain, simple language.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
        {STEPS.map((step) => (
          <div
            key={step.num}
            className="liquid-glass-card rounded-[20px] p-6 flex flex-col gap-3 text-left"
          >
            <span className="font-mono font-semibold text-[13px] w-8 h-8 rounded-full inline-flex items-center justify-center border border-black/20 text-black tabular-nums">
              {step.num}
            </span>
            <h3 className="font-display font-semibold text-[19px] leading-[1.25] tracking-[-0.02em] text-black">
              {step.title}
            </h3>
            <p className="text-[15px] leading-[1.6] text-black/75">
              {step.body}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[14px] font-medium text-black/80">
        <a href="/guides" className="apple-link hover:text-black">
          Browse cancel guides →
        </a>
        <a href="/faq" className="apple-link hover:text-black">
          Read the FAQ →
        </a>
      </div>
    </section>
  );
}
