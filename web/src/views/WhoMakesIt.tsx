import { useMemo, useState } from "react";
import { ShowData } from "../charts/DataTable";
import { StackedBarsH, type Series } from "../charts/StackedBarsH";
import { Section, Select, Slider } from "../components/controls";
import { DIMENSIONS, OUTCOMES, fmtInt, outcomeRates, type Company, type OutcomeRow } from "../data";
import { OUTCOME_COLORS } from "../theme";

const SERIES: Series[] = OUTCOMES.map((o) => ({ key: o, label: o, color: OUTCOME_COLORS[o] }));
const LABELS = DIMENSIONS.map((d) => d.label);

export function WhoMakesIt({ rows, snapshotYear }: { rows: Company[]; snapshotYear: number }) {
  const [dimLabel, setDimLabel] = useState(LABELS[0]);
  const [minAge, setMinAge] = useState(5);
  const [minN, setMinN] = useState(20);
  const dim = DIMENSIONS.find((d) => d.label === dimLabel)!;

  const mature = useMemo(() => rows.filter((c) => c.age >= minAge), [rows, minAge]);
  const rates = useMemo(() => outcomeRates(mature, dim, minN), [mature, dim, minN]);

  return (
    <section>
      <Section kicker="Outcomes" title="Who gets acquired, and who folds">
        <p className="lede">
          Young companies haven't had time to be acquired or shut down, so outcomes are compared only across batches
          old enough to have played out.
        </p>
      </Section>
      <div className="controls controls-3">
        <Select label="Compare by" options={LABELS} value={dimLabel} onChange={setDimLabel} />
        <Slider label="Minimum company age" min={0} max={15} value={minAge} onChange={setMinAge} format={(v) => `${v} yr`} />
        <Slider label="Hide groups smaller than" min={1} max={100} value={minN} onChange={setMinN} />
      </div>
      <p className="caption">
        {fmtInt(mature.length)} companies from batches {snapshotYear - minAge} and earlier · {rates.length} {rates.length === 1 ? "group" : "groups"} shown,
        sorted by % acquired or public
      </p>
      {rates.length === 0 ? (
        <p className="empty">No groups match. Lower the minimum age or group size.</p>
      ) : (
        <>
          <StackedBarsH
            series={SERIES}
            rows={rates.map((r) => ({ label: r.group, n: r.n, values: r.pct }))}
          />
          {dim.note && <p className="caption">{dim.note}</p>}
          <ShowData<OutcomeRow>
            rows={rates}
            columns={[
              { label: dimLabel, value: (r) => r.group },
              ...OUTCOMES.map((o) => ({ label: `${o} %`, value: (r: OutcomeRow) => r.pct[o].toFixed(1), numeric: true })),
              { label: "n", value: (r) => fmtInt(r.n), numeric: true },
            ]}
          />
        </>
      )}
    </section>
  );
}
