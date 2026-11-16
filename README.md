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
API needs at runtime; `requirements-dev.txt` adds the dev server, tests, Streamlit and the notebook):

```
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
```

Download the data into `data/`, then load it into SQLite (`data/yc_startups.db`). The dataset is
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
`/api/outcomes`, `/api/trends`; all take the global filters `industry` (repeatable),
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

Three tabs: Help wanted (find companies to join: hiring, remote, team size, search), Who makes
it (outcome rates by industry, location, team size, etc., limited to batches old enough for
outcomes to have played out), and The long view (trends over batch years).

## Streamlit dashboard (older version)

The original Python version still runs and shows the same numbers:

```
.venv/bin/streamlit run src/main.py
```

## Layout

- `data/` downloaded CSV and SQLite db, ignored by git
- `notebooks/` exploratory analysis
- `setup/download_data.py` pulls the Kaggle dataset into `data/`
- `setup/load_db.py` loads the CSV into `data/yc_startups.db`
- `src/yc_data.py` loads the data and adds derived columns (shared by the API, Streamlit and the notebook)
- `api/index.py` FastAPI backend; `tests/test_api.py` its tests
- `web/` React frontend: `src/api.ts` typed API client, `src/views/` one file per tab,
  `src/charts/` SVG chart components, `src/theme.ts` + `src/styles.css` the look
- `vercel.json` Vercel build and routing
- `src/main.py`, `src/theme.py`, `src/style.css`, `.streamlit/` Streamlit dashboard (older version)
- `docs/react-migration-plan.md` design spec and migration notes
