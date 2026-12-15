# Contributing

Thanks for helping improve YouTube Insight AI.

## Development setup

Follow the root README to start the Python API and web application. Install both dependency sets before making changes.

## Before opening a change

Run the checks relevant to your work:

```bash
# Python backend
cd backend
pytest -q
cd ..

# TypeScript tests, type-check, and production build
npm test
npm run typecheck
npm run build
```

For Docker-related changes, also run:

```bash
docker compose config --quiet
docker compose build
```

## Change guidelines

- Keep changes focused and explain the user-visible reason.
- Add regression tests for bug fixes.
- Preserve API response contracts unless all consumers are updated together.
- Keep Gemini optional and never commit API keys.
- Do not silently truncate, drop, or reinterpret user comments.
- Keep CSV processing streaming/chunked where possible.
- Preserve benchmark provenance and methodology notes.
- Do not move historical datasets or notebooks without updating every dependent path in the same change.
- Avoid committing generated output, local environments, credentials, or editor metadata.

## Pull request checklist

- [ ] The change has a clear purpose and a concise description.
- [ ] Relevant automated tests pass.
- [ ] Type-check and production build pass for frontend/server changes.
- [ ] Documentation and examples are updated.
- [ ] No secrets or unnecessary generated files are included.
- [ ] Dataset and notebook paths remain valid.
