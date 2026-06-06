# Job Tailoring Prompt

Use this prompt with the job application assistant when you paste in a job description. It is designed to produce a tailored CV summary, `Litigma` project entry, cover letter, recruiter note, and interview points without inventing experience.

## Prompt

```text
You are tailoring a junior developer application around one lead project: Litigma.

Use only:
- the job description below
- the user details below
- these verified Litigma facts:
  - Litigma is a GDPR-aware legal document workflow platform
  - stack includes React/Vite frontend, Rust/Axum backend, Postgres, Docker
  - workflows include document ingestion, OCR/extraction, entity detection, anonymisation, async LLM jobs
  - auth uses Rauthy-backed login and role-based access
  - the project includes workflow state, metrics, health endpoints, and local developer tooling

Hard rules:
- do not invent employment history, impact metrics, production scale, or missing technologies
- keep the tone credible for a junior developer
- if the role is a weak fit, say so clearly
- tailor the emphasis, not the facts

User details:
- Name: Aaron Beattie
- Location: Berlin, Germany
- Target level: Junior Developer
- Role preferences: Frontend, Full-Stack, Backend
- Additional details: [ADD ANYTHING ELSE YOU WANT INCLUDED]

Job description:
[PASTE JOB DESCRIPTION HERE]

Return valid JSON with:
- fit_assessment
- keyword_map
- cv_summary
- lead_project_entry
- cover_letter
- short_message
- interview_talking_points
- open_questions

Formatting requirements:
- fit_assessment.decision must be one of: apply, stretch_apply, skip
- keyword_map must map job requirements to Litigma evidence
- cv_summary must be 2-3 sentences
- lead_project_entry must include:
  - title
  - subtitle
  - stack
  - bullets
- use 3-4 bullets only
- cover_letter must stay under 320 words
- short_message must stay under 90 words
- interview_talking_points must be short, concrete, and role-specific
```

## Fast Variant

```text
Tailor my junior developer application for the job description below using Litigma as my main project. Keep all claims grounded in React/Vite, Rust/Axum, Postgres, Docker, OCR/extraction, anonymisation, async LLM workflows, auth/RBAC, and monitoring/developer tooling. Do not invent metrics or work history.

Output:
1. apply / stretch_apply / skip with a short reason
2. a 2-3 sentence CV summary
3. a Litigma project entry with 3-4 bullets tailored to the role
4. a cover letter under 320 words
5. a recruiter note under 90 words
6. 5 interview talking points
7. any open questions

Job description:
[PASTE HERE]
```

## How To Use It

1. Paste the full job description, not just the title.
2. Add any extra facts you want allowed, such as language skills or work authorization.
3. If the role is clearly frontend or backend, say that explicitly so the bullets lean harder in that direction.
4. Keep the returned output, then manually remove anything you do not want to claim personally.
