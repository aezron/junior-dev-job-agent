# Junior Dev Job Agent

Workflow-first job application tracker and pack generator for technical job searches.

This project is built around a simple idea: job applications are mostly structured workflow, not one-off writing. Instead of rewriting the same CV bullets, cover letters, screening answers, and follow-up notes every time, the app keeps reusable candidate facts in one place and generates application packs from a normalized job record.

## What It Does

- Searches jobs from public sources and configured ATS boards
- Accepts manual intake from pasted job descriptions or direct links
- Normalizes listings into one internal job format
- Generates tailored application packs grounded in reusable project facts
- Stores drafts, notes, follow-up dates, and document history locally
- Keeps a reusable answer library for screening questions
- Adds a review queue before submission
- Builds an assisted apply plan for Ashby, Greenhouse, Lever, and manual listings

## Why This Exists

Most job tools are either:

- generic spreadsheets with no generation support
- “AI apply” tools that hide the reasoning and encourage low-quality mass submission

This project takes the opposite approach:

- keep candidate facts explicit
- keep generation grounded
- keep a human approval step before apply
- optimize for speed without removing judgment

## Stack

- React
- TypeScript
- Vite
- Express
- Local JSON persistence

Optional integrations:

- Remotive public API
- Adzuna API
- Configurable LLM endpoint via AlexAI-style environment variables

## Current Product Shape

### Stage 1

- Search pipeline
- Saved jobs
- Draft application pack generation
- Manual job intake

### Stage 2

- Reusable fact library
- Answer library for screening questions
- Follow-up dates and notes
- Review queue for “needs review” vs “approved to apply”

### Stage 3

- Assisted apply planner
- ATS adapter detection
- Readiness checks before submission
- Suggested field-level answers from saved examples

This is currently an assisted workflow tool, not a blind auto-apply bot.

## Run Locally

From `app/`:

```bash
npm install
npm run dev
```

Frontend runs on `http://localhost:5174` and the API runs on `http://localhost:8787`.

## Environment

Copy `app/.env.example` to `app/.env` if you want to enable optional providers.

Available config:

- `ADZUNA_APP_ID`
- `ADZUNA_APP_KEY`
- `ADZUNA_COUNTRY`
- `ALEXAI_ENV_FILE`

The app can also reuse AlexAI-style `LLM_*` or `CHAT_PROVIDER_*` variables when available.

If no LLM is configured, the app falls back to deterministic generation based on the local Litigma fact base.

## Data and Privacy

This repo is prepared for public portfolio use.

Ignored from version control:

- private job applications in `applications/`
- local tracker data in `app/server/data/store.json`
- local `.env`
- build output and dependencies

The app creates `app/server/data/store.json` locally at runtime. A demo example is included in:

- `app/server/data/store.example.json`

## Portfolio Framing

This is a good portfolio project if it is presented as:

- workflow/productivity tooling
- grounded AI-assisted generation
- local-first application tracking
- human-in-the-loop submission prep

It is a bad portfolio project only if framed as:

- mass auto-apply spam
- fake-experience generation
- blind automation with no review step

## Included Supporting Files

The repo also includes the earlier prompt- and template-based materials used before the app existed:

- `junior_dev_job_assistant.md`
- `junior_dev_job_system_prompt.md`
- `job_tailoring_prompt.md`
- `litigma_cv_materials.md`
- `role_adaptation_guide.md`

These are useful as background material, but the main portfolio artifact is now the web app in `app/`.
