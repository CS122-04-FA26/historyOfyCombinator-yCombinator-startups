"""Descriptive acquisition-only results, shared by the dashboard API.

Age is calendar years since YC batch at the fixed dataset snapshot, not founding age.
"""
import pandas as pd

from .yc_data import SNAPSHOT_YEAR

AGE_LABELS = ["0–4 years", "5–9 years", "10–14 years", "15+ years"]
SIZE_LABELS = ["1–5", "6–10", "11–25", "26–100", "101–500", "500+"]


def acquisition_results(data: pd.DataFrame) -> dict:
    df = data.copy()
    # Match the notebook's analysis population without modifying the cached source.
    for col in ["id", "industry", "outcome", "batch"]:
        df[col] = df[col].astype("string").str.strip().replace("", pd.NA)
    df["outcome"] = df["outcome"].str.casefold().map({
        "successful": "Successful", "surviving": "Surviving", "failed": "Failed",
    })
    df["batch_year"] = pd.to_numeric(df["batch_year"], errors="coerce")
    df = df.dropna(subset=["id", "industry", "outcome", "batch", "batch_year"])
    label_year = df["batch"].str.extract(r"^(?:Winter|Spring|Summer|Fall) (\d{4})$", expand=False)
    df = df.loc[pd.to_numeric(label_year, errors="coerce").eq(df["batch_year"])].drop_duplicates("id").copy()
    df["acquired"] = df["status"].eq("Acquired")
    df["age"] = SNAPSHOT_YEAR - df["batch_year"]
    df["age_band"] = pd.cut(df["age"], [-1, 4, 9, 14, float("inf")], labels=AGE_LABELS)
    mature = df.loc[df["age"].ge(5)].copy()

    def rows(frame, group, minimum=1):
        grouped = frame.groupby(group, observed=True)["acquired"].agg(["size", "sum"])
        return [
            {"group": str(label), "n": int(r["size"]), "acquired": int(r["sum"]),
             "rate": round(100 * r["sum"] / r["size"], 1), "adjusted_rate": None}
            for label, r in grouped.iterrows() if r["size"] >= minimum
        ]

    industries = rows(mature, "industry", 50)
    # Direct standardization to this filtered mature population's age distribution.
    # All represented reference bands must have at least five observations per industry.
    weights = mature["age_band"].value_counts(normalize=True, sort=False)
    weights = weights.loc[weights.gt(0)]
    for row in industries:
        group = mature.loc[mature["industry"].eq(row["group"])]
        cells = group.groupby("age_band", observed=True)["acquired"].agg(["size", "mean"])
        cells = cells.reindex(weights.index)
        if len(weights) and cells["size"].ge(5).all():
            row["adjusted_rate"] = round(float(cells["mean"].mul(weights).sum() * 100), 1)
    industries.sort(key=lambda r: r["rate"], reverse=True)

    mature["country"] = mature["country"].astype("string").str.strip().replace("", pd.NA)
    countries = sorted(rows(mature, "country", 40), key=lambda r: r["rate"], reverse=True)
    mature["size_group"] = pd.cut(
        pd.to_numeric(mature["team_size"], errors="coerce"),
        [0, 5, 10, 25, 100, 500, float("inf")], labels=SIZE_LABELS,
    )
    return {
        "snapshot": f"{SNAPSHOT_YEAR}-05-07",
        "companies": len(df), "acquired": int(df["acquired"].sum()),
        "rate": round(float(df["acquired"].mean() * 100), 1) if len(df) else None,
        "mature_companies": len(mature), "mature_acquired": int(mature["acquired"].sum()),
        "mature_rate": round(float(mature["acquired"].mean() * 100), 1) if len(mature) else None,
        "newest_mature_year": SNAPSHOT_YEAR - 5,
        "age": rows(df, "age_band"), "industry": industries, "country": countries,
        "team_size": rows(mature, "size_group"),
        "unknown_country": int(mature["country"].isna().sum()),
        "small_country_companies": int(mature["country"].notna().sum()) - sum(r["n"] for r in countries),
        "unknown_team_size": int(mature["size_group"].isna().sum()),
    }
