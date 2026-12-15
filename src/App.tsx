import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDownToLine, BarChart3, ChevronRight,
  CircleHelp, FileSpreadsheet, FlaskConical, LayoutDashboard, LoaderCircle,
  Moon, Plus, Search, Settings2, Sparkles, Sun, UploadCloud,
  WandSparkles, Youtube,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis,
} from 'recharts';
import { InsightsView } from './InsightsView';
import { YouTubeView } from './YouTubeView';

type Sentiment = 'positive' | 'neutral' | 'negative';
type Summary = {
  total_comments: number;
  sentiment_counts: Record<Sentiment, number>;
  sentiment_percentages: Record<Sentiment, number>;
  average_compound: number;
  skipped_chunks?: number;
  engine: string;
  language_note: string;
};
type ResultRow = {
  index: number;
  comment: string;
  sentiment: Sentiment;
  compound: number;
  positive: number;
  neutral: number;
  negative: number;
  confidence?: number;
  nuance_flag?: boolean;
  nuance_note?: string;
  topic?: string;
};
type Analysis = { summary: Summary; results?: ResultRow[]; filename?: string; schema?: Record<string, unknown>; audience_takeaway?: string; model?: string };
type Page = 'overview' | 'text' | 'csv' | 'youtube' | 'benchmarks' | 'explorer';

const COLORS: Record<Sentiment, string> = {
  positive: '#16a77a', neutral: '#8b93a7', negative: '#ef6575',
};

const nav: { id: Page; label: string; icon: typeof LayoutDashboard; hint: string }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, hint: 'Workspace summary' },
  { id: 'text', label: 'Text analyzer', icon: WandSparkles, hint: 'Analyze comment batches' },
  { id: 'csv', label: 'CSV pipeline', icon: FileSpreadsheet, hint: 'Import large datasets' },
  { id: 'youtube', label: 'Live YouTube', icon: Youtube, hint: 'Search real videos and comments' },
  { id: 'benchmarks', label: 'Benchmarks', icon: BarChart3, hint: 'Compare 12 source datasets' },
  { id: 'explorer', label: 'Dataset explorer', icon: FlaskConical, hint: 'Inspect dataset profiles' },
];

function Metric({ label, value, detail, accent }: { label: string; value: string; detail: string; accent: string }) {
  return <div className="metric-card">
    <div className="metric-top"><span>{label}</span><span className="metric-dot" style={{ background: accent }} /></div>
    <div className="metric-value">{value}</div><div className="metric-detail">{detail}</div>
  </div>;
}

function App() {
  const [page, setPage] = useState<Page>('overview');
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('yia-theme');
    return saved ? saved === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [comments, setComments] = useState('');
  const [engine, setEngine] = useState<'vader' | 'gemini'>('vader');
  const [selectedDatasetId, setSelectedDatasetId] = useState('gaming');
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [health, setHealth] = useState<'checking' | 'online' | 'offline'>('checking');
  const [query, setQuery] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('yia-theme', dark ? 'dark' : 'light');
  }, [dark]);

  useEffect(() => {
    fetch('/api/health').then((r) => {
      if (!r.ok) throw new Error('offline');
      return r.json();
    }).then(() => setHealth('online')).catch(() => setHealth('offline'));
  }, []);

  const summary = analysis?.summary;
  const pieData = useMemo(() => summary ? (['positive', 'neutral', 'negative'] as Sentiment[]).map((key) => ({
    name: key, value: summary.sentiment_counts[key], color: COLORS[key],
  })) : [], [summary]);
  const visibleRows = (analysis?.results || []).filter((row) =>
    row.comment.toLowerCase().includes(query.toLowerCase()),
  );
  const geminiRows = (analysis?.results || []).filter((row) => typeof row.confidence === 'number');
  const averageConfidence = geminiRows.length
    ? geminiRows.reduce((sum, row) => sum + (row.confidence || 0), 0) / geminiRows.length
    : 0;
  const nuancedCount = geminiRows.filter((row) => row.nuance_flag).length;
  const topicCounts = geminiRows.reduce<Record<string, number>>((counts, row) => {
    const topic = row.topic?.trim() || 'General';
    counts[topic] = (counts[topic] || 0) + 1;
    return counts;
  }, {});
  const topTopics = Object.entries(topicCounts).sort((a, b) => b[1] - a[1]).slice(0, 5);

  async function runTextAnalysis() {
    const list = comments.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (!list.length) { setError('Paste at least one comment, one per line.'); return; }
    const limit = engine === 'gemini' ? 60 : 5000;
    if (list.length > limit) { setError(`${engine === 'gemini' ? 'Gemini contextual analysis' : 'VADER'} accepts up to ${limit.toLocaleString()} comments per request.`); return; }
    setLoading(true); setError('');
    try {
      const response = await fetch(engine === 'gemini' ? '/api/analyze/gemini' : '/api/analyze/text', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ comments: list }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || body.error || 'Analysis failed.');
      setAnalysis(body); setPage('overview');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not analyze comments.'); }
    finally { setLoading(false); }
  }

  async function uploadCsv(file?: File) {
    if (!file) return;
    setLoading(true); setError('');
    try {
      const form = new FormData(); form.append('file', file);
      const response = await fetch('/api/analyze/csv', { method: 'POST', body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || body.error || 'CSV analysis failed.');
      setAnalysis({ ...body, filename: file.name }); setPage('overview');
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not process CSV.'); }
    finally { setLoading(false); if (fileRef.current) fileRef.current.value = ''; }
  }

  function exportJson() {
    if (!analysis) return;
    const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob); const link = document.createElement('a');
    link.href = url; link.download = 'youtube-insight-analysis.json'; link.click();
    URL.revokeObjectURL(url);
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark"><Youtube size={21} /></div><div><strong>YouTube Insight</strong><span>INTELLIGENCE STUDIO</span></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav>{nav.map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'active' : ''}`} onClick={() => { setPage(item.id); setError(''); }}>
        <item.icon size={17} /><span>{item.label}</span>{page === item.id && <ChevronRight size={15} className="nav-chevron" />}
      </button>)}</nav>
      <div className="sidebar-bottom">
        <div className="engine-card"><div className="engine-icon"><Activity size={16} /></div><div><b>Analysis engine</b><span>{analysis?.model ? `Gemini · ${analysis.model}` : 'VADER · English baseline'}</span></div><span className="online-dot" /></div>
        <button className="nav-item muted"><Settings2 size={17} /><span>Settings</span></button>
        <div className="profile"><div className="avatar">YI</div><div><b>Insight workspace</b><span>Personal edition</span></div><CircleHelp size={16} /></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="breadcrumbs"><span>Workspace</span><span className="crumb-slash">/</span><b>{nav.find((n) => n.id === page)?.label}</b></div>
        <div className="top-actions">
          <span className={`service-status ${health}`}><i />{health === 'online' ? 'API connected' : health === 'offline' ? 'API offline' : 'Checking API'}</span>
          <button className="icon-button" title={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17} /> : <Moon size={17} />}</button>
          <div className="top-avatar">Y</div>
        </div>
      </header>

      <div className="content">
        <div className="page-heading">
          <div><div className="eyebrow"><Sparkles size={13} /> AUDIENCE INTELLIGENCE</div>
            <h1>{page === 'overview' ? 'Understand your audience.' : page === 'text' ? 'Text analyzer' : page === 'csv' ? 'CSV data pipeline' : page === 'youtube' ? 'Analyze real YouTube videos.' : page === 'benchmarks' ? 'Explore the benchmark corpus.' : 'Dataset explorer'}</h1>
            <p>{page === 'overview' ? 'Turn YouTube comments into clear, actionable sentiment signals.' : page === 'text' ? 'Compare fast lexical scoring with contextual AI interpretation.' : page === 'csv' ? 'Upload a comment export and process it incrementally, without buffering the whole file in Node.' : page === 'youtube' ? 'Search public videos and analyze their live comment data.' : page === 'benchmarks' ? 'Compare sentiment patterns across the 12 datasets bundled with the original research project.' : 'Inspect sentiment distribution, data provenance and coverage for a selected dataset.'}</p>
          </div>
          {page === 'overview' && <button className="primary-button" onClick={() => setPage('text')}><Plus size={16} /> New analysis</button>}
        </div>

        {error && <div className="error-banner">{error}</div>}

        {page === 'text' && <section className="panel analyzer-panel">
          <div className="panel-heading"><div><h2>Comment batch</h2><p>Paste comments below, one comment per line.</p></div><span className="soft-pill">MAX {engine === 'gemini' ? '60' : '5,000'}</span></div>
          <div className="engine-selector"><span>ANALYSIS ENGINE</span><div><button className={`secondary-button small engine-choice ${engine === 'vader' ? 'selected' : ''}`} onClick={() => setEngine('vader')}>VADER · baseline</button><button className={`secondary-button small engine-choice ${engine === 'gemini' ? 'selected' : ''}`} onClick={() => setEngine('gemini')}>Gemini · contextual AI</button></div></div>
          <textarea value={comments} onChange={(e) => setComments(e.target.value)} placeholder={'I love this video, very helpful!\nThe audio quality is terrible.\nThanks for sharing this tutorial.'} />
          <div className="panel-footer"><span>{comments.split(/\r?\n/).filter((s) => s.trim()).length.toLocaleString()} comments detected</span><button className="primary-button" onClick={runTextAnalysis} disabled={loading}>{loading ? <LoaderCircle className="spin" size={16} /> : <WandSparkles size={16} />}{loading ? 'Analyzing…' : engine === 'gemini' ? 'Analyze with Gemini' : 'Analyze with VADER'}</button></div>
        </section>}

        {page === 'csv' && <section className="panel upload-panel">
          <div className="upload-symbol"><UploadCloud size={25} /></div><h2>Import your comment dataset</h2>
          <p>CSV files up to 50 MB · UTF-8 and Windows-1252 · comma, semicolon or tab delimiter</p>
          <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={(e) => uploadCsv(e.target.files?.[0])} hidden />
          <button className="primary-button" onClick={() => fileRef.current?.click()} disabled={loading}>{loading ? <LoaderCircle className="spin" size={16} /> : <FileSpreadsheet size={16} />}{loading ? 'Processing dataset…' : 'Choose CSV file'}</button>
          <div className="upload-footnote">Files are streamed through the Node proxy to the Python analysis service.</div>
        </section>}

        {page === 'youtube' && <YouTubeView onAnalyzed={(payload) => { setAnalysis({ ...payload, filename: payload.video.title }); setPage('overview'); setQuery(''); }} />}

        {(page === 'benchmarks' || page === 'explorer') && <InsightsView mode={page} selectedId={selectedDatasetId} onSelectId={(id) => { setSelectedDatasetId(id); setPage('explorer'); }} />}

        {page === 'overview' && <>
          {!summary ? <section className="empty-state panel">
            <div className="empty-art"><div className="empty-orbit orbit-one" /><div className="empty-orbit orbit-two" /><div className="empty-core"><BarChart3 size={28} /></div></div>
            <h2>Your insight workspace is ready</h2><p>Start with a few comments or upload a CSV export. Metrics and charts will appear here after a real analysis.</p>
            <div className="empty-actions"><button className="primary-button" onClick={() => setPage('text')}><WandSparkles size={16} /> Analyze text</button><button className="secondary-button" onClick={() => setPage('csv')}><UploadCloud size={16} /> Upload dataset</button></div>
          </section> : <>
            <div className="result-toolbar"><div><span className="result-kicker">LATEST ANALYSIS</span><b>{analysis.filename || 'Text comment batch'}</b></div><button className="secondary-button small" onClick={exportJson}><ArrowDownToLine size={15} /> Export JSON</button></div>
            <div className="metrics-grid">
              <Metric label="COMMENTS ANALYZED" value={summary.total_comments.toLocaleString()} detail="Valid comments scored" accent="#6475ee" />
              <Metric label="POSITIVE SENTIMENT" value={`${summary.sentiment_percentages.positive.toFixed(1)}%`} detail={`${summary.sentiment_counts.positive.toLocaleString()} comments`} accent={COLORS.positive} />
              <Metric label="NEUTRAL SENTIMENT" value={`${summary.sentiment_percentages.neutral.toFixed(1)}%`} detail={`${summary.sentiment_counts.neutral.toLocaleString()} comments`} accent={COLORS.neutral} />
              <Metric label="NEGATIVE SENTIMENT" value={`${summary.sentiment_percentages.negative.toFixed(1)}%`} detail={`${summary.sentiment_counts.negative.toLocaleString()} comments`} accent={COLORS.negative} />
            </div>
            {analysis.model && <section className="panel gemini-insights">
              <div className="panel-heading"><div><h2>Gemini contextual insights</h2><p>Confidence and nuance signals from the AI analysis</p></div><span className="soft-pill">{geminiRows.length} CLASSIFIED</span></div>
              <div className="gemini-insight-grid">
                <div><span>AVERAGE CONFIDENCE</span><b>{(averageConfidence * 100).toFixed(1)}%</b><div className="confidence-track"><i style={{ width: `${Math.max(0, Math.min(100, averageConfidence * 100))}%` }} /></div></div>
                <div><span>NUANCED COMMENTS</span><b>{nuancedCount.toLocaleString()} <small>of {geminiRows.length}</small></b><p>Comments flagged for sarcasm, mixed tone or contextual ambiguity.</p></div>
                <div><span>TOP DISCUSSION TOPICS</span><div className="topic-chips">{topTopics.length ? topTopics.map(([topic, count]) => <span key={topic}>{topic} <b>{count}</b></span>) : <small>No topic labels returned.</small>}</div></div>
              </div>
            </section>}
            <div className="charts-grid">
              <section className="panel chart-panel"><div className="panel-heading"><div><h2>Sentiment distribution</h2><p>Share of analyzed comments by polarity</p></div><span className="soft-pill">{summary.engine}</span></div>
                <div className="donut-wrap"><ResponsiveContainer width="100%" height={230}><PieChart><Pie data={pieData} dataKey="value" nameKey="name" innerRadius={66} outerRadius={91} paddingAngle={4} stroke="none">{pieData.map((d) => <Cell key={d.name} fill={d.color} />)}</Pie><Tooltip /></PieChart></ResponsiveContainer><div className="donut-center"><b>{summary.total_comments.toLocaleString()}</b><span>COMMENTS</span></div></div>
                <div className="legend">{pieData.map((d) => <div key={d.name}><i style={{ background: d.color }} /><span>{d.name}</span><b>{summary.sentiment_percentages[d.name as Sentiment].toFixed(1)}%</b></div>)}</div>
              </section>
              <section className="panel chart-panel"><div className="panel-heading"><div><h2>Sentiment volume</h2><p>Comment count by classification</p></div><span className="soft-pill">COUNT</span></div>
                <ResponsiveContainer width="100%" height={270}><BarChart data={pieData} margin={{ top: 20, right: 8, left: -18, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--line)" /><XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 12 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} /><Tooltip cursor={{ fill: 'var(--surface-soft)' }} /><Bar dataKey="value" radius={[7, 7, 2, 2]}>{pieData.map((d) => <Cell key={d.name} fill={d.color} />)}</Bar></BarChart></ResponsiveContainer>
              </section>
            </div>
            <section className="panel insight-strip"><div className="insight-icon"><FlaskConical size={18} /></div><div><b>Methodology & limitations</b><p>{analysis.audience_takeaway ? <><strong>Gemini takeaway:</strong> {analysis.audience_takeaway} </> : null}{summary.language_note} Average compound score: <strong>{summary.average_compound.toFixed(3)}</strong>. {summary.skipped_chunks ? `${summary.skipped_chunks} unusable CSV chunks were skipped.` : ''}</p></div></section>
            {analysis.results && <section className="panel table-panel"><div className="panel-heading"><div><h2>Analyzed comments</h2><p>Search and review individual classifications</p></div><div className="search-box"><Search size={15} /><input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search comments" /></div></div>
              <div className="table-scroll"><table><thead><tr><th>#</th><th>COMMENT</th><th>SENTIMENT</th><th>COMPOUND</th>{analysis.model && <><th>CONFIDENCE</th><th>TOPIC</th><th>NUANCE</th></>}</tr></thead><tbody>{visibleRows.slice(0, 100).map((row) => <tr key={row.index}><td>{row.index}</td><td className="comment-cell">{row.comment}</td><td><span className={`sentiment-tag ${row.sentiment}`}>{row.sentiment}</span></td><td className="score-cell">{row.compound.toFixed(3)}</td>{analysis.model && <><td className="score-cell">{typeof row.confidence === 'number' ? `${(row.confidence * 100).toFixed(0)}%` : '—'}</td><td>{row.topic || 'General'}</td><td>{row.nuance_flag ? <span className="nuance-tag" title={row.nuance_note || 'Contextual nuance flagged'}>Review</span> : '—'}</td></>}</tr>)}</tbody></table></div><div className="table-note">Showing up to 100 text results{visibleRows.length > 100 ? ' · refine search to find a specific comment' : ''}.</div>
            </section>}
          </>}
        </>}
        <footer className="footer"><span>YOUTUBE INSIGHT AI <i>·</i> BUILT FOR CLARITY</span><span>Transparent sentiment analytics</span></footer>
      </div>
    </main>
  </div>;
}

export default App;
