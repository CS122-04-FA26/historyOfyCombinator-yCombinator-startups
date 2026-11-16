import { scaleLinear } from "d3-scale";
import { useState } from "react";
import { Legend } from "./Legend";
import { Tooltip, TooltipRow } from "./Tooltip";
import { useWidth } from "./useSize";

export interface Series {
  key: string;
  label: string;
  color: string;
}

export interface BarRow {
  label: string;
  n: number;
  values: Record<string, number>; // percentages, summing to ~100
}

const BAR = 22;
const GAP = 12;
const AXIS = 26;
const CHAR = 7; // approx. width of one 11px mono character

/** 100% stacked horizontal bars. Labels sit left of the bars, or above them when space is tight. */
export function StackedBarsH({ rows, series }: { rows: BarRow[]; series: Series[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ row: BarRow; s: Series; x: number; y: number } | null>(null);

  const longest = Math.max(...rows.map((r) => r.label.length), 4);
  const stacked = width < 560; // labels above bars
  const labelW = stacked ? 0 : Math.min(longest * CHAR + 12, width * 0.38);
  const rowH = stacked ? BAR + GAP + 16 : BAR + GAP;
  const height = rows.length * rowH + AXIS;
  const x = scaleLinear().domain([0, 100]).range([labelW, Math.max(labelW + 10, width - 18)]);

  return (
    <div className="chart">
      <Legend items={series} />
      <div ref={ref} className="chart-body" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Outcome shares by group">
            {x.ticks(5).map((t) => (
              <g key={t}>
                <line className="grid" x1={x(t)} x2={x(t)} y1={0} y2={height - AXIS + 4} />
                <text className="tick" x={x(t)} y={height - 8} textAnchor="middle">
                  {t}%
                </text>
              </g>
            ))}
            {rows.map((row, i) => {
              const top = i * rowH + (stacked ? 16 : 0);
              let acc = 0;
              return (
                <g key={row.label}>
                  <text
                    className="bar-label"
                    x={stacked ? x(0) : labelW - 10}
                    y={stacked ? top - 5 : top + BAR / 2}
                    textAnchor={stacked ? "start" : "end"}
                    dominantBaseline={stacked ? "auto" : "central"}
                  >
                    {row.label}
                  </text>
                  {series.map((s) => {
                    const v = row.values[s.key] ?? 0;
                    const x0 = x(acc);
                    acc += v;
                    const w = Math.max(0, x(acc) - x0);
                    const active = hover?.row === row && hover.s === s;
                    return (
                      <rect
                        key={s.key}
                        className="seg"
                        x={x0}
                        y={top}
                        width={w}
                        height={BAR}
                        fill={s.color}
                        opacity={hover && !active ? 0.55 : 1}
                        onMouseMove={(e) => {
                          const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                          setHover({ row, s, x: e.clientX - box.left, y: e.clientY - box.top });
                        }}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>
        )}
        {hover && (
          <Tooltip x={hover.x} y={hover.y} width={width}>
            <div className="tooltip-title">{hover.row.label}</div>
            {series.map((s) => (
              <TooltipRow
                key={s.key}
                color={s.color}
                label={s.label}
                value={`${(hover.row.values[s.key] ?? 0).toFixed(1)}%`}
              />
            ))}
            <div className="tooltip-foot">n = {hover.row.n.toLocaleString("en-US")}</div>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
