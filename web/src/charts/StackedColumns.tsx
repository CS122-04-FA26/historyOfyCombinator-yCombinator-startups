import { scaleBand, scaleLinear } from "d3-scale";
import { useState } from "react";
import { Legend } from "./Legend";
import type { Series } from "./StackedBarsH";
import { Tooltip, TooltipRow } from "./Tooltip";
import { useWidth } from "./useSize";

export interface ColumnDatum {
  x: number;
  values: Record<string, number>; // counts
}

const M = { top: 8, right: 8, bottom: 28, left: 44 };

/** Stacked count columns; hovering anywhere in a column's band shows the whole stack. */
export function StackedColumns({
  data,
  series,
  height = 340,
}: {
  data: ColumnDatum[];
  series: Series[];
  height?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ d: ColumnDatum; y: number } | null>(null);

  const total = (d: ColumnDatum) => series.reduce((s, k) => s + (d.values[k.key] ?? 0), 0);
  const x = scaleBand<number>()
    .domain(data.map((d) => d.x))
    .range([M.left, Math.max(M.left + 10, width - M.right)])
    .paddingInner(0.18);
  const y = scaleLinear()
    .domain([0, Math.max(1, ...data.map(total))])
    .nice()
    .range([height - M.bottom, M.top]);

  // thin the year labels so they never collide
  const every = Math.max(1, Math.ceil((data.length * 40) / Math.max(1, width - M.left)));

  return (
    <div className="chart">
      <Legend items={series} />
      <div ref={ref} className="chart-body" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label="Companies per batch year by outcome">
            {y.ticks(5).map((t) => (
              <g key={t}>
                <line className="grid" x1={M.left} x2={width - M.right} y1={y(t)} y2={y(t)} />
                <text className="tick" x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="central">
                  {t.toLocaleString("en-US")}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              let acc = 0;
              const bx = x(d.x) ?? 0;
              const active = hover?.d === d;
              return (
                <g key={d.x}>
                  <rect
                    className={active ? "band band-active" : "band"}
                    x={bx - (x.step() - x.bandwidth()) / 2}
                    y={M.top}
                    width={x.step()}
                    height={height - M.top - M.bottom}
                    onMouseMove={(e) => {
                      const box = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                      setHover({ d, y: e.clientY - box.top });
                    }}
                  />
                  {series.map((s) => {
                    const v = d.values[s.key] ?? 0;
                    const y0 = y(acc);
                    acc += v;
                    return (
                      <rect
                        key={s.key}
                        className="seg"
                        x={bx}
                        y={y(acc)}
                        width={x.bandwidth()}
                        height={Math.max(0, y0 - y(acc))}
                        fill={s.color}
                        pointerEvents="none"
                      />
                    );
                  })}
                  {i % every === 0 && (
                    <text className="tick" x={bx + x.bandwidth() / 2} y={height - 8} textAnchor="middle">
                      {d.x}
                    </text>
                  )}
                </g>
              );
            })}
            <line className="baseline" x1={M.left} x2={width - M.right} y1={y(0)} y2={y(0)} />
          </svg>
        )}
        {hover && (
          <Tooltip x={(x(hover.d.x) ?? 0) + x.bandwidth()} y={hover.y} width={width}>
            <div className="tooltip-title">{hover.d.x}</div>
            {series.map((s) => (
              <TooltipRow
                key={s.key}
                color={s.color}
                label={s.label}
                value={(hover.d.values[s.key] ?? 0).toLocaleString("en-US")}
              />
            ))}
            <div className="tooltip-foot">total {total(hover.d).toLocaleString("en-US")}</div>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
