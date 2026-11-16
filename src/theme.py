"""The YC Almanac look: palette, chart styling, and the HTML pieces of the page."""
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from yc_data import INDUSTRY_GROUPS

# print-ink palette, validated (lightness, chroma, colorblind separation, contrast)
# against the newsprint surface below. Re-run the validator if any of these change.
PAPER = "#f2eadb"
INK = "#1e1b16"
INK_2 = "#5a5246"
GRID = "rgba(30, 27, 22, 0.10)"
VERMILION = "#e2541a"
TEAL = "#0e8f80"
PRUSSIAN = "#2867b2"
OCHRE = "#b8860b"
PLUM = "#8a5a9e"

# color follows the entity, so these never change with filters
OUTCOME_COLORS = {"Successful": VERMILION, "Surviving": TEAL, "Failed": PRUSSIAN}
INDUSTRY_COLORS = dict(zip(INDUSTRY_GROUPS, [PRUSSIAN, VERMILION, TEAL, OCHRE, PLUM]))

# loaded by .streamlit/config.toml
SANS = '"Schibsted Grotesk", sans-serif'
MONO = '"Martian Mono", monospace'


def inject_css() -> None:
    css = (Path(__file__).parent / "style.css").read_text()
    st.markdown(f"<style>{css}</style>", unsafe_allow_html=True)


def style(fig: go.Figure, height: int = 420) -> go.Figure:
    """Apply the almanac look to a plotly figure."""
    fig.update_layout(
        height=height,
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family=SANS, color=INK_2, size=13),
        margin=dict(l=10, r=10, t=30, b=10),
        legend=dict(orientation="h", yanchor="bottom", y=1.02, x=0, title=None, traceorder="normal"),
        hoverlabel=dict(bgcolor=INK, bordercolor=INK, font=dict(family=MONO, color=PAPER, size=12)),
    )
    axis = dict(
        gridcolor=GRID,
        linecolor=INK,
        tickfont=dict(family=MONO, color=INK_2, size=11),
        zeroline=False,
    )
    fig.update_xaxes(**axis)
    fig.update_yaxes(**axis)
    return fig


def roman(n: int) -> str:
    out = ""
    for value, numeral in [(10, "X"), (9, "IX"), (5, "V"), (4, "IV"), (1, "I")]:
        while n >= value:
            out += numeral
            n -= value
    return out


def masthead(n_years: int, first_year: int, n_batches: int, n_companies: int, filed: str) -> None:
    st.markdown(
        '<header class="yc-masthead">'
        '<div class="yc-dateline">'
        f"<span>Vol. {roman(n_years)} &nbsp;·&nbsp; Est. {first_year}</span>"
        f"<span>{n_batches} batches &nbsp;·&nbsp; {n_companies:,} companies</span>"
        f"<span>Filed {filed}</span>"
        "</div>"
        '<div class="yc-title" role="heading" aria-level="1">The YC <em>Almanac</em></div>'
        f'<p class="yc-deck">{n_years} years of Y Combinator: who got acquired, who folded, '
        "and who is hiring right now.</p>"
        '<div class="yc-rule"></div>'
        "</header>",
        unsafe_allow_html=True,
    )


def stat_strip(stats: list[tuple[str, str, bool]]) -> None:
    """Headline numbers as newspaper columns; each stat is (label, value, accented)."""
    st.markdown(
        '<div class="yc-stats">'
        + "".join(
            f'<div class="yc-stat{" yc-stat-accent" if accent else ""}">'
            f'<div class="yc-stat-value">{value}</div><div class="yc-stat-label">{label}</div></div>'
            for label, value, accent in stats
        )
        + "</div>",
        unsafe_allow_html=True,
    )


def sidebar_title(text: str) -> None:
    st.sidebar.markdown(f'<div class="yc-index-title">{text}</div>', unsafe_allow_html=True)


def sidebar_footnote(html: str) -> None:
    st.sidebar.markdown(f'<div class="yc-footnote">{html}</div>', unsafe_allow_html=True)


def section(kicker: str, headline: str) -> None:
    st.markdown(f'<div class="yc-kicker">{kicker}</div>', unsafe_allow_html=True)
    st.subheader(headline, anchor=False)


def show_data(df: pd.DataFrame) -> None:
    with st.expander("Show data"):
        st.dataframe(df, width="stretch")
