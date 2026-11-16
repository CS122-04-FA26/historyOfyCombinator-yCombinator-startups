"""FastAPI backend for the YC Almanac dashboard.

Local:  .venv/bin/uvicorn api.index:app --reload --port 8123   (docs at /docs)
Vercel: this file is the Python function; vercel.json routes /api/* here.
"""
import sys
from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Query
from pydantic import BaseModel

# yc_data lives in src/ so the Streamlit app, the notebook and this API share one loader
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "src"))
from yc_data import INDUSTRY_GROUPS, OUTCOMES, SNAPSHOT_YEAR, TEAM_BUCKETS, load_companies, outcome_rates  # noqa: E402

app = FastAPI(
    title="YC Almanac API",
    description="Y Combinator company statistics. Data: CC BY-SA 4.0, alibekmamyrbay on Kaggle.",
)


@lru_cache(maxsize=1)
def companies() -> pd.DataFrame:
    return load_companies()


# ---- shared filters --------------------------------------------------------

Region = Literal["Anywhere", "SF Bay Area", "United States", "Outside US"]


class GlobalFilters(BaseModel):
    industry: list[str]
    year_min: int | None
    year_max: int | None
    region: Region


def global_filters(
    industry: Annotated[list[str] | None, Query(description="Repeat to pick several")] = None,
    year_min: int | None = None,
    year_max: int | None = None,
    region: Region = "Anywhere",
) -> GlobalFilters:
    return GlobalFilters(industry=industry or [], year_min=year_min, year_max=year_max, region=region)


def filtered(f: GlobalFilters) -> pd.DataFrame:
    df = companies()
    mask = pd.Series(True, index=df.index)
    if f.industry:
        mask &= df["industry"].isin(f.industry)
    if f.year_min is not None:
        mask &= df["batch_year"] >= f.year_min
    if f.year_max is not None:
        mask &= df["batch_year"] <= f.year_max
    if f.region == "SF Bay Area":
        mask &= df["in_sf_bay"]
    elif f.region == "United States":
        mask &= df["in_us"]
    elif f.region == "Outside US":
        mask &= ~df["in_us"]
    return df[mask]


Filters = Annotated[GlobalFilters, Depends(global_filters)]


def clean(value):
    """JSON-safe scalars: NaN -> None, numpy types -> Python types."""
    if isinstance(value, list):
        return value
    if pd.isna(value):
        return None
    return value.item() if hasattr(value, "item") else value


# ---- /api/meta -------------------------------------------------------------

# id -> (label, column, note). Boolean columns are reported as "Yes"/"No".
DIMENSIONS = {
    "industry": ("Industry", "industry", None),
    "subindustry": ("Subindustry", "subindustry_name", None),
    "country": ("Country", "country", None),
    "team_size": (
        "Team size (current)",
        "team_bucket",
        "Team size is today's headcount, not size at founding, so it partly reflects the outcome.",
    ),
    "ai_focused": ("AI-focused", "is_ai", None),
    "sf_bay": ("SF Bay Area", "in_sf_bay", None),
    "remote": ("Remote", "is_remote", None),
    "batch_season": ("Batch season", "batch_season", None),
}


class Dimension(BaseModel):
    id: str
    label: str
    note: str | None


class Meta(BaseModel):
    snapshot: str
    total_companies: int
    batches: int
    year_min: int
    year_max: int
    industries: list[str]
    team_buckets: list[str]
    outcomes: list[str]
    industry_groups: list[str]
    dimensions: list[Dimension]


@app.get("/api/meta", response_model=Meta)
def meta() -> Meta:
    df = companies()
    return Meta(
        snapshot=f"{SNAPSHOT_YEAR}-05-07",
        total_companies=len(df),
        batches=df["batch"].nunique(),
        year_min=int(df["batch_year"].min()),
        year_max=int(df["batch_year"].max()),
        industries=sorted(df["industry"].unique()),
        team_buckets=TEAM_BUCKETS,
        outcomes=OUTCOMES,
        industry_groups=INDUSTRY_GROUPS,
        dimensions=[Dimension(id=k, label=label, note=note) for k, (label, _, note) in DIMENSIONS.items()],
    )


# ---- /api/summary ----------------------------------------------------------


class Summary(BaseModel):
    companies: int
    pct_successful: float | None
    pct_failed: float | None
    hiring: int


@app.get("/api/summary", response_model=Summary)
def summary(f: Filters) -> Summary:
    df = filtered(f)
    empty = len(df) == 0
    return Summary(
        companies=len(df),
        pct_successful=None if empty else round(df["is_successful"].mean() * 100, 1),
        pct_failed=None if empty else round(df["is_failed"].mean() * 100, 1),
        hiring=int(df["is_hiring"].sum()),
    )


# ---- /api/companies --------------------------------------------------------

Sort = Literal["top", "team", "newest"]
SORTS: dict[str, tuple[list[str], list[bool]]] = {
    "top": (["top_company", "team_size"], [False, False]),  # YC top company, then team size
    "team": (["team_size"], [False]),
    "newest": (["batch_sort"], [False]),
}

COMPANY_FIELDS = {
    "id": "id",
    "name": "name",
    "batch": "batch",
    "industry": "industry",
    "subindustry_name": "subindustry",
    "team_size": "teamSize",
    "location": "location",
    "stage": "stage",
    "status": "status",
    "top_company": "topCompany",
    "is_hiring": "isHiring",
    "is_remote": "isRemote",
    "one_liner": "oneLiner",
    "website": "website",
}


class Company(BaseModel):
    id: int
    name: str
    batch: str
    industry: str
    subindustry: str
    teamSize: int | None
    location: str
    stage: str
    status: str
    topCompany: bool
    isHiring: bool
    isRemote: bool
    oneLiner: str | None
    website: str | None


class CompanyPage(BaseModel):
    total: int
    offset: int
    items: list[Company]


@app.get("/api/companies", response_model=CompanyPage)
def list_companies(
    f: Filters,
    hiring: bool = False,
    remote: bool = False,
    team_size: Annotated[list[str] | None, Query(description="Team buckets, repeat to pick several")] = None,
    q: str = "",
    sort: Sort = "top",
    offset: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> CompanyPage:
    df = filtered(f)
    if hiring:
        df = df[df["is_hiring"]]
    if remote:
        df = df[df["is_remote"]]
    if team_size:
        df = df[df["team_bucket"].isin(team_size)]
    if q.strip():
        text = df["name"] + " " + df["one_liner"].fillna("") + " " + df["tags"].fillna("")
        df = df[text.str.contains(q.strip(), case=False, regex=False)]

    by, ascending = SORTS[sort]
    df = df.sort_values(by, ascending=ascending, kind="stable", na_position="last")

    page = df.iloc[offset : offset + limit]
    items = [
        Company(**{key: clean(row[col]) for col, key in COMPANY_FIELDS.items()})
        for row in page[list(COMPANY_FIELDS)].to_dict("records")
    ]
    return CompanyPage(total=len(df), offset=offset, items=items)


# ---- /api/outcomes ---------------------------------------------------------


class OutcomeRow(BaseModel):
    group: str
    n: int
    successful: float
    surviving: float
    failed: float


class Outcomes(BaseModel):
    companies: int
    newest_batch_year: int
    rows: list[OutcomeRow]


@app.get("/api/outcomes", response_model=Outcomes)
def outcomes(
    f: Filters,
    dimension: str = "industry",
    min_age: Annotated[int, Query(ge=0, le=30)] = 5,
    min_n: Annotated[int, Query(ge=1)] = 20,
) -> Outcomes:
    if dimension not in DIMENSIONS:
        raise HTTPException(422, f"Unknown dimension {dimension!r}; options: {', '.join(DIMENSIONS)}")
    _, col, _ = DIMENSIONS[dimension]

    mature = filtered(f)
    mature = mature[mature["company_age"] >= min_age].copy()
    if mature[col].dtype == bool:
        mature[col] = mature[col].map({True: "Yes", False: "No"})

    rows = [] if mature.empty else [
        OutcomeRow(group=str(group), n=int(r["n"]), successful=r["Successful"], surviving=r["Surviving"], failed=r["Failed"])
        for group, r in outcome_rates(mature, col, min_n=min_n).iterrows()
    ]
    return Outcomes(companies=len(mature), newest_batch_year=SNAPSHOT_YEAR - min_age, rows=rows)


# ---- /api/trends -----------------------------------------------------------


class YearOutcomes(BaseModel):
    year: int
    successful: int
    surviving: int
    failed: int


class YearShare(BaseModel):
    year: int
    shares: dict[str, float]  # industry group -> % of that year's companies


class YearAi(BaseModel):
    year: int
    pct_ai: float
    tagged: int


class Trends(BaseModel):
    outcomes_by_year: list[YearOutcomes]
    industry_share: list[YearShare]
    ai_share: list[YearAi]


@app.get("/api/trends", response_model=Trends)
def trends(f: Filters) -> Trends:
    df = filtered(f)
    if df.empty:
        return Trends(outcomes_by_year=[], industry_share=[], ai_share=[])

    counts = pd.crosstab(df["batch_year"], df["outcome"]).reindex(columns=OUTCOMES, fill_value=0)
    share = pd.crosstab(df["batch_year"], df["industry_group"], normalize="index").mul(100).round(1)
    share = share[[g for g in INDUSTRY_GROUPS if g in share.columns]]

    # recent batches are often untagged, so take the share among tagged companies only
    tagged = df[df["tag_list"].str.len() > 0]
    ai = tagged.groupby("batch_year")["is_ai"].agg(["mean", "size"])

    return Trends(
        outcomes_by_year=[
            YearOutcomes(year=int(y), successful=int(r["Successful"]), surviving=int(r["Surviving"]), failed=int(r["Failed"]))
            for y, r in counts.iterrows()
        ],
        industry_share=[
            YearShare(year=int(y), shares={g: float(v) for g, v in r.items()}) for y, r in share.iterrows()
        ],
        ai_share=[
            YearAi(year=int(y), pct_ai=round(float(r["mean"]) * 100, 1), tagged=int(r["size"])) for y, r in ai.iterrows()
        ],
    )
