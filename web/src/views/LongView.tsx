import { useMemo } from "react";
import { ShowData } from "../charts/DataTable";
import { LineChart, type LineSeries } from "../charts/LineChart";
import { StackedColumns, type ColumnDatum } from "../charts/StackedColumns";
import { Section } from "../components/controls";
import { INDUSTRY_GROUPS, OUTCOMES, fmtInt, type Company } from "../data";
import { INDUSTRY_COLORS, OUTCOME_COLORS, VERMILION } from "../theme";

function groupByYear(rows: Company[]) {
  const years = new Map<number, Company[]>();
  for (const c of rows) {
    const list = years.get(c.batchYear) ?? [];
    list.push(c);
    years.set(c.batchYear, list);
  }
  return [...years.entries()].sort(([a], [b]) => a - b);
}

const pct = (part: number, whole: number) => Math.round((part / whole) * 1000) / 10;

export function LongView({ rows }: { rows: Company[] }) {
  const byYear = useMemo(() => groupByYear(rows), [rows]);

  const columns: ColumnDatum[] = byYear.map(([year, list]) => ({
    x: year,
    values: Object.fromEntries(OUTCOMES.map((o) => [o, list.filter((c) => c.outcome === o).length])),
  }));

  const industryLines: LineSeries[] = INDUSTRY_GROUPS.map((g) => ({
    key: g,
    label: g,
    color: INDUSTRY_COLORS[g],
    points: byYear.map(([year, list]) => ({ x: year, y: pct(list.filter((c) => c.industryGroup === g).length, list.length) })),
  })).filter((s) => s.points.some((p) => p.y > 0));

  // recent batches are often untagged, so take the share among tagged companies only
  const aiPoints = byYear
    .map(([year, list]) => {
      const tagged = list.filter((c) => c.tags.length > 0);
      return { x: year, y: tagged.length ? pct(tagged.filter((c) => c.isAi).length, tagged.length) : NaN, n: tagged.length };
    })
    .filter((p) => !Number.isNaN(p.y));

  if (rows.length === 0) return <p className="empty">No companies match the filters.</p>;

  return (
    <section>
      <Section kicker="By the year" title="Every batch, and how it turned out" />
      <StackedColumns data={columns} series={OUTCOMES.map((o) => ({ key: o, label: o, color: OUTCOME_COLORS[o] }))} />
      <p className="caption">
        Early years are small partly because the directory lists fewer of the companies that shut down long ago.
      </p>
      <ShowData<ColumnDatum>
        rows={columns}
        columns={[
          { label: "Batch year", value: (d) => d.x },
          ...OUTCOMES.map((o) => ({ label: o, value: (d: ColumnDatum) => fmtInt(d.values[o]), numeric: true })),
        ]}
      />

      <div className="two-up">
        <div>
          <Section kicker="Industry mix" title="Share of each batch year" />
          <LineChart series={industryLines} ySuffix="%" />
          <ShowData<number>
            rows={byYear.map(([y]) => y)}
            columns={[
              { label: "Batch year", value: (y) => y },
              ...industryLines.map((s) => ({
                label: s.label,
                value: (y: number) => `${s.points.find((p) => p.x === y)?.y.toFixed(1)}%`,
                numeric: true,
              })),
            ]}
          />
        </div>
        <div>
          <Section kicker="The AI wave" title="AI-focused share of each batch" />
          <LineChart
            series={[{ key: "ai", label: "AI-focused", color: VERMILION, points: aiPoints }]}
            ySuffix="%"
            markers
          />
          <p className="caption">Share of companies with tags. Over half of 2026 companies have no tags yet.</p>
          <ShowData<(typeof aiPoints)[number]>
            rows={aiPoints}
            columns={[
              { label: "Batch year", value: (p) => p.x },
              { label: "AI-focused %", value: (p) => p.y.toFixed(1), numeric: true },
              { label: "Tagged companies", value: (p) => fmtInt(p.n), numeric: true },
            ]}
          />
        </div>
      </div>
    </section>
  );
}
