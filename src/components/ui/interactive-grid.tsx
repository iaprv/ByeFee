"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

export interface InteractiveGridProps extends React.ComponentProps<"svg"> {
  /** Side of a cell, in pixels. */
  cellSize?: number;
  /** Stroke opacity for grid lines. */
  strokeOpacity?: number;
  /** Listen on window instead of parentElement (useful for fixed background layers). */
  trackWindow?: boolean;
}

function shouldDisableInteractiveGrid(): boolean {
  if (typeof window === "undefined") return true;
  return (
    window.matchMedia("(max-width: 768px)").matches ||
    window.matchMedia("(hover: none)").matches ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * A grid whose cells light up under the pointer and fade out behind it, like
 * a trail. Automatically disabled on mobile/touch viewports and when
 * prefers-reduced-motion is enabled to keep scrolling fast.
 */
export function InteractiveGrid({
  cellSize = 40,
  strokeOpacity = 0.065,
  trackWindow = false,
  className,
  ...props
}: InteractiveGridProps) {
  const svgRef = React.useRef<SVGSVGElement>(null);
  const activeElRef = React.useRef<SVGRectElement | null>(null);
  const activeIndexRef = React.useRef<number | null>(null);
  const clearTimerRef = React.useRef<number | null>(null);
  const [disabled, setDisabled] = React.useState<boolean>(() => shouldDisableInteractiveGrid());
  const [layout, setLayout] = React.useState({ columns: 0, rows: 0, step: cellSize });

  React.useEffect(() => {
    const mqWidth = window.matchMedia("(max-width: 768px)");
    const mqHover = window.matchMedia("(hover: none)");
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setDisabled(shouldDisableInteractiveGrid());
    mqWidth.addEventListener("change", sync);
    mqHover.addEventListener("change", sync);
    mqMotion.addEventListener("change", sync);
    return () => {
      mqWidth.removeEventListener("change", sync);
      mqHover.removeEventListener("change", sync);
      mqMotion.removeEventListener("change", sync);
    };
  }, []);

  React.useEffect(() => {
    if (disabled) return;
    const svg = svgRef.current;
    const target: EventTarget | null = trackWindow ? window : svg?.parentElement ?? null;
    if (!svg || !target) return;

    const computeLayout = () => {
      const { width, height } = svg.getBoundingClientRect();
      if (width <= 0 || height <= 0) return;

      const maxCells = 850;
      let step = cellSize;
      while (Math.ceil(width / step) * Math.ceil(height / step) > maxCells && step < 96) {
        step += 8;
      }

      const columns = Math.ceil(width / step);
      const rows = Math.ceil(height / step);
      setLayout((prev) =>
        prev.columns === columns && prev.rows === rows && prev.step === step
          ? prev
          : { columns, rows, step },
      );
    };

    computeLayout();
    const resizeObserver = new ResizeObserver(computeLayout);
    resizeObserver.observe(svg);

    return () => {
      resizeObserver.disconnect();
    };
  }, [cellSize, trackWindow, disabled]);

  React.useEffect(() => {
    if (disabled) return;
    const svg = svgRef.current;
    const target: EventTarget | null = trackWindow ? window : svg?.parentElement ?? null;
    if (!svg || !target || layout.columns === 0 || layout.rows === 0) return;

    const setActiveCell = (nextIndex: number | null) => {
      if (nextIndex === activeIndexRef.current) return;

      if (activeElRef.current) {
        activeElRef.current.removeAttribute("data-active");
        activeElRef.current = null;
      }

      activeIndexRef.current = nextIndex;
      if (nextIndex === null) return;

      const el = svg.children[nextIndex] as SVGRectElement | undefined;
      if (el) {
        el.setAttribute("data-active", "true");
        activeElRef.current = el;
      }
    };

    let rafId: number | null = null;
    let pendingEvent: PointerEvent | null = null;

    const processMove = () => {
      rafId = null;
      const event = pendingEvent;
      pendingEvent = null;
      if (!event) return;

      const bounds = svg.getBoundingClientRect();
      const column = Math.floor((event.clientX - bounds.left) / layout.step);
      const row = Math.floor((event.clientY - bounds.top) / layout.step);

      if (column >= 0 && row >= 0 && column < layout.columns && row < layout.rows) {
        if (clearTimerRef.current !== null) {
          window.clearTimeout(clearTimerRef.current);
          clearTimerRef.current = null;
        }
        setActiveCell(row * layout.columns + column);
      } else {
        setActiveCell(null);
      }
    };

    const onPointerMove = (e: Event) => {
      const pe = e as PointerEvent;
      if (pe.pointerType === "touch") return;
      pendingEvent = pe;
      if (rafId === null) {
        rafId = window.requestAnimationFrame(processMove);
      }
    };

    const onPointerClear = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      pendingEvent = null;
      setActiveCell(null);
    };

    target.addEventListener("pointermove", onPointerMove, { passive: true });
    target.addEventListener("pointerleave", onPointerClear, { passive: true });
    target.addEventListener("pointercancel", onPointerClear, { passive: true });
    window.addEventListener("blur", onPointerClear);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (clearTimerRef.current !== null) window.clearTimeout(clearTimerRef.current);
      target.removeEventListener("pointermove", onPointerMove);
      target.removeEventListener("pointerleave", onPointerClear);
      target.removeEventListener("pointercancel", onPointerClear);
      window.removeEventListener("blur", onPointerClear);
    };
  }, [layout, trackWindow, disabled]);

  if (disabled) {
    return null;
  }

  const totalCells = layout.columns * layout.rows;

  return (
    <svg
      ref={svgRef}
      data-slot="interactive-grid"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 h-full w-full text-foreground",
        className,
      )}
      {...props}
    >
      {Array.from({ length: totalCells }, (_, index) => (
        <rect
          key={index}
          x={(index % layout.columns) * layout.step}
          y={Math.floor(index / layout.columns) * layout.step}
          width={layout.step}
          height={layout.step}
          fill="currentColor"
          stroke="currentColor"
          strokeOpacity={strokeOpacity}
          className="interactive-grid-cell"
        />
      ))}
    </svg>
  );
}

export default InteractiveGrid;
