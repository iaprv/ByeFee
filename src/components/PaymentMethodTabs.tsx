import { GUIDE_PAY_METHODS, type GuidePayMethod } from '../data/guides';
import { getPaymentRailLabel } from '../types';
import { GlassSegments } from './GlassSegments';

interface PaymentMethodTabsProps {
  value: GuidePayMethod;
  onChange: (method: GuidePayMethod) => void;
  className?: string;
}

export function PaymentMethodTabs({ value, onChange, className = '' }: PaymentMethodTabsProps) {
  const activeIdx = Math.max(0, GUIDE_PAY_METHODS.indexOf(value));

  return (
    <div className={className}>
      {/* On small phones and narrow tablets, show all payment options in a crisp grid so nothing clips. */}
      <div
        role="tablist"
        aria-label="How you pay"
        className="grid grid-cols-2 sm:grid-cols-3 gap-2 lg:hidden"
      >
        {GUIDE_PAY_METHODS.map((opt) => {
          const active = value === opt;
          return (
            <button
              key={opt}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onChange(opt)}
              className={`min-h-[42px] rounded-[12px] px-3 py-2 text-[12.5px] font-medium text-center leading-tight cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                active
                  ? 'liquid-glass-cta text-white'
                  : 'liquid-glass-btn-subtle text-black'
              }`}
            >
              {getPaymentRailLabel(opt)}
            </button>
          );
        })}
      </div>

      {/* On desktop, show the animated segmented control with horizontal scroll safety. */}
      <div className="hidden lg:block overflow-x-auto pb-1">
        <GlassSegments
          variant="ink"
          sounds
          ariaLabel="How you pay"
          items={GUIDE_PAY_METHODS.map((opt) => ({ key: opt, label: getPaymentRailLabel(opt) }))}
          activeIndex={activeIdx}
          onSelect={(idx) => onChange(GUIDE_PAY_METHODS[idx])}
        />
      </div>
    </div>
  );
}
