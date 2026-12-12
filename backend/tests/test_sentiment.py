import pandas as pd
import pytest

from youtube_insight.sentiment import classify_compound, normalize_comments, summarize


@pytest.mark.parametrize(
    ("score", "expected"),
    [(0.05, "positive"), (0.9, "positive"), (-0.05, "negative"),
     (-0.8, "negative"), (0.0, "neutral"), (0.049, "neutral")],
)
def test_compound_boundaries(score, expected):
    assert classify_compound(score) == expected


@pytest.mark.parametrize("column", ["comment", "comment_text", "comments", "Comments"])
def test_supported_column_names(column):
    result = normalize_comments(pd.DataFrame({column: [" hello ", None, ""]}))
    assert result["comment"].tolist() == ["hello"]


def test_missing_comment_column_is_clear():
    with pytest.raises(ValueError, match="Could not find a comment column"):
        normalize_comments(pd.DataFrame({"title": ["video"]}))


def test_summary_percentages_are_consistent():
    frame = pd.DataFrame({
        "sentiment": ["positive", "neutral", "negative", "positive"],
        "compound": [0.5, 0.0, -0.5, 0.8],
    })
    result = summarize(frame)
    assert result["total_comments"] == 4
    assert sum(result["sentiment_percentages"].values()) == 100.0
