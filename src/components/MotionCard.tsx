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

import {
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTheme } from '../context/ThemeContext';

export interface MotionCardStyle {
  /** Solid card background fill. */
  fill?: string;
  /** Foreground ink color. */
  foreground?: string;
  /** Fixed-light sheen strength, 0...1. 0 turns it off. */
  sheen?: number;
  /** Shadow strength in light mode; dark mode uses roughly 3x this. */
  shadowOpacity?: number;
  /** Scale while pressed. */
  pressScale?: number;
  /** Radius (px) of the half-circle notches cut out of both side edges. 0 cuts none. */
  notchRadius?: number;
  /** Vertical position of side notches, 0 (top) to 1 (bottom). */
  notchPosition?: number;
  /** Optional layered gradient over fill (e.g. frosted glass sheen). */
  backgroundImage?: string;
  /** Optional CSS backdrop-filter value (e.g. 'blur(22px) saturate(165%)'). */
  backdropFilter?: string;
  /** Optional border shorthand for glass rim highlights. */
  border?: string;
  /** Optional inset box-shadow highlight for glass edges. */
  innerHighlight?: string;
}

export interface MotionCardProps {
  /** Maximum tilt angle in degrees on each axis. */
  maxAngle?: number;
  /** Continuous corner radius in pixels. */
  cornerRadius?: number;
  /** Optional fixed tilt (-1...1 on each axis) overriding ambient drift and pointer tilt. */
  attitude?: { width: number; height: number };
  /** Disables idle drift, hover tilt, and press lean/scale while keeping tap feedback. */
  disableMotion?: boolean;
  /** Visual surface and depth styling. */
  style?: MotionCardStyle;
  /** Optional tap/click handler (runs only on a clean tap < 10px drag). */
  onAction?: () => void;
  /** Optional accessible label when acting as a button or link. */
  ariaLabel?: string;
  /** Extra classes on the outer card wrapper. */
  className?: string;
  children: ReactNode;
}

const DEFAULT_STYLE: Required<MotionCardStyle> = {
  fill: '#ffffff',
  foreground: '#0a0a0a',
  sheen: 0.5,
  shadowOpacity: 0.1,
  pressScale: 0.97,
  notchRadius: 0,
  notchPosition: 0.5,
  backgroundImage: '',
  backdropFilter: '',
  border: '',
  innerHighlight: '',
};

// Gentle idle drift keyframes matching SwiftUI MotionCardExample.
const DRIFT_PATH: readonly { x: number; y: number }[] = [
  { x: -0.45, y: 0.28 },
  { x: 0.42, y: 0.36 },
  { x: -0.28, y: -0.4 },
  { x: 0.38, y: -0.24 },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Smoothly pushes tilt toward +/-1 using rubber-band resistance past 0.7. */
function soften(value: number): number {
  const abs = Math.abs(value);
  if (abs <= 0.7) return value;
  const over = abs - 0.7;
  const limit = 0.3;
  const banded = (1 - 1 / (over / limit + 1)) * limit;
  return (value < 0 ? -1 : 1) * (0.7 + banded);
}

export function MotionCard({
  maxAngle = 10,
  cornerRadius = 26,
  attitude,
  disableMotion = false,
  style: styleProp,
  onAction,
  ariaLabel,
  className = '',
  children,
}: MotionCardProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const cfg = useMemo<Required<MotionCardStyle>>(
    () => ({
      fill: styleProp?.fill ?? DEFAULT_STYLE.fill,
      foreground: styleProp?.foreground ?? DEFAULT_STYLE.foreground,
      sheen: styleProp?.sheen ?? DEFAULT_STYLE.sheen,
      shadowOpacity: styleProp?.shadowOpacity ?? DEFAULT_STYLE.shadowOpacity,
      pressScale: styleProp?.pressScale ?? DEFAULT_STYLE.pressScale,
      notchRadius: Math.max(styleProp?.notchRadius ?? DEFAULT_STYLE.notchRadius, 0),
      notchPosition: clamp(styleProp?.notchPosition ?? DEFAULT_STYLE.notchPosition, 0, 1),
      backgroundImage: styleProp?.backgroundImage ?? '',
      backdropFilter: styleProp?.backdropFilter ?? '',
      border: styleProp?.border ?? '',
      innerHighlight: styleProp?.innerHighlight ?? '',
    }),
    [styleProp]
  );

  const cardRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef<{ x: number; y: number } | null>(null);
  const isHoveringRef = useRef(false);
  const targetTiltRef = useRef<{ x: number; y: number }>({
    x: attitude?.width ?? 0.32,
    y: attitude?.height ?? -0.2,
  });
  const currentTiltRef = useRef<{ x: number; y: number }>({ ...targetTiltRef.current });

  const [reduceMotion, setReduceMotion] = useState(false);
  const [tilt, setTilt] = useState<{ x: number; y: number }>(() => ({ ...targetTiltRef.current }));
  const [pressed, setPressed] = useState(false);
  const [pressAnchor, setPressAnchor] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });

  // Track prefers-reduced-motion live.
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const sync = () => setReduceMotion(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  const motionOff = reduceMotion || disableMotion;

  // Gentle ambient drift path when not hovered and no fixed attitude is supplied.
  useEffect(() => {
    if (motionOff || attitude) return;
    let idx = 0;
    targetTiltRef.current = DRIFT_PATH[0];
    const interval = window.setInterval(() => {
      if (isHoveringRef.current) return;
      idx = (idx + 1) % DRIFT_PATH.length;
      targetTiltRef.current = DRIFT_PATH[idx];
    }, 2400);
    return () => window.clearInterval(interval);
  }, [motionOff, attitude]);

  // Update target when fixed attitude prop changes.
  useEffect(() => {
    if (!attitude) return;
    targetTiltRef.current = { x: attitude.width, y: attitude.height };
  }, [attitude]);

  // Exponential smoothing loop for silky hand-like tilt motion.
  useEffect(() => {
    if (motionOff) {
      currentTiltRef.current = { x: 0, y: 0 };
      setTilt({ x: 0, y: 0 });
      return;
    }

    let rafId = 0;
    const tick = () => {
      const cur = currentTiltRef.current;
      const tgt = targetTiltRef.current;
      const rate = isHoveringRef.current ? 0.16 : 0.032;
      const nx = cur.x + (tgt.x - cur.x) * rate;
      const ny = cur.y + (tgt.y - cur.y) * rate;
      if (Math.abs(nx - cur.x) > 0.0005 || Math.abs(ny - cur.y) > 0.0005) {
        currentTiltRef.current = { x: nx, y: ny };
        setTilt({ x: nx, y: ny });
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [motionOff]);

  const updateAnchorFromPoint = useCallback((clientX: number, clientY: number) => {
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
    setPressAnchor({
      x: 0.5 + (nx - 0.5) * 0.6,
      y: 0.5 + (ny - 0.5) * 0.6,
    });
  }, []);

  const handlePointerEnter = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch' || attitude || motionOff) return;
    isHoveringRef.current = true;
  }, [attitude, motionOff]);

  const handlePointerMove = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerDownRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerDownRef.current.x,
        e.clientY - pointerDownRef.current.y
      );
      const stillTap = dist < 10;
      setPressed((prev) => (prev === stillTap ? prev : stillTap));
    }

    if (e.pointerType === 'touch' || attitude || motionOff) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const rx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ry = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    targetTiltRef.current = { x: soften(rx), y: soften(ry) };
  }, [attitude, motionOff]);

  const handlePointerLeave = useCallback(() => {
    isHoveringRef.current = false;
    pointerDownRef.current = null;
    setPressed(false);
  }, []);

  const handlePointerDown = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointerDownRef.current = { x: e.clientX, y: e.clientY };
    updateAnchorFromPoint(e.clientX, e.clientY);
    setPressed(true);
  }, [updateAnchorFromPoint]);

  const handlePointerUp = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    const start = pointerDownRef.current;
    pointerDownRef.current = null;
    setPressed(false);
    if (!start) return;
    const dist = Math.hypot(e.clientX - start.x, e.clientY - start.y);
    if (dist < 10 && onAction) {
      onAction();
    }
  }, [onAction]);

  const handlePointerCancel = useCallback(() => {
    pointerDownRef.current = null;
    setPressed(false);
  }, []);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onAction) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onAction();
    }
  }, [onAction]);

  const leanX = pressed && !motionOff ? pressAnchor.x - 0.5 : 0;
  const leanY = pressed && !motionOff ? pressAnchor.y - 0.5 : 0;
  const rawX = motionOff ? 0 : tilt.x;
  const rawY = motionOff ? 0 : tilt.y;
  const effX = pressed && !motionOff ? rawX * 0.5 + leanX : rawX;
  const effY = pressed && !motionOff ? rawY * 0.5 + leanY : rawY;
  const magnitude = Math.min(Math.hypot(effX, effY), 1);

  const shadowAlpha = Math.min(cfg.shadowOpacity * (isDark ? 3 : 1), 1);
  const shadowBlur = (pressed && !motionOff ? 8 : 14) + magnitude * 8;
  const shadowX = -effX * 12;
  const shadowY = (pressed && !motionOff ? 4 : 8) + effY * 8;

  // Real half-circle cutouts matching SwiftUI CardShape.subtracting(notches).
  const maskStyle = useMemo<CSSProperties>(() => {
    if (cfg.notchRadius <= 0) return {};
    const yPct = `${cfg.notchPosition * 100}%`;
    const r = cfg.notchRadius;
    const maskVal =
      `radial-gradient(circle ${r}px at 0% ${yPct}, transparent ${r - 0.5}px, black ${r + 0.5}px), ` +
      `radial-gradient(circle ${r}px at 100% ${yPct}, transparent ${r - 0.5}px, black ${r + 0.5}px)`;
    return {
      WebkitMaskImage: maskVal,
      WebkitMaskComposite: 'source-in',
      maskImage: maskVal,
      maskComposite: 'intersect',
    };
  }, [cfg.notchRadius, cfg.notchPosition]);

  const sheenX = (0.5 - effX * 0.5) * 100;
  const sheenY = (0.3 - effY * 0.5) * 100;

  return (
    <div
      ref={cardRef}
      role={onAction ? 'button' : undefined}
      tabIndex={onAction ? 0 : undefined}
      aria-label={ariaLabel}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      style={{
        transform: motionOff
          ? undefined
          : `perspective(600px) rotateX(${(-effY * maxAngle).toFixed(2)}deg) rotateY(${(effX * maxAngle).toFixed(2)}deg) scale(${pressed ? cfg.pressScale : 1})`,
        transformOrigin: motionOff ? undefined : `${pressAnchor.x * 100}% ${pressAnchor.y * 100}%`,
        filter: `drop-shadow(${shadowX.toFixed(1)}px ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px rgba(0, 0, 0, ${shadowAlpha.toFixed(3)}))`,
        transition: motionOff
          ? 'none'
          : pressed
            ? 'transform 140ms cubic-bezier(0.2, 0, 0, 1), filter 140ms ease'
            : 'transform 420ms cubic-bezier(0.22, 1.38, 0.42, 1), filter 320ms ease',
      }}
      className={`select-none ${onAction ? 'cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black' : ''} ${className}`}
    >
      <div
        style={{
          backgroundColor: cfg.fill,
          backgroundImage: cfg.backgroundImage || undefined,
          WebkitBackdropFilter: cfg.backdropFilter || undefined,
          backdropFilter: cfg.backdropFilter || undefined,
          border: cfg.border || undefined,
          boxShadow: cfg.innerHighlight || undefined,
          color: cfg.foreground,
          borderRadius: `${cornerRadius}px`,
          filter:
            pressed && motionOff
              ? isDark
                ? 'brightness(1.08)'
                : 'brightness(0.95)'
              : undefined,
          ...maskStyle,
        }}
        className="relative w-full h-full overflow-hidden font-medium"
      >
        {children}

        {/* Fixed-light soft sheen + far-side subtle shade tracking the card's tilt */}
        {cfg.sheen > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                `radial-gradient(circle 220px at ${sheenX}% ${sheenY}%, rgba(255,255,255,${(cfg.sheen * (0.35 + magnitude * 0.4)).toFixed(3)}), transparent 75%)`,
              mixBlendMode: 'soft-light',
            }}
          />
        )}
        {cfg.sheen > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                `radial-gradient(circle 340px at ${sheenX}% ${sheenY}%, transparent 38%, rgba(0,0,0,${(cfg.sheen * magnitude * 0.16).toFixed(3)}) 100%)`,
            }}
          />
        )}
      </div>
    </div>
  );
}
