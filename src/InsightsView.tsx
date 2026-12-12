import { useEffect, useMemo, useState } from 'react';

type Sentiment = 'positive' | 'neutral' | 'negative';
type Dataset = {
  id: string; name: string; category: string; kind: 'category' | 'region';
  filename: string; isSampleSlice: boolean; sourceNote: string;
  summary: {
    total_comments: number;
    sentiment_counts: Record<Sentiment, number>;
    sentiment_percentages: Record<Sentiment, number>;
    average_compound: number;
    engine: string;
    language_note: string;
  };
};

export function InsightsView({ mode, selectedId, onSelectId }: {
  mode: 'benchmarks' | 'explorer'; selectedId: string; onSelectId: (id: string) => void;
}) {
  const [datasets, setDatasets] = useState<Dataset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  useEffect(() => {
    let active = true;
    fetch('/api/datasets').then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || 'Could not load benchmark profiles.');
      if (active) setDatasets(body.datasets || []);
    }).catch((reason) => {
      if (active) setError(reason instanceof Error ? reason.message : 'Dataset profiles unavailable.');
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const totals = useMemo(() => datasets.reduce((acc, item) => {
    acc.comments += item.summary.total_comments;
    acc.positive += item.summary.sentiment_counts.positive;
    acc.neutral += item.summary.sentiment_counts.neutral;
    acc.negative += item.summary.sentiment_counts.negative;
    acc.compound += item.summary.average_compound * item.summary.total_comments;
    return acc;
  }, { comments: 0, positive: 0, neutral: 0, negative: 0, compound: 0 }), [datasets]);
  const selected = datasets.find((item) => item.id === selectedId) || datasets[0];
  const filtered = datasets.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()) || item.category.toLowerCase().includes(search.toLowerCase()));
  const pct = (value: number, total: number) => total ? value / total * 100 : 0;

  if (loading) return <section className="panel insights-panel"><p>Loading research benchmark profiles…</p></section>;
  if (error) return <section className="panel insights-panel"><div className="error-banner">{error}</div></section>;
  if (mode === 'explorer' && selected) return <div className="insights-stack">
    <section className="panel dataset-detail">
      <div className="dataset-detail-head"><div><span className="result-kicker">DATASET PROFILE · {selected.kind.toUpperCase()}</span><h2>{selected.name}</h2><p>{selected.sourceNote}</p></div><a className="secondary-button small" href={`/api/datasets/${selected.id}/download`} download>Download source CSV</a></div>
      <div className="metrics-grid">
        <div className="metric-card"><div className="metric-top">COMMENTS PROFILED</div><div className="metric-value">{selected.summary.total_comments.toLocaleString()}</div><div className="metric-detail">Precomputed source snapshot</div></div>
        <div className="metric-card"><div className="metric-top">POSITIVE</div><div className="metric-value">{selected.summary.sentiment_percentages.positive.toFixed(1)}%</div><div className="metric-detail">{selected.summary.sentiment_counts.positive.toLocaleString()} comments</div></div>
        <div className="metric-card"><div className="metric-top">NEUTRAL</div><div className="metric-value">{selected.summary.sentiment_percentages.neutral.toFixed(1)}%</div><div className="metric-detail">{selected.summary.sentiment_counts.neutral.toLocaleString()} comments</div></div>
        <div className="metric-card"><div className="metric-top">NEGATIVE</div><div className="metric-value">{selected.summary.sentiment_percentages.negative.toFixed(1)}%</div><div className="metric-detail">{selected.summary.sentiment_counts.negative.toLocaleString()} comments</div></div>
      </div>
      <div className="panel-heading"><div><h2>Sentiment composition</h2><p>Precomputed VADER distribution</p></div><span className="soft-pill">MEAN {selected.summary.average_compound.toFixed(4)}</span></div>
      <div className="dataset-bar"><i className="positive" style={{width:`${selected.summary.sentiment_percentages.positive}%`}}/><i className="neutral" style={{width:`${selected.summary.sentiment_percentages.neutral}%`}}/><i className="negative" style={{width:`${selected.summary.sentiment_percentages.negative}%`}}/></div>
      <div className="dataset-legend"><span>Positive {selected.summary.sentiment_percentages.positive.toFixed(1)}%</span><span>Neutral {selected.summary.sentiment_percentages.neutral.toFixed(1)}%</span><span>Negative {selected.summary.sentiment_percentages.negative.toFixed(1)}%</span></div>
      <div className="dataset-meta"><div><span>Source file</span><b>{selected.filename}</b></div><div><span>Analysis engine</span><b>{selected.summary.engine}</b></div><div><span>Dataset type</span><b>{selected.isSampleSlice ? 'Sample slice' : 'Category corpus'}</b></div></div>
      <p className="method-note">{selected.summary.language_note} This view uses the benchmark profile snapshot bundled with the original project; it does not fetch or re-score raw comments.</p>
    </section>
    <section className="panel insights-panel"><div className="panel-heading"><div><h2>All datasets</h2><p>Select another source profile</p></div></div><div className="dataset-list">{datasets.map((item) => <button key={item.id} className={item.id === selected.id ? 'dataset-list-item active' : 'dataset-list-item'} onClick={() => onSelectId(item.id)}><span>{item.name}</span><b>{item.summary.total_comments.toLocaleString()}</b></button>)}</div></section>
  </div>;

  return <div className="insights-stack">
    <div className="metrics-grid">
      <div className="metric-card"><div className="metric-top">DATASETS IN SNAPSHOT</div><div className="metric-value">{datasets.length}</div><div className="metric-detail">10 category corpora · 2 regional samples</div></div>
      <div className="metric-card"><div className="metric-top">COMMENTS PROFILED</div><div className="metric-value">{totals.comments.toLocaleString()}</div><div className="metric-detail">Across bundled benchmark profiles</div></div>
      <div className="metric-card"><div className="metric-top">POSITIVE SHARE</div><div className="metric-value">{pct(totals.positive,totals.comments).toFixed(1)}%</div><div className="metric-detail">{totals.positive.toLocaleString()} positive comments</div></div>
      <div className="metric-card"><div className="metric-top">WEIGHTED COMPOUND</div><div className="metric-value">{(totals.comments ? totals.compound/totals.comments : 0).toFixed(3)}</div><div className="metric-detail">Weighted by dataset comment count</div></div>
    </div>
    <section className="panel insights-panel">
      <div className="panel-heading"><div><h2>Dataset benchmarks</h2><p>Compare the precomputed sentiment distribution across research datasets.</p></div><div className="search-box"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a dataset" /></div></div>
      <div className="benchmark-list">{filtered.map((item) => <button key={item.id} className="benchmark-row" onClick={() => onSelectId(item.id)}>
        <div className="benchmark-title"><b>{item.name}</b><span>{item.kind === 'region' ? 'REGIONAL SAMPLE' : 'CATEGORY CORPUS'}</span></div>
        <div className="benchmark-volume">{item.summary.total_comments.toLocaleString()}<small>comments</small></div>
        <div className="benchmark-composition"><div className="dataset-bar"><i className="positive" style={{width:`${item.summary.sentiment_percentages.positive}%`}}/><i className="neutral" style={{width:`${item.summary.sentiment_percentages.neutral}%`}}/><i className="negative" style={{width:`${item.summary.sentiment_percentages.negative}%`}}/></div><small>{item.summary.sentiment_percentages.positive.toFixed(1)}% positive · {item.summary.sentiment_percentages.negative.toFixed(1)}% negative</small></div>
        <div className="benchmark-score">{item.summary.average_compound > 0 ? '+' : ''}{item.summary.average_compound.toFixed(4)}<small>mean compound</small></div>
      </button>)}</div>
      <p className="method-note">These are precomputed VADER benchmark profiles from the supplied research archive, not live YouTube data. Regional entries are 4,000-row samples; VADER is an English-language lexical baseline.</p>
    </section>
  </div>;
}
