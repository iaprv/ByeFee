// Ported & adapted from SwiftUI WalletStack.swift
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

import { X } from 'lucide-react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';

export interface WalletStackField {
  label: string;
  value: string;
}

export type WalletStackTintName = 'sky' | 'sand' | 'butter' | 'sage' | 'lilac' | 'red';

export interface WalletStackTint {
  fill: string;
  ink: string;
  isDark: boolean;
}

export const WALLET_TINTS: Record<WalletStackTintName, WalletStackTint> = {
  sky: { fill: '#FFFFFF', ink: '#0A0A0A', isDark: false },
  sand: { fill: '#ECECEC', ink: '#0A0A0A', isDark: false },
  butter: { fill: '#E4E4E2', ink: '#0A0A0A', isDark: false },
  sage: { fill: '#D4D4D2', ink: '#0A0A0A', isDark: false },
  lilac: { fill: '#BCBCBA', ink: '#0A0A0A', isDark: false },
  red: { fill: '#FF0000', ink: '#FFFFFF', isDark: true },
};

export interface WalletStackPass {
  id: string;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tint?: WalletStackTintName | WalletStackTint;
  headerField?: WalletStackField;
  fields?: WalletStackField[];
  code?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}

export interface WalletStackProps {
  passes: WalletStackPass[];
  selection: string | null;
  onSelectionChange: (id: string | null) => void;
  cornerRadius?: number;
  sliver?: number;
  pileDepth?: number;
  className?: string;
}

const HEADER_BOTTOM = 16;
const RETURN_THRESHOLD = 110;
const CLOSE_SIDE = 36;
const CLOSE_ROW = CLOSE_SIDE + 12;

function resolveTint(tint?: WalletStackTintName | WalletStackTint): WalletStackTint {
  if (!tint) return WALLET_TINTS.sky;
  if (typeof tint === 'string') return WALLET_TINTS[tint];
  return tint;
}

function rubberBand(overshoot: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0 || overshoot === 0) return 0;
  const banded = (1 - 1 / ((Math.abs(overshoot) * coefficient) / limit + 1)) * limit;
  return overshoot < 0 ? -banded : banded;
}

function project(position: number, velocity: number, decelerationRate = 0.99): number {
  return position + ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);
}

// Deterministic Code-style crisp barcode bars derived from pass code text.
function buildBarcodeBars(code: string): number[] {
  const bars: number[] = [2, 1, 1, 2, 1, 1];
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    bars.push(
      ((ch >> 0) & 1) + 1,
      ((ch >> 1) & 1) + 1,
      ((ch >> 2) & 1) + 1,
      ((ch >> 3) & 1) + 1
    );
  }
  bars.push(2, 1, 2, 1, 2);
  return bars;
}

function PassBarcode({ code }: { code: string }) {
  const bars = useMemo(() => buildBarcodeBars(code), [code]);
  const totalWidth = useMemo(() => bars.reduce((a, b) => a + b, 0), [bars]);

  const rects: { x: number; w: number }[] = [];
  let cursor = 0;
  bars.forEach((w, idx) => {
    if (idx % 2 === 0) {
      rects.push({ x: cursor, w });
    }
    cursor += w;
  });

  return (
    <svg
      viewBox={`0 0 ${totalWidth} 36`}
      className="w-full max-w-[260px] h-[54px] block mx-auto"
      preserveAspectRatio="none"
      shapeRendering="crispEdges"
      aria-hidden="true"
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={0} width={r.w} height={36} fill="#0A0A0A" />
      ))}
    </svg>
  );
}

interface PassMeasure {
  header: number;
  compact: number;
  code: number;
}

export function WalletStack({
  passes,
  selection,
  onSelectionChange,
  cornerRadius = 22,
  sliver = 10,
  pileDepth = 4,
  className = '',
}: WalletStackProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const headerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const compactRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const codeRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const [viewportHeight, setViewportHeight] = useState(420);
  const [metrics, setMetrics] = useState<Record<string, PassMeasure>>({});
  const [lastPresented, setLastPresented] = useState<string | null>(null);
  const [dragY, setDragY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [budOutId, setBudOutId] = useState<string | null>(null);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
  }>({
    active: false,
    pointerId: -1,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
  });

  const presentedID = useMemo(() => {
    if (!selection) return null;
    return passes.some((p) => p.id === selection) ? selection : null;
  }, [passes, selection]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Track bloom/gather timing for the glass close bubble.
  useEffect(() => {
    if (presentedID) {
      setLastPresented(presentedID);
      if (reducedMotion) {
        setBudOutId(presentedID);
        return;
      }
      const timer = window.setTimeout(() => setBudOutId(presentedID), 140);
      return () => window.clearTimeout(timer);
    }
    setBudOutId(null);
  }, [presentedID, reducedMotion]);

  // Close presented pass on Escape key.
  useEffect(() => {
    if (!presentedID) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onSelectionChange(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [presentedID, onSelectionChange]);

  const measureAll = useCallback(() => {
    const vp = viewportRef.current;
    if (vp && vp.clientHeight > 0) {
      setViewportHeight((prev) => (Math.abs(prev - vp.clientHeight) > 1 ? vp.clientHeight : prev));
    }

    setMetrics((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const pass of passes) {
        const hEl = headerRefs.current[pass.id];
        const cEl = compactRefs.current[pass.id];
        const codeEl = codeRefs.current[pass.id];
        const header = hEl ? Math.ceil(hEl.offsetHeight) : prev[pass.id]?.header ?? 72;
        const compact = cEl ? Math.ceil(cEl.offsetHeight) : prev[pass.id]?.compact ?? 140;
        const code = codeEl ? Math.ceil(codeEl.scrollHeight) : prev[pass.id]?.code ?? 0;
        const old = prev[pass.id];
        if (!old || old.header !== header || old.compact !== compact || old.code !== code) {
          next[pass.id] = { header, compact, code };
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }, [passes]);

  useLayoutEffect(() => {
    measureAll();
  }, [measureAll, presentedID]);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(measureAll);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [measureAll]);

  // Compute exact SwiftUI-style stack geometry.
  const layout = useMemo(() => {
    const count = passes.length;
    if (count === 0) {
      return { restY: [] as number[], contentHeight: 0, passTop: 0, pileTop: 0, pileCount: 0, presentedIndex: -1 };
    }

    const headers = passes.map((p) => metrics[p.id]?.header || 72);
    const tightest = headers.map((h) => Math.max(h - HEADER_BOTTOM + 6, h * 0.72));
    const lastHeight = metrics[passes[count - 1].id]?.compact || 148;
    const bottomRoom = 16;
    const loose = headers.slice(0, -1).reduce((a, b) => a + b, 0);
    const tight = tightest.slice(0, -1).reduce((a, b) => a + b, 0);
    const room = Math.max(viewportHeight, 320) - lastHeight - bottomRoom;
    const give = loose - tight > 0.5 ? Math.min(Math.max((room - tight) / (loose - tight), 0), 1) : 1;

    let y = 0;
    const restY = headers.map((_, i) => {
      const curr = y;
      y += tightest[i] + (headers[i] - tightest[i]) * give;
      return curr;
    });
    const restHeight = (restY[count - 1] ?? 0) + lastHeight + bottomRoom;

    if (!presentedID) {
      return { restY, contentHeight: restHeight, passTop: 0, pileTop: 0, pileCount: 0, presentedIndex: -1 };
    }

    const presentedIndex = passes.findIndex((p) => p.id === presentedID);
    const passTop = CLOSE_ROW;
    const m = metrics[presentedID] ?? { header: 72, compact: 148, code: 132 };
    const fullHeight = m.compact + (passes[presentedIndex]?.code ? m.code : 0);
    const pileCount = Math.min(count - 1, pileDepth);
    const front = 16;
    const stacked = Math.max(pileCount - 1, 0) * sliver + front;
    const atBottom = viewportHeight - stacked;
    const clear = passTop + fullHeight + 20;
    const pileTop = Math.max(atBottom, clear);
    const contentHeight = Math.max(restHeight, pileTop + stacked + 6);

    return { restY, contentHeight, passTop, pileTop, pileCount, presentedIndex };
  }, [passes, metrics, viewportHeight, presentedID, pileDepth, sliver]);

  const handlePassPointerDown = (e: React.PointerEvent<HTMLDivElement>, passId: string) => {
    if (passId !== presentedID) return;
    if ((e.target as HTMLElement).closest('a, button')) return;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: performance.now(),
      velocityY: 0,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePassPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    const now = performance.now();
    const dt = Math.max(1, now - d.lastTime);
    d.velocityY = ((e.clientY - d.lastY) / dt) * 1000;
    d.lastY = e.clientY;
    d.lastTime = now;
    const translation = e.clientY - d.startY;
    setDragY(translation >= 0 ? translation : rubberBand(translation, 40));
  };

  const handlePassPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragStateRef.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    d.active = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    const finalDrag = d.lastY - d.startY;
    const projected = project(finalDrag, d.velocityY);
    setIsDragging(false);
    setDragY(0);
    if (finalDrag > RETURN_THRESHOLD || (projected > RETURN_THRESHOLD && d.velocityY > 400)) {
      onSelectionChange(null);
    }
  };

  const budVisible = presentedID !== null && budOutId === presentedID;

  return (
    <div
      ref={viewportRef}
      className={`relative w-full overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      <div
        className="relative w-full"
        style={{ height: Math.max(layout.contentHeight, 1) }}
      >
        {passes.map((pass, index) => {
          const isPresented = pass.id === presentedID;
          const isOther = presentedID !== null && !isPresented;
          const tint = resolveTint(pass.tint);
          const quietOpacity = tint.isDark ? 0.92 : 0.66;

          let y = layout.restY[index] ?? 0;
          let scale = 1;
          let depth = 0;

          if (presentedID !== null) {
            if (isPresented) {
              y = layout.passTop + dragY;
              scale = 1;
            } else {
              depth = passes.reduce(
                (acc, _, idx) => (idx > index && idx !== layout.presentedIndex ? acc + 1 : acc),
                0
              );
              const shown = Math.min(depth, Math.max(0, layout.pileCount - 1));
              const lift = Math.min(Math.max(dragY, 0) / RETURN_THRESHOLD, 1) * 14;
              y = layout.pileTop + (layout.pileCount - 1 - shown) * sliver - lift;
              scale = 1 - 0.04 * (shown + 1);
            }
          }

          const isLeading = pass.id === (presentedID ?? lastPresented);
          const order =
            presentedID === null
              ? passes.reduce(
                  (acc, p, idx) => (idx < index && p.id !== lastPresented ? acc + 1 : acc),
                  0
                )
              : depth;
          const rank = isLeading ? 0 : 1 + Math.min(order, 4);
          const duration = reducedMotion ? 160 : 440 + rank * 38;
          const easing = isPresented
            ? 'cubic-bezier(0.22, 1.06, 0.36, 1)'
            : 'cubic-bezier(0.24, 1.08, 0.36, 1)';

          return (
            <div
              key={pass.id}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                top: 0,
                zIndex: isPresented ? 40 : index + 1,
                transform: `translate3d(0, ${y}px, 0) scale(${scale})`,
                transformOrigin: 'top center',
                transition:
                  isDragging && isPresented
                    ? 'none'
                    : `transform ${duration}ms ${easing}`,
              }}
              onPointerDown={(e) => handlePassPointerDown(e, pass.id)}
              onPointerMove={handlePassPointerMove}
              onPointerUp={handlePassPointerUp}
              onPointerCancel={handlePassPointerUp}
              className={isPresented ? 'touch-none cursor-grab active:cursor-grabbing' : ''}
            >
              {/* Clear glass close bubble budding out above top-right corner */}
              {isPresented && (
                <button
                  type="button"
                  aria-label="Close pass"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectionChange(null);
                  }}
                  className="apple-glass-card absolute right-0 inline-flex items-center justify-center rounded-full text-black cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                  style={{
                    width: CLOSE_SIDE,
                    height: CLOSE_SIDE,
                    top: -(CLOSE_SIDE + 10),
                    transform: budVisible
                      ? 'translate3d(0, 0, 0) scale(1)'
                      : 'translate3d(0, 32px, 0) scale(0.72)',
                    opacity: budVisible ? 1 : 0,
                    transition: reducedMotion
                      ? 'opacity 140ms ease'
                      : budVisible
                        ? 'transform 520ms cubic-bezier(0.22, 1.18, 0.36, 1), opacity 240ms ease'
                        : 'transform 320ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease',
                  }}
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}

              <div
                role="button"
                tabIndex={isOther ? -1 : 0}
                aria-expanded={isPresented}
                onClick={() => {
                  if (!presentedID) onSelectionChange(pass.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    if (!presentedID) onSelectionChange(pass.id);
                  }
                }}
                style={{
                  backgroundColor: tint.fill,
                  color: tint.ink,
                  borderRadius: cornerRadius,
                  boxShadow: tint.isDark
                    ? '0 10px 26px -10px rgba(0, 0, 0, 0.34), inset 0 0 0 0.5px rgba(255, 255, 255, 0.16)'
                    : '0 10px 26px -12px rgba(0, 0, 0, 0.16), inset 0 0 0 0.5px rgba(0, 0, 0, 0.11)',
                }}
                className={`w-full text-left select-none overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                  !presentedID
                    ? 'cursor-pointer transition-transform duration-150 active:scale-[0.985]'
                    : isOther
                      ? 'pointer-events-none'
                      : ''
                }`}
              >
                <div
                  ref={(el) => {
                    compactRefs.current[pass.id] = el;
                  }}
                >
                  {/* Header strip */}
                  <div
                    ref={(el) => {
                      headerRefs.current[pass.id] = el;
                    }}
                    className="flex items-center gap-3 px-[18px] pt-4 pb-4"
                  >
                    {pass.icon && (
                      <div
                        className="w-10 h-10 rounded-[12px] shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: tint.ink, color: tint.fill }}
                        aria-hidden="true"
                      >
                        {pass.icon}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p
                        className={`font-semibold text-[15px] leading-[1.2] tracking-[-0.01em] ${
                          isPresented ? 'line-clamp-2' : 'truncate'
                        }`}
                      >
                        {pass.title}
                      </p>
                      {pass.subtitle && (
                        <p
                          className={`text-[12.5px] leading-[1.25] mt-0.5 ${
                            isPresented ? 'line-clamp-2' : 'truncate'
                          }`}
                          style={{ opacity: quietOpacity }}
                        >
                          {pass.subtitle}
                        </p>
                      )}
                    </div>
                    {pass.headerField && (
                      <div className="text-right shrink-0">
                        <p
                          className="text-[12px] uppercase tracking-[0.06em]"
                          style={{ opacity: quietOpacity }}
                        >
                          {pass.headerField.label}
                        </p>
                        <p className="font-mono text-[14px] font-semibold tabular-nums leading-[1.2] mt-0.5">
                          {pass.headerField.value}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Fields */}
                  {pass.fields && pass.fields.length > 0 && (
                    <div className="px-[18px] pt-1 pb-[18px] flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
                      {pass.fields.map((field) => (
                        <div key={field.label} className="min-w-0">
                          <p
                            className="text-[12px] uppercase tracking-[0.06em]"
                            style={{ opacity: quietOpacity }}
                          >
                            {field.label}
                          </p>
                          <p className="text-[14px] font-medium tabular-nums mt-0.5">
                            {field.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Expandable code & action area */}
                {pass.code && (
                  <div
                    ref={(el) => {
                      codeRefs.current[pass.id] = el;
                    }}
                    style={{
                      maxHeight: isPresented ? 240 : 0,
                      opacity: isPresented ? 1 : 0,
                      transition: reducedMotion
                        ? 'opacity 140ms ease'
                        : isPresented
                          ? 'max-height 380ms cubic-bezier(0.22, 1, 0.36, 1), opacity 280ms ease 100ms'
                          : 'max-height 260ms cubic-bezier(0.4, 0, 1, 1), opacity 120ms ease',
                    }}
                    className="overflow-hidden"
                  >
                    <div className="px-[18px] pt-0.5 pb-5 space-y-3">
                      <div className="rounded-[12px] bg-[#FFFFFF] px-4 py-3.5 text-[#0A0A0A]">
                        <PassBarcode code={pass.code} />
                        <p className="text-[12px] tracking-[0.06em] text-center text-[#0A0A0A] mt-2 truncate">
                          {pass.code}
                        </p>
                      </div>
                      {pass.actionLabel && (
                        pass.actionHref ? (
                          <a
                            href={pass.actionHref}
                            onClick={(e) => {
                              e.stopPropagation();
                              pass.onAction?.();
                            }}
                            className={`w-full inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[13.5px] font-semibold cursor-pointer transition-opacity hover:opacity-85 ${
                              tint.isDark
                                ? 'bg-[#FFFFFF] text-[#0A0A0A]'
                                : 'bg-[#0A0A0A] text-[#FFFFFF]'
                            }`}
                          >
                            {pass.actionLabel}
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              pass.onAction?.();
                            }}
                            className={`w-full inline-flex items-center justify-center rounded-[12px] px-4 py-2.5 text-[13.5px] font-semibold cursor-pointer transition-opacity hover:opacity-85 ${
                              tint.isDark
                                ? 'bg-[#FFFFFF] text-[#0A0A0A]'
                                : 'bg-[#0A0A0A] text-[#FFFFFF]'
                            }`}
                          >
                            {pass.actionLabel}
                          </button>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Tappable overlay over the sliver pile to put the presented pass back */}
        {presentedID !== null && layout.pileCount > 0 && (
          <button
            type="button"
            aria-label="Other passes — put back"
            onClick={() => onSelectionChange(null)}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: layout.pileTop - 8,
              height: Math.max(layout.contentHeight - layout.pileTop + 12, 48),
              zIndex: 35,
            }}
            className="bg-transparent border-0 cursor-pointer"
          />
        )}
      </div>
    </div>
  );
}
