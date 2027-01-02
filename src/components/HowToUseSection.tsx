const STEPS = [
  {
    num: '1',
    title: 'Add your plans',
    body: 'Tap your app, choose your plan, and say when you last paid.',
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
      className="relative max-w-[960px] mx-auto px-4 sm:px-8 py-9 sm:py-16 border-t border-black/10 scroll-mt-24"
    >
      <div className="max-w-2xl mb-6 sm:mb-10 mx-auto text-center">
        <p className="text-[11px] sm:text-[12px] font-semibold uppercase tracking-[0.08em] text-black/70 mb-2">
          How to use
        </p>
        <h2 className="font-display font-bold text-[clamp(1.45rem,3.5vw,2.75rem)] leading-[1.1] tracking-[-0.03em] text-black text-balance mb-2 sm:mb-3">
          Three easy steps. Zero guesswork.
        </h2>
        <p className="text-[13px] sm:text-[15.5px] leading-[1.55] sm:leading-[1.6] text-black/75">
          ByeFee helps you stay ahead of auto-debit payments in plain, simple language.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-5">
        {STEPS.map((step) => (
          <div
            key={step.num}
            className="liquid-glass-card rounded-[16px] sm:rounded-[20px] p-4 sm:p-6 flex flex-col gap-2 sm:gap-3 text-left"
          >
            <span className="font-mono font-semibold text-[11.5px] sm:text-[13px] w-7 h-7 sm:w-8 sm:h-8 rounded-full inline-flex items-center justify-center border border-black/20 text-black tabular-nums">
              {step.num}
            </span>
            <h3 className="font-display font-semibold text-[16px] sm:text-[19px] leading-[1.25] tracking-[-0.02em] text-black">
              {step.title}
            </h3>
            <p className="text-[13px] sm:text-[15px] leading-[1.55] sm:leading-[1.6] text-black/75">
              {step.body}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[12.5px] sm:text-[14px] font-medium text-black/80">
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
