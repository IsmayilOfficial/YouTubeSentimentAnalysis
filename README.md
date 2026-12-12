# YouTube Insight AI

A modern foundation for exploring sentiment in YouTube comments. This modernization is being developed on the `premium-redesign` branch; the original `master` branch and research datasets remain untouched.

## Project direction

- **Research continuity:** preserve the original CSV datasets and notebooks while gradually consolidating duplicated analysis code.
- **Reusable analysis engine:** normalize historical comment-column names and provide consistent VADER sentiment labels.
- **Large-file support:** process CSV data in chunks rather than loading entire datasets into pandas at once.
- **Honest analytics:** expose real calculated counts and percentages; never substitute fabricated dashboard metrics.
- **Clear limitations:** VADER is an English-language social-media baseline. It should not be treated as a validated multilingual or sarcasm-detection model.

## Current implementation

The new API lives in `backend/`.

| Endpoint | Purpose |
| --- | --- |
| `GET /health` | API health check |
| `POST /analyze/text` | Analyze a list of comments |
| `POST /analyze/csv` | Analyze a CSV upload incrementally |

See [backend/README.md](backend/README.md) for installation, API usage, and tests.

## Run the backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn youtube_insight.api:app --reload
```

Then open [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs).

## Test

```bash
cd backend
pytest
```

## Planned modernization

1. Consolidate the legacy notebooks around the shared analysis engine.
2. Add dataset profiling, category comparisons, and exportable reports.
3. Build the premium responsive dashboard with dark and light themes.
4. Add optional transformer-based analysis behind an explicit model selection.
5. Add integration tests and continuous integration before merging to `master`.

## Data and privacy

Do not commit secrets, API keys, or private user data. Large historical datasets remain in their existing locations; the dashboard should upload only the data required for an analysis.
