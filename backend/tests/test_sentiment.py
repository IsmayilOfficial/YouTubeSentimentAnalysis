import io

import pandas as pd
import pytest
from fastapi.testclient import TestClient

from youtube_insight import api
from youtube_insight.api import app
from youtube_insight.sentiment import (
    analyze_csv,
    classify_compound,
    normalize_comments,
    summarize,
)


class StubAnalyzer:
    """Deterministic analyzer for tests; no external NLTK download is needed."""

    def polarity_scores(self, text):
        lowered = text.lower()
        compound = 0.7 if any(word in lowered for word in ("awesome", "great", "love")) else (
            -0.7 if any(word in lowered for word in ("terrible", "awful", "hate")) else 0.0
        )
        return {
            "neg": 0.7 if compound < 0 else 0.0,
            "neu": 1.0 if compound == 0 else 0.3,
            "pos": 0.7 if compound > 0 else 0.0,
            "compound": compound,
        }


@pytest.mark.parametrize(
    ("score", "expected"),
    [(0.05, "positive"), (0.9, "positive"), (-0.05, "negative"),
     (-0.8, "negative"), (0.0, "neutral"), (0.049, "neutral")],
)
def test_compound_boundaries(score, expected):
    assert classify_compound(score) == expected


@pytest.mark.parametrize(
    "column", ["comment", "comment_text", "comments", "Comments", "\ufeffcomment_text;;;;"]
)
def test_supported_column_names(column):
    result = normalize_comments(pd.DataFrame({column: [" hello ", None, ""]}))
    assert result["comment"].tolist() == ["hello"]


def test_missing_comment_column_is_clear():
    with pytest.raises(ValueError, match="Could not find a comment column"):
        normalize_comments(pd.DataFrame({"title": ["video"]}))


def test_whitespace_only_comments_raise_clear_error():
    with pytest.raises(ValueError, match="No usable non-empty comments"):
        normalize_comments(pd.DataFrame({"comment": ["   ", "", None]}))


def test_summary_percentages_are_consistent_and_contract_is_complete():
    frame = pd.DataFrame({
        "sentiment": ["positive", "neutral", "negative", "positive"],
        "compound": [0.5, 0.0, -0.5, 0.8],
    })
    result = summarize(frame)
    assert result["total_comments"] == 4
    assert sum(result["sentiment_percentages"].values()) == 100.0
    assert result["engine"] == "VADER"
    assert result["language_note"]
    assert "skipped_chunks" in result


def test_chunked_semicolon_csv_and_summary_contract():
    csv_text = (
        "video_id;comment\n"
        "abc123;Awesome walkthrough, thank you!\n"
        "abc123;Terrible audio distortion here.\n"
        "def456;Video uploaded today.\n"
    )
    summary = analyze_csv(io.StringIO(csv_text), chunk_size=2, analyzer=StubAnalyzer())
    assert summary["total_comments"] == 3
    assert summary["sentiment_counts"] == {"positive": 1, "neutral": 1, "negative": 1}
    assert summary["engine"] == "VADER"


def test_api_health_and_validation_endpoints(monkeypatch):
    client = TestClient(app)
    assert client.get("/health").json()["status"] == "ok"

    bad_resp = client.post("/analyze/text", json={"comments": ["   "]})
    assert bad_resp.status_code == 422

    monkeypatch.setattr(api, "analyze_frame", lambda frame: pd.DataFrame({
        "comment": ["Great video"], "negative": [0.0], "neutral": [0.3],
        "positive": [0.7], "compound": [0.7], "sentiment": ["positive"],
    }))
    response = client.post("/analyze/text", json={"comments": ["Great video"]})
    assert response.status_code == 200
    payload = response.json()
    assert payload["results"][0]["index"] == 1
    assert payload["summary"]["engine"] == "VADER"
    assert payload["summary"]["language_note"]


def test_csv_endpoint_returns_the_shared_summary_contract(monkeypatch):
    expected = {
        "total_comments": 1,
        "sentiment_counts": {"positive": 1, "neutral": 0, "negative": 0},
        "sentiment_percentages": {"positive": 100.0, "neutral": 0.0, "negative": 0.0},
        "average_compound": 0.7,
        "skipped_chunks": 0,
        "engine": "VADER",
        "language_note": "English baseline",
    }
    monkeypatch.setattr(api, "analyze_csv", lambda reader: expected)
    response = TestClient(app).post(
        "/analyze/csv",
        files={"file": ("comments.csv", "comment\\nGreat video\\n", "text/csv")},
    )
    assert response.status_code == 200
    assert response.json()["summary"] == expected
