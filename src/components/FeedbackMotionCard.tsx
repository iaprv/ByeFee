import { Mail } from 'lucide-react';
import { useEffect, useState } from 'react';
import { MotionCard } from './MotionCard';

const FEEDBACK_EMAIL = 'byefee.in@gmail.com';
const MAILTO_HREF = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('How to improve ByeFee')}`;

interface FeedbackMotionCardProps {
  /** Renders inline (e.g. centered on small screens) instead of fixed under the top-right ThemeToggle. */
  inline?: boolean;
}

export function FeedbackMotionCard({ inline = false }: FeedbackMotionCardProps) {
  const [scrolledDown, setScrolledDown] = useState(false);

  useEffect(() => {
    if (inline) {
      setScrolledDown(false);
      return;
    }
    let rafId: number | null = null;
    const update = () => {
      rafId = null;
      const next = window.scrollY > 220;
      setScrolledDown((prev) => (prev === next ? prev : next));
    };
    const onScroll = () => {
      if (rafId === null) rafId = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [inline]);

  const handleOpenMail = () => {
    window.location.href = MAILTO_HREF;
  };

  const tearPosition = 0.74;

  const ticket = (
    <MotionCard
      cornerRadius={20}
      disableMotion
      style={{
        fill: 'rgba(220, 14, 24, 0.78)',
        foreground: '#ffffff',
        sheen: 0.35,
        shadowOpacity: 0.14,
        notchRadius: 7,
        notchPosition: tearPosition,
        backgroundImage:
          'linear-gradient(150deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.14) 100%)',
        backdropFilter: 'blur(22px) saturate(165%)',
        border: '1px solid rgba(255, 255, 255, 0.32)',
        innerHighlight: 'inset 0 1px 0 rgba(255, 255, 255, 0.45)',
      }}
      onAction={handleOpenMail}
      ariaLabel={`Send feedback to ${FEEDBACK_EMAIL}`}
      className={inline ? 'w-[min(268px,100%)] h-[200px]' : 'w-[154px] lg:w-[174px] h-[196px] lg:h-[206px]'}
    >
      <div className="relative flex flex-col w-full h-full">
        {/* Top section: chip, feedback note, signature */}
        <div
          style={{ height: `${tearPosition * 100}%` }}
          className="flex flex-col justify-between p-2.5 lg:p-3 text-left"
        >
          <div className="flex items-center justify-between gap-1.5">
            <span
              style={{
                backgroundColor: 'rgba(255,255,255,0.22)',
                border: '0.5px solid rgba(255,255,255,0.32)',
                color: '#ffffff',
              }}
              className="inline-flex items-center gap-1 rounded-[7px] px-1.5 h-[20px] text-[8.5px] font-semibold uppercase tracking-[0.12em] backdrop-blur-sm"
            >
              <Mail className="w-2.5 h-2.5" aria-hidden="true" />
              Feedback
            </span>
          </div>

          <div className="mt-auto">
            <p
              style={{ color: '#ffffff' }}
              className="font-display text-[14.5px] lg:text-[16px] font-semibold leading-[1.08] tracking-[-0.03em]"
            >
              Help us improve
            </p>
            <p
              style={{ color: 'rgba(255,255,255,0.92)' }}
              className="text-[9.5px] lg:text-[10.5px] leading-[1.3] mt-1"
            >
              Your opinion and suggestions matter a lot. Tell us how to make ByeFee better.
            </p>
            <p
              style={{ color: 'rgba(255,255,255,0.92)' }}
              className="text-[9.5px] lg:text-[10px] font-medium leading-[1.25] mt-1.5"
            >
              Anata no senchō ;)
              <br />
              Apoorv Singh
            </p>
          </div>
        </div>

        {/* Dashed tear line between notches */}
        <div
          aria-hidden="true"
          style={{
            top: `calc(${tearPosition * 100}% - 0.75px)`,
            borderTop: '1.5px dashed rgba(255,255,255,0.5)',
          }}
          className="pointer-events-none absolute left-[12px] right-[12px] h-0"
        />

        {/* Ticket stub: email action */}
        <div className="flex-1 flex flex-col items-start justify-center px-2.5 lg:px-3 text-left">
          <span
            style={{ color: 'rgba(255,255,255,0.82)' }}
            className="text-[7.5px] lg:text-[8px] uppercase tracking-[0.12em] leading-none"
          >
            Write to us
          </span>
          <span
            style={{ color: '#ffffff' }}
            className="font-mono text-[9.5px] lg:text-[10.5px] font-semibold mt-0.5 truncate max-w-full"
          >
            {FEEDBACK_EMAIL}
          </span>
        </div>
      </div>
    </MotionCard>
  );

  if (inline) {
    return (
      <div className="sm:hidden flex justify-center px-5 pb-10">
        {ticket}
      </div>
    );
  }

  return (
    <div
      aria-hidden={scrolledDown}
      className={`hidden sm:block fixed top-[104px] lg:top-[116px] right-3 sm:right-6 z-[55] transition-opacity duration-200 ${
        scrolledDown ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {ticket}
    </div>
  );
}
