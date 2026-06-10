import fs from "node:fs";
import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import {
  getStorePath,
  getTrackerBootstrap,
  saveAnswerLibrary,
  saveApplication,
  saveCandidateProfile,
  saveJob,
  saveProjectFacts,
  saveSourceConfigs,
  updateApplicationMeta,
  updateApplicationReview,
  updateApplicationStatus,
} from "./store.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, "../dist");
const appDir = path.resolve(__dirname, "..");

dotenv.config({ path: path.join(appDir, ".env") });
dotenv.config({ path: path.join(appDir, ".env.local"), override: true });
if (process.env.ALEXAI_ENV_FILE && fs.existsSync(process.env.ALEXAI_ENV_FILE)) {
  dotenv.config({ path: process.env.ALEXAI_ENV_FILE });
}

const app = express();
const port = Number(process.env.PORT || 8787);
const adzunaEnabled = Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);
const adzunaCountry = (process.env.ADZUNA_COUNTRY || "de").toLowerCase();
const validApplicationStatuses = new Set([
  "saved",
  "drafting",
  "applied",
  "interview",
  "offer",
  "rejected",
  "archived",
]);

app.use(express.json({ limit: "1mb" }));

function readEnv(name) {
  const value = process.env[name];
  if (!value) return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function normalizeBaseUrl(baseUrl) {
  return baseUrl.replace(/\/+$/, "");
}

function resolveLlmEndpoint() {
  const providerNamesRaw = readEnv("LLM_PROVIDERS");
  if (providerNamesRaw) {
    const providerNames = providerNamesRaw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const providerName = readEnv("LLM_LARGE_AUTHORING_PROVIDER");
    const model = readEnv("LLM_LARGE_AUTHORING_MODEL");
    if (providerName && model && providerNames.includes(providerName)) {
      const upper = providerName.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
      const baseUrl = readEnv(`LLM_PROVIDER_${upper}_BASE_URL`);
      const apiKey = readEnv(`LLM_PROVIDER_${upper}_API_KEY`);
      if (baseUrl && apiKey) {
        return {
          enabled: true,
          providerName,
          model,
          baseUrl: normalizeBaseUrl(baseUrl),
          apiKey,
          configSource: "alexai_llm_role_config",
        };
      }
    }
  }

  const chatProvidersRaw = readEnv("CHAT_PROVIDERS");
  if (chatProvidersRaw) {
    const chatProviders = chatProvidersRaw
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const providerName = readEnv("CHAT_DEFAULT_PROVIDER") || chatProviders[0] || null;
    if (providerName) {
      const upper = providerName.toUpperCase().replace(/[^A-Z0-9]+/g, "_");
      const baseUrl = readEnv(`CHAT_PROVIDER_${upper}_BASE_URL`) || readEnv("CHAT_OAI_BASE_URL");
      const apiKey = readEnv(`CHAT_PROVIDER_${upper}_API_KEY`) || readEnv("CHAT_OAI_API_KEY");
      const model =
        readEnv(`CHAT_PROVIDER_${upper}_COMPLETION_MODEL`) || readEnv("CHAT_COMPLETION_MODEL");
      if (baseUrl && apiKey && model) {
        return {
          enabled: true,
          providerName,
          model,
          baseUrl: normalizeBaseUrl(baseUrl),
          apiKey,
          configSource: "alexai_chat_provider_config",
        };
      }
    }
  }

  const legacyBaseUrl = readEnv("CHAT_OAI_BASE_URL");
  const legacyApiKey = readEnv("CHAT_OAI_API_KEY");
  const legacyModel = readEnv("CHAT_COMPLETION_MODEL");
  if (legacyBaseUrl && legacyApiKey && legacyModel) {
    return {
      enabled: true,
      providerName: "legacy_chat_oai",
      model: legacyModel,
      baseUrl: normalizeBaseUrl(legacyBaseUrl),
      apiKey: legacyApiKey,
      configSource: "alexai_legacy_chat_oai",
    };
  }

  return {
    enabled: false,
    providerName: null,
    model: null,
    baseUrl: null,
    apiKey: null,
    configSource: "disabled",
  };
}

const authoringEndpoint = resolveLlmEndpoint();

const litigmaFacts = {
  title: "Litigma",
  subtitle: "GDPR-aware legal document workflow platform",
  stack: ["React", "TypeScript", "Rust", "Axum", "Postgres", "Docker"],
  evidenceByKeyword: {
    react: "React/Vite frontend for workflow-heavy case and document interfaces.",
    typescript: "TypeScript frontend work in the Litigma UI codebase.",
    javascript: "Frontend implementation work around the Litigma web UI and workflow interactions.",
    rust: "Rust backend and worker services in the Litigma repository.",
    axum: "Rust/Axum API service powering authenticated backend routes.",
    postgres: "Postgres-backed workflow state and async job tracking.",
    sql: "Postgres-backed state, queue data, and workflow persistence.",
    api: "Backend APIs and workflow endpoints built around the Rust service layer.",
    backend: "Rust/Axum backend plus async worker flows for document processing.",
    frontend: "React/Vite workflow UI and authenticated dashboard flows.",
    full_stack: "Cross-stack work across the Litigma frontend, backend, and workflow state.",
    "full-stack": "Cross-stack work across the Litigma frontend, backend, and workflow state.",
    ui: "Workflow-heavy product screens for complex document-processing tasks.",
    html: "Frontend product work in the Litigma web application.",
    auth: "Rauthy-backed login and role-based access patterns.",
    oauth: "OIDC-backed authentication through Rauthy.",
    ocr: "Document ingestion with OCR and extraction workflows.",
    llm: "Async LLM job processing tied to workflow state and queue handling.",
    ai: "AI-assisted document workflows grounded in structured processing pipelines.",
    docker: "Local Docker-based development and integration workflows.",
    metrics: "Health and metrics endpoints plus monitoring-related work.",
    monitoring: "Metrics exposure and observability-oriented tooling.",
    queue: "Async worker and queue-driven processing for workflow tasks.",
    worker: "Background worker processing for OCR, extraction, and LLM jobs.",
    document: "Document ingestion, extraction, anonymisation, and workflow pipelines.",
    security: "GDPR-aware handling plus auth and access control constraints.",
  },
  bullets: {
    frontend: [
      "Built user-facing workflow and case-management features in a React/Vite application for complex document-processing tasks.",
      "Worked on authenticated dashboard flows and UI states for workflow-driven features and review/apply-style interactions.",
      "Helped translate complex legal and document workflows into product screens that expose results clearly and keep processing state understandable.",
      "Worked closely with backend APIs and workflow state so frontend features stayed grounded in real system behavior.",
    ],
    backend: [
      "Built or extended Rust/Axum APIs and async worker flows for document processing, workflow execution, and job tracking.",
      "Worked with Postgres-backed state and queue-driven processing to support OCR, extraction, and LLM-assisted workflows.",
      "Contributed to backend reliability and observability through health endpoints, metrics exposure, and local integration workflows.",
      "Worked across workflow data, API contracts, and processing behavior rather than building isolated scripts or demos.",
    ],
    full_stack: [
      "Built and iterated on a full-stack document workflow product spanning a React/Vite frontend and Rust/Axum backend services.",
      "Worked on document-processing flows combining ingestion, OCR/extraction, entity detection, anonymisation, and async LLM job execution.",
      "Contributed to workflow-driven features backed by Postgres state, background workers, and structured processing pipelines.",
      "Worked on authenticated application flows using Rauthy-backed login and role-based access patterns.",
    ],
    ai_tooling: [
      "Worked on AI-assisted document workflows that combine OCR, extraction, entity detection, anonymisation, and queue-based LLM processing.",
      "Contributed to systems that keep generated workflow outputs grounded in source documents and structured workflow state.",
      "Built experience around practical AI product engineering rather than prompt-only prototypes, including worker orchestration and data flow constraints.",
      "Worked across the product and backend layers needed to turn document-processing pipelines into usable features.",
    ],
    platform: [
      "Improved developer and operations workflows through local Docker environments, health checks, metrics endpoints, and monitoring setup.",
      "Worked on authenticated application flows using Rauthy-backed login and role-based access patterns.",
      "Supported workflow-heavy backend systems with queue-driven processing, runtime checks, and service-level integration work.",
      "Contributed to practical reliability work around observability, configuration, and local development tooling.",
    ],
  },
};

const keywordCatalog = [
  "react",
  "typescript",
  "javascript",
  "rust",
  "axum",
  "postgres",
  "sql",
  "api",
  "backend",
  "frontend",
  "full-stack",
  "full stack",
  "ui",
  "ux",
  "css",
  "html",
  "docker",
  "kubernetes",
  "node",
  "python",
  "llm",
  "ai",
  "ocr",
  "authentication",
  "oauth",
  "security",
  "monitoring",
  "metrics",
  "observability",
  "queue",
  "worker",
  "document",
];

const roleSignals = {
  frontend: ["react", "frontend", "ui", "ux", "css", "html", "typescript", "javascript", "web"],
  backend: ["backend", "rust", "api", "postgres", "sql", "server", "worker", "queue"],
  full_stack: ["full stack", "full-stack", "frontend", "backend", "react", "api"],
  ai_tooling: ["llm", "ai", "ocr", "document", "retrieval", "extraction", "pipeline"],
  platform: ["docker", "kubernetes", "auth", "oauth", "monitoring", "metrics", "observability", "infra"],
};

function htmlToText(value = "") {
  return value
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

function safeSlug(value = "") {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function truncateText(value, maxLength) {
  if (!value) return "";
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength - 1).trim()}…`;
}

function decodeHtmlEntities(value = "") {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function extractMetaContent(html, attribute, key) {
  const regex = new RegExp(
    `<meta[^>]+${attribute}=["']${key}["'][^>]+content=["']([^"']+)["'][^>]*>`,
    "i",
  );
  const reverseRegex = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+${attribute}=["']${key}["'][^>]*>`,
    "i",
  );
  const match = html.match(regex) || html.match(reverseRegex);
  return match ? decodeHtmlEntities(match[1].trim()) : "";
}

function extractTitleFromHtml(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match ? decodeHtmlEntities(htmlToText(match[1])) : "";
}

function cleanManualText(value = "") {
  return value
    .replace(/\r/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function domainFromUrl(rawUrl = "") {
  try {
    const parsed = new URL(rawUrl);
    return parsed.hostname.replace(/^www\./, "");
  } catch (_error) {
    return "";
  }
}

function labelFromDomain(domain = "") {
  if (!domain) return "Manual";
  const first = domain.split(".")[0] || domain;
  return first
    .split(/[-_]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function deriveCompanyFromDomain(domain = "") {
  if (!domain) return "";
  const first = domain.split(".")[0] || domain;
  if (/jobs|boards|careers|apply|app/.test(first) && domain.split(".").length > 1) {
    const next = domain.split(".")[1];
    return labelFromDomain(next || first);
  }
  return labelFromDomain(first);
}

function inferJobType(text = "") {
  const haystack = normalizeTag(text);
  if (haystack.includes("full time") || haystack.includes("full-time")) return "full-time";
  if (haystack.includes("part time") || haystack.includes("part-time")) return "part-time";
  if (haystack.includes("contract")) return "contract";
  if (haystack.includes("intern")) return "internship";
  if (haystack.includes("temporary")) return "temporary";
  return "not listed";
}

function inferLocation(text = "") {
  const lines = cleanManualText(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 40);
  const locationLine = lines.find((line) =>
    /(berlin|germany|remote|europe|hybrid|on-site|onsite|london|munich|hamburg|amsterdam)/i.test(line),
  );
  if (!locationLine) return "";
  return truncateText(locationLine, 120);
}

function inferTitle(text = "", fallback = "") {
  const lines = cleanManualText(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const candidates = lines
    .slice(0, 12)
    .filter(
      (line) =>
        line.length >= 6 &&
        line.length <= 120 &&
        !/(apply|job description|full job description|about us|about the role|responsibilities)/i.test(line),
    );
  return candidates[0] || fallback;
}

function inferCompany(text = "", fallback = "") {
  const lines = cleanManualText(text)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 12);
  const candidate = lines.find(
    (line) =>
      line.length >= 2 &&
      line.length <= 80 &&
      !/(full[- ]?time|remote|hybrid|berlin|germany|job description|apply)/i.test(line),
  );
  return candidate || fallback;
}

async function fetchJobPage(url) {
  const response = await fetch(url, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
      Accept: "text/html,application/xhtml+xml",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch job page (${response.status})`);
  }

  const html = await response.text();
  const title = extractTitleFromHtml(html);
  const description = htmlToText(html);
  const siteName =
    extractMetaContent(html, "property", "og:site_name") ||
    extractMetaContent(html, "name", "application-name");
  const ogTitle = extractMetaContent(html, "property", "og:title");
  const ogDescription = extractMetaContent(html, "property", "og:description");

  return {
    html,
    title,
    description,
    siteName,
    ogTitle,
    ogDescription,
  };
}

function buildManualJobRecord({ url, title, company, location, description, notes }) {
  const domain = domainFromUrl(url);
  const sourceLabel = domain ? `${labelFromDomain(domain)} manual intake` : "Manual intake";
  const tags = Array.from(
    new Set([
      ...detectKeywords([title, description].join(" ")),
      inferJobType(description),
      location.toLowerCase().includes("remote") ? "remote" : "",
      location.toLowerCase().includes("berlin") ? "berlin" : "",
    ].filter(Boolean)),
  );

  return {
    job: {
      id: `manual-${safeSlug(company || "company")}-${safeSlug(title || "role")}-${Date.now()}`,
      title,
      company,
      location: location || "Unknown location",
      jobType: inferJobType(description),
      salary: "",
      source: "manual",
      sourceLabel,
      sourceAttribution: url
        ? `Source: manual intake from ${domain || url}. Review the original listing before submitting.`
        : "Source: manual pasted job text. Review the original listing before submitting.",
      url: url || "#manual-intake",
      publishedAt: null,
      description,
      tags,
      relevanceScore: 0,
    },
    notes,
  };
}

function detectApplyAdapter(job) {
  const url = job?.url || "";
  const source = job?.source || "";
  const normalizedUrl = url.toLowerCase();
  const normalizedSource = source.toLowerCase();

  if (normalizedSource === "ashby" || normalizedUrl.includes("ashbyhq.com")) return "ashby";
  if (normalizedSource === "greenhouse" || normalizedUrl.includes("greenhouse.io")) return "greenhouse";
  if (normalizedSource === "lever" || normalizedUrl.includes("lever.co")) return "lever";
  if (!url || url === "#manual-intake" || normalizedSource === "manual") return "manual";
  return "generic";
}

function extractFieldHintsFromHtml(html = "") {
  const fieldHints = new Set();
  const labelRegex = /<label[^>]*>([\s\S]*?)<\/label>/gi;
  for (const match of html.matchAll(labelRegex)) {
    const text = htmlToText(match[1]).trim();
    if (text && text.length <= 120) {
      fieldHints.add(text);
    }
    if (fieldHints.size >= 18) break;
  }

  const placeholderRegex = /placeholder=["']([^"']+)["']/gi;
  for (const match of html.matchAll(placeholderRegex)) {
    const text = decodeHtmlEntities(match[1].trim());
    if (text && text.length <= 120) {
      fieldHints.add(text);
    }
    if (fieldHints.size >= 24) break;
  }

  return Array.from(fieldHints).slice(0, 20);
}

function buildSuggestedAnswers(questionLabels, answerLibrary, generatedApplication, job) {
  const normalizedLibrary = Array.isArray(answerLibrary) ? answerLibrary : [];
  const suggestions = [];

  const rankedLibraryFor = (label) =>
    normalizedLibrary
      .map((entry) => ({ entry, score: scoreAnswerLibraryEntry(entry, label) }))
      .filter((item) => item.score > 0)
      .sort((left, right) => right.score - left.score);

  const candidateQuestions = questionLabels.filter((label) =>
    /(why|salary|visa|authorization|work authorization|experience|project|github|portfolio|location|start date)/i.test(
      label,
    ),
  );

  for (const label of candidateQuestions.slice(0, 6)) {
    const ranked = rankedLibraryFor(label);
    if (ranked.length) {
      suggestions.push({
        question: label,
        answer: ranked[0].entry.answer,
      });
      continue;
    }

    if (/why/i.test(label)) {
      suggestions.push({
        question: label,
        answer: generatedApplication.shortMessage,
      });
      continue;
    }
    if (/project|experience/i.test(label)) {
      suggestions.push({
        question: label,
        answer: generatedApplication.cvSummary,
      });
      continue;
    }
    if (/salary/i.test(label)) {
      suggestions.push({
        question: label,
        answer: `I’m open to discussing compensation based on the scope of the role and the overall package.`,
      });
      continue;
    }
    if (/visa|authorization/i.test(label)) {
      suggestions.push({
        question: label,
        answer: `I’m based in ${job.location || "Berlin"} and can provide work authorization details directly in the application.`,
      });
    }
  }

  return suggestions;
}

async function buildApplyPlan({ job, candidate, generatedApplication, answerLibrary, reviewState }) {
  const adapter = detectApplyAdapter(job);
  const notes = [];
  let detectedFields = [];

  if (job?.url && job.url !== "#manual-intake") {
    try {
      const fetched = await fetchJobPage(job.url);
      detectedFields = extractFieldHintsFromHtml(fetched.html);
      notes.push("Fetched the application page and extracted likely form field labels/placeholders.");
    } catch (error) {
      notes.push(
        `Could not inspect the live application form${
          error instanceof Error ? `: ${error.message}` : "."
        }`,
      );
    }
  }

  if (!detectedFields.length) {
    detectedFields = [
      "Full name",
      "Email",
      "Location",
      "Resume / CV upload",
      "Cover letter",
      "LinkedIn / portfolio / GitHub",
    ];
    notes.push("Using fallback field assumptions because no live form fields were extracted.");
  }

  const readinessChecks = [
    {
      label: "Review state",
      status: reviewState === "approved_to_apply" ? "ready" : "needs_attention",
      detail:
        reviewState === "approved_to_apply"
          ? "This pack is marked approved to apply."
          : "Approve the pack in the review queue before submitting.",
    },
    {
      label: "Candidate email",
      status: candidate?.email ? "ready" : "needs_attention",
      detail: candidate?.email ? "Email is present." : "Add the email you want to use for applications.",
    },
    {
      label: "Source listing",
      status: job?.url && job.url !== "#manual-intake" ? "ready" : "needs_attention",
      detail:
        job?.url && job.url !== "#manual-intake"
          ? "The original listing URL is available."
          : "This is a manual-only record. Open the original listing yourself before submitting.",
    },
    {
      label: "Application documents",
      status:
        generatedApplication?.cvSummary && generatedApplication?.coverLetter ? "ready" : "needs_attention",
      detail:
        generatedApplication?.cvSummary && generatedApplication?.coverLetter
          ? "CV summary and cover letter are generated."
          : "Generate the application pack before trying to apply.",
    },
  ];

  const nextSteps = [
    "Review the detected fields and confirm the pack is approved to apply.",
    "Upload the printed/exported CV and cover letter from the current pack.",
    "Reuse saved answers for common screening questions, then adjust the wording if the form asks for something more specific.",
    "Submit manually in the browser and save the confirmation details back into the tracker.",
  ];

  if (adapter === "manual") {
    nextSteps.unshift("Open the source listing manually because this record was created from pasted text or a non-standard URL.");
  }

  return {
    adapter,
    submitMode: adapter === "manual" ? "unsupported" : "manual_browser",
    notes,
    readinessChecks,
    detectedFields,
    suggestedAnswers: buildSuggestedAnswers(detectedFields, answerLibrary, generatedApplication, job),
    nextSteps,
  };
}

function normalizeTag(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function detectKeywords(text) {
  const haystack = normalizeTag(text);
  return keywordCatalog.filter((keyword) => haystack.includes(normalizeTag(keyword)));
}

function detectRoleFocus(text, preferredRole) {
  const haystack = normalizeTag(text);
  const scored = Object.entries(roleSignals).map(([role, signals]) => {
    const score = signals.reduce((total, signal) => total + Number(haystack.includes(normalizeTag(signal))), 0);
    return { role, score };
  });
  scored.sort((left, right) => right.score - left.score);
  if (scored[0].score > 0) {
    return scored[0].role;
  }
  if (preferredRole && roleSignals[preferredRole]) {
    return preferredRole;
  }
  return "full_stack";
}

function detectSeniority(text) {
  const haystack = normalizeTag(text);
  const seniorSignals = [
    "senior",
    "staff",
    "principal",
    "lead",
    "architect",
    "engineering manager",
    "manager",
    "5 years",
    "6 years",
    "7 years",
    "8 years",
    "10 years",
  ];
  return seniorSignals.filter((signal) => haystack.includes(signal));
}

function buildKeywordMap(keywords, roleFocus) {
  const mapped = [];
  for (const keyword of keywords) {
    const normalized = keyword.replace(/\s+/g, "_");
    const directKey = normalized in litigmaFacts.evidenceByKeyword ? normalized : keyword.toLowerCase();
    const evidence = litigmaFacts.evidenceByKeyword[directKey] || litigmaFacts.evidenceByKeyword[keyword.toLowerCase()];
    if (evidence) {
      mapped.push({ keyword, evidence });
    }
  }

  if (!mapped.length) {
    mapped.push({
      keyword: roleFocus.replace("_", " "),
      evidence: {
        frontend: "React/Vite workflow UI work in Litigma.",
        backend: "Rust/Axum APIs and worker flows in Litigma.",
        full_stack: "Cross-stack work across the Litigma frontend, backend, and workflow state.",
        ai_tooling: "AI-assisted document processing and queue-backed LLM workflows in Litigma.",
        platform: "Auth, Docker-based workflows, and metrics/health support in Litigma.",
      }[roleFocus],
    });
  }

  return mapped.slice(0, 6);
}

function buildFitAssessment({ keywords, seniorSignals, roleFocus, candidate }) {
  const strengths = keywords.filter((keyword) => {
    const normalized = keyword.toLowerCase();
    return normalized in litigmaFacts.evidenceByKeyword || normalized.replace(/\s+/g, "_") in litigmaFacts.evidenceByKeyword;
  }).length;

  if (seniorSignals.length >= 2) {
    return {
      decision: "skip",
      reason: `The posting reads materially senior (${seniorSignals.join(", ")}), so the honest move is to skip or only revisit if the company explicitly considers junior candidates.`,
    };
  }

  if (strengths >= 3) {
    return {
      decision: "apply",
      reason: `The role lines up well with the Litigma evidence base for ${roleFocus.replace("_", " ")} work, and the match is credible at junior level.`,
    };
  }

  return {
    decision: "stretch_apply",
    reason: `The posting is not a perfect match, but there is enough adjacent evidence from Litigma to apply honestly if you position it as a junior stretch role for ${candidate.targetRole.toLowerCase()}.`,
  };
}

function buildSummary(roleFocus, job, candidate, keywords) {
  const summaryByRole = {
    frontend:
      "Junior frontend-leaning developer with hands-on experience building workflow-heavy product features in React and TypeScript, backed by practical experience across APIs and document-processing systems.",
    backend:
      "Junior backend-leaning developer with hands-on experience building Rust APIs, async workers, and Postgres-backed workflow systems for document-heavy products.",
    full_stack:
      "Junior full-stack developer with hands-on experience building Litigma across React, TypeScript, Rust, and Postgres, with a focus on workflow-heavy product features and grounded document-processing systems.",
    ai_tooling:
      "Junior developer with practical AI product experience across OCR, extraction, anonymisation, and queue-based LLM workflows, built inside a full-stack legal-tech product.",
    platform:
      "Junior developer with hands-on experience across application auth, local Docker workflows, service health checks, metrics, and workflow-supporting backend systems.",
  };

  const topKeywords = keywords.slice(0, 3).join(", ");
  const extraSentence = topKeywords
    ? `For this role, the strongest overlap is in ${topKeywords}.`
    : `For this role, the strongest overlap is in the Litigma project's ${roleFocus.replace("_", " ")} work.`;

  const contextSentence = candidate.extraContext
    ? `Additional context to reflect: ${candidate.extraContext.trim()}`
    : "";

  return [summaryByRole[roleFocus], extraSentence, contextSentence].filter(Boolean).join(" ");
}

function buildCoverLetter({ candidate, job, roleFocus, keywords }) {
  const matchAreas = keywords.slice(0, 3);
  const growthAreaByRole = {
    frontend: "shipping even stronger frontend quality and testing discipline",
    backend: "backend systems design and testing depth",
    full_stack: "end-to-end product ownership",
    ai_tooling: "practical AI product engineering and workflow reliability",
    platform: "service reliability and platform-level engineering depth",
  };

  const matchSentence = matchAreas.length
    ? `Based on the job description, I believe my strongest overlap is in ${matchAreas.join(", ")}.`
    : `Based on the job description, I believe my strongest overlap is in the role's ${roleFocus.replace("_", " ")} focus.`;

  return [
    "Dear Hiring Team,",
    "",
    `I am applying for the ${job.title} position at ${job.company}. I am looking for a junior developer role where I can contribute practical engineering work from the start while continuing to grow through real product development.`,
    "",
    "My main project is Litigma, a GDPR-aware legal document workflow platform that I have been building across a React/Vite frontend, Rust/Axum backend services, Postgres-backed workflow state, and async processing for OCR, extraction, anonymisation, and LLM-assisted tasks. That work has given me hands-on experience with building features in a real codebase across both user-facing product flows and the backend systems that support them.",
    "",
    `${matchSentence} I am especially interested in opportunities where I can keep improving in ${growthAreaByRole[roleFocus]} while contributing clear, grounded implementation work.`,
    "",
    "I would welcome the chance to discuss the role further and show how I would approach the work as a junior developer who is comfortable learning quickly, working across the stack, and building carefully.",
    "",
    "Kind regards,",
    candidate.name,
  ].join("\n");
}

function buildShortMessage(candidate, job, keywords) {
  const focus = keywords.slice(0, 2).join(" and ") || "full-stack workflow engineering";
  return `Hi, I’m ${candidate.name}. I’m applying for the ${job.title} role at ${job.company}. My main project is Litigma, where I’ve been building across React, Rust, and AI-assisted document workflows. The role looks like a strong match for my experience in ${focus}, so I wanted to introduce myself directly.`;
}

function buildInterviewPoints(roleFocus) {
  const common = [
    "Explain Litigma in one sentence as a workflow-heavy legal-tech product, not just an AI demo.",
    "Walk through one feature that required coordinating frontend state with backend workflow behavior.",
    "Explain how document ingestion, OCR, extraction, and async processing fit together in the product.",
  ];

  const byRole = {
    frontend: [
      "Describe how you turned complex workflow state into understandable UI for users.",
      "Talk through how authenticated flows and review screens affected frontend implementation decisions.",
    ],
    backend: [
      "Describe how the Rust/Axum service and async worker responsibilities differ.",
      "Talk through how Postgres-backed queue or workflow state shaped backend behavior.",
    ],
    full_stack: [
      "Describe one Litigma task from UI entry point to backend processing result.",
      "Talk about balancing user-facing clarity with technical workflow constraints.",
    ],
    ai_tooling: [
      "Explain how you keep AI-assisted outputs grounded in source documents and workflow state.",
      "Describe why queue-backed processing matters more than prompt text alone in product work.",
    ],
    platform: [
      "Explain how health checks, metrics, and local Docker workflows improved developer confidence.",
      "Describe how auth and role-based access affected system design choices.",
    ],
  };

  return [...common, ...byRole[roleFocus]].slice(0, 5);
}

function buildOpenQuestions(candidate, job, seniorSignals) {
  const questions = [];
  if (!candidate.email) {
    questions.push("Add the email address you want used in the application materials.");
  }
  if (seniorSignals.length) {
    questions.push("Decide whether you still want to apply despite the seniority language in the posting.");
  }
  if (!job.location || job.location === "Unknown location") {
    questions.push("Confirm whether the company has a location or remote policy you need to mention.");
  }
  return questions;
}

function buildGaps(keywords) {
  const unsupported = keywords.filter((keyword) => {
    const normalized = keyword.toLowerCase();
    return (
      !(normalized in litigmaFacts.evidenceByKeyword) &&
      !(normalized.replace(/\s+/g, "_") in litigmaFacts.evidenceByKeyword)
    );
  });

  if (!unsupported.length) {
    return ["No major unsupported requirement stood out beyond the usual junior-level learning curve."];
  }

  const deduped = [...new Set(unsupported)].slice(0, 3);
  return [`The posting also mentions ${deduped.join(", ")}. Keep any mention of those as adjacent skills or learning targets, not existing depth.`];
}

function buildDeterministicApplication({ job, candidate, roleFocus, keywords, seniorSignals }) {
  const keywordMap = buildKeywordMap(keywords, roleFocus);
  const fitAssessment = buildFitAssessment({ keywords, seniorSignals, roleFocus, candidate });
  const bullets = litigmaFacts.bullets[roleFocus].slice(0, 4);

  return {
    roleFocus,
    fitAssessment,
    keywordMap,
    cvSummary: buildSummary(roleFocus, job, candidate, keywords),
    leadProjectEntry: {
      title: litigmaFacts.title,
      subtitle: litigmaFacts.subtitle,
      stack: litigmaFacts.stack,
      bullets,
    },
    coverLetter: buildCoverLetter({ candidate, job, roleFocus, keywords }),
    shortMessage: buildShortMessage(candidate, job, keywords),
    interviewTalkingPoints: buildInterviewPoints(roleFocus),
    openQuestions: buildOpenQuestions(candidate, job, seniorSignals),
    gaps: buildGaps(keywords),
  };
}

function stripCodeFences(value) {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function extractJsonObject(value) {
  const cleaned = stripCodeFences(value).replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    throw new Error("LLM response did not contain a JSON object");
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

function normalizeStringArray(value, fallback) {
  if (!Array.isArray(value)) return fallback;
  const strings = value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean);
  return strings.length ? strings : fallback;
}

function normalizeKeywordMap(value, fallback) {
  if (!Array.isArray(value)) return fallback;
  const mapped = value
    .filter((entry) => entry && typeof entry.keyword === "string" && typeof entry.evidence === "string")
    .map((entry) => ({
      keyword: entry.keyword.trim(),
      evidence: entry.evidence.trim(),
    }))
    .filter((entry) => entry.keyword && entry.evidence);
  return mapped.length ? mapped.slice(0, 6) : fallback;
}

function sanitizeGeneratedApplication(parsed, fallback) {
  const validRoleFocus = roleSignals[parsed?.roleFocus] ? parsed.roleFocus : fallback.roleFocus;
  const validDecision = ["apply", "stretch_apply", "skip"].includes(parsed?.fitAssessment?.decision)
    ? parsed.fitAssessment.decision
    : fallback.fitAssessment.decision;
  const reason =
    typeof parsed?.fitAssessment?.reason === "string" && parsed.fitAssessment.reason.trim()
      ? parsed.fitAssessment.reason.trim()
      : fallback.fitAssessment.reason;

  const leadProjectEntry = {
    title:
      typeof parsed?.leadProjectEntry?.title === "string" && parsed.leadProjectEntry.title.trim()
        ? parsed.leadProjectEntry.title.trim()
        : fallback.leadProjectEntry.title,
    subtitle:
      typeof parsed?.leadProjectEntry?.subtitle === "string" && parsed.leadProjectEntry.subtitle.trim()
        ? parsed.leadProjectEntry.subtitle.trim()
        : fallback.leadProjectEntry.subtitle,
    stack: normalizeStringArray(parsed?.leadProjectEntry?.stack, fallback.leadProjectEntry.stack).slice(0, 8),
    bullets: normalizeStringArray(parsed?.leadProjectEntry?.bullets, fallback.leadProjectEntry.bullets).slice(0, 4),
  };

  return {
    roleFocus: validRoleFocus,
    fitAssessment: {
      decision: validDecision,
      reason,
    },
    keywordMap: normalizeKeywordMap(parsed?.keywordMap, fallback.keywordMap),
    cvSummary:
      typeof parsed?.cvSummary === "string" && parsed.cvSummary.trim()
        ? parsed.cvSummary.trim()
        : fallback.cvSummary,
    leadProjectEntry,
    coverLetter:
      typeof parsed?.coverLetter === "string" && parsed.coverLetter.trim()
        ? parsed.coverLetter.trim()
        : fallback.coverLetter,
    shortMessage:
      typeof parsed?.shortMessage === "string" && parsed.shortMessage.trim()
        ? parsed.shortMessage.trim()
        : fallback.shortMessage,
    interviewTalkingPoints: normalizeStringArray(
      parsed?.interviewTalkingPoints,
      fallback.interviewTalkingPoints,
    ).slice(0, 5),
    openQuestions: normalizeStringArray(parsed?.openQuestions, fallback.openQuestions),
    gaps: normalizeStringArray(parsed?.gaps, fallback.gaps),
  };
}

function buildLlmMessages({
  job,
  candidate,
  fallbackApplication,
  roleFocus,
  keywords,
  seniorSignals,
  projectFacts,
}) {
  const promptPayload = {
    candidate,
    job: {
      title: job.title,
      company: job.company,
      location: job.location,
      jobType: job.jobType,
      salary: job.salary,
      description: job.description,
      tags: job.tags,
      url: job.url,
    },
    verified_litigma_facts: {
      title: litigmaFacts.title,
      subtitle: litigmaFacts.subtitle,
      stack: litigmaFacts.stack,
      evidenceByKeyword: litigmaFacts.evidenceByKeyword,
      bulletBank: litigmaFacts.bullets,
    },
    reusable_project_facts: projectFacts,
    deterministic_analysis: {
      roleFocus,
      keywords,
      seniorSignals,
      fallbackApplication,
    },
    output_contract: {
      roleFocus: "frontend | backend | full_stack | ai_tooling | platform",
      fitAssessment: {
        decision: "apply | stretch_apply | skip",
        reason: "string",
      },
      keywordMap: [{ keyword: "string", evidence: "string" }],
      cvSummary: "2-3 sentences",
      leadProjectEntry: {
        title: "Litigma",
        subtitle: "string",
        stack: ["string"],
        bullets: ["3-4 bullet strings"],
      },
      coverLetter: "under 320 words",
      shortMessage: "under 90 words",
      interviewTalkingPoints: ["up to 5 short strings"],
      openQuestions: ["string"],
      gaps: ["string"],
    },
  };

  return [
    {
      role: "system",
      content:
        "You are a junior developer application writing assistant. Use only the supplied candidate details, job description, deterministic analysis, and verified Litigma facts. Never invent employment history, metrics, production scale, or unsupported technologies. Keep the tone credible for a junior candidate. Return valid JSON only.",
    },
    {
      role: "user",
      content: `Generate the application package as JSON only.\n\n${JSON.stringify(promptPayload)}`,
    },
  ];
}

async function callAuthoringLlm(messages) {
  if (!authoringEndpoint.enabled) {
    throw new Error("LLM authoring endpoint is not configured");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(`${authoringEndpoint.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authoringEndpoint.apiKey}`,
      },
      body: JSON.stringify({
        model: authoringEndpoint.model,
        temperature: 0.2,
        max_tokens: 1400,
        messages,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`LLM request failed (${response.status})`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === "string" && content.trim()) {
      return content.trim();
    }
    if (Array.isArray(content)) {
      const combined = content
        .map((part) => (typeof part?.text === "string" ? part.text : ""))
        .join("")
        .trim();
      if (combined) return combined;
    }
    throw new Error("LLM response did not contain assistant text");
  } finally {
    clearTimeout(timeout);
  }
}

async function generateWithLlm({
  job,
  candidate,
  fallbackApplication,
  roleFocus,
  keywords,
  seniorSignals,
  projectFacts,
}) {
  const messages = buildLlmMessages({
    job,
    candidate,
    fallbackApplication,
    roleFocus,
    keywords,
    seniorSignals,
    projectFacts,
  });
  const rawText = await callAuthoringLlm(messages);
  const parsed = extractJsonObject(rawText);
  const sanitized = sanitizeGeneratedApplication(parsed, fallbackApplication);

  return {
    ...sanitized,
    generationMeta: {
      strategy: "llm",
      providerName: authoringEndpoint.providerName,
      model: authoringEndpoint.model,
      configSource: authoringEndpoint.configSource,
      fallbackReason: null,
    },
  };
}

function scoreAnswerLibraryEntry(entry, question) {
  const questionTerms = new Set(
    normalizeTag(question)
      .split(" ")
      .filter((term) => term.length > 2),
  );
  const entryTerms = normalizeTag([entry.question, entry.answer, (entry.tags || []).join(" ")].join(" "))
    .split(" ")
    .filter((term) => term.length > 2);

  let score = 0;
  for (const term of entryTerms) {
    if (questionTerms.has(term)) score += 2;
  }
  if (normalizeTag(entry.question) === normalizeTag(question)) score += 6;
  return score;
}

function buildDeterministicScreeningAnswer({ question, job, candidate, generatedApplication, answerLibrary }) {
  const ranked = (answerLibrary || [])
    .map((entry) => ({ entry, score: scoreAnswerLibraryEntry(entry, question) }))
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);

  const notes = [];
  if (ranked.length) {
    notes.push(`Reused the closest saved answer pattern from "${ranked[0].entry.question}".`);
    const seededAnswer = ranked[0].entry.answer.trim();
    const tailoredTail = ` For this role at ${job.company}, the strongest supporting evidence from my background is ${generatedApplication.cvSummary}`;
    return {
      answer: truncateText(`${seededAnswer}${tailoredTail}`, 1200),
      notes,
      generationMeta: {
        strategy: "deterministic_fallback",
        providerName: null,
        model: null,
        configSource: authoringEndpoint.configSource,
        fallbackReason: "Used closest saved answer entry because no dedicated LLM response was required.",
      },
    };
  }

  notes.push("No close saved answer match was found, so this answer was built from the current pack summary.");
  return {
    answer: truncateText(
      `My strongest relevant experience for this is ${generatedApplication.cvSummary} In practice, that has meant working across workflow-heavy systems, understanding where users get blocked, and turning complex behavior into clearer outcomes. For this role at ${job.company}, I would position that as my clearest evidence for ${question.trim()}.`,
      1200,
    ),
    notes,
    generationMeta: {
      strategy: "deterministic_fallback",
      providerName: null,
      model: null,
      configSource: authoringEndpoint.configSource,
      fallbackReason: "No close saved answer match and no LLM answer used.",
    },
  };
}

function buildScreeningAnswerLlmMessages({
  question,
  job,
  candidate,
  generatedApplication,
  answerLibrary,
}) {
  const examples = (answerLibrary || []).slice(0, 8).map((entry) => ({
    question: entry.question,
    answer: entry.answer,
    tags: entry.tags || [],
  }));

  return [
    {
      role: "system",
      content:
        "You write concise, credible job application answers. Use only the supplied candidate details, generated application package, job details, and saved answer examples. Do not invent experience. Return JSON only with shape {\"answer\":\"string\",\"notes\":[\"string\"]}. Keep the answer under 180 words unless the prompt clearly needs more.",
    },
    {
      role: "user",
      content: JSON.stringify({
        question,
        candidate,
        job: {
          title: job.title,
          company: job.company,
          location: job.location,
          description: job.description,
          tags: job.tags,
        },
        generatedApplication,
        savedAnswerExamples: examples,
      }),
    },
  ];
}

async function generateScreeningAnswerWithLlm({
  question,
  job,
  candidate,
  generatedApplication,
  answerLibrary,
}) {
  const rawText = await callAuthoringLlm(
    buildScreeningAnswerLlmMessages({
      question,
      job,
      candidate,
      generatedApplication,
      answerLibrary,
    }),
  );
  const parsed = extractJsonObject(rawText);
  const answer =
    typeof parsed?.answer === "string" && parsed.answer.trim()
      ? parsed.answer.trim()
      : buildDeterministicScreeningAnswer({
          question,
          job,
          candidate,
          generatedApplication,
          answerLibrary,
        }).answer;
  const notes = Array.isArray(parsed?.notes)
    ? parsed.notes.filter((entry) => typeof entry === "string" && entry.trim()).map((entry) => entry.trim())
    : [];

  return {
    answer,
    notes: notes.length ? notes : ["Generated from the current pack plus saved answer examples."],
    generationMeta: {
      strategy: "llm",
      providerName: authoringEndpoint.providerName,
      model: authoringEndpoint.model,
      configSource: authoringEndpoint.configSource,
      fallbackReason: null,
    },
  };
}

const contextDemoStopwords = new Set([
  "the",
  "and",
  "for",
  "with",
  "this",
  "that",
  "from",
  "into",
  "what",
  "when",
  "where",
  "which",
  "would",
  "could",
  "should",
  "there",
  "their",
  "about",
  "have",
  "has",
  "been",
  "were",
  "your",
  "will",
  "today",
  "need",
  "still",
  "more",
  "than",
  "them",
  "they",
  "only",
  "does",
  "doesnt",
]);

function tokenizeForContextDemo(value) {
  return normalizeTag(value)
    .split(" ")
    .filter((term) => term.length > 2 && !contextDemoStopwords.has(term));
}

function splitContextTextIntoSnippets(value) {
  return value
    .split(/\n{2,}|(?<=[.!?])\s+/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .filter((part) => part.length >= 24);
}

function buildContextDemoSnippets(documents) {
  return documents.flatMap((document) =>
    splitContextTextIntoSnippets(document.text).map((excerpt, index) => ({
      documentId: document.id,
      label: document.label,
      excerpt,
      snippetId: `${document.id}-${index}`,
    })),
  );
}

function scoreContextSnippet(question, snippet) {
  const questionTerms = tokenizeForContextDemo(question);
  const snippetTerms = new Set(tokenizeForContextDemo([snippet.label, snippet.excerpt].join(" ")));
  if (!questionTerms.length || !snippetTerms.size) return 0;

  let overlap = 0;
  for (const term of questionTerms) {
    if (snippetTerms.has(term)) overlap += 1;
  }

  let score = overlap * 3;
  const normalizedQuestion = normalizeTag(question);
  const normalizedExcerpt = normalizeTag(snippet.excerpt);
  if (normalizedQuestion && normalizedExcerpt.includes(normalizedQuestion)) score += 4;
  if (tokenizeForContextDemo(snippet.label).some((term) => questionTerms.includes(term))) score += 2;
  if (/\b(missing|awaiting|pending|not provided|not received|to be confirmed)\b/i.test(snippet.excerpt)) {
    score += 1;
  }
  return score;
}

function extractMissingInformation(documents) {
  const patterns = [
    /\bmissing\b[:\s-]*([^.:\n;]+)/i,
    /\bawaiting\b[:\s-]*([^.:\n;]+)/i,
    /\bpending\b[:\s-]*([^.:\n;]+)/i,
    /\bnot provided\b[:\s-]*([^.:\n;]+)/i,
    /\bnot received\b[:\s-]*([^.:\n;]+)/i,
    /\bto be confirmed\b[:\s-]*([^.:\n;]+)/i,
    /\bunknown\b[:\s-]*([^.:\n;]+)/i,
    /\bindicative only until\b[:\s-]*([^.:\n;]+)/i,
  ];

  const findings = [];
  for (const document of documents) {
    for (const sentence of splitContextTextIntoSnippets(document.text)) {
      for (const pattern of patterns) {
        const match = sentence.match(pattern);
        if (match?.[1]) {
          findings.push(match[1].replace(/\s+/g, " ").trim());
        } else if (pattern.test(sentence)) {
          findings.push(sentence.replace(/\s+/g, " ").trim());
        }
      }
    }
  }

  return Array.from(new Set(findings.map((item) => item.replace(/^[,:\-\s]+/, "").trim())))
    .filter(Boolean)
    .slice(0, 6);
}

function buildDeterministicContextDemo({ question, documents }) {
  const normalizedDocuments = documents
    .filter(
      (document) =>
        document &&
        typeof document.id === "string" &&
        typeof document.label === "string" &&
        typeof document.text === "string",
    )
    .map((document) => ({
      id: document.id.trim(),
      label: document.label.trim() || "Untitled document",
      text: document.text.trim(),
    }))
    .filter((document) => document.id && document.text);

  const rankedSnippets = buildContextDemoSnippets(normalizedDocuments)
    .map((snippet) => ({
      ...snippet,
      score: scoreContextSnippet(question, snippet),
    }))
    .filter((snippet) => snippet.score > 0)
    .sort((left, right) => right.score - left.score);

  const citations = rankedSnippets.slice(0, 4).map((snippet) => ({
    documentId: snippet.documentId,
    label: snippet.label,
    excerpt: truncateText(snippet.excerpt, 220),
    score: snippet.score,
  }));

  const missingInformation = extractMissingInformation(normalizedDocuments);
  const topEvidence = citations.map((citation) => citation.excerpt);

  let completeness = "insufficient_context";
  if (citations.length && missingInformation.length) {
    completeness = "partial";
  } else if (citations.length) {
    completeness = "grounded";
  }

  let answer = "I cannot answer this confidently from the provided context yet.";
  if (citations.length) {
    const evidenceSummary = topEvidence.slice(0, 2).join(" ");
    if (completeness === "grounded") {
      answer = truncateText(
        `Based on the provided documents, ${evidenceSummary}`,
        420,
      );
    } else {
      answer = truncateText(
        `Based on the available documents, ${evidenceSummary} I would not treat this as fully grounded yet because some required context is still missing.`,
        420,
      );
    }
  }

  const notes = [];
  notes.push(`${normalizedDocuments.length} documents scanned.`);
  notes.push(`${citations.length} evidence snippets ranked for this question.`);
  if (missingInformation.length) {
    notes.push("Missing-context warning triggered from document language such as missing, pending, or awaiting.");
  }

  return {
    answer,
    completeness,
    missingInformation,
    citations,
    notes,
    generationMeta: {
      strategy: "deterministic_fallback",
      providerName: null,
      model: null,
      configSource: authoringEndpoint.configSource,
      fallbackReason: citations.length
        ? null
        : "No strong evidence overlap was found between the question and the provided context.",
    },
  };
}

function sanitizeContextDemoResult(parsed, fallback) {
  const validCompleteness = ["grounded", "partial", "insufficient_context"].includes(parsed?.completeness)
    ? parsed.completeness
    : fallback.completeness;
  const answer =
    typeof parsed?.answer === "string" && parsed.answer.trim()
      ? parsed.answer.trim()
      : fallback.answer;
  const notes = normalizeStringArray(parsed?.notes, fallback.notes).slice(0, 5);
  const missingInformation = normalizeStringArray(
    parsed?.missingInformation,
    fallback.missingInformation,
  ).slice(0, 6);
  const citations = Array.isArray(parsed?.citations)
    ? parsed.citations
        .filter(
          (entry) =>
            entry &&
            typeof entry.documentId === "string" &&
            typeof entry.label === "string" &&
            typeof entry.excerpt === "string",
        )
        .map((entry) => ({
          documentId: entry.documentId,
          label: entry.label,
          excerpt: truncateText(entry.excerpt.trim(), 220),
          score: Number.isFinite(Number(entry.score)) ? Number(entry.score) : 0,
        }))
        .slice(0, 4)
    : fallback.citations;

  return {
    answer,
    completeness: validCompleteness,
    missingInformation,
    citations: citations.length ? citations : fallback.citations,
    notes,
  };
}

function buildContextDemoLlmMessages({ question, citations, missingInformation }) {
  return [
    {
      role: "system",
      content:
        "You answer questions strictly from supplied evidence. Do not infer facts that are not in the evidence. If the evidence is incomplete, say so clearly. Return JSON only with shape {\"answer\":\"string\",\"completeness\":\"grounded|partial|insufficient_context\",\"missingInformation\":[\"string\"],\"citations\":[{\"documentId\":\"string\",\"label\":\"string\",\"excerpt\":\"string\",\"score\":0}],\"notes\":[\"string\"]}.",
    },
    {
      role: "user",
      content: JSON.stringify({
        question,
        evidence: citations,
        detectedMissingInformation: missingInformation,
      }),
    },
  ];
}

async function generateContextDemoWithLlm({ question, documents }) {
  const fallback = buildDeterministicContextDemo({ question, documents });
  const rawText = await callAuthoringLlm(
    buildContextDemoLlmMessages({
      question,
      citations: fallback.citations,
      missingInformation: fallback.missingInformation,
    }),
  );
  const parsed = extractJsonObject(rawText);
  const sanitized = sanitizeContextDemoResult(parsed, fallback);

  return {
    ...sanitized,
    generationMeta: {
      strategy: "llm",
      providerName: authoringEndpoint.providerName,
      model: authoringEndpoint.model,
      configSource: authoringEndpoint.configSource,
      fallbackReason: null,
    },
  };
}

function normalizeRemotiveJob(job) {
  return {
    id: `remotive-${job.id}`,
    title: job.title,
    company: job.company_name,
    location: job.candidate_required_location || "Remote",
    jobType: job.job_type || "not listed",
    salary: job.salary || "",
    source: "remotive",
    sourceLabel: "Remotive",
    sourceAttribution: "Source: Remotive public API. Link back to the original listing and mention Remotive when redistributing results.",
    url: job.url,
    publishedAt: job.publication_date || null,
    description: htmlToText(job.description),
    tags: [job.category, job.job_type].filter(Boolean),
    relevanceScore: 0,
  };
}

function normalizeAdzunaJob(job) {
  return {
    id: `adzuna-${job.id}`,
    title: job.title,
    company: job.company?.display_name || "Unknown company",
    location: job.location?.display_name || "Unknown location",
    jobType: job.contract_type || job.contract_time || "not listed",
    salary:
      job.salary_min && job.salary_max
        ? `${Math.round(job.salary_min).toLocaleString()} - ${Math.round(job.salary_max).toLocaleString()}`
        : "",
    source: "adzuna",
    sourceLabel: "Adzuna",
    sourceAttribution: "Source: Adzuna API. Display jobs with clear Adzuna attribution when using this provider.",
    url: job.redirect_url,
    publishedAt: job.created || null,
    description: htmlToText(job.description),
    tags: [job.category?.label, job.contract_time, job.contract_type].filter(Boolean),
    relevanceScore: 0,
  };
}

function normalizeGreenhouseJob(job, sourceConfig) {
  const metadata =
    Array.isArray(job.metadata) && job.metadata.length
      ? job.metadata.map((entry) => `${entry.name}: ${entry.value}`).join(" | ")
      : "";

  return {
    id: `greenhouse-${sourceConfig.boardToken}-${job.id}`,
    title: job.title,
    company: sourceConfig.label,
    location: job.location?.name || "Unknown location",
    jobType: job.metadata?.find?.((entry) => /employment|commitment/i.test(entry.name))?.value || "not listed",
    salary: "",
    source: "greenhouse",
    sourceLabel: `Greenhouse / ${sourceConfig.label}`,
    sourceAttribution: `Source: Greenhouse public job board API for ${sourceConfig.label}.`,
    url: job.absolute_url,
    publishedAt: job.updated_at || null,
    description: htmlToText(job.content || metadata || ""),
    tags: [job.location?.name, metadata].filter(Boolean),
    relevanceScore: 0,
  };
}

function normalizeLeverJob(job, sourceConfig) {
  return {
    id: `lever-${sourceConfig.boardToken}-${job.id}`,
    title: job.text,
    company: sourceConfig.label,
    location: job.categories?.location || "Unknown location",
    jobType: job.categories?.commitment || "not listed",
    salary: "",
    source: "lever",
    sourceLabel: `Lever / ${sourceConfig.label}`,
    sourceAttribution: `Source: Lever public postings API for ${sourceConfig.label}.`,
    url: job.hostedUrl || job.applyUrl,
    publishedAt: job.createdAt ? new Date(job.createdAt).toISOString() : null,
    description: htmlToText(job.descriptionPlain || job.description || ""),
    tags: [job.categories?.team, job.categories?.department, job.categories?.location].filter(Boolean),
    relevanceScore: 0,
  };
}

function normalizeAshbyJob(job, sourceConfig) {
  return {
    id: `ashby-${sourceConfig.boardToken}-${job.id}`,
    title: job.title,
    company: sourceConfig.label,
    location: [job.location, ...(job.secondaryLocations || [])].filter(Boolean).join(" / ") || "Unknown location",
    jobType: job.employmentType || "not listed",
    salary: "",
    source: "ashby",
    sourceLabel: `Ashby / ${sourceConfig.label}`,
    sourceAttribution: `Source: Ashby public job posting API for ${sourceConfig.label}.`,
    url: job.jobUrl || `https://jobs.ashbyhq.com/${sourceConfig.boardToken}/${job.id}`,
    publishedAt: job.publishedAt || null,
    description: htmlToText(job.descriptionHtml || job.description || [job.department, job.team].filter(Boolean).join(" ")),
    tags: [job.department, job.team, job.location, ...(job.secondaryLocations || [])].filter(Boolean),
    relevanceScore: 0,
  };
}

async function fetchGreenhouseJobs(sourceConfig) {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(sourceConfig.boardToken)}/jobs?content=true`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "junior-dev-job-agent/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Greenhouse request failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data.jobs) ? data.jobs.map((job) => normalizeGreenhouseJob(job, sourceConfig)) : [];
}

async function fetchLeverJobs(sourceConfig) {
  const url = `https://api.lever.co/v0/postings/${encodeURIComponent(sourceConfig.boardToken)}?mode=json`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "junior-dev-job-agent/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Lever request failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data.map((job) => normalizeLeverJob(job, sourceConfig)) : [];
}

async function fetchAshbyJobs(sourceConfig) {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(sourceConfig.boardToken)}`;
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "junior-dev-job-agent/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Ashby request failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data.jobs) ? data.jobs.map((job) => normalizeAshbyJob(job, sourceConfig)) : [];
}

async function searchConfiguredSources(query, location, sourceConfigs) {
  const enabledConfigs = (sourceConfigs || []).filter((entry) => entry.enabled !== false);
  if (!enabledConfigs.length) {
    return {
      jobs: [],
      notes: ["No ATS board sources are configured yet."],
    };
  }

  const jobs = [];
  const notes = [];
  const settled = await Promise.allSettled(
    enabledConfigs.map(async (sourceConfig) => {
      if (sourceConfig.type === "greenhouse") {
        return fetchGreenhouseJobs(sourceConfig);
      }
      if (sourceConfig.type === "lever") {
        return fetchLeverJobs(sourceConfig);
      }
      if (sourceConfig.type === "ashby") {
        return fetchAshbyJobs(sourceConfig);
      }
      throw new Error(`Unsupported ATS source type: ${sourceConfig.type}`);
    }),
  );

  settled.forEach((result, index) => {
    const sourceConfig = enabledConfigs[index];
    if (result.status === "fulfilled") {
      const scored = result.value
        .map((job) => ({ ...job, relevanceScore: scoreJob(job, query, location) }))
        .sort((left, right) => right.relevanceScore - left.relevanceScore);
      jobs.push(...scored);
      notes.push(`${sourceConfig.label}: ${scored.length} jobs from ${sourceConfig.type}.`);
      return;
    }

    notes.push(
      `${sourceConfig.label}: ${sourceConfig.type} source failed (${result.reason instanceof Error ? result.reason.message : "unknown error"}).`,
    );
  });

  return { jobs, notes };
}

function scoreJob(job, query, location) {
  const queryTerms = normalizeTag(query)
    .split(" ")
    .filter((term) => term.length > 2);
  const normalizedQuery = normalizeTag(query);
  const haystack = normalizeTag([job.title, job.company, job.description, job.tags.join(" ")].join(" "));
  const titleText = normalizeTag(job.title);
  const locationText = normalizeTag(job.location);
  const locationTerms = normalizeTag(location)
    .split(" ")
    .filter((term) => term.length > 2);

  let score = 0;
  for (const term of queryTerms) {
    if (haystack.includes(term)) score += 3;
  }
  for (const term of locationTerms) {
    if (locationText.includes(term)) score += 2;
  }

  if (haystack.includes("junior") || haystack.includes("entry level")) score += 8;
  if (haystack.includes("react")) score += 1;
  if (haystack.includes("rust")) score += 1;
  if (normalizedQuery.includes("junior") && /(senior|staff|lead|principal|manager)/.test(haystack)) {
    score -= 10;
  }
  if (/(developer|engineer|software|frontend|backend|full stack)/.test(titleText)) {
    score += 3;
  } else {
    score -= 4;
  }
  if ((normalizedQuery.includes("developer") || normalizedQuery.includes("engineer")) && !/(developer|engineer|software|frontend|backend|full stack)/.test(titleText)) {
    score -= 8;
  }

  return score;
}

async function fetchRemotiveFeed(query) {
  const url = new URL("https://remotive.com/api/remote-jobs");
  if (query) {
    url.searchParams.set("search", query);
  }

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "junior-dev-job-agent/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Remotive request failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data.jobs) ? data.jobs.map(normalizeRemotiveJob) : [];
}

async function searchRemotive(query, location) {
  const directResults = await fetchRemotiveFeed(query);
  if (directResults.length > 0) {
    return directResults
      .map((job) => ({ ...job, relevanceScore: scoreJob(job, query, location) }))
      .sort((left, right) => right.relevanceScore - left.relevanceScore);
  }

  const broadResults = await fetchRemotiveFeed("");
  return broadResults
    .map((job) => ({ job: { ...job, relevanceScore: scoreJob(job, query, location) }, score: scoreJob(job, query, location) }))
    .filter((entry) => entry.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, 20)
    .map((entry) => entry.job);
}

async function searchAdzuna(query, location) {
  if (!adzunaEnabled) return [];

  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${adzunaCountry}/search/1`);
  url.searchParams.set("app_id", process.env.ADZUNA_APP_ID);
  url.searchParams.set("app_key", process.env.ADZUNA_APP_KEY);
  url.searchParams.set("results_per_page", "20");
  url.searchParams.set("what", query);
  url.searchParams.set("content-type", "application/json");
  if (location) {
    url.searchParams.set("where", location);
  }

  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "junior-dev-job-agent/0.1",
    },
  });

  if (!response.ok) {
    throw new Error(`Adzuna request failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data.results)
    ? data.results
        .map(normalizeAdzunaJob)
        .map((job) => ({ ...job, relevanceScore: scoreJob(job, query, location) }))
        .sort((left, right) => right.relevanceScore - left.relevanceScore)
    : [];
}

function dedupeJobs(jobs) {
  const seen = new Set();
  return jobs.filter((job) => {
    const key = `${job.url}|${job.company}|${job.title}`.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function sortJobs(jobs) {
  return [...jobs].sort((left, right) => {
    const relevanceDelta = (right.relevanceScore || 0) - (left.relevanceScore || 0);
    if (relevanceDelta !== 0) return relevanceDelta;
    const leftTs = left.publishedAt ? Date.parse(left.publishedAt) : 0;
    const rightTs = right.publishedAt ? Date.parse(right.publishedAt) : 0;
    return rightTs - leftTs;
  });
}

function isGermanyBerlinScopedLocation(location) {
  const normalized = normalizeTag(location);
  if (!normalized) return false;
  return (
    normalized.includes("berlin") ||
    normalized.includes("germany") ||
    normalized.includes("deutschland")
  );
}

function shouldKeepJobForLocation(job, location) {
  if (!location) return true;

  const normalizedLocation = normalizeTag(location);
  if (!/(berlin|germany|deutschland)/.test(normalizedLocation)) {
    return true;
  }

  const locationHaystack = normalizeTag([job.location, ...job.tags].filter(Boolean).join(" "));

  if (!locationHaystack) return false;

  if (normalizedLocation.includes("berlin")) {
    return (
      locationHaystack.includes("berlin") ||
      locationHaystack.includes("germany") ||
      locationHaystack.includes("deutschland")
    );
  }

  return locationHaystack.includes("germany") || locationHaystack.includes("deutschland") || locationHaystack.includes("berlin");
}

app.get("/api/health", (_request, response) => {
  response.json({
    ok: true,
    providers: {
      remotive: "enabled",
      adzuna: adzunaEnabled ? "enabled" : "disabled",
      llm: authoringEndpoint.enabled ? "enabled" : "disabled",
      llmProvider: authoringEndpoint.providerName,
      llmModel: authoringEndpoint.model,
      llmConfigSource: authoringEndpoint.configSource,
    },
    trackerStore: getStorePath(),
  });
});

app.get("/api/tracker/bootstrap", (_request, response) => {
  response.json(getTrackerBootstrap());
});

app.put("/api/profile", (request, response) => {
  const profile = request.body ?? {};
  if (!profile?.name) {
    response.status(400).json({ error: "candidate profile name is required" });
    return;
  }

  response.json({
    candidateProfile: saveCandidateProfile(profile),
  });
});

app.put("/api/project-facts", (request, response) => {
  const projectFacts = request.body?.projectFacts;
  if (!Array.isArray(projectFacts)) {
    response.status(400).json({ error: "projectFacts array is required" });
    return;
  }

  response.json({
    projectFacts: saveProjectFacts(projectFacts),
  });
});

app.put("/api/source-configs", (request, response) => {
  const sourceConfigs = request.body?.sourceConfigs;
  if (!Array.isArray(sourceConfigs)) {
    response.status(400).json({ error: "sourceConfigs array is required" });
    return;
  }

  response.json({
    sourceConfigs: saveSourceConfigs(sourceConfigs),
  });
});

app.put("/api/answer-library", (request, response) => {
  const answerLibrary = request.body?.answerLibrary;
  if (!Array.isArray(answerLibrary)) {
    response.status(400).json({ error: "answerLibrary array is required" });
    return;
  }

  response.json({
    answerLibrary: saveAnswerLibrary(answerLibrary),
  });
});

app.post("/api/jobs/save", (request, response) => {
  const job = request.body?.job;
  if (!job?.id || !job?.title) {
    response.status(400).json({ error: "job.id and job.title are required" });
    return;
  }

  response.json({
    savedJob: saveJob(job),
  });
});

app.post("/api/jobs/manual-intake", async (request, response) => {
  const url = typeof request.body?.url === "string" ? request.body.url.trim() : "";
  const pastedText =
    typeof request.body?.pastedText === "string" ? request.body.pastedText.trim() : "";
  const manualTitle = typeof request.body?.title === "string" ? request.body.title.trim() : "";
  const manualCompany =
    typeof request.body?.company === "string" ? request.body.company.trim() : "";
  const manualLocation =
    typeof request.body?.location === "string" ? request.body.location.trim() : "";

  if (!url && !pastedText) {
    response.status(400).json({ error: "Provide either a job URL or pasted job text." });
    return;
  }

  const notes = [];
  let fetched = null;

  if (url) {
    try {
      fetched = await fetchJobPage(url);
      notes.push("Fetched the job page and extracted page title and body text.");
    } catch (error) {
      notes.push(
        `Could not fetch the job page directly${
          error instanceof Error ? `: ${error.message}` : "."
        }`,
      );
    }
  }

  const combinedText = cleanManualText(
    [pastedText, fetched?.ogDescription, fetched?.description].filter(Boolean).join("\n\n"),
  );
  const domain = domainFromUrl(url);
  const title =
    manualTitle ||
    inferTitle(
      [pastedText, fetched?.ogTitle, fetched?.title].filter(Boolean).join("\n"),
      fetched?.ogTitle || fetched?.title || "",
    ) ||
    "Untitled role";
  const company =
    manualCompany ||
    inferCompany(pastedText, fetched?.siteName || deriveCompanyFromDomain(domain)) ||
    "Unknown company";
  const location = manualLocation || inferLocation(pastedText || combinedText) || "Unknown location";
  const description =
    combinedText || cleanManualText([title, company, location].filter(Boolean).join("\n"));

  if (!description) {
    response
      .status(400)
      .json({ error: "Could not extract enough job text to build a manual record." });
    return;
  }

  if (manualTitle) notes.push("Used manually supplied title.");
  if (manualCompany) notes.push("Used manually supplied company.");
  if (manualLocation) notes.push("Used manually supplied location.");
  if (!manualTitle && title) notes.push(`Detected title: ${title}`);
  if (!manualCompany && company) notes.push(`Detected company: ${company}`);
  if (!manualLocation && location) notes.push(`Detected location: ${location}`);

  const record = buildManualJobRecord({
    url,
    title,
    company,
    location,
    description,
    notes,
  });

  response.status(201).json(record);
});

app.get("/api/jobs/search", async (request, response) => {
  const query = String(request.query.q || "junior developer react rust").trim();
  const location = String(request.query.location || "").trim();
  const notes = [
    "Remotive results are delayed by 24 hours and should be shown with attribution back to Remotive.",
  ];

  try {
    const sourceConfigs = getTrackerBootstrap().sourceConfigs || [];
    const atsEnabled = sourceConfigs.some((entry) => entry.enabled !== false);
    const [remotiveJobs, adzunaJobs, atsResults] = await Promise.all([
      searchRemotive(query, location),
      searchAdzuna(query, location),
      searchConfiguredSources(query, location, sourceConfigs),
    ]);

    const sourceResults = dedupeJobs([...remotiveJobs, ...adzunaJobs, ...atsResults.jobs]);
    const locationFilteredResults = sourceResults.filter((job) => shouldKeepJobForLocation(job, location));
    const results = sortJobs(locationFilteredResults);
    const relevantCount = results.filter((job) => (job.relevanceScore || 0) > 0).length;
    const juniorishCount = results.filter((job) =>
      /(junior|entry level|entry-level|graduate)/.test(
        normalizeTag([job.title, job.description, job.tags.join(" ")].join(" ")),
      ),
    ).length;
    if (adzunaEnabled) {
      notes.push(`Adzuna merge is enabled for country code ${adzunaCountry}.`);
    } else {
      notes.push("Adzuna merge is disabled until ADZUNA_APP_ID and ADZUNA_APP_KEY are configured.");
    }
    notes.push(
      "This app searches Remotive, Adzuna, and any enabled ATS boards. Manual searches may still include direct company pages or sources not configured here.",
    );
    notes.push(...atsResults.notes);
    if (atsEnabled) {
      notes.push("ATS board search is enabled for the configured Ashby, Greenhouse, and Lever sources.");
    } else {
      notes.push("ATS board search is disabled because no configured sources are enabled.");
    }
    if (isGermanyBerlinScopedLocation(location)) {
      notes.push("Results are filtered to Berlin/Germany matches only for this search.");
    }
    if (results.length <= 20) {
      notes.push(
        "The live Remotive feed is thin right now. If you want stronger coverage, enable Adzuna or broaden beyond remote-only sources.",
      );
    }
    if (relevantCount === 0) {
      notes.push(
        "The provider returned jobs, but none scored as especially relevant for this query. Try simpler keywords like 'software engineer' or 'frontend developer'.",
      );
    }
    if (normalizeTag(query).includes("junior") && juniorishCount === 0) {
      notes.push(
        "The current provider feed does not contain obvious junior/entry-level matches for this search right now.",
      );
    }

    response.json({
      query,
      location,
      results,
      providerStatus: {
        remotive: "enabled",
        adzuna: adzunaEnabled ? "enabled" : "disabled",
        ats: atsEnabled ? "enabled" : "disabled",
        llm: authoringEndpoint.enabled ? "enabled" : "disabled",
      },
      notes,
    });
  } catch (error) {
    response.status(502).json({
      error: error instanceof Error ? error.message : "Job search failed",
    });
  }
});

app.post("/api/application/generate", async (request, response) => {
  const { job, candidate, projectFacts = [] } = request.body ?? {};
  if (!job?.title || !job?.description || !candidate?.name) {
    response.status(400).json({ error: "job, job.description, and candidate.name are required" });
    return;
  }

  const analysisText = [job.title, job.location, job.description].join(" ");
  const keywords = detectKeywords(analysisText);
  const seniorSignals = detectSeniority(analysisText);
  const roleFocus = detectRoleFocus(analysisText, candidate.rolePreference);
  const fallbackApplication = buildDeterministicApplication({
    job,
    candidate,
    roleFocus,
    keywords,
    seniorSignals,
  });

  if (!authoringEndpoint.enabled) {
    response.json({
      ...fallbackApplication,
      generationMeta: {
        strategy: "deterministic_fallback",
        providerName: null,
        model: null,
        configSource: authoringEndpoint.configSource,
        fallbackReason: "LLM authoring endpoint is not configured",
      },
    });
    return;
  }

  try {
    const llmApplication = await generateWithLlm({
      job,
      candidate,
      fallbackApplication,
      roleFocus,
      keywords,
      seniorSignals,
      projectFacts,
    });
    response.json(llmApplication);
  } catch (error) {
    response.json({
      ...fallbackApplication,
      generationMeta: {
        strategy: "deterministic_fallback",
        providerName: authoringEndpoint.providerName,
        model: authoringEndpoint.model,
        configSource: authoringEndpoint.configSource,
        fallbackReason: error instanceof Error ? error.message : "LLM generation failed",
      },
    });
  }
});

app.post("/api/application/screening-answer", async (request, response) => {
  const question = typeof request.body?.question === "string" ? request.body.question.trim() : "";
  const job = request.body?.job;
  const candidate = request.body?.candidate;
  const generatedApplication = request.body?.generatedApplication;
  const answerLibrary = Array.isArray(request.body?.answerLibrary) ? request.body.answerLibrary : [];

  if (!question) {
    response.status(400).json({ error: "question is required" });
    return;
  }
  if (!job?.title || !job?.company) {
    response.status(400).json({ error: "job title and company are required" });
    return;
  }
  if (!candidate?.name) {
    response.status(400).json({ error: "candidate name is required" });
    return;
  }
  if (!generatedApplication?.cvSummary) {
    response.status(400).json({ error: "generatedApplication is required" });
    return;
  }

  try {
    if (authoringEndpoint.enabled) {
      const generated = await generateScreeningAnswerWithLlm({
        question,
        job,
        candidate,
        generatedApplication,
        answerLibrary,
      });
      response.json(generated);
      return;
    }

    response.json(
      buildDeterministicScreeningAnswer({
        question,
        job,
        candidate,
        generatedApplication,
        answerLibrary,
      }),
    );
  } catch (error) {
    response.json({
      ...buildDeterministicScreeningAnswer({
        question,
        job,
        candidate,
        generatedApplication,
        answerLibrary,
      }),
      generationMeta: {
        strategy: "deterministic_fallback",
        providerName: null,
        model: null,
        configSource: authoringEndpoint.configSource,
        fallbackReason: error instanceof Error ? error.message : "Screening answer generation failed",
      },
    });
  }
});

app.post("/api/context-demo/answer", async (request, response) => {
  const question = typeof request.body?.question === "string" ? request.body.question.trim() : "";
  const documents = Array.isArray(request.body?.documents) ? request.body.documents : [];

  if (!question) {
    response.status(400).json({ error: "question is required" });
    return;
  }

  if (!documents.length) {
    response.status(400).json({ error: "at least one document is required" });
    return;
  }

  try {
    if (authoringEndpoint.enabled) {
      const generated = await generateContextDemoWithLlm({ question, documents });
      response.json(generated);
      return;
    }

    response.json(buildDeterministicContextDemo({ question, documents }));
  } catch (error) {
    response.json({
      ...buildDeterministicContextDemo({ question, documents }),
      generationMeta: {
        strategy: "deterministic_fallback",
        providerName: null,
        model: null,
        configSource: authoringEndpoint.configSource,
        fallbackReason: error instanceof Error ? error.message : "Context demo generation failed",
      },
    });
  }
});

app.post("/api/applications/apply-plan", async (request, response) => {
  const job = request.body?.job;
  const candidate = request.body?.candidate;
  const generatedApplication = request.body?.generatedApplication;
  const answerLibrary = Array.isArray(request.body?.answerLibrary) ? request.body.answerLibrary : [];
  const reviewState = request.body?.reviewState;

  if (!job?.title || !job?.company) {
    response.status(400).json({ error: "job title and company are required" });
    return;
  }
  if (!candidate?.name) {
    response.status(400).json({ error: "candidate name is required" });
    return;
  }
  if (!generatedApplication?.coverLetter) {
    response.status(400).json({ error: "generatedApplication is required" });
    return;
  }

  try {
    const plan = await buildApplyPlan({
      job,
      candidate,
      generatedApplication,
      answerLibrary,
      reviewState,
    });
    response.json(plan);
  } catch (error) {
    response.status(500).json({
      error: error instanceof Error ? error.message : "apply plan generation failed",
    });
  }
});

app.post("/api/applications/save", (request, response) => {
  const { job, candidate, generatedApplication, status } = request.body ?? {};
  if (!job?.id || !candidate?.name || !generatedApplication?.cvSummary) {
    response.status(400).json({
      error: "job, candidate, and generatedApplication are required",
    });
    return;
  }

  const normalizedStatus = validApplicationStatuses.has(status) ? status : "drafting";
  response.json({
    application: saveApplication({
      job,
      candidate,
      generatedApplication,
      status: normalizedStatus,
    }),
  });
});

app.patch("/api/applications/:id/status", (request, response) => {
  const { id } = request.params;
  const status = typeof request.body?.status === "string" ? request.body.status : "";

  if (!validApplicationStatuses.has(status)) {
    response.status(400).json({ error: "valid application status is required" });
    return;
  }

  const application = updateApplicationStatus(id, status);
  if (!application) {
    response.status(404).json({ error: "application not found" });
    return;
  }

  response.json({ application });
});

app.patch("/api/applications/:id/meta", (request, response) => {
  const { id } = request.params;
  const { notes, followUpAt } = request.body ?? {};
  const application = updateApplicationMeta(id, {
    notes,
    followUpAt,
  });

  if (!application) {
    response.status(404).json({ error: "application not found" });
    return;
  }

  response.json({ application });
});

app.patch("/api/applications/:id/review", (request, response) => {
  const application = updateApplicationReview(request.params.id, {
    reviewState: request.body?.reviewState,
    reviewNotes: request.body?.reviewNotes,
  });

  if (!application) {
    response.status(404).json({ error: "application not found" });
    return;
  }

  response.json({ application });
});

if (process.env.NODE_ENV === "production") {
  app.use(express.static(distDir));
  app.get("*", (_request, response) => {
    response.sendFile(path.join(distDir, "index.html"));
  });
}

app.listen(port, () => {
  console.log(`junior-dev-job-agent app listening on http://localhost:${port}`);
});
