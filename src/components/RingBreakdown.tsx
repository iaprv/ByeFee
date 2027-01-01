// Ported & adapted from SwiftUI RingBreakdown.swift (SwiftPieces)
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
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTheme } from '../context/ThemeContext';

export interface RingBreakdownSlice {
  id: string;
  label: string;
  value: number;
  /** Optional custom fill color for this slice when unselected. */
  color?: string;
  /** Optional extra metadata shown inline in the legend (e.g. yearly equivalent). */
  meta?: string;
  /** Optional small badge text shown next to the label (e.g. "2 plans"). */
  badge?: string;
}

export interface RingBreakdownStyle {
  blocks: string[];
  rest: string;
  ink: string;
  text: string;
  muted: string;
  lens: string;
  selected: string | null;
  gap: number;
  cornerRadius: number;
}

export interface RingBreakdownProps {
  slices: RingBreakdownSlice[];
  /** Ring stroke thickness in SVG coordinate units (out of 280×280 viewBox). */
  thickness?: number;
  /** Optional override color for the first slice. */
  tint?: string;
  /** Formatter for the center readout and legend value. */
  formatValue: (value: number) => string;
  /** Whether to render the interactive legend chips below the ring. */
  showsLegend?: boolean;
  /** Optional controlled selection id. */
  selection?: string | null;
  /** Optional callback invoked when the selection changes. */
  onSelectionChange?: (id: string | null) => void;
  /** Optional override for the color style palette. */
  styleOverride?: Partial<RingBreakdownStyle>;
  /** Accessible label describing what the chart breaks down. */
  ariaLabel?: string;
  /** Label shown in the center pill when nothing is selected. */
  totalLabel?: string;
  className?: string;
}

const LIGHT_STYLE: RingBreakdownStyle = {
  blocks: ['#0A0A0A', '#4A4A48', '#767674', '#9A9A98', '#BCBCBA', '#D4D4D2'],
  rest: '#ECECEC',
  ink: '#0A0A0A',
  text: '#0A0A0A',
  muted: '#404040',
  lens: '#FFFFFF',
  selected: '#FF0000',
  gap: 4,
  cornerRadius: 5,
};

const DARK_STYLE: RingBreakdownStyle = {
  blocks: ['#FAFAFA', '#C4C4C6', '#9A9A9C', '#7A7A7C', '#5E5E60', '#4A4A4C'],
  rest: '#2E2E2E',
  ink: '#FAFAFA',
  text: '#FAFAFA',
  muted: '#B8B8B8',
  lens: '#3A3A3C',
  selected: '#FF0000',
  gap: 4,
  cornerRadius: 5,
};

const SVG_SIZE = 280;
const SVG_CENTER = SVG_SIZE / 2;
const OUTER_RADIUS = 128;

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeRingSlicePath(
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  startDeg: number,
  endDeg: number,
  gap: number
): string {
  const outerInsetDeg = (gap / 2 / outerRadius) * (180 / Math.PI);
  const innerInsetDeg = (gap / 2 / innerRadius) * (180 / Math.PI);
  const sOut = startDeg + outerInsetDeg;
  const eOut = endDeg - outerInsetDeg;
  const sIn = startDeg + innerInsetDeg;
  const eIn = endDeg - innerInsetDeg;

  if (eIn <= sIn || eOut <= sOut) return '';

  // Single slice full circle safeguard (leave tiny seam so rounded ends draw cleanly)
  const clampedOutSpan = Math.min(eOut - sOut, 359.4);
  const clampedInSpan = Math.min(eIn - sIn, 359.4);
  const actualEOut = sOut + clampedOutSpan;
  const actualEIn = sIn + clampedInSpan;
  const largeOuter = clampedOutSpan > 180 ? 1 : 0;
  const largeInner = clampedInSpan > 180 ? 1 : 0;

  const p1 = polarToCartesian(cx, cy, outerRadius, sOut);
  const p2 = polarToCartesian(cx, cy, outerRadius, actualEOut);
  const p3 = polarToCartesian(cx, cy, innerRadius, actualEIn);
  const p4 = polarToCartesian(cx, cy, innerRadius, sIn);

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerRadius.toFixed(2)} ${outerRadius.toFixed(2)} 0 ${largeOuter} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerRadius.toFixed(2)} ${innerRadius.toFixed(2)} 0 ${largeInner} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

function splitDecimals(formatted: string): { whole: string; fraction: string } {
  const match = formatted.match(/^(.*?)(\.\d{1,2})([^\d]*)$/);
  if (!match) return { whole: formatted, fraction: '' };
  return {
    whole: match[1] + match[3],
    fraction: match[2],
  };
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

export function RingBreakdown({
  slices,
  thickness = 34,
  tint,
  formatValue,
  showsLegend = true,
  selection: controlledSelection,
  onSelectionChange,
  styleOverride,
  ariaLabel = 'Breakdown chart',
  totalLabel = 'Total',
  className = '',
}: RingBreakdownProps) {
  const { theme } = useTheme();
  const reduceMotion = usePrefersReducedMotion();
  const [internalSelection, setInternalSelection] = useState<string | null>(null);
  const [sweepProgress, setSweepProgress] = useState(0);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const isScrubbingRef = useRef(false);
  const tapInHoleRef = useRef(false);
  const sweptRef = useRef(false);
  const maskIdRef = useRef(`ring-sweep-${Math.random().toString(36).slice(2, 9)}`);

  const baseStyle = theme === 'dark' ? DARK_STYLE : LIGHT_STYLE;
  const style: RingBreakdownStyle = useMemo(
    () => ({
      ...baseStyle,
      ...styleOverride,
      blocks: styleOverride?.blocks ?? baseStyle.blocks,
    }),
    [baseStyle, styleOverride]
  );

  const selectedId =
    controlledSelection !== undefined ? controlledSelection : internalSelection;

  const setSelection = useCallback(
    (nextId: string | null) => {
      if (controlledSelection === undefined) {
        setInternalSelection(nextId);
      }
      onSelectionChange?.(nextId);
    },
    [controlledSelection, onSelectionChange]
  );

  const cleanSlices = useMemo(
    () => slices.filter((s) => Number.isFinite(s.value) && s.value > 0),
    [slices]
  );

  const total = useMemo(
    () => cleanSlices.reduce((sum, s) => sum + s.value, 0),
    [cleanSlices]
  );

  // Clear selection if its slice disappears
  useEffect(() => {
    if (selectedId && !cleanSlices.some((s) => s.id === selectedId)) {
      setSelection(null);
    }
  }, [cleanSlices, selectedId, setSelection]);

  const currentSlice = useMemo(
    () => cleanSlices.find((s) => s.id === selectedId) ?? null,
    [cleanSlices, selectedId]
  );

  const colorForIndex = useCallback(
    (index: number, slice: RingBreakdownSlice) => {
      if (slice.color) return slice.color;
      if (index === 0 && tint) return tint;
      if (style.blocks.length === 0) return tint ?? '#0A0A0A';
      return style.blocks[index % style.blocks.length];
    },
    [style.blocks, tint]
  );

  // Sweep-in clockwise from 12 o'clock on mount / when data arrives into an empty ring
  useEffect(() => {
    if (total <= 0) {
      sweptRef.current = false;
      setSweepProgress(0);
      return;
    }
    if (sweptRef.current) return;
    sweptRef.current = true;
    if (reduceMotion) {
      setSweepProgress(1);
      return;
    }
    let rafId = 0;
    const startTime = performance.now();
    const duration = 700;
    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      // Fast start, smooth non-overshooting settle (mirrors SwiftUI .spring(duration: 0.7, bounce: 0))
      const eased = 1 - Math.pow(1 - t, 3.6);
      setSweepProgress(eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [total, reduceMotion]);

  const arcs = useMemo(() => {
    if (total <= 0) return [];
    const effectiveGap = cleanSlices.length === 1 ? 0 : style.gap;
    const corner = Math.max(0, style.cornerRadius);
    const drawnOuter = OUTER_RADIUS - corner;
    const drawnThickness = Math.max(8, thickness - corner * 2);
    const drawnInner = Math.max(12, drawnOuter - drawnThickness);
    const drawnGap = effectiveGap + (cleanSlices.length === 1 ? 0 : corner * 2);

    let cursor = -90;
    return cleanSlices.map((slice, index) => {
      const span = (slice.value / total) * 360;
      const startDeg = cursor;
      const endDeg = cursor + span;
      cursor = endDeg;
      const midRad = (((startDeg + endDeg) / 2) * Math.PI) / 180;
      const d = describeRingSlicePath(
        SVG_CENTER,
        SVG_CENTER,
        drawnOuter,
        drawnInner,
        startDeg,
        endDeg,
        drawnGap
      );
      return {
        slice,
        index,
        startDeg,
        endDeg,
        midRad,
        d,
        baseColor: colorForIndex(index, slice),
      };
    });
  }, [cleanSlices, total, thickness, style.gap, style.cornerRadius, colorForIndex]);

  const pickSliceFromPointer = useCallback(
    (clientX: number, clientY: number, isDownEvent: boolean) => {
      const svg = svgRef.current;
      if (!svg || total <= 0) return;
      const rect = svg.getBoundingClientRect();
      const scale = rect.width / SVG_SIZE;
      const dx = (clientX - rect.left) / scale - SVG_CENTER;
      const dy = (clientY - rect.top) / scale - SVG_CENTER;
      const dist = Math.hypot(dx, dy);

      if (isDownEvent && dist < OUTER_RADIUS - thickness * 1.3) {
        tapInHoleRef.current = true;
        return;
      }
      if (dist < OUTER_RADIUS - thickness * 1.6 || dist > OUTER_RADIUS * 1.25) {
        return;
      }
      tapInHoleRef.current = false;
      let degrees = (Math.atan2(dy, dx) * 180) / Math.PI;
      if (degrees < -90) degrees += 360;
      const hit =
        arcs.find((a) => degrees >= a.startDeg && degrees < a.endDeg) ??
        arcs[arcs.length - 1];
      if (hit && hit.slice.id !== selectedId) {
        setSelection(hit.slice.id);
      }
    },
    [arcs, selectedId, setSelection, thickness, total]
  );

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isScrubbingRef.current = true;
    tapInHoleRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore pointer capture errors on synthetic events
    }
    pickSliceFromPointer(e.clientX, e.clientY, true);
  };

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!isScrubbingRef.current) return;
    pickSliceFromPointer(e.clientX, e.clientY, false);
  };

  const handlePointerUp = () => {
    if (tapInHoleRef.current) {
      setSelection(null);
    }
    isScrubbingRef.current = false;
    tapInHoleRef.current = false;
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (cleanSlices.length === 0) return;
    const currentIndex = cleanSlices.findIndex((s) => s.id === selectedId);
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = Math.min(currentIndex + 1, cleanSlices.length - 1);
      setSelection(cleanSlices[next].id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const next = currentIndex <= 0 ? cleanSlices.length - 1 : currentIndex - 1;
      setSelection(cleanSlices[next].id);
    } else if (e.key === 'Escape' && selectedId !== null) {
      e.preventDefault();
      setSelection(null);
    }
  };

  const activeValue = currentSlice ? currentSlice.value : total;
  const formattedActive = formatValue(activeValue);
  const parts = splitDecimals(formattedActive);
  const activeSharePct =
    currentSlice && total > 0 ? Math.round((currentSlice.value / total) * 100) : null;
  const anySelected = currentSlice !== null;

  // Sweeping mask circle parameters
  const maskRadius = SVG_CENTER / 2;
  const maskCircumference = 2 * Math.PI * maskRadius;
  const maskDashOffset = maskCircumference * (1 - sweepProgress);

  // Liquid glass surface tokens matching theme
  const glassSurfaceBg =
    theme === 'dark' ? 'rgba(42, 42, 46, 0.84)' : 'rgba(255, 255, 255, 0.88)';
  const glassBorder =
    theme === 'dark' ? '1px solid rgba(255, 255, 255, 0.14)' : '1px solid rgba(0, 0, 0, 0.1)';
  const glassShadow =
    theme === 'dark' ? '0 8px 20px rgba(0, 0, 0, 0.45)' : '0 8px 20px rgba(0, 0, 0, 0.08)';

  const liftTransition = reduceMotion
    ? 'opacity 200ms ease'
    : 'transform 420ms cubic-bezier(0.22, 1.38, 0.38, 1), fill 320ms ease, filter 320ms ease';
  const restTransition = reduceMotion
    ? 'opacity 200ms ease'
    : 'transform 320ms cubic-bezier(0.2, 0.9, 0.25, 1), fill 380ms ease 40ms, filter 280ms ease';

  return (
    <div className={`flex flex-col items-center gap-5 w-full min-w-0 ${className}`}>
      {/* Ring */}
      <div
        role="group"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-describedby={`${maskIdRef.current}-value`}
        onKeyDown={handleKeyDown}
        className="relative w-full max-w-[270px] sm:max-w-[290px] aspect-square select-none touch-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black rounded-full"
      >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
          className="w-full h-full overflow-visible cursor-pointer"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        >
          <defs>
            <mask id={maskIdRef.current}>
              <circle
                cx={SVG_CENTER}
                cy={SVG_CENTER}
                r={maskRadius}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={SVG_SIZE}
                strokeDasharray={maskCircumference}
                strokeDashoffset={reduceMotion ? 0 : maskDashOffset}
                transform={`rotate(-90 ${SVG_CENTER} ${SVG_CENTER})`}
              />
            </mask>
          </defs>

          <g mask={`url(#${maskIdRef.current})`}>
            {arcs.map((arc) => {
              const isSelected = arc.slice.id === selectedId;
              const stepped = anySelected && !isSelected;
              const liftPx = isSelected && !reduceMotion ? 6 : 0;
              const tx = Math.cos(arc.midRad) * liftPx;
              const ty = Math.sin(arc.midRad) * liftPx;
              const fillColor = stepped
                ? style.rest
                : isSelected
                  ? style.selected ?? arc.baseColor
                  : arc.baseColor;

              return (
                <path
                  key={arc.slice.id}
                  d={arc.d}
                  fill={fillColor}
                  stroke={fillColor}
                  strokeWidth={style.cornerRadius * 2}
                  strokeLinejoin="round"
                  style={{
                    transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`,
                    transformOrigin: `${SVG_CENTER}px ${SVG_CENTER}px`,
                    transition: isSelected ? liftTransition : restTransition,
                    filter:
                      isSelected && !reduceMotion
                        ? 'drop-shadow(0 8px 14px rgba(0, 0, 0, 0.16))'
                        : 'none',
                  }}
                />
              );
            })}
          </g>
        </svg>

        {/* Center liquid-glass readout (outside the sweep mask) */}
        <div
          id={`${maskIdRef.current}-value`}
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center"
        >
          {/* Label pill + budding share chip */}
          <div className="inline-flex items-center justify-center max-w-full">
            <span
              className="inline-flex items-center justify-center h-[26px] px-2.5 rounded-[11px] text-[10.5px] sm:text-[11px] font-medium uppercase tracking-[0.1em] truncate max-w-[116px] backdrop-blur-md"
              style={{
                color: style.muted,
                backgroundColor: glassSurfaceBg,
                border: glassBorder,
                boxShadow: glassShadow,
              }}
            >
              {currentSlice ? currentSlice.label : totalLabel}
            </span>
            <span
              aria-hidden={!anySelected}
              className="inline-flex items-center justify-center h-[26px] rounded-[11px] font-mono text-[11.5px] font-medium tabular-nums backdrop-blur-md overflow-hidden"
              style={{
                color: style.ink,
                backgroundColor: anySelected ? style.lens : glassSurfaceBg,
                border: anySelected ? glassBorder : '1px solid transparent',
                boxShadow: anySelected ? glassShadow : 'none',
                marginLeft: anySelected ? '4px' : '0px',
                paddingLeft: anySelected ? '8px' : '0px',
                paddingRight: anySelected ? '8px' : '0px',
                maxWidth: anySelected ? '58px' : '0px',
                opacity: anySelected ? 1 : 0,
                transform: anySelected || reduceMotion ? 'scale(1)' : 'scale(0.72)',
                transition: reduceMotion
                  ? 'opacity 200ms ease'
                  : 'max-width 420ms cubic-bezier(0.22, 1.22, 0.38, 1), margin-left 420ms cubic-bezier(0.22, 1.22, 0.38, 1), padding 360ms ease, opacity 220ms ease, transform 420ms cubic-bezier(0.22, 1.22, 0.38, 1)',
              }}
            >
              {activeSharePct !== null ? `${activeSharePct}%` : ''}
            </span>
          </div>

          <p
            className="mt-1.5 font-mono font-medium text-[26px] sm:text-[30px] leading-[1.08] tracking-[-0.03em] tabular-nums max-w-full truncate"
            style={{ color: style.text }}
          >
            <span>{parts.whole}</span>
            {parts.fraction && (
              <span style={{ color: style.muted }}>{parts.fraction}</span>
            )}
          </p>
        </div>
      </div>

      {/* Interactive liquid-glass legend chips */}
      {showsLegend && cleanSlices.length > 0 && (
        <ul className="w-full space-y-2" aria-label={`${ariaLabel} legend`}>
          {cleanSlices.map((slice, index) => {
            const isSelected = slice.id === selectedId;
            const stepped = anySelected && !isSelected;
            const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
            const swatchColor = isSelected
              ? style.selected ?? colorForIndex(index, slice)
              : colorForIndex(index, slice);

            return (
              <li key={slice.id} className="w-full min-w-0">
                <button
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelection(isSelected ? null : slice.id)}
                  className="w-full min-h-[44px] flex flex-wrap sm:flex-nowrap items-center gap-x-2.5 gap-y-0.5 rounded-[16px] px-3.5 py-2 text-left cursor-pointer backdrop-blur-md active:scale-[0.985] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                  style={{
                    backgroundColor: isSelected ? style.lens : glassSurfaceBg,
                    border: isSelected
                      ? theme === 'dark'
                        ? '1px solid rgba(255, 255, 255, 0.28)'
                        : '1px solid rgba(0, 0, 0, 0.22)'
                      : glassBorder,
                    boxShadow: isSelected ? glassShadow : 'none',
                    color: isSelected ? style.ink : style.text,
                    opacity: stepped ? 0.62 : 1,
                    transition: reduceMotion
                      ? 'opacity 180ms ease'
                      : 'opacity 320ms ease, background-color 280ms ease, border-color 280ms ease, transform 180ms ease',
                  }}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-[5px] shrink-0"
                    style={{ backgroundColor: swatchColor }}
                    aria-hidden="true"
                  />
                  <span
                    className={`min-w-0 flex-1 text-[13.5px] sm:text-[14px] break-words ${
                      isSelected ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    <span className="inline-flex flex-wrap items-center gap-1.5">
                      <span>{slice.label}</span>
                      {slice.badge && (
                        <span
                          className="inline-block text-[10.5px] uppercase tracking-[0.04em] font-semibold px-1.5 py-0.5 rounded-[5px] leading-none"
                          style={{
                            border:
                              theme === 'dark'
                                ? '1px solid rgba(255,255,255,0.22)'
                                : '1px solid rgba(0,0,0,0.18)',
                            color: style.muted,
                          }}
                        >
                          {slice.badge}
                        </span>
                      )}
                    </span>
                    {slice.meta && (
                      <span
                        className="block font-mono text-[11px] font-normal tabular-nums mt-0.5"
                        style={{ color: style.muted }}
                      >
                        {slice.meta}
                      </span>
                    )}
                  </span>
                  <span className="flex items-baseline gap-2 ml-auto shrink-0 font-mono tabular-nums">
                    <span className="text-[13px] sm:text-[13.5px] font-medium">
                      {formatValue(slice.value)}
                    </span>
                    <span
                      className="text-[12px] w-[36px] text-right"
                      style={{ color: isSelected ? style.ink : style.muted }}
                    >
                      {pct}%
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
