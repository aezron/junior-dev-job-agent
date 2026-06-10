import { useEffect, useMemo, useState } from "react";
import {
  generateApplyPlan,
  generateApplication,
  generateScreeningAnswer,
  loadTrackerBootstrap,
  parseManualJob,
  runContextDemo,
  saveAnswerLibrary,
  saveCandidateProfile,
  saveGeneratedApplication,
  saveJob,
  saveProjectFacts,
  saveSourceConfigs,
  updateApplicationReview,
  searchJobs,
  updateApplicationMeta,
  updateApplicationStatus,
} from "./lib/api";
import type {
  ApplyPlanResponse,
  AnswerLibraryEntry,
  ApplicationRecord,
  ApplicationReviewState,
  ApplicationStatus,
  CandidateProfile,
  ContextDemoDocument,
  ContextDemoResponse,
  GeneratedApplication,
  JobResult,
  ManualJobIntakeInput,
  ProjectFact,
  SavedJobRecord,
  SearchResponse,
  SourceConfig,
  TrackerBootstrapResponse,
} from "./types";

const defaultCandidate: CandidateProfile = {
  name: "Aaron Beattie",
  email: "",
  location: "Berlin, Germany",
  targetRole: "Junior Developer",
  rolePreference: "full_stack",
  extraContext: "",
};

const defaultQuery = "software engineering intern ai product intern junior data engineer";
const defaultLocation = "Berlin";
const defaultManualIntake: ManualJobIntakeInput = {
  url: "",
  pastedText: "",
  title: "",
  company: "",
  location: "",
};
const defaultContextDemoQuestion =
  "Can this quote be approved today, and what information is still missing?";
const defaultContextDemoDocuments: ContextDemoDocument[] = [
  {
    id: "context-doc-1",
    label: "Submission Summary",
    text:
      "Applicant: Northside Storage GmbH. Requested product: commercial property cover for a light-industrial warehouse in Leipzig. Requested start date: 1 July 2026. Building renovated in 2022. Broker states sprinkler certificate has been supplied and occupancy is standard storage.",
  },
  {
    id: "context-doc-2",
    label: "Underwriting Rules",
    text:
      "Warehouse submissions can be bound same day if claims history is available, sprinkler confirmation is present, and there is no unresolved flood exposure exception. For flood-exposed properties the standard deductible is EUR 25,000. Quotes are indicative only until prior claims history is received.",
  },
  {
    id: "context-doc-3",
    label: "Broker Follow-up Note",
    text:
      "Sprinkler certificate received on 8 June. Flood zone check completed and accepted with standard deductible. Prior three-year claims run is still missing and has not yet been received from the client.",
  },
];
const applicationStatuses: ApplicationStatus[] = [
  "saved",
  "drafting",
  "applied",
  "interview",
  "offer",
  "rejected",
  "archived",
];
const reviewStates: ApplicationReviewState[] = ["needs_review", "approved_to_apply"];

function formatDate(value: string | null) {
  if (!value) return "Unknown date";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString();
}

function statusLabel(value: ApplicationStatus) {
  return value.replace("_", " ");
}

function reviewStateLabel(value: ApplicationReviewState) {
  return value.replace(/_/g, " ");
}

function jobReadsSenior(job: JobResult) {
  const haystack = [job.title, job.description, job.tags.join(" ")].join(" ").toLowerCase();
  return /(senior|staff|principal|lead|manager|architect)/.test(haystack);
}

function safeSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function normalizeTagsForAnswerLibrary(value: string) {
  return value
    .toLowerCase()
    .split(/[^a-z0-9]+/g)
    .filter((term) => term.length > 2);
}

function downloadTextFile(filename: string, content: string, mimeType = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function buildApplicationMarkdown(job: JobResult, generatedApplication: GeneratedApplication) {
  return [
    `# ${job.title} - ${job.company}`,
    "",
    `- Location: ${job.location}`,
    `- Source: ${job.sourceLabel}`,
    `- Role focus: ${generatedApplication.roleFocus.replace("_", " ")}`,
    `- Fit: ${generatedApplication.fitAssessment.decision.replace("_", " ")}`,
    "",
    "## CV Summary",
    "",
    generatedApplication.cvSummary,
    "",
    `## ${generatedApplication.leadProjectEntry.title}`,
    "",
    generatedApplication.leadProjectEntry.subtitle,
    "",
    `Stack: ${generatedApplication.leadProjectEntry.stack.join(", ")}`,
    "",
    ...generatedApplication.leadProjectEntry.bullets.map((bullet) => `- ${bullet}`),
    "",
    "## Cover Letter",
    "",
    generatedApplication.coverLetter,
    "",
    "## Recruiter Note",
    "",
    generatedApplication.shortMessage,
    "",
    "## Interview Talking Points",
    "",
    ...generatedApplication.interviewTalkingPoints.map((point) => `- ${point}`),
    "",
    "## Gaps and Questions",
    "",
    ...generatedApplication.gaps.map((gap) => `- ${gap}`),
    ...generatedApplication.openQuestions.map((question) => `- ${question}`),
  ].join("\n");
}

function buildApplicationText(job: JobResult, generatedApplication: GeneratedApplication) {
  return [
    `${job.title} - ${job.company}`,
    "",
    `Location: ${job.location}`,
    `Source: ${job.sourceLabel}`,
    `Role focus: ${generatedApplication.roleFocus.replace("_", " ")}`,
    `Fit: ${generatedApplication.fitAssessment.decision.replace("_", " ")}`,
    "",
    "CV SUMMARY",
    generatedApplication.cvSummary,
    "",
    `LEAD PROJECT: ${generatedApplication.leadProjectEntry.title}`,
    generatedApplication.leadProjectEntry.subtitle,
    `Stack: ${generatedApplication.leadProjectEntry.stack.join(", ")}`,
    ...generatedApplication.leadProjectEntry.bullets.map((bullet) => `- ${bullet}`),
    "",
    "COVER LETTER",
    generatedApplication.coverLetter,
    "",
    "RECRUITER NOTE",
    generatedApplication.shortMessage,
  ].join("\n");
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function textToParagraphs(value: string) {
  return value
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part).replaceAll("\n", "<br />")}</p>`)
    .join("");
}

function renderHtmlList(items: string[]) {
  if (!items.length) return "";
  return `<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
}

function collectCoreSkills(application: GeneratedApplication) {
  const stack = application.leadProjectEntry.stack;
  const keywords = application.keywordMap.map((entry) => entry.keyword);
  return Array.from(new Set([...stack, ...keywords])).slice(0, 12);
}

function buildDocumentShell(title: string, body: string) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(title)}</title>
    <style>
      :root {
        color-scheme: light;
        --text: #1b1a18;
        --muted: #5a544d;
        --line: #d9d0c2;
        --accent: #b44b1f;
        --paper: #fffdf8;
      }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 0; background: #efe9dd; color: var(--text); }
      body { font-family: "IBM Plex Sans", Arial, sans-serif; }
      .sheet {
        width: 210mm;
        min-height: 297mm;
        margin: 12mm auto;
        background: var(--paper);
        padding: 16mm 18mm;
        box-shadow: 0 14px 40px rgba(0,0,0,0.08);
      }
      .page-break { break-before: page; page-break-before: always; }
      h1, h2, h3 { margin: 0; font-family: "Helvetica Neue", Arial, sans-serif; }
      h1 { font-size: 20pt; line-height: 1; }
      h2 {
        margin-top: 7mm;
        font-size: 9pt;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        color: var(--accent);
      }
      h3 { font-size: 11pt; margin-top: 3.5mm; }
      p, li { font-size: 10.5pt; line-height: 1.55; }
      p { margin: 3mm 0 0; }
      ul { margin: 3mm 0 0; padding-left: 5mm; }
      li + li { margin-top: 1.6mm; }
      .header {
        display: flex;
        justify-content: space-between;
        gap: 12mm;
        align-items: flex-start;
        padding-bottom: 6mm;
        border-bottom: 1px solid var(--line);
      }
      .meta {
        text-align: right;
        color: var(--muted);
        font-size: 9.5pt;
        line-height: 1.5;
      }
      .eyebrow {
        margin: 0 0 2mm;
        color: var(--accent);
        font-size: 8pt;
        letter-spacing: 0.14em;
        text-transform: uppercase;
      }
      .chip-row {
        display: flex;
        flex-wrap: wrap;
        gap: 2mm;
        margin-top: 3mm;
      }
      .chip {
        border: 1px solid var(--line);
        border-radius: 999px;
        padding: 1.4mm 3mm;
        font-size: 8.5pt;
        color: var(--muted);
      }
      .subtle { color: var(--muted); }
      .role-title { margin-top: 1.5mm; font-size: 12pt; color: var(--muted); }
      .split {
        display: grid;
        grid-template-columns: 1.2fr 0.8fr;
        gap: 10mm;
      }
      .cover-letter p:first-of-type { margin-top: 0; }
      .signature { margin-top: 8mm; }
      @page {
        size: A4;
        margin: 12mm;
      }
      @media print {
        html, body { background: white; }
        .sheet {
          width: auto;
          min-height: auto;
          margin: 0;
          box-shadow: none;
          padding: 0;
        }
      }
    </style>
  </head>
  <body>${body}</body>
</html>`;
}

function buildCvPrintHtml(
  job: JobResult,
  candidate: CandidateProfile,
  application: GeneratedApplication,
) {
  const skills = collectCoreSkills(application);
  const extraContext = candidate.extraContext.trim();

  return buildDocumentShell(
    `${candidate.name} - CV`,
    `<main class="sheet">
      <header class="header">
        <div>
          <p class="eyebrow">Application CV</p>
          <h1>${escapeHtml(candidate.name)}</h1>
          <p class="role-title">${escapeHtml(candidate.targetRole || job.title)}</p>
        </div>
        <div class="meta">
          ${candidate.email ? `<div>${escapeHtml(candidate.email)}</div>` : ""}
          ${candidate.location ? `<div>${escapeHtml(candidate.location)}</div>` : ""}
          <div>Applying for ${escapeHtml(job.title)} at ${escapeHtml(job.company)}</div>
        </div>
      </header>

      <section>
        <h2>Profile</h2>
        ${textToParagraphs(application.cvSummary)}
      </section>

      <section>
        <h2>Core Skills</h2>
        <div class="chip-row">
          ${skills.map((skill) => `<span class="chip">${escapeHtml(skill)}</span>`).join("")}
        </div>
      </section>

      <section>
        <h2>Featured Project</h2>
        <h3>${escapeHtml(application.leadProjectEntry.title)}</h3>
        <p class="subtle">${escapeHtml(application.leadProjectEntry.subtitle)}</p>
        <p><strong>Stack:</strong> ${escapeHtml(application.leadProjectEntry.stack.join(", "))}</p>
        ${renderHtmlList(application.leadProjectEntry.bullets)}
      </section>

      <section class="split">
        <div>
          <h2>Relevant Evidence</h2>
          ${renderHtmlList(
            application.keywordMap.map((entry) => `${entry.keyword}: ${entry.evidence}`),
          )}
        </div>
        <div>
          <h2>Interview Talking Points</h2>
          ${renderHtmlList(application.interviewTalkingPoints)}
        </div>
      </section>

      ${
        extraContext
          ? `<section>
              <h2>Additional Context</h2>
              ${textToParagraphs(extraContext)}
            </section>`
          : ""
      }
    </main>`,
  );
}

function buildCoverLetterPrintHtml(
  job: JobResult,
  candidate: CandidateProfile,
  application: GeneratedApplication,
) {
  return buildDocumentShell(
    `${candidate.name} - Cover Letter`,
    `<main class="sheet cover-letter">
      <header class="header">
        <div>
          <p class="eyebrow">Cover Letter</p>
          <h1>${escapeHtml(candidate.name)}</h1>
          <p class="role-title">${escapeHtml(job.title)} • ${escapeHtml(job.company)}</p>
        </div>
        <div class="meta">
          ${candidate.email ? `<div>${escapeHtml(candidate.email)}</div>` : ""}
          ${candidate.location ? `<div>${escapeHtml(candidate.location)}</div>` : ""}
          <div>${escapeHtml(formatDate(job.publishedAt))}</div>
        </div>
      </header>
      <section>
        ${textToParagraphs(application.coverLetter)}
      </section>
      <section class="signature">
        <p>Best regards,</p>
        <p>${escapeHtml(candidate.name)}</p>
      </section>
    </main>`,
  );
}

function buildPackPrintHtml(job: JobResult, candidate: CandidateProfile, application: GeneratedApplication) {
  const cvBody = buildCvPrintHtml(job, candidate, application)
    .replace(/^<!doctype html>[\s\S]*?<body>/i, "")
    .replace(/<\/body>\s*<\/html>\s*$/i, "");
  const coverLetterBody = buildCoverLetterPrintHtml(job, candidate, application)
    .replace(/^<!doctype html>[\s\S]*?<body>/i, "")
    .replace(/<\/body>\s*<\/html>\s*$/i, "");

  return buildDocumentShell(
    `${candidate.name} - Application Pack`,
    `${cvBody}<div class="page-break"></div>${coverLetterBody}`,
  );
}

function openPrintPreview(title: string, html: string) {
  const printWindow = window.open("", "_blank", "noopener,noreferrer");
  if (!printWindow) return;
  printWindow.document.open();
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.onload = () => {
    printWindow.print();
  };
}

function profileFromBootstrap(
  profile: TrackerBootstrapResponse["candidateProfile"],
): CandidateProfile {
  if (!profile) {
    return defaultCandidate;
  }

  return {
    name: profile.name || defaultCandidate.name,
    email: profile.email || "",
    location: profile.location || defaultCandidate.location,
    targetRole: profile.targetRole || defaultCandidate.targetRole,
    rolePreference: profile.rolePreference || defaultCandidate.rolePreference,
    extraContext: profile.extraContext || "",
  };
}

function projectFactsFromBootstrap(projectFacts: TrackerBootstrapResponse["projectFacts"]): ProjectFact[] {
  return projectFacts || [];
}

function sourceConfigsFromBootstrap(sourceConfigs: TrackerBootstrapResponse["sourceConfigs"]): SourceConfig[] {
  return sourceConfigs || [];
}

function answerLibraryFromBootstrap(
  answerLibrary: TrackerBootstrapResponse["answerLibrary"],
): AnswerLibraryEntry[] {
  return answerLibrary || [];
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    await navigator.clipboard.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  }

  return (
    <button className="ghost-button" onClick={handleCopy} type="button">
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

type GroundedAnswerDemoSectionProps = {
  standalone?: boolean;
  documents: ContextDemoDocument[];
  question: string;
  result: ContextDemoResponse | null;
  error: string;
  running: boolean;
  onReset: () => void;
  onAddDocument: () => void;
  onRun: () => void;
  onQuestionChange: (value: string) => void;
  onUpdateDocument: (documentId: string, patch: Partial<ContextDemoDocument>) => void;
  onRemoveDocument: (documentId: string) => void;
};

function GroundedAnswerDemoSection({
  standalone = false,
  documents,
  question,
  result,
  error,
  running,
  onReset,
  onAddDocument,
  onRun,
  onQuestionChange,
  onUpdateDocument,
  onRemoveDocument,
}: GroundedAnswerDemoSectionProps) {
  return (
    <div className={standalone ? "grounded-demo-shell" : "facts-editor"}>
      <div className="section-head">
        <div>
          <p className="eyebrow">Grounded answer demo</p>
          <h2>Multi-document answer with evidence trace</h2>
          {standalone ? (
            <p className="lede demo-lede">
              A small product prototype for answering operational questions from source documents,
              showing which evidence was used and warning when required context is still missing.
            </p>
          ) : null}
        </div>
        <div className="action-row">
          <button className="ghost-button" onClick={onReset} type="button">
            Reset sample
          </button>
          <button className="ghost-button" onClick={onAddDocument} type="button">
            Add document
          </button>
          <button className="primary-button" onClick={onRun} disabled={running} type="button">
            {running ? "Running..." : "Run demo"}
          </button>
        </div>
      </div>

      {standalone ? (
        <div className="provider-row">
          <span className="chip accent">Grounded answers</span>
          <span className="chip">Evidence trace</span>
          <span className="chip">Missing-context warning</span>
          <span className="chip">Deterministic fallback</span>
        </div>
      ) : null}

      <div className="candidate-grid">
        <label className="wide">
          Question
          <input
            value={question}
            onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="Ask a question that should be answered from the source documents only."
          />
        </label>
      </div>

      <div className="facts-grid">
        {documents.map((document) => (
          <label key={document.id} className="fact-card">
            Document label
            <input
              value={document.label}
              onChange={(event) => onUpdateDocument(document.id, { label: event.target.value })}
              placeholder="Broker note"
            />
            Document text
            <textarea
              rows={6}
              value={document.text}
              onChange={(event) => onUpdateDocument(document.id, { text: event.target.value })}
              placeholder="Paste the source text for this document."
            />
            <button className="ghost-button" onClick={() => onRemoveDocument(document.id)} type="button">
              Remove
            </button>
          </label>
        ))}
      </div>

      {error ? <p className="error-text">{error}</p> : null}

      {result ? (
        <div className="output-grid context-demo-output">
          <section className="output-card">
            <div className="output-head">
              <h3>Answer</h3>
            </div>
            <div className="provider-row">
              <span className={`chip ${result.completeness === "grounded" ? "accent" : ""}`}>
                {result.completeness.replace(/_/g, " ")}
              </span>
              <span className="chip">
                {result.generationMeta.strategy === "llm"
                  ? `${result.generationMeta.providerName} / ${result.generationMeta.model}`
                  : "deterministic fallback"}
              </span>
            </div>
            <p>{result.answer}</p>
            {result.generationMeta.fallbackReason ? (
              <p className="subtle-note">Fallback reason: {result.generationMeta.fallbackReason}</p>
            ) : null}
          </section>

          <section className="output-card">
            <div className="output-head">
              <h3>Missing context</h3>
            </div>
            {result.missingInformation.length ? (
              <ul className="compact-list">
                {result.missingInformation.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p className="subtle-note">No explicit missing-information signals were detected.</p>
            )}
          </section>

          <section className="output-card span-two">
            <div className="output-head">
              <h3>Evidence trace</h3>
            </div>
            <div className="history-list">
              {result.citations.map((citation) => (
                <article key={`${citation.documentId}-${citation.excerpt}`} className="history-item">
                  <div>
                    <strong>{citation.label}</strong>
                    <p className="tracker-note-preview">{citation.excerpt}</p>
                  </div>
                  <span className="chip">Score {citation.score}</span>
                </article>
              ))}
            </div>
            {result.notes.length ? (
              <div className="note-stack">
                {result.notes.map((note) => (
                  <p key={note} className="subtle-note">
                    {note}
                  </p>
                ))}
              </div>
            ) : null}
          </section>
        </div>
      ) : null}
    </div>
  );
}

function DemoPage(props: GroundedAnswerDemoSectionProps) {
  return (
    <div className="page-shell demo-shell">
      <div className="bg-grid" />
      <header className="hero panel reveal">
        <div>
          <p className="eyebrow">Portfolio demo</p>
          <h1>Grounded multi-document answers with explicit evidence.</h1>
          <p className="lede">
            This surface isolates one product idea from the larger app: answer a question from
            source documents, show the evidence used, and flag when the available context is still
            incomplete.
          </p>
        </div>
        <div className="hero-stat-block">
          <div className="hero-stat">
            <span>Question answering mode</span>
            <strong>Grounded only</strong>
          </div>
          <div className="hero-stat">
            <span>Traceability</span>
            <strong>Source excerpts</strong>
          </div>
          <div className="hero-stat">
            <span>Risk control</span>
            <strong>Missing-context warning</strong>
          </div>
          <div className="hero-stat">
            <span>Back to full app</span>
            <strong>
              <a className="inline-link" href="/">
                Open tracker
              </a>
            </strong>
          </div>
        </div>
      </header>

      <main className="demo-workspace">
        <section className="panel reveal">
          <GroundedAnswerDemoSection {...props} standalone />
        </section>
      </main>
    </div>
  );
}

export default function App() {
  const [query, setQuery] = useState(defaultQuery);
  const [location, setLocation] = useState(defaultLocation);
  const [searchState, setSearchState] = useState<SearchResponse | null>(null);
  const [searchError, setSearchError] = useState("");
  const [searching, setSearching] = useState(false);
  const [manualIntake, setManualIntake] = useState(defaultManualIntake);
  const [manualIntakeError, setManualIntakeError] = useState("");
  const [manualIntakeNotes, setManualIntakeNotes] = useState<string[]>([]);
  const [manualIntakeLoading, setManualIntakeLoading] = useState(false);
  const [selectedJob, setSelectedJob] = useState<JobResult | null>(null);
  const [candidate, setCandidate] = useState(defaultCandidate);
  const [application, setApplication] = useState<GeneratedApplication | null>(null);
  const [generationError, setGenerationError] = useState("");
  const [generating, setGenerating] = useState(false);
  const [savedJobs, setSavedJobs] = useState<SavedJobRecord[]>([]);
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [projectFacts, setProjectFacts] = useState<ProjectFact[]>([]);
  const [sourceConfigs, setSourceConfigs] = useState<SourceConfig[]>([]);
  const [answerLibrary, setAnswerLibrary] = useState<AnswerLibraryEntry[]>([]);
  const [trackerError, setTrackerError] = useState("");
  const [trackerLoading, setTrackerLoading] = useState(true);
  const [trackerMessage, setTrackerMessage] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingFacts, setSavingFacts] = useState(false);
  const [savingSources, setSavingSources] = useState(false);
  const [savingAnswers, setSavingAnswers] = useState(false);
  const [savingJob, setSavingJob] = useState(false);
  const [savingMeta, setSavingMeta] = useState(false);
  const [updatingStatusId, setUpdatingStatusId] = useState("");
  const [savingReview, setSavingReview] = useState(false);
  const [applicationNotes, setApplicationNotes] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [reviewNotes, setReviewNotes] = useState("");
  const [minRelevanceScore, setMinRelevanceScore] = useState(1);
  const [hideSeniorResults, setHideSeniorResults] = useState(false);
  const [applicationStatusFilter, setApplicationStatusFilter] = useState<"all" | ApplicationStatus>("all");
  const [trackerSearch, setTrackerSearch] = useState("");
  const [onlyFollowUpDue, setOnlyFollowUpDue] = useState(false);
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [screeningQuestion, setScreeningQuestion] = useState("");
  const [screeningAnswer, setScreeningAnswer] = useState("");
  const [screeningAnswerNotes, setScreeningAnswerNotes] = useState<string[]>([]);
  const [screeningAnswerMeta, setScreeningAnswerMeta] = useState<GeneratedApplication["generationMeta"] | null>(null);
  const [generatingScreeningAnswer, setGeneratingScreeningAnswer] = useState(false);
  const [contextDemoDocuments, setContextDemoDocuments] =
    useState<ContextDemoDocument[]>(defaultContextDemoDocuments);
  const [contextDemoQuestion, setContextDemoQuestion] = useState(defaultContextDemoQuestion);
  const [contextDemoResult, setContextDemoResult] = useState<ContextDemoResponse | null>(null);
  const [contextDemoError, setContextDemoError] = useState("");
  const [runningContextDemo, setRunningContextDemo] = useState(false);
  const [applyPlan, setApplyPlan] = useState<ApplyPlanResponse | null>(null);
  const [generatingApplyPlan, setGeneratingApplyPlan] = useState(false);

  useEffect(() => {
    void initialize();
  }, []);

  async function initialize() {
    setTrackerLoading(true);
    setSearchError("");
    setTrackerError("");

    try {
      const [tracker, searchResult] = await Promise.all([
        loadTrackerBootstrap(),
        searchJobs(defaultQuery, defaultLocation),
      ]);
      setSavedJobs(tracker.savedJobs);
      setApplications(tracker.applications);
      setCandidate(profileFromBootstrap(tracker.candidateProfile));
      setProjectFacts(projectFactsFromBootstrap(tracker.projectFacts));
      setSourceConfigs(sourceConfigsFromBootstrap(tracker.sourceConfigs));
      setAnswerLibrary(answerLibraryFromBootstrap(tracker.answerLibrary));
      setSearchState(searchResult);
      setSelectedJob(searchResult.results[0] ?? null);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Initialization failed";
      setTrackerError(message);
      setSearchError(message);
    } finally {
      setTrackerLoading(false);
    }
  }

  async function refreshTracker(syncCandidate = false) {
    const tracker = await loadTrackerBootstrap();
    setSavedJobs(tracker.savedJobs);
    setApplications(tracker.applications);
    setProjectFacts(projectFactsFromBootstrap(tracker.projectFacts));
    setSourceConfigs(sourceConfigsFromBootstrap(tracker.sourceConfigs));
    setAnswerLibrary(answerLibraryFromBootstrap(tracker.answerLibrary));
    if (syncCandidate && tracker.candidateProfile) {
      setCandidate(profileFromBootstrap(tracker.candidateProfile));
    }
  }

  async function handleSearch() {
    setSearching(true);
    setSearchError("");
    try {
      const result = await searchJobs(query, location);
      setSearchState(result);
      setSelectedJob((current) => {
        if (current && result.results.some((job) => job.id === current.id)) {
          return current;
        }
        return result.results[0] ?? null;
      });
      setApplication(null);
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Search failed");
    } finally {
      setSearching(false);
    }
  }

  async function handleSaveProfile() {
    setSavingProfile(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await saveCandidateProfile(candidate);
      setTrackerMessage("Profile saved to the local tracker.");
      await refreshTracker(false);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Profile save failed");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveProjectFacts() {
    setSavingFacts(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await saveProjectFacts(projectFacts);
      setTrackerMessage("Project facts saved to the local tracker.");
      await refreshTracker(false);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Project facts save failed");
    } finally {
      setSavingFacts(false);
    }
  }

  async function handleSaveSourceConfigs() {
    setSavingSources(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await saveSourceConfigs(sourceConfigs);
      setTrackerMessage("Source configuration saved.");
      await refreshTracker(false);
      const refreshedSearch = await searchJobs(query, location);
      setSearchState(refreshedSearch);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Source config save failed");
    } finally {
      setSavingSources(false);
    }
  }

  async function handleSaveAnswerLibrary() {
    setSavingAnswers(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await saveAnswerLibrary(answerLibrary);
      setTrackerMessage("Answer library saved.");
      await refreshTracker(false);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Answer library save failed");
    } finally {
      setSavingAnswers(false);
    }
  }

  async function handleSaveJob() {
    if (!selectedJob) return;

    setSavingJob(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await saveJob(selectedJob);
      setTrackerMessage("Listing saved to the tracker.");
      await refreshTracker(false);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Job save failed");
    } finally {
      setSavingJob(false);
    }
  }

  async function generateAndTrack(job: JobResult) {
    setGenerating(true);
    setGenerationError("");
    setTrackerError("");
    setTrackerMessage("");

    try {
      const result = await generateApplication(job, candidate, projectFacts);
      setApplication(result);
      await saveGeneratedApplication(job, candidate, result, "drafting");
      await refreshTracker(false);
      setTrackerMessage("Draft application pack generated and saved.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Generation failed";
      setGenerationError(message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleGenerate() {
    if (!selectedJob) return;
    await generateAndTrack(selectedJob);
  }

  async function handleManualIntake(autoGenerate = false) {
    setManualIntakeLoading(true);
    setManualIntakeError("");
    setManualIntakeNotes([]);
    setGenerationError("");
    setTrackerError("");
    setTrackerMessage("");

    try {
      const result = await parseManualJob(manualIntake);
      setSelectedJob(result.job);
      setApplication(null);
      setManualIntakeNotes(result.notes);
      setTrackerMessage(
        autoGenerate
          ? "Manual job parsed. Generating a tracked pack now."
          : "Manual job parsed and loaded into the selected role panel.",
      );

      if (autoGenerate) {
        await generateAndTrack(result.job);
      }
    } catch (error) {
      setManualIntakeError(error instanceof Error ? error.message : "Manual intake failed");
    } finally {
      setManualIntakeLoading(false);
    }
  }

  async function handleStatusChange(applicationId: string, status: ApplicationStatus) {
    setUpdatingStatusId(applicationId);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await updateApplicationStatus(applicationId, status);
      await refreshTracker(false);
      setTrackerMessage(`Application status updated to ${statusLabel(status)}.`);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Status update failed");
    } finally {
      setUpdatingStatusId("");
    }
  }

  async function handleSaveApplicationMeta() {
    if (!selectedTrackedApplication) return;

    setSavingMeta(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await updateApplicationMeta(
        selectedTrackedApplication.id,
        applicationNotes,
        followUpAt || null,
      );
      await refreshTracker(false);
      setTrackerMessage("Application notes and follow-up date saved.");
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Application metadata save failed");
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleSaveApplicationReview(
    reviewState: ApplicationReviewState,
    nextReviewNotes = reviewNotes,
  ) {
    if (!selectedTrackedApplication) return;

    setSavingReview(true);
    setTrackerError("");
    setTrackerMessage("");

    try {
      await updateApplicationReview(selectedTrackedApplication.id, reviewState, nextReviewNotes);
      await refreshTracker(false);
      setTrackerMessage(`Review state updated to ${reviewStateLabel(reviewState)}.`);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Review update failed");
    } finally {
      setSavingReview(false);
    }
  }

  async function handleGenerateScreeningAnswer() {
    if (!selectedJob || !application || !screeningQuestion.trim()) return;

    setGeneratingScreeningAnswer(true);
    setTrackerError("");
    setGenerationError("");

    try {
      const result = await generateScreeningAnswer(
        screeningQuestion,
        selectedJob,
        candidate,
        application,
        answerLibrary,
      );
      setScreeningAnswer(result.answer);
      setScreeningAnswerNotes(result.notes);
      setScreeningAnswerMeta(result.generationMeta);
    } catch (error) {
      setTrackerError(
        error instanceof Error ? error.message : "Screening answer generation failed",
      );
    } finally {
      setGeneratingScreeningAnswer(false);
    }
  }

  async function handleRunContextDemo() {
    if (!contextDemoQuestion.trim()) return;

    setRunningContextDemo(true);
    setContextDemoError("");

    try {
      const result = await runContextDemo(
        contextDemoQuestion,
        contextDemoDocuments.filter((document) => document.label.trim() || document.text.trim()),
      );
      setContextDemoResult(result);
    } catch (error) {
      setContextDemoError(error instanceof Error ? error.message : "Context demo failed");
    } finally {
      setRunningContextDemo(false);
    }
  }

  async function handleGenerateApplyPlan() {
    if (!selectedJob || !application) return;

    setGeneratingApplyPlan(true);
    setTrackerError("");

    try {
      const result = await generateApplyPlan(
        selectedJob,
        candidate,
        application,
        answerLibrary,
        selectedTrackedApplication?.reviewState || "needs_review",
      );
      setApplyPlan(result);
    } catch (error) {
      setTrackerError(error instanceof Error ? error.message : "Apply plan generation failed");
    } finally {
      setGeneratingApplyPlan(false);
    }
  }

  function handleSaveScreeningAnswerToLibrary() {
    if (!screeningQuestion.trim() || !screeningAnswer.trim()) return;

    const inferredTags = Array.from(
      new Set(
        normalizeTagsForAnswerLibrary([selectedJob?.company || "", selectedJob?.title || "", screeningQuestion].join(" ")),
      ),
    ).slice(0, 8);

    setAnswerLibrary((current) => [
      {
        id: `answer-${Date.now()}`,
        question: screeningQuestion.trim(),
        answer: screeningAnswer.trim(),
        tags: inferredTags,
      },
      ...current,
    ]);
    setTrackerMessage("Generated screening answer added locally. Save the answer library to persist it.");
  }

  function handleExportCurrent(format: "md" | "txt") {
    if (!selectedJob || !application) return;
    const base = `${safeSlug(selectedJob.company)}-${safeSlug(selectedJob.title)}-application`;
    if (format === "md") {
      downloadTextFile(`${base}.md`, buildApplicationMarkdown(selectedJob, application), "text/markdown;charset=utf-8");
      return;
    }
    downloadTextFile(`${base}.txt`, buildApplicationText(selectedJob, application));
  }

  function handlePrintCurrent(format: "cv" | "cover_letter" | "pack") {
    if (!selectedJob || !application) return;
    const document =
      format === "cv"
        ? buildCvPrintHtml(selectedJob, candidate, application)
        : format === "cover_letter"
          ? buildCoverLetterPrintHtml(selectedJob, candidate, application)
          : buildPackPrintHtml(selectedJob, candidate, application);
    openPrintPreview(`${candidate.name} ${format}`, document);
  }

  function handleExportVersion(record: ApplicationRecord, versionId: string, format: "md" | "txt") {
    const version = record.documentVersions.find((entry) => entry.id === versionId);
    if (!version) return;
    const base = `${safeSlug(record.job.company)}-${safeSlug(record.job.title)}-${safeSlug(version.label)}`;
    if (format === "md") {
      downloadTextFile(
        `${base}.md`,
        buildApplicationMarkdown(record.job, version.generatedApplication),
        "text/markdown;charset=utf-8",
      );
      return;
    }
    downloadTextFile(`${base}.txt`, buildApplicationText(record.job, version.generatedApplication));
  }

  function handlePrintVersion(
    record: ApplicationRecord,
    versionId: string,
    format: "cv" | "cover_letter" | "pack",
  ) {
    const version = record.documentVersions.find((entry) => entry.id === versionId);
    if (!version) return;
    const document =
      format === "cv"
        ? buildCvPrintHtml(record.job, version.candidateSnapshot, version.generatedApplication)
        : format === "cover_letter"
          ? buildCoverLetterPrintHtml(record.job, version.candidateSnapshot, version.generatedApplication)
          : buildPackPrintHtml(record.job, version.candidateSnapshot, version.generatedApplication);
    openPrintPreview(`${version.candidateSnapshot.name} ${format}`, document);
  }

  function loadSavedJob(job: JobResult) {
    setSelectedJob(job);
    const existingApplication = applicationByJobId.get(job.id);
    if (existingApplication) {
      setApplication(existingApplication.generatedApplication);
      setCandidate(existingApplication.candidateSnapshot);
    } else {
      setApplication(null);
    }
  }

  function loadTrackedApplication(record: ApplicationRecord) {
    setSelectedJob(record.job);
    setApplication(record.generatedApplication);
    setCandidate(record.candidateSnapshot);
  }

  function loadHistoricalVersion(record: ApplicationRecord, versionId: string) {
    const version = record.documentVersions.find((entry) => entry.id === versionId);
    if (!version) return;
    setSelectedJob(record.job);
    setApplication(version.generatedApplication);
    setCandidate(version.candidateSnapshot);
    setTrackerMessage(`Loaded ${version.label} from ${formatDate(version.createdAt)}.`);
  }

  const selectedDescription = useMemo(() => {
    if (!selectedJob) return "";
    return selectedJob.description.replace(/\s+/g, " ").trim();
  }, [selectedJob]);

  const savedJobIds = useMemo(() => new Set(savedJobs.map((entry) => entry.job.id)), [savedJobs]);
  const applicationByJobId = useMemo(
    () => new Map(applications.map((entry) => [entry.job.id, entry])),
    [applications],
  );
  const selectedTrackedApplication = useMemo(
    () => (selectedJob ? applicationByJobId.get(selectedJob.id) ?? null : null),
    [applicationByJobId, selectedJob],
  );
  const filteredSearchResults = useMemo(() => {
    const results = searchState?.results || [];
    return results.filter((job) => {
      const score = job.relevanceScore || 0;
      if (score < minRelevanceScore) return false;
      if (hideSeniorResults && jobReadsSenior(job)) return false;
      return true;
    });
  }, [hideSeniorResults, minRelevanceScore, searchState?.results]);
  const trackerSearchText = trackerSearch.trim().toLowerCase();
  const filteredApplications = useMemo(() => {
    const now = new Date().toISOString().slice(0, 10);
    return applications.filter((record) => {
      if (applicationStatusFilter !== "all" && record.status !== applicationStatusFilter) {
        return false;
      }
      if (onlyNeedsReview && record.reviewState !== "needs_review") {
        return false;
      }
      if (onlyFollowUpDue && (!record.followUpAt || record.followUpAt > now)) {
        return false;
      }
      if (!trackerSearchText) return true;
      const haystack = [
        record.job.title,
        record.job.company,
        record.job.location,
        record.notes,
        record.generatedApplication.cvSummary,
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(trackerSearchText);
    });
  }, [applicationStatusFilter, applications, onlyFollowUpDue, onlyNeedsReview, trackerSearchText]);
  const savedJobsWithoutApplication = useMemo(
    () =>
      savedJobs.filter((entry) => {
        if (applicationByJobId.has(entry.job.id)) return false;
        if (!trackerSearchText) return true;
        const haystack = [entry.job.title, entry.job.company, entry.job.location].join(" ").toLowerCase();
        return haystack.includes(trackerSearchText);
      }),
    [applicationByJobId, savedJobs, trackerSearchText],
  );
  const trackerStats = useMemo(
    () => ({
      saved: savedJobs.length,
      drafting: applications.filter((entry) => entry.status === "drafting").length,
      applied: applications.filter((entry) => entry.status === "applied").length,
      needsReview: applications.filter((entry) => entry.reviewState === "needs_review").length,
      active:
        applications.filter((entry) => !["rejected", "archived", "offer"].includes(entry.status)).length,
    }),
    [applications, savedJobs],
  );

  useEffect(() => {
    if (!selectedTrackedApplication) {
      setApplicationNotes("");
      setFollowUpAt("");
      setReviewNotes("");
      return;
    }

    setApplicationNotes(selectedTrackedApplication.notes || "");
    setFollowUpAt(selectedTrackedApplication.followUpAt || "");
    setReviewNotes(selectedTrackedApplication.reviewNotes || "");
  }, [selectedTrackedApplication]);

  useEffect(() => {
    setScreeningQuestion("");
    setScreeningAnswer("");
    setScreeningAnswerNotes([]);
    setScreeningAnswerMeta(null);
    setApplyPlan(null);
  }, [selectedJob?.id, application?.coverLetter]);

  const isDemoSurface =
    typeof window !== "undefined" && /^\/demo\/?$/.test(window.location.pathname);

  function resetContextDemo() {
    setContextDemoDocuments(defaultContextDemoDocuments);
    setContextDemoQuestion(defaultContextDemoQuestion);
    setContextDemoResult(null);
    setContextDemoError("");
  }

  function addContextDemoDocument() {
    setContextDemoDocuments((current) => [
      ...current,
      {
        id: `context-doc-${Date.now()}`,
        label: "",
        text: "",
      },
    ]);
  }

  function updateContextDemoDocument(documentId: string, patch: Partial<ContextDemoDocument>) {
    setContextDemoDocuments((current) =>
      current.map((entry) => (entry.id === documentId ? { ...entry, ...patch } : entry)),
    );
    setContextDemoResult(null);
  }

  function removeContextDemoDocument(documentId: string) {
    setContextDemoDocuments((current) =>
      current.length > 1 ? current.filter((entry) => entry.id !== documentId) : current,
    );
    setContextDemoResult(null);
  }

  if (isDemoSurface) {
    return (
      <DemoPage
        documents={contextDemoDocuments}
        question={contextDemoQuestion}
        result={contextDemoResult}
        error={contextDemoError}
        running={runningContextDemo}
        onReset={resetContextDemo}
        onAddDocument={addContextDemoDocument}
        onRun={() => void handleRunContextDemo()}
        onQuestionChange={(value) => {
          setContextDemoQuestion(value);
          setContextDemoResult(null);
        }}
        onUpdateDocument={updateContextDemoDocument}
        onRemoveDocument={removeContextDemoDocument}
      />
    );
  }

  return (
    <div className="page-shell">
      <div className="bg-grid" />
      <header className="hero panel reveal">
        <div>
          <p className="eyebrow">Litigma-led job search</p>
          <h1>Search roles, save listings, and track real applications in one place.</h1>
          <p className="lede">
            The tracker now keeps your search pipeline, saved jobs, application drafts, reusable
            project facts, follow-up dates, and document history in one place without training a
            custom model.
          </p>
          <div className="action-row hero-actions">
            <a className="link-button" href="/demo">
              Open grounded demo
            </a>
          </div>
        </div>
        <div className="hero-stat-block">
          <div className="hero-stat">
            <span>Saved jobs</span>
            <strong>{trackerStats.saved}</strong>
          </div>
          <div className="hero-stat">
            <span>Draft packs</span>
            <strong>{trackerStats.drafting}</strong>
          </div>
          <div className="hero-stat">
            <span>Applied</span>
            <strong>{trackerStats.applied}</strong>
          </div>
          <div className="hero-stat">
            <span>Needs review</span>
            <strong>{trackerStats.needsReview}</strong>
          </div>
          <div className="hero-stat">
            <span>Generator</span>
            <strong>
              {searchState?.providerStatus.llm === "enabled"
                ? "AlexAI LLM"
                : "Litigma-grounded fallback"}
            </strong>
          </div>
        </div>
      </header>

      <main className="workspace">
        <section className="panel search-panel reveal">
          <div className="section-head">
            <div>
              <p className="eyebrow">1. Search jobs</p>
              <h2>Find roles worth targeting</h2>
            </div>
            <button className="primary-button" onClick={handleSearch} disabled={searching} type="button">
              {searching ? "Searching..." : "Search"}
            </button>
          </div>

          <div className="search-form">
            <label>
              Role keywords
              <input value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            <label>
              Location
              <input value={location} onChange={(event) => setLocation(event.target.value)} />
            </label>
          </div>

          <div className="facts-editor">
            <div className="section-head">
              <div>
                <p className="eyebrow">Manual intake</p>
                <h2>Paste a listing that search missed</h2>
              </div>
              <div className="action-row">
                <button
                  className="ghost-button"
                  onClick={() => void handleManualIntake(false)}
                  disabled={manualIntakeLoading}
                  type="button"
                >
                  {manualIntakeLoading ? "Parsing..." : "Parse job"}
                </button>
                <button
                  className="primary-button"
                  onClick={() => void handleManualIntake(true)}
                  disabled={manualIntakeLoading}
                  type="button"
                >
                  {manualIntakeLoading ? "Working..." : "Parse + generate pack"}
                </button>
              </div>
            </div>

            <div className="candidate-grid">
              <label className="wide">
                Job URL
                <input
                  value={manualIntake.url}
                  onChange={(event) =>
                    setManualIntake((current) => ({ ...current, url: event.target.value }))
                  }
                  placeholder="https://jobs.example.com/role"
                />
              </label>
              <label>
                Override title
                <input
                  value={manualIntake.title}
                  onChange={(event) =>
                    setManualIntake((current) => ({ ...current, title: event.target.value }))
                  }
                  placeholder="Optional"
                />
              </label>
              <label>
                Override company
                <input
                  value={manualIntake.company}
                  onChange={(event) =>
                    setManualIntake((current) => ({ ...current, company: event.target.value }))
                  }
                  placeholder="Optional"
                />
              </label>
              <label>
                Override location
                <input
                  value={manualIntake.location}
                  onChange={(event) =>
                    setManualIntake((current) => ({ ...current, location: event.target.value }))
                  }
                  placeholder="Optional"
                />
              </label>
              <label className="wide">
                Pasted job text
                <textarea
                  rows={8}
                  value={manualIntake.pastedText}
                  onChange={(event) =>
                    setManualIntake((current) => ({ ...current, pastedText: event.target.value }))
                  }
                  placeholder="Paste the job description or useful sections here. Use this when the role is from a manual search, a blocked job board, or a page the search feeds do not catch."
                />
              </label>
            </div>

            {manualIntakeError ? <p className="error-text">{manualIntakeError}</p> : null}
            {manualIntakeNotes.length ? (
              <div className="note-stack">
                {manualIntakeNotes.map((note) => (
                  <p key={note} className="subtle-note">
                    {note}
                  </p>
                ))}
              </div>
            ) : null}
          </div>

          <div className="filter-row">
            <label>
              Min relevance
              <select
                value={String(minRelevanceScore)}
                onChange={(event) => setMinRelevanceScore(Number(event.target.value))}
              >
                <option value="0">Show all</option>
                <option value="5">5+</option>
                <option value="10">10+</option>
                <option value="15">15+</option>
              </select>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={hideSeniorResults}
                onChange={(event) => setHideSeniorResults(event.target.checked)}
              />
              Hide obvious senior/staff roles
            </label>
          </div>

          {searchState && (
            <div className="provider-row">
              <span className="chip">Remotive: {searchState.providerStatus.remotive}</span>
              <span className="chip">Adzuna: {searchState.providerStatus.adzuna}</span>
              <span className="chip">ATS: {searchState.providerStatus.ats}</span>
              <span className="chip">LLM: {searchState.providerStatus.llm}</span>
            </div>
          )}

          {searchError ? <p className="error-text">{searchError}</p> : null}

          <div className="job-results">
            {filteredSearchResults.length ? (
              filteredSearchResults.map((job) => {
                const trackedApplication = applicationByJobId.get(job.id);

                return (
                  <article
                    key={job.id}
                    className={`job-card ${selectedJob?.id === job.id ? "selected" : ""}`}
                  >
                    <button
                      className="job-select"
                      type="button"
                      onClick={() => {
                        setSelectedJob(job);
                        setApplication(trackedApplication?.generatedApplication ?? null);
                      }}
                    >
                      <div className="job-card-top">
                        <div>
                          <h3>{job.title}</h3>
                          <p>{job.company}</p>
                        </div>
                        <div className="job-card-tags">
                          {savedJobIds.has(job.id) ? <span className="chip">Saved</span> : null}
                          {trackedApplication ? (
                            <span className={`status-pill ${trackedApplication.status}`}>
                              {statusLabel(trackedApplication.status)}
                            </span>
                          ) : null}
                          <span className="chip accent">{job.sourceLabel}</span>
                        </div>
                      </div>
                      <div className="job-meta">
                        <span>{job.location}</span>
                        <span>{job.jobType || "Type not listed"}</span>
                        <span>{formatDate(job.publishedAt)}</span>
                        <span>Score {job.relevanceScore || 0}</span>
                      </div>
                      {job.salary ? <p className="salary-line">{job.salary}</p> : null}
                      <p className="job-preview">{job.description.slice(0, 220)}...</p>
                    </button>
                  </article>
                );
              })
            ) : (
              <div className="empty-state">
                <p>No results match the current filters. Lower the score threshold or include senior roles.</p>
              </div>
            )}
          </div>

          {searchState?.notes.length ? (
            <div className="note-stack">
              {searchState.notes.map((note) => (
                <p key={note} className="subtle-note">
                  {note}
                </p>
              ))}
            </div>
          ) : null}
        </section>

        <section className="panel builder-panel reveal">
          <div className="section-head">
            <div>
              <p className="eyebrow">2. Tailor the application</p>
              <h2>Generate and track the application pack</h2>
            </div>
            <div className="action-row">
              <button
                className="ghost-button"
                onClick={handleSaveProfile}
                disabled={savingProfile}
                type="button"
              >
                {savingProfile ? "Saving profile..." : "Save profile"}
              </button>
              <button
                className="primary-button"
                onClick={handleGenerate}
                disabled={!selectedJob || generating}
                type="button"
              >
                {generating ? "Generating..." : "Generate pack"}
              </button>
              {application && selectedJob ? (
                <>
                  <button className="ghost-button" onClick={() => handlePrintCurrent("cv")} type="button">
                    Print CV / PDF
                  </button>
                  <button
                    className="ghost-button"
                    onClick={() => handlePrintCurrent("cover_letter")}
                    type="button"
                  >
                    Print cover letter
                  </button>
                  <button className="ghost-button" onClick={() => handlePrintCurrent("pack")} type="button">
                    Print full pack
                  </button>
                  <button className="ghost-button" onClick={() => handleExportCurrent("md")} type="button">
                    Export .md
                  </button>
                  <button className="ghost-button" onClick={() => handleExportCurrent("txt")} type="button">
                    Export .txt
                  </button>
                </>
              ) : null}
            </div>
          </div>

          <div className="candidate-grid">
            <label>
              Name
              <input
                value={candidate.name}
                onChange={(event) => setCandidate((current) => ({ ...current, name: event.target.value }))}
              />
            </label>
            <label>
              Email
              <input
                value={candidate.email}
                onChange={(event) => setCandidate((current) => ({ ...current, email: event.target.value }))}
              />
            </label>
            <label>
              Location
              <input
                value={candidate.location}
                onChange={(event) =>
                  setCandidate((current) => ({ ...current, location: event.target.value }))
                }
              />
            </label>
            <label>
              Role preference
              <select
                value={candidate.rolePreference}
                onChange={(event) =>
                  setCandidate((current) => ({
                    ...current,
                    rolePreference: event.target.value as CandidateProfile["rolePreference"],
                  }))
                }
              >
                <option value="frontend">Frontend</option>
                <option value="backend">Backend</option>
                <option value="full_stack">Full-stack</option>
                <option value="ai_tooling">AI tooling</option>
                <option value="platform">Platform</option>
              </select>
            </label>
            <label>
              Target role
              <input
                value={candidate.targetRole}
                onChange={(event) =>
                  setCandidate((current) => ({ ...current, targetRole: event.target.value }))
                }
              />
            </label>
            <label className="wide">
              Extra context
              <textarea
                rows={4}
                value={candidate.extraContext}
                onChange={(event) =>
                  setCandidate((current) => ({ ...current, extraContext: event.target.value }))
                }
                placeholder="Add work authorization, language skills, salary constraints, or anything you want reflected."
              />
            </label>
          </div>

          <div className="facts-editor">
            <div className="section-head">
              <div>
                <p className="eyebrow">Reusable facts</p>
                <h2>Master profile and project evidence</h2>
              </div>
              <button
                className="ghost-button"
                onClick={handleSaveProjectFacts}
                disabled={savingFacts}
                type="button"
              >
                {savingFacts ? "Saving facts..." : "Save facts"}
              </button>
            </div>

            <div className="facts-grid">
              {projectFacts.map((fact) => (
                <label key={fact.id} className="fact-card">
                  {fact.title}
                  <textarea
                    rows={5}
                    value={fact.content}
                    onChange={(event) =>
                      setProjectFacts((current) =>
                        current.map((entry) =>
                          entry.id === fact.id ? { ...entry, content: event.target.value } : entry,
                        ),
                      )
                    }
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="facts-editor">
            <div className="section-head">
              <div>
                <p className="eyebrow">Search sources</p>
                <h2>ATS board toggles</h2>
              </div>
              <button
                className="ghost-button"
                onClick={handleSaveSourceConfigs}
                disabled={savingSources}
                type="button"
              >
                {savingSources ? "Saving sources..." : "Save sources"}
              </button>
            </div>

            <div className="facts-grid">
              {sourceConfigs.map((source) => (
                <label key={source.id} className="fact-card">
                  <span>{source.label}</span>
                  <span className="subtle-note">
                    {source.type} • {source.boardToken}
                  </span>
                  <span className="checkbox-row">
                    <input
                      type="checkbox"
                      checked={source.enabled}
                      onChange={(event) =>
                        setSourceConfigs((current) =>
                          current.map((entry) =>
                            entry.id === source.id ? { ...entry, enabled: event.target.checked } : entry,
                          ),
                        )
                      }
                    />
                    Enabled
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="facts-editor">
            <div className="section-head">
              <div>
                <p className="eyebrow">Answer library</p>
                <h2>Reusable screening answers</h2>
              </div>
              <div className="action-row">
                <button
                  className="ghost-button"
                  onClick={() =>
                    setAnswerLibrary((current) => [
                      {
                        id: `answer-${Date.now()}`,
                        question: "",
                        answer: "",
                        tags: [],
                      },
                      ...current,
                    ])
                  }
                  type="button"
                >
                  Add answer
                </button>
                <button
                  className="ghost-button"
                  onClick={handleSaveAnswerLibrary}
                  disabled={savingAnswers}
                  type="button"
                >
                  {savingAnswers ? "Saving answers..." : "Save answers"}
                </button>
              </div>
            </div>

            <div className="facts-grid">
              {answerLibrary.length ? (
                answerLibrary.map((entry) => (
                  <label key={entry.id} className="fact-card">
                    Question
                    <input
                      value={entry.question}
                      onChange={(event) =>
                        setAnswerLibrary((current) =>
                          current.map((item) =>
                            item.id === entry.id ? { ...item, question: event.target.value } : item,
                          ),
                        )
                      }
                    />
                    Answer
                    <textarea
                      rows={5}
                      value={entry.answer}
                      onChange={(event) =>
                        setAnswerLibrary((current) =>
                          current.map((item) =>
                            item.id === entry.id ? { ...item, answer: event.target.value } : item,
                          ),
                        )
                      }
                    />
                    Tags
                    <input
                      value={entry.tags.join(", ")}
                      onChange={(event) =>
                        setAnswerLibrary((current) =>
                          current.map((item) =>
                            item.id === entry.id
                              ? {
                                  ...item,
                                  tags: event.target.value
                                    .split(",")
                                    .map((tag) => tag.trim())
                                    .filter(Boolean),
                                }
                              : item,
                          ),
                        )
                      }
                      placeholder="salary, visa, why-us"
                    />
                    <button
                      className="ghost-button"
                      onClick={() =>
                        setAnswerLibrary((current) => current.filter((item) => item.id !== entry.id))
                      }
                      type="button"
                    >
                      Remove
                    </button>
                  </label>
                ))
              ) : (
                <div className="empty-state">
                  <p>No saved answers yet. Add the screening answers you keep reusing.</p>
                </div>
              )}
            </div>
          </div>

          <GroundedAnswerDemoSection
            documents={contextDemoDocuments}
            question={contextDemoQuestion}
            result={contextDemoResult}
            error={contextDemoError}
            running={runningContextDemo}
            onReset={resetContextDemo}
            onAddDocument={addContextDemoDocument}
            onRun={() => void handleRunContextDemo()}
            onQuestionChange={(value) => {
              setContextDemoQuestion(value);
              setContextDemoResult(null);
            }}
            onUpdateDocument={updateContextDemoDocument}
            onRemoveDocument={removeContextDemoDocument}
          />

          {selectedJob ? (
            <div className="selected-job">
              <div className="selected-job-head">
                <div>
                  <p className="eyebrow">Selected role</p>
                  <h3>{selectedJob.title}</h3>
                  <p>
                    {selectedJob.company} • {selectedJob.location}
                  </p>
                </div>
                <div className="action-row">
                  <button
                    className="ghost-button"
                    onClick={handleSaveJob}
                    disabled={savingJob}
                    type="button"
                  >
                    {savingJob ? "Saving..." : savedJobIds.has(selectedJob.id) ? "Saved" : "Save listing"}
                  </button>
                  {selectedJob.url && selectedJob.url !== "#manual-intake" ? (
                    <a className="link-button" href={selectedJob.url} rel="noreferrer" target="_blank">
                      Open listing
                    </a>
                  ) : null}
                </div>
              </div>
              <div className="provider-row">
                {savedJobIds.has(selectedJob.id) ? <span className="chip">Saved in tracker</span> : null}
                {selectedTrackedApplication ? (
                  <span className={`status-pill ${selectedTrackedApplication.status}`}>
                    {statusLabel(selectedTrackedApplication.status)}
                  </span>
                ) : null}
                {selectedTrackedApplication ? (
                  <span className={`chip ${selectedTrackedApplication.reviewState === "approved_to_apply" ? "accent" : ""}`}>
                    Review: {reviewStateLabel(selectedTrackedApplication.reviewState)}
                  </span>
                ) : null}
              </div>
              <p className="selected-description">{selectedDescription}</p>
              <p className="subtle-note">{selectedJob.sourceAttribution}</p>
            </div>
          ) : (
            <div className="empty-state">
              <p>Select a job result first.</p>
            </div>
          )}

          {generationError ? <p className="error-text">{generationError}</p> : null}
          {trackerError ? <p className="error-text">{trackerError}</p> : null}
          {trackerMessage ? <p className="success-text">{trackerMessage}</p> : null}

          {application ? (
            <div className="output-grid">
              <section className="output-card">
                <div className="output-head">
                  <h3>Fit assessment</h3>
                </div>
                <p className="subtle-note">
                  Generated via{" "}
                  {application.generationMeta.strategy === "llm"
                    ? `${application.generationMeta.providerName} / ${application.generationMeta.model}`
                    : "deterministic fallback"}
                </p>
                <p className={`decision-pill ${application.fitAssessment.decision}`}>
                  {application.fitAssessment.decision.replace("_", " ")}
                </p>
                <p>{application.fitAssessment.reason}</p>
                <p className="subtle-note">Detected role focus: {application.roleFocus.replace("_", " ")}</p>
                {selectedTrackedApplication ? (
                  <label className="status-control">
                    Application status
                    <select
                      value={selectedTrackedApplication.status}
                      disabled={updatingStatusId === selectedTrackedApplication.id}
                      onChange={(event) =>
                        void handleStatusChange(
                          selectedTrackedApplication.id,
                          event.target.value as ApplicationStatus,
                        )
                      }
                    >
                      {applicationStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                {application.generationMeta.fallbackReason ? (
                  <p className="subtle-note">Fallback reason: {application.generationMeta.fallbackReason}</p>
                ) : null}
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Tracker notes</h3>
                </div>
                {selectedTrackedApplication ? (
                  <>
                    <label className="status-control">
                      Follow-up date
                      <input
                        type="date"
                        value={followUpAt}
                        onChange={(event) => setFollowUpAt(event.target.value)}
                      />
                    </label>
                    <label className="status-control">
                      Notes
                      <textarea
                        rows={6}
                        value={applicationNotes}
                        onChange={(event) => setApplicationNotes(event.target.value)}
                        placeholder="Add recruiter names, submission notes, interview prep points, or next actions."
                      />
                    </label>
                    <button
                      className="ghost-button"
                      onClick={handleSaveApplicationMeta}
                      disabled={savingMeta}
                      type="button"
                    >
                      {savingMeta ? "Saving notes..." : "Save notes"}
                    </button>
                  </>
                ) : (
                  <p className="subtle-note">
                    Generate a tracked draft first. Notes and follow-up dates are stored per application.
                  </p>
                )}
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Review queue</h3>
                </div>
                {selectedTrackedApplication ? (
                  <>
                    <label className="status-control">
                      Review state
                      <select
                        value={selectedTrackedApplication.reviewState}
                        disabled={savingReview}
                        onChange={(event) =>
                          void handleSaveApplicationReview(
                            event.target.value as ApplicationReviewState,
                            reviewNotes,
                          )
                        }
                      >
                        {reviewStates.map((state) => (
                          <option key={state} value={state}>
                            {reviewStateLabel(state)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="status-control">
                      Review notes
                      <textarea
                        rows={5}
                        value={reviewNotes}
                        onChange={(event) => setReviewNotes(event.target.value)}
                        placeholder="What still needs checking before you submit?"
                      />
                    </label>
                    <button
                      className="ghost-button"
                      onClick={() =>
                        void handleSaveApplicationReview(
                          selectedTrackedApplication.reviewState,
                          reviewNotes,
                        )
                      }
                      disabled={savingReview}
                      type="button"
                    >
                      {savingReview ? "Saving review..." : "Save review"}
                    </button>
                  </>
                ) : (
                  <p className="subtle-note">
                    Generate a tracked draft first. Review state is stored per application.
                  </p>
                )}
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>CV summary</h3>
                  <CopyButton value={application.cvSummary} />
                </div>
                <p>{application.cvSummary}</p>
              </section>

              <section className="output-card span-two">
                <div className="output-head">
                  <h3>Lead project entry</h3>
                  <CopyButton
                    value={[
                      application.leadProjectEntry.title,
                      application.leadProjectEntry.subtitle,
                      application.leadProjectEntry.stack.join(", "),
                      ...application.leadProjectEntry.bullets.map((bullet) => `- ${bullet}`),
                    ].join("\n")}
                  />
                </div>
                <p className="stack-line">{application.leadProjectEntry.stack.join(" • ")}</p>
                <ul>
                  {application.leadProjectEntry.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              </section>

              <section className="output-card span-two">
                <div className="output-head">
                  <h3>Cover letter</h3>
                  <CopyButton value={application.coverLetter} />
                </div>
                <pre>{application.coverLetter}</pre>
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Recruiter note</h3>
                  <CopyButton value={application.shortMessage} />
                </div>
                <p>{application.shortMessage}</p>
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Keyword map</h3>
                </div>
                <ul>
                  {application.keywordMap.map((entry) => (
                    <li key={`${entry.keyword}-${entry.evidence}`}>
                      <strong>{entry.keyword}:</strong> {entry.evidence}
                    </li>
                  ))}
                </ul>
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Interview points</h3>
                </div>
                <ul>
                  {application.interviewTalkingPoints.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </section>

              <section className="output-card">
                <div className="output-head">
                  <h3>Gaps and questions</h3>
                </div>
                <ul>
                  {[...application.gaps, ...application.openQuestions].map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>

              <section className="output-card span-two">
                <div className="output-head">
                  <h3>Screening answer workbench</h3>
                </div>
                <label className="status-control">
                  Question
                  <textarea
                    rows={3}
                    value={screeningQuestion}
                    onChange={(event) => setScreeningQuestion(event.target.value)}
                    placeholder="Paste a screening question like 'Why this company?' or 'What are your salary expectations?'"
                  />
                </label>
                <div className="action-row">
                  <button
                    className="ghost-button"
                    onClick={() => void handleGenerateScreeningAnswer()}
                    disabled={!screeningQuestion.trim() || generatingScreeningAnswer}
                    type="button"
                  >
                    {generatingScreeningAnswer ? "Generating answer..." : "Generate answer"}
                  </button>
                  <button
                    className="ghost-button"
                    onClick={handleSaveScreeningAnswerToLibrary}
                    disabled={!screeningQuestion.trim() || !screeningAnswer.trim()}
                    type="button"
                  >
                    Save to answer library
                  </button>
                  {screeningAnswer ? <CopyButton value={screeningAnswer} /> : null}
                </div>
                {screeningAnswerMeta ? (
                  <p className="subtle-note">
                    Generated via{" "}
                    {screeningAnswerMeta.strategy === "llm"
                      ? `${screeningAnswerMeta.providerName} / ${screeningAnswerMeta.model}`
                      : "deterministic fallback"}
                  </p>
                ) : null}
                {screeningAnswerNotes.length ? (
                  <div className="note-stack">
                    {screeningAnswerNotes.map((note) => (
                      <p key={note} className="subtle-note">
                        {note}
                      </p>
                    ))}
                  </div>
                ) : null}
                {screeningAnswer ? <pre>{screeningAnswer}</pre> : null}
              </section>

              <section className="output-card span-two">
                <div className="output-head">
                  <h3>Assisted apply plan</h3>
                </div>
                <div className="action-row">
                  <button
                    className="ghost-button"
                    onClick={() => void handleGenerateApplyPlan()}
                    disabled={generatingApplyPlan}
                    type="button"
                  >
                    {generatingApplyPlan ? "Inspecting apply flow..." : "Generate apply plan"}
                  </button>
                </div>
                {applyPlan ? (
                  <>
                    <p className="subtle-note">
                      Adapter: {applyPlan.adapter} • Submit mode: {applyPlan.submitMode.replace("_", " ")}
                    </p>
                    <div className="provider-row">
                      {applyPlan.readinessChecks.map((check) => (
                        <span
                          key={check.label}
                          className={`chip ${check.status === "ready" ? "accent" : ""}`}
                          title={check.detail}
                        >
                          {check.label}: {check.status === "ready" ? "ready" : "needs attention"}
                        </span>
                      ))}
                    </div>
                    {applyPlan.notes.length ? (
                      <div className="note-stack">
                        {applyPlan.notes.map((note) => (
                          <p key={note} className="subtle-note">
                            {note}
                          </p>
                        ))}
                      </div>
                    ) : null}
                    <div className="output-grid">
                      <section className="output-card">
                        <div className="output-head">
                          <h3>Detected fields</h3>
                        </div>
                        <ul>
                          {applyPlan.detectedFields.map((field) => (
                            <li key={field}>{field}</li>
                          ))}
                        </ul>
                      </section>
                      <section className="output-card">
                        <div className="output-head">
                          <h3>Suggested answers</h3>
                        </div>
                        {applyPlan.suggestedAnswers.length ? (
                          <ul>
                            {applyPlan.suggestedAnswers.map((item) => (
                              <li key={`${item.question}-${item.answer.slice(0, 32)}`}>
                                <strong>{item.question}:</strong> {item.answer}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="subtle-note">No obvious reusable screening answers were inferred.</p>
                        )}
                      </section>
                    </div>
                    <div className="output-card" style={{ marginTop: "16px" }}>
                      <div className="output-head">
                        <h3>Next steps</h3>
                      </div>
                      <ul>
                        {applyPlan.nextSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : (
                  <p className="subtle-note">
                    Inspect the selected role before submitting. This checks readiness, identifies the likely ATS,
                    and pulls likely field labels from the live form when possible.
                  </p>
                )}
              </section>

              <section className="output-card span-two">
                <div className="output-head">
                  <h3>Document history</h3>
                </div>
                {selectedTrackedApplication?.documentVersions.length ? (
                  <div className="history-list">
                    {selectedTrackedApplication.documentVersions
                      .slice()
                      .reverse()
                      .map((version) => (
                        <div key={version.id} className="history-item">
                          <div>
                            <strong>{version.label}</strong>
                            <p className="subtle-note">
                              {formatDate(version.createdAt)} •{" "}
                              {version.generatedApplication.generationMeta.strategy === "llm"
                                ? `${version.generatedApplication.generationMeta.providerName} / ${version.generatedApplication.generationMeta.model}`
                                : "deterministic fallback"}
                            </p>
                          </div>
                          <div className="action-row">
                            <button
                              className="ghost-button"
                              onClick={() => loadHistoricalVersion(selectedTrackedApplication, version.id)}
                              type="button"
                            >
                              Load version
                            </button>
                            <button
                              className="ghost-button"
                              onClick={() => handleExportVersion(selectedTrackedApplication, version.id, "md")}
                              type="button"
                            >
                              Export .md
                            </button>
                            <button
                              className="ghost-button"
                              onClick={() => handlePrintVersion(selectedTrackedApplication, version.id, "pack")}
                              type="button"
                            >
                              Print / PDF
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <p className="subtle-note">Each regenerated pack will be kept as a new version here.</p>
                )}
              </section>
            </div>
          ) : (
            <div className="empty-state output-placeholder">
              <p>Generate the pack to see tailored CV and cover-letter output.</p>
            </div>
          )}
        </section>
      </main>

      <section className="panel tracker-panel reveal">
        <div className="section-head">
          <div>
            <p className="eyebrow">3. Track the pipeline</p>
            <h2>Keep saved listings and application drafts in one place</h2>
          </div>
          {trackerLoading ? <span className="chip">Loading tracker...</span> : null}
        </div>

        <div className="tracker-stats">
          <div className="tracker-stat-card">
            <span>Saved listings</span>
            <strong>{trackerStats.saved}</strong>
          </div>
          <div className="tracker-stat-card">
            <span>Drafting</span>
            <strong>{trackerStats.drafting}</strong>
          </div>
          <div className="tracker-stat-card">
            <span>Applied</span>
            <strong>{trackerStats.applied}</strong>
          </div>
          <div className="tracker-stat-card">
            <span>Needs review</span>
            <strong>{trackerStats.needsReview}</strong>
          </div>
          <div className="tracker-stat-card">
            <span>Active pipeline</span>
            <strong>{trackerStats.active}</strong>
          </div>
        </div>

        <div className="tracker-columns">
          <div className="tracker-column">
            <div className="section-head">
              <div>
                <p className="eyebrow">Applications</p>
                <h2>Tracked drafts and submissions</h2>
              </div>
            </div>

            <div className="tracker-filter-row">
              <label>
                Status filter
                <select
                  value={applicationStatusFilter}
                  onChange={(event) =>
                    setApplicationStatusFilter(event.target.value as "all" | ApplicationStatus)
                  }
                >
                  <option value="all">All statuses</option>
                  {applicationStatuses.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Search tracker
                <input
                  value={trackerSearch}
                  onChange={(event) => setTrackerSearch(event.target.value)}
                  placeholder="Company, role, notes"
                />
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={onlyFollowUpDue}
                  onChange={(event) => setOnlyFollowUpDue(event.target.checked)}
                />
                Only follow-ups due
              </label>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={onlyNeedsReview}
                  onChange={(event) => setOnlyNeedsReview(event.target.checked)}
                />
                Only needs review
              </label>
            </div>

            <div className="tracker-list">
              {filteredApplications.length ? (
                filteredApplications.map((record) => (
                  <article key={record.id} className="tracker-card">
                    <div className="tracker-card-head">
                      <div>
                        <h3>{record.job.title}</h3>
                        <p>
                          {record.job.company} • {record.job.location}
                        </p>
                      </div>
                      <div className="action-row">
                        <span className={`status-pill ${record.status}`}>{statusLabel(record.status)}</span>
                        <span className={`chip ${record.reviewState === "approved_to_apply" ? "accent" : ""}`}>
                          {reviewStateLabel(record.reviewState)}
                        </span>
                      </div>
                    </div>
                    <p className="subtle-note">Updated {formatDate(record.updatedAt)}</p>
                    {record.followUpAt ? (
                      <p className="subtle-note">Follow up: {formatDate(record.followUpAt)}</p>
                    ) : null}
                    {record.notes ? <p className="tracker-note-preview">{record.notes}</p> : null}
                    {record.reviewNotes ? (
                      <p className="tracker-note-preview">{record.reviewNotes}</p>
                    ) : null}
                    <div className="tracker-card-actions">
                      <button className="ghost-button" onClick={() => loadTrackedApplication(record)} type="button">
                        Load pack
                      </button>
                      <button
                        className="ghost-button"
                        onClick={() =>
                          handleExportVersion(
                            record,
                            record.documentVersions[record.documentVersions.length - 1]?.id || "",
                            "md",
                          )
                        }
                        type="button"
                      >
                        Export latest
                      </button>
                      {record.job.url && record.job.url !== "#manual-intake" ? (
                        <a className="link-button" href={record.job.url} rel="noreferrer" target="_blank">
                          Open
                        </a>
                      ) : null}
                    </div>
                    <label className="status-control">
                      Status
                      <select
                        value={record.status}
                        disabled={updatingStatusId === record.id}
                        onChange={(event) =>
                          void handleStatusChange(record.id, event.target.value as ApplicationStatus)
                        }
                      >
                        {applicationStatuses.map((status) => (
                          <option key={status} value={status}>
                            {statusLabel(status)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </article>
                ))
              ) : (
                <div className="empty-state">
                  <p>No tracked applications match the current filters.</p>
                </div>
              )}
            </div>
          </div>

          <div className="tracker-column">
            <div className="section-head">
              <div>
                <p className="eyebrow">Saved jobs</p>
                <h2>Listings you have not drafted yet</h2>
              </div>
            </div>

            <div className="tracker-list">
              {savedJobsWithoutApplication.length ? (
                savedJobsWithoutApplication.map((record) => (
                  <article key={record.id} className="tracker-card">
                    <div className="tracker-card-head">
                      <div>
                        <h3>{record.job.title}</h3>
                        <p>
                          {record.job.company} • {record.job.location}
                        </p>
                      </div>
                      <span className="chip">Saved</span>
                    </div>
                    <p className="subtle-note">Saved {formatDate(record.updatedAt)}</p>
                    <div className="tracker-card-actions">
                      <button className="ghost-button" onClick={() => loadSavedJob(record.job)} type="button">
                        Load listing
                      </button>
                      {record.job.url && record.job.url !== "#manual-intake" ? (
                        <a className="link-button" href={record.job.url} rel="noreferrer" target="_blank">
                          Open
                        </a>
                      ) : null}
                    </div>
                  </article>
                ))
              ) : (
                <div className="empty-state">
                  <p>Every saved listing already has a draft, or you have not saved any yet.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
