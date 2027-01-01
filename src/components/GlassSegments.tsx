// Ported & adapted from SwiftUI GlassSegments.swift (SwiftPieces)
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

import { type MouseEvent as ReactMouseEvent, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { navigateTo } from '../lib/router';

export interface GlassSegmentItem {
  key: string;
  label: string;
  count?: number;
  href?: string;
}

export type GlassSegmentsVariant = 'ink' | 'glass' | 'nav';

export interface GlassSegmentsProps {
  items: GlassSegmentItem[];
  activeIndex: number;
  onSelect?: (index: number, item: GlassSegmentItem, event?: ReactMouseEvent<HTMLElement>) => void;
  onItemEnter?: (item: GlassSegmentItem) => void;
  ariaLabel: string;
  /** 'ink' = solid black lens + white text; 'glass' = bright white lens + black text; 'nav' = clear glass lens in frosted navbar track */
  variant?: GlassSegmentsVariant;
  /** Stretch segments equally across full width */
  fullWidth?: boolean;
  /** Density preset */
  size?: 'sm' | 'md';
  /** Render as <nav> links instead of tablist buttons */
  asNav?: boolean;
  /** Play subtle synthesized Detent tick on user selection / drag crossings */
  sounds?: boolean;
  className?: string;
}

interface SegRect {
  left: number;
  right: number;
  top: number;
  height: number;
  trackH: number;
}

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Preserves the last indicator edge bounds per bar so route-based bars glide on remount.
const lastEdgesByBar = new Map<string, SegRect>();

// Unified smooth glide curve shared identically by the lens pill edges and active-text clip mask
// so text and lens remain 100% locked together with zero flicker or overshoot jitter.
const GLIDE_EASE = '210ms cubic-bezier(0.22, 1, 0.36, 1)';
const REBOUND_EASE = '260ms cubic-bezier(0.22, 1, 0.36, 1)';
const REDUCED_EASE = '120ms ease-out';

const VARIANT_STYLES: Record<
  GlassSegmentsVariant,
  {
    track: string;
    trackStyle?: React.CSSProperties;
    indicatorRest: string;
    indicatorDrag: string;
    inactiveColor: string;
    inactiveCount: string;
    activeColor: string;
    activeCount: string;
    restShadow: string;
    dragShadow: string;
    insetPx: number;
  }
> = {
  ink: {
    track: 'liquid-glass-nav rounded-full p-[3px]',
    indicatorRest: 'var(--seg-ink-bg)',
    indicatorDrag: 'var(--seg-ink-drag)',
    inactiveColor: 'var(--seg-ink-inactive)',
    inactiveCount: 'var(--seg-ink-inactive-count)',
    activeColor: 'var(--seg-ink-active)',
    activeCount: 'var(--seg-ink-active-count)',
    restShadow: 'var(--seg-ink-shadow)',
    dragShadow: 'var(--seg-ink-shadow-drag)',
    insetPx: 3,
  },
  glass: {
    track: 'liquid-glass-nav rounded-full p-[3px]',
    indicatorRest: 'var(--seg-glass-bg)',
    indicatorDrag: 'var(--seg-glass-drag)',
    inactiveColor: 'var(--seg-glass-inactive)',
    inactiveCount: 'var(--seg-glass-inactive-count)',
    activeColor: 'var(--seg-glass-active)',
    activeCount: 'var(--seg-glass-active-count)',
    restShadow: 'var(--seg-glass-shadow)',
    dragShadow: 'var(--seg-glass-shadow-drag)',
    insetPx: 3,
  },
  nav: {
    track: 'rounded-full p-[3px]',
    trackStyle: {
      backgroundColor: 'var(--seg-nav-track)',
      boxShadow: 'var(--seg-nav-track-shadow)',
    },
    indicatorRest: 'var(--seg-nav-bg)',
    indicatorDrag: 'var(--seg-nav-drag)',
    inactiveColor: 'var(--seg-nav-inactive)',
    inactiveCount: 'var(--seg-nav-inactive-count)',
    activeColor: 'var(--seg-nav-active)',
    activeCount: 'var(--seg-nav-active-count)',
    restShadow: 'var(--seg-nav-shadow)',
    dragShadow: 'var(--seg-nav-shadow-drag)',
    insetPx: 3,
  },
};

// Matches PieceMotion.rubberBand(_:limit:coefficient:)
function rubberBand(overshoot: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0 || overshoot === 0) return 0;
  const banded = (1 - 1 / ((Math.abs(overshoot) * coefficient) / limit + 1)) * limit;
  return overshoot < 0 ? -banded : banded;
}

// Polite synthesized Detent tick (matches PieceSound.Cue.tick pitch steps on the pentatonic scale)
let sharedAudioCtx: AudioContext | null = null;
const PENTATONIC = [0, 2, 4, 7, 9];

function playTick(step: number) {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx) sharedAudioCtx = new AudioCtx();
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    const ctx = sharedAudioCtx;
    const now = ctx.currentTime;
    const norm = ((step % 15) + 15) % 15;
    const semitones = PENTATONIC[norm % 5] + 12 * Math.floor(norm / 5);
    const freq = 2800 * Math.pow(2, semitones / 30);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 0.5, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.25, now + 0.012);

    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.02);
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}

// Transform-independent local coordinates so scrolled navbar scaling never shifts edges.
function measureSegment(track: HTMLElement, el: HTMLElement | null): SegRect | null {
  if (!el || el.offsetWidth <= 0 || el.offsetHeight <= 0) return null;
  const trackW = track.offsetWidth;
  return {
    left: el.offsetLeft,
    right: Math.max(0, trackW - (el.offsetLeft + el.offsetWidth)),
    top: el.offsetTop,
    height: el.offsetHeight,
    trackH: track.offsetHeight,
  };
}

// Keeps the lifted pill inside the track's inset near the left or right walls (SwiftUI liftAnchor).
function computeLiftOriginX(left: number, width: number, trackWidth: number, inset: number): number {
  const liftScale = 1.04;
  const growth = liftScale - 1;
  const lower = left;
  const upper = left + width;
  const highest = (liftScale * lower + inset) / growth;
  const lowest = (liftScale * upper - trackWidth - inset) / growth;
  const center = (lower + upper) / 2;
  return Math.min(Math.max(center, lowest), highest);
}

export function GlassSegments({
  items,
  activeIndex,
  onSelect,
  onItemEnter,
  ariaLabel,
  variant = 'ink',
  fullWidth = false,
  size = 'md',
  asNav = false,
  sounds = false,
  className = '',
}: GlassSegmentsProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<(HTMLElement | null)[]>([]);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const maskRef = useRef<HTMLDivElement | null>(null);

  const prevEdgesRef = useRef<SegRect | null>(null);
  const lastSizeRef = useRef<{ w: number; h: number }>({ w: 0, h: 0 });
  const hasMountedRef = useRef(false);
  const suppressClickRef = useRef(false);
  const dragRef = useRef<{
    pending: boolean;
    active: boolean;
    pointerId: number;
    startX: number;
    grabOffset: number;
    lastX: number;
    lastTime: number;
    velocityX: number;
    hoverIndex: number;
    pillWidth: number;
    trackWidth: number;
    trackH: number;
  }>({
    pending: false,
    active: false,
    pointerId: -1,
    startX: 0,
    grabOffset: 0,
    lastX: 0,
    lastTime: 0,
    velocityX: 0,
    hoverIndex: 0,
    pillWidth: 0,
    trackWidth: 0,
    trackH: 0,
  });

  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const styles = VARIANT_STYLES[variant];
  const padClass =
    variant === 'nav'
      ? 'px-2.5 xl:px-3.5 h-[28px] xl:h-[30px] text-[12.5px] xl:text-[13px]'
      : size === 'sm'
        ? 'px-2 sm:px-3.5 py-1.5 text-[12px] sm:text-[13px]'
        : fullWidth
          ? 'px-4 py-2 text-[14px]'
          : 'px-3.5 sm:px-4 py-1.5 text-[13px]';

  const applyEdges = useCallback(
    (rect: SegRect | null, mode: 'instant' | 'forward' | 'backward' | 'rebound' | 'drag') => {
      const pill = pillRef.current;
      const mask = maskRef.current;
      if (!pill) return;

      if (!rect) {
        pill.style.transition = mode === 'instant' ? 'none' : 'opacity 140ms ease';
        pill.style.opacity = '0';
        if (mask) {
          mask.style.transition = mode === 'instant' ? 'none' : 'opacity 140ms ease';
          mask.style.opacity = '0';
          mask.style.clipPath = 'inset(0px 100% 0px 0px round 9999px)';
        }
        return;
      }

      const trackW = trackRef.current?.offsetWidth || 1;
      const width = Math.max(0, trackW - rect.left - rect.right);
      const originX = computeLiftOriginX(rect.left, width, trackW, styles.insetPx);
      const bottom = Math.max(0, rect.trackH - (rect.top + rect.height));
      const clipValue = `inset(${rect.top}px ${Math.max(0, rect.right)}px ${bottom}px ${Math.max(0, rect.left)}px round 9999px)`;

      if (mode === 'instant') {
        pill.style.transition = 'none';
        if (mask) mask.style.transition = 'none';
      } else if (mode === 'drag') {
        pill.style.transition = 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease';
        if (mask) mask.style.transition = 'transform 140ms cubic-bezier(0.22, 1, 0.36, 1), opacity 100ms ease';
      } else if (reducedMotion) {
        pill.style.transition = `left ${REDUCED_EASE}, right ${REDUCED_EASE}, opacity 120ms ease`;
        if (mask) mask.style.transition = `clip-path ${REDUCED_EASE}, opacity 120ms ease`;
      } else {
        const ease = mode === 'rebound' ? REBOUND_EASE : GLIDE_EASE;
        pill.style.transition = `left ${ease}, right ${ease}, transform 180ms cubic-bezier(0.22, 1, 0.36, 1), background-color 140ms ease, opacity 120ms ease`;
        if (mask) {
          mask.style.transition = `clip-path ${ease}, transform 180ms cubic-bezier(0.22, 1, 0.36, 1), opacity 120ms ease`;
        }
      }

      pill.style.opacity = '1';
      pill.style.left = `${rect.left}px`;
      pill.style.right = `${rect.right}px`;
      pill.style.top = `${rect.top}px`;
      pill.style.height = `${rect.height}px`;
      pill.style.transformOrigin = `${Math.max(0, originX - rect.left)}px 50%`;

      if (mask) {
        mask.style.opacity = '1';
        mask.style.clipPath = clipValue;
      }
    },
    [reducedMotion, styles.insetPx]
  );

  const itemsSignature = items.map((it) => `${it.key}:${it.label}:${it.count ?? ''}`).join('|');

  useIsoLayoutEffect(() => {
    const track = trackRef.current;
    if (!track || dragRef.current.active) return;

    const target =
      activeIndex >= 0 && activeIndex < items.length
        ? measureSegment(track, itemRefs.current[activeIndex] ?? null)
        : null;

    if (!target) {
      applyEdges(null, hasMountedRef.current ? 'forward' : 'instant');
      prevEdgesRef.current = null;
      hasMountedRef.current = true;
      return;
    }

    const from = hasMountedRef.current ? prevEdgesRef.current : lastEdgesByBar.get(ariaLabel) ?? null;

    if (!hasMountedRef.current && from && !reducedMotion && Math.abs(from.left - target.left) > 1) {
      applyEdges(from, 'instant');
      void pillRef.current?.offsetWidth;
      const forward = target.left >= from.left;
      const raf = window.requestAnimationFrame(() => applyEdges(target, forward ? 'forward' : 'backward'));
      prevEdgesRef.current = target;
      lastEdgesByBar.set(ariaLabel, target);
      hasMountedRef.current = true;
      return () => window.cancelAnimationFrame(raf);
    }

    if (from && hasMountedRef.current) {
      const forward = target.left >= from.left;
      applyEdges(target, forward ? 'forward' : 'backward');
    } else {
      applyEdges(target, 'instant');
    }

    prevEdgesRef.current = target;
    lastEdgesByBar.set(ariaLabel, target);
    hasMountedRef.current = true;
  }, [activeIndex, itemsSignature, ariaLabel, applyEdges, reducedMotion, items.length]);

  const latestRef = useRef({ activeIndex, itemsLength: items.length, ariaLabel, applyEdges });
  latestRef.current = { activeIndex, itemsLength: items.length, ariaLabel, applyEdges };

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const snapCurrent = () => {
      if (dragRef.current.active) return;
      const { activeIndex: idx, itemsLength: len, ariaLabel: label, applyEdges: apply } = latestRef.current;
      const target =
        idx >= 0 && idx < len
          ? measureSegment(track, itemRefs.current[idx] ?? null)
          : null;
      if (target) {
        apply(target, 'instant');
        prevEdgesRef.current = target;
        lastEdgesByBar.set(label, target);
      }
    };

    const syncResize = () => {
      if (dragRef.current.active) return;
      const tw = track.offsetWidth;
      const th = track.offsetHeight;
      if (
        Math.abs(tw - lastSizeRef.current.w) < 1 &&
        Math.abs(th - lastSizeRef.current.h) < 1
      ) {
        return;
      }
      lastSizeRef.current = { w: tw, h: th };
      snapCurrent();
    };

    lastSizeRef.current = { w: track.offsetWidth, h: track.offsetHeight };
    const ro = new ResizeObserver(syncResize);
    ro.observe(track);

    let alive = true;
    // Only re-measure once if custom fonts were still loading on initial mount.
    // Re-running this on activeIndex changes would snap-cancel in-flight click transitions.
    if (
      typeof document !== 'undefined' &&
      document.fonts &&
      document.fonts.status !== 'loaded'
    ) {
      void document.fonts.ready.then(() => {
        if (!alive || dragRef.current.active) return;
        const { activeIndex: idx, itemsLength: len } = latestRef.current;
        const target =
          idx >= 0 && idx < len
            ? measureSegment(track, itemRefs.current[idx] ?? null)
            : null;
        const prev = prevEdgesRef.current;
        if (
          target &&
          (!prev ||
            Math.abs(target.left - prev.left) > 0.5 ||
            Math.abs(target.right - prev.right) > 0.5)
        ) {
          snapCurrent();
        }
      });
    }

    return () => {
      alive = false;
      ro.disconnect();
    };
  }, []);

  const findNearestIndex = useCallback(
    (centerLocalX: number): number => {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < items.length; i++) {
        const el = itemRefs.current[i];
        if (!el) continue;
        const mid = el.offsetLeft + el.offsetWidth / 2;
        const d = Math.abs(centerLocalX - mid);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      return bestIdx;
    },
    [items.length]
  );

  const handleTrackPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (activeIndex < 0) return;
      const track = trackRef.current;
      const activeEl = itemRefs.current[activeIndex];
      if (!track || !activeEl) return;

      const tr = track.getBoundingClientRect();
      const scaleX = tr.width / Math.max(1, track.offsetWidth);
      const localX = (e.clientX - tr.left) / Math.max(0.1, scaleX);

      // Only initiate indicator drag when grabbing directly on the active lens pill.
      const pillLeft = activeEl.offsetLeft;
      const pillRight = pillLeft + activeEl.offsetWidth;
      if (localX < pillLeft || localX > pillRight) return;

      dragRef.current = {
        pending: true,
        active: false,
        pointerId: e.pointerId,
        startX: localX,
        grabOffset: localX - (pillLeft + activeEl.offsetWidth / 2),
        lastX: localX,
        lastTime: performance.now(),
        velocityX: 0,
        hoverIndex: activeIndex,
        pillWidth: activeEl.offsetWidth,
        trackWidth: track.offsetWidth,
        trackH: track.offsetHeight,
      };
    },
    [activeIndex]
  );

  const handleTrackPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if ((!d.pending && !d.active) || e.pointerId !== d.pointerId) return;
      const track = trackRef.current;
      if (!track) return;

      const tr = track.getBoundingClientRect();
      const scaleX = tr.width / Math.max(1, track.offsetWidth);
      const localX = (e.clientX - tr.left) / Math.max(0.1, scaleX);

      // Defer pointer capture & lift until movement clears click slop so native <a> clicks always work cleanly.
      if (!d.active) {
        if (Math.abs(localX - d.startX) < 6) return;
        d.active = true;
        d.pending = false;
        suppressClickRef.current = true;
        setDragging(true);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }

      const now = performance.now();
      const dt = Math.max(1, now - d.lastTime);
      d.velocityX = ((localX - d.lastX) / dt) * 1000;
      d.lastX = localX;
      d.lastTime = now;

      const half = d.pillWidth / 2;
      const center = localX - d.grabOffset;
      const held = Math.min(Math.max(center, half), d.trackWidth - half);
      const over = center - held;

      // Rubber-band resistance past ends so the lens flattens gracefully against the track wall.
      const wall = rubberBand(over, styles.insetPx);
      const far = reducedMotion ? wall : rubberBand(over, 20);
      const reach = reducedMotion ? 0 : Math.tanh(d.velocityX / 1600) * 10;

      let left = held - half + (over < 0 ? wall : far);
      let right = d.trackWidth - (held + half + (over > 0 ? wall : far));
      if (reach > 0) right = Math.max(-styles.insetPx, right - reach);
      if (reach < 0) left = Math.max(-styles.insetPx, left + reach);

      const activeEl = itemRefs.current[d.hoverIndex] ?? itemRefs.current[activeIndex];
      const top = activeEl ? activeEl.offsetTop : 0;
      const height = activeEl ? activeEl.offsetHeight : 32;

      applyEdges({ left, right, top, height, trackH: d.trackH }, 'drag');

      const nearest = findNearestIndex(center);
      if (nearest !== d.hoverIndex) {
        d.hoverIndex = nearest;
        if (sounds) playTick(nearest);
      }
    },
    [applyEdges, findNearestIndex, reducedMotion, sounds, activeIndex, styles.insetPx]
  );

  const finishDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dragRef.current;
      if (e.pointerId !== d.pointerId) return;

      if (!d.active) {
        d.pending = false;
        return;
      }

      d.active = false;
      d.pending = false;
      setDragging(false);
      e.currentTarget.releasePointerCapture?.(e.pointerId);

      // Clear click suppression immediately after the drag finishes so rapid clicks never drop.
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 0);

      const track = trackRef.current;
      if (!track) return;

      const projected = d.lastX - d.grabOffset + d.velocityX * 0.08;
      const targetIdx = findNearestIndex(projected);
      const targetRect = measureSegment(track, itemRefs.current[targetIdx] ?? null);
      const movedDistance = Math.abs(d.lastX - d.startX);

      if (targetRect) {
        const from = prevEdgesRef.current;
        const pastEnd =
          d.lastX - d.grabOffset < d.pillWidth / 2 ||
          d.lastX - d.grabOffset > d.trackWidth - d.pillWidth / 2;

        if (pastEnd && targetIdx === activeIndex) {
          applyEdges(targetRect, 'rebound');
        } else if (from) {
          applyEdges(targetRect, targetRect.left >= from.left ? 'forward' : 'backward');
        } else {
          applyEdges(targetRect, 'instant');
        }
        prevEdgesRef.current = targetRect;
        lastEdgesByBar.set(ariaLabel, targetRect);
      }

      if (movedDistance > 6 && targetIdx !== activeIndex) {
        if (sounds) playTick(targetIdx);
        const item = items[targetIdx];
        if (item) {
          onSelect?.(targetIdx, item);
          if (asNav && item.href) {
            navigateTo(item.href);
          }
        }
      }
    },
    [activeIndex, applyEdges, ariaLabel, asNav, findNearestIndex, items, onSelect, sounds]
  );

  const trackLayoutClass = `relative flex items-center flex-nowrap ${fullWidth ? 'w-full' : 'w-fit'} ${
    variant === 'nav' ? 'gap-0' : 'gap-0'
  } touch-pan-y`;

  const renderLabelRowContent = (item: GlassSegmentItem, countColor: string) => (
    <span className="inline-flex items-center justify-center gap-1.5">
      <span>{item.label}</span>
      {item.count !== undefined && (
        <span
          className="text-[12px] tabular-nums"
          style={{ color: countColor }}
        >
          {item.count}
        </span>
      )}
    </span>
  );

  const innerContent = (
    <div
      ref={trackRef}
      className={trackLayoutClass}
      onPointerDown={handleTrackPointerDown}
      onPointerMove={handleTrackPointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      {/* Clear-glass lens indicator with independent leading/trailing edge springs */}
      <span
        ref={pillRef}
        aria-hidden="true"
        className="pointer-events-none absolute z-0 rounded-full opacity-0"
        style={{
          backgroundColor: dragging ? styles.indicatorDrag : styles.indicatorRest,
          boxShadow: dragging ? styles.dragShadow : styles.restShadow,
          transform: dragging && !reducedMotion ? 'scale(1.04)' : 'scale(1)',
        }}
      />

      {/* Base inactive label row (interactive + accessible) */}
      {items.map((item, index) => {
        const itemClasses = `relative z-10 inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap shrink-0 cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
          dragging && index === activeIndex ? 'cursor-grabbing' : ''
        } ${padClass} ${fullWidth ? 'flex-1' : ''}`;

        const commonHandlers = {
          ref: (el: HTMLElement | null) => {
            itemRefs.current[index] = el;
          },
          onMouseEnter: () => onItemEnter?.(item),
          onFocus: () => onItemEnter?.(item),
          style: { color: styles.inactiveColor },
        };

        if (item.href) {
          return (
            <a
              key={item.key}
              href={item.href}
              aria-current={index === activeIndex ? 'page' : undefined}
              onClick={(e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  return;
                }
                if (sounds && index !== activeIndex) playTick(index);
                onSelect?.(index, item, e);
              }}
              className={itemClasses}
              {...commonHandlers}
            >
              {renderLabelRowContent(item, styles.inactiveCount)}
            </a>
          );
        }

        return (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={index === activeIndex}
            onClick={(e) => {
              if (suppressClickRef.current) {
                e.preventDefault();
                return;
              }
              if (sounds && index !== activeIndex) playTick(index);
              onSelect?.(index, item, e);
            }}
            className={itemClasses}
            {...commonHandlers}
          >
            {renderLabelRowContent(item, styles.inactiveCount)}
          </button>
        );
      })}

      {/* Synchronized active-ink overlay clipped strictly to the moving lens outline */}
      <div
        ref={maskRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-20 flex items-center flex-nowrap opacity-0"
      >
        {items.map((item) => (
          <span
            key={item.key}
            className={`inline-flex items-center justify-center rounded-full font-medium whitespace-nowrap shrink-0 select-none ${padClass} ${fullWidth ? 'flex-1' : ''}`}
            style={{
              color: styles.activeColor,
              WebkitTextStroke: '0.2px currentColor',
            }}
          >
            {renderLabelRowContent(item, styles.activeCount)}
          </span>
        ))}
      </div>
    </div>
  );

  const overflowClass = fullWidth
    ? 'w-full overflow-hidden'
    : variant === 'nav'
      ? 'max-w-full overflow-hidden rounded-full'
      : 'max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

  if (asNav) {
    return (
      <nav
        aria-label={ariaLabel}
        style={styles.trackStyle}
        className={`${styles.track} ${overflowClass} ${className}`}
      >
        {innerContent}
      </nav>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      style={styles.trackStyle}
      className={`${styles.track} ${overflowClass} ${className}`}
    >
      {innerContent}
    </div>
  );
}
