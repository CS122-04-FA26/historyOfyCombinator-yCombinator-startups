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
          Data: “Y Combinator Startups Full Directory 2005–2026” by{" "}
          <a href="https://www.kaggle.com/datasets/alibekmamyrbay/y-combinator-startups-full-directory-20052026">
            alibekmamyrbay
          </a>{" "}
          on Kaggle, snapshot {snapshot}, licensed{" "}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Adapted: derived columns added,
          the Y Combinator row removed. The adapted data is shared under the same license. “Successful” means acquired
          or public; there are no revenue or funding figures.
        </p>
      </div>
    </aside>
  );
}
