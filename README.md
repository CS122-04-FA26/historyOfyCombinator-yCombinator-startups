# History of Y Combinator

CS122 project. What factors are indicators of a successful Y Combinator startup?

Team: Tiffany Tran, Abhiram Segu

## Dataset

Y Combinator Startups Full Directory 2005-2026, from Kaggle:
https://www.kaggle.com/datasets/alibekmamyrbay/y-combinator-startups-full-directory-20052026

5,884 companies, 31 columns, one CSV. The CSV is not committed. Download it with the steps below.

**License and attribution.** The dataset is by `alibekmamyrbay` on Kaggle and licensed
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). `web/public/data/companies.json`
was an adapted version (derived columns added, the Y Combinator row removed) shared under the
same CC BY-SA 4.0 license; it was removed once the API took over serving data, but remains in
the git history. Data served by the API is adapted the same way and under the same license. The code in this repo is under the repo's LICENSE file.

## Setup

Create the virtual environment and install the dependencies (`requirements.txt` is what the
API needs at runtime; `requirements-dev.txt` adds the dev server, tests, and the notebook):

```
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

Download the pinned dataset version (shared with the API fallback) into `data/`, then load it into SQLite (`data/yc_startups.db`). The dataset is
public, so no Kaggle account is needed. (`.env.example` holds optional credentials in case Kaggle
ever requires them.)

```
.venv/bin/python setup/download_data.py
.venv/bin/python setup/load_db.py
```

## Web dashboard

A React frontend (`web/`) over a Python FastAPI backend (`api/index.py`). The backend does all the
filtering and statistics with pandas, reusing `src/yc_data.py`; the frontend only displays results.

Run both locally (two terminals; Node 20+):

```
.venv/bin/uvicorn api.index:app --reload --port 8123
```

```
cd web
npm install
npm run dev
```

Vite forwards `/api` requests to port 8123. Interactive API docs are at
http://127.0.0.1:8123/docs. Endpoints: `/api/meta`, `/api/summary`, `/api/companies`,
`/api/outcomes`, `/api/trends`, `/api/acquisitions`; all take the global filters `industry` (repeatable),
`year_min`, `year_max`, `region`.

Data source, in order: `data/yc_startups.db`, else a CSV in `data/`, else a download from Kaggle
(pinned to version 1). Nothing has to be committed for deploys.

Tests (they check the API against numbers verified in pandas):

```
.venv/bin/pytest
```

### Deploy on Vercel

Import the repo in Vercel and keep the Root Directory as the repo root; `vercel.json` builds
`web/` and runs `api/index.py` as a Python function. The function downloads the dataset into
`/tmp` on its first request (about a second), then serves from memory.

Five subject tabs keep the focus on associations with startup success:

- **Success factors:** acquired-or-public outcomes by industry, subindustry, geography, size,
  AI tagging and other features; maturity controls, uncertainty and age-adjusted industry shares.
- **Acquisition detail:** a separate acquisition-only definition, compared by age, industry,
  country and team size, with explicit limitations.
- **Trends over time:** cohort outcomes, top-company shares, and industry mix.
- **AI & tags:** AI concentration and tag-prevalence heatmaps across years/eras/batches,
  cohort detail and overall tag rankings.
- **Company explorer:** inspect companies behind the patterns, including subindustry/status
  columns, search and recruiting filters, plus active-company hiring by size.

For a subindustry drill-down, select a parent industry in the sidebar, then choose
**Success factors → Compare by → Subindustry**. Full source hierarchy paths avoid merging
unrelated niches. Minimum age and sample-size controls apply; small groups remain uncertain.
Legacy section URLs still work; `#tags` opens the dedicated AI & tags tab.

Acquisition detail follows the sidebar filters and excludes public companies from success.
It uses mature cohorts (at least five calendar years since YC batch) for industry, country, and
team-size comparisons. Industry age-adjustment uses the selected mature population's age mix;
industries need 50 companies, with five observations per represented age band for an adjusted
rate. Countries need 40 mature companies. Current team size and location are descriptive,
not validated predictors. Other tabs retain the broader acquired-or-public success definition.

### Additional portfolio analysis

Notebook-backed analyses appear in their subject tabs: **Success factors** includes age-band outcomes,
mature-cohort industry success with age standardization, and country/current-team-size outcomes;
**Company explorer** includes active-company hiring by size; **AI & tags** includes AI concentration
with tag coverage. Tables include denominators, 95% Wilson intervals for crude success shares,
and excluded/missing counts. Global filters also change the reference age mix for standardization.
These snapshot associations are not causal predictions or investment returns. Shared calculations
live in `src/notebook_stats.py` and are served by `/api/notebook`.

### Tags and notebook/dashboard consistency

The tag section in **AI & tags** (`/api/tags?grouping=year`, `era`, or `batch`) offers a
selectable-tag trend chart from the top-20 vocabulary, with coverage in **Show data**.
An expandable heatmap compares all 20 tags with wider, scrollable cells.
The cohort selector sits directly under the cohort's **Top 20 tags** heading; the overall
ranking follows. **Show data** retains all tags.
Tags are whitespace-trimmed and **AI** is merged into **Artificial Intelligence**.
A company with either or both labels counts once under **Artificial Intelligence**;
other labels remain distinct. The notebook and dashboard use the same normalization.
Shares use all companies in the group, including those without tags. Multiple tags per company
mean shares need not sum to 100%. Missing eras are included as **Unassigned era**.

`notebooks/project_analysis.ipynb` is the analysis reference. It and the dashboard use
`src/yc_data.py::clean_companies` for the same normalization, required-field checks, valid-batch
checks, and ID deduplication without changing the source database. Its original analyses are preserved;
additional sections include every tag distribution, top-company counts/shares, acquisition-only
results, yearly trends, and the flag/column reference used by the dashboard. It uses shared
calculations in `src/tag_stats.py`, `src/acquisition_stats.py`, and `src/notebook_stats.py` and
checks the original independently calculated notebook metrics against them. Its final cell
checks the actual unfiltered dashboard API against the notebook tables. Sidebar filters on
the website select subsets; the unfiltered view corresponds to the full notebook population.

To refresh saved notebook charts and run those checks, select the repo's `.venv` Python kernel
and **Restart Kernel and Run All**. The dev requirements include notebook execution dependencies.
`tests/test_notebook_sync.py` also checks the original notebook calculations during pytest.

## Layout

- `data/` downloaded CSV and SQLite db, ignored by git
- `notebooks/` exploratory analysis
- `setup/download_data.py` pulls the Kaggle dataset into `data/`
- `setup/load_db.py` loads the CSV into `data/yc_startups.db`
- `src/yc_data.py` loads the data and adds derived columns (shared by the API and the notebook)
- `api/index.py` FastAPI backend; `tests/test_api.py` its tests
- `web/` React frontend: `src/api.ts` typed API client, `src/views/` one file per tab,
  `src/charts/` SVG chart components, `src/theme.ts` + `src/styles.css` the look
- `vercel.json` Vercel build and routing
- `docs/architecture.md` current data flow, endpoints, and validation
- `docs/archive/react-migration-plan.md` historical migration notes (not current instructions)
