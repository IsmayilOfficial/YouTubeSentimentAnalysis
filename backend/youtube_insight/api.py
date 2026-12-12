"""FastAPI endpoints for YouTube Insight AI."""
from __future__ import annotations

from io import TextIOWrapper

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
    reader = None
    try:
        file.file.seek(0)
        reader = TextIOWrapper(file.file, encoding="utf-8-sig", newline="")
        try:
            summary = analyze_csv(reader)
        except UnicodeDecodeError:
            # Retry common Windows-export encoding without loading the whole file.
            reader.detach()
            file.file.seek(0)
            reader = TextIOWrapper(file.file, encoding="cp1252", newline="")
            summary = analyze_csv(reader)
        return {"summary": summary}
    except (ValueError, pd.errors.ParserError, UnicodeError) as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    finally:
        if reader is not None and not reader.closed:
            reader.close()
        await file.close()
