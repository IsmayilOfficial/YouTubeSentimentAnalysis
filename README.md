# YouTube Insight AI

A premium, responsive workspace for exploring sentiment in YouTube comments. Development happens on `premium-redesign`; the original `master` branch and research datasets remain untouched.

## What's included

- **Web dashboard:** React + TypeScript + Vite, responsive layout, light/dark themes, sentiment charts, comment review, and JSON export.
- **Text analysis:** submit up to 5,000 comments per request.
- **CSV pipeline:** upload up to 50 MB; Node writes uploads to temporary disk storage and streams them to the Python API rather than buffering the complete upload in Node memory.
- **Python analysis API:** FastAPI + pandas chunk processing + VADER with a bundled-lexicon fallback.
- **CI:** GitHub Actions type-checks/builds the frontend and runs Python backend tests.
- **Research continuity:** original notebooks and source datasets are retained in the repository.

## Architecture

```text
React / Vite browser UI
        |
        v
Express server (port 3000)
  - serves the production frontend
  - streams CSV uploads from temporary disk files
        |
        v
FastAPI (port 8000)
  - /health
  - /analyze/text
  - /analyze/csv (pandas chunks)
```

## Run locally

Use Node.js 20+ and Python 3.11+.

**Terminal 1 — Python API**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn youtube_insight.api:app --reload --port 8000
```

**Terminal 2 — web application**

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

For production:

```bash
npm run build
npm start
```

Set `FASTAPI_BACKEND_URL` to the reachable FastAPI origin when the services run on different hosts. Keep API keys on the server and never commit `.env`.

## Tests

```bash
cd backend
pytest -q
cd ..
npm run build
```

GitHub Actions runs both checks on pushes and pull requests to `master` and `premium-redesign`.

## Methodology

VADER is an English-language social-media sentiment baseline. It is not a validated multilingual model and should not be treated as a reliable sarcasm detector. The dashboard displays calculated results only; it does not invent sample metrics.

## Next development milestones

1. Bring the dataset explorer and benchmark views into the integrated web app.
2. Add optional Gemini contextual analysis with explicit model and usage disclosure.
3. Add export formats and paginated result retrieval for very large uploads.
4. Consolidate the legacy notebooks around the shared methodology and add reproducible research environments.

## Privacy and data

Uploaded CSV files are temporarily written to the server's OS temp directory, streamed to FastAPI, and deleted after the request. Avoid uploading sensitive personal data. Large historical CSVs and notebooks are preserved as existing research assets.
