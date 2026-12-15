# Repository structure and migration guide

## Why the root still contains historical files

This repository grew from a research project into a full-stack application. The root currently contains both:

- the modern React/TypeScript + Express + FastAPI application; and
- the original notebooks, R Markdown files, and CSV research corpora.

The older assets are not automatically disposable. Some are linked from the benchmark profile JSON, and notebooks may load neighboring CSV files through relative paths.

## Current structure

| Location | Classification | Notes |
| --- | --- | --- |
| `src/` | Application | React user interface |
| `server.ts`, `server/` | Application | Express routes and Gemini integration |
| `backend/` | Application | Python API, sentiment engine, tests |
| `tests/` | Application | Node/TypeScript tests |
| `data/datasets-profiles.json` | Runtime data | Benchmark profile metadata |
| `.github/` | Project automation | GitHub Actions workflows |
| `Sentiment Analysis/` | Historical research | Original R files and regional corpora |
| Root-level `*.ipynb`, `*.Rmd`, and research CSVs | Historical research | Retained at their current paths for compatibility |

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

## Recommended destination layout for a future migration

This is a target, not a claim that files have already been moved:

```text
research/
  notebooks/
  r/
  datasets/
    category/
    regional/
  README.md
docs/
  ARCHITECTURE.md
  REPOSITORY_GUIDE.md
```

When the migration is implemented, the application should use an explicit, validated dataset storage root (for example, `research/datasets/`) rather than relying on arbitrary repository-relative paths. Profile metadata should store a path relative to that root, and the download route should resolve it safely.

## Large historical datasets

Some historical corpora are large. Avoid creating additional copies during cleanup. Prefer Git history-preserving moves and update the application references in one coordinated change. If the project later adopts Git LFS or external object storage, document the setup and provide a reproducible download path before removing tracked source files.
