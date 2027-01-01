// Ported & adapted from SwiftUI SwipeDeck.swift (SwiftPieces)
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

import { Bookmark, Check, Heart, X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export type SwipeEdge = 'leading' | 'trailing' | 'top';

export interface SwipeDeckBadge {
  title: string;
  icon?: React.ReactNode;
  fill?: string;
  ink?: string;
}

export interface SwipeDeckProps<T> {
  items: T[];
  getKey: (item: T) => string;
  visibleCount?: number;
  cornerRadius?: number;
  stackOffsetY?: number;
  emptyMessage?: string;
  emptyAction?: React.ReactNode;
  leadingBadge?: SwipeDeckBadge | null;
  trailingBadge?: SwipeDeckBadge | null;
  topBadge?: SwipeDeckBadge | null;
  compactBadges?: boolean;
  /** When true, clicking/tapping the top card plays the swipe-throw animation to advance cards. */
  throwOnTap?: boolean;
  /** Edge direction used when throwOnTap animates the card off. Defaults to 'trailing'. */
  tapThrowEdge?: SwipeEdge;
  /** Disables upward swipe action (e.g. Save). */
  disableTopSwipe?: boolean;
  /** Prevents throwing the last remaining card away into an empty state. */
  keepAtLeastOne?: boolean;
  onSwipe: (edge: SwipeEdge, item: T, source?: 'swipe' | 'tap') => void;
  onTap?: (item: T) => void;
  renderCard: (item: T, isTop: boolean) => React.ReactNode;
  className?: string;
}

// Matches PieceMotion.rubberBand(_:limit:coefficient:)
function rubberBand(overshoot: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0 || overshoot === 0) return 0;
  const banded = (1 - 1 / ((Math.abs(overshoot) * coefficient) / limit + 1)) * limit;
  return overshoot < 0 ? -banded : banded;
}

function bandedY(dy: number): number {
  return dy > 0 ? rubberBand(dy, 60) : dy;
}

const SPRING_HOME = 'transform 420ms cubic-bezier(0.22, 1.24, 0.36, 1)';
const SPRING_THROW = 'transform 380ms cubic-bezier(0.2, 0.85, 0.25, 1), opacity 260ms ease';
const SPRING_RISE = 'transform 360ms cubic-bezier(0.22, 1.18, 0.36, 1), opacity 240ms ease, filter 240ms ease';
const REDUCED_TRANSITION = 'opacity 200ms ease, transform 200ms ease';

export function SwipeDeck<T>({
  items,
  getKey,
  visibleCount = 3,
  cornerRadius = 24,
  stackOffsetY = 9,
  emptyMessage = 'All caught up',
  emptyAction,
  leadingBadge,
  trailingBadge,
  topBadge,
  compactBadges = false,
  throwOnTap = false,
  tapThrowEdge = 'trailing',
  disableTopSwipe = false,
  keepAtLeastOne = false,
  onSwipe,
  onTap,
  renderCard,
  className = '',
}: SwipeDeckProps<T>) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 200, height: 180 });
  const [tx, setTx] = useState(0);
  const [ty, setTy] = useState(0);
  const [grabbedLow, setGrabbedLow] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isThrowing, setIsThrowing] = useState(false);
  const [throwFade, setThrowFade] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const throwTimerRef = useRef<number | null>(null);
  const dragRafRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{ dx: number; dy: number } | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastTime: number;
    vx: number;
    vy: number;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.offsetWidth || el.getBoundingClientRect().width;
      const h = el.offsetHeight || el.getBoundingClientRect().height;
      if (w > 0 && h > 0) {
        setSize({ width: w, height: h });
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      if (throwTimerRef.current !== null) {
        window.clearTimeout(throwTimerRef.current);
      }
      if (dragRafRef.current !== null) {
        window.cancelAnimationFrame(dragRafRef.current);
      }
    };
  }, []);

  const defaultLeading: SwipeDeckBadge = leadingBadge === undefined
    ? {
        title: 'Skip',
        icon: <X className={compactBadges ? 'w-3 h-3' : 'w-3.5 h-3.5'} aria-hidden="true" />,
        fill: isDark ? 'rgba(28, 28, 30, 0.88)' : 'rgba(255, 255, 255, 0.90)',
        ink: isDark ? '#fafafa' : '#0a0a0a',
      }
    : (leadingBadge as SwipeDeckBadge);

  const defaultTrailing: SwipeDeckBadge = trailingBadge === undefined
    ? {
        title: 'Keep',
        icon: <Heart className={compactBadges ? 'w-3 h-3 fill-current' : 'w-3.5 h-3.5 fill-current'} aria-hidden="true" />,
        fill: isDark ? '#fafafa' : '#0a0a0a',
        ink: isDark ? '#0a0a0a' : '#fafafa',
      }
    : (trailingBadge as SwipeDeckBadge);

  const defaultTop: SwipeDeckBadge = topBadge === undefined
    ? {
        title: 'Save',
        icon: <Bookmark className={compactBadges ? 'w-3 h-3 fill-current' : 'w-3.5 h-3.5 fill-current'} aria-hidden="true" />,
        fill: isDark ? 'rgba(28, 28, 30, 0.88)' : 'rgba(255, 255, 255, 0.90)',
        ink: isDark ? '#fafafa' : '#0a0a0a',
      }
    : (topBadge as SwipeDeckBadge);

  const thresholdX = Math.max(size.width * 0.4, 48);
  const thresholdY = Math.max(size.height * 0.3, 44);
  const lift = Math.min(Math.max(Math.abs(tx) / thresholdX, Math.max(-ty, 0) / thresholdY), 1);

  const heading: { edge: SwipeEdge; progress: number } | null = (() => {
    const x = tx / thresholdX;
    const y = disableTopSwipe ? 0 : Math.max(-ty, 0) / thresholdY;
    if (Math.max(Math.abs(x), y) <= 0.05) return null;
    if (y > Math.abs(x)) return { edge: 'top', progress: Math.min(y, 1) };
    return { edge: x > 0 ? 'trailing' : 'leading', progress: Math.min(Math.abs(x), 1) };
  })();

  const throwTop = useCallback(
    (
      edge: SwipeEdge,
      vectorX?: number,
      vectorY?: number,
      source: 'swipe' | 'tap' = 'swipe'
    ) => {
      if (isThrowing || items.length === 0) return;
      const topItem = items[0];
      setIsThrowing(true);

      const dirX = vectorX ?? (edge === 'top' ? 0 : edge === 'leading' ? -1 : 1);
      const dirY = vectorY ?? (edge === 'top' ? -1 : -0.1);
      const norm = Math.max(Math.abs(dirX), Math.abs(dirY), 1);
      const travel = Math.max(size.width, size.height) * 1.7;
      const baseTx = source === 'tap' ? 0 : tx;
      const baseTy = source === 'tap' ? 0 : ty;

      if (reducedMotion) {
        setThrowFade(0);
      } else {
        setTx(baseTx + (dirX / norm) * travel);
        setTy(baseTy + (dirY / norm) * travel);
      }

      throwTimerRef.current = window.setTimeout(
        () => {
          throwTimerRef.current = null;
          setTx(0);
          setTy(0);
          setThrowFade(1);
          setIsThrowing(false);
          onSwipe(edge, topItem, source);
        },
        reducedMotion ? 190 : 310
      );
    },
    [isThrowing, items, onSwipe, reducedMotion, size.height, size.width, tx, ty]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isThrowing || items.length === 0 || e.button !== 0) return;
    // Let clicks on real links or buttons inside cards work directly.
    const target = e.target as HTMLElement;
    if (target.closest('a, button')) return;

    const rect = containerRef.current?.getBoundingClientRect();
    const localY = rect ? e.clientY - rect.top : size.height / 2;
    setGrabbedLow(localY > size.height / 2);
    setIsDragging(true);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      lastTime: performance.now(),
      vx: 0,
      vy: 0,
      moved: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    const dy = e.clientY - state.startY;
    if (Math.hypot(dx, dy) > 4) state.moved = true;

    const now = performance.now();
    const dt = Math.max(now - state.lastTime, 8);
    state.vx = ((e.clientX - state.lastX) / dt) * 1000;
    state.vy = ((e.clientY - state.lastY) / dt) * 1000;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    state.lastTime = now;

    pendingDragRef.current = { dx, dy: bandedY(dy) };
    if (dragRafRef.current === null) {
      dragRafRef.current = window.requestAnimationFrame(() => {
        dragRafRef.current = null;
        const pending = pendingDragRef.current;
        if (!pending) return;
        pendingDragRef.current = null;
        setTx(pending.dx);
        setTy(pending.dy);
      });
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const state = dragRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    if (dragRafRef.current !== null) {
      window.cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragRef.current = null;
    dragRef.current = null;
    setIsDragging(false);

    if (cancelled) {
      setTx(0);
      setTy(0);
      return;
    }

    if (!state.moved) {
      setTx(0);
      setTy(0);
      if (items[0]) {
        if (throwOnTap && items.length > 1) {
          const dirX = tapThrowEdge === 'leading' ? -1 : tapThrowEdge === 'top' ? 0 : 1;
          const dirY = tapThrowEdge === 'top' ? -1 : -0.14;
          throwTop(tapThrowEdge, dirX, dirY, 'tap');
        } else {
          onTap?.(items[0]);
        }
      }
      return;
    }

    const dx = e.clientX - state.startX;
    const dy = bandedY(e.clientY - state.startY);
    const projX = dx + state.vx * 0.14;
    const projY = dy + state.vy * 0.14;

    if (!disableTopSwipe && -projY > thresholdY && Math.abs(projY) > Math.abs(projX)) {
      if (keepAtLeastOne && items.length <= 1) {
        setTx(0);
        setTy(0);
      } else {
        throwTop('top', projX, projY);
      }
    } else if (Math.abs(projX) > thresholdX) {
      if (keepAtLeastOne && items.length <= 1) {
        setTx(0);
        setTy(0);
      } else {
        throwTop(projX > 0 ? 'trailing' : 'leading', projX, projY);
      }
    } else {
      setTx(0);
      setTy(0);
    }
  };

  const visible = items.slice(0, visibleCount + 1);
  const shadowBase = isDark ? 0.34 : 0.11;

  const renderBadge = (edge: SwipeEdge, badge: SwipeDeckBadge | null) => {
    if (!badge) return null;
    const active = heading?.edge === edge && heading.progress >= 0.18;
    const locked = active && heading.progress >= 1;
    const scale = reducedMotion
      ? 1
      : active
        ? locked
          ? 1.08
          : 0.92 + 0.08 * heading.progress
        : 0.72;
    const offY = edge === 'top' ? 38 : -38;
    const offX = edge === 'top' ? 0 : edge === 'trailing' ? 28 : -28;
    const posClass =
      edge === 'top'
        ? 'bottom-3 left-1/2 -translate-x-1/2'
        : 'top-3 left-1/2 -translate-x-1/2';

    return (
      <div
        aria-hidden="true"
        style={{
          backgroundColor: badge.fill ?? (isDark ? 'rgba(28,28,30,0.9)' : 'rgba(255,255,255,0.92)'),
          color: badge.ink ?? (isDark ? '#fafafa' : '#0a0a0a'),
          border: `0.5px solid ${isDark ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.12)'}`,
          boxShadow: isDark
            ? '0 8px 20px rgba(0,0,0,0.45)'
            : '0 8px 20px rgba(0,0,0,0.10)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          opacity: active ? 1 : 0,
          transform: active
            ? `translate(-50%, 0) scale(${scale.toFixed(3)})`
            : `translate(calc(-50% + ${offX}px), ${offY}px) scale(${scale.toFixed(3)})`,
          transition: reducedMotion
            ? 'opacity 180ms ease'
            : 'transform 260ms cubic-bezier(0.22, 1.24, 0.36, 1), opacity 180ms ease',
        }}
        className={`pointer-events-none absolute ${posClass} inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap z-30 ${
          compactBadges ? 'px-2.5 py-1 text-[11px] h-[26px]' : 'px-3.5 py-1.5 text-[13px] h-[34px]'
        }`}
      >
        {badge.icon}
        <span className="tracking-[-0.02em]">{badge.title}</span>
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      style={{ touchAction: 'pan-y' }}
      className={`relative select-none ${className}`}
    >
      {items.length === 0 && (
        <div
          style={{
            borderRadius: `${cornerRadius}px`,
            border: `2px dashed ${isDark ? 'rgba(250,250,250,0.3)' : 'rgba(10,10,10,0.28)'}`,
            color: isDark ? 'rgba(250,250,250,0.68)' : 'rgba(10,10,10,0.62)',
            backgroundColor: isDark ? 'rgba(28,28,28,0.45)' : 'rgba(255,255,255,0.55)',
          }}
          className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-4 text-center"
        >
          <Check className={compactBadges ? 'w-4 h-4' : 'w-5 h-5'} aria-hidden="true" />
          <p className={`font-medium tracking-[-0.02em] ${compactBadges ? 'text-[12px]' : 'text-[15px]'}`}>
            {emptyMessage}
          </p>
          {emptyAction}
        </div>
      )}

      {[...visible].reverse().map((item, revIdx) => {
        const index = visible.length - 1 - revIdx;
        const isTop = index === 0;
        const isSpare = index === visibleCount;
        const depth = isTop ? 0 : Math.max(index - Math.pow(lift, 1 + 0.6 * (index - 1)), 0);
        const swing =
          isTop && !reducedMotion && size.width > 0
            ? (tx / size.width) * 14 * (grabbedLow ? -1 : 1)
            : 0;
        const scale = 1 - 0.05 * depth;
        const offsetY = stackOffsetY * depth;
        const shade = Math.max(0.84, 1 - 0.05 * Math.min(depth, 2));
        const shadowOpacity = shadowBase * (isTop ? 1 + lift * 0.6 : 0.7);
        const shadowBlur = isTop ? 18 + lift * 12 : 12;
        const shadowY = isTop ? 8 + lift * 6 : 5;

        const transform = isTop
          ? `translate3d(${tx}px, ${ty}px, 0) rotate(${swing.toFixed(2)}deg)`
          : `translate3d(0, ${offsetY.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;

        const transition = isTop
          ? isDragging
            ? 'none'
            : isThrowing
              ? reducedMotion
                ? REDUCED_TRANSITION
                : SPRING_THROW
              : reducedMotion
                ? REDUCED_TRANSITION
                : SPRING_HOME
          : isDragging
            ? 'none'
            : reducedMotion
              ? REDUCED_TRANSITION
              : SPRING_RISE;

        return (
          <div
            key={getKey(item)}
            onPointerDown={isTop ? handlePointerDown : undefined}
            onPointerMove={isTop ? handlePointerMove : undefined}
            onPointerUp={isTop ? (e) => endDrag(e, false) : undefined}
            onPointerCancel={isTop ? (e) => endDrag(e, true) : undefined}
            style={{
              zIndex: visibleCount + 1 - index,
              transformOrigin: grabbedLow ? 'center top' : 'center bottom',
              transform,
              opacity: isTop ? throwFade : isSpare ? lift : 1,
              borderRadius: `${cornerRadius}px`,
              boxShadow: `0 ${shadowY.toFixed(0)}px ${shadowBlur.toFixed(0)}px rgba(0, 0, 0, ${shadowOpacity.toFixed(2)})`,
              transition,
            }}
            className={`absolute inset-0 overflow-hidden will-change-transform ${
              isTop ? 'cursor-grab active:cursor-grabbing' : 'pointer-events-none'
            }`}
          >
            {renderCard(item, isTop)}
            {!isTop && shade < 1 && (
              <div
                aria-hidden="true"
                style={{ opacity: (1 - shade).toFixed(3) }}
                className="pointer-events-none absolute inset-0 bg-[#000000]"
              />
            )}
            {isTop && (
              <>
                {leadingBadge !== null && renderBadge('leading', defaultLeading)}
                {trailingBadge !== null && renderBadge('trailing', defaultTrailing)}
                {topBadge !== null && renderBadge('top', defaultTop)}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
