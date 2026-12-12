# YouTube Insight AI

A premium, responsive workspace for analyzing YouTube comment sentiment. Development happens on `premium-redesign`; the original `master` branch remains untouched.

## Product modules

- **Overview dashboard:** real analysis results, sentiment distribution, searchable comment table, JSON export, and dark/light themes.
- **Text analyzer:** VADER baseline for up to 5,000 comments per request, plus optional Gemini contextual analysis for up to 60 comments.
- **CSV pipeline:** uploads up to 50 MB, streamed from Node's temporary disk storage to the Python API.
- **Benchmarks:** compare 12 precomputed research profiles (10 category corpora and 2 regional sample slices).
- **Dataset explorer:** inspect the selected profile's volume, sentiment split, source filename, methodology notes, and download the original CSV source.

## Architecture

```text
React + TypeScript + Vite
        |
        v
Express server (port 3000)
  - dashboard and benchmark profile API
  - optional Gemini contextual analysis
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

Set `FASTAPI_BACKEND_URL` to the reachable FastAPI origin when services run on different hosts.

### Run the full production stack with Docker

Docker Compose starts the Node web application and the Python API, waits for the backend health check, and connects the services on the internal Compose network.

```bash
cp .env.example .env
# Optional: add your GEMINI_API_KEY to .env
docker compose up --build -d
```

Open [http://localhost:3000](http://localhost:3000). To stop the stack, run `docker compose down`. Keep `.env` private; the Compose configuration passes the Gemini key only to the server container.


### Optional Gemini setup

Add `GEMINI_API_KEY` to the server-side `.env` file to enable contextual analysis. Never expose this key through a `VITE_` variable or commit it to Git. Gemini requests are limited to 60 comments per batch; VADER remains available without a Gemini key.

## Dataset benchmark notes

The Benchmarks and Dataset Explorer modules use the precomputed profiles in `data/datasets-profiles.json`, restored from the supplied source archive. They show the original VADER benchmark snapshot and do not re-score raw comments or fetch live YouTube data. The explorer also provides a direct download of each original CSV file; regional profile metrics represent the first 4,000 rows of the corresponding full UK/US source file. The UK and US entries are 4,000-row sample slices. VADER is an English-language lexical baseline and may misread sarcasm, idioms, and multilingual comments.

## Tests

```bash
cd backend
pytest -q
cd ..
npm run build
```

GitHub Actions runs the Python backend tests and frontend type-check/build on pushes and pull requests to `master` and `premium-redesign`.

## Privacy

Uploaded CSV files are temporarily written to the server's OS temp directory, streamed to FastAPI, and deleted after the request. Gemini requests send only the submitted text comments to Google's Gemini API when that engine is selected. Avoid uploading sensitive personal data.
