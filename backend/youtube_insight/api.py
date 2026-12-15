"""FastAPI endpoints for YouTube Insight AI."""
from __future__ import annotations

import json
from io import TextIOWrapper

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .sentiment import analyze_csv, analyze_frame, summarize
from .youtube import YouTubeApiError, fetch_video_comments, search_videos

app = FastAPI(
    title="YouTube Insight AI API",
    description="Analyze YouTube comments with a transparent VADER baseline.",
    version="0.2.0",
)


class TextRequest(BaseModel):
    comments: list[str] = Field(min_length=1, max_length=5000)


class YouTubeSearchRequest(BaseModel):
    query: str = Field(min_length=2, max_length=100)
    max_results: int = Field(default=10, ge=1, le=25)
    region_code: str | None = Field(default=None, min_length=2, max_length=2)

class YouTubeAnalyzeRequest(BaseModel):
    video_id: str = Field(min_length=1, max_length=100)
    max_comments: int = Field(default=100, ge=1, le=100)

@app.get("/youtube/status")
def youtube_status() -> dict:
    import os
    return {"configured": bool(os.getenv("YOUTUBE_API_KEY", "").strip())}

@app.post("/youtube/search")
async def youtube_search(payload: YouTubeSearchRequest) -> dict:
    try:
        videos = await search_videos(payload.query, payload.max_results, payload.region_code)
        return {"videos": videos, "count": len(videos), "source": "YouTube Data API v3"}
    except (ValueError, YouTubeApiError) as exc:
        status = 503 if isinstance(exc, YouTubeApiError) else 422
        raise HTTPException(status_code=status, detail=str(exc)) from exc

@app.post("/youtube/analyze")
async def youtube_analyze(payload: YouTubeAnalyzeRequest) -> dict:
    try:
        source = await fetch_video_comments(payload.video_id, payload.max_comments)
        if not source["comments"]:
            raise HTTPException(status_code=422, detail="This video has no retrievable public comments to analyze.")
        frame = analyze_frame(pd.DataFrame({"comment": [item["comment"] for item in source["comments"]]}))
        rows = json.loads(frame.to_json(orient="records", force_ascii=False))
        for index, row in enumerate(rows):
            row["index"] = index + 1
            row.update({"author": source["comments"][index]["author"], "published_at": source["comments"][index]["published_at"], "like_count": source["comments"][index]["like_count"]})
        return {"summary": summarize(frame), "results": rows, "video": source["video"], "source": "YouTube Data API v3", "comments_retrieved": source["comments_retrieved"]}
    except HTTPException:
        raise
    except (ValueError, YouTubeApiError, RuntimeError) as exc:
        status = 503 if isinstance(exc, YouTubeApiError) else 422
        raise HTTPException(status_code=status, detail=str(exc)) from exc

@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "youtube-insight-ai", "engine": "VADER"}


@app.post("/analyze/text")
def analyze_text(payload: TextRequest) -> dict:
    try:
        result = analyze_frame(pd.DataFrame({"comment": payload.comments}))
        # JSON round-trip converts pandas/numpy NaN values into JSON nulls.
        rows = json.loads(result.to_json(orient="records", force_ascii=False))
        for index, row in enumerate(rows, start=1):
            row["index"] = index
        return {"summary": summarize(result), "results": rows}
    except (ValueError, LookupError, RuntimeError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/analyze/csv")
async def analyze_uploaded_csv(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file.")

    reader: TextIOWrapper | None = None
    try:
        file.file.seek(0)
        reader = TextIOWrapper(file.file, encoding="utf-8-sig", newline="")
        try:
            summary = analyze_csv(reader)
        except UnicodeDecodeError:
            reader.detach()
            reader = None
            file.file.seek(0)
            reader = TextIOWrapper(file.file, encoding="cp1252", newline="")
            summary = analyze_csv(reader)
        return {"summary": summary}
    except (ValueError, pd.errors.ParserError, pd.errors.EmptyDataError, UnicodeError, RuntimeError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        if reader is not None:
            try:
                reader.detach()
            except (ValueError, OSError):
                pass
        await file.close()
