# Portfolio Demo

## What To Show

Open:

- `/demo` for the standalone grounded-answer prototype
- `/` for the larger job-tracker and application-pack workflow

![Grounded-answer demo screenshot](demo-screenshot-hero.png)

If time is short, show `/demo` first. It is easier to understand quickly.

## Demo Story

This prototype explores a specific product problem:

- a user has multiple source documents
- they need a usable answer to a concrete question
- they also need to know whether the answer is actually supported by the available context

The demo is designed to make three things visible:

1. the answer itself
2. the evidence used
3. the missing information that should block overconfident action

## Suggested Walkthrough

1. Start on `/demo`.
2. Point out that the sample documents are intentionally operational rather than generic chat content.
3. Ask the seeded question:
   - `Can this quote be approved today, and what information is still missing?`
4. Show the result sections:
   - answer
   - completeness state
   - missing context
   - evidence trace
5. Explain that this is the core behavior:
   - retrieve relevant evidence
   - answer from that evidence
   - warn when the underlying context is incomplete
6. Then mention that the larger app grew from workflow tooling and document generation, and that this demo isolates one product idea from that broader system.

## What To Say

- "I wanted a product surface that was narrower and easier to explain than the full tracker."
- "The important thing here is not generic chat quality. It is whether the answer is grounded and whether the user can inspect why."
- "I included a deterministic fallback because I wanted the core behavior to stay explainable even without a model configured."
- "If I took this further, I would improve retrieval quality, evaluation, and document ingestion, but this version is already good enough to discuss product tradeoffs clearly."

## Current Limits

- snippet ranking is intentionally simple
- missing-context detection is heuristic
- there is no persistent document store for the demo surface
- there is no formal evaluation harness yet

## Next Good Improvements

- add saved demo scenarios
- support file upload instead of paste-only input
- add citation highlighting in the source document
- add evaluation cases for grounded vs partial answers
- add screenshots to this document once captured locally
