# Historical research archive

This directory preserves the original sentiment-analysis research materials separately from the modern application.

## Layout

```text
research/
  archive/
    *.ipynb                 Original Jupyter notebooks
    *.csv                   Original benchmark and research corpora
    United.Rmd              Original cross-dataset R analysis
    Sentiment Analysis/     Original R Markdown project and local source assets
```

## Benchmark datasets

The 12 CSV files under `archive/` are the exact source files used by the benchmark explorer. Their paths are recorded in `data/datasets-profiles.json`; the Express download endpoint resolves those paths from the repository root and rejects paths outside the repository.

Do not rename or relocate these CSVs without updating the matching profile filename and verifying all 12 benchmark downloads.

## Historical notebooks

The root-level Jupyter notebooks were moved into the same archive directory as their source CSV siblings. Their original relative filenames were preserved, so their source code and saved outputs did not need to be rewritten.

The historical overview notebook refers to `ALLcomments.csv`, which was not present in the repository at migration time. This unresolved historical dependency remains documented rather than being fabricated or replaced.

## R research

The original `Sentiment Analysis` directory was moved intact apart from the macOS `.DS_Store` metadata file. Its R Markdown files continue to reference neighboring CSV assets by filename, so those local paths remain valid.

The root-level `United.Rmd` was moved into the archive alongside its source CSVs; its original relative filenames remain unchanged.

## Reproducibility notes

These are historical research artifacts, not part of the live application runtime. Their original package versions, working directories, and external input files may need to be restored to reproduce every historical notebook output. The modern application uses the Python pipeline under `backend/youtube_insight/`.
