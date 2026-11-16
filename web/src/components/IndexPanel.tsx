import { useState } from "react";
import { REGIONS, type GlobalFilters, type Region } from "../data";
import { Chips, Field, Radios, RangeSlider } from "./controls";

/** The global filters. A fixed column on wide screens, a collapsible panel on narrow ones. */
export function IndexPanel({
  filters,
  onChange,
  industries,
  yearBounds,
  snapshot,
  activeCount,
}: {
  filters: GlobalFilters;
  onChange: (f: GlobalFilters) => void;
  industries: string[];
  yearBounds: [number, number];
  snapshot: string;
  activeCount: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="index" data-open={open}>
      <div className="index-head">
        <h2 className="index-title">Index</h2>
        <button type="button" className="index-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? "Close" : activeCount ? `Filters · ${activeCount}` : "Filters"}
        </button>
      </div>
      <div className="index-body">
        <Field label="Industry">
          <Chips options={industries} value={filters.industries} onChange={(v) => onChange({ ...filters, industries: v })} />
        </Field>
        <RangeSlider
          label="Batch year"
          min={yearBounds[0]}
          max={yearBounds[1]}
          value={filters.years}
          onChange={(v) => onChange({ ...filters, years: v })}
        />
        <Field label="Location">
          <Radios<Region> options={REGIONS} value={filters.region} onChange={(v) => onChange({ ...filters, region: v })} />
        </Field>
        <p className="footnote">
          Source: Kaggle YC directory, snapshot {snapshot}. “Successful” means acquired or public. The dataset has no
          revenue or funding figures.
        </p>
      </div>
    </aside>
  );
}
