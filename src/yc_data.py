"""Load the YC companies table and add the derived columns the dashboard uses."""
import sqlite3
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "yc_startups.db"

# the Kaggle snapshot is dated 2026-05-07; company_age is measured from this year
SNAPSHOT_YEAR = 2026

OUTCOMES = ["Successful", "Surviving", "Failed"]
TEAM_BUCKETS = ["1-5", "6-10", "11-25", "26-100", "101-500", "500+"]
SEASON_ORDER = {"Winter": 1, "Spring": 2, "Summer": 3, "Fall": 4}

# tags that mark a company as AI-focused
AI_TAGS = {"Artificial Intelligence", "AI", "Generative AI", "Machine Learning", "AI Assistant"}

# the 4 largest industries get their own line in trend charts; the rest fold into "Other"
INDUSTRY_GROUPS = ["B2B", "Consumer", "Healthcare", "Fintech", "Other"]


def load_companies(db_path: Path = DB_PATH) -> pd.DataFrame:
    if not db_path.exists():
        raise FileNotFoundError(
            f"{db_path} not found. Run setup/download_data.py then setup/load_db.py."
        )
    with sqlite3.connect(db_path) as conn:
        df = pd.read_sql_query("SELECT * FROM yc_companies", conn)

    # the directory lists Y Combinator itself with no batch; it isn't a portfolio company
    df = df[df["batch_year"].notna()].copy()

    # sqlite stores bools as 0/1
    for col in ["top_company", "in_sf_bay", "in_us", "is_remote", "is_hiring", "nonprofit"]:
        df[col] = df[col].astype(bool)
    df["batch_year"] = df["batch_year"].astype(int)
    df["company_age"] = df["company_age"].astype(int)

    df["is_successful"] = df["outcome"].eq("Successful")
    df["is_failed"] = df["outcome"].eq("Failed")
    df["industry_group"] = df["industry"].where(df["industry"].isin(INDUSTRY_GROUPS), "Other")
    df["subindustry_name"] = df["subindustry"].str.split(" -> ").str[-1]
    df["batch_sort"] = df["batch_year"] * 10 + df["batch_season"].map(SEASON_ORDER).fillna(0)
    df["tag_list"] = df["tags"].fillna("").str.split(";").apply(lambda t: [x for x in t if x])
    df["is_ai"] = df["tag_list"].apply(lambda t: bool(AI_TAGS.intersection(t)))
    df["location"] = df["city"].fillna("").str.cat(df["country"].fillna(""), sep=", ").str.strip(", ")
    df["team_bucket"] = pd.Categorical(df["team_bucket"], categories=TEAM_BUCKETS, ordered=True)
    return df


def outcome_rates(df: pd.DataFrame, by: str, min_n: int = 1) -> pd.DataFrame:
    """Share of each outcome per group of `by`, with group size n. Groups under min_n are dropped."""
    counts = pd.crosstab(df[by], df["outcome"]).reindex(columns=OUTCOMES, fill_value=0)
    n = counts.sum(axis=1)
    rates = counts.div(n, axis=0).mul(100).round(1)
    rates["n"] = n
    return rates[rates["n"] >= min_n].sort_values("Successful", ascending=False)
