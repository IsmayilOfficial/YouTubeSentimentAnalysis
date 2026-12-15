<div align="center">

# YouTube Insight AI

### Turn YouTube comments into understandable audience intelligence.

A full-stack workspace for sentiment analysis, research benchmarks, and contextual AI review of YouTube comments.

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.11+-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=20232A)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![FastAPI](https://img.shields.io/badge/API-FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)](https://www.docker.com/)

</div>

---

## What it does

YouTube Insight AI combines a transparent sentiment baseline with optional contextual AI analysis.

| Workspace | What you can do |
| --- | --- |
| **Overview** | Analyze comments, inspect sentiment distribution, search results, and export JSON. |
| **Text analysis** | Run VADER on comment batches or use Gemini for contextual interpretation. |
| **CSV analysis** | Upload CSV files for chunked analysis without loading the entire file into Node memory. |
| **Benchmarks** | Compare 10 category corpora and 2 regional sample profiles from the historical research archive. |
| **Dataset explorer** | Inspect profile methodology and download the associated source CSV. |

> **Research honesty:** benchmark cards display bundled, precomputed VADER snapshots. They are not live YouTube metrics and do not re-score the original datasets when opened.

## Product architecture

```text
Browser
  │
  ▼
React + TypeScript + Vite
  │
  ▼
Express application (Node.js :3000)
  ├── Dashboard and benchmark profile endpoints
  ├── Optional Gemini contextual analysis
  ├── Temporary, disk-backed CSV upload handling
  └── Static production frontend
  │
  ▼
FastAPI service (Python :8000)
  ├── Text sentiment endpoint
  ├── Chunked CSV analysis
  └── VADER sentiment pipeline
```

See [the architecture guide](docs/ARCHITECTURE.md) for request flows and service responsibilities.

## Quick start

### Requirements

- Node.js **20.11+**
- Python **3.11+**
- npm
- Optional: Docker Compose
- Optional: Gemini API key for contextual analysis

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

The API documentation is available at [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

### 2. Start the web application

In a second terminal, from the repository root:

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 3. Optional Gemini configuration

Add your key to the server-side `.env` file:

```dotenv
GEMINI_API_KEY=your_key_here
```

Never put this key in a `VITE_*` variable or commit it to Git. VADER works without Gemini.

## Docker deployment

The Compose stack starts the FastAPI backend and web service. The web service waits for the backend health check before starting.

```bash
cp .env.example .env
# Add GEMINI_API_KEY to .env only if Gemini is required.
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000).

Useful commands:

```bash
docker compose logs -f
docker compose ps
docker compose down
```

## Tests and quality checks

Run the Python suite:

```bash
cd backend
pytest -q
```

Run the TypeScript checks and tests:

```bash
npm test
npm run typecheck
npm run build
```

GitHub Actions runs backend tests, frontend tests, Docker Compose validation, and the production build.

## Repository map

The repository contains two generations of work: the current application and its original research archive. The active application code is grouped by responsibility; historical research assets are documented separately so their existing file paths remain compatible.

| Path | Purpose |
| --- | --- |
| `src/` | React application and interface components |
| `server.ts`, `server/` | Express server and Gemini integration |
| `backend/youtube_insight/` | FastAPI endpoints and sentiment pipeline |
| `backend/tests/`, `tests/` | Python and Node test suites |
| `data/` | Benchmark profile metadata used by the application |
| `.github/workflows/` | Continuous integration |
| `Sentiment Analysis/` and root-level research files | Original R/Jupyter research archive and source datasets |
| `docs/` | Architecture and repository maintenance guides |

Read [Repository structure and migration notes](docs/REPOSITORY_GUIDE.md) before moving historical files. The dataset download route currently resolves profile filenames relative to the repository root; changing those paths requires updating the profiles and route together, then testing every download.

## Analysis methodology and limitations

- **VADER** is a lexicon-based baseline designed primarily for English social-media text.
- It can misread sarcasm, idioms, context, and multilingual comments.
- **Gemini** provides contextual estimates, not ground truth. Review examples before making decisions.
- Benchmark profiles are fixed research snapshots. Regional profiles represent 4,000-row samples from larger source files.
- Do not use sentiment percentages as a substitute for representative sampling or qualitative review.

## Privacy and security

- Uploaded CSVs are written to the server's operating-system temporary directory and removed after processing.
- Gemini receives submitted comment text only when the Gemini analysis option is used.
- Keep API keys and local environment files out of version control.
- Avoid uploading sensitive personal information.

## Contributing

Start with [CONTRIBUTING.md](CONTRIBUTING.md). Keep changes scoped, preserve public API response contracts, and add regression tests when changing parsing, analysis, or file paths.

## Project status

The `premium-redesign` branch contains the modern full-stack application. Repository modernization is developed on an isolated feature branch before it is proposed for integration. The original `master` branch is kept separate.

---

<div align="center">

**YouTube Insight AI** · Research-aware sentiment analysis

</div>
