import { useEffect, useMemo, useState } from "react";
import { IndexPanel } from "./components/IndexPanel";
import { Masthead } from "./components/Masthead";
import { StatStrip } from "./components/StatStrip";
import { applyGlobalFilters, fmtInt, fmtPct, loadDataset, share, type Dataset, type GlobalFilters } from "./data";
import { HelpWanted } from "./views/HelpWanted";
import { LongView } from "./views/LongView";
import { WhoMakesIt } from "./views/WhoMakesIt";

const TABS = [
  { id: "help-wanted", label: "Help wanted" },
  { id: "who-makes-it", label: "Who makes it" },
  { id: "the-long-view", label: "The long view" },
] as const;
type TabId = (typeof TABS)[number]["id"];

const tabFromHash = (): TabId => TABS.find((t) => `#${t.id}` === window.location.hash)?.id ?? TABS[0].id;

export default function App() {
  const [data, setData] = useState<Dataset | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    loadDataset().then(setData, (e: Error) => setError(e.message));
  }, []);

  if (error) return <p className="status">Couldn't load the data: {error}</p>;
  if (!data) return <p className="status">Setting type…</p>;
  return <Almanac data={data} />;
}

function Almanac({ data }: { data: Dataset }) {
  const all = data.companies;
  const snapshotYear = +data.snapshot.slice(0, 4);
  const yearBounds = useMemo(() => {
    const years = all.map((c) => c.batchYear);
    return [Math.min(...years), Math.max(...years)] as [number, number];
  }, [all]);
  const industries = useMemo(() => [...new Set(all.map((c) => c.industry))].sort(), [all]);

  const [filters, setFilters] = useState<GlobalFilters>({ industries: [], years: yearBounds, region: "Anywhere" });
  const view = useMemo(() => applyGlobalFilters(all, filters), [all, filters]);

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

  const filed = new Date(`${data.snapshot}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="page">
      <IndexPanel
        filters={filters}
        onChange={setFilters}
        industries={industries}
        yearBounds={yearBounds}
        snapshot={data.snapshot}
        activeCount={activeFilters}
      />
      <main className="main">
        <Masthead
          years={yearBounds[1] - yearBounds[0] + 1}
          firstYear={yearBounds[0]}
          batches={new Set(all.map((c) => c.batch)).size}
          companies={all.length}
          filed={filed}
        />
        <StatStrip
          stats={[
            { label: "Companies in view", value: fmtInt(view.length) },
            { label: "Acquired or public", value: fmtPct(share(view, (c) => c.outcome === "Successful")), accent: true },
            { label: "Shut down", value: fmtPct(share(view, (c) => c.outcome === "Failed")) },
            { label: "Hiring now", value: fmtInt(view.filter((c) => c.isHiring).length) },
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
          {tab === "help-wanted" && <HelpWanted rows={view} />}
          {tab === "who-makes-it" && <WhoMakesIt rows={view} snapshotYear={snapshotYear} />}
          {tab === "the-long-view" && <LongView rows={view} />}
        </div>
      </main>
    </div>
  );
}
