import { useReveal } from '../hooks/useReveal';
import { PaymentCalendarCard } from './PaymentCalendarCard';

interface CalendarSectionProps {
  onAdd: (initialName?: string) => void;
}

export function CalendarSection({ onAdd }: CalendarSectionProps) {
  const cardReveal = useReveal();

  return (
    <section
      id="calendar"
      className="relative max-w-[1600px] mx-auto px-6 sm:px-10 lg:px-16 xl:px-24 py-16 lg:py-24 border-t border-black/[0.08] scroll-mt-24"
    >
      <div className="max-w-2xl mb-10 lg:mb-12">
        <p className="inline-flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.08em] text-black mb-2.5">
          <span className="accent-blue-dot" aria-hidden="true" />
          <span>Calendar</span>
        </p>
        <h2 className="font-display font-bold text-[clamp(2rem,3.5vw,3rem)] leading-[1.06] tracking-[-0.035em] text-black text-balance mb-3">
          See when money leaves
        </h2>
        <p className="text-[16px] leading-[1.6] text-black">
          Every renewal and free trial end date from your list, mapped day by day. Add them to your phone calendar for alerts.
        </p>
      </div>

      <div
        ref={cardReveal.ref}
        className={`reveal max-w-4xl ${cardReveal.visible ? 'is-visible' : ''}`}
      >
        <PaymentCalendarCard onAdd={onAdd} />
      </div>
    </section>
  );
}
