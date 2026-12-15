# Screenshots and demo capture

This guide creates authentic screenshots and a short demo from the running application. Do not substitute generated dashboard mockups for product screenshots.

## Start the application

Follow the root [README quick start](../README.md#quick-start), or run the Docker Compose stack. Confirm that the web UI is available at `http://localhost:3000` and the API status indicator is connected.

## Recommended capture set

Capture these screens at a desktop viewport (1440 × 1000 or similar):

1. **Overview** — initial workspace before analysis, showing navigation and product identity.
2. **Text analyzer** — a small, clearly labeled sample of public, non-sensitive comments before submission.
3. **Analysis results** — the resulting sentiment distribution and comment-level results.
4. **CSV pipeline** — upload workflow and successful result summary using a small sample CSV.
5. **Dataset explorer** — one benchmark profile, methodology note, and source download action.
6. **Benchmarks** — all 12 bundled research profiles.

## Capture requirements

- Use the actual application running from the branch being documented.
- Use synthetic or public, non-sensitive sample comments; never expose private user data or API keys.
- Keep the browser viewport consistent across screenshots.
- Include both a light-theme and a dark-theme overview if practical.
- Crop browser chrome consistently; do not alter values, charts, or application content.
- Save optimized PNG or WebP files in `docs/media/` with descriptive names.

Suggested names:

```text
docs/media/
  overview-light.webp
  overview-dark.webp
  text-analysis.webp
  analysis-results.webp
  csv-pipeline.webp
  benchmarks.webp
  dataset-explorer.webp
  demo.gif
```

## Demo GIF storyboard

Create a 10–20 second recording showing:

1. Open the Overview.
2. Navigate to Text analyzer.
3. Paste a short sample (5–8 comments).
4. Run VADER analysis.
5. Return to the result dashboard and scroll through the sentiment summary.
6. Open Benchmarks and select a dataset profile.

Keep transitions deliberate and text readable. Avoid showing credentials, private comments, or unverified model claims.

## README integration

Once real captures are committed, add them under the Product tour section using relative paths, for example:

```markdown
![YouTube Insight AI overview](docs/media/overview-light.webp)
![Text analysis workflow](docs/media/text-analysis.webp)
![Analysis dashboard](docs/media/analysis-results.webp)
![Product demo](docs/media/demo.gif)
```

Do not add image references until the corresponding files exist in the repository.
