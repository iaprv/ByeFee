// Ported & adapted from SwiftUI GlassActionMenu.swift (SwiftPieces)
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

import { Check, Plus, X } from 'lucide-react';
import { type ComponentType, useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../context/ThemeContext';

export interface GlassActionMenuItem {
  id: string;
  label: string;
  icon: ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  active?: boolean;
  onSelect: () => void;
}

export interface GlassActionMenuProps {
  items: GlassActionMenuItem[];
  arrangement?: 'linear' | 'arc';
  triggerSize?: number;
  itemSize?: number;
  spacing?: number;
  confirmsAction?: boolean;
  className?: string;
}

type Phase = 'collapsed' | 'expanding' | 'open' | 'hovering' | 'firing' | 'collapsing';

// Matches PieceMotion.rubberBand(_:limit:coefficient:)
function rubberBand(overshoot: number, limit: number, coefficient = 0.55): number {
  if (limit <= 0 || overshoot === 0) return 0;
  const banded = (1 - 1 / ((Math.abs(overshoot) * coefficient) / limit + 1)) * limit;
  return overshoot < 0 ? -banded : banded;
}

const HOME_SCALE = 0.72;
const SPLIT_TRANSITION = 'transform 560ms cubic-bezier(0.22, 1.24, 0.36, 1), opacity 220ms ease';
const HOME_TRANSITION = 'transform 420ms cubic-bezier(0.4, 0, 0.2, 1), opacity 220ms ease';
const REDUCED_TRANSITION = 'opacity 180ms ease, transform 180ms ease';

export function GlassActionMenu({
  items,
  arrangement = 'arc',
  triggerSize = 56,
  itemSize = 48,
  spacing = 18,
  confirmsAction = true,
  className = '',
}: GlassActionMenuProps) {
  const { theme } = useTheme();
  const isDark = theme === 'dark';

  const rootRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);
  const pressTimerRef = useRef<number | null>(null);
  const holdRef = useRef<{
    pointerId: number;
    pressed: boolean;
    longPressed: boolean;
    centerX: number;
    centerY: number;
  }>({
    pointerId: -1,
    pressed: false,
    longPressed: false,
    centerX: 0,
    centerY: 0,
  });

  const [phase, setPhase] = useState<Phase>('collapsed');
  const [bubblesMounted, setBubblesMounted] = useState(false);
  const [bubbleOut, setBubbleOut] = useState<boolean[]>(() => items.map(() => false));
  const [labelOut, setLabelOut] = useState<boolean[]>(() => items.map(() => false));
  const [hovered, setHovered] = useState<number | null>(null);
  const [returning, setReturning] = useState<number | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [triggerPressed, setTriggerPressed] = useState(false);
  const [hoverLean, setHoverLean] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [reduceMotion, setReduceMotion] = useState(false);

  const isOpen = phase !== 'collapsed' && phase !== 'collapsing';
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const returningRef = useRef(returning);
  returningRef.current = returning;
  const hoveredRef = useRef(hovered);
  hoveredRef.current = hovered;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduceMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const clearChoreography = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const clearPressTimer = useCallback(() => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  useEffect(
    () => () => {
      clearChoreography();
      clearPressTimer();
    },
    [clearChoreography, clearPressTimer]
  );

  // Sync arrays if items length changes
  useEffect(() => {
    setBubbleOut((prev) => (prev.length === items.length ? prev : items.map(() => false)));
    setLabelOut((prev) => (prev.length === items.length ? prev : items.map(() => false)));
  }, [items.length]);

  const getTarget = useCallback(
    (index: number) => {
      const reach = triggerSize / 2 + spacing + itemSize / 2;
      if (arrangement === 'linear') {
        return { x: 0, y: -(reach + index * (itemSize + spacing)) };
      }
      const steps = Math.max(items.length - 1, 1);
      const halfStep = (Math.PI / 2) / steps / 2;
      const isCompact = itemSize < 44;
      const radius = Math.max(
        reach + (isCompact ? 26 : 44),
        (itemSize + spacing) / 2 / Math.sin(halfStep),
        isCompact ? 104 : 148
      );
      const angle = Math.PI / 2 + (Math.PI / 2) * (index / steps);
      return {
        x: Math.cos(angle) * radius,
        y: -Math.sin(angle) * radius,
      };
    },
    [arrangement, itemSize, items.length, spacing, triggerSize]
  );

  const getHome = useCallback(
    (index: number) => {
      const t = getTarget(index);
      const len = Math.max(Math.hypot(t.x, t.y), 1);
      const inset = Math.max((triggerSize - itemSize * HOME_SCALE) / 2 - 2, 0);
      return {
        x: (t.x / len) * inset,
        y: (t.y / len) * inset,
      };
    },
    [getTarget, itemSize, triggerSize]
  );

  const nameAbove = useCallback(
    (index: number) => arrangement === 'arc' && index === 0 && items.length > 2,
    [arrangement, items.length]
  );

  const expand = useCallback(() => {
    clearChoreography();
    setPhase('expanding');
    setConfirming(false);
    setReturning(null);
    setHovered(null);
    setBubblesMounted(true);
    setBubbleOut(items.map(() => false));
    setLabelOut(items.map(() => false));

    const t0 = window.setTimeout(() => {
      items.forEach((_, i) => {
        const delay = reduceMotion ? 0 : i * 48;
        const tb = window.setTimeout(() => {
          setBubbleOut((prev) => {
            const next = [...prev];
            next[i] = true;
            return next;
          });
        }, delay);
        timersRef.current.push(tb);
      });

      const labelStart = reduceMotion ? 0 : 150;
      const tl0 = window.setTimeout(() => {
        items.forEach((_, i) => {
          const delay = reduceMotion ? 0 : i * 42;
          const tl = window.setTimeout(() => {
            setLabelOut((prev) => {
              const next = [...prev];
              next[i] = true;
              return next;
            });
          }, delay);
          timersRef.current.push(tl);
        });
        const tOpen = window.setTimeout(() => {
          setPhase((cur) => (cur === 'expanding' ? 'open' : cur));
        }, reduceMotion ? 120 : items.length * 42 + 120);
        timersRef.current.push(tOpen);
      }, labelStart);
      timersRef.current.push(tl0);
    }, 20);
    timersRef.current.push(t0);
  }, [clearChoreography, items, reduceMotion]);

  const collapse = useCallback(
    (chosenOverride?: number | null) => {
      clearChoreography();
      const chosen = chosenOverride !== undefined ? chosenOverride : returningRef.current;
      setPhase('collapsing');
      setHovered(null);
      setHoverLean({ x: 0, y: 0 });

      // Names melt in first, farthest first
      const revLabels = items.map((_, i) => i).reverse();
      revLabels.forEach((idx, order) => {
        const tl = window.setTimeout(() => {
          setLabelOut((prev) => {
            const next = [...prev];
            next[idx] = false;
            return next;
          });
        }, reduceMotion ? 0 : order * 28);
        timersRef.current.push(tl);
      });

      // Then bubbles melt home, farthest first; chosen fired bubble melts home LAST
      const others = items.map((_, i) => i).filter((i) => i !== chosen).reverse();
      const gatherOrder = chosen !== null && chosen !== undefined ? [...others, chosen] : others;
      const bubbleDelayBase = reduceMotion ? 0 : 80;

      gatherOrder.forEach((idx, order) => {
        const tb = window.setTimeout(() => {
          setBubbleOut((prev) => {
            const next = [...prev];
            next[idx] = false;
            return next;
          });
        }, bubbleDelayBase + (reduceMotion ? 0 : order * 38));
        timersRef.current.push(tb);
      });

      if (chosen !== null && chosen !== undefined) {
        const confirmDelay = reduceMotion ? 160 : bubbleDelayBase + others.length * 38 + 240;
        const tc = window.setTimeout(() => {
          setReturning(null);
          if (confirmsAction) setConfirming(true);
        }, confirmDelay);
        timersRef.current.push(tc);
      }

      const unmountDelay = reduceMotion
        ? 220
        : bubbleDelayBase + gatherOrder.length * 38 + 440;
      const tu = window.setTimeout(() => {
        setBubblesMounted(false);
        setPhase('collapsed');
      }, unmountDelay);
      timersRef.current.push(tu);

      if (chosen !== null && chosen !== undefined && confirmsAction) {
        const tReset = window.setTimeout(() => {
          setConfirming(false);
        }, unmountDelay + 820);
        timersRef.current.push(tReset);
      }
    },
    [clearChoreography, confirmsAction, items, reduceMotion]
  );

  const toggle = useCallback(() => {
    if (isOpen) collapse();
    else expand();
  }, [collapse, expand, isOpen]);

  const fire = useCallback(
    (index: number) => {
      if (!isOpen || returningRef.current !== null) return;
      const item = items[index];
      if (!item) return;
      setHovered(index);
      setReturning(index);
      setPhase('firing');
      const tf = window.setTimeout(() => {
        item.onSelect();
        collapse(index);
      }, 130);
      timersRef.current.push(tf);
    },
    [collapse, isOpen, items]
  );

  // Escape key closes open menu
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        collapse();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapse, isOpen]);

  const findItemAtPoint = (clientX: number, clientY: number): number | null => {
    const h = holdRef.current;
    const hitRadius = itemSize / 2 + 12;
    for (let i = 0; i < items.length; i += 1) {
      const t = getTarget(i);
      const dist = Math.hypot(clientX - (h.centerX + t.x), clientY - (h.centerY + t.y));
      if (dist <= hitRadius) return i;
    }
    return null;
  };

  const handleTriggerPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const rect = rootRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : e.clientX;
    const cy = rect ? rect.top + rect.height / 2 : e.clientY;

    holdRef.current = {
      pointerId: e.pointerId,
      pressed: true,
      longPressed: false,
      centerX: cx,
      centerY: cy,
    };
    setTriggerPressed(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);

    clearPressTimer();
    if (phaseRef.current === 'collapsed') {
      pressTimerRef.current = window.setTimeout(() => {
        if (!holdRef.current.pressed) return;
        holdRef.current.longPressed = true;
        expand();
      }, 350);
    }
  };

  const handleTriggerPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const h = holdRef.current;
    if (!h.pressed || e.pointerId !== h.pointerId) return;
    if (
      phaseRef.current === 'collapsed' ||
      phaseRef.current === 'collapsing' ||
      returningRef.current !== null
    ) {
      return;
    }
    const hit = findItemAtPoint(e.clientX, e.clientY);
    if (hit !== hoveredRef.current) {
      setHovered(hit);
      if (hit !== null) setPhase('hovering');
      else if (phaseRef.current === 'hovering') setPhase('open');
    }
    if (hit !== null && !reduceMotion) {
      const t = getTarget(hit);
      const dx = e.clientX - (h.centerX + t.x);
      const dy = e.clientY - (h.centerY + t.y);
      const dist = Math.hypot(dx, dy);
      if (dist > 0.5) {
        const pull = rubberBand(dist, 4);
        setHoverLean({ x: (dx / dist) * pull, y: (dy / dist) * pull });
      } else {
        setHoverLean({ x: 0, y: 0 });
      }
    } else {
      setHoverLean({ x: 0, y: 0 });
    }
  };

  const handleTriggerPointerUp = (e: React.PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const h = holdRef.current;
    if (!h.pressed || e.pointerId !== h.pointerId) return;
    clearPressTimer();
    h.pressed = false;
    setTriggerPressed(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);

    if (cancelled) {
      setHovered(null);
      setHoverLean({ x: 0, y: 0 });
      if (phaseRef.current === 'hovering') setPhase('open');
      return;
    }

    const activeHover = hoveredRef.current;
    const menuOpen = phaseRef.current !== 'collapsed' && phaseRef.current !== 'collapsing';
    if (activeHover !== null && menuOpen) {
      fire(activeHover);
    } else if (!h.longPressed) {
      toggle();
    } else if (phaseRef.current === 'hovering') {
      setPhase('open');
    }
  };

  // Liquid Glass surfaces adapted for pure black dark mode & crisp light mode
  const triggerGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.28) 0%, rgba(255, 255, 255, 0.11) 55%, rgba(255, 255, 255, 0.18) 100%)',
        backgroundColor: 'rgba(24, 24, 28, 0.62)',
        border: '1px solid rgba(255, 255, 255, 0.34)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.50), inset 0 -1px 0 rgba(255, 255, 255, 0.10), 0 12px 32px rgba(0, 0, 0, 0.58)',
        backdropFilter: 'blur(24px) saturate(185%)',
        WebkitBackdropFilter: 'blur(24px) saturate(185%)',
        color: '#60a5fa',
      }
    : {
        backgroundImage:
          'linear-gradient(145deg, rgba(28, 28, 34, 0.92) 0%, rgba(10, 10, 14, 0.82) 60%, rgba(22, 22, 28, 0.88) 100%)',
        backgroundColor: 'rgba(10, 10, 14, 0.82)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.32), inset 0 -1px 0 rgba(0, 0, 0, 0.22), 0 12px 28px rgba(0, 0, 0, 0.26)',
        backdropFilter: 'blur(24px) saturate(180%)',
        WebkitBackdropFilter: 'blur(24px) saturate(180%)',
        color: '#60a5fa',
      };

  const bubbleGlassStyle = (active?: boolean) =>
    isDark
      ? {
          backgroundImage: active
            ? 'linear-gradient(145deg, rgba(96, 165, 250, 0.30) 0%, rgba(59, 130, 246, 0.12) 100%)'
            : 'linear-gradient(145deg, rgba(255, 255, 255, 0.18) 0%, rgba(255, 255, 255, 0.05) 60%, rgba(255, 255, 255, 0.10) 100%)',
          backgroundColor: active ? 'rgba(20, 32, 52, 0.72)' : 'rgba(20, 20, 24, 0.68)',
          border: active
            ? '1px solid rgba(96, 165, 250, 0.58)'
            : '1px solid rgba(255, 255, 255, 0.24)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.34), inset 0 -1px 0 rgba(255, 255, 255, 0.06), 0 10px 26px rgba(0, 0, 0, 0.55)',
          backdropFilter: 'blur(24px) saturate(185%)',
          WebkitBackdropFilter: 'blur(24px) saturate(185%)',
          color: active ? '#93c5fd' : '#fafafa',
        }
      : {
          backgroundImage: active
            ? 'linear-gradient(145deg, rgba(37, 99, 235, 0.18) 0%, rgba(255, 255, 255, 0.72) 100%)'
            : 'linear-gradient(145deg, rgba(255, 255, 255, 0.90) 0%, rgba(255, 255, 255, 0.58) 60%, rgba(255, 255, 255, 0.74) 100%)',
          backgroundColor: 'rgba(255, 255, 255, 0.56)',
          border: active
            ? '1px solid rgba(37, 99, 235, 0.45)'
            : '1px solid rgba(0, 0, 0, 0.12)',
          boxShadow:
            'inset 0 1px 0 rgba(255, 255, 255, 0.96), inset 0 -1px 0 rgba(0, 0, 0, 0.05), 0 10px 26px rgba(0, 0, 0, 0.14)',
          backdropFilter: 'blur(24px) saturate(185%)',
          WebkitBackdropFilter: 'blur(24px) saturate(185%)',
          color: active ? '#2563eb' : '#0a0a0a',
        };

  const labelGlassStyle = isDark
    ? {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.05) 100%)',
        backgroundColor: 'rgba(20, 20, 24, 0.72)',
        border: '1px solid rgba(255, 255, 255, 0.22)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 8px 20px rgba(0, 0, 0, 0.48)',
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        color: '#fafafa',
      }
    : {
        backgroundImage:
          'linear-gradient(145deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0.66) 100%)',
        backgroundColor: 'rgba(255, 255, 255, 0.66)',
        border: '1px solid rgba(0, 0, 0, 0.10)',
        boxShadow:
          'inset 0 1px 0 rgba(255, 255, 255, 0.96), 0 8px 20px rgba(0, 0, 0, 0.12)',
        backdropFilter: 'blur(22px) saturate(180%)',
        WebkitBackdropFilter: 'blur(22px) saturate(180%)',
        color: '#0a0a0a',
      };

  const showOpenGlyph = isOpen || returning !== null;
  const triggerScale = triggerPressed && !reduceMotion ? 0.92 : 1;

  return (
    <>
      {/* Dimming scrim while open */}
      {phase !== 'collapsed' && (
        <div
          aria-hidden="true"
          onClick={() => collapse()}
          style={{
            backgroundColor: isDark ? 'rgba(0, 0, 0, 0.56)' : 'rgba(0, 0, 0, 0.26)',
            opacity: phase === 'collapsing' ? 0 : 1,
            pointerEvents: phase === 'collapsing' ? 'none' : 'auto',
            transition: 'opacity 260ms ease',
          }}
          className="fixed inset-0 z-[65]"
        />
      )}

      <div
        ref={rootRef}
        style={{ width: `${triggerSize}px`, height: `${triggerSize}px` }}
        className={`relative z-[70] ${className}`}
      >
        {/* Action bubbles fanning in an arc (or linear stack) */}
        {bubblesMounted &&
          items.map((item, index) => {
            const Icon = item.icon;
            const out = Boolean(bubbleOut[index]);
            const lOut = Boolean(labelOut[index]);
            const lifted = hovered === index || returning === index;
            const t = getTarget(index);
            const h = getHome(index);
            const above = nameAbove(index);
            const scale = reduceMotion
              ? 1
              : !out
                ? HOME_SCALE
                : returning === index
                  ? 1.2
                  : lifted
                    ? 1.12
                    : 1;
            const posX = reduceMotion ? t.x : out ? t.x : h.x;
            const posY = reduceMotion ? t.y : out ? t.y : h.y;
            const leanX = hovered === index && phase === 'hovering' && !reduceMotion ? hoverLean.x : 0;
            const leanY = hovered === index && phase === 'hovering' && !reduceMotion ? hoverLean.y : 0;

            return (
              <div
                key={item.id}
                style={{
                  width: `${itemSize}px`,
                  height: `${itemSize}px`,
                  top: `${(triggerSize - itemSize) / 2}px`,
                  left: `${(triggerSize - itemSize) / 2}px`,
                  transform: `translate3d(${(posX + leanX).toFixed(1)}px, ${(posY + leanY).toFixed(1)}px, 0)`,
                  transition: reduceMotion
                    ? REDUCED_TRANSITION
                    : out
                      ? SPLIT_TRANSITION
                      : HOME_TRANSITION,
                  zIndex: lifted ? 20 : 10,
                }}
                className="absolute"
              >
                {/* Clickable name pill budding cleanly from the action bubble (above top bubble, left of others) */}
                <button
                  type="button"
                  onClick={() => fire(index)}
                  onMouseEnter={() => {
                    if (isOpen && returning === null) setHovered(index);
                  }}
                  onMouseLeave={() => {
                    if (hovered === index) setHovered(null);
                  }}
                  tabIndex={lOut ? 0 : -1}
                  aria-hidden={!lOut}
                  style={{
                    ...labelGlassStyle,
                    borderRadius: '9999px',
                    bottom: above ? 'calc(100% + 10px)' : undefined,
                    top: above ? undefined : '50%',
                    left: above ? '50%' : undefined,
                    right: above ? undefined : 'calc(100% + 10px)',
                    transform: above
                      ? `translate3d(-50%, ${lOut ? '0px' : '10px'}, 0) scale(${lOut ? 1 : 0.78})`
                      : `translate3d(${lOut ? '0px' : '12px'}, -50%, 0) scale(${lOut ? 1 : 0.78})`,
                    transformOrigin: above ? 'bottom center' : 'right center',
                    opacity: lOut ? 1 : 0,
                    pointerEvents: lOut ? 'auto' : 'none',
                    transition: reduceMotion
                      ? 'opacity 160ms ease'
                      : lOut
                        ? 'transform 420ms cubic-bezier(0.22, 1.2, 0.36, 1), opacity 200ms ease'
                        : 'transform 200ms cubic-bezier(0.4, 0, 1, 1), opacity 140ms ease',
                  }}
                  className="absolute px-2.5 sm:px-3 h-[24px] sm:h-[28px] inline-flex items-center justify-center text-[11px] sm:text-[12px] font-medium tracking-[-0.01em] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
                >
                  {item.label}
                </button>

                {/* Action bubble button */}
                <button
                  type="button"
                  onClick={() => fire(index)}
                  onMouseEnter={() => {
                    if (isOpen && returning === null) setHovered(index);
                  }}
                  onMouseLeave={() => {
                    if (hovered === index) setHovered(null);
                  }}
                  aria-label={item.label}
                  aria-current={item.active ? 'page' : undefined}
                  tabIndex={out ? 0 : -1}
                  style={{
                    ...bubbleGlassStyle(item.active),
                    borderRadius: '9999px',
                    transform: `scale(${scale})`,
                    opacity: reduceMotion ? (out ? 1 : 0) : out ? 1 : 0.85,
                    transition: reduceMotion
                      ? REDUCED_TRANSITION
                      : 'transform 280ms cubic-bezier(0.22, 1.32, 0.36, 1), opacity 220ms ease',
                    outline:
                      reduceMotion && lifted
                        ? `2.5px solid ${isDark ? '#fafafa' : '#0a0a0a'}`
                        : undefined,
                    outlineOffset: reduceMotion && lifted ? '2px' : undefined,
                  }}
                  className={`w-full h-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black ${
                    out ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <Icon
                    aria-hidden
                    className={`w-[16px] h-[16px] sm:w-[20px] sm:h-[20px] shrink-0 transition-opacity duration-200 ${
                      out ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}

        {/* Main anchor trigger bubble */}
        <button
          type="button"
          aria-label={isOpen ? 'Close page menu' : 'Open page menu'}
          aria-expanded={isOpen}
          onPointerDown={handleTriggerPointerDown}
          onPointerMove={handleTriggerPointerMove}
          onPointerUp={(e) => handleTriggerPointerUp(e, false)}
          onPointerCancel={(e) => handleTriggerPointerUp(e, true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggle();
            }
          }}
          style={{
            ...triggerGlassStyle,
            width: `${triggerSize}px`,
            height: `${triggerSize}px`,
            borderRadius: '9999px',
            transform: `scale(${triggerScale})`,
            transition: reduceMotion
              ? 'none'
              : 'transform 220ms cubic-bezier(0.22, 1.3, 0.36, 1)',
          }}
          className="relative z-30 flex items-center justify-center cursor-pointer select-none touch-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
        >
          <span
            style={{
              transform: confirming
                ? 'scale(1)'
                : showOpenGlyph && !reduceMotion
                  ? 'rotate(45deg)'
                  : 'rotate(0deg)',
              transition: reduceMotion
                ? 'none'
                : 'transform 280ms cubic-bezier(0.22, 1.25, 0.36, 1)',
            }}
            className="inline-flex items-center justify-center"
          >
            {confirming ? (
              <Check className="w-[18px] h-[18px] sm:w-[22px] sm:h-[22px]" aria-hidden="true" />
            ) : showOpenGlyph && reduceMotion ? (
              <X className="w-[18px] h-[18px] sm:w-[22px] sm:h-[22px]" aria-hidden="true" />
            ) : (
              <Plus className="w-[19px] h-[19px] sm:w-[24px] sm:h-[24px]" aria-hidden="true" />
            )}
          </span>
        </button>
      </div>
    </>
  );
}
