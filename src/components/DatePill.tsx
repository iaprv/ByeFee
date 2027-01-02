// Ported & adapted from SwiftUI DatePill.swift (SwiftPieces)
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

import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export interface DatePillProps {
  /** Accessible label read by screen readers, e.g. "Payment date" or "Check-in". */
  label?: string;
  /** Selected day. Only its calendar day is changed; time-of-day is preserved. */
  value: Date;
  onChange: (date: Date) => void;
  /** Optional minimum selectable day (inclusive). */
  minDate?: Date;
  /** Optional maximum selectable day (inclusive). */
  maxDate?: Date;
  /** Optional callback returning true if a day should display a subtle marker dot. */
  markedDays?: (date: Date) => boolean;
  /** Optional footer rendered at the bottom of the expanded panel (e.g. due renewals). */
  footer?: ReactNode;
  /** Optional surface rendered directly underneath the expanded panel (stays inside outside-click boundary). */
  belowPanel?: ReactNode;
  /** Keeps the panel open after picking a day (useful when inspecting a footer list). */
  keepOpenOnPick?: boolean;
  /** Optional accent color for the flowing disc (defaults to high-contrast ink). */
  accentColor?: string;
  /** Optional text color on top of the flowing disc. */
  onAccentColor?: string;
  /** Horizontal alignment of the blooming month panel relative to the pill. */
  align?: 'start' | 'center' | 'end';
  /** Shows an icon-only compact pill on extra-small (<640px) screens. */
  compactOnMobile?: boolean;
  /** Optional callback fired whenever the calendar panel opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Incrementing this counter closes the panel if open (e.g. after page navigation). */
  closeSignal?: number;
  disabled?: boolean;
  className?: string;
}

const PANEL_WIDTH = 300;
const ROW_HEIGHT = 38;
const PANEL_PAD_X = 12;
const DISC_SIZE = 34;
const HEADER_HEIGHT = 56;
const WEEKDAY_HEIGHT = 24;
const PANEL_PAD_BOTTOM = 10;
const JOINED_GAP = 6;
const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatPillDate(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

function formatMonthYear(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function DatePill({
  label = 'Date',
  value,
  onChange,
  minDate,
  maxDate,
  markedDays,
  footer,
  belowPanel,
  keepOpenOnPick = false,
  accentColor,
  onAccentColor,
  align = 'center',
  compactOnMobile = false,
  onOpenChange,
  closeSignal,
  disabled = false,
  className = '',
}: DatePillProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLButtonElement | null>(null);
  const gridInnerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const shellTimerRef = useRef<number | null>(null);
  const shellRafRef = useRef<number | null>(null);
  const turnRef = useRef(0);

  const [isOpen, setIsOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [out, setOut] = useState(false);
  const [shown, setShown] = useState<Date>(() => value);
  const [month, setMonth] = useState<Date>(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const [pillSize, setPillSize] = useState({ width: 146, height: 44 });
  const [gridInnerWidth, setGridInnerWidth] = useState(PANEL_WIDTH - PANEL_PAD_X * 2);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [pressed, setPressed] = useState(false);

  const today = useMemo(() => startOfDay(new Date()), []);
  const minDay = useMemo(() => (minDate ? startOfDay(minDate) : null), [minDate]);
  const maxDay = useMemo(() => (maxDate ? startOfDay(maxDate) : null), [maxDate]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Keep pill label in sync when external value changes while closed or when keeping panel open
  useEffect(() => {
    if ((!isOpen || keepOpenOnPick) && !isSameDay(value, shown)) {
      setShown(value);
      setMonth(new Date(value.getFullYear(), value.getMonth(), 1));
    }
  }, [value, isOpen, keepOpenOnPick, shown]);

  // Measure pill dimensions for the grow/drain shell animation
  useEffect(() => {
    const el = pillRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setPillSize({ width: rect.width, height: rect.height });
      }
    };
    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
  }, [shown, compactOnMobile]);

  const clearTimers = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (shellTimerRef.current !== null) {
      window.clearTimeout(shellTimerRef.current);
      shellTimerRef.current = null;
    }
    if (shellRafRef.current !== null) {
      window.cancelAnimationFrame(shellRafRef.current);
      shellRafRef.current = null;
    }
  };

  useEffect(() => clearTimers, []);

  const grow = useCallback(() => {
    const myTurn = ++turnRef.current;
    setPresent(true);
    if (shellTimerRef.current !== null) {
      window.clearTimeout(shellTimerRef.current);
      shellTimerRef.current = null;
    }
    if (shellRafRef.current !== null) {
      window.cancelAnimationFrame(shellRafRef.current);
    }
    shellRafRef.current = window.requestAnimationFrame(() => {
      shellRafRef.current = null;
      if (turnRef.current !== myTurn) return;
      setOut(true);
    });
  }, []);

  const drain = useCallback(() => {
    const myTurn = ++turnRef.current;
    setOut(false);
    if (shellTimerRef.current !== null) window.clearTimeout(shellTimerRef.current);
    shellTimerRef.current = window.setTimeout(() => {
      if (turnRef.current !== myTurn) return;
      setPresent(false);
    }, reduceMotion ? 180 : 420);
  }, [reduceMotion]);

  const closeMenu = useCallback(
    (syncShown = true) => {
      clearTimers();
      setIsOpen(false);
      onOpenChange?.(false);
      drain();
      if (syncShown) setShown(value);
    },
    [drain, onOpenChange, value]
  );

  // Close cleanly when the host signals a route transition.
  const prevCloseSignalRef = useRef(closeSignal);
  useEffect(() => {
    if (closeSignal !== undefined && closeSignal !== prevCloseSignalRef.current) {
      prevCloseSignalRef.current = closeSignal;
      if (isOpen) {
        closeMenu(true);
      }
    }
  }, [closeSignal, isOpen, closeMenu]);

  const toggle = () => {
    if (disabled) return;
    clearTimers();
    if (isOpen) {
      closeMenu(true);
    } else {
      const el = pillRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setPillSize({ width: rect.width, height: rect.height });
        }
      }
      setMonth(new Date(value.getFullYear(), value.getMonth(), 1));
      setIsOpen(true);
      onOpenChange?.(true);
      grow();
    }
  };

  // Close on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        closeMenu(true);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeMenu(true);
        pillRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, closeMenu]);

  // Measure the inner 7-column grid width so the active disc slides via pure GPU translate3d.
  useEffect(() => {
    if (!present) return;
    const el = gridInnerRef.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setGridInnerWidth(w);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [present]);

  const hasBelow = Boolean(belowPanel);
  const headerH = hasBelow ? 48 : HEADER_HEIGHT;
  const weekdayH = hasBelow ? 22 : WEEKDAY_HEIGHT;
  const rowH = hasBelow ? 34 : ROW_HEIGHT;
  const padBottom = hasBelow ? 8 : PANEL_PAD_BOTTOM;
  const discSize = hasBelow ? 30 : DISC_SIZE;

  const year = month.getFullYear();
  const monthIdx = month.getMonth();
  const firstDayOfMonth = useMemo(() => new Date(year, monthIdx, 1), [year, monthIdx]);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const lead = firstDayOfMonth.getDay();
  const rows = Math.ceil((lead + daysInMonth) / 7);
  const gridHeight = headerH + weekdayH + rows * rowH + padBottom;

  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => new Date(year, monthIdx, i + 1)),
    [year, monthIdx, daysInMonth]
  );

  const pickedIdx = days.findIndex((d) => isSameDay(d, value));
  const discCell = pickedIdx >= 0 ? lead + pickedIdx : -1;

  const dayAllowed = (d: Date) => {
    const target = startOfDay(d);
    if (minDay && target < minDay) return false;
    if (maxDay && target > maxDay) return false;
    return true;
  };

  const monthAllowed = (targetMonth: Date) => {
    const monthStart = new Date(targetMonth.getFullYear(), targetMonth.getMonth(), 1);
    const monthEnd = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0, 23, 59, 59);
    if (minDay && monthEnd < minDay) return false;
    if (maxDay && monthStart > maxDay) return false;
    return true;
  };

  const canPrev = monthAllowed(new Date(year, monthIdx - 1, 1));
  const canNext = monthAllowed(new Date(year, monthIdx + 1, 1));

  const shiftMonth = (step: number) => {
    const target = new Date(year, monthIdx + step, 1);
    if (!monthAllowed(target)) return;
    setMonth(target);
  };

  const handlePick = (day: Date) => {
    if (!dayAllowed(day)) return;
    const nextDate = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
      value.getMilliseconds()
    );
    if (!isSameDay(nextDate, value)) {
      onChange(nextDate);
    }
    if (keepOpenOnPick) {
      setShown(nextDate);
      return;
    }
    clearTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
      onOpenChange?.(false);
      drain();
      closeTimerRef.current = window.setTimeout(() => {
        setShown(nextDate);
      }, reduceMotion ? 60 : 180);
    }, reduceMotion ? 100 : 340);
  };

  // Pure pixel coordinates so panel morphs smoothly with zero transform conflicts
  const openX =
    align === 'start'
      ? 0
      : align === 'end'
        ? pillSize.width - PANEL_WIDTH
        : (pillSize.width - PANEL_WIDTH) / 2;

  // Apple Liquid Glass surface tokens for both the calendar pill bar and blooming month panel
  const pillGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.14) 0%, rgba(255, 255, 255, 0.04) 55%, rgba(255, 255, 255, 0.08) 100%)',
        backgroundColor: 'rgba(18, 18, 22, 0.54)',
        border: '1px solid rgba(255, 255, 255, 0.20)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.28), inset 0 -1px 0 rgba(255, 255, 255, 0.06), 0 10px 28px rgba(0, 0, 0, 0.42)',
        backdropFilter: 'blur(24px) saturate(175%)',
        WebkitBackdropFilter: 'blur(24px) saturate(175%)',
      }
    : {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.84) 0%, rgba(255, 255, 255, 0.52) 60%, rgba(255, 255, 255, 0.68) 100%)',
        backgroundColor: 'rgba(255, 255, 255, 0.46)',
        border: '1px solid rgba(255, 255, 255, 0.72)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(0, 0, 0, 0.06), 0 10px 26px rgba(0, 0, 0, 0.12)',
        backdropFilter: 'blur(24px) saturate(175%)',
        WebkitBackdropFilter: 'blur(24px) saturate(175%)',
      };

  const panelGlassBgImage = isDark
    ? 'linear-gradient(155deg, rgba(255, 255, 255, 0.12) 0%, rgba(255, 255, 255, 0.03) 52%, rgba(255, 255, 255, 0.06) 100%)'
    : 'linear-gradient(155deg, rgba(255, 255, 255, 0.86) 0%, rgba(255, 255, 255, 0.58) 55%, rgba(255, 255, 255, 0.72) 100%)';
  const panelBg = isDark ? 'rgba(18, 18, 22, 0.66)' : 'rgba(255, 255, 255, 0.62)';
  const panelBorder = isDark ? 'rgba(255, 255, 255, 0.18)' : 'rgba(0, 0, 0, 0.10)';
  const panelShadow = isDark
    ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), inset 0 -1px 0 rgba(255, 255, 255, 0.05), 0 24px 56px rgba(0, 0, 0, 0.62), 0 2px 10px rgba(0, 0, 0, 0.38)'
    : 'inset 0 1px 0 rgba(255, 255, 255, 0.94), inset 0 -1px 0 rgba(0, 0, 0, 0.04), 0 20px 46px rgba(0, 0, 0, 0.16), 0 2px 8px rgba(0, 0, 0, 0.06)';
  const resolvedAccent = accentColor ?? (isDark ? '#ffffff' : '#0a0a0a');
  const resolvedOnAccent = onAccentColor ?? (isDark ? '#0a0a0a' : '#ffffff');
  const ink = isDark ? '#fafafa' : '#0a0a0a';
  const secondaryInk = isDark ? '#b5b3ae' : '#404040';
  const disabledInk = isDark ? '#545458' : '#b8b8b8';
  const todayInk = isDark ? '#60a5fa' : '#2563eb';
  const pressScale = pressed && !reduceMotion ? 0.955 : 1;

  return (
    <div
      ref={containerRef}
      className={`relative inline-flex flex-col ${isOpen || present ? 'z-50' : 'z-10'} ${
        disabled ? 'opacity-45 pointer-events-none' : ''
      } ${className}`}
    >
      <button
        ref={pillRef}
        type="button"
        aria-label={`${label}: ${shown.toLocaleDateString('en-IN', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        })}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={toggle}
        onPointerDown={() => setPressed(true)}
        onPointerUp={() => setPressed(false)}
        onPointerLeave={() => setPressed(false)}
        onPointerCancel={() => setPressed(false)}
        style={{
          ...pillGlassStyle,
          color: ink,
          transform: `scale(${pressScale})`,
          transition: reduceMotion ? 'none' : 'transform 160ms cubic-bezier(0.22, 1.3, 0.36, 1)',
        }}
        className={`inline-flex items-center justify-center gap-2 font-medium cursor-pointer select-none whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
          compactOnMobile
            ? 'h-[34px] w-[34px] rounded-full sm:w-auto sm:min-w-[168px] sm:h-[44px] sm:px-4 sm:rounded-[18px]'
            : 'h-[44px] px-4 rounded-[18px]'
        } text-[13px] sm:text-[14px]`}
      >
        <Calendar
          className="w-[14px] h-[14px] sm:w-[16px] sm:h-[16px] shrink-0"
          style={{ color: isDark ? 'rgba(255,255,255,0.78)' : 'rgba(10,10,10,0.72)' }}
          aria-hidden="true"
        />
        <span
          key={shown.toDateString()}
          className={`font-medium tabular-nums tracking-[-0.01em] ${
            compactOnMobile ? 'hidden sm:inline' : ''
          }`}
        >
          {formatPillDate(shown)}
        </span>
      </button>

      {present && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: `${PANEL_WIDTH}px`,
            maxWidth: 'calc(100vw - 24px)',
            transform: `translate3d(${openX}px, ${pillSize.height + JOINED_GAP}px, 0)`,
            pointerEvents: out ? 'auto' : 'none',
          }}
          className="z-50 flex flex-col gap-2 max-h-[calc(100dvh-68px)] sm:max-h-[calc(100dvh-80px)] overflow-y-auto overscroll-contain pb-3"
        >
          <div
            role="dialog"
            aria-label={`${label} calendar`}
            style={{
              width: '100%',
              backgroundImage: panelGlassBgImage,
              backgroundColor: panelBg,
              border: `1px solid ${panelBorder}`,
              boxShadow: panelShadow,
              backdropFilter: 'blur(18px) saturate(160%)',
              WebkitBackdropFilter: 'blur(18px) saturate(160%)',
              borderRadius: '22px',
              transform: reduceMotion
                ? `scale(${out ? 1 : 0.96})`
                : out
                  ? 'scale(1)'
                  : `scale(${Math.max(0.35, pillSize.width / PANEL_WIDTH)}, 0.16)`,
              transformOrigin:
                align === 'start' ? 'top left' : align === 'end' ? 'top right' : 'top center',
              opacity: out ? 1 : 0,
              pointerEvents: out ? 'auto' : 'none',
              transition: reduceMotion
                ? 'opacity 180ms ease, transform 180ms ease'
                : out
                  ? 'transform 420ms cubic-bezier(0.22, 1.15, 0.36, 1), opacity 180ms ease'
                  : 'transform 300ms cubic-bezier(0.4, 0, 1, 1), opacity 200ms ease 60ms',
            }}
            className="overflow-hidden shrink-0"
          >
          <div
            style={{
              width: '100%',
              opacity: out ? 1 : 0,
              transform: reduceMotion ? 'none' : out ? 'translate3d(0, 0, 0)' : 'translate3d(0, -6px, 0)',
              transition: out
                ? 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1) 40ms, transform 280ms cubic-bezier(0.22, 1, 0.36, 1) 30ms'
                : 'opacity 100ms ease-out, transform 120ms ease-out',
            }}
            className="flex flex-col"
          >
            {/* Header */}
            <div
              style={{ height: `${headerH}px` }}
              className="flex items-center justify-between pl-[18px] pr-2 shrink-0"
            >
              <span
                style={{ color: ink }}
                className="font-display font-semibold text-[15.5px] tracking-[-0.015em]"
              >
                {formatMonthYear(month)}
              </span>
              <div className="flex items-center">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                  style={{ color: canPrev ? secondaryInk : disabledInk }}
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center hover:bg-black/[0.06] disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-colors active:scale-[0.92]"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => shiftMonth(1)}
                  aria-label="Next month"
                  style={{ color: canNext ? secondaryInk : disabledInk }}
                  className="w-10 h-10 rounded-full inline-flex items-center justify-center hover:bg-black/[0.06] disabled:hover:bg-transparent cursor-pointer disabled:cursor-not-allowed transition-colors active:scale-[0.92]"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Weekday labels */}
            <div
              style={{
                height: `${weekdayH}px`,
                paddingLeft: `${PANEL_PAD_X}px`,
                paddingRight: `${PANEL_PAD_X}px`,
                color: secondaryInk,
              }}
              className="grid grid-cols-7 items-center text-center shrink-0"
              aria-hidden="true"
            >
              {WEEKDAYS.map((w, i) => (
                <span key={i} className="text-[11.5px] font-medium">
                  {w}
                </span>
              ))}
            </div>

            {/* Day grid with single flowing circular disc */}
            <div
              style={{
                height: `${rows * rowH + padBottom}px`,
                paddingLeft: `${PANEL_PAD_X}px`,
                paddingRight: `${PANEL_PAD_X}px`,
                paddingBottom: `${padBottom}px`,
              }}
              className="relative shrink-0"
            >
              <div
                ref={gridInnerRef}
                style={{ height: `${rows * rowH}px`, minHeight: `${gridHeight - headerH - weekdayH - padBottom}px` }}
                className="relative w-full"
              >
                {discCell >= 0 && (() => {
                  const colWidth = gridInnerWidth / 7;
                  const discX = (discCell % 7) * colWidth + (colWidth - discSize) / 2;
                  const discY = Math.floor(discCell / 7) * rowH + (rowH - discSize) / 2;
                  return (
                    <span
                      aria-hidden="true"
                      style={{
                        width: `${discSize}px`,
                        height: `${discSize}px`,
                        backgroundColor: resolvedAccent,
                        transform: `translate3d(${discX.toFixed(2)}px, ${discY}px, 0)`,
                        transition: reduceMotion
                          ? 'none'
                          : 'transform 300ms cubic-bezier(0.22, 1.2, 0.36, 1)',
                      }}
                      className="pointer-events-none absolute top-0 left-0 rounded-full will-change-transform"
                    />
                  );
                })()}

                {days.map((day, idx) => {
                  const cell = lead + idx;
                  const col = cell % 7;
                  const row = Math.floor(cell / 7);
                  const chosen = isSameDay(day, value);
                  const allowed = dayAllowed(day);
                  const isToday = isSameDay(day, today);
                  const isMarked = markedDays ? markedDays(day) : false;

                  return (
                    <button
                      key={`${day.getFullYear()}-${day.getMonth()}-${day.getDate()}`}
                      type="button"
                      disabled={!allowed}
                      onClick={() => handlePick(day)}
                      aria-label={day.toLocaleDateString('en-IN', {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      })}
                      aria-pressed={chosen}
                      style={{
                        left: `${(col / 7) * 100}%`,
                        width: 'calc(100% / 7)',
                        height: `${rowH}px`,
                        transform: `translate3d(0, ${row * rowH}px, 0)`,
                        color: chosen
                          ? resolvedOnAccent
                          : !allowed
                            ? disabledInk
                            : isToday
                              ? todayInk
                              : ink,
                      }}
                      className={`absolute top-0 flex flex-col items-center justify-center font-mono text-[13.5px] font-medium tabular-nums cursor-pointer disabled:cursor-not-allowed transition-colors duration-200 active:scale-[0.92] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-black rounded-full ${
                        isToday && !chosen ? 'underline underline-offset-2 font-semibold' : ''
                      }`}
                    >
                      <span className="leading-none">{day.getDate()}</span>
                      {isMarked && !chosen && (
                        <span
                          aria-hidden="true"
                          style={{ backgroundColor: todayInk }}
                          className="absolute bottom-[3px] w-[4px] h-[4px] rounded-full"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {footer && (
              <div
                style={{ borderTop: `1px solid ${panelBorder}` }}
                className={`px-3.5 text-[12.5px] ${hasBelow ? 'py-2' : 'py-2.5'}`}
              >
                {footer}
              </div>
            )}
          </div>
          </div>

          {belowPanel && (
            <div
              style={{
                opacity: out ? 1 : 0,
                transform: reduceMotion
                  ? 'none'
                  : out
                    ? 'translate3d(0, 0, 0) scale(1)'
                    : 'translate3d(0, -10px, 0) scale(0.96)',
                transition: reduceMotion
                  ? 'opacity 180ms ease'
                  : out
                    ? 'transform 420ms cubic-bezier(0.22, 1.15, 0.36, 1) 50ms, opacity 240ms ease 60ms'
                    : 'transform 220ms ease-in, opacity 140ms ease',
              }}
              className="w-full shrink-0"
            >
              {belowPanel}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
