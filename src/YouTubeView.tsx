import { useEffect, useState } from 'react';
import { Eye, LoaderCircle, MessageCircle, Search, ThumbsUp, Youtube } from 'lucide-react';

type Video = { video_id: string; title: string; description: string; channel_title: string; published_at: string; thumbnail?: string; url: string };
type AnalysisPayload = { summary: any; results: any[]; video: { title: string; url: string }; source: string; comments_retrieved: number };

export function YouTubeView({ onAnalyzed }: { onAnalyzed: (payload: AnalysisPayload) => void }) {
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [query, setQuery] = useState('');
  const [region, setRegion] = useState('');
  const [videos, setVideos] = useState<Video[]>([]);
  const [busy, setBusy] = useState(false);
  const [activeId, setActiveId] = useState('');
  const [error, setError] = useState('');
  useEffect(() => { fetch('/api/youtube/status').then(r => r.json()).then(data => setConfigured(Boolean(data.configured))).catch(() => setConfigured(false)); }, []);

  async function search() {
    if (query.trim().length < 2) { setError('Enter at least two characters to search.'); return; }
    setBusy(true); setError(''); setVideos([]);
    try {
      const response = await fetch('/api/youtube/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query, max_results: 12, ...(region ? { region_code: region } : {}) }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || body.error || 'YouTube search failed.');
      setVideos(body.videos || []);
      if (!(body.videos || []).length) setError('No public videos matched this search.');
    } catch (e) { setError(e instanceof Error ? e.message : 'YouTube search failed.'); }
    finally { setBusy(false); }
  }

  async function analyze(video: Video) {
    setActiveId(video.video_id); setBusy(true); setError('');
    try {
      const response = await fetch('/api/youtube/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ video_id: video.video_id, max_comments: 100 }) });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail || body.error || 'Could not retrieve comments.');
      onAnalyzed({ ...body, filename: video.title });
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not analyze this video.'); }
    finally { setBusy(false); setActiveId(''); }
  }

  return <div className="insights-stack">
    <section className="panel analyzer-panel">
      <div className="panel-heading"><div><h2><Youtube size={19} style={{ verticalAlign: 'middle', marginRight: 8 }} />Live YouTube data</h2><p>Search public videos and analyze their real comment threads.</p></div><span className="soft-pill">DATA API V3</span></div>
      {configured === false && <div className="error-banner">YouTube API key is not configured. Add YOUTUBE_API_KEY to your server .env file and restart the app.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px auto', gap: 10, marginTop: 18 }}>
        <input aria-label="Search YouTube" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') search(); }} placeholder="Search videos, topics, creators…" />
        <input aria-label="Country code" value={region} onChange={e => setRegion(e.target.value.toUpperCase().slice(0, 2))} placeholder="Region" maxLength={2} />
        <button className="primary-button" onClick={search} disabled={busy || configured === false}><Search size={16} />Search</button>
      </div>
      <p className="upload-footnote">Public video search · up to 12 results · up to 100 top-level comments per video. API key stays on the server.</p>
      {error && <div className="error-banner" style={{ marginTop: 14 }}>{error}</div>}
    </section>
    {videos.length > 0 && <section className="panel insights-panel">
      <div className="panel-heading"><div><h2>Search results</h2><p>{videos.length} public videos · choose one to analyze its comments</p></div></div>
      <div style={{ display: 'grid', gap: 12 }}>
        {videos.map(video => <article key={video.video_id} style={{ display: 'grid', gridTemplateColumns: '150px minmax(0, 1fr) auto', gap: 14, alignItems: 'center', padding: 12, border: '1px solid var(--line)', borderRadius: 12 }}>
          {video.thumbnail ? <img src={video.thumbnail} alt="" style={{ width: '100%', aspectRatio: '16 / 9', objectFit: 'cover', borderRadius: 8 }} /> : <div style={{ aspectRatio: '16 / 9', background: 'var(--surface-soft)', borderRadius: 8 }} />}
          <div style={{ minWidth: 0 }}><b style={{ display: 'block', marginBottom: 6 }}>{video.title}</b><div style={{ color: 'var(--muted)', fontSize: 13 }}>{video.channel_title} · {video.published_at ? new Date(video.published_at).toLocaleDateString() : 'Date unavailable'}</div><p style={{ color: 'var(--muted)', fontSize: 12, margin: '6px 0 0' }}>{video.description.slice(0, 150)}{video.description.length > 150 ? '…' : ''}</p><a href={video.url} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>Open on YouTube</a></div>
          <button className="primary-button" onClick={() => analyze(video)} disabled={busy}>{busy && activeId === video.video_id ? <LoaderCircle className="spin" size={15} /> : <MessageCircle size={15} />}{busy && activeId === video.video_id ? 'Loading…' : 'Analyze comments'}</button>
        </article>)}
      </div>
    </section>}
    <section className="panel insight-strip"><div className="insight-icon"><Eye size={18} /></div><div><b>Live data, transparent limits</b><p>Search and video metadata come from YouTube Data API v3. Sentiment is calculated locally with the existing VADER pipeline; it is not a YouTube-provided score. Videos with disabled or unavailable comments cannot be analyzed.</p></div></section>
  </div>;
}
