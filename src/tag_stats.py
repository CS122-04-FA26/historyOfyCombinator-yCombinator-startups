"""Company-level tag counts, with AI merged into Artificial Intelligence."""
from collections import Counter

import pandas as pd

from .yc_data import normalize_tags


def tag_results(data: pd.DataFrame, grouping: str = 'year') -> dict:
    df = data.sort_values('batch_sort', kind='stable').copy()
    df['tag_set'] = df['tags'].apply(normalize_tags).astype(object)

    def distribution(frame, label, limit=None):
        counts = Counter(tag for tags in frame['tag_set'] for tag in tags)
        ordered = sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
        return dict(label=str(label), companies=len(frame),
                    tagged=int(frame['tag_set'].map(bool).sum()), distinct_tags=len(counts),
                    tags=[dict(tag=tag, count=count, pct=round(100*count/len(frame), 1))
                          for tag, count in ordered[:limit]])

    column = {'year': 'batch_year', 'era': 'era', 'batch': 'batch'}[grouping]
    if grouping == 'era':
        df[column] = df[column].astype('string').str.strip().replace('', pd.NA).fillna('Unassigned era')
    return dict(all_time=distribution(df, 'All time'), grouping=grouping,
                groups=[distribution(frame, label)
                        for label, frame in df.groupby(column, sort=False)])
