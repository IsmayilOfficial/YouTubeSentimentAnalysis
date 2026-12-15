# Repository structure and migration guide

## Why the research archive is separate

This repository grew from a research project into a full-stack application. The active React/TypeScript + Express + FastAPI application stays at the root, while the original notebooks, R Markdown files, and CSV research corpora are organized under `research/archive/`.

The older assets are retained as source material. Benchmark profiles refer to archived CSV files, and notebooks/R Markdown files depend on neighboring files through relative paths.

## Current structure

| Location | Classification | Notes |
| --- | --- | --- |
| `src/` | Application | React user interface |
| `server.ts`, `server/` | Application | Express routes and Gemini integration |
| `backend/` | Application | Python API, sentiment engine, tests |
| `tests/` | Application | Node/TypeScript tests |
| `data/datasets-profiles.json` | Runtime data | Benchmark profile metadata |
| `.github/` | Project automation | GitHub Actions workflows |
| `research/archive/` | Historical research | Original CSV corpora, Jupyter notebooks, R Markdown files, and neighboring R assets |

## Safe cleanup policy

The first modernization pass intentionally improves documentation and code boundaries without relocating legacy data.

Before any future move, search all source files and notebooks for:

- the exact filename;
- relative path variants such as `../filename.csv`;
- references in `data/datasets-profiles.json`;
- scripts that assume the repository root is the working directory;
- download URLs or documentation that expose the current path.

Then update all references in the same change and verify:

- all 12 benchmark profiles load;
- every dataset download returns the expected file;
- notebooks can still locate their input datasets;
- Docker builds still include required runtime data;
- tests and the production build pass.

## Current archive layout

```text
research/
  archive/
    *.csv
    *.ipynb
    United.Rmd
    Sentiment Analysis/
  README.md
docs/
  ARCHITECTURE.md
  REPOSITORY_GUIDE.md
  SCREENSHOTS.md
```

The download route resolves profile paths relative to the repository root and checks path containment. The archive location is explicit in `data/datasets-profiles.json`.

## Large historical datasets

Some historical corpora are large. Avoid creating additional copies during cleanup. Prefer Git history-preserving moves and update the application references in one coordinated change. If the project later adopts Git LFS or external object storage, document the setup and provide a reproducible download path before removing tracked source files.
