"""Reusable, defensive sentiment-analysis pipeline for YouTube comments.

VADER is a transparent baseline designed primarily for English social-media text.
It should not be presented as a validated multilingual or sarcasm-detection model.
"""
from __future__ import annotations

import csv
import re
from collections import Counter
from typing import Any, Iterator, TextIO

import pandas as pd
from nltk.sentiment import SentimentIntensityAnalyzer as NltkVaderAnalyzer

COMMENT_COLUMNS = ("comment", "comment_text", "comments", "commenttext", "Comments")
DEFAULT_CHUNK_SIZE = 10_000
LANGUAGE_NOTE = (
    "VADER is an English-language social-media baseline; validate before using "
    "on other languages or sarcasm-heavy text."
)


def _analyzer() -> Any:
    """Load VADER without requiring a runtime network download.

    Prefer the NLTK implementation when its lexicon is installed. The
    vaderSentiment distribution bundles the same upstream lexicon and is the
    offline fallback. Network downloads are deliberately not attempted here.
    """
    try:
        return NltkVaderAnalyzer()
    except LookupError as nltk_error:
        try:
            from vaderSentiment.vaderSentiment import SentimentIntensityAnalyzer

            return SentimentIntensityAnalyzer()
        except ImportError as package_error:
            raise RuntimeError(
                "VADER lexicon is unavailable. Install backend requirements; "
                "the vaderSentiment package provides an offline bundled lexicon."
            ) from package_error
        except Exception:
            raise RuntimeError(
                "Unable to initialize VADER. Reinstall nltk or vaderSentiment."
            ) from nltk_error


def _clean_header_key(column: object) -> str:
    return (
        str(column).lstrip("\ufeff").rstrip(";").strip().lower()
        .replace(" ", "").replace("_", "")
    )


def normalize_comments(frame: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with a canonical, non-empty 'comment' column."""
    if frame.empty:
        raise ValueError("The uploaded dataset contains no rows.")

    normalized = {_clean_header_key(column): column for column in frame.columns}
    source = next(
        (normalized[key] for key in ("comment", "commenttext", "comments") if key in normalized),
        None,
    )
    if source is None:
        raise ValueError(
            "Could not find a comment column. Supported names: " + ", ".join(COMMENT_COLUMNS)
        )

    result = frame.rename(columns={source: "comment"}).copy()
    result["comment"] = result["comment"].astype("string").str.strip().str.strip(";").str.strip()
    result = result[result["comment"].notna() & result["comment"].ne("")]
    if result.empty:
        raise ValueError("No usable non-empty comments were found.")
    return result.reset_index(drop=True)


def classify_compound(score: float) -> str:
    """Classify using VADER's conventional +/-0.05 compound thresholds."""
    if score >= 0.05:
        return "positive"
    if score <= -0.05:
        return "negative"
    return "neutral"


def analyze_frame(frame: pd.DataFrame, analyzer: Any | None = None) -> pd.DataFrame:
    clean = normalize_comments(frame)
    scorer = analyzer if analyzer is not None else _analyzer()
    scores = clean["comment"].map(scorer.polarity_scores)
    clean["negative"] = scores.map(lambda item: item["neg"])
    clean["neutral"] = scores.map(lambda item: item["neu"])
    clean["positive"] = scores.map(lambda item: item["pos"])
    clean["compound"] = scores.map(lambda item: item["compound"])
    clean["sentiment"] = clean["compound"].map(classify_compound)
    return clean


def summarize(frame: pd.DataFrame) -> dict:
    """Build summary fields shared by the Python API and web client."""
    if "sentiment" not in frame.columns or "compound" not in frame.columns:
        raise ValueError("Analyze the dataset before creating a summary.")
    counts = Counter(frame["sentiment"].dropna().astype(str))
    total = sum(counts.values())
    percentages = {
        label: round(counts.get(label, 0) / total * 100, 2) if total else 0.0
        for label in ("positive", "neutral", "negative")
    }
    return {
        "total_comments": total,
        "sentiment_counts": {label: counts.get(label, 0) for label in percentages},
        "sentiment_percentages": percentages,
        "average_compound": round(float(frame["compound"].mean()), 4) if total else 0.0,
        "skipped_chunks": 0,
        "engine": "VADER",
        "language_note": LANGUAGE_NOTE,
    }


def _detect_delimiter(sample: str) -> str:
    lines = [
        re.sub(r"[;,]+$", "", line).strip()
        for line in sample.splitlines()[:8]
        if line.strip()
    ]
    first_line = lines[0] if lines else ""
    if re.match(r"^(?:\ufeff)?(?:video_id|id|comment|comments|comment_text);", first_line, re.I):
        return ";"
    if re.match(r"^(?:\ufeff)?(?:video_id|id|comment|comments|comment_text),", first_line, re.I):
        return ","
    try:
        return csv.Sniffer().sniff("\n".join(lines)[:2048], delimiters=",;\\t").delimiter
    except csv.Error:
        return ","


def iter_csv_chunks(file_obj: TextIO, chunk_size: int = DEFAULT_CHUNK_SIZE) -> Iterator[pd.DataFrame]:
    """Read CSV incrementally; pandas preserves quoted commas and embedded newlines."""
    if chunk_size < 1:
        raise ValueError("chunk_size must be greater than zero")
    sample = file_obj.read(4096)
    file_obj.seek(0)
    delimiter = _detect_delimiter(sample)
    try:
        yield from pd.read_csv(
            file_obj, chunksize=chunk_size, sep=delimiter, on_bad_lines="skip"
        )
    except pd.errors.EmptyDataError:
        return


def analyze_csv(
    file_obj: TextIO, chunk_size: int = DEFAULT_CHUNK_SIZE, analyzer: Any | None = None
) -> dict:
    """Aggregate sentiment counts over CSV chunks without loading the full dataset."""
    scorer = analyzer if analyzer is not None else _analyzer()
    counts: Counter = Counter()
    compound_sum = 0.0
    analyzed = 0
    skipped_chunks = 0

    for chunk in iter_csv_chunks(file_obj, chunk_size):
        try:
            result = analyze_frame(chunk, scorer)
        except ValueError as exc:
            if "Could not find a comment column" in str(exc):
                raise
            skipped_chunks += 1
            continue
        counts.update(result["sentiment"].tolist())
        compound_sum += float(result["compound"].sum())
        analyzed += len(result)

    if analyzed == 0:
        raise ValueError("No usable comments were found in the CSV.")

    percentages = {
        label: round(counts.get(label, 0) / analyzed * 100, 2)
        for label in ("positive", "neutral", "negative")
    }
    return {
        "total_comments": analyzed,
        "sentiment_counts": {label: counts.get(label, 0) for label in percentages},
        "sentiment_percentages": percentages,
        "average_compound": round(compound_sum / analyzed, 4),
        "skipped_chunks": skipped_chunks,
        "engine": "VADER",
        "language_note": LANGUAGE_NOTE,
    }
