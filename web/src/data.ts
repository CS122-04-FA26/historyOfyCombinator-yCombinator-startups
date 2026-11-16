// Company data exported by src/export_web_data.py; keep Company in sync with its COLUMNS.

export const OUTCOMES = ["Successful", "Surviving", "Failed"] as const;
export type Outcome = (typeof OUTCOMES)[number];

export const TEAM_BUCKETS = ["1-5", "6-10", "11-25", "26-100", "101-500", "500+"];
export const INDUSTRY_GROUPS = ["B2B", "Consumer", "Healthcare", "Fintech", "Other"] as const;
export type IndustryGroup = (typeof INDUSTRY_GROUPS)[number];

export interface Company {
  id: number;
  name: string;
  batch: string;
  batchYear: number;
  batchSeason: string;
  batchSort: number;
  age: number;
  outcome: Outcome;
  status: string;
  stage: "Early" | "Growth";
  topCompany: boolean;
  teamSize: number | null;
  teamBucket: string | null;
  industry: string;
  industryGroup: IndustryGroup;
  subindustry: string;
  tags: string[];
  isAi: boolean;
  location: string;
  country: string | null;
  inSfBay: boolean;
  inUs: boolean;
  isRemote: boolean;
  isHiring: boolean;
  oneLiner: string | null;
  website: string | null;
}

export interface Dataset {
  snapshot: string;
  companies: Company[];
}

export async function loadDataset(): Promise<Dataset> {
  const res = await fetch("/data/companies.json");
  if (!res.ok) throw new Error(`Could not load company data (${res.status})`);
  return res.json();
}

// ---- global filters --------------------------------------------------------

export const REGIONS = ["Anywhere", "SF Bay Area", "United States", "Outside US"] as const;
export type Region = (typeof REGIONS)[number];

export interface GlobalFilters {
  industries: string[];
  years: [number, number];
  region: Region;
}

export function applyGlobalFilters(rows: Company[], f: GlobalFilters): Company[] {
  return rows.filter(
    (c) =>
      c.batchYear >= f.years[0] &&
      c.batchYear <= f.years[1] &&
      (f.industries.length === 0 || f.industries.includes(c.industry)) &&
      (f.region === "Anywhere" ||
        (f.region === "SF Bay Area" && c.inSfBay) ||
        (f.region === "United States" && c.inUs) ||
        (f.region === "Outside US" && !c.inUs)),
  );
}

// ---- outcome comparisons ---------------------------------------------------

export interface Dimension {
  label: string;
  key: (c: Company) => string | null;
  note?: string;
}

const yesNo = (b: boolean) => (b ? "Yes" : "No");

export const DIMENSIONS: Dimension[] = [
  { label: "Industry", key: (c) => c.industry },
  { label: "Subindustry", key: (c) => c.subindustry },
  { label: "Country", key: (c) => c.country },
  {
    label: "Team size (current)",
    key: (c) => c.teamBucket,
    note: "Team size is today's headcount, not size at founding, so it partly reflects the outcome.",
  },
  { label: "AI-focused", key: (c) => yesNo(c.isAi) },
  { label: "SF Bay Area", key: (c) => yesNo(c.inSfBay) },
  { label: "Remote", key: (c) => yesNo(c.isRemote) },
  { label: "Batch season", key: (c) => c.batchSeason },
];

export interface OutcomeRow {
  group: string;
  n: number;
  pct: Record<Outcome, number>;
}

/** Share of each outcome per group, largest % successful first. Groups under minN are dropped. */
export function outcomeRates(rows: Company[], dim: Dimension, minN = 1): OutcomeRow[] {
  const counts = new Map<string, Record<Outcome, number>>();
  for (const c of rows) {
    const g = dim.key(c);
    if (g == null) continue;
    const entry = counts.get(g) ?? { Successful: 0, Surviving: 0, Failed: 0 };
    entry[c.outcome] += 1;
    counts.set(g, entry);
  }
  const out: OutcomeRow[] = [];
  for (const [group, k] of counts) {
    const n = k.Successful + k.Surviving + k.Failed;
    if (n < minN) continue;
    const pct = (v: number) => Math.round((v / n) * 1000) / 10;
    out.push({
      group,
      n,
      pct: { Successful: pct(k.Successful), Surviving: pct(k.Surviving), Failed: pct(k.Failed) },
    });
  }
  return out.sort((a, b) => b.pct.Successful - a.pct.Successful);
}

// ---- small helpers ---------------------------------------------------------

export const share = (rows: Company[], pred: (c: Company) => boolean) =>
  rows.length ? rows.filter(pred).length / rows.length : NaN;

export const fmtPct = (x: number) => (Number.isNaN(x) ? "–" : `${Math.round(x * 100)}%`);
export const fmtInt = (x: number) => x.toLocaleString("en-US");

export function toRoman(n: number): string {
  let out = "";
  for (const [v, s] of [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]] as const) {
    while (n >= v) {
      out += s;
      n -= v;
    }
  }
  return out;
}
