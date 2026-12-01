"""Shared population, age-standardization, and coverage rules for report metrics."""
import pandas as pd

from .yc_data import SNAPSHOT_YEAR, clean_companies

AGE_LABELS = ["0–4 years", "5–9 years", "10–14 years", "15+ years"]
SIZE_LABELS = ["1–5", "6–10", "11–25", "26–100", "101–500", "500+"]


def analysis_population(data: pd.DataFrame, *, acquired_only: bool = False) -> tuple[pd.DataFrame, pd.DataFrame]:
    df = clean_companies(data)
    df["success"] = df["status"].eq("Acquired") if acquired_only else df["outcome"].eq("Successful")
    df["age"] = SNAPSHOT_YEAR - df["batch_year"]
    df["age_band"] = pd.cut(df["age"], [-1, 4, 9, 14, float("inf")], labels=AGE_LABELS)
    df["size_group"] = pd.cut(pd.to_numeric(df["team_size"], errors="coerce"),
                              [0, 5, 10, 25, 100, 500, float("inf")], labels=SIZE_LABELS)
    df["country"] = df["country"].astype("string").str.strip().replace("", pd.NA)
    return df, df.loc[df["age"].ge(5)].copy()


def adjusted_industry_rates(mature: pd.DataFrame) -> pd.Series:
    """Standardize all industries in one grouping; require ≥5 companies per reference band."""
    weights = mature["age_band"].value_counts(normalize=True, sort=False)
    weights = weights[weights.gt(0)]
    if weights.empty:
        return pd.Series(dtype=float)
    cells = mature.groupby(["industry", "age_band"], observed=True)["success"].agg(["size", "mean"])
    counts = cells["size"].unstack().reindex(columns=weights.index)
    rates = cells["mean"].unstack().reindex(columns=weights.index)
    adjusted = rates.mul(weights).sum(axis=1, min_count=len(weights)) * 100
    return adjusted.where(counts.ge(5).all(axis=1))


def coverage_counts(mature: pd.DataFrame, countries: list[dict]) -> dict:
    return dict(unknown_country=int(mature["country"].isna().sum()),
                small_country_companies=int(mature["country"].notna().sum()) - sum(r["n"] for r in countries),
                unknown_team_size=int(mature["size_group"].isna().sum()))
