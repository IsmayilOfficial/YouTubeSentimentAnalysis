import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import FormData from 'form-data';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import { analyzeTextWithGemini, validateGeminiComments } from './server/gemini.ts';
import fs from 'node:fs';

const app = express();
const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';
const FASTAPI_URL = (process.env.FASTAPI_BACKEND_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const uploadDir = path.join(os.tmpdir(), 'youtube-insight-ai-uploads');
fs.mkdirSync(uploadDir, { recursive: true });

app.disable('x-powered-by');
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDir),
    filename: (_req, _file, callback) => callback(null, `${randomUUID()}.csv`),
  }),
  limits: { fileSize: Number(process.env.MAX_UPLOAD_MB || 50) * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!file.originalname.toLowerCase().endsWith('.csv')) {
      callback(new Error('Please upload a .csv file.'));
      return;
    }
    callback(null, true);
  },
});

async function upstreamHealth() {
  try {
    const response = await fetch(`${FASTAPI_URL}/health`, { signal: AbortSignal.timeout(2500) });
    if (!response.ok) return { connected: false };
    const payload = await response.json();
    return { connected: true, service: payload };
  } catch {
    return { connected: false };
  }
}

app.get(['/health', '/api/health'], async (_req, res) => {
  const backend = await upstreamHealth();
  res.status(backend.connected ? 200 : 503).json({
    status: backend.connected ? 'ok' : 'degraded',
    service: 'youtube-insight-ai-web',
    backend: backend.connected ? backend.service : null,
    backendUrlConfigured: Boolean(FASTAPI_URL),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  });
});

app.post(['/analyze/text', '/api/analyze/text'], async (req, res) => {
  try {
    const response = await fetch(`${FASTAPI_URL}/analyze/text`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(req.body),
      signal: AbortSignal.timeout(30_000),
    });
    const body = await response.json();
    res.status(response.status).json(body);
  } catch (error) {
    res.status(503).json({
      error: 'Python analysis service is unavailable. Start the FastAPI backend and check FASTAPI_BACKEND_URL.',
      detail: error instanceof Error ? error.message : 'Upstream request failed.',
    });
  }
});


app.get('/api/youtube/status', async (_req, res) => {
  try {
    const response = await fetch(`${FASTAPI_URL}/youtube/status`, { signal: AbortSignal.timeout(5000) });
    const body = await response.json();
    return res.status(response.status).json(body);
  } catch { return res.status(503).json({ configured: false, error: 'Python API is unavailable.' }); }
});

for (const action of ['search', 'analyze'] as const) {
  app.post(`/api/youtube/${action}`, async (req, res) => {
    try {
      const response = await fetch(`${FASTAPI_URL}/youtube/${action}`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(req.body), signal: AbortSignal.timeout(90_000),
      });
      const body = await response.json();
      return res.status(response.status).json(body);
    } catch (error) {
      return res.status(503).json({ error: 'YouTube analysis service is unavailable.', detail: error instanceof Error ? error.message : 'Upstream request failed.' });
    }
  });
}

app.get('/api/datasets', (_req, res) => {
  try {
    const profilesPath = path.resolve(process.cwd(), 'data', 'datasets-profiles.json');
    const datasets = JSON.parse(fs.readFileSync(profilesPath, 'utf8'));
    res.json({ datasets, source: 'bundled research benchmark snapshot' });
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Dataset profiles are unavailable.' });
  }
});

app.get('/api/datasets/:id', (req, res) => {
  try {
    const profilesPath = path.resolve(process.cwd(), 'data', 'datasets-profiles.json');
    const datasets = JSON.parse(fs.readFileSync(profilesPath, 'utf8')) as Array<{ id: string }>;
    const dataset = datasets.find((item) => item.id === req.params.id);
    if (!dataset) return res.status(404).json({ error: 'Dataset not found.' });
    return res.json({ dataset });
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Dataset profile is unavailable.' });
  }
});


app.get('/api/datasets/:id/download', (req, res) => {
  try {
    const profilesPath = path.resolve(process.cwd(), 'data', 'datasets-profiles.json');
    const datasets = JSON.parse(fs.readFileSync(profilesPath, 'utf8')) as Array<{ id: string; filename: string }>;
    const dataset = datasets.find((item) => item.id === req.params.id);
    if (!dataset) return res.status(404).json({ error: 'Dataset not found.' });

    const repositoryRoot = path.resolve(process.cwd());
    const filePath = path.resolve(repositoryRoot, dataset.filename);
    if (!filePath.startsWith(repositoryRoot + path.sep) || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      return res.status(404).json({ error: 'The source CSV for this dataset is not available.' });
    }
    return res.download(filePath, path.basename(dataset.filename));
  } catch (error) {
    return res.status(500).json({ error: error instanceof Error ? error.message : 'Dataset download failed.' });
  }
});

app.post('/api/analyze/gemini', async (req, res) => {
  try {
    const comments = req.body?.comments;
    if (!Array.isArray(comments) || comments.length === 0) {
      return res.status(422).json({ error: 'Provide a non-empty array of comments.' });
    }
    let validatedComments: string[];
    try {
      validatedComments = validateGeminiComments(comments);
    } catch (error) {
      return res.status(422).json({
        error: error instanceof Error ? error.message : 'Invalid Gemini comment payload.',
      });
    }
    const result = await analyzeTextWithGemini(validatedComments);
    return res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Gemini analysis failed.';
    return res.status(message.includes('GEMINI_API_KEY') ? 503 : 502).json({ error: message });
  }
});

app.post(['/analyze/csv', '/api/analyze/csv'], upload.single('file'), async (req, res) => {
  const filePath = req.file?.path;
  try {
    if (!req.file || !filePath) {
      res.status(400).json({ error: 'Please upload a .csv file.' });
      return;
    }

    // Stream the temporary file to FastAPI. Neither the upload middleware nor
    // this proxy buffers the full CSV in Node memory.
    const form = new FormData();
    form.append('file', fs.createReadStream(filePath), {
      filename: req.file.originalname,
      contentType: 'text/csv',
    });
    const response = await fetch(`${FASTAPI_URL}/analyze/csv`, {
      method: 'POST',
      headers: form.getHeaders(),
      body: form as unknown as BodyInit,
      // Node's fetch requires duplex for a streaming request body.
      duplex: 'half',
      signal: AbortSignal.timeout(180_000),
    } as RequestInit & { duplex: 'half' });
    const body = await response.json();
    res.status(response.status).json(body);
  } catch (error) {
    res.status(503).json({
      error: 'CSV analysis service is unavailable. Your upload was not processed.',
      detail: error instanceof Error ? error.message : 'Upstream request failed.',
    });
  } finally {
    if (filePath) {
      await fs.promises.unlink(filePath).catch(() => undefined);
    }
  }
});

async function start() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const dist = path.resolve(process.cwd(), 'dist');
    app.use(express.static(dist, { maxAge: '1h', index: false }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.listen(PORT, HOST, () => {
    console.log(`YouTube Insight AI listening on http://${HOST}:${PORT}`);
    console.log(`Python API: ${FASTAPI_URL}`);
  });
}

start().catch((error) => {
  console.error('Failed to start YouTube Insight AI:', error);
  process.exit(1);
});
