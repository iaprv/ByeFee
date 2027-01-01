// Ported & adapted from SwiftUI FlipCard.swift (SwiftPieces)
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

import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export interface FlipCardStyle {
  /** Corner radius of the faces, matching shadow & sheen shape. Default 26. */
  cornerRadius?: number;
  /** Shadow strength in light mode; dark mode uses ~3x for contrast. Default 0.1. */
  shadowOpacity?: number;
  /** Extra scale at edge-on point of a flip so card rises toward viewer. Default 0.06. */
  lift?: number;
  /** Scale while pointer is pressed without dragging. Default 0.97. */
  pressScale?: number;
  /** Touch-down tilt toward pointer, in degrees. Default 6. */
  pressTilt?: number;
  /** How much a face darkens edge-on, 0..1. Default 0.16. */
  shading?: number;
  /** Show flat liquid-glass flip hint pill at top center. Default true. */
  hint?: boolean;
  /** Tint color for the flip hint dot. */
  hintTint?: string;
  /** Size of the flat liquid-glass flip hint pill. Default 'default'. */
  hintSize?: 'default' | 'mini';
}

export interface FlipCardProps {
  /** Optional controlled flip state. */
  isFlipped?: boolean;
  /** Called after a flip commits with true when back face is showing. */
  onFlip?: (flipped: boolean) => void;
  style?: FlipCardStyle;
  front: ReactNode;
  back: ReactNode;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

interface SpringState {
  value: number;
  velocity: number;
  target: number;
  duration: number;
  bounce: number;
}

// Matches PieceMotion.rubberBand(_:limit:coefficient:)
function rubberBand(overshoot: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0 || overshoot === 0) return 0;
  const banded = (1 - 1 / ((Math.abs(overshoot) * coefficient) / limit + 1)) * limit;
  return overshoot < 0 ? -banded : banded;
}

function rubberBandRange(value: number, min: number, max: number, limit: number): number {
  if (value < min) return min + rubberBand(value - min, limit);
  if (value > max) return max + rubberBand(value - max, limit);
  return value;
}

function showsBackAt(angle: number): boolean {
  const a = ((angle % 360) + 360) % 360;
  return a > 90 && a < 270;
}

function stepSpring(s: SpringState, dt: number): boolean {
  const omega = (2 * Math.PI) / Math.max(0.05, s.duration);
  const zeta = Math.max(0.05, 1 - s.bounce);
  const subSteps = Math.max(1, Math.ceil(dt / 0.004));
  const h = dt / subSteps;

  for (let i = 0; i < subSteps; i += 1) {
    const displacement = s.value - s.target;
    const accel = -omega * omega * displacement - 2 * zeta * omega * s.velocity;
    s.velocity += accel * h;
    s.value += s.velocity * h;
  }

  const settled =
    Math.abs(s.value - s.target) < 0.002 && Math.abs(s.velocity) < 0.01;
  if (settled) {
    s.value = s.target;
    s.velocity = 0;
  }
  return settled;
}

// Release & tap spring constants matching FlipCard.swift
const RELEASE_SPRING = { duration: 0.55, bounce: 0.3 };
const TAP_SPRING = { duration: 0.7, bounce: 0.3 };
const PRESS_SPRING = { duration: 0.14, bounce: 0 };
const REDUCED_SPRING = { duration: 0.25, bounce: 0 };

export function FlipCard({
  isFlipped: externalFlipped,
  onFlip,
  style,
  front,
  back,
  ariaLabel = 'Flip card',
  disabled = false,
  className = '',
}: FlipCardProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const cornerRadius = style?.cornerRadius ?? 26;
  const shadowOpacity = style?.shadowOpacity ?? 0.1;
  const lift = style?.lift ?? 0.06;
  const pressScale = style?.pressScale ?? 0.97;
  const pressTilt = style?.pressTilt ?? 6;
  const shading = style?.shading ?? 0.16;
  const showHint = style?.hint ?? true;
  const hintTint = style?.hintTint ?? (isDark ? '#60a5fa' : '#2563eb');

  const rootRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  // Spring states for angle, hold (drag lift), and press tilt/scale
  const angleSpringRef = useRef<SpringState>({
    value: externalFlipped ? 180 : 0,
    velocity: 0,
    target: externalFlipped ? 180 : 0,
    ...TAP_SPRING,
  });
  const holdSpringRef = useRef<SpringState>({
    value: 0,
    velocity: 0,
    target: 0,
    ...PRESS_SPRING,
  });
  const pressSpringRef = useRef<SpringState>({
    value: 0,
    velocity: 0,
    target: 0,
    ...PRESS_SPRING,
  });

  // Live drag refs (twist is never animated; added straight onto angle)
  const twistRef = useRef(0);
  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    dragBase: number | null;
    width: number;
    height: number;
    startedOnInteractive: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    dragBase: null,
    width: 300,
    height: 190,
    startedOnInteractive: false,
  });

  const tiltRef = useRef({ x: 0, y: 0 });
  const reduceMotionRef = useRef(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  // Render frame snapshot
  const [frame, setFrame] = useState({
    drawn: externalFlipped ? 180 : 0,
    hold: 0,
    press: 0,
    tiltX: 0,
    tiltY: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reduceMotionRef.current = mq.matches;
    setReduceMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => {
      reduceMotionRef.current = e.matches;
      setReduceMotion(e.matches);
    };
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const pushFrame = useCallback(() => {
    const drawn = angleSpringRef.current.value + twistRef.current;
    setFrame({
      drawn,
      hold: holdSpringRef.current.value,
      press: pressSpringRef.current.value,
      tiltX: tiltRef.current.x,
      tiltY: tiltRef.current.y,
    });
  }, []);

  const ensureLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.032, Math.max(0.001, (now - lastTimeRef.current) / 1000));
      lastTimeRef.current = now;

      const s1 = stepSpring(angleSpringRef.current, dt);
      const s2 = stepSpring(holdSpringRef.current, dt);
      const s3 = stepSpring(pressSpringRef.current, dt);

      pushFrame();

      if (s1 && s2 && s3) {
        rafRef.current = null;
        return;
      }
      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [pushFrame]);

  useEffect(() => stopLoop, [stopLoop]);

  const isTargetFlipped = (angleVal: number) =>
    Math.abs(Math.round(angleVal / 180)) % 2 === 1;

  const flip = useCallback(() => {
    const a = angleSpringRef.current;
    const cfg = reduceMotionRef.current ? REDUCED_SPRING : TAP_SPRING;
    a.target += 180;
    a.duration = cfg.duration;
    a.bounce = cfg.bounce;

    if (dragRef.current.dragBase !== null) {
      dragRef.current.dragBase += 180;
    }

    ensureLoop();
    onFlip?.(isTargetFlipped(a.target + twistRef.current));
  }, [ensureLoop, onFlip]);

  // Sync external controlled prop if provided
  useEffect(() => {
    if (externalFlipped === undefined) return;
    const currentFlipped = isTargetFlipped(angleSpringRef.current.target + twistRef.current);
    if (externalFlipped !== currentFlipped) {
      flip();
    }
  }, [externalFlipped, flip]);

  const scrub = (translationX: number, width: number) => {
    const rawDeg = (translationX / Math.max(width, 1)) * 180;
    return rubberBandRange(rawDeg, -180, 180, 30);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const target = e.target as HTMLElement | null;
    const startedOnInteractive = Boolean(target?.closest('a, button'));

    const rect = rootRef.current?.getBoundingClientRect();
    const width = rect?.width || 300;
    const height = rect?.height || 190;
    const localX = rect ? e.clientX - rect.left : width / 2;
    const localY = rect ? e.clientY - rect.top : height / 2;

    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
      dragBase: null,
      width,
      height,
      startedOnInteractive,
    };

    if (!startedOnInteractive) {
      tiltRef.current = {
        x: -(localY / Math.max(height, 1) - 0.5) * pressTilt,
        y: (localX / Math.max(width, 1) - 0.5) * pressTilt,
      };
      pressSpringRef.current.target = 1;
      pressSpringRef.current.duration = PRESS_SPRING.duration;
      pressSpringRef.current.bounce = PRESS_SPRING.bounce;
      ensureLoop();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;

    const dx = e.clientX - d.startX;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.velocityX = ((e.clientX - d.lastX) / dt) * 1000;
    d.lastX = e.clientX;
    d.lastTime = now;

    if (d.dragBase === null && Math.abs(dx) > 8) {
      d.dragBase = angleSpringRef.current.value + twistRef.current;
      pressSpringRef.current.target = 0;
      pressSpringRef.current.duration = 0.42;
      pressSpringRef.current.bounce = 0.38;
      holdSpringRef.current.target = 1;
      holdSpringRef.current.duration = PRESS_SPRING.duration;
      holdSpringRef.current.bounce = PRESS_SPRING.bounce;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      ensureLoop();
    }

    if (d.dragBase !== null) {
      // Directly under finger, never animated
      twistRef.current = d.dragBase + scrub(dx, d.width) - angleSpringRef.current.value;
      pushFrame();
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const d = dragRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    d.active = false;

    pressSpringRef.current.target = 0;
    pressSpringRef.current.duration = reduceMotionRef.current ? REDUCED_SPRING.duration : 0.42;
    pressSpringRef.current.bounce = reduceMotionRef.current ? 0 : 0.38;

    if (d.dragBase !== null) {
      const base = d.dragBase;
      d.dragBase = null;
      e.currentTarget.releasePointerCapture?.(e.pointerId);

      if (cancelled) {
        angleSpringRef.current.target = base - twistRef.current;
        angleSpringRef.current.duration = 0.32;
        angleSpringRef.current.bounce = 0.25;
        holdSpringRef.current.target = 0;
        holdSpringRef.current.duration = 0.32;
        holdSpringRef.current.bounce = 0.25;
        ensureLoop();
        return;
      }

      const dx = e.clientX - d.startX;
      const projectedEndWidth = dx + d.velocityX * 0.12;
      const projected = (projectedEndWidth / Math.max(d.width, 1)) * 180;
      const target = Math.abs(projected) >= 90 ? base + (projected > 0 ? 180 : -180) : base;
      const committed = target !== base;

      // Bounded angular velocity in deg/s matching FlipCard.swift
      const speed = Math.min(
        Math.max((scrub(dx + d.velocityX * 0.01, d.width) - scrub(dx, d.width)) / 0.01, -1500),
        1500
      );

      const cfg = reduceMotionRef.current ? REDUCED_SPRING : RELEASE_SPRING;
      const a = angleSpringRef.current;
      a.target = target - twistRef.current;
      a.duration = cfg.duration;
      a.bounce = cfg.bounce;
      const cap = ((2 * Math.PI) / cfg.duration) * (reduceMotionRef.current ? 1 : 1.5) * Math.max(1, Math.abs(a.target - a.value));
      a.velocity = Math.min(Math.max(speed, -cap), cap);

      holdSpringRef.current.target = 0;
      holdSpringRef.current.duration = cfg.duration;
      holdSpringRef.current.bounce = cfg.bounce;
      holdSpringRef.current.velocity = 0;

      ensureLoop();
      if (committed) {
        onFlip?.(isTargetFlipped(target));
      }
      return;
    }

    if (!cancelled && !d.startedOnInteractive) {
      flip();
    } else {
      ensureLoop();
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flip();
    }
  };

  const drawn = frame.drawn;
  const radians = (drawn * Math.PI) / 180;
  const edge = reduceMotion ? 0 : Math.sin(radians);
  const absEdge = Math.abs(edge);
  const showsBack = showsBackAt(drawn);
  const up = Math.max(absEdge, frame.hold * 0.35);

  const shadowStrength = Math.min(shadowOpacity * (isDark ? 3.2 : 1), 1);
  const shadowX = -edge * 14;
  const shadowY = 8 + up * 10;
  const shadowBlur = 16 + up * 16;

  // Card lift & press transform (outer container)
  const totalScale = (1 + lift * absEdge) * (reduceMotion ? 1 : 1 - frame.press * (1 - pressScale));
  const curTiltX = reduceMotion ? 0 : frame.tiltX * frame.press;
  const curTiltY = reduceMotion ? 0 : frame.tiltY * frame.press;

  // Reduce-motion crossfade factor
  const backCrossfade = 0.5 - 0.5 * Math.cos(radians);
  const turnAmt = reduceMotion ? 0 : absEdge;
  const sheenOpacity = 0.2 * turnAmt * (edge > 0 ? 1 : 0.45);

  // Flip hint indicator math (stays flat on axis, never rotates in 3D)
  const isMiniHint = style?.hintSize === 'mini';
  const hintSide = (1 - Math.cos(radians)) / 2;
  const smear = reduceMotion ? 0 : absEdge;
  const hintReach = isMiniHint ? 8 : 12;
  const hintWidth = isMiniHint ? 38 : 52;
  const hintHeight = isMiniHint ? 20 : 28;
  const slotSize = isMiniHint ? 4 : 6;
  const activeBase = isMiniHint ? 7 : 10;
  const activeSmearW = isMiniHint ? 6 : 10;
  const activeSmearH = isMiniHint ? 1 : 1.5;

  const hintGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.05) 100%)',
        backgroundColor: 'rgba(24, 24, 28, 0.58)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 -1px 0 rgba(255, 255, 255, 0.06)',
        backdropFilter: 'blur(22px) saturate(185%)',
        WebkitBackdropFilter: 'blur(22px) saturate(185%)',
      }
    : {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.88) 0%, rgba(255, 255, 255, 0.56) 100%)',
        backgroundColor: 'rgba(255, 255, 255, 0.52)',
        border: '1px solid rgba(255, 255, 255, 0.78)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(0, 0, 0, 0.05)',
        backdropFilter: 'blur(22px) saturate(185%)',
        WebkitBackdropFilter: 'blur(22px) saturate(185%)',
      };

  const renderFaceSheen = () => (
    <div
      aria-hidden="true"
      style={{
        borderRadius: `${cornerRadius}px`,
        backgroundColor: `rgba(255, 255, 255, ${sheenOpacity.toFixed(3)})`,
        mixBlendMode: 'soft-light',
      }}
      className="pointer-events-none absolute inset-0"
    />
  );

  return (
    <div
      ref={rootRef}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-pressed={showsBack}
      aria-disabled={disabled}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishDrag(e, false)}
      onPointerCancel={(e) => finishDrag(e, true)}
      onKeyDown={handleKeyDown}
      style={{
        borderRadius: `${cornerRadius}px`,
        transform: `perspective(900px) rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg) scale(${totalScale.toFixed(4)})`,
        willChange: 'transform',
        opacity: disabled ? 0.5 : 1,
      }}
      className={`relative select-none touch-pan-y cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black ${className}`}
    >
      {/* Dynamic soft shadow under the turning card (separate layer so it never halos the flat glass hint) */}
      <div
        aria-hidden="true"
        style={{
          borderRadius: `${cornerRadius}px`,
          boxShadow: `${shadowX.toFixed(1)}px ${shadowY.toFixed(1)}px ${shadowBlur.toFixed(1)}px rgba(0, 0, 0, ${shadowStrength.toFixed(3)})`,
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Front face */}
      <div
        aria-hidden={showsBack}
        style={{
          borderRadius: `${cornerRadius}px`,
          transform: reduceMotion
            ? 'none'
            : `perspective(900px) rotateY(${drawn.toFixed(2)}deg)`,
          opacity: reduceMotion ? 1 - backCrossfade : showsBack ? 0 : 1,
          visibility: reduceMotion || !showsBack ? 'visible' : 'hidden',
          pointerEvents: showsBack ? 'none' : 'auto',
          filter: reduceMotion
            ? `brightness(${(1 + frame.press * (isDark ? 0.1 : -0.08)).toFixed(3)})`
            : `brightness(${(1 - turnAmt * shading).toFixed(3)})`,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
        }}
        className="absolute inset-0 overflow-hidden"
      >
        {front}
        {renderFaceSheen()}
      </div>

      {/* Back face (pre-rotated -180deg so text is never mirrored) */}
      <div
        aria-hidden={!showsBack}
        style={{
          borderRadius: `${cornerRadius}px`,
          transform: reduceMotion
            ? 'none'
            : `perspective(900px) rotateY(${(drawn - 180).toFixed(2)}deg)`,
          opacity: reduceMotion ? backCrossfade : showsBack ? 1 : 0,
          visibility: reduceMotion || showsBack ? 'visible' : 'hidden',
          pointerEvents: showsBack ? 'auto' : 'none',
          filter: reduceMotion
            ? `brightness(${(1 + frame.press * (isDark ? 0.1 : -0.08)).toFixed(3)})`
            : `brightness(${(1 - turnAmt * shading).toFixed(3)})`,
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
        }}
        className="absolute inset-0 overflow-hidden"
      >
        {back}
        {renderFaceSheen()}
      </div>

      {/* Flat Liquid Glass flip hint pill on the rotation axis (never turns in 3D) */}
      {showHint && (
        <div
          aria-hidden="true"
          style={{
            top: isMiniHint ? '8px' : '12px',
            left: '50%',
            transform: `translate3d(-50%, 0, 0) scale(${(1 + lift * smear).toFixed(4)})`,
          }}
          className="pointer-events-none absolute z-20"
        >
          <div
            style={{
              ...hintGlassStyle,
              width: `${hintWidth}px`,
              height: `${hintHeight}px`,
              borderRadius: `${hintHeight / 2}px`,
            }}
            className="relative flex items-center justify-center"
          >
            {/* Two faint slot dots */}
            <div className="flex items-center" style={{ gap: `${hintReach * 2 - slotSize}px` }}>
              <span
                style={{
                  width: `${slotSize}px`,
                  height: `${slotSize}px`,
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'rgba(10, 10, 10, 0.22)',
                }}
                className="rounded-full"
              />
              <span
                style={{
                  width: `${slotSize}px`,
                  height: `${slotSize}px`,
                  backgroundColor: isDark
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'rgba(10, 10, 10, 0.22)',
                }}
                className="rounded-full"
              />
            </div>

            {/* Sliding & smearing indicator dot */}
            <span
              style={{
                width: `${(activeBase + activeSmearW * smear).toFixed(2)}px`,
                height: `${(activeBase - activeSmearH * smear).toFixed(2)}px`,
                borderRadius: '9999px',
                backgroundColor: hintTint,
                transform: `translate3d(${(hintReach * (2 * hintSide - 1)).toFixed(2)}px, 0, 0)`,
              }}
              className="absolute"
            />
          </div>
        </div>
      )}
    </div>
  );
}
