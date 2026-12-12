"""FastAPI endpoints for YouTube Insight AI."""
from __future__ import annotations

import io

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel, Field

from .sentiment import analyze_csv, analyze_frame, summarize

app = FastAPI(
    title="YouTube Insight AI API",
    description="Analyze YouTube comments with a transparent VADER baseline.",
    version="0.1.0",
)


class TextRequest(BaseModel):
    comments: list[str] = Field(min_length=1, max_length=5000)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "youtube-insight-ai"}


@app.post("/analyze/text")
def analyze_text(payload: TextRequest) -> dict:
    try:
        result = analyze_frame(pd.DataFrame({"comment": payload.comments}))
        return {"summary": summarize(result), "results": result.to_dict(orient="records")}
    except (ValueError, LookupError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/analyze/csv")
async def analyze_uploaded_csv(file: UploadFile = File(...)) -> dict:
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a .csv file.")
    try:
        raw = await file.read()
        if not raw:
            raise ValueError("The uploaded CSV is empty.")
        # UTF-8 with BOM first; fall back to Windows-1252 for common exports.
        try:
            decoded = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            decoded = raw.decode("cp1252")
        summary = analyze_csv(io.StringIO(decoded))
        return {"summary": summary}
    except (ValueError, pd.errors.ParserError, UnicodeError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        await file.close()
