<div align="center">

# YouTube Insight AI

### Understand the audience behind every comment.

**An open-source sentiment analysis workspace for YouTube comment datasets.** Explore sentiment patterns, search live public YouTube videos, analyze real comment threads, compare research benchmarks, analyze pasted comments with VADER or optional Gemini context, and process CSV files through a Python API.

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.11+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=20232A)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-API-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Docker](https://img.shields.io/badge/Docker-Compose-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)
[![CI](https://github.com/IsmayilOfficial/YouTubeSentimentAnalysis/actions/workflows/backend-tests.yml/badge.svg?branch=master)](https://github.com/IsmayilOfficial/YouTubeSentimentAnalysis/actions/workflows/backend-tests.yml)

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start) · [Benchmarks](#research-benchmarks) · [Documentation](#documentation)

</div>

---

## At a glance

YouTube Insight AI turns comment text into structured sentiment signals. Use the fast, transparent VADER baseline for repeatable analysis, or optionally request Gemini's contextual interpretation for a small batch of comments.

| Workspace | What it does |
| --- | --- |
| **Overview** | Review the latest analysis, sentiment distribution, comment-level results, and exportable data. |
| **Text analyzer** | Paste comments (one per line) and run VADER or optional Gemini contextual analysis. |
| **CSV pipeline** | Upload a CSV for chunked Python analysis through a disk-backed streaming proxy. |
| **Live YouTube** | Search public videos with YouTube Data API v3 and analyze up to 100 retrievable top-level comments per video. |
| **Benchmarks** | Compare 10 category corpora and 2 regional sample profiles from the historical research archive. |
| **Dataset explorer** | Inspect methodology and download the original source CSV for each profile. |

## Features

- **Two analysis modes.** VADER provides a fast, deterministic English-language lexical baseline. Gemini is an optional contextual model path for sarcasm, slang, nuance, and topic estimates.
- **Comment-level results.** Inspect individual classifications, compound scores, and (for Gemini) confidence, nuance notes, and topic labels.
- **Live YouTube ingestion.** Search public videos, retrieve metadata and comment threads through YouTube Data API v3, then run the comments through the existing VADER pipeline. API credentials remain server-side.
- **Large CSV workflow.** Uploads are written to a temporary file, streamed to the Python service, processed in chunks, and cleaned up after the request.
- **Research benchmark explorer.** Browse 12 bundled profiles with precomputed sentiment snapshots and source CSV downloads.
- **Search and export.** Filter result comments and export the current analysis as JSON.
- **Responsive interface.** Light and dark themes with a dashboard-style workspace.
- **Containerized deployment.** Run the web application and Python API together with Docker Compose.

## Product tour

The current interface has six workspaces:

1. **Overview** — analysis summary and result review.
2. **Text analyzer** — submit a newline-separated comment batch.
3. **CSV pipeline** — upload a CSV file.
4. **Live YouTube** — search videos and analyze live public comments.
5. **Benchmarks** — compare the bundled research profiles.
6. **Dataset explorer** — inspect a profile and download its source data.

> **Screenshots and demo video:** real application captures are intentionally not fabricated. Follow [the screenshot capture guide](docs/SCREENSHOTS.md) to run the project and create reproducible screenshots/GIFs from the actual interface. Contributions of verified captures are welcome.

## Architecture

```mermaid
flowchart TB
  U[User / Browser] --> UI[React + TypeScript + Vite]
  UI --> WEB[Express / Node.js]
  WEB -->|Text analysis| API[FastAPI / Python]
  WEB -->|CSV upload stream| API
  WEB -->|Optional contextual analysis| GEM[Google Gemini API]
  API --> VADER[VADER sentiment pipeline]
  WEB --> PROFILES[data/datasets-profiles.json]
  PROFILES --> CSV[research/archive/*.csv]
  UI -->|Benchmark profiles and downloads| WEB
  VADER --> RESULTS[Analysis summary and comment results]
  RESULTS --> UI
```

### Service responsibilities

| Layer | Responsibility |
| --- | --- |
| React + Vite | Dashboard, input workflows, charts, result filtering, benchmark explorer |
| Express | Browser-facing routes, health aggregation, Gemini gateway, upload proxy, static hosting |
| FastAPI | Request validation, text and CSV analysis endpoints, YouTube ingestion and analysis |
| Sentiment pipeline | Comment normalization, VADER scoring, chunk aggregation |
| YouTube Data API client | Public video search, metadata, comment retrieval, quota-aware error messages |
| Gemini integration | Optional contextual interpretation and strict response validation |
| Research archive | Original CSV corpora, Jupyter notebooks, and R analysis |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for request flows, boundaries, and operational details.

## Research benchmarks

The benchmark explorer currently contains **12 bundled profiles**:

- 10 category corpora, including Gaming, Science & Technology, Music, Movies, Pets & Animals, Cooking, Sports, Travel, People & Blogs, and Comedy.
- 2 regional sample profiles: United Kingdom and United States.

These are **precomputed VADER snapshots** from the historical research files. They are not live YouTube metrics and opening a profile does not re-run analysis against the source CSV.

The regional profiles are documented 4,000-row sample slices. Treat comparisons as exploratory: source coverage, sampling, language, and category composition affect results.

## Quick start

### Requirements

- Node.js 20.11+
- Python 3.11+
- npm
- Optional: Docker Compose
- Optional: a Google Cloud project with YouTube Data API v3 enabled and a restricted API key
- Optional: Gemini API key

### 1. Start the Python API

```bash
cd backend
python -m venv .venv

# macOS / Linux
source .venv/bin/activate

# Windows PowerShell
# .venv\\Scripts\\Activate.ps1

python -m pip install -r requirements.txt
uvicorn youtube_insight.api:app --reload --port 8000
```

API documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Start the web application

In a second terminal, from the repository root:

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Enable Gemini (optional)

Add your key to the server-side `.env` file:

```dotenv
GEMINI_API_KEY=your_key_here
```

Never put the key in a `VITE_*` variable or commit it. VADER works without Gemini.

### Live YouTube search and comments

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project and enable **YouTube Data API v3**.
2. Create an API key and restrict it to the YouTube Data API v3. Public video search, metadata, and public comments use an API key; private channel/account data is not requested.
3. Add the key to the server-side `.env` file:

```dotenv
YOUTUBE_API_KEY=your_restricted_key_here
```

4. Restart the application. Open **Live YouTube**, search for a topic or creator, then choose **Analyze comments** on a result.

The integration retrieves up to 100 top-level comments per video. Search requests consume YouTube's separate `search.list` quota; avoid repeated broad searches. Videos with disabled or unavailable comments cannot be analyzed. The API key is only read by the Python backend and is never sent to the browser.

## Hosted deployment (no local machine required)

The production deployment runs both the Express web server and FastAPI in one managed
Google Cloud Run service. The YouTube key is read from Google Secret Manager, not from
your browser or a local `.env` file. Once the one-time Google Cloud and GitHub setup is
complete, pushes to `master` deploy automatically.

See **[Google Cloud Run deployment guide](docs/CLOUD_RUN_DEPLOYMENT.md)** for billing,
Workload Identity Federation, service-account permissions, Secret Manager setup, and
GitHub Actions configuration. The live service URL is published in the deployment
workflow summary.

Cloud Run may scale to zero when idle; the website remains hosted and starts an
instance when a request arrives. Local Docker Compose instructions below are only for
development or self-hosting outside Cloud Run.

## Docker deployment

```bash
cp .env.example .env
# Add YOUTUBE_API_KEY for Live YouTube; GEMINI_API_KEY is optional.
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000).

Useful commands:

```bash
docker compose ps
docker compose logs -f
docker compose down
```

## API overview

The Python service exposes:

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Backend health |
| `POST` | `/analyze/text` | Analyze a list of comments with VADER |
| `POST` | `/analyze/csv` | Analyze an uploaded CSV in chunks |

The Express service exposes browser-facing routes including `/api/health`, `/api/analyze/text`, `/api/analyze/csv`, `/api/analyze/gemini`, and benchmark profile/download endpoints.

Interactive API docs are available at `/docs` when the Python service is running.

## Tests and quality checks

Run the backend tests:

```bash
cd backend
pytest -q
cd ..
```

Run the TypeScript tests, type-check, and production build:

```bash
npm test
npm run typecheck
npm run build
```

Validate and build the container stack:

```bash
docker compose config --quiet
docker compose build
```

GitHub Actions runs the backend suite, TypeScript tests, Compose validation, Docker image build, and frontend production build.

## Repository map

```text
.
├── backend/
│   ├── tests/
│   └── youtube_insight/
├── data/
│   └── datasets-profiles.json
├── docs/
├── research/
│   └── archive/
│       ├── *.csv
│       ├── *.ipynb
│       └── Sentiment Analysis/
├── server/
│   └── gemini.ts
├── src/
├── tests/
├── server.ts
├── docker-compose.yml
└── README.md
```

Historical assets are kept together in `research/archive/`. Benchmark CSV paths are declared in `data/datasets-profiles.json`; the Express download route resolves those paths relative to the repository root and checks path containment. Read [the repository guide](docs/REPOSITORY_GUIDE.md) before changing archive paths.

## Methodology and limitations

- **VADER is primarily an English-language baseline.** It can misread sarcasm, idioms, domain-specific language, and multilingual comments.
- **Gemini results are model estimates, not ground truth.** Review source comments and contextual notes before drawing conclusions.
- **Benchmarks are fixed research snapshots.** They are not refreshed from YouTube and do not represent a random or necessarily representative sample of all viewers.
- **Sentiment is not intent.** A positive/negative label does not explain why a person commented or predict their future behavior.
- **YouTube ingestion is read-only and public-data only.** Private account data and channel-owner analytics require a separate OAuth flow and are not included.

## Privacy and security

- CSV uploads are stored temporarily on the web server and removed after processing.
- Gemini receives comment text only when the Gemini analysis option is selected.
- Keep API keys in server-side environment variables or a managed secret store such as Google Secret Manager.
- Avoid uploading sensitive personal information.
- See [SECURITY.md](SECURITY.md) for vulnerability reporting.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Repository and data migration guide](docs/REPOSITORY_GUIDE.md)
- [Screenshot and demo capture guide](docs/SCREENSHOTS.md)
- [Research archive notes](research/README.md)
- [Contributing](CONTRIBUTING.md)
- [Security policy](SECURITY.md)

## Roadmap

- [ ] Capture and publish real screenshots and a short product demo.
- [ ] Add richer data-quality reporting for skipped/malformed CSV rows.
- [x] Add read-only YouTube Data API v3 ingestion for public videos and comments.
- [ ] Expand multilingual evaluation and benchmark provenance.
- [ ] Add reproducible benchmark generation scripts.

Roadmap items are proposals, not existing features.

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md), open an issue for larger changes, and include regression tests when changing parsing, analysis, API contracts, or file paths.

---

<div align="center">

**YouTube Insight AI** · Research-aware audience sentiment analysis

Built for transparent exploration of comment data.

</div>
