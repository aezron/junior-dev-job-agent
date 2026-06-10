export type RoleFocus = "frontend" | "backend" | "full_stack" | "ai_tooling" | "platform";

export type JobResult = {
  id: string;
  title: string;
  company: string;
  location: string;
  jobType: string;
  salary: string;
  source: string;
  sourceLabel: string;
  sourceAttribution: string;
  url: string;
  publishedAt: string | null;
  description: string;
  tags: string[];
  relevanceScore?: number;
};

export type SearchResponse = {
  query: string;
  location: string;
  results: JobResult[];
  providerStatus: {
    remotive: "enabled" | "disabled";
    adzuna: "enabled" | "disabled";
    ats: "enabled" | "disabled";
    llm: "enabled" | "disabled";
  };
  notes: string[];
};

export type ManualJobIntakeInput = {
  url: string;
  pastedText: string;
  title: string;
  company: string;
  location: string;
};

export type ManualJobIntakeResponse = {
  job: JobResult;
  notes: string[];
};

export type GeneratedApplication = {
  roleFocus: RoleFocus;
  fitAssessment: {
    decision: "apply" | "stretch_apply" | "skip";
    reason: string;
  };
  keywordMap: Array<{
    keyword: string;
    evidence: string;
  }>;
  cvSummary: string;
  leadProjectEntry: {
    title: string;
    subtitle: string;
    stack: string[];
    bullets: string[];
  };
  coverLetter: string;
  shortMessage: string;
  interviewTalkingPoints: string[];
  openQuestions: string[];
  gaps: string[];
  generationMeta: {
    strategy: "llm" | "deterministic_fallback";
    providerName: string | null;
    model: string | null;
    configSource: string;
    fallbackReason?: string | null;
  };
};

export type CandidateProfile = {
  name: string;
  email: string;
  location: string;
  targetRole: string;
  rolePreference: RoleFocus;
  extraContext: string;
};

export type AnswerLibraryEntry = {
  id: string;
  question: string;
  answer: string;
  tags: string[];
  updatedAt?: string;
};

export type ProjectFact = {
  id: string;
  title: string;
  content: string;
  updatedAt?: string;
};

export type SourceConfig = {
  id: string;
  type: "greenhouse" | "lever" | "ashby";
  label: string;
  boardToken: string;
  enabled: boolean;
  updatedAt?: string;
};

export type ApplicationStatus =
  | "saved"
  | "drafting"
  | "applied"
  | "interview"
  | "offer"
  | "rejected"
  | "archived";

export type ApplicationReviewState = "needs_review" | "approved_to_apply";

export type SavedJobRecord = {
  id: string;
  job: JobResult;
  createdAt: string;
  updatedAt: string;
};

export type ApplicationRecord = {
  id: string;
  job: JobResult;
  candidateSnapshot: CandidateProfile;
  generatedApplication: GeneratedApplication;
  status: ApplicationStatus;
  reviewState: ApplicationReviewState;
  reviewNotes: string;
  createdAt: string;
  updatedAt: string;
  appliedAt: string | null;
  notes: string;
  followUpAt: string | null;
  documentVersions: ApplicationDocumentVersion[];
};

export type ApplicationDocumentVersion = {
  id: string;
  createdAt: string;
  label: string;
  candidateSnapshot: CandidateProfile;
  generatedApplication: GeneratedApplication;
};

export type TrackerBootstrapResponse = {
  candidateProfile: (CandidateProfile & { updatedAt?: string }) | null;
  projectFacts: ProjectFact[];
  sourceConfigs: SourceConfig[];
  answerLibrary: AnswerLibraryEntry[];
  savedJobs: SavedJobRecord[];
  applications: ApplicationRecord[];
};

export type ScreeningAnswerResponse = {
  answer: string;
  notes: string[];
  generationMeta: {
    strategy: "llm" | "deterministic_fallback";
    providerName: string | null;
    model: string | null;
    configSource: string;
    fallbackReason?: string | null;
  };
};

export type ApplyPlanResponse = {
  adapter: "ashby" | "greenhouse" | "lever" | "manual" | "generic";
  submitMode: "manual_browser" | "unsupported";
  notes: string[];
  readinessChecks: Array<{
    label: string;
    status: "ready" | "needs_attention";
    detail: string;
  }>;
  detectedFields: string[];
  suggestedAnswers: Array<{
    question: string;
    answer: string;
  }>;
  nextSteps: string[];
};

export type ContextDemoDocument = {
  id: string;
  label: string;
  text: string;
};

export type ContextDemoResponse = {
  answer: string;
  completeness: "grounded" | "partial" | "insufficient_context";
  missingInformation: string[];
  citations: Array<{
    documentId: string;
    label: string;
    excerpt: string;
    score: number;
  }>;
  notes: string[];
  generationMeta: {
    strategy: "llm" | "deterministic_fallback";
    providerName: string | null;
    model: string | null;
    configSource: string;
    fallbackReason?: string | null;
  };
};
