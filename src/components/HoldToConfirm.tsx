// Ported & adapted from SwiftUI HoldToConfirm.swift (SwiftPieces)
// Copyright (c) 2026 Saivion Hayes
//
// Permission is hereby granted, free of charge, to any person obtaining a copy
// of this software and associated documentation files (the "Software"), to deal
// in the Software without restriction, including without limitation the rights
// to use, copy, modify, merge, publish, and distribute the Software as part of
// an application, website, or product, subject to the following conditions:
//
// The above copyright notice and this permission notice shall be included in all
// copies or substantial portions of the Software.
//
// Commons Clause Restriction
//
// You may use this Software, including for any commercial purpose, so long as
// you do not sell, sublicense, or redistribute the components themselves, whether
// alone, in a bundle, or as a ported version.
//
// THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
// IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
// FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
// AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
// LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
// OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
// SOFTWARE.

import { Check, Trash2 } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export type HoldToConfirmPhase = 'idle' | 'holding' | 'committed' | 'cancelled' | 'disabled';

export interface HoldToConfirmStyle {
  label?: string;
  fill?: string;
  ink?: string;
  committedFill?: string;
  height?: number;
  milestones?: boolean;
}

export interface HoldToConfirmProps {
  title: string;
  committedTitle?: string;
  duration?: number;
  disabled?: boolean;
  /** Delay (ms) after the visual commit seal & check bubble bloom before invoking onConfirm. Default 0. */
  confirmDelayMs?: number;
  icon?: React.ReactNode;
  style?: HoldToConfirmStyle;
  onConfirm: () => void | Promise<void>;
  className?: string;
  ariaLabel?: string;
}

const DEFAULT_FILL = '#ff0000';
const DEFAULT_INK = '#ffffff';
const BEAT_MS = 60;
const RESET_AFTER_MS = 1400;
const BOUND_FORGIVENESS = 16;

// Critically damped / zero-bounce spring approximation for the drain return.
function dampedDrainLevel(from: number, speed: number, t: number, duration = 0.5): number {
  if (from <= 0) return 0;
  const omega = (2 * Math.PI) / duration;
  const cap = omega * 1.5 * from;
  const v0 = Math.min(Math.max(speed, -cap), cap);
  // Under-free critically damped response: x(t) = (from + (v0 + omega*from)*t) * e^(-omega*t)
  const raw = (from + (v0 + omega * from) * t) * Math.exp(-omega * t);
  return Math.max(raw, 0);
}

function dampedDrainVelocity(from: number, speed: number, t: number, duration = 0.5): number {
  if (from <= 0) return 0;
  const omega = (2 * Math.PI) / duration;
  const cap = omega * 1.5 * from;
  const v0 = Math.min(Math.max(speed, -cap), cap);
  const c2 = v0 + omega * from;
  return (c2 - omega * (from + c2 * t)) * Math.exp(-omega * t);
}

export function HoldToConfirm({
  title,
  committedTitle = 'Deleted',
  duration = 1.15,
  disabled = false,
  confirmDelayMs = 0,
  icon,
  style,
  onConfirm,
  className = '',
  ariaLabel,
}: HoldToConfirmProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const height = Math.max(style?.height ?? 44, 44);
  const puck = height - 12;
  const inset = (height - puck) / 2;
  const fill = style?.fill ?? DEFAULT_FILL;
  const ink = style?.ink ?? DEFAULT_INK;
  const committedFill = style?.committedFill ?? fill;
  const restInk = style?.label ?? (isDark ? '#fafafa' : '#0a0a0a');
  const showMilestones = style?.milestones ?? false;

  const [reduceMotion, setReduceMotion] = useState(false);
  const [phase, setPhase] = useState<HoldToConfirmPhase>('idle');
  const [level, setLevel] = useState(0);
  const [well, setWell] = useState(0);
  const [passed, setPassed] = useState(0);
  const [sealed, setSealed] = useState(false);
  const [fillOpacity, setFillOpacity] = useState(1);
  const [checkOut, setCheckOut] = useState(false);
  const [checkPresent, setCheckPresent] = useState(false);
  const [popTick, setPopTick] = useState(0);
  const [capsuleWidth, setCapsuleWidth] = useState(180);

  const capsuleRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const phaseRef = useRef<HoldToConfirmPhase>('idle');
  const holdStartRef = useRef<number | null>(null);
  const drainRef = useRef<{ start: number; from: number; speed: number } | null>(null);
  const levelRef = useRef(0);
  const cycleRef = useRef(0);
  const touchSpentRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const onConfirmRef = useRef(onConfirm);
  onConfirmRef.current = onConfirm;

  const holdDuration = Math.max(reduceMotion ? duration * 0.5 : duration, 0.25);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  useEffect(() => {
    const el = capsuleRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.offsetWidth || el.getBoundingClientRect().width;
      if (w > 0) setCapsuleWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [title, committedTitle, height]);

  const clearScheduled = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => clearScheduled, [clearScheduled]);

  const setPhaseSync = (next: HoldToConfirmPhase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  const resetToIdle = useCallback(
    (confirmedCycle: number) => {
      setCheckOut(false);
      setPhaseSync('idle');
      setFillOpacity(0);

      const tRemove = window.setTimeout(() => {
        if (cycleRef.current !== confirmedCycle) return;
        setCheckPresent(false);
        setSealed(false);
        setWell(0);
        setPassed(0);
        levelRef.current = 0;
        setLevel(0);
        setFillOpacity(1);
      }, reduceMotion ? 220 : 520);
      timersRef.current.push(tRemove);
    },
    [reduceMotion]
  );

  const commit = useCallback(() => {
    clearScheduled();
    const myCycle = ++cycleRef.current;
    holdStartRef.current = null;
    drainRef.current = null;
    levelRef.current = 1;
    setLevel(1);
    setWell(1);
    setSealed(true);
    setFillOpacity(1);
    setPassed(3);
    setPhaseSync('committed');
    setPopTick((n) => n + 1);

    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(14);
      } catch {
        // Ignore vibrate errors on unsupported browsers
      }
    }

    const tBloom = window.setTimeout(() => {
      if (cycleRef.current !== myCycle) return;
      setCheckPresent(true);
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = null;
        if (cycleRef.current !== myCycle) return;
        setCheckOut(true);
      });
    }, BEAT_MS);
    timersRef.current.push(tBloom);

    const tAction = window.setTimeout(() => {
      if (cycleRef.current !== myCycle) return;
      void onConfirmRef.current();
    }, confirmDelayMs);
    timersRef.current.push(tAction);

    const tReset = window.setTimeout(() => {
      if (cycleRef.current !== myCycle) return;
      resetToIdle(myCycle);
    }, Math.max(RESET_AFTER_MS, confirmDelayMs + 250));
    timersRef.current.push(tReset);
  }, [clearScheduled, confirmDelayMs, resetToIdle]);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);

    const step = (now: number) => {
      if (phaseRef.current === 'holding' && holdStartRef.current !== null) {
        const elapsed = Math.max((now - holdStartRef.current) / 1000, 0);
        const held = Math.min(elapsed / holdDuration, 1);
        let nextLevel = held;

        if (drainRef.current) {
          const dElapsed = Math.max((now - drainRef.current.start) / 1000, 0);
          const drained = dampedDrainLevel(
            drainRef.current.from,
            drainRef.current.speed,
            dElapsed,
            reduceMotion ? 0.25 : 0.5
          );
          if (drained > nextLevel) {
            nextLevel = drained;
          } else {
            drainRef.current = null;
          }
        }

        levelRef.current = nextLevel;
        setLevel(nextLevel);

        const q = Math.min(Math.floor(held * 4), 3);
        setPassed((prev) => (q > prev ? q : prev));

        if (held >= 1) {
          commit();
          return;
        }
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      if (drainRef.current) {
        const dElapsed = Math.max((now - drainRef.current.start) / 1000, 0);
        const dur = reduceMotion ? 0.25 : 0.5;
        const nextLevel = dampedDrainLevel(drainRef.current.from, drainRef.current.speed, dElapsed, dur);
        levelRef.current = nextLevel;
        setLevel(nextLevel);

        if (nextLevel <= 0.004 || dElapsed > dur * 1.4) {
          drainRef.current = null;
          levelRef.current = 0;
          setLevel(0);
          setPassed(0);
          setWell(0);
          if (phaseRef.current === 'cancelled') {
            setPhaseSync('idle');
          }
          rafRef.current = null;
          return;
        }
        rafRef.current = window.requestAnimationFrame(step);
        return;
      }

      rafRef.current = null;
    };

    rafRef.current = window.requestAnimationFrame(step);
  }, [commit, holdDuration, reduceMotion]);

  const begin = useCallback(() => {
    if (disabled || phaseRef.current === 'committed') return;
    clearScheduled();
    cycleRef.current += 1;

    if (sealed) {
      setSealed(false);
      setFillOpacity(1);
      setCheckOut(false);
      setCheckPresent(false);
      levelRef.current = 0;
      setLevel(0);
      setPassed(0);
    }

    holdStartRef.current = performance.now();
    setWell(1);
    setPhaseSync('holding');
    startLoop();
  }, [clearScheduled, disabled, sealed, startLoop]);

  const cancel = useCallback(() => {
    if (phaseRef.current !== 'holding') return;
    const now = performance.now();
    const elapsed = holdStartRef.current !== null ? Math.max((now - holdStartRef.current) / 1000, 0) : 0;
    let from = Math.min(elapsed / holdDuration, 1);
    let speed = 1 / holdDuration;

    if (drainRef.current) {
      const dElapsed = Math.max((now - drainRef.current.start) / 1000, 0);
      const dur = reduceMotion ? 0.25 : 0.5;
      const dLevel = dampedDrainLevel(drainRef.current.from, drainRef.current.speed, dElapsed, dur);
      if (dLevel > from) {
        from = dLevel;
        speed = dampedDrainVelocity(drainRef.current.from, drainRef.current.speed, dElapsed, dur);
      }
    }

    holdStartRef.current = null;
    drainRef.current = { start: now, from, speed };
    setPhaseSync('cancelled');
    startLoop();
  }, [holdDuration, reduceMotion, startLoop]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    touchSpentRef.current = true;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture issues
    }
    if (phaseRef.current === 'idle' || phaseRef.current === 'cancelled') {
      begin();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId || phaseRef.current !== 'holding') return;
    const rect = capsuleRef.current?.getBoundingClientRect();
    if (!rect) return;
    const inside =
      e.clientX >= rect.left - BOUND_FORGIVENESS &&
      e.clientX <= rect.right + BOUND_FORGIVENESS &&
      e.clientY >= rect.top - BOUND_FORGIVENESS &&
      e.clientY <= rect.bottom + BOUND_FORGIVENESS;
    if (!inside) cancel();
  };

  const endPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== null && pointerIdRef.current !== e.pointerId) return;
    pointerIdRef.current = null;
    touchSpentRef.current = false;
    if (phaseRef.current === 'holding') cancel();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled || phaseRef.current === 'committed') return;
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
      e.preventDefault();
      begin();
    }
  };

  const handleKeyUp = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (phaseRef.current === 'holding') cancel();
    }
  };

  const isHolding = phase === 'holding';
  const isCommitted = phase === 'committed';
  const shownTitle = isCommitted ? committedTitle : title;
  const activeFill = sealed ? committedFill : fill;
  const activeWell = reduceMotion ? (isHolding || isCommitted ? 1 : 0) : well;

  // Channel shape math matching HoldToConfirm.Channel in SwiftUI
  const chHeight = puck + (height - puck) * activeWell;
  const chScale = chHeight / height;
  const chCenter = height / 2;
  const chWidth = (height + Math.max(capsuleWidth - height, 0) * Math.min(Math.max(level, 0), 1)) * chScale;
  const chLeft = chCenter - chHeight / 2;
  const chTop = (height - chHeight) / 2;
  const chRadius = chHeight * (0.5 - 0.08 * Math.min(Math.max(activeWell, 0), 1));
  const clipInsetRight = Math.max(capsuleWidth - (chLeft + chWidth), 0);
  const clipInsetTop = Math.max(chTop, 0);
  const clipInsetBottom = Math.max(height - (chTop + chHeight), 0);
  const clipInsetLeft = Math.max(chLeft, 0);

  // Outer squircle corner radius (42% of short side when elongated)
  const stretch = Math.min(Math.max((capsuleWidth / height - 1) / 0.5, 0), 1);
  const capsuleRadius = height * (0.5 - 0.08 * stretch);

  const glassBackground = isDark
    ? 'linear-gradient(155deg, rgba(255,255,255,0.13) 0%, rgba(255,255,255,0.04) 55%, rgba(255,255,255,0.08) 100%)'
    : 'linear-gradient(155deg, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.62) 60%, rgba(255,255,255,0.78) 100%)';

  const renderedIcon =
    icon ?? (
      <Trash2
        style={{ width: puck * 0.44, height: puck * 0.44, color: ink }}
        aria-hidden="true"
      />
    );

  const scaleTransform = isHolding && !reduceMotion ? 'scale(0.98)' : 'scale(1)';

  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel ?? title}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onContextMenu={(e) => e.preventDefault()}
      style={{
        transform: scaleTransform,
        transition: reduceMotion
          ? 'opacity 180ms ease'
          : isHolding
            ? 'transform 140ms cubic-bezier(0.2, 0, 0, 1)'
            : 'transform 420ms cubic-bezier(0.22, 1.38, 0.36, 1)',
        opacity: disabled ? 0.5 : 1,
        filter: disabled ? 'grayscale(1)' : 'none',
        touchAction: 'none',
      }}
      className={`inline-flex items-center select-none cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
        disabled ? 'pointer-events-none' : ''
      } ${className}`}
    >
      {/* Keyframe-like subtle pop on commit */}
      <div
        key={popTick}
        className={`inline-flex items-center ${popTick > 0 && !reduceMotion ? 'htc-pop' : ''}`}
      >
        {/* Main liquid glass capsule */}
        <div
          ref={capsuleRef}
          style={{
            height: `${height}px`,
            borderRadius: `${capsuleRadius}px`,
            backgroundImage: glassBackground,
            backgroundColor: isDark ? 'rgba(28, 28, 32, 0.72)' : 'rgba(255, 255, 255, 0.78)',
            border: isDark ? '0.5px solid rgba(255, 255, 255, 0.16)' : '0.5px solid rgba(0, 0, 0, 0.11)',
            boxShadow: isDark
              ? 'inset 0 1px 0 rgba(255,255,255,0.18), 0 8px 22px rgba(0,0,0,0.4)'
              : 'inset 0 1px 0 rgba(255,255,255,0.92), 0 6px 18px rgba(0,0,0,0.08)',
            backdropFilter: 'blur(16px) saturate(150%)',
            WebkitBackdropFilter: 'blur(16px) saturate(150%)',
          }}
          className="relative z-10 inline-flex items-center overflow-hidden min-w-[164px]"
        >
          {/* Base layer: title + milestone dots on clear glass */}
          {showMilestones && (
            <div
              aria-hidden="true"
              style={{
                opacity: isCommitted ? 0 : 1,
                transition: 'opacity 180ms ease',
              }}
              className="pointer-events-none absolute inset-0"
            >
              {[1, 2, 3].map((i) => (
                <span
                  key={i}
                  style={{
                    left: `${height + (capsuleWidth - height) * (i / 4)}px`,
                    bottom: '6px',
                    width: '4px',
                    height: '4px',
                    marginLeft: '-2px',
                    backgroundColor: restInk,
                    opacity: 0.28,
                  }}
                  className="absolute rounded-full"
                />
              ))}
            </div>
          )}

          <div
            style={{
              paddingLeft: `${puck + inset + 8}px`,
              paddingRight: `${Math.max(height * 0.42, 16)}px`,
              color: restInk,
            }}
            className="relative z-0 flex items-center justify-center w-full text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap"
          >
            <span
              key={shownTitle}
              style={{
                transition: 'opacity 200ms ease',
              }}
            >
              {shownTitle}
            </span>
          </div>

          {/* Leading circular puck (stays underneath fill so confirmed fade reveals it cleanly) */}
          <div
            aria-hidden="true"
            style={{
              left: `${inset}px`,
              width: `${puck}px`,
              height: `${puck}px`,
              backgroundColor: fill,
            }}
            className="pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full flex items-center justify-center"
          >
            {renderedIcon}
          </div>

          {/* Liquid sweeping fill + inverted copy clipped strictly inside the channel */}
          <div
            aria-hidden="true"
            style={{
              opacity: fillOpacity * (reduceMotion ? (isHolding || isCommitted ? 1 : 0) : 1),
              clipPath: `inset(${clipInsetTop.toFixed(1)}px ${clipInsetRight.toFixed(1)}px ${clipInsetBottom.toFixed(1)}px ${clipInsetLeft.toFixed(1)}px round ${chRadius.toFixed(1)}px)`,
              transition:
                fillOpacity === 0
                  ? 'opacity 300ms cubic-bezier(0.2, 0.8, 0.2, 1)'
                  : reduceMotion
                    ? 'opacity 180ms ease'
                    : 'none',
            }}
            className="pointer-events-none absolute inset-0"
          >
            <div
              style={{ backgroundColor: activeFill }}
              className="absolute inset-0"
            />

            {/* Inverted milestone dots that swell as the fill passes them */}
            {showMilestones && (
              <div
                style={{
                  opacity: sealed ? 0 : 1,
                  transition: 'opacity 180ms ease',
                }}
                className="absolute inset-0"
              >
                {[1, 2, 3].map((i) => {
                  const isOn = passed >= i && level >= i / 4;
                  return (
                    <span
                      key={i}
                      style={{
                        left: `${height + (capsuleWidth - height) * (i / 4)}px`,
                        bottom: '6px',
                        width: '4px',
                        height: '4px',
                        marginLeft: '-2px',
                        backgroundColor: ink,
                        opacity: 0.65,
                        transform: isOn && !reduceMotion ? 'scale(1.6)' : 'scale(1)',
                        transition: reduceMotion
                          ? 'none'
                          : 'transform 380ms cubic-bezier(0.22, 1.38, 0.36, 1)',
                      }}
                      className="absolute rounded-full"
                    />
                  );
                })}
              </div>
            )}

            {/* Inverted label */}
            <div
              style={{
                paddingLeft: `${puck + inset + 8}px`,
                paddingRight: `${Math.max(height * 0.42, 16)}px`,
                color: ink,
              }}
              className="relative z-10 flex items-center justify-center w-full h-full text-[13px] font-medium tracking-[-0.01em] whitespace-nowrap"
            >
              <span>{shownTitle}</span>
            </div>

            {/* Inverted icon inside leading puck */}
            <div
              style={{
                left: `${inset}px`,
                width: `${puck}px`,
                height: `${puck}px`,
              }}
              className="absolute top-1/2 -translate-y-1/2 rounded-full flex items-center justify-center z-10"
            >
              {renderedIcon}
            </div>
          </div>
        </div>

        {/* Liquid check bubble budding out of the right end upon commit */}
        <div
          aria-hidden="true"
          style={{
            width: checkOut ? `${height + 4}px` : '0px',
            height: `${height}px`,
            transition: reduceMotion
              ? 'width 200ms ease'
              : checkOut
                ? 'width 560ms cubic-bezier(0.22, 1.22, 0.36, 1)'
                : 'width 460ms cubic-bezier(0.4, 0, 0.2, 1)',
          }}
          className="relative shrink-0 overflow-visible"
        >
          {checkPresent && (
            <>
              {/* Subtle liquid neck joining capsule and bubble */}
              {!reduceMotion && (
                <span
                  style={{
                    left: '-4px',
                    top: '50%',
                    width: '12px',
                    height: `${height * 0.56}px`,
                    backgroundColor: committedFill,
                    opacity: checkOut ? 0.9 : 0,
                    transform: `translateY(-50%) scaleX(${checkOut ? 1 : 0.2})`,
                    transition: 'opacity 320ms ease, transform 420ms cubic-bezier(0.22, 1.2, 0.36, 1)',
                  }}
                  className="pointer-events-none absolute rounded-full"
                />
              )}
              <span
                style={{
                  right: 0,
                  width: `${height}px`,
                  height: `${height}px`,
                  backgroundColor: committedFill,
                  boxShadow: isDark
                    ? '0 8px 20px rgba(255,0,0,0.32)'
                    : '0 6px 16px rgba(255,0,0,0.24)',
                  transform: checkOut ? 'translateX(0) scale(1)' : 'translateX(-14px) scale(0.72)',
                  opacity: checkOut ? 1 : 0,
                  transition: reduceMotion
                    ? 'opacity 200ms ease, transform 200ms ease'
                    : checkOut
                      ? 'transform 560ms cubic-bezier(0.22, 1.22, 0.36, 1), opacity 180ms ease'
                      : 'transform 440ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease',
                }}
                className="absolute top-0 rounded-full flex items-center justify-center"
              >
                <Check
                  style={{
                    width: `${height * 0.38}px`,
                    height: `${height * 0.38}px`,
                    color: ink,
                    filter: checkOut ? 'blur(0px)' : 'blur(4px)',
                    opacity: checkOut ? 1 : 0,
                    transition: checkOut
                      ? 'opacity 280ms ease 90ms, filter 280ms ease 90ms'
                      : 'opacity 140ms ease, filter 140ms ease',
                  }}
                  strokeWidth={2.4}
                />
              </span>
            </>
          )}
        </div>
      </div>

      <style>{`
        @keyframes htcPop {
          0% { transform: scale(1); }
          18% { transform: scale(0.992); }
          45% { transform: scale(1.022); }
          100% { transform: scale(1); }
        }
        .htc-pop {
          animation: htcPop 560ms cubic-bezier(0.22, 1.48, 0.36, 1) forwards;
        }
      `}</style>
    </div>
  );
}
