import { useEffect, useMemo, useState } from "react";
import { apiUrl, filterParams, fmtInt, fmtPct, useApi, type GlobalFilters, type Meta, type Summary } from "./api";
import { IndexPanel } from "./components/IndexPanel";
import { Masthead } from "./components/Masthead";
import { StatStrip } from "./components/StatStrip";
import { HelpWanted } from "./views/HelpWanted";
import { LongView } from "./views/LongView";
import { WhoMakesIt } from "./views/WhoMakesIt";
import { SuccessResults } from "./views/SuccessResults";
import { Tags } from "./views/Tags";
import { AiAnalysis } from "./components/PortfolioAnalysis";

const TABS = [
  { id: "who-makes-it", label: "Success factors" },
  { id: "success-detail", label: "Success detail" },
  { id: "the-long-view", label: "Trends over time" },
  { id: "tags", label: "AI & tags" },
  { id: "help-wanted", label: "Company explorer" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const tabFromHash = (): TabId => {
  if (window.location.hash === "#acquisition-results") return "success-detail";
  return TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? TABS[0].id;
};

export default function App() {
  const { data: meta, error } = useApi<Meta>("/api/meta");
  if (error) return <p className="status">Couldn't reach the API: {error}</p>;
  if (!meta) return <p className="status">Setting type…</p>;
  return <Almanac meta={meta} />;
}

function Almanac({ meta }: { meta: Meta }) {
  const yearBounds: [number, number] = [meta.year_min, meta.year_max];
  const [filters, setFilters] = useState<GlobalFilters>({ industries: [], years: yearBounds, region: "Anywhere" });
  const params = useMemo(() => filterParams(filters), [filters]);

  const { data: summary } = useApi<Summary>(apiUrl("/api/summary", params));

  const [tab, setTab] = useState<TabId>(tabFromHash);
  useEffect(() => {
    const onHash = () => setTab(tabFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const activeFilters =
    filters.industries.length +
    Number(filters.years[0] !== yearBounds[0] || filters.years[1] !== yearBounds[1]) +
    Number(filters.region !== "Anywhere");

  const filed = new Date(`${meta.snapshot}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="page">
      <IndexPanel
        filters={filters}
        onChange={setFilters}
        industries={meta.industries}
        yearBounds={yearBounds}
        snapshot={meta.snapshot}
        activeCount={activeFilters}
      />
      <main className="main">
        <Masthead
          years={meta.year_max - meta.year_min + 1}
          firstYear={meta.year_min}
          batches={meta.batches}
          companies={meta.total_companies}
          filed={filed}
        />
        <StatStrip
          stats={[
            { label: "Companies in view", value: summary ? fmtInt(summary.companies) : "…" },
            { label: "Acquired or public", value: summary ? fmtPct(summary.pct_successful) : "…", accent: true },
            { label: "Shut down", value: summary ? fmtPct(summary.pct_failed) : "…" },
            { label: "Hiring now", value: summary ? fmtInt(summary.hiring) : "…" },
          ]}
        />
        <nav className="tabs" role="tablist" aria-label="Sections">
          {TABS.map((t) => (
            <a
              key={t.id}
              href={`#${t.id}`}
              role="tab"
              aria-selected={tab === t.id}
              className="tab"
              onClick={(e) => {
                e.preventDefault();
                history.replaceState(null, "", `#${t.id}`);
                setTab(t.id);
              }}
            >
              {t.label}
            </a>
          ))}
        </nav>
        <div role="tabpanel" className="panel">
          {tab === "help-wanted" && <HelpWanted filters={params} teamBuckets={meta.team_buckets} />}
          {tab === "who-makes-it" && <WhoMakesIt filters={params} dimensions={meta.dimensions} />}
          {tab === "the-long-view" && <LongView filters={params} />}
          {tab === "tags" && <><AiAnalysis filters={params} /><Tags filters={params} /></>}
          {tab === "success-detail" && <SuccessResults filters={params} />}
        </div>
      </main>
    </div>
  );
}
