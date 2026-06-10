import type {
  ApplyPlanResponse,
  ContextDemoDocument,
  ContextDemoResponse,
  AnswerLibraryEntry,
  ApplicationRecord,
  ApplicationReviewState,
  ApplicationStatus,
  CandidateProfile,
  GeneratedApplication,
  JobResult,
  ManualJobIntakeInput,
  ManualJobIntakeResponse,
  ProjectFact,
  ScreeningAnswerResponse,
  SearchResponse,
  SourceConfig,
  TrackerBootstrapResponse,
} from "../types";

export async function searchJobs(query: string, location: string): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q: query,
    location,
  });

  const response = await fetch(`/api/jobs/search?${params.toString()}`);
  if (!response.ok) {
    throw new Error(`Search failed (${response.status})`);
  }

  return response.json();
}

export async function generateApplication(
  job: JobResult,
  candidate: CandidateProfile,
  projectFacts: ProjectFact[],
): Promise<GeneratedApplication> {
  const response = await fetch("/api/application/generate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ job, candidate, projectFacts }),
  });

  if (!response.ok) {
    throw new Error(`Generation failed (${response.status})`);
  }

  return response.json();
}

export async function parseManualJob(
  input: ManualJobIntakeInput,
): Promise<ManualJobIntakeResponse> {
  const response = await fetch("/api/jobs/manual-intake", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Manual intake failed (${response.status})`);
  }

  return response.json();
}

export async function loadTrackerBootstrap(): Promise<TrackerBootstrapResponse> {
  const response = await fetch("/api/tracker/bootstrap");
  if (!response.ok) {
    throw new Error(`Tracker bootstrap failed (${response.status})`);
  }

  return response.json();
}

export async function saveCandidateProfile(candidate: CandidateProfile): Promise<CandidateProfile> {
  const response = await fetch("/api/profile", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(candidate),
  });

  if (!response.ok) {
    throw new Error(`Profile save failed (${response.status})`);
  }

  const data = await response.json();
  return data.candidateProfile;
}

export async function saveProjectFacts(projectFacts: ProjectFact[]): Promise<ProjectFact[]> {
  const response = await fetch("/api/project-facts", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ projectFacts }),
  });

  if (!response.ok) {
    throw new Error(`Project facts save failed (${response.status})`);
  }

  const data = await response.json();
  return data.projectFacts;
}

export async function saveSourceConfigs(sourceConfigs: SourceConfig[]): Promise<SourceConfig[]> {
  const response = await fetch("/api/source-configs", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ sourceConfigs }),
  });

  if (!response.ok) {
    throw new Error(`Source config save failed (${response.status})`);
  }

  const data = await response.json();
  return data.sourceConfigs;
}

export async function saveAnswerLibrary(
  answerLibrary: AnswerLibraryEntry[],
): Promise<AnswerLibraryEntry[]> {
  const response = await fetch("/api/answer-library", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ answerLibrary }),
  });

  if (!response.ok) {
    throw new Error(`Answer library save failed (${response.status})`);
  }

  const data = await response.json();
  return data.answerLibrary;
}

export async function saveJob(job: JobResult): Promise<void> {
  const response = await fetch("/api/jobs/save", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ job }),
  });

  if (!response.ok) {
    throw new Error(`Job save failed (${response.status})`);
  }
}

export async function saveGeneratedApplication(
  job: JobResult,
  candidate: CandidateProfile,
  generatedApplication: GeneratedApplication,
  status: ApplicationStatus = "drafting",
): Promise<ApplicationRecord> {
  const response = await fetch("/api/applications/save", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ job, candidate, generatedApplication, status }),
  });

  if (!response.ok) {
    throw new Error(`Application save failed (${response.status})`);
  }

  const data = await response.json();
  return data.application;
}

export async function updateApplicationStatus(
  applicationId: string,
  status: ApplicationStatus,
): Promise<ApplicationRecord> {
  const response = await fetch(`/api/applications/${applicationId}/status`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ status }),
  });

  if (!response.ok) {
    throw new Error(`Status update failed (${response.status})`);
  }

  const data = await response.json();
  return data.application;
}

export async function updateApplicationMeta(
  applicationId: string,
  notes: string,
  followUpAt: string | null,
): Promise<ApplicationRecord> {
  const response = await fetch(`/api/applications/${applicationId}/meta`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ notes, followUpAt }),
  });

  if (!response.ok) {
    throw new Error(`Application metadata update failed (${response.status})`);
  }

  const data = await response.json();
  return data.application;
}

export async function updateApplicationReview(
  applicationId: string,
  reviewState: ApplicationReviewState,
  reviewNotes: string,
): Promise<ApplicationRecord> {
  const response = await fetch(`/api/applications/${applicationId}/review`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ reviewState, reviewNotes }),
  });

  if (!response.ok) {
    throw new Error(`Application review update failed (${response.status})`);
  }

  const data = await response.json();
  return data.application;
}

export async function generateScreeningAnswer(
  question: string,
  job: JobResult,
  candidate: CandidateProfile,
  generatedApplication: GeneratedApplication,
  answerLibrary: AnswerLibraryEntry[],
): Promise<ScreeningAnswerResponse> {
  const response = await fetch("/api/application/screening-answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question,
      job,
      candidate,
      generatedApplication,
      answerLibrary,
    }),
  });

  if (!response.ok) {
    throw new Error(`Screening answer generation failed (${response.status})`);
  }

  return response.json();
}

export async function generateApplyPlan(
  job: JobResult,
  candidate: CandidateProfile,
  generatedApplication: GeneratedApplication,
  answerLibrary: AnswerLibraryEntry[],
  reviewState: ApplicationReviewState,
): Promise<ApplyPlanResponse> {
  const response = await fetch("/api/applications/apply-plan", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      job,
      candidate,
      generatedApplication,
      answerLibrary,
      reviewState,
    }),
  });

  if (!response.ok) {
    throw new Error(`Apply plan generation failed (${response.status})`);
  }

  return response.json();
}

export async function runContextDemo(
  question: string,
  documents: ContextDemoDocument[],
): Promise<ContextDemoResponse> {
  const response = await fetch("/api/context-demo/answer", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ question, documents }),
  });

  if (!response.ok) {
    throw new Error(`Context demo failed (${response.status})`);
  }

  return response.json();
}
