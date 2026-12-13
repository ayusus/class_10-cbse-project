# orbit. backend — CBSE Class 10

This repository is now **backend only**. The static UI from the previous draft has been removed. Lovable can build the dark, responsive frontend and call this REST API.

## What it provides

- PostgreSQL persistence, per-user ownership, password hashing, JWT authentication, input validation, rate limiting, CORS allow-listing, and parameterized SQL.
- CBSE Class 10 subject catalog with exactly four compulsory subjects and one selected language; Standard/Basic Math is profile-specific.
- Separate `science` (086) and `sst` (087) subject IDs. SST retains independent History, Geography, Political Science, and Economics units.
- Profile onboarding with a default mid-February first-exam date, tasks/subtasks with sorting and overdue rollover, pinned chapters, chapter notes and confidence, SM-2-style spaced review, exam dates, 30-day weak-chapter scheduling, internal-assessment tracking, and ICS export.
- Question vault ingestion, source-aware question search, chapter/format/marks/year/status filters, bookmarks, answer attempts, marking steps, media references, mistake logging, and accuracy analytics.
- Backup export, weekly focus-session aggregation, and a compact dashboard endpoint.

## Question bank status

The PYQs are **not currently included in this package**. I searched the available workspace for the referenced Markdown filenames, but those attachments are not mounted here. I therefore cannot extract or verify their text, answers, diagrams, chapter mappings, or source metadata. The earlier ZIP did not contain the actual questions either. This backend has a validated bulk-import API, but the bank remains empty until the Markdown content is available and imported. It will not fabricate questions or claim that a question is a PYQ without year/source metadata.

Import normalized JSON to `POST /api/v1/questions/import` using the request shape in `openapi.yaml`; each entry needs a unique `externalId`, `isPYQ: true`, and year or paper-source provenance. Repeated imports upsert by external ID rather than duplicating records. The attachment list available in the prior conversation identifies Hindi Course A (002), which is outside the configured Hindi Course B (085) scope, and Maths Standard (041) without a Basic (241) file. Do not silently relabel Hindi A as Hindi B or Standard PYQs as Basic. Math questions must declare `Standard`, `Basic`, or `Both`, and the account's profile level is enforced.

## Run locally

Requirements: Node.js 22+ and PostgreSQL 14+.

```sh
cd backend
cp .env.example .env
# Set DATABASE_URL and a unique JWT_SECRET (at least 32 characters) in .env.
npm install
npm run db:migrate
npm run dev
```

The API listens on `http://localhost:8787`; `GET /health` checks the database connection. Configure `CORS_ORIGINS` with the exact Lovable preview/deployed origins. If deployed behind a trusted reverse proxy, set `TRUST_PROXY_HOPS` to the known proxy hop count. Do not expose the database directly to the browser.

Useful checks:

```sh
npm test
npm run typecheck
npm run build
```

## Lovable handoff

See [`LOVABLE_HANDOFF.md`](LOVABLE_HANDOFF.md) for the UI integration prompt, dark palette, API flow, and subject-scope rules. The API contract is in [`openapi.yaml`](openapi.yaml).

## Known source-data limitation

The syllabus text available to this session ends partway through Sanskrit. The catalogue contains the Sanskrit items visible before that cutoff, not an invented continuation. Verify the catalogue against the current official CBSE curriculum before production use.
