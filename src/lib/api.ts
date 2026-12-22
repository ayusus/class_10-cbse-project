import type {
  AiGeneratedPaperResponse,
  ArchivePyqItem,
  BoardPaperPyqResponse,
  CatalogResponse,
  ChapterChecklist,
  ChapterRow,
  ConfidenceDb,
  LanguageSectionKey,
  MathLevel,
  OverviewResponse,
  PaperCategory,
  PaperItem,
  PaperStatus,
  PyqQuestion,
  QuestionTypeKey,
  QuizBlueprintCounts,
  SecondLanguageId,
  StudentProfile,
  StudyTask,
  TutorTriggerContext,
} from "@/types";

// Keep Bearer token strictly in memory — NEVER in localStorage or sessionStorage
let memoryToken: string | null = null;
let authRecoveryHandler: (() => Promise<boolean>) | null = null;
let recoveryInFlight: Promise<boolean> | null = null;

export function setAuthToken(token: string | null): void {
  memoryToken = token;
}

export function getAuthToken(): string | null {
  return memoryToken;
}

export function setAuthRecoveryHandler(handler: (() => Promise<boolean>) | null): void {
  authRecoveryHandler = handler;
}

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

async function runSingleRecovery(): Promise<boolean> {
  if (!authRecoveryHandler) return false;
  if (!recoveryInFlight) {
    recoveryInFlight = authRecoveryHandler().finally(() => {
      recoveryInFlight = null;
    });
  }
  return recoveryInFlight;
}

async function executeFetch(path: string, init: RequestInit): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (memoryToken && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${memoryToken}`);
  }

  return fetch(path, {
    ...init,
    headers,
    credentials: "include",
  });
}

async function request<T>(path: string, init: RequestInit = {}, allowRetry = true): Promise<T> {
  const isAuthEndpoint = path.startsWith("/api/v1/auth/");
  let res: Response;

  try {
    res = await executeFetch(path, init);
  } catch (networkErr) {
    if (allowRetry) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return request<T>(path, init, false);
    }
    throw new ApiClientError(
      0,
      "NETWORK_ERROR",
      networkErr instanceof Error ? networkErr.message : "Network connection interrupted. Please try again.",
    );
  }

  // Transparently recover expired or cold-container 401 sessions and replay the request once
  if (res.status === 401 && allowRetry && !isAuthEndpoint && authRecoveryHandler) {
    const recovered = await runSingleRecovery();
    if (recovered) {
      return request<T>(path, init, false);
    }
  }

  // Transparently retry brief cold-start 502/503/504 serverless hiccups once
  if ((res.status === 502 || res.status === 503 || res.status === 504) && allowRetry && !path.includes("/tutor/chat") && !path.includes("/ai-generate")) {
    await new Promise((resolve) => setTimeout(resolve, 450));
    return request<T>(path, init, false);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  let payload: unknown;
  try {
    payload = isJson ? await res.json() : await res.text();
  } catch {
    throw new ApiClientError(
      res.status || 500,
      "INVALID_JSON",
      "The server returned an unreadable response. Please try again.",
    );
  }

  if (!res.ok) {
    const errBody =
      typeof payload === "object" && payload !== null
        ? (payload as { error?: string; code?: string })
        : {};
    throw new ApiClientError(
      res.status,
      errBody.code ?? "REQUEST_FAILED",
      errBody.error ?? `Request failed (${res.status})`,
    );
  }

  // Guard against reverse proxies (e.g. nginx 503->200 HTML page or SPA index.html fallback)
  if (!isJson && path.startsWith("/api/")) {
    const textBody = typeof payload === "string" ? payload : "";
    if (allowRetry && textBody.includes("Starting Server")) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return request<T>(path, init, false);
    }
    throw new ApiClientError(
      500,
      "INVALID_API_RESPONSE",
      "The API server did not return a valid JSON response. Please try again or check your deployment environment variables.",
    );
  }

  return payload as T;
}

export const api = {
  getCatalog: () => request<CatalogResponse>("/api/v1/catalog"),

  getSession: () =>
    request<{
      authenticated: boolean;
      accessToken?: string;
      profile?: StudentProfile;
    }>("/api/v1/auth/session"),

  quickStart: async (input: {
    displayName: string;
    mathLevel: MathLevel;
    secondLanguage: SecondLanguageId;
  }) => {
    const data = await request<{
      accessToken: string;
      profile: StudentProfile;
    }>("/api/v1/auth/quick-start", {
      method: "POST",
      body: JSON.stringify(input),
    });
    setAuthToken(data.accessToken);
    return data;
  },

  logout: async () => {
    await request<{ ok: boolean }>("/api/v1/auth/logout", { method: "POST" });
    setAuthToken(null);
  },

  getOverview: () => request<OverviewResponse>("/api/v1/overview"),

  updateProfile: (patch: Partial<StudentProfile>) =>
    request<StudentProfile>("/api/v1/profile", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  getChapters: (subjectId?: string, secondLanguage?: SecondLanguageId, mathLevel?: MathLevel) => {
    const sp = new URLSearchParams();
    if (subjectId) sp.set("subjectId", subjectId);
    if (secondLanguage) sp.set("secondLanguage", secondLanguage);
    if (mathLevel) sp.set("mathLevel", mathLevel);
    const qs = sp.toString();
    return request<{ chapters: ChapterRow[]; count: number }>(`/api/v1/chapters${qs ? `?${qs}` : ""}`);
  },

  updateChapterProgress: (
    chapterId: string,
    patch: {
      completed?: boolean;
      confidence?: ConfidenceDb;
      checklist?: ChapterChecklist;
      notes?: string;
    },
  ) =>
    request<Record<string, unknown>>(
      `/api/v1/chapters/${encodeURIComponent(chapterId)}/progress`,
      {
        method: "PATCH",
        body: JSON.stringify(patch),
      },
    ),

  getTasks: () => request<{ tasks: StudyTask[] }>("/api/v1/tasks?limit=100"),

  createTask: (input: {
    title: string;
    subjectId: string;
    chapterId?: string | null;
    type: string;
    dueDate: string;
    durationMinutes: number;
    priority: "High" | "Medium" | "Low";
    subtasks?: Array<{ title: string; done: boolean }>;
  }) =>
    request<StudyTask>("/api/v1/tasks", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  updateTask: (
    taskId: string,
    patch: {
      title?: string;
      type?: string;
      subtasks?: Array<{ title: string; done: boolean }>;
    },
  ) =>
    request<StudyTask>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),

  toggleTaskComplete: (taskId: string, completed: boolean) =>
    request<StudyTask>(`/api/v1/tasks/${encodeURIComponent(taskId)}/complete`, {
      method: "POST",
      body: JSON.stringify({ completed }),
    }),

  deleteTask: (taskId: string) =>
    request<void>(`/api/v1/tasks/${encodeURIComponent(taskId)}`, {
      method: "DELETE",
    }),

  logFocusSession: (input: {
    taskId?: string | null;
    chapterId?: string | null;
    subjectId?: string | null;
    minutes: number;
    startedAt: string;
    completedAt: string;
    markTaskDone?: boolean;
  }) =>
    request<{ session: Record<string, unknown> }>("/api/v1/focus-sessions", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getQuestions: (
    params: {
      subjectId?: string;
      chapterId?: string;
      marks?: number;
      year?: string;
      status?: string;
      search?: string;
      limit?: number;
    } = {},
  ) => {
    const sp = new URLSearchParams();
    sp.set("includeAnswers", "true");
    sp.set("limit", String(params.limit ?? 120));
    if (params.subjectId) sp.set("subjectId", params.subjectId);
    if (params.chapterId) sp.set("chapterId", params.chapterId);
    if (params.marks) sp.set("marks", String(params.marks));
    if (params.year) sp.set("year", params.year);
    if (params.status) sp.set("status", params.status);
    if (params.search) sp.set("search", params.search);
    return request<{ questions: PyqQuestion[]; count: number }>(
      `/api/v1/questions?${sp.toString()}`,
    );
  },

  toggleBookmark: (questionId: string, bookmarked: boolean) =>
    request<{ id: string; bookmarked: boolean }>(
      `/api/v1/questions/${encodeURIComponent(questionId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ bookmarked }),
      },
    ),

  generateQuiz: (input: {
    mode: "smart" | "missed" | "board";
    subjectId?: string;
    chapterId?: string;
    weakOnly?: boolean;
    count?: number;
    pyqsOnly?: boolean;
  }) =>
    request<{
      mode: string;
      count: number;
      totalMarks: number;
      questions: PyqQuestion[];
    }>("/api/v1/quiz/generate", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  generateCustomPyqQuiz: (input: {
    subjectId: string;
    chapterId?: string;
    chapterIds?: string[];
    languageSection?: LanguageSectionKey;
    languageSections?: LanguageSectionKey[];
    includeInTextFacts?: boolean;
    counts: QuizBlueprintCounts;
    profileContext?: {
      displayName?: string;
      mathLevel?: MathLevel;
      secondLanguage?: SecondLanguageId;
      targetPercentage?: number;
    };
  }) =>
    request<{
      subjectId: string;
      count: number;
      totalMarks: number;
      shortfalls: Array<{ questionType: QuestionTypeKey; requested: number; available: number }>;
      questions: ArchivePyqItem[];
    }>("/api/v1/quiz/custom", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  generateBoardPaperFromPyqs: (input: {
    subjectId: string;
    chapterIds?: string[];
    includeInTextFacts?: boolean;
    profileContext?: {
      displayName?: string;
      mathLevel?: MathLevel;
      secondLanguage?: SecondLanguageId;
      targetPercentage?: number;
    };
  }) =>
    request<BoardPaperPyqResponse>("/api/v1/quiz/board-paper-pyqs", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getBlueprint: (subjectId: string) =>
    request<{
      subjectId: string;
      maxMarks: number;
      durationMinutes: number;
      hasAssertionReasoning: boolean;
      allowedQuestionTypes: QuestionTypeKey[];
      generalInstructions: string[];
      sections: Array<{
        sectionCode: string;
        sectionTitle: string;
        sectionInstruction: string;
        questionType: QuestionTypeKey;
        languageSection?: LanguageSectionKey;
        marksPerQuestion: 1 | 2 | 3 | 4 | 5 | 6;
        count: number;
      }>;
    }>(`/api/v1/blueprints/${encodeURIComponent(subjectId)}`),

  generateAiQuiz: (input: {
    subjectId: string;
    chapterId?: string;
    chapterIds?: string[];
    languageSection?: LanguageSectionKey;
    languageSections?: LanguageSectionKey[];
    mode: "quiz" | "paper";
    exactBoardStructure?: boolean;
    paperStyle?: "sqp" | "board_exam";
    bilingualHindi?: boolean;
    includeVisuallyImpaired?: boolean;
    difficulty: "NCERT Direct" | "Board Standard" | "High Competency";
    includeInTextFacts?: boolean;
    counts: QuizBlueprintCounts;
    slotIndices?: number[];
    profileContext?: {
      displayName?: string;
      mathLevel?: MathLevel;
      secondLanguage?: SecondLanguageId;
      targetPercentage?: number;
    };
  }) =>
    request<AiGeneratedPaperResponse>("/api/v1/quiz/ai-generate", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  submitAttempt: (
    questionId: string,
    input: {
      selectedOptionIndex?: number;
      score?: number;
      seconds?: number;
      errorCause?: string;
    },
  ) =>
    request<{
      isCorrect: boolean;
      score: number;
      questionStatus: "Unsolved" | "Mistake" | "Mastered";
      consecutiveCorrect: number;
      updatedConfidence: ConfidenceDb;
      chapterAccuracy: number;
    }>(`/api/v1/questions/${encodeURIComponent(questionId)}/attempts`, {
      method: "POST",
      body: JSON.stringify(input),
    }),

  getPyqArchive: (
    params: {
      subjectId?: string;
      chapterId?: string;
      chapterIds?: string[];
      languageSection?: LanguageSectionKey;
      languageSections?: LanguageSectionKey[];
      questionType?: QuestionTypeKey;
      marks?: number;
      search?: string;
      includeInTextFacts?: boolean;
      secondLanguage?: SecondLanguageId;
      limit?: number;
      offset?: number;
    } = {},
  ) => {
    const sp = new URLSearchParams();
    if (params.subjectId) sp.set("subjectId", params.subjectId);
    if (params.chapterId) sp.set("chapterId", params.chapterId);
    if (params.chapterIds && params.chapterIds.length > 0) {
      sp.set("chapterIds", params.chapterIds.join(","));
    }
    if (params.languageSection) sp.set("languageSection", params.languageSection);
    if (params.languageSections && params.languageSections.length > 0) {
      sp.set("languageSections", params.languageSections.join(","));
    }
    if (params.questionType) sp.set("questionType", params.questionType);
    if (params.marks) sp.set("marks", String(params.marks));
    if (params.search) sp.set("search", params.search);
    if (params.secondLanguage) sp.set("secondLanguage", params.secondLanguage);
    if (params.includeInTextFacts !== undefined) {
      sp.set("includeInTextFacts", params.includeInTextFacts ? "true" : "false");
    }
    sp.set("limit", String(params.limit ?? 20));
    sp.set("offset", String(params.offset ?? 0));
    return request<{
      totalInScope: number;
      total: number;
      subjectCounts: Record<string, number>;
      sectionCounts: Record<string, number>;
      chapterCounts: Record<string, number>;
      typeCounts: Record<string, number>;
      allowedQuestionTypes?: QuestionTypeKey[];
      items: ArchivePyqItem[];
    }>(`/api/v1/pyq-archive?${sp.toString()}`);
  },

  getPapers: (
    params: {
      subjectId?: string;
      category?: PaperCategory;
      status?: PaperStatus;
      secondLanguage?: SecondLanguageId;
      mathLevel?: MathLevel;
    } = {},
  ) => {
    const sp = new URLSearchParams();
    if (params.subjectId) sp.set("subjectId", params.subjectId);
    if (params.category) sp.set("category", params.category);
    if (params.status) sp.set("status", params.status);
    if (params.secondLanguage) sp.set("secondLanguage", params.secondLanguage);
    if (params.mathLevel) sp.set("mathLevel", params.mathLevel);
    const qs = sp.toString();
    return request<{
      papers: PaperItem[];
      summary: { total: number; done: number; solved: number; read: number };
    }>(`/api/v1/papers${qs ? `?${qs}` : ""}`);
  },

  updatePaperStatus: (paperId: string, status: PaperStatus, notes?: string) =>
    request<{ paper_id: string; status: PaperStatus; notes: string; updated_at: string }>(
      `/api/v1/papers/${encodeURIComponent(paperId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ status, ...(notes !== undefined ? { notes } : {}) }),
      },
    ),

  tutorChat: (input: {
    message: string;
    history: Array<{ role: "user" | "model"; text: string }>;
    mode: TutorTriggerContext["mode"];
    subjectId?: string;
    chapterId?: string;
    questionId?: string;
    profileContext?: {
      displayName?: string;
      mathLevel?: MathLevel;
      secondLanguage?: SecondLanguageId;
      targetPercentage?: number;
    };
    recentQuizSummary?: TutorTriggerContext["recentQuizSummary"];
  }) =>
    request<{
      reply: string;
      referencedPyqs: Array<{ source: string; chapter: string; snippet: string }>;
    }>("/api/v1/tutor/chat", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  exportBackup: () => request<Record<string, unknown>>("/api/v1/backup"),

  importBackup: (data: Record<string, unknown>) =>
    request<{ restored: boolean; profile: StudentProfile }>("/api/v1/backup/import", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
