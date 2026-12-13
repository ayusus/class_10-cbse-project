# Lovable frontend handoff

Build the **frontend only** and connect it to this REST API. Do not introduce any grade outside CBSE Class 10 or any subject outside the catalog.

## Visual direction

- Keep the orbit. dark identity: obsidian `#11110f`, raised panels `#191916`, subtle borders `#302f28`, warm amber/gold `#d3ac62`, readable warm-white text.
- Serif display headings, sans-serif body, restrained orbital/geometric details, calm spacing, accessible contrast, and a responsive mobile navigation.
- Profile pill should show student name, Maths Standard/Basic, and selected second language.
- Keep “Independent study planner · Not affiliated with CBSE” visible in the footer.

## Scope rules

- Four compulsory subject IDs: `english`, `math`, `science`, `sst`.
- Exactly one language ID selected on the profile: `french`, `hindi-b`, or `sanskrit`.
- Keep Science 086 and Social Science 087 as separate subject entities. Do not combine their chapters. SST contains independent History, Geography, Political Science, and Economics units.
- The catalog currently only contains the Sanskrit items that were visible in the supplied, truncated syllabus text. Do not add fabricated chapters.
- The PYQ table starts empty. Do not show demo content as previous-year questions. Only imported records with source year or paper source appear in the PYQ vault.

## API connection

Set `VITE_API_BASE_URL` to the deployed API origin. Register/login with `/api/v1/auth/register` and `/api/v1/auth/login`; send the returned access token as `Authorization: Bearer <token>` on protected routes. Keep the token in memory where practical, handle `401` by returning to sign-in, and never connect directly to PostgreSQL.

Call `/api/v1/catalog` during onboarding, `/api/v1/profile` for personalization, then use `/api/v1/overview`, `/api/v1/tasks`, `/api/v1/chapters`, `/api/v1/questions`, and `/api/v1/analytics` for the main views. Use `/api/v1/questions/import` for source-verified PYQ ingestion and `/api/v1/calendar.ics` for calendar export. Full request/response definitions and enum values are in `openapi.yaml`.

The server's `CORS_ORIGINS` environment variable must include the exact preview and production origins used by Lovable.
