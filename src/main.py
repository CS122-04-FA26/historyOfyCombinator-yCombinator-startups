"""YC startups dashboard. Run from the repo root with: .venv/bin/streamlit run src/main.py"""
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

import theme
from theme import INDUSTRY_COLORS, OUTCOME_COLORS, PAPER, VERMILION, section, show_data, style
from yc_data import (
    INDUSTRY_GROUPS,
    OUTCOMES,
    SNAPSHOT_YEAR,
    TEAM_BUCKETS,
    load_companies,
    outcome_rates,
)

DIMENSIONS = {
    "Industry": "industry",
    "Subindustry": "subindustry_name",
    "Country": "country",
    "Team size (current)": "team_bucket",
    "AI-focused": "is_ai",
    "SF Bay Area": "in_sf_bay",
    "Remote": "is_remote",
    "Batch season": "batch_season",
}

st.set_page_config(page_title="The YC Almanac", page_icon="📰", layout="wide")
theme.inject_css()


@st.cache_data
def get_data() -> pd.DataFrame:
    return load_companies()


df = get_data()

# ---- global filters --------------------------------------------------------
theme.sidebar_title("Index")
industries = st.sidebar.multiselect(
    "Industry", sorted(df["industry"].unique()), placeholder="All industries"
)
year_min, year_max = int(df["batch_year"].min()), int(df["batch_year"].max())
years = st.sidebar.slider("Batch year", year_min, year_max, (year_min, year_max))
region = st.sidebar.radio("Location", ["Anywhere", "SF Bay Area", "United States", "Outside US"])

view = df[df["batch_year"].between(*years)]
if industries:
    view = view[view["industry"].isin(industries)]
if region == "SF Bay Area":
    view = view[view["in_sf_bay"]]
elif region == "United States":
    view = view[view["in_us"]]
elif region == "Outside US":
    view = view[~view["in_us"]]

theme.sidebar_footnote(
    f"Source: Kaggle YC directory, snapshot {SNAPSHOT_YEAR}-05-07.<br>"
    "“Successful” means acquired or public. The dataset has no revenue or funding figures."
)

# ---- masthead & headline numbers -------------------------------------------
theme.masthead(
    n_years=df["batch_year"].nunique(),
    first_year=year_min,
    n_batches=df["batch"].nunique(),
    n_companies=len(df),
    filed=f"7 May {SNAPSHOT_YEAR}",
)
theme.stat_strip([
    ("Companies in view", f"{len(view):,}", False),
    ("Acquired or public", f"{view['is_successful'].mean():.0%}" if len(view) else "–", True),
    ("Shut down", f"{view['is_failed'].mean():.0%}" if len(view) else "–", False),
    ("Hiring now", f"{view['is_hiring'].sum():,}", False),
])

tab_jobs, tab_success, tab_trends = st.tabs(["Help wanted", "Who makes it", "The long view"])

# ---- tab 1: job seekers ----------------------------------------------------
with tab_jobs:
    section("Classifieds", "Find a company to join")
    f1, f2, f3, f4 = st.columns([1, 1, 2, 2])
    hiring_only = f1.toggle("Hiring now", value=True)
    remote_only = f2.toggle("Remote", value=False)
    sizes = f3.multiselect("Team size", TEAM_BUCKETS, placeholder="Any size")
    query = f4.text_input("Search name, description, tags", placeholder="e.g. developer tools")

    jobs = view
    if hiring_only:
        jobs = jobs[jobs["is_hiring"]]
    if remote_only:
        jobs = jobs[jobs["is_remote"]]
    if sizes:
        jobs = jobs[jobs["team_bucket"].isin(sizes)]
    if query:
        text = jobs["name"] + " " + jobs["one_liner"].fillna("") + " " + jobs["tags"].fillna("")
        jobs = jobs[text.str.contains(query, case=False, regex=False)]

    sort = st.radio(
        "Sort by",
        ["YC top company, then team size", "Team size", "Newest batch"],
        horizontal=True,
    )
    if sort == "YC top company, then team size":
        jobs = jobs.sort_values(["top_company", "team_size"], ascending=False)
    elif sort == "Team size":
        jobs = jobs.sort_values("team_size", ascending=False)
    else:
        jobs = jobs.sort_values("batch_sort", ascending=False)

    st.caption(f"{len(jobs):,} companies")
    st.dataframe(
        jobs[
            ["name", "one_liner", "batch", "industry", "subindustry_name", "team_size",
             "location", "stage", "status", "top_company", "is_hiring", "website"]
        ],
        hide_index=True,
        width="stretch",
        height=560,
        column_config={
            "name": "Company",
            "one_liner": st.column_config.TextColumn("What they do", width="large"),
            "batch": "Batch",
            "industry": "Industry",
            "subindustry_name": "Subindustry",
            "team_size": st.column_config.NumberColumn("Team", format="%d"),
            "location": "Location",
            "stage": "Stage",
            "status": "Status",
            "top_company": "YC top co.",
            "is_hiring": "Hiring",
            "website": st.column_config.LinkColumn("Website"),
        },
    )

# ---- tab 2: success factors ------------------------------------------------
with tab_success:
    section("Outcomes", "Who gets acquired, and who folds")
    st.markdown(
        "Young companies haven't had time to be acquired or shut down, so outcomes are "
        "compared only across batches old enough to have played out."
    )
    s1, s2, s3 = st.columns(3)
    dim_label = s1.selectbox("Compare by", list(DIMENSIONS))
    min_age = s2.slider("Minimum company age (years)", 0, 15, 5)
    min_n = s3.slider("Hide groups smaller than", 1, 100, 20)

    mature = view[view["company_age"] >= min_age]
    rates = outcome_rates(mature, DIMENSIONS[dim_label], min_n=min_n)
    st.caption(
        f"{len(mature):,} companies from batches {SNAPSHOT_YEAR - min_age} and earlier, "
        f"{len(rates)} groups shown, sorted by % acquired or public"
    )

    if rates.empty:
        st.info("No groups match. Lower the minimum age or group size.")
    else:
        labels = rates.index.astype(str)
        fig = go.Figure()
        for outcome in OUTCOMES:
            fig.add_bar(
                y=labels,
                x=rates[outcome],
                name=outcome,
                orientation="h",
                marker=dict(color=OUTCOME_COLORS[outcome], line=dict(color=PAPER, width=2)),
                customdata=rates["n"],
                hovertemplate="%{y}<br>" + outcome + ": %{x:.1f}%<br>n = %{customdata:,}<extra></extra>",
            )
        fig.update_layout(barmode="stack", bargap=0.35)
        fig.update_yaxes(autorange="reversed", showgrid=False)
        fig.update_xaxes(ticksuffix="%", range=[0, 101], dtick=20)
        st.plotly_chart(style(fig, height=max(320, 34 * len(rates) + 80)), width="stretch")
        show_data(rates)

    if dim_label == "Team size (current)":
        st.caption(
            "Team size is today's headcount, not size at founding, so it partly reflects the outcome."
        )

# ---- tab 3: trends ---------------------------------------------------------
with tab_trends:
    by_year = (
        pd.crosstab(view["batch_year"], view["outcome"]).reindex(columns=OUTCOMES, fill_value=0)
    )
    section("By the year", "Every batch, and how it turned out")
    fig = go.Figure()
    for outcome in OUTCOMES:
        fig.add_bar(
            x=by_year.index,
            y=by_year[outcome],
            name=outcome,
            marker=dict(color=OUTCOME_COLORS[outcome], line=dict(color=PAPER, width=2)),
            hovertemplate="%{x}<br>" + outcome + ": %{y:,}<extra></extra>",
        )
    fig.update_layout(barmode="stack", bargap=0.2, hovermode="x")
    fig.update_xaxes(showgrid=False, dtick=2)
    st.plotly_chart(style(fig), width="stretch")
    st.caption(
        "Early years are small partly because the directory lists fewer of the companies "
        "that shut down long ago."
    )
    show_data(by_year)

    t1, t2 = st.columns(2)
    with t1:
        section("Industry mix", "Share of each batch year")
        share = (
            pd.crosstab(view["batch_year"], view["industry_group"], normalize="index")
            .mul(100)
            .reindex(columns=INDUSTRY_GROUPS)
            .dropna(axis=1, how="all")
            .fillna(0)
        )
        fig = go.Figure()
        for industry in share.columns:
            fig.add_scatter(
                x=share.index,
                y=share[industry],
                name=industry,
                mode="lines",
                line=dict(color=INDUSTRY_COLORS[industry], width=2),
                hovertemplate=industry + ": %{y:.1f}%<extra></extra>",
            )
        fig.update_layout(hovermode="x unified")
        fig.update_yaxes(ticksuffix="%")
        st.plotly_chart(style(fig), width="stretch")
        show_data(share.round(1))

    with t2:
        section("The AI wave", "AI-focused companies, % of batch year")
        # recent batches are often untagged, so take the share among tagged companies only
        tagged = view[view["tags"].notna()]
        ai = tagged.groupby("batch_year")["is_ai"].mean().mul(100).rename("AI-focused %")
        fig = go.Figure()
        fig.add_scatter(
            x=ai.index,
            y=ai.values,
            mode="lines+markers",
            line=dict(color=VERMILION, width=2),
            marker=dict(size=8, line=dict(color=PAPER, width=2)),
            hovertemplate="%{x}: %{y:.1f}%<extra></extra>",
            showlegend=False,
        )
        fig.update_layout(hovermode="x")
        fig.update_yaxes(ticksuffix="%", rangemode="tozero")
        st.plotly_chart(style(fig), width="stretch")
        st.caption("Share of companies with tags. Over half of 2026 companies have no tags yet.")
        show_data(ai.round(1).to_frame())
