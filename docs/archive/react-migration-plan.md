# Archived plan: move the dashboard from Streamlit to React (Vercel)

> Historical design record, not current setup instructions. The migration is complete;
> Streamlit, the JSON exporter, and several paths/commands below no longer exist.
> See [the current architecture](../architecture.md) and [README](../../README.md)
> for maintained documentation.

Status as of 2026-11-16, on branch `react-dashboard`: the React frontend has reached parity,
and it is now backed by a **FastAPI (Python) backend** (`api/index.py`). Not deployed yet.
Read this file first when picking the work back up.

**Architecture change (supersedes the "static JSON" design below):** React calls
`/api/meta`, `/api/summary`, `/api/companies`, `/api/outcomes`, `/api/trends`. The API reuses
`src/yc_data.py` and loads data from the local db/CSV, or downloads it anonymously from Kaggle
(pinned to version 1; on Vercel into `/tmp`). `companies.json` and `src/export_web_data.py`
were removed. `api/index.py` and `web/src/api.ts` hold the API models; keep them in sync.
11 tests in `tests/test_api.py` pin the API to verified numbers.

## Why

The Streamlit dashboard (`src/main.py`) works, but we hit its limits:

- Layout and styling are CSS hacks against Streamlit's internal DOM. Selectors broke once
  already between Streamlit versions, and `st.dataframe` draws on a canvas, so CSS can't
  style it.
- The page doesn't adapt well to window size (see "Responsive requirements" below).
- Every filter change reruns the whole Python script on a server. Vercel can't host Streamlit
  (it needs a long-running websocket server; Vercel is serverless).

The data is small (5,883 companies), so the new design is: **Python exports one JSON file →
a static React app filters it in the browser → deployed on Vercel with no backend.**

Rough size of the job: 1–2 days for parity with the Streamlit version.

## Open questions and answers

1. **Course requirements: done.** The course requires a Python backend; the FastAPI backend
   now serves all data and statistics.
2. **Publishing the data: done.** The dataset is CC BY-SA 4.0 (republishing allowed with
   credit, change notice, share-alike). Credit is on the site and in the README. The static
   JSON is no longer served or committed (it remains in the history of commit `09dc063`).
   Kaggle downloads work without credentials, so nothing needs to be committed for deploys.
3. **Keep or remove Streamlit: done, removed.** `src/main.py`, `src/theme.py`, `src/style.css`
   and `.streamlit/` were deleted once the React + FastAPI version reached parity. They remain
   in git history if ever needed.

## Done so far

- [x] Bug fixes in setup scripts and notebook (download path, `load_db.py` paths, notebook
      axis label, `Spring` missing from `season_order`).
- [x] Streamlit dashboard with three tabs, "YC Almanac" theme. Still runs:
      `.venv/bin/streamlit run src/main.py`.
- [x] Split Streamlit presentation code into `src/theme.py`.
- [x] `src/export_web_data.py`: writes `web/public/data/companies.json`
      (3.3 MB raw, ~390 KB gzipped). Reuses `load_companies()` from `src/yc_data.py`, so all
      derived columns match the Streamlit app.
- [x] `web/package.json` created and dependencies installed (see "Stack").

## Remaining work (in order)

- [x] **Config files** in `web/`: `vite.config.ts`, `tsconfig.json`, `index.html`,
      `src/main.tsx`. Then confirm `npm run dev` serves an empty page.
- [x] **`src/data.ts`**: `Company` type matching the JSON (see "Data contract"); fetch
      `/data/companies.json`; constants (`OUTCOMES`, `TEAM_BUCKETS`, `INDUSTRY_GROUPS`,
      `DIMENSIONS`); helpers `applyGlobalFilters()` and `outcomeRates(rows, dim, minN)`.
      Port `outcome_rates()` from `src/yc_data.py` exactly.
- [x] **`src/theme.ts`** + **`src/styles.css`**: palette, CSS variables, fonts, paper
      background, the page-load entrance animation (port from `src/style.css`).
- [x] **Layout shell** (`App.tsx`): sidebar "Index" (global filters), masthead, stat strip,
      tabs. Filter state lives in App; consider syncing it to the URL query string so views
      can be shared. *(Done: the active tab is in the URL hash. Filters are not yet in the
      URL; that's a follow-up.)*
- [x] **Chart primitives** in `src/charts/`: a `useSize()` hook built on ResizeObserver,
      `StackedBarsH` (100% horizontal), `StackedColumns`, `LineChart`, `Legend`, `Tooltip`,
      and `DataTable` (the "Show data" view under each chart).
- [x] **Views** in `src/views/`, one per tab (spec below).
- [x] **Company table** for "Help wanted": sort options (radio buttons; header sorting is a follow-up); paginate or "show more" instead
      of rendering 1,400 rows; ~7 default columns plus a toggle for the rest.
- [x] **Verify**: `npm run build` passes; check at 375, 800, 1024, 1440 and 2200px widths;
      check hover tooltips; compare headline numbers against Streamlit (see "Checks").
- [x] **FastAPI backend** (`api/index.py`), React switched to it, tests added.
- [ ] **Deploy**: Vercel → import the repo, keep Root Directory as the repo root; `vercel.json`
      builds `web/` and runs `api/index.py`. Untested on Vercel itself (no account access from
      here); a simulated cold start with `VERCEL=1` and no local data worked (~1.3 s first request).
- [x] **README**: add web setup, the export step, and deploy notes.

## Follow-ups (nice to have)

- Put the global filters in the URL query string so filtered views can be shared.
- Sortable table headers in "Help wanted" (sorting is currently the radio buttons).
- Keyboard arrow-key navigation between tabs (tabs are links, so Tab/Enter already work).
- A row-detail panel in "Help wanted" showing tags and the long description (not exported
  yet; adding it would roughly double the JSON size).

## Stack (installed)

- Vite 8, React 19, TypeScript 7 (the new native `tsc`; if `tsc -b` misbehaves, fall back to
  `tsc --noEmit` in the build script).
- `d3-scale`, `d3-shape`: used for the math only (scales, line paths). React renders the SVG.
  We chose not to use a chart library: there are only four chart types, and owning the
  markup avoids fighting library defaults and makes resizing reliable.
- Fonts are self-hosted via `@fontsource/gloock`, `@fontsource/schibsted-grotesk` and
  `@fontsource/martian-mono` (no Google Fonts requests).
- npm 12 blocks install scripts by default and warned about `fsevents` (optional macOS file
  watching). Vite works without it. If file watching is slow, run
  `npm install-scripts approve fsevents`.

## Data contract (historical: the static JSON this described has been replaced by the API)

`src/export_web_data.py` writes `{ "snapshot": "2026-05-07", "companies": Company[] }`.
The key mapping lives in its `COLUMNS` dict; keep `web/src/data.ts` in sync with it.

| key | type | notes |
|---|---|---|
| id | number | |
| name | string | |
| batch | string | e.g. "Winter 2022" |
| batchYear | number | 2005–2026 |
| batchSeason | string | Winter / Spring / Summer / Fall |
| batchSort | number | year*10 + season order; sort key for "newest batch" |
| age | number | 2026 − batchYear |
| outcome | "Successful" \| "Surviving" \| "Failed" | Successful = acquired or public |
| status | string | Active / Inactive / Acquired / Public |
| stage | "Early" \| "Growth" | |
| topCompany | boolean | YC's own flag (91 companies) |
| teamSize | number \| null | current headcount |
| teamBucket | string \| null | 1-5, 6-10, 11-25, 26-100, 101-500, 500+ |
| industry | string | 9 values |
| industryGroup | string | B2B, Consumer, Healthcare, Fintech, Other |
| subindustry | string | |
| tags | string[] | can be empty |
| isAi | boolean | tag in {Artificial Intelligence, AI, Generative AI, Machine Learning, AI Assistant} |
| location | string | "City, Country" |
| country | string \| null | |
| inSfBay, inUs, isRemote, isHiring | boolean | |
| oneLiner | string \| null | |
| website | string \| null | |

Re-run the export whenever `src/yc_data.py` or the dataset changes:
`.venv/bin/python src/export_web_data.py`

## Views (parity with Streamlit)

**Global filters (sidebar "Index")**: industry (multi), batch-year range, location
(Anywhere / SF Bay Area / United States / Outside US). They apply to every tab and to the
stat strip.

**Stat strip**: companies in view · % acquired or public (accented) · % shut down · hiring now.

**Tab 1, "Help wanted"** (kicker "Classifieds", headline "Find a company to join"):
toggles for hiring now (on by default) and remote; team-size multiselect; text search over
name + one-liner + tags; sort by "YC top company, then team size" / team size / newest batch.
Table columns: company, what they do, batch, industry, subindustry, team, location, stage,
status, top company, hiring, website (link).

**Tab 2, "Who makes it"** (kicker "Outcomes", headline "Who gets acquired, and who folds"):
"compare by" dimension (industry, subindustry, country, team size, AI-focused, SF Bay Area,
remote, batch season); minimum company age slider (default 5); hide groups smaller than N
(default 20). 100% stacked horizontal bars, sorted by % successful; tooltip shows the % and n.
Caption: "N companies from batches YEAR and earlier". When comparing by team size, add a note
that team size is today's headcount, so it partly reflects the outcome.

**Tab 3, "The long view"**:
- "By the year / Every batch, and how it turned out": stacked columns per batch year by
  outcome. Caption: early years are small partly because the directory lists fewer of the
  companies that shut down long ago.
- "Industry mix / Share of each batch year": 5 lines (industry groups), unified hover.
- "The AI wave / AI-focused companies, % of batch year": a single line. **Count only companies
  that have tags.** 54% of 2026 companies have no tags, which otherwise fakes a drop. Caption
  says so.

## Design spec ("The YC Almanac")

Newspaper broadsheet: warm newsprint, ink, one vermilion accent.

- **Fonts**: Gloock (masthead, headlines, big numbers), Schibsted Grotesk (body),
  Martian Mono (kickers, labels, axis ticks, tooltips, captions).
- **Surface colors**: paper `#f2eadb`, paper-deep (sidebar) `#e9dfcb`, ink `#1e1b16`,
  ink-2 `#5a5246`, rule `#cbbfa8`, gridlines `rgba(30,27,22,0.10)`,
  link/primary text `#b8400d` / `#c8460f`.
- **Chart colors**: checked with the dataviz skill's `validate_palette.js` against
  `#f2eadb`. Re-run it if any color or the surface changes.
  - Outcomes (all-pairs pass, no warnings): Successful `#e2541a` vermilion,
    Surviving `#0e8f80` teal, Failed `#2867b2` prussian.
  - Industry groups (adjacent pass): B2B `#2867b2`, Consumer `#e2541a`, Healthcare `#0e8f80`,
    Fintech `#b8860b`, Other `#8a5a9e`. Ochre is below 3:1 contrast, so every chart keeps its
    "Show data" table.
- **Masthead**: a mono dateline strip between hairlines ("Vol. XXII · Est. 2005 /
  48 batches · 5,883 companies / Filed 7 May 2026"), a huge Gloock "The YC *Almanac*" with
  "Almanac" in vermilion, a one-line subtitle, and a thick/thin double rule.
- **Stat strip**: four columns separated by vertical hairlines; Gloock numbers, mono uppercase
  labels.
- **Tabs**: mono uppercase with a 3px vermilion underline on the active tab.
- **Background**: radial vermilion wash top-left, faint blue wash bottom-right, ledger lines
  every 32px, and an SVG-noise grain overlay. **No `mix-blend-mode`** on the grain; it made
  rendering slow enough that screenshots timed out.
- **Motion**: one staggered entrance on load (dateline → title → subtitle → rule draws in →
  stats → tabs), disabled under `prefers-reduced-motion`.
- **Chart marks**: 2px paper-colored gaps between stacked segments, 2px lines, 8px markers,
  dark ink tooltips in mono, a legend for ≥2 series, and a "Show data" table under every chart.

## Responsive requirements (the reason for the rewrite)

- **No fixed `max-width` on the content area.** The Streamlit version's 1280px cap caused
  the "page doesn't adjust" complaint. Cap only prose (subtitle, paragraphs, ~46rem).
- Charts size from their container via ResizeObserver, never the window.
- Stat strip: use container queries (4 → 2 → 1 columns) based on the space available, not
  the viewport.
- Sidebar: a fixed column on wide screens; below ~900px it becomes a collapsible "Index"
  panel above the content.
- Company table: ~7 default columns that fit a laptop width; the rest behind a toggle (or in
  a row-detail panel); it scrolls horizontally only inside its own box.
- Masthead title: size with `clamp()` against the container (`cqi`), not `vw`.

## Data caveats (show in the UI)

- No revenue or funding data. Frame the dashboard as "success indicators", not profitability.
- Young batches haven't played out, so outcome comparisons filter by minimum age.
- The directory under-represents long-dead early companies (survivorship).
- One row is Y Combinator itself, with no batch; `load_companies()` drops it, leaving 5,883.

## Checks (numbers to match after the port)

With no filters: 5,883 companies, 14% acquired or public, 18% shut down, 1,458 hiring.
"Who makes it" by industry (age ≥ 5, n ≥ 20): 3,203 companies, 8 groups; B2B 25.5%
successful (n = 1,366), Consumer 44.5% failed (n = 658), Healthcare 12.6% successful.
