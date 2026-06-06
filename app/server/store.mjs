import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.join(__dirname, "data");
const storePath = path.join(dataDir, "store.json");

function createDefaultStore() {
  return {
    version: 4,
    candidateProfile: null,
    projectFacts: buildDefaultProjectFacts(),
    sourceConfigs: buildDefaultSourceConfigs(),
    answerLibrary: [],
    savedJobs: [],
    applications: [],
  };
}

function buildDefaultProjectFacts() {
  return [
    {
      id: "litigma",
      title: "Litigma",
      content:
        "Lead project. Workflow-heavy legal-tech product spanning React/Vite frontend, Rust/Axum backend, Postgres-backed state, OCR/extraction flows, anonymisation, and queue-based LLM processing.",
    },
    {
      id: "ganic",
      title: "GANIC",
      content:
        "Contributed on the user-facing side of an AI-assisted drum sequencer project through graphic design, product input, and testing rather than model development.",
    },
    {
      id: "sound-engineering",
      title: "Sound Engineering",
      content:
        "Hands-on live sound experience at venues including Watergate and RSO, with direct exposure to artists, technical setups, and musician workflows under real-time conditions.",
    },
    {
      id: "adaptive-eq-pedal",
      title: "Adaptive EQ Pedal",
      content:
        "Self-directed Raspberry Pi pedal prototype exploring stereo DSP, preset management, and AI-assisted music tooling concepts in a product-shaped format.",
    },
  ];
}

function buildDefaultSourceConfigs() {
  return [
    {
      id: "ashby-qontext",
      type: "ashby",
      label: "Qontext",
      boardToken: "qontext",
      enabled: true,
    },
    {
      id: "ashby-amboss",
      type: "ashby",
      label: "AMBOSS",
      boardToken: "amboss",
      enabled: true,
    },
    {
      id: "ashby-synthflow",
      type: "ashby",
      label: "Synthflow",
      boardToken: "synthflow",
      enabled: true,
    },
    {
      id: "ashby-rivianvw",
      type: "ashby",
      label: "RivianVW",
      boardToken: "rivianvw.tech",
      enabled: true,
    },
    {
      id: "ashby-clipboard",
      type: "ashby",
      label: "Clipboard",
      boardToken: "clipboard",
      enabled: true,
    },
    {
      id: "ashby-chainlink-labs",
      type: "ashby",
      label: "Chainlink Labs",
      boardToken: "chainlink-labs",
      enabled: true,
    },
    {
      id: "greenhouse-xai",
      type: "greenhouse",
      label: "xAI",
      boardToken: "xai",
      enabled: true,
    },
  ];
}

function ensureStoreFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  if (!fs.existsSync(storePath)) {
    fs.writeFileSync(storePath, JSON.stringify(createDefaultStore(), null, 2));
  }
}

function readStore() {
  ensureStoreFile();

  try {
    const raw = fs.readFileSync(storePath, "utf8");
    const parsed = JSON.parse(raw);
    const defaults = createDefaultStore();
    return {
      ...defaults,
      ...parsed,
      projectFacts: normalizeProjectFacts(parsed?.projectFacts, defaults.projectFacts),
      sourceConfigs: normalizeSourceConfigs(parsed?.sourceConfigs, defaults.sourceConfigs),
      answerLibrary: normalizeAnswerLibrary(parsed?.answerLibrary),
      savedJobs: Array.isArray(parsed?.savedJobs) ? parsed.savedJobs : [],
      applications: normalizeApplications(parsed?.applications),
    };
  } catch (_error) {
    const fallback = createDefaultStore();
    fs.writeFileSync(storePath, JSON.stringify(fallback, null, 2));
    return fallback;
  }
}

function normalizeProjectFacts(value, fallback) {
  if (!Array.isArray(value) || !value.length) {
    return fallback;
  }

  return value
    .filter((entry) => entry && typeof entry.id === "string" && typeof entry.title === "string")
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      content: typeof entry.content === "string" ? entry.content : "",
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : undefined,
    }));
}

function normalizeAnswerLibrary(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.question === "string" &&
        typeof entry.answer === "string",
    )
    .map((entry) => ({
      id: entry.id,
      question: entry.question,
      answer: entry.answer,
      tags: Array.isArray(entry.tags)
        ? entry.tags.filter((tag) => typeof tag === "string").map((tag) => tag.trim()).filter(Boolean)
        : [],
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : undefined,
    }));
}

function normalizeApplications(value) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((entry) => {
    const fallbackVersion =
      entry?.generatedApplication && entry?.candidateSnapshot
        ? [
            {
              id: `${entry.id || entry.job?.id || "application"}-version-1`,
              createdAt: entry.createdAt || new Date().toISOString(),
              label: "Draft 1",
              candidateSnapshot: entry.candidateSnapshot,
              generatedApplication: entry.generatedApplication,
            },
          ]
        : [];

    return {
      ...entry,
      notes: typeof entry?.notes === "string" ? entry.notes : "",
      followUpAt: typeof entry?.followUpAt === "string" ? entry.followUpAt : null,
      reviewState:
        entry?.reviewState === "approved_to_apply" ? "approved_to_apply" : "needs_review",
      reviewNotes: typeof entry?.reviewNotes === "string" ? entry.reviewNotes : "",
      documentVersions:
        Array.isArray(entry?.documentVersions) && entry.documentVersions.length
          ? entry.documentVersions
          : fallbackVersion,
    };
  });
}

function normalizeSourceConfigs(value, fallback) {
  if (!Array.isArray(value) || !value.length) {
    return fallback;
  }

  return value
    .filter(
      (entry) =>
        entry &&
        typeof entry.id === "string" &&
        typeof entry.type === "string" &&
        typeof entry.label === "string" &&
        typeof entry.boardToken === "string",
    )
    .map((entry) => ({
      id: entry.id,
      type: entry.type,
      label: entry.label,
      boardToken: entry.boardToken,
      enabled: entry.enabled !== false,
      updatedAt: typeof entry.updatedAt === "string" ? entry.updatedAt : undefined,
    }));
}

function writeStore(store) {
  ensureStoreFile();
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2));
}

function sortByNewest(items, field) {
  return [...items].sort((left, right) => {
    const leftTime = left?.[field] ? Date.parse(left[field]) : 0;
    const rightTime = right?.[field] ? Date.parse(right[field]) : 0;
    return rightTime - leftTime;
  });
}

export function getTrackerBootstrap() {
  const store = readStore();
  return {
    candidateProfile: store.candidateProfile,
    projectFacts: store.projectFacts,
    sourceConfigs: store.sourceConfigs,
    answerLibrary: store.answerLibrary,
    savedJobs: sortByNewest(store.savedJobs, "updatedAt"),
    applications: sortByNewest(store.applications, "updatedAt"),
  };
}

export function saveCandidateProfile(profile) {
  const store = readStore();
  const now = new Date().toISOString();
  store.candidateProfile = {
    ...profile,
    updatedAt: now,
  };
  writeStore(store);
  return store.candidateProfile;
}

export function saveProjectFacts(projectFacts) {
  const store = readStore();
  const now = new Date().toISOString();
  store.projectFacts = normalizeProjectFacts(projectFacts, buildDefaultProjectFacts()).map((entry) => ({
    ...entry,
    updatedAt: now,
  }));
  writeStore(store);
  return store.projectFacts;
}

export function saveSourceConfigs(sourceConfigs) {
  const store = readStore();
  const now = new Date().toISOString();
  store.sourceConfigs = normalizeSourceConfigs(sourceConfigs, buildDefaultSourceConfigs()).map((entry) => ({
    ...entry,
    updatedAt: now,
  }));
  writeStore(store);
  return store.sourceConfigs;
}

export function saveAnswerLibrary(answerLibrary) {
  const store = readStore();
  const now = new Date().toISOString();
  store.answerLibrary = normalizeAnswerLibrary(answerLibrary).map((entry) => ({
    ...entry,
    updatedAt: now,
  }));
  writeStore(store);
  return store.answerLibrary;
}

export function saveJob(job) {
  const store = readStore();
  const now = new Date().toISOString();
  const existingIndex = store.savedJobs.findIndex((entry) => entry.job.id === job.id);

  const record =
    existingIndex >= 0
      ? {
          ...store.savedJobs[existingIndex],
          job,
          updatedAt: now,
        }
      : {
          id: `saved-${job.id}`,
          job,
          createdAt: now,
          updatedAt: now,
        };

  if (existingIndex >= 0) {
    store.savedJobs[existingIndex] = record;
  } else {
    store.savedJobs.push(record);
  }

  writeStore(store);
  return record;
}

export function saveApplication({ job, candidate, generatedApplication, status = "drafting" }) {
  const store = readStore();
  const now = new Date().toISOString();
  const existingIndex = store.applications.findIndex((entry) => entry.job.id === job.id);
  const existing = existingIndex >= 0 ? store.applications[existingIndex] : null;
  const existingVersions = existing?.documentVersions || [];
  const nextVersionNumber = existingVersions.length + 1;
  const versionRecord = {
    id: `${job.id}-version-${nextVersionNumber}`,
    createdAt: now,
    label: `Draft ${nextVersionNumber}`,
    candidateSnapshot: candidate,
    generatedApplication,
  };

  const record =
    existingIndex >= 0
      ? {
          ...existing,
          candidateSnapshot: candidate,
          generatedApplication,
          status,
          reviewState: existing.reviewState || "needs_review",
          reviewNotes: existing.reviewNotes || "",
          updatedAt: now,
          notes: existing.notes || "",
          followUpAt: existing.followUpAt || null,
          documentVersions: [...existingVersions, versionRecord],
          appliedAt:
            status === "applied"
              ? existing.appliedAt || now
              : existing.appliedAt || null,
        }
      : {
          id: `application-${job.id}`,
          job,
          candidateSnapshot: candidate,
          generatedApplication,
          status,
          reviewState: "needs_review",
          reviewNotes: "",
          createdAt: now,
          updatedAt: now,
          notes: "",
          followUpAt: null,
          documentVersions: [versionRecord],
          appliedAt: status === "applied" ? now : null,
        };

  if (existingIndex >= 0) {
    store.applications[existingIndex] = record;
  } else {
    store.applications.push(record);
  }

  const savedJobIndex = store.savedJobs.findIndex((entry) => entry.job.id === job.id);
  if (savedJobIndex >= 0) {
    store.savedJobs[savedJobIndex] = {
      ...store.savedJobs[savedJobIndex],
      job,
      updatedAt: now,
    };
  } else {
    store.savedJobs.push({
      id: `saved-${job.id}`,
      job,
      createdAt: now,
      updatedAt: now,
    });
  }

  store.candidateProfile = {
    ...candidate,
    updatedAt: now,
  };

  writeStore(store);
  return record;
}

export function updateApplicationStatus(id, status) {
  const store = readStore();
  const existingIndex = store.applications.findIndex((entry) => entry.id === id);
  if (existingIndex === -1) {
    return null;
  }

  const now = new Date().toISOString();
  const existing = store.applications[existingIndex];
  store.applications[existingIndex] = {
    ...existing,
    status,
    updatedAt: now,
    appliedAt: status === "applied" ? existing.appliedAt || now : existing.appliedAt || null,
  };

  writeStore(store);
  return store.applications[existingIndex];
}

export function updateApplicationMeta(id, { notes, followUpAt }) {
  const store = readStore();
  const existingIndex = store.applications.findIndex((entry) => entry.id === id);
  if (existingIndex === -1) {
    return null;
  }

  const now = new Date().toISOString();
  const existing = store.applications[existingIndex];
  store.applications[existingIndex] = {
    ...existing,
    notes: typeof notes === "string" ? notes : existing.notes || "",
    followUpAt: typeof followUpAt === "string" && followUpAt ? followUpAt : null,
    updatedAt: now,
  };
  writeStore(store);
  return store.applications[existingIndex];
}

export function updateApplicationReview(id, { reviewState, reviewNotes }) {
  const store = readStore();
  const existingIndex = store.applications.findIndex((entry) => entry.id === id);
  if (existingIndex === -1) {
    return null;
  }

  const now = new Date().toISOString();
  const existing = store.applications[existingIndex];
  store.applications[existingIndex] = {
    ...existing,
    reviewState: reviewState === "approved_to_apply" ? "approved_to_apply" : "needs_review",
    reviewNotes: typeof reviewNotes === "string" ? reviewNotes : existing.reviewNotes || "",
    updatedAt: now,
  };
  writeStore(store);
  return store.applications[existingIndex];
}

export function getStorePath() {
  ensureStoreFile();
  return storePath;
}
