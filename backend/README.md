# YouTube Insight AI — Backend

## Run locally

```bash
cd backend
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn youtube_insight.api:app --reload
```

Open `http://127.0.0.1:8000/docs` for the interactive API documentation.

## Endpoints

- `GET /health` — service health.
- `POST /analyze/text` — analyze a list of comments.
- `POST /analyze/csv` — analyze a CSV export with chunked pandas reads.

The CSV pipeline accepts the historical column names `comment`, `comment_text`,
`comments`, and `Comments`. VADER is an English-language baseline, not a
multilingual model. The API does not fabricate demo metrics or infer timestamps.

## Tests

```bash
pytest
```
