"use client";

import { useRef } from "react";

type ResizeHandleProps = {
  /** The panel's current width in pixels. */
  width: number;
  min: number;
  max: number;
  onResize: (width: number) => void;
  /** Called when a drag or key press finishes, to save the width. */
  onCommit: (width: number) => void;
  /** Id of the panel this handle resizes. */
  controls: string;
  defaultWidth: number;
};

const STEP = 16;
const BIG_STEP = 64;

/**
 * A draggable bar on the left edge of a right-hand panel. Dragging left makes
 * the panel wider. It also works from the keyboard: arrow keys resize (Shift
 * for bigger steps), Home and End jump to the smallest and largest widths, and
 * Enter or a double-click resets it.
 */
export default function ResizeHandle({ width, min, max, onResize, onCommit, controls, defaultWidth }: ResizeHandleProps) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const clamp = (value: number) => Math.round(Math.min(max, Math.max(min, value)));

  function set(value: number) {
    const next = clamp(value);
    onResize(next);
    onCommit(next);
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label="Resize book details"
      aria-controls={controls}
      aria-valuenow={width}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={`${width} pixels wide`}
      title="Drag to resize. Double-click to reset."
      className="group bg-panel border-line hover:bg-chip focus-visible:bg-chip flex w-3 shrink-0 cursor-col-resize touch-none items-center justify-center border-l select-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, width };
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        onResize(clamp(drag.current.width - (e.clientX - drag.current.x)));
      }}
      onPointerUp={(e) => {
        if (!drag.current) return;
        drag.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
        onCommit(width);
      }}
      onDoubleClick={() => set(defaultWidth)}
      onKeyDown={(e) => {
        const step = e.shiftKey ? BIG_STEP : STEP;
        const actions: Record<string, () => void> = {
          ArrowLeft: () => set(width + step),
          ArrowRight: () => set(width - step),
          Home: () => set(min),
          End: () => set(max),
          Enter: () => set(defaultWidth),
        };
        const action = actions[e.key];
        if (action) {
          e.preventDefault();
          action();
        }
      }}
    >
      <span aria-hidden="true" className="bg-muted h-10 w-1 rounded-full" />
    </div>
  );
}
