import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

const REVEAL_START = 260;
const REVEAL_DURATION = 345;
const PAUSE = 175;
const STRIKE_DURATION = 175;
const STRIKE_START = REVEAL_START + REVEAL_DURATION + PAUSE;
const HOLD_AFTER_STRIKE = 560;
const FADE_OUT_MS = 390;
const TOTAL_ANIM_MS = STRIKE_START + STRIKE_DURATION + HOLD_AFTER_STRIKE;

function clamp(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(value: number): number {
  const x = clamp(value);
  return 1 - Math.pow(1 - x, 3);
}

function easeInOutCubic(value: number): number {
  const x = clamp(value);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

/**
 * Centered intro logo animation that plays once per page load / refresh
 * with a brisk pace and smooth ease-out reveal into the site.
 */
export function LogoIntro() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const [mounted, setMounted] = useState(() => {
    if (typeof window === 'undefined') return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });
  const [fading, setFading] = useState(false);

  const revealGroupRef = useRef<SVGGElement | null>(null);
  const strikeRectRef = useRef<SVGRectElement | null>(null);
  const rafRef = useRef(0);
  const fadeTimerRef = useRef<number | null>(null);
  const doneRef = useRef(false);

  const finishIntro = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    cancelAnimationFrame(rafRef.current);
    setFading(true);
    fadeTimerRef.current = window.setTimeout(() => {
      setMounted(false);
    }, FADE_OUT_MS);
  };

  useEffect(() => {
    if (!mounted) return;

    const render = (elapsed: number) => {
      const revealProgress = easeOutCubic((elapsed - REVEAL_START) / REVEAL_DURATION);
      const scale = 0.94 + 0.06 * revealProgress;
      if (revealGroupRef.current) {
        revealGroupRef.current.setAttribute('opacity', revealProgress.toFixed(3));
        revealGroupRef.current.setAttribute(
          'transform',
          `translate(401 122) scale(${scale.toFixed(4)}) translate(-401 -122)`
        );
      }
      const strikeProgress = easeInOutCubic((elapsed - STRIKE_START) / STRIKE_DURATION);
      if (strikeRectRef.current) {
        strikeRectRef.current.setAttribute('width', (382 * strikeProgress).toFixed(2));
      }
    };

    render(0);

    let startedPlayback = false;
    const kickOff = () => {
      if (startedPlayback || doneRef.current) return;
      startedPlayback = true;
      const started = performance.now();
      const tick = (now: number) => {
        if (doneRef.current) return;
        const elapsed = now - started;
        render(elapsed);
        if (elapsed < TOTAL_ANIM_MS) {
          rafRef.current = requestAnimationFrame(tick);
        } else {
          finishIntro();
        }
      };
      rafRef.current = requestAnimationFrame(tick);
    };

    const loadImg = (src: string) =>
      new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = src;
      });

    const safetyTimer = window.setTimeout(kickOff, 300);
    void Promise.all([
      loadImg('/assets/byefee-intro-base.png'),
      loadImg('/assets/byefee-intro-strike.png'),
    ]).then(() => {
      window.clearTimeout(safetyTimer);
      kickOff();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        finishIntro();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(rafRef.current);
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <div
      role="status"
      aria-label="ByeFee loading"
      onClick={finishIntro}
      style={{
        backgroundColor: isDark ? '#000000' : '#ffffff',
        opacity: fading ? 0 : 1,
        transition: `opacity ${FADE_OUT_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
      }}
      className={`fixed inset-0 z-[200] flex items-center justify-center p-6 cursor-pointer ${
        fading ? 'pointer-events-none' : ''
      }`}
    >
      <div
        style={{
          transform: fading ? 'scale(1.03)' : 'scale(1)',
          transition: `transform ${FADE_OUT_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
        }}
        className="w-[min(200px,50vw)] will-change-transform"
      >
        <svg
          viewBox="0 0 802 244"
          role="img"
          aria-label="byefee"
          style={isDark ? { filter: 'invert(1)' } : undefined}
          className="block w-full h-auto overflow-visible"
        >
          <defs>
            <clipPath id="byefee-intro-strike-clip" clipPathUnits="userSpaceOnUse">
              <rect ref={strikeRectRef} x="412" y="108" width="0" height="26" />
            </clipPath>
          </defs>
          <g
            ref={revealGroupRef}
            opacity="0"
            transform="translate(401 122) scale(0.94) translate(-401 -122)"
          >
            <image
              href="/assets/byefee-intro-base.png"
              x="0"
              y="0"
              width="802"
              height="244"
            />
          </g>
          <image
            href="/assets/byefee-intro-strike.png"
            x="0"
            y="0"
            width="802"
            height="244"
            clipPath="url(#byefee-intro-strike-clip)"
          />
        </svg>
      </div>
    </div>
  );
}
