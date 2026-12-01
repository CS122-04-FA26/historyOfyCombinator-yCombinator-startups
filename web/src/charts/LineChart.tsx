import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { useState } from "react";
import { Legend } from "./Legend";
import { Tooltip, TooltipRow } from "./Tooltip";
import { useWidth } from "./useSize";

export interface LineSeries {
  key: string;
  label: string;
  color: string;
  points: { x: number; y: number }[];
}

const M = { top: 10, right: 12, bottom: 28, left: 44 };

/** Lines over a numeric x (years). Crosshair + one tooltip listing every series at the hovered x. */
export function LineChart({
  series,
  height = 320,
  ySuffix = "",
  markers = false,
  formatX = String,
}: {
  series: LineSeries[];
  height?: number;
  ySuffix?: string;
  markers?: boolean;
  formatX?: (value: number) => string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [hoverY, setHoverY] = useState(0);

  const xs = [...new Set(series.flatMap((s) => s.points.map((p) => p.x)))].sort((a, b) => a - b);
  const x = scaleLinear()
    .domain([xs[0] ?? 0, xs[xs.length - 1] ?? 1])
    .range([M.left, Math.max(M.left + 10, width - M.right)]);
  const yMax = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.y)));
  const y = scaleLinear().domain([0, yMax]).nice().range([height - M.bottom, M.top]);
  const path = line<{ x: number; y: number }>()
    .x((p) => x(p.x))
    .y((p) => y(p.y));

  const xTicks = x.ticks(Math.max(2, Math.floor(width / 90))).filter(Number.isInteger);
  const at = (s: LineSeries) => s.points.find((p) => p.x === hoverX);

  return (
    <div className="chart">
      {series.length > 1 && <Legend items={series} line />}
      <div ref={ref} className="chart-body" onMouseLeave={() => setHoverX(null)}>
        {width > 0 && (
          <svg
            width={width}
            height={height}
            role="img"
            aria-label={series.map((s) => s.label).join(", ")}
            onMouseMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const px = x.invert(e.clientX - box.left);
              const nearest = xs.reduce((a, b) => (Math.abs(b - px) < Math.abs(a - px) ? b : a), xs[0]);
              setHoverX(nearest);
              setHoverY(e.clientY - box.top);
            }}
          >
            {y.ticks(5).map((t) => (
              <g key={t}>
                <line className="grid" x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
                <text className="tick" x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central">
                  {t}
                  {ySuffix}
                </text>
              </g>
            ))}
            {xTicks.map((t) => (
              <text key={t} className="tick" x={x(t)} y={height - 8} textAnchor="middle">
                {formatX(t)}
              </text>
            ))}
            <line className="baseline" x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} />
            {hoverX != null && (
              <line className="crosshair" x1={x(hoverX)} x2={x(hoverX)} y1={M.top} y2={height - M.bottom} />
            )}
            {series.map((s) => (
              <g key={s.key}>
                <path d={path(s.points) ?? ""} fill="none" stroke={s.color} strokeWidth={2} />
                {markers &&
                  s.points.map((p) => <circle key={p.x} className="marker" cx={x(p.x)} cy={y(p.y)} r={3.5} fill={s.color} />)}
                {hoverX != null && at(s) && (
                  <circle className="marker" cx={x(hoverX)} cy={y(at(s)!.y)} r={5} fill={s.color} />
                )}
              </g>
            ))}
          </svg>
        )}
        {hoverX != null && (
          <Tooltip x={x(hoverX)} y={hoverY} width={width}>
            <div className="tooltip-title">{formatX(hoverX)}</div>
            {series
              .filter((s) => at(s))
              .sort((a, b) => at(b)!.y - at(a)!.y)
              .map((s) => (
                <TooltipRow key={s.key} color={s.color} label={s.label} value={`${at(s)!.y.toFixed(1)}${ySuffix}`} />
              ))}
          </Tooltip>
        )}
      </div>
    </div>
  );
}
