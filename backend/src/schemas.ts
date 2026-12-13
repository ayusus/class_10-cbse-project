import { z } from "zod";
import { catalog, getChapter, getSubject, getSelectedSubjectIds } from "./catalog.js";

export const uuidSchema = z.string().uuid();
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Expected a valid ISO date.");
export const confidenceSchema = z.enum(["Weak", "Shaky", "Confident"]);
export const errorCauseSchema = z.enum([
  "Conceptual Gap",
  "Formula / Grammar Error",
  "Silly / Reading Error",
  "Time Pressure",
  "Diagram / Unit Missing",
]);
export const taskTypeSchema = z.enum([
  "Homework",
  "Sample Paper",
  "PYQ Drill",
  "Revision",
  "Pre-Board / Unit Test",
  "Portfolio / Internal",
  "Map & Diagram Practice",
  "Paper: Solve",
  "Paper: Read",
  "Paper: Solved",
  "Paper: Read Done",
  "Chapter Target",
  "Study Target",
]);
export const taskPrioritySchema = z.enum(["High", "Medium", "Low"]);
export const subjectIds = catalog.subjects.map((subject) => subject.id) as [string, ...string[]];
export const languageIds = catalog.languages as [string, ...string[]];

export const registerSchema = z.object({
  displayName: z.string().trim().min(1).max(48),
  email: z.string().trim().email().max(254),
  password: z.string().min(10).max(128),
  mathLevel: z.enum(["Standard", "Basic"]).default("Standard"),
  secondLanguage: z.enum(languageIds).default("french"),
  targetPercentage: z.number().min(1).max(100).default(95),
  dailyGoalHours: z.number().min(0.5).max(16).default(4),
  firstExamDate: dateSchema.nullable().optional(),
}).strict();

export const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
}).strict();

export const profilePatchSchema = z.object({
  displayName: z.string().trim().min(1).max(48).optional(),
  mathLevel: z.enum(["Standard", "Basic"]).optional(),
  secondLanguage: z.enum(languageIds).optional(),
  targetPercentage: z.number().min(1).max(100).optional(),
  subjectTargets: z.record(z.enum(subjectIds), z.number().min(1).max(100)).optional(),
  dailyGoalHours: z.number().min(0.5).max(16).optional(),
  firstExamDate: dateSchema.nullable().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, "Provide at least one profile field.");

export const taskCreateSchema = z.object({
  title: z.string().trim().min(1).max(160),
  subjectId: z.enum(subjectIds),
  chapterId: z.string().min(1).nullable().optional(),
  type: taskTypeSchema,
  dueDate: dateSchema,
  durationMinutes: z.number().int().refine((value) => [15, 30, 45, 60, 120, 180].includes(value)),
  priority: taskPrioritySchema.default("Medium"),
  timeBlock: z.enum(["Morning", "Afternoon", "Evening"]).nullable().optional(),
  subtasks: z.array(z.string().trim().min(1).max(120)).max(30).default([]),
}).strict();

export const taskPatchSchema = taskCreateSchema.partial().refine((value) => Object.keys(value).length > 0, "Provide at least one task field.");

const mediaSchema = z.array(z.object({
  type: z.enum(["image", "table", "diagram", "audio", "other"]).default("other"),
  alt: z.string().max(500).default(""),
  url: z.string().max(2048).optional(),
  data: z.string().max(200_000).optional(),
}).strict()).max(20).default([]);

export const questionImportSchema = z.object({
  externalId: z.string().trim().min(1).max(120),
  subjectId: z.enum(subjectIds),
  chapterId: z.string().min(1),
  marks: z.number().int().refine((value) => [1, 2, 3, 4, 5, 6].includes(value)),
  format: z.enum(["MCQ", "Assertion-Reason", "Case-Based", "Subjective"]),
  year: z.string().trim().min(1).max(64).optional(),
  paperSource: z.string().trim().min(1).max(200).optional(),
  mathsLevel: z.enum(["Standard", "Basic", "Both"]).optional(),
  question: z.string().trim().min(1).max(30_000),
  answer: z.string().max(30_000).default(""),
  steps: z.array(z.string().max(8_000)).max(50).default([]),
  options: z.array(z.string().max(2_000)).max(10).default([]),
  correctIndex: z.number().int().min(0).optional(),
  media: mediaSchema,
  metadata: z.record(z.string(), z.unknown()).default({}),
  isPYQ: z.literal(true),
}).strict().superRefine((question, context) => {
  const subject = getSubject(question.subjectId);
  const chapter = getChapter(question.chapterId);
  if (!subject || !chapter || chapter.subjectId !== question.subjectId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["chapterId"], message: "Chapter is not part of the selected subject." });
  }
  if (!question.year && !question.paperSource) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["paperSource"], message: "Source year or paper source is required for PYQ provenance." });
  }
  if (question.subjectId === "math" && !question.mathsLevel) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["mathsLevel"], message: "Math PYQs must specify Standard, Basic, or Both." });
  }
  if (question.subjectId !== "math" && question.mathsLevel) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["mathsLevel"], message: "Math level can only be set for Mathematics PYQs." });
  }
  if (question.correctIndex !== undefined && question.correctIndex >= question.options.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["correctIndex"], message: "correctIndex must refer to an imported option." });
  }
  if ((question.format === "MCQ" || question.format === "Assertion-Reason") &&
      (question.correctIndex === undefined || question.options.length < 2)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["options"], message: "Objective questions need at least two options and a correctIndex." });
  }
});

export const questionImportBatchSchema = z.array(questionImportSchema).min(1).max(500).superRefine((questions, context) => {
  const ids = questions.flatMap((question) => question.externalId ? [question.externalId] : []);
  if (new Set(ids).size !== ids.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "externalId values must be unique within an import batch." });
  }
});

export const attemptSchema = z.object({
  selectedOptionIndex: z.number().int().min(0).optional(),
  score: z.number().min(0).optional(),
  seconds: z.number().int().min(0).max(86_400).optional(),
  confidenceBefore: z.enum(["Sure", "Guessing"]).optional(),
  errorCause: errorCauseSchema.optional(),
}).strict();

export const mistakeCreateSchema = z.object({
  subjectId: z.enum(subjectIds),
  chapterId: z.string().min(1),
  description: z.string().trim().min(1).max(4_000),
  errorCause: errorCauseSchema,
  sourceYear: z.string().max(64).optional(),
  paperSource: z.string().max(200).optional(),
}).strict();

export const examDateSchema = z.object({
  subjectId: z.enum(subjectIds),
  examDate: dateSchema,
  paperLabel: z.string().max(120).optional(),
}).strict();

export const focusSessionSchema = z.object({
  taskId: uuidSchema.nullable().optional(),
  chapterId: z.string().min(1).nullable().optional(),
  subjectId: z.enum(subjectIds).nullable().optional(),
  minutes: z.number().int().min(1).max(240),
  energy: z.enum(["Locked In", "Distracted", "Fatigued"]).optional(),
  startedAt: z.string().datetime(),
  completedAt: z.string().datetime(),
  markTaskDone: z.boolean().optional(),
}).strict().refine((value) => Date.parse(value.completedAt) >= Date.parse(value.startedAt), {
  path: ["completedAt"],
  message: "completedAt must not precede startedAt.",
});

export const internalAssessmentSchema = z.object({
  subjectId: z.enum(subjectIds),
  component: z.enum(["Periodic Tests", "Multiple Assessment", "Portfolio", "Subject Enrichment", "Interdisciplinary Project"]),
  maximumMarks: z.number().min(0).max(20).default(5),
  achievedMarks: z.number().min(0).max(20).nullable().optional(),
  dueDate: dateSchema.nullable().optional(),
  notes: z.string().max(4_000).default(""),
}).strict();

export function validateProfileSubject(subjectId: string, secondLanguage: string): boolean {
  return getSelectedSubjectIds(secondLanguage).includes(subjectId);
}
