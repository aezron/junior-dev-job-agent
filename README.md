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

Standalone demo surface:

- `http://localhost:5174/demo`

This route isolates the grounded multi-document answer prototype from the larger job-tracker workflow, which makes it easier to show as a focused portfolio piece.

![Standalone grounded-answer demo hero](docs/demo-screenshot-hero.png)

## Standalone Demo

The `/demo` surface exists to present one narrow product idea cleanly:

- answer a question from a small set of source documents
- show the evidence snippets used
- warn when the available context is still incomplete

This is closer to a workflow assistant for operational or underwriting-style review than to a general chatbot. The point is not to sound smart in the abstract. The point is to make the answer traceable and to make uncertainty visible.

### Why It Exists

The main app is useful as a workflow product, but it is broad. For portfolio use, broad tools are harder to explain quickly.

The `/demo` route isolates a tighter problem:

- multi-document retrieval over pasted source material
- grounded answer generation
- human-readable evidence trace
- explicit missing-context detection

That makes it easier to demo in a few minutes and easier to discuss in interviews.

### How It Works

1. Paste one or more source documents.
2. Ask a question that should be answerable only from those documents.
3. The server splits the text into snippets and ranks them against the question.
4. The app returns:
   - an answer
   - a completeness state: `grounded`, `partial`, or `insufficient_context`
   - a list of missing-information signals detected from the source text
   - the top evidence snippets used
5. If an LLM is configured, it can synthesize a cleaner final answer from the ranked evidence.
6. If not, the deterministic fallback still produces a traceable result.

### Tradeoffs

- The retrieval path is intentionally simple and inspectable, not heavily optimized.
- Missing-context detection is heuristic. It is meant to surface risk, not to act as a formal verifier.
- The prototype is strongest as a product-thinking and workflow-design example, not as a benchmarked RAG system.
- The value is in making grounding and uncertainty visible inside a usable interface.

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
- focused grounded-answer demo via `/demo`

For a short walkthrough, see [docs/portfolio-demo.md](docs/portfolio-demo.md).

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
