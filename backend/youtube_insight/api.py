"""FastAPI endpoints for YouTube Insight AI."""
from __future__ import annotations

import json
from io import TextIOWrapper

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .sentiment import analyze_csv, analyze_frame, summarize

app = FastAPI(
    title="YouTube Insight AI API",
    description="Analyze YouTube comments with a transparent VADER baseline.",
    version="0.2.0",
)


class TextRequest(BaseModel):
    comments: list[str] = Field(min_length=1, max_length=5000)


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
