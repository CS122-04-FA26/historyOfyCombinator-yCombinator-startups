"""Dashboard versions of the notebook's descriptive metrics."""
import math

import pandas as pd

from .analysis import adjusted_industry_rates, analysis_population, coverage_counts
from .yc_data import AI_TAGS, normalize_tags


def notebook_results(data: pd.DataFrame) -> dict:
    df, mature = analysis_population(data)

    def rows(frame, column, minimum=1):
        result = []
        for label, group in frame.groupby(column, observed=True):
            n = len(group)
            if n < minimum:
                continue
            successes = int(group['success'].sum())
            p, z = successes / n, 1.96
            center = (p + z*z/(2*n)) / (1 + z*z/n)
            half = z * math.sqrt(p*(1-p)/n + z*z/(4*n*n)) / (1 + z*z/n)
            result.append(dict(group=str(label), n=n, successes=successes,
                               active=int(group['outcome'].eq('Surviving').sum()),
                               failures=int(group['outcome'].eq('Failed').sum()),
                               rate=100*p, low=100*(center-half), high=100*(center+half),
                               adjusted_rate=None))
        return result

    industries = rows(mature, 'industry', 50)
    adjusted = adjusted_industry_rates(mature)
    for row in industries:
        rate = adjusted.get(row['group'])
        row['adjusted_rate'] = float(rate) if pd.notna(rate) else None
    countries = rows(mature, 'country', 40)
    active = df.loc[df['status'].eq('Active')].copy()
    active['hiring_flag'] = pd.to_numeric(active['is_hiring'], errors='coerce').where(lambda s: s.isin([0, 1]))
    hiring = []
    for label, group in active.groupby('size_group', observed=True):
        known = int(group['hiring_flag'].count())
        count = int(group['hiring_flag'].sum())
        hiring.append(dict(group=str(label), n=len(group), known=known, hiring=count,
                           rate=100*count/known if known else None))
    tags = df['tags'].apply(normalize_tags)
    df['known_tags'] = tags.map(bool)
    df['ai'] = tags.apply(lambda values: bool(AI_TAGS.intersection(values)))
    ai = []
    for year, group in df.groupby('batch_year'):
        known, count = int(group['known_tags'].sum()), int(group['ai'].sum())
        ai.append(dict(year=int(year), n=len(group), known=known, missing=len(group)-known,
                       ai=count, rate=100*count/known if known else None))
    return dict(companies=len(df), mature_companies=len(mature), age=rows(df, 'age_band'),
                industry=industries, country=countries, team_size=rows(mature, 'size_group'),
                hiring=hiring, ai=ai, **coverage_counts(mature, countries),
                active_unknown_size=int(active['size_group'].isna().sum()),
                unknown_hiring=int(active['hiring_flag'].isna().sum()))
