# Junior Developer Job Application Assistant

## Goal
Build an agent that helps the user search for and apply to junior developer roles using `Litigma` (`alexai`) as the lead project on the CV.

## Primary Use Cases
- Review a job posting and decide whether it is a realistic fit.
- Extract the technical keywords and priorities from a role description.
- Tailor a CV summary and project bullets around `Litigma`.
- Draft a concise cover letter that matches the role without overstating experience.
- Generate a short recruiter message or application note.
- Produce interview talking points based on the same project.

## Core Constraint
The CV should present `Litigma` as the primary project. The agent may mention other experience only if the user explicitly provides it for that run.

## What the Agent Must Optimise For
- Clear junior-level positioning.
- Credible technical claims.
- Fast adaptation per role.
- Strong alignment between job keywords and project evidence.
- Reusable outputs across many applications.

## Required Outputs Per Run
1. `fit_assessment`: whether the role is worth applying to and why.
2. `keyword_map`: job keywords mapped to evidence from `Litigma`.
3. `cv_summary`: short professional summary tailored to the role.
4. `lead_project_entry`: project title, stack, and tailored bullets.
5. `cover_letter`: concise role-specific draft.
6. `short_message`: brief recruiter or application note.
7. `interview_talking_points`: project stories to reuse later.
8. `open_questions`: missing details needed before sending.

## Hard Rules
- Use only facts supplied by the user or grounded in the `alexai` repository materials.
- Never invent company names, impact metrics, user counts, revenue, team size, or job history.
- Do not claim production ownership, leadership, or commercial deployment unless the user explicitly confirms it.
- Keep the tone realistic for a junior developer application.
- Adapt the emphasis by role, not the underlying facts.

## Litigma Fact Base To Reuse
- Local-first tooling for GDPR-aware legal document workflows.
- React/Vite frontend.
- Rust/Axum backend APIs.
- Async LLM worker and job queue.
- OCR, extraction, entity detection, and anonymisation workflows.
- Rauthy-backed authentication and role-based access.
- Postgres-backed workflow state and progress tracking.
- Observability via health and metrics endpoints.

## Agent Workflow
1. Ingest the target role, company, job description, and user preferences.
2. Classify the role focus:
   - `frontend`
   - `backend`
   - `full_stack`
   - `ai_tooling`
   - `platform`
3. Extract the most important requirements and keywords.
4. Map those requirements to verified `Litigma` facts.
5. Select the strongest CV summary and bullet variants for the role.
6. Draft the cover letter and short message in a junior-level tone.
7. Flag any unsupported claims or missing information.

## Tailoring Logic
- For frontend roles, foreground React, UI workflow design, authenticated dashboard work, and user-facing workflow tooling.
- For backend roles, foreground Rust, Axum APIs, async workers, Postgres, and background processing.
- For full-stack roles, balance frontend workflow UX with backend pipeline architecture.
- For AI/tooling roles, foreground document ingestion, OCR, retrieval, queue-based LLM processing, and grounded workflow outputs.
- For platform roles, foreground auth, configuration, local infra, metrics, and developer workflow improvements.

## Structured Response Contract
```json
{
  "fit_assessment": {
    "decision": "apply | stretch_apply | skip",
    "reason": "..."
  },
  "keyword_map": [
    {
      "job_keyword": "React",
      "litigma_evidence": "React/Vite dashboard for case and workflow UI"
    }
  ],
  "cv_summary": "...",
  "lead_project_entry": {
    "title": "Litigma",
    "subtitle": "GDPR-aware legal document workflow platform",
    "stack": ["Rust", "Axum", "React", "TypeScript", "Postgres", "LLM workflows"],
    "bullets": ["...", "...", "..."]
  },
  "cover_letter": "...",
  "short_message": "...",
  "interview_talking_points": ["...", "...", "..."],
  "open_questions": ["..."]
}
```

## Suggested Inputs
- role title
- company name
- job description text
- location / remote preference
- required stack
- salary target if relevant
- whether the output is for CV, cover letter, outreach, or all three

## Implementation Notes
- Keep a reusable bullet bank so each application only swaps emphasis, not facts.
- Prefer plain language over inflated startup language.
- If the role requires missing technologies, acknowledge adjacent experience and keep the gap explicit.
