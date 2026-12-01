"""Dashboard versions of the notebook's descriptive metrics."""
import math

import pandas as pd

from .acquisition_stats import AGE_LABELS, SIZE_LABELS
from .yc_data import AI_TAGS, SNAPSHOT_YEAR


def notebook_results(data: pd.DataFrame) -> dict:
    df = data.copy()
    for col in ['id', 'industry', 'outcome', 'batch']:
        df[col] = df[col].astype('string').str.strip().replace('', pd.NA)
    df['outcome'] = df['outcome'].str.casefold().map({
        'successful': 'Successful', 'surviving': 'Surviving', 'failed': 'Failed'})
    df['batch_year'] = pd.to_numeric(df['batch_year'], errors='coerce')
    df = df.dropna(subset=['id', 'industry', 'outcome', 'batch', 'batch_year'])
    years = df['batch'].str.extract(r'^(?:Winter|Spring|Summer|Fall) (\d{4})$', expand=False)
    df = df.loc[pd.to_numeric(years, errors='coerce').eq(df['batch_year'])].drop_duplicates('id').copy()
    df['age'] = SNAPSHOT_YEAR - df['batch_year']
    df['age_band'] = pd.cut(df['age'], [-1, 4, 9, 14, float('inf')], labels=AGE_LABELS)
    df['success'] = df['outcome'].eq('Successful')
    df['size_group'] = pd.cut(pd.to_numeric(df['team_size'], errors='coerce'),
                              [0, 5, 10, 25, 100, 500, float('inf')], labels=SIZE_LABELS)
    mature = df.loc[df['age'].ge(5)].copy()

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
    weights = mature['age_band'].value_counts(normalize=True, sort=False)
    weights = weights[weights.gt(0)]
    for row in industries:
        cells = mature.loc[mature['industry'].eq(row['group'])].groupby(
            'age_band', observed=True)['success'].agg(['size', 'mean']).reindex(weights.index)
        if len(weights) and cells['size'].ge(5).all():
            row['adjusted_rate'] = float(cells['mean'].mul(weights).sum() * 100)
    mature['country'] = mature['country'].astype('string').str.strip().replace('', pd.NA)
    countries = rows(mature, 'country', 40)
    active = df.loc[df['status'].eq('Active')].copy()
    active['hiring_flag'] = pd.to_numeric(active['is_hiring'], errors='coerce').where(lambda s: s.isin([0, 1]))
    hiring = []
    for label, group in active.groupby('size_group', observed=True):
        known = int(group['hiring_flag'].count())
        count = int(group['hiring_flag'].sum())
        hiring.append(dict(group=str(label), n=len(group), known=known, hiring=count,
                           rate=100*count/known if known else None))
    tags = df['tags'].fillna('').str.split(';').apply(lambda values: {v.strip() for v in values if v.strip()})
    df['known_tags'] = tags.map(bool)
    df['ai'] = tags.apply(lambda values: bool(values & AI_TAGS))
    ai = []
    for year, group in df.groupby('batch_year'):
        known, count = int(group['known_tags'].sum()), int(group['ai'].sum())
        ai.append(dict(year=int(year), n=len(group), known=known, missing=len(group)-known,
                       ai=count, rate=100*count/known if known else None))
    return dict(companies=len(df), mature_companies=len(mature), age=rows(df, 'age_band'),
                industry=industries, country=countries, team_size=rows(mature, 'size_group'),
                hiring=hiring, ai=ai, unknown_country=int(mature['country'].isna().sum()),
                small_country_companies=int(mature['country'].notna().sum())-sum(r['n'] for r in countries),
                unknown_team_size=int(mature['size_group'].isna().sum()),
                active_unknown_size=int(active['size_group'].isna().sum()),
                unknown_hiring=int(active['hiring_flag'].isna().sum()))
