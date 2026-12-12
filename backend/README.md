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

- `GET /health` — service health and active baseline engine.
- `POST /analyze/text` — analyze a list of comments (up to 5,000).
- `POST /analyze/csv` — analyze a CSV upload incrementally in chunks.

The CSV pipeline accepts the historical column names `comment`, `comment_text`,
`comments`, and `Comments`. Text result rows include a stable 1-based
`index`. Summary objects expose `engine`, `language_note`, and
`skipped_chunks` consistently.

VADER is an English-language social-media baseline, not a multilingual or
sarcasm-detection model. The backend uses the NLTK lexicon when installed and
falls back to the lexicon bundled with `vaderSentiment`; analysis does not
attempt a runtime network download.

## Tests

```bash
pytest
```
