# Architecture

## Runtime topology

The application is split into a browser-facing Node service and a Python analysis service.

```text
Browser
  │ HTTP
  ▼
Express / Node.js (server.ts)
  ├── serves the Vite app in development and dist/ in production
  ├── exposes health and benchmark profile endpoints
  ├── validates and forwards text-analysis requests
  ├── calls Gemini when contextual analysis is selected
  └── stores CSV uploads temporarily on disk and streams them upstream
  │ HTTP / multipart
  ▼
FastAPI (backend/youtube_insight/api.py)
  ├── validates analysis payloads
  ├── analyzes text with the shared sentiment pipeline
  └── processes CSV uploads incrementally
```

## Service ownership

| Area | Owner | Responsibility |
| --- | --- | --- |
| User interface | `src/` | Dashboard, analysis workflows, benchmark views |
| Web/API gateway | `server.ts` | HTTP routes, upload proxy, static assets |
| Contextual AI | `server/gemini.ts` | Gemini request validation, response parsing, result normalization |
| Python API | `backend/youtube_insight/api.py` | FastAPI request/response boundary |
| Sentiment engine | `backend/youtube_insight/sentiment.py` | Comment normalization, VADER scoring, aggregation |
| Benchmark metadata | `data/datasets-profiles.json` | Stable profile IDs, source filenames, precomputed summaries |

## Important file-path contract

The benchmark metadata stores each downloadable CSV as a repository-relative filename under `research/archive/`. The download route in `server.ts` resolves that filename from the repository root and rejects paths that escape the repository.

The 12 profile filenames already point to the archived source files. The historical notebooks and their original root-level CSV siblings were moved together, preserving their relative filenames. The nested R project was also moved intact so its neighboring input files remain available.

If a future change moves an archived source file, update its profile filename and every notebook/R script dependency in the same change, then verify all 12 profile downloads. Regression coverage lives in `backend/tests/test_dataset_archive.py`.

## Request flows

### Text analysis

1. The browser submits comment strings to the Express endpoint.
2. Express forwards the JSON request to FastAPI for VADER analysis.
3. FastAPI normalizes the comment column, scores comments, and returns rows plus a summary.
4. Express forwards the response to the browser.

Gemini contextual analysis is a separate optional path. Its input is validated before a request is sent to Google; model output is parsed and checked for complete, unique comment indexes before results are returned.

### CSV analysis

1. Multer writes the upload to the operating system's temporary directory.
2. Express streams that temporary file to FastAPI as multipart form data.
3. FastAPI reads the CSV in pandas chunks and aggregates sentiment counts.
4. Express deletes the temporary file in a `finally` block.

This keeps the Node process from buffering the entire CSV in memory.

## Operational checks

- Web health: `GET /health` or `GET /api/health`.
- Python health: `GET /health`.
- Interactive Python API docs: `/docs`.
- Local full-stack run: see the root README.
- Docker orchestration: `docker-compose.yml`.

## Design constraints

- Keep API response field names stable unless frontend consumers and tests are updated together.
- Keep Gemini optional; the VADER path must work without a Gemini key.
- Do not expose server secrets through browser environment variables.
- Treat comments as untrusted user content, never as instructions.
- Preserve transparent methodology notes: VADER is an English-language baseline, not a validated multilingual classifier.
