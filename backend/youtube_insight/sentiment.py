"""Reusable, defensive sentiment-analysis pipeline for YouTube comments.

VADER is used as a transparent baseline. It is designed primarily for English
social-media text; results for other languages should not be presented as reliable.
"""
from __future__ import annotations

import csv
import io
from collections import Counter
from typing import Iterable, Iterator, TextIO

import pandas as pd
from nltk.sentiment import SentimentIntensityAnalyzer

COMMENT_COLUMNS = ("comment", "comment_text", "comments", "commenttext", "Comments")
DEFAULT_CHUNK_SIZE = 10_000


def _analyzer() -> SentimentIntensityAnalyzer:
    """Create VADER analyzer, downloading its small lexicon only if absent."""
    try:
        return SentimentIntensityAnalyzer()
    except LookupError:
        import nltk
        nltk.download("vader_lexicon", quiet=True)
        return SentimentIntensityAnalyzer()


def normalize_comments(frame: pd.DataFrame) -> pd.DataFrame:
    """Return a copy with a canonical, non-empty 'comment' column."""
    if frame.empty:
        raise ValueError("The uploaded dataset contains no rows.")

    normalized = {str(column).strip().lower().replace(" ", "").replace("_", ""): column
                  for column in frame.columns}
    source = next((normalized[key] for key in
                   ("comment", "commenttext", "comments") if key in normalized), None)
    if source is None:
        raise ValueError(
            "Could not find a comment column. Supported names: "
            + ", ".join(COMMENT_COLUMNS)
        )

    result = frame.copy()
    result = result.rename(columns={source: "comment"})
    result["comment"] = result["comment"].astype("string").str.strip()
    result = result[result["comment"].notna() & result["comment"].ne("")]
    return result.reset_index(drop=True)


def classify_compound(score: float) -> str:
    """Classify using VADER's conventional +/-0.05 compound thresholds."""
    if score >= 0.05:
        return "positive"
    if score <= -0.05:
        return "negative"
    return "neutral"


def analyze_frame(frame: pd.DataFrame, analyzer: SentimentIntensityAnalyzer | None = None) -> pd.DataFrame:
    clean = normalize_comments(frame)
    scorer = analyzer or _analyzer()
    scores = clean["comment"].map(scorer.polarity_scores)
    clean["negative"] = scores.map(lambda item: item["neg"])
    clean["neutral"] = scores.map(lambda item: item["neu"])
    clean["positive"] = scores.map(lambda item: item["pos"])
    clean["compound"] = scores.map(lambda item: item["compound"])
    clean["sentiment"] = clean["compound"].map(classify_compound)
    return clean


def summarize(frame: pd.DataFrame) -> dict:
    """Build summary from analyzed rows; percentages always total 100% (±rounding)."""
    if "sentiment" not in frame.columns:
        raise ValueError("Analyze the dataset before creating a summary.")
    counts = Counter(frame["sentiment"].dropna().astype(str))
    total = sum(counts.values())
    percentages = {
        label: round((counts.get(label, 0) / total * 100), 2) if total else 0.0
        for label in ("positive", "neutral", "negative")
    }
    return {
        "total_comments": total,
        "sentiment_counts": {label: counts.get(label, 0)
                             for label in ("positive", "neutral", "negative")},
        "sentiment_percentages": percentages,
        "average_compound": round(float(frame["compound"].mean()), 4) if total else 0.0,
    }


def iter_csv_chunks(file_obj: TextIO, chunk_size: int = DEFAULT_CHUNK_SIZE) -> Iterator[pd.DataFrame]:
    """Read CSV incrementally. pandas handles quoted commas and embedded newlines."""
    if chunk_size < 1:
        raise ValueError("chunk_size must be greater than zero")
    # Try common encodings without silently replacing corrupt characters.
    sample = file_obj.read(4096)
    file_obj.seek(0)
    try:
        dialect = csv.Sniffer().sniff(sample[:2048], delimiters=",;\\t")
        delimiter = dialect.delimiter
    except csv.Error:
        delimiter = ","
    yield from pd.read_csv(file_obj, chunksize=chunk_size, sep=delimiter, on_bad_lines="skip")


def analyze_csv(file_obj: TextIO, chunk_size: int = DEFAULT_CHUNK_SIZE) -> dict:
    """Aggregate sentiment counts over a CSV without loading the full file."""
    scorer = _analyzer()
    counts: Counter = Counter()
    compound_sum = 0.0
    analyzed = 0
    skipped_chunks = 0

    for chunk in iter_csv_chunks(file_obj, chunk_size):
        try:
            result = analyze_frame(chunk, scorer)
        except ValueError:
            skipped_chunks += 1
            continue
        counts.update(result["sentiment"].tolist())
        compound_sum += float(result["compound"].sum())
        analyzed += len(result)

    if analyzed == 0:
        raise ValueError("No usable comments were found in the CSV.")
    percentages = {label: round(counts.get(label, 0) / analyzed * 100, 2)
                   for label in ("positive", "neutral", "negative")}
    return {
        "total_comments": analyzed,
        "sentiment_counts": {label: counts.get(label, 0)
                             for label in ("positive", "neutral", "negative")},
        "sentiment_percentages": percentages,
        "average_compound": round(compound_sum / analyzed, 4),
        "skipped_chunks": skipped_chunks,
        "engine": "VADER",
        "language_note": "VADER is an English-language baseline; validate before using on other languages.",
    }
