import { ShieldCheck } from 'lucide-react';
import { lazy, Suspense } from 'react';
import { ButtonWithIcon } from '@/components/ui/button-witn-icon';
import { HowItWorksSection } from '../components/HowItWorksSection';
import { CalendarSection } from '../components/CalendarSection';
import { PricingSection } from '../components/PricingSection';

const WalletHero = lazy(() =>
  import('../components/WalletHero').then((m) => ({ default: m.WalletHero }))
);

interface HomePageProps {
  onAdd: (initialName?: string) => void;
}

const APP_DISCLAIMER_NAMES = ['Netflix', 'Spotify', 'Prime Video', 'JioHotstar', 'YouTube'];

export function HomePage({ onAdd }: HomePageProps) {
  return (
    <>
      <section
        id="home"
        className="max-w-[1600px] mx-auto px-5 sm:px-10 lg:px-16 xl:px-24 pt-8 sm:pt-14 lg:pt-16 pb-8 sm:pb-10 min-h-[calc(100dvh-76px)] flex flex-col justify-between gap-10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 sm:gap-10 lg:gap-8 my-auto">
          <div className="hero-copy lg:col-span-6 xl:col-span-6 flex flex-col items-start">
            <div className="hero-enter hero-enter-1 inline-flex items-center gap-2 sm:gap-2.5 mb-5 sm:mb-6 text-[12px] sm:text-[13px] font-medium text-black">
              <ShieldCheck className="w-4 h-4 shrink-0 accent-blue-icon" aria-hidden="true" />
              <span>No bank login · No UPI PIN · No SMS reading</span>
            </div>

            <h1 className="hero-enter hero-enter-2 font-display font-bold text-[clamp(2.35rem,5.4vw,4.75rem)] leading-[1.02] tracking-[-0.045em] text-black text-balance mb-5 sm:mb-6 max-w-[13ch]">
              Cancel smarter, save faster
            </h1>

            <p className="hero-enter hero-enter-3 font-body text-[clamp(1rem,1.4vw,1.1875rem)] leading-[1.52] tracking-[-0.015em] text-black max-w-[44ch] mb-7 sm:mb-8">
              Add your subscriptions and free trials, see the last safe day to cancel, and leave before you are charged with ByeFee.
            </p>

            <ButtonWithIcon
              label="Get Started Now"
              onClick={() => onAdd('')}
              size="lg"
              icon="arrow"
              className="hero-enter hero-enter-4"
            />
          </div>

          <div className="lg:col-span-6 xl:col-span-6 flex items-center justify-center lg:justify-end">
            <Suspense
              fallback={
                <div
                  aria-hidden="true"
                  className="w-full max-w-[520px] h-[340px] sm:h-[420px] rounded-[28px] bg-black/[0.03]"
                />
              }
            >
              <WalletHero onAdd={onAdd} />
            </Suspense>
          </div>
        </div>

        <div className="hero-logos w-full pt-8 sm:pt-10 pb-4 sm:pb-6 border-t border-black/[0.08]">
          <div className="hero-enter hero-enter-4">
            <p className="text-center text-[12px] sm:text-[13px] font-medium text-black mb-6 sm:mb-7 px-2">
              Track plans from the apps you use. ByeFee is not affiliated with them.
            </p>
            <ul className="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 lg:gap-x-14 xl:gap-x-24 gap-y-4 sm:gap-y-5 font-display font-bold text-[16px] sm:text-[18px] tracking-[-0.02em] text-black">
              {APP_DISCLAIMER_NAMES.map((brand) => (
                <li
                  key={brand}
                  className="transition-all duration-200 hover:-translate-y-0.5 hover:opacity-65 cursor-default"
                >
                  {brand}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <HowItWorksSection />
      <CalendarSection onAdd={onAdd} />
      <PricingSection onStart={() => onAdd('')} />
    </>
  );
}
