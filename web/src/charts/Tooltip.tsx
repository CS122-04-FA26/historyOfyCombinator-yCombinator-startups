import type { ReactNode } from "react";

/** Dark ink tooltip placed near (x, y) inside a chart; flips left near the right edge. */
export function Tooltip({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  const flip = x > width - 200;
  return (
    <div
      className="tooltip"
      role="status"
      style={{
        left: flip ? undefined : x + 14,
        right: flip ? width - x + 14 : undefined,
        top: Math.max(0, y - 12),
      }}
    >
      {children}
    </div>
  );
}

export function TooltipRow({ color, label, value }: { color?: string; label: string; value: string }) {
  return (
    <div className="tooltip-row">
      {color && <span className="swatch" style={{ background: color }} />}
      <span className="tooltip-label">{label}</span>
      <span className="tooltip-value">{value}</span>
    </div>
  );
}
