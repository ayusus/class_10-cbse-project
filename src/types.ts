export type MathLevel = "Standard" | "Basic";
export type SecondLanguageId = "french" | "hindi-a" | "hindi-b" | "sanskrit";
export type ConfidenceDb = "Weak" | "Shaky" | "Confident";
export type ConfidenceUi = "Weak" | "Okay" | "Strong";
export type MainTab = "today" | "syllabus" | "practice" | "archive" | "revision" | "vault" | "leaderboard";

export const QUESTION_TYPES = [
  "MCQ",
  "Assertion-Reasoning",
  "1-Marker",
  "2-Marker",
  "3-Marker",
  "4-Marker",
  "5-Marker",
  "6-Marker",
  "Case-Study",
  "Competency",
  "Picture-Based",
] as const;

export type QuestionTypeKey = (typeof QUESTION_TYPES)[number];

export const ALLOWED_TYPES_BY_SUBJECT: Record<string, QuestionTypeKey[]> = {
  math: ["MCQ", "Assertion-Reasoning", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  science: ["MCQ", "Assertion-Reasoning", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  sst: ["MCQ", "Assertion-Reasoning", "Picture-Based", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  english: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "5-Marker", "6-Marker", "Competency"],
  "hindi-a": ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "6-Marker", "Competency"],
  "hindi-b": ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "6-Marker", "Competency"],
  french: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "5-Marker", "Competency"],
  sanskrit: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "Picture-Based", "Competency"],
};

export function getAllowedQuestionTypes(subjectId: string): QuestionTypeKey[] {
  return ALLOWED_TYPES_BY_SUBJECT[subjectId] ?? ALLOWED_TYPES_BY_SUBJECT.science;
}

export function subjectAllowsAssertionReasoning(subjectId: string): boolean {
  return getAllowedQuestionTypes(subjectId).includes("Assertion-Reasoning");
}

export const LANGUAGE_SECTIONS = [
  "Unseen Comprehension",
  "Writing",
  "Grammar",
  "Literature",
] as const;

export type LanguageSectionKey = (typeof LANGUAGE_SECTIONS)[number];

export const LANGUAGE_SECTION_UI_LABELS: Record<LanguageSectionKey, string> = {
  "Unseen Comprehension": "Paragraph",
  Writing: "Writing",
  Grammar: "Grammar",
  Literature: "Literature",
};

export const LANGUAGE_SUBJECT_IDS = new Set(["english", "french", "hindi-a", "hindi-b", "sanskrit"]);

export type QuizBlueprintCounts = Partial<Record<QuestionTypeKey, number>>;

export type PaperCategory = "Board Paper" | "Sample Paper (SQP)" | "Marking Scheme" | "Practice Paper";
export type PaperStatus = "Not Started" | "Read" | "Solved" | "Done";

export interface PaperItem {
  id: string;
  subjectId: string;
  title: string;
  year: string;
  category: PaperCategory;
  code: string;
  maxMarks: number;
  durationMinutes: number;
  mathsLevel?: "Standard" | "Basic" | "Both";
  officialUrl: string;
  markingSchemeUrl?: string;
  qpSets?: string[];
  fileKind?: "pdf" | "zip";
  notes: string;
  status: PaperStatus;
  userNotes: string;
  updatedAt: string | null;
}

export interface StudentProfile {
  displayName: string;
  mathLevel: MathLevel;
  secondLanguage: SecondLanguageId;
  targetPercentage: number;
  subjectTargets?: Record<string, number>;
  dailyGoalHours: number;
  firstExamDate: string | null;
}

export interface CatalogChapter {
  id: string;
  name: string;
  highYield: boolean;
  deletedNote?: string;
}

export interface CatalogUnit {
  unit: string;
  marks: number;
  chapters: CatalogChapter[];
}

export interface CatalogSubject {
  id: string;
  name: string;
  code: string;
  theoryMarks: number;
  internalMarks: number;
  units: CatalogUnit[];
}

export interface CatalogResponse {
  class: string;
  compulsorySubjects: CatalogSubject[];
  languageOptions: CatalogSubject[];
  mathsLevels: MathLevel[];
  questionFormats: string[];
}

export interface ChapterChecklist {
  read?: boolean;
  revised?: boolean;
  boardReady?: boolean;
  pyqs?: boolean;
}

export interface ChapterRow {
  id: string;
  subject_id: string;
  subject_name: string;
  unit_name: string;
  unit_marks: number;
  name: string;
  high_yield: boolean;
  deleted_note: string | null;
  completed: boolean;
  confidence: ConfidenceDb;
  pinned: boolean;
  checklist: ChapterChecklist;
  notes: string;
  last_review_at: string | null;
  next_review_at: string | null;
  pyq_total: number;
  pyq_solved: number;
  pyq_missed: number;
  attempts: number;
  accuracy: number | null;
  avg_seconds: number;
}

export interface StudyTask {
  id: string;
  title: string;
  subject_id: string;
  subject_name?: string;
  chapter_id: string | null;
  chapter_name?: string | null;
  task_type: string;
  due_date: string;
  duration_minutes: number;
  priority: "High" | "Medium" | "Low";
  completed_at: string | null;
  subtasks?: Array<{ title: string; done: boolean }>;
}

export interface PyqSubQuestion {
  label: string;
  prompt: string;
  marks: number;
  answer: string;
}

export interface PyqQuestion {
  id: string;
  external_id: string | null;
  subject_id: string;
  subject_name: string;
  chapter_id: string;
  chapter_name: string;
  unit_marks?: number;
  marks: number;
  format: "MCQ" | "Assertion-Reason" | "Case-Based" | "Subjective";
  source_year: string | null;
  paper_source: string | null;
  maths_level: "Standard" | "Basic" | "Both" | null;
  prompt: string;
  answer?: string;
  markingScheme?: string[];
  options: string[];
  correctIndex?: number | null;
  status: "Unsolved" | "Mistake" | "Mastered";
  bookmarked: boolean;
  metadata: {
    explanation?: string;
    passage?: string;
    subQuestions?: PyqSubQuestion[];
    stepMarks?: number[];
    topic?: string;
    consecutiveCorrect?: number;
  };
}

export interface ArchivePyqItem {
  id: string;
  subjectId: string;
  subjectLabel: string;
  chapterId: string | null;
  chapterTitle: string;
  subtopic: string;
  languageSection: LanguageSectionKey | null;
  category: string;
  questionType: QuestionTypeKey;
  marks: 1 | 2 | 3 | 4 | 5 | 6;
  source: string;
  year: string;
  prompt: string;
  options: string[];
  correctIndex?: number | null;
  answer?: string;
  markingScheme?: string[];
  passage?: string;
  isInTextFact: boolean;
  origin: "uploaded" | "curated";
}

export interface AiGeneratedQuestion {
  id: string;
  subjectId: string;
  chapterId: string | null;
  chapterTitle: string;
  questionType: QuestionTypeKey;
  marks: 1 | 2 | 3 | 4 | 5 | 6;
  sectionLabel: string;
  prompt: string;
  promptHindi?: string;
  orPrompt?: string;
  orPromptHindi?: string;
  passage?: string;
  passageHindi?: string;
  options: string[];
  optionsHindi?: string[];
  visuallyImpairedPrompt?: string;
  visuallyImpairedPromptHindi?: string;
  correctIndex: number | null;
  answer: string;
  markingScheme: string[];
  cbseGuidelineNote: string;
}

export interface AiGeneratedPaperResponse {
  title: string;
  subjectLabel: string;
  totalMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  questions: AiGeneratedQuestion[];
}

export interface BoardPaperPyqQuestion extends ArchivePyqItem {
  sectionCode: string;
  sectionTitle: string;
  sectionInstruction: string;
  questionNumber: number;
}

export interface BoardPaperPyqResponse {
  title: string;
  subjectLabel: string;
  maxMarks: number;
  actualMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  sections: Array<{
    sectionCode: string;
    sectionTitle: string;
    sectionInstruction: string;
    marksTotal: number;
    questions: BoardPaperPyqQuestion[];
  }>;
  questions: BoardPaperPyqQuestion[];
  shortfalls: Array<{ sectionTitle: string; requested: number; available: number }>;
}

export interface TopWeakChapter {
  chapter_id: string;
  name: string;
  subject_id: string;
  subject_name: string;
  unit_marks: number;
  confidence: ConfidenceDb;
  attempts: number;
  accuracy: number | null;
}

export interface OverviewResponse {
  profile: StudentProfile;
  daysToBoards: number;
  projectedScore: number;
  chapters: {
    total: number;
    completed: number;
    due: number;
  };
  questions: {
    total: number;
    solved: number;
    missed: number;
    attempts: number;
    correct: number;
  };
  papers?: {
    total: number;
    done: number;
    read: number;
  };
  tasksToday: {
    completed: number;
    total: number;
  };
  minutesThisWeek: number;
  minutesToday: number;
  targetWeeklyMinutes: number;
  topWeakChapters: TopWeakChapter[];
}

export interface TutorMessage {
  id: string;
  role: "user" | "model";
  text: string;
  referencedPyqs?: Array<{ source: string; chapter: string; snippet: string }>;
}

export interface TutorTriggerContext {
  mode: "general" | "test_analysis" | "weakness_plan" | "explain_chapter" | "pyq_help";
  subjectId?: string;
  chapterId?: string;
  questionId?: string;
  initialPrompt?: string;
  label?: string;
  recentQuizSummary?: {
    mode: string;
    totalQuestions: number;
    correctCount: number;
    scoreEarned: number;
    totalMarks: number;
    avgSeconds: number;
    weakChapters: string[];
  };
}

export interface PracticeLaunchConfig {
  mode: "uploaded" | "ai" | "board_pyq" | "board" | "missed";
  subjectId?: string;
  chapterId?: string;
  chapterIds?: string[];
  languageSection?: LanguageSectionKey;
  autoStart?: boolean;
}

export function dbToUiConfidence(c: ConfidenceDb): ConfidenceUi {
  if (c === "Weak") return "Weak";
  if (c === "Confident") return "Strong";
  return "Okay";
}

export function uiToDbConfidence(c: ConfidenceUi): ConfidenceDb {
  if (c === "Weak") return "Weak";
  if (c === "Strong") return "Confident";
  return "Shaky";
}

export function formatSubjectLabel(subjectId: string, mathLevel: MathLevel): string {
  switch (subjectId) {
    case "english":
      return "English (184)";
    case "math":
      return mathLevel === "Basic" ? "Maths Basic (241)" : "Maths Standard (041)";
    case "science":
      return "Science (086)";
    case "sst":
      return "Social Science (087)";
    case "french":
      return "French (018)";
    case "hindi-a":
      return "Hindi Course A (002)";
    case "hindi-b":
      return "Hindi Course B (085)";
    case "sanskrit":
      return "Sanskrit (122)";
    default:
      return subjectId;
  }
}

export function inferUnitLanguageSection(subjectId: string, unitName: string): LanguageSectionKey | null {
  if (!LANGUAGE_SUBJECT_IDS.has(subjectId)) return null;
  const hay = unitName.toLowerCase();
  if (hay.includes("unseen") || hay.includes("reading") || hay.includes("comprehension")) {
    return "Unseen Comprehension";
  }
  if (hay.includes("writing")) {
    return "Writing";
  }
  if (hay.includes("grammar")) {
    return "Grammar";
  }
  return "Literature";
}
