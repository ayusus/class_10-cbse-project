import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { randomBytes, randomUUID } from "node:crypto";
import type { Pool } from "pg";
import { z, ZodError } from "zod";
import type { AppConfig } from "./config.js";
import { catalog, getChapter, getSubject, getSelectedSubjectIds } from "./catalog.js";
import { inTransaction } from "./db.js";
import { buildRevisionSchedule, nextSm2Review, type Confidence, type ScheduleCandidate } from "./logic.js";
import { getPyqsForProfile } from "./pyqBank.js";
import {
  attemptSchema,
  dateSchema,
  examDateSchema,
  focusSessionSchema,
  internalAssessmentSchema,
  languageIds,
  loginSchema,
  mistakeCreateSchema,
  profilePatchSchema,
  questionImportBatchSchema,
  registerSchema,
  taskCreateSchema,
  taskPatchSchema,
  uuidSchema,
  errorCauseSchema,
} from "./schemas.js";
import { generateAiCbseQuiz } from "./aiQuizGenerator.js";
import { getBoardPaperBlueprint } from "./cbseBlueprints.js";
import { CBSE_PAPERS_CATALOG, getPapersForProfile } from "./papersCatalog.js";
import { extractPdfFromRemoteZip, findCatalogPaperById } from "./cbseZipPdf.js";
import { runCbseTutorChat } from "./tutor.js";
import {
  buildBoardPaperFromPyqs,
  buildCustomUploadedQuiz,
  getUploadedPyqArchive,
  LANGUAGE_SECTIONS,
  QUESTION_TYPES,
  queryUploadedPyqs,
} from "./uploadedPyqLoader.js";

type Dependencies = { pool: Pool; config: AppConfig };
type JwtUserClaims = {
  sub: string;
  email: string;
  displayName?: string;
  mathLevel?: "Standard" | "Basic";
  secondLanguage?: string;
  firstExamDate?: string | null;
  targetPercentage?: number;
  dailyGoalHours?: number;
};
type UserRequest = FastifyRequest & { user: JwtUserClaims };
type ErrorBody = { error: string; code: string; details?: unknown };

class ApiError extends Error {
  constructor(readonly statusCode: number, readonly code: string, message: string, readonly details?: unknown) {
    super(message);
  }
}

const SESSION_COOKIE = "cbse_prep_session";
const confidenceSchema = z.enum(["Weak", "Shaky", "Confident"]);
const booleanQuerySchema = z.enum(["true", "false"]).transform((value) => value === "true");
const questionStatusSchema = z.enum(["Unsolved", "Mistake", "Mastered"]);
const errorStatusSchema = z.enum(["Unresolved", "Retested & Cleared"]);

const quickStartSchema = z.object({
  displayName: z.string().trim().min(1).max(48),
  mathLevel: z.enum(["Standard", "Basic"]).default("Standard"),
  secondLanguage: z.enum(languageIds).default("french"),
}).strict();

const quizGenerateSchema = z.object({
  mode: z.enum(["smart", "missed", "board"]).default("smart"),
  subjectId: z.string().optional(),
  chapterId: z.string().optional(),
  weakOnly: z.boolean().default(false),
  count: z.number().int().min(1).max(40).default(10),
  pyqsOnly: z.boolean().default(true),
}).strict();

const paperStatusSchema = z.enum(["Not Started", "Read", "Solved", "Done"]);
const questionTypeSchema = z.enum(QUESTION_TYPES);
const languageSectionSchema = z.enum(LANGUAGE_SECTIONS);

const customQuizCountsSchema = z.record(questionTypeSchema, z.number().int().min(0).max(30));

const profileContextSchema = z.object({
  displayName: z.string().trim().max(48).optional(),
  mathLevel: z.enum(["Standard", "Basic"]).optional(),
  secondLanguage: z.enum(languageIds).optional(),
  targetPercentage: z.number().min(1).max(100).optional(),
}).optional();

const customPyqQuizSchema = z.object({
  subjectId: z.string().min(1),
  chapterId: z.string().optional(),
  chapterIds: z.array(z.string().min(1)).max(40).optional(),
  languageSection: languageSectionSchema.optional(),
  languageSections: z.array(languageSectionSchema).max(4).optional(),
  includeInTextFacts: z.boolean().default(true),
  counts: customQuizCountsSchema,
  profileContext: profileContextSchema,
}).strict();

const aiQuizGenerateSchema = z.object({
  subjectId: z.string().min(1),
  chapterId: z.string().optional(),
  chapterIds: z.array(z.string().min(1)).max(40).optional(),
  languageSection: languageSectionSchema.optional(),
  languageSections: z.array(languageSectionSchema).max(4).optional(),
  mode: z.enum(["quiz", "paper"]).default("quiz"),
  exactBoardStructure: z.boolean().default(false),
  paperStyle: z.enum(["sqp", "board_exam"]).default("sqp"),
  bilingualHindi: z.boolean().default(false),
  includeVisuallyImpaired: z.boolean().default(false),
  difficulty: z.enum(["NCERT Direct", "Board Standard", "High Competency"]).default("Board Standard"),
  includeInTextFacts: z.boolean().default(true),
  counts: customQuizCountsSchema.default({}),
  slotIndices: z.array(z.number().int().min(0).max(20)).max(12).optional(),
  profileContext: profileContextSchema,
}).strict();

const boardPaperPyqSchema = z.object({
  subjectId: z.string().min(1),
  chapterIds: z.array(z.string().min(1)).max(40).optional(),
  includeInTextFacts: z.boolean().default(true),
  profileContext: profileContextSchema,
}).strict();

const tutorChatSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z.array(z.object({
    role: z.enum(["user", "model"]),
    text: z.string().max(16000),
  }).strict()).max(20).default([]),
  mode: z.enum(["general", "test_analysis", "weakness_plan", "explain_chapter", "pyq_help"]).default("general"),
  subjectId: z.string().max(40).optional(),
  chapterId: z.string().max(80).optional(),
  questionId: z.string().max(120).optional(),
  profileContext: profileContextSchema,
  recentQuizSummary: z.object({
    mode: z.string().max(40),
    totalQuestions: z.number().int().min(0),
    correctCount: z.number().int().min(0),
    scoreEarned: z.number().min(0),
    totalMarks: z.number().min(0),
    avgSeconds: z.number().min(0),
    weakChapters: z.array(z.string().max(120)).max(20),
  }).strict().optional(),
}).strict();

function toIsoDate(value: unknown): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  const str = String(value);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function parseCookies(header: string | undefined): Record<string, string> {
  if (!header) return {};
  const result: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function setSessionCookie(request: FastifyRequest, reply: FastifyReply, token: string): void {
  const isHttps = request.protocol === "https" || request.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "Max-Age=7776000",
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax",
  ];
  reply.header("Set-Cookie", parts.join("; "));
}

function clearSessionCookie(request: FastifyRequest, reply: FastifyReply): void {
  const isHttps = request.protocol === "https" || request.headers["x-forwarded-proto"] === "https";
  const parts = [
    `${SESSION_COOKIE}=`,
    "Path=/",
    "HttpOnly",
    "Max-Age=0",
    isHttps ? "SameSite=None; Secure; Partitioned" : "SameSite=Lax",
  ];
  reply.header("Set-Cookie", parts.join("; "));
}

function requireProfileSubject(subjectId: string, language: string): void {
  if (!getSubject(subjectId) || !getSelectedSubjectIds(language).includes(subjectId)) {
    throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Choose one of the four compulsory subjects or the student's selected second language.");
  }
}

function requireChapterForSubject(chapterId: string | null | undefined, subjectId: string): void {
  if (!chapterId) return;
  const chapter = getChapter(chapterId);
  if (!chapter || chapter.subjectId !== subjectId) {
    throw new ApiError(400, "CHAPTER_SUBJECT_MISMATCH", "The chapter does not belong to the selected subject.");
  }
}

const DEFAULT_BOARD_EXAM_DATE = "2027-02-17";

function normalizeFirstExamDate(raw: string | null | undefined): string {
  if (!raw || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  // Automatically upgrade legacy default dates (Feb 15) to the official Feb 17, 2027 board start date
  if (raw === "2027-02-15" || raw === "2026-02-15") {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  return raw;
}

function defaultFirstExamDate(): string {
  const now = new Date();
  const target2027 = Date.UTC(2027, 1, 17);
  if (now.getTime() <= target2027) {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  const year = now.getUTCFullYear();
  const thisYearDate = Date.UTC(year, 1, 17);
  return `${year + (now.getTime() > thisYearDate ? 1 : 0)}-02-17`;
}

function tokenFor(
  app: FastifyInstance,
  user: {
    id: string;
    email: string;
    displayName?: string;
    mathLevel?: "Standard" | "Basic";
    secondLanguage?: string;
    firstExamDate?: string | null;
    targetPercentage?: number;
    dailyGoalHours?: number;
  },
  expiresIn: string,
): string {
  const payload: JwtUserClaims = {
    sub: user.id,
    email: user.email,
    ...(user.displayName ? { displayName: user.displayName } : {}),
    ...(user.mathLevel ? { mathLevel: user.mathLevel } : {}),
    ...(user.secondLanguage ? { secondLanguage: user.secondLanguage } : {}),
    ...(user.firstExamDate !== undefined ? { firstExamDate: user.firstExamDate } : {}),
    ...(user.targetPercentage !== undefined ? { targetPercentage: user.targetPercentage } : {}),
    ...(user.dailyGoalHours !== undefined ? { dailyGoalHours: user.dailyGoalHours } : {}),
  };
  return app.jwt.sign(payload, { expiresIn });
}

function normalizeSubjectTargets(
  raw: unknown,
  secondLanguage: string,
  fallbackPct: number,
): Record<string, number> {
  const active = getSelectedSubjectIds(secondLanguage);
  const existing = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const result: Record<string, number> = {};
  for (const sid of active) {
    const val = Number(existing[sid]);
    result[sid] = Number.isFinite(val) && val >= 1 && val <= 100 ? Math.round(val * 100) / 100 : Math.round(fallbackPct * 100) / 100;
  }
  return result;
}

function profilePublic(row: Record<string, unknown>) {
  const secondLanguage = String(row.second_language);
  const targetPercentage = Number(row.target_percentage);
  return {
    displayName: String(row.display_name),
    mathLevel: String(row.math_level) as "Standard" | "Basic",
    secondLanguage,
    targetPercentage,
    subjectTargets: normalizeSubjectTargets(row.subject_targets, secondLanguage, targetPercentage),
    dailyGoalHours: Number(row.daily_goal_hours),
    firstExamDate: normalizeFirstExamDate(toIsoDate(row.first_exam_date)),
  };
}

function questionPublic(row: Record<string, unknown>, includeAnswers: boolean) {
  const {
    answer_text,
    marking_scheme,
    correct_index,
    options,
    metadata,
    media,
    ...publicQuestion
  } = row;
  return {
    ...publicQuestion,
    ...(includeAnswers ? { answer: answer_text, markingScheme: marking_scheme, correctIndex: correct_index } : {}),
    options: Array.isArray(options) ? options : [],
    metadata: metadata && typeof metadata === "object" ? metadata : {},
    media: Array.isArray(media) ? media : [],
  };
}

async function ensureUserProvisioned(pool: Pool, claims: JwtUserClaims): Promise<void> {
  const existing = await pool.query("SELECT user_id FROM profiles WHERE user_id = $1", [claims.sub]);
  if (existing.rows[0]) return;

  const displayName = (claims.displayName && claims.displayName.trim().slice(0, 48)) || "Student";
  const mathLevel: "Standard" | "Basic" = claims.mathLevel === "Basic" ? "Basic" : "Standard";
  const secondLanguage =
    claims.secondLanguage && catalog.languages.includes(claims.secondLanguage)
      ? claims.secondLanguage
      : "french";
  const targetPercentage =
    typeof claims.targetPercentage === "number" && claims.targetPercentage >= 1 && claims.targetPercentage <= 100
      ? claims.targetPercentage
      : 95;
  const dailyGoalHours =
    typeof claims.dailyGoalHours === "number" && claims.dailyGoalHours >= 0.5 && claims.dailyGoalHours <= 16
      ? claims.dailyGoalHours
      : 3;
  const firstExamDate = normalizeFirstExamDate(claims.firstExamDate);
  const email = claims.email || `student-${claims.sub.slice(0, 8)}@class10.local`;

  await inTransaction(pool, async (client) => {
    await client.query(
      "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING",
      [claims.sub, email, "serverless-rehydrated"],
    );
    await client.query(
      `INSERT INTO profiles (user_id, display_name, math_level, second_language, target_percentage, daily_goal_hours, first_exam_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id) DO NOTHING`,
      [claims.sub, displayName, mathLevel, secondLanguage, targetPercentage, dailyGoalHours, firstExamDate],
    );
  });
  await seedUserPyqs(pool, claims.sub, secondLanguage, mathLevel);
}

async function getProfile(pool: Pool, userId: string): Promise<Record<string, unknown>> {
  const result = await pool.query("SELECT * FROM profiles WHERE user_id = $1", [userId]);
  if (!result.rows[0]) throw new ApiError(404, "PROFILE_NOT_FOUND", "Student profile was not found.");
  return result.rows[0] as Record<string, unknown>;
}

function userId(request: FastifyRequest): string {
  return (request as UserRequest).user.sub;
}

export async function seedUserPyqs(
  pool: Pool,
  ownerId: string,
  secondLanguage: string,
  mathLevel: "Standard" | "Basic",
): Promise<number> {
  const items = getPyqsForProfile(secondLanguage, mathLevel);
  await inTransaction(pool, async (client) => {
    for (const q of items) {
      await client.query(
        `INSERT INTO questions (
           id, owner_id, external_id, subject_id, chapter_id, marks, format,
           source_year, paper_source, maths_level, prompt, answer_text,
           marking_scheme, options, correct_index, media, metadata, is_pyq
         )
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,'[]'::jsonb,$16::jsonb,true)
         ON CONFLICT (owner_id, external_id) DO NOTHING`,
        [
          randomUUID(),
          ownerId,
          q.externalId,
          q.subjectId,
          q.chapterId,
          q.marks,
          q.format,
          q.year,
          q.paperSource,
          q.subjectId === "math" ? (q.mathsLevel ?? "Both") : null,
          q.question,
          q.answer,
          JSON.stringify(q.steps),
          JSON.stringify(q.options),
          q.correctIndex ?? null,
          JSON.stringify({ ...q.metadata, consecutiveCorrect: 0 }),
        ],
      );
    }
  });
  return items.length;
}

export async function buildApp({ pool, config }: Dependencies): Promise<FastifyInstance> {
  const allowedOrigins = config.CORS_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean);
  const app = Fastify({
    logger: {
      level: config.LOG_LEVEL,
      redact: ["req.headers.authorization", "req.headers.cookie", "req.body.password", "req.body.passwordHash"],
    },
    bodyLimit: 2_500_000,
    trustProxy: config.TRUST_PROXY_HOPS === 0
      ? false
      : (_address, hop) => hop < config.TRUST_PROXY_HOPS,
  });

  await app.register(helmet, {
    global: true,
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  });
  await app.register(cors, {
    credentials: true,
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        origin.endsWith(".run.app") ||
        origin.endsWith(".vercel.app") ||
        origin.startsWith("http://localhost:") ||
        origin.startsWith("http://127.0.0.1:")
      ) {
        return callback(null, true);
      }
      return callback(new Error("Origin is not allowed by CORS."), false);
    },
  });
  await app.register(rateLimit, { max: 360, timeWindow: "1 minute" });
  await app.register(jwt, { secret: config.JWT_SECRET });

  const hydratedUsers = new Set<string>();

  app.decorate("authenticate", async (request, reply) => {
    let decoded: JwtUserClaims | null = null;
    try {
      await request.jwtVerify();
      decoded = (request as UserRequest).user;
    } catch {
      const cookies = parseCookies(request.headers.cookie);
      const cookieToken = cookies[SESSION_COOKIE];
      if (cookieToken) {
        try {
          decoded = app.jwt.verify<JwtUserClaims>(cookieToken);
          (request as UserRequest).user = decoded;
        } catch {
          decoded = null;
        }
      }
    }

    if (!decoded || !decoded.sub) {
      await reply.code(401).send({ error: "Authentication required.", code: "UNAUTHORIZED" } satisfies ErrorBody);
      return;
    }

    if (!hydratedUsers.has(decoded.sub)) {
      await ensureUserProvisioned(pool, decoded);
      hydratedUsers.add(decoded.sub);
    }
  });

  // Optional auth resolver for AI features, PYQ browsing, and paper catalogs:
  // Uses the student's live DB profile when authenticated, or falls back cleanly
  // to request profileContext so AI/PYQ endpoints NEVER fail with 401 on cold starts
  // or cookie-blocked browsers (e.g., Brave Shields).
  async function resolveOptionalProfile(
    request: FastifyRequest,
    fallback?: {
      displayName?: string | undefined;
      mathLevel?: "Standard" | "Basic" | undefined;
      secondLanguage?: string | undefined;
      targetPercentage?: number | undefined;
    },
  ): Promise<{ uid: string | null; profile: Record<string, unknown> }> {
    let decoded: JwtUserClaims | null = null;
    try {
      await request.jwtVerify();
      decoded = (request as UserRequest).user;
    } catch {
      const cookies = parseCookies(request.headers.cookie);
      const cookieToken = cookies[SESSION_COOKIE];
      if (cookieToken) {
        try {
          decoded = app.jwt.verify<JwtUserClaims>(cookieToken);
          (request as UserRequest).user = decoded;
        } catch {
          decoded = null;
        }
      }
    }

    if (decoded && decoded.sub) {
      try {
        if (!hydratedUsers.has(decoded.sub)) {
          await ensureUserProvisioned(pool, decoded);
          hydratedUsers.add(decoded.sub);
        }
        const row = await getProfile(pool, decoded.sub);
        return { uid: decoded.sub, profile: row };
      } catch {
        // Fall through cleanly to fallback profile
      }
    }

    const lang =
      fallback?.secondLanguage && catalog.languages.includes(fallback.secondLanguage)
        ? fallback.secondLanguage
        : "french";
    return {
      uid: null,
      profile: {
        display_name: fallback?.displayName?.trim() || "Student",
        math_level: fallback?.mathLevel === "Basic" ? "Basic" : "Standard",
        second_language: lang,
        target_percentage: fallback?.targetPercentage ?? 95,
        daily_goal_hours: 3,
        first_exam_date: DEFAULT_BOARD_EXAM_DATE,
      },
    };
  }

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      const body: ErrorBody = { error: error.message, code: error.code };
      if (error.details !== undefined) body.details = error.details;
      return reply.code(error.statusCode).send(body);
    }
    const typedError = error as Error & { statusCode?: number; code?: string };
    if (typedError.statusCode === 429) {
      return reply.code(429).send({
        error: typedError.message || "Too many requests. Please wait a few seconds and try again.",
        code: typedError.code?.startsWith("AI_") ? typedError.code : "RATE_LIMITED",
      } satisfies ErrorBody);
    }
    if (typedError.statusCode && typedError.statusCode >= 400 && typedError.statusCode < 600 && typedError.code?.startsWith("AI_")) {
      return reply.code(typedError.statusCode).send({
        error: typedError.message,
        code: typedError.code,
      } satisfies ErrorBody);
    }
    if (typedError.statusCode && typedError.statusCode >= 400 && typedError.statusCode < 500) {
      return reply.code(typedError.statusCode).send({
        error: typedError.message || "Invalid request.",
        code: typedError.code || "BAD_REQUEST",
      } satisfies ErrorBody);
    }
    if (error instanceof ZodError) {
      return reply.code(400).send({
        error: "Request validation failed.",
        code: "VALIDATION_ERROR",
        details: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      } satisfies ErrorBody);
    }
    const pgError = error as Error & { code?: string };
    if (pgError.code === "23505") {
      return reply.code(409).send({ error: "A record with these details already exists.", code: "CONFLICT" } satisfies ErrorBody);
    }
    if (pgError.code === "23503" || pgError.code === "23514") {
      return reply.code(400).send({ error: "The record references invalid or incompatible data.", code: "INVALID_REFERENCE" } satisfies ErrorBody);
    }
    request.log.error({ err: error }, "Unhandled request error");
    return reply.code(500).send({
      error: "An unexpected server error occurred.",
      code: "INTERNAL_ERROR",
      ...(config.NODE_ENV === "development" ? { details: error instanceof Error ? error.message : "Unknown error" } : {}),
    } satisfies ErrorBody);
  });

  app.get("/", async (_request, reply) => {
    return reply.send({
      status: "ok",
      service: "cbse-class10-prep-api",
      health: "/health",
      docs: "/api/v1/catalog",
    });
  });

  app.get("/api", async (_request, reply) => {
    return reply.send({
      status: "ok",
      service: "cbse-class10-prep-api",
      health: "/health",
      docs: "/api/v1/catalog",
    });
  });

  app.get("/health", async (_request, reply) => {
    await pool.query("SELECT 1");
    return reply.send({ status: "ok", service: "cbse-class10-prep-api", timestamp: new Date().toISOString() });
  });

  // 5-second onboarding quick-start (3 fields only: displayName, mathLevel, secondLanguage)
  app.post("/api/v1/auth/quick-start", {
    config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const input = quickStartSchema.parse(request.body);
    const id = randomUUID();
    const email = `student-${id.slice(0, 8)}@class10.local`;
    const passwordHash = await import("bcryptjs").then(({ hash }) => hash(randomBytes(24).toString("hex"), 10));

    const created = await inTransaction(pool, async (client) => {
      await client.query(
        "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)",
        [id, email, passwordHash],
      );
      const profRes = await client.query(
        `INSERT INTO profiles (user_id, display_name, math_level, second_language, target_percentage, daily_goal_hours, first_exam_date)
         VALUES ($1, $2, $3, $4, 95, 3, $5) RETURNING *`,
        [id, input.displayName, input.mathLevel, input.secondLanguage, defaultFirstExamDate()],
      );
      return profRes.rows[0] as Record<string, unknown>;
    });

    await seedUserPyqs(pool, id, input.secondLanguage, input.mathLevel);
    hydratedUsers.add(id);
    const token = tokenFor(
      app,
      {
        id,
        email,
        displayName: input.displayName,
        mathLevel: input.mathLevel,
        secondLanguage: input.secondLanguage,
        firstExamDate: defaultFirstExamDate(),
        targetPercentage: 95,
        dailyGoalHours: 3,
      },
      config.JWT_EXPIRES_IN,
    );
    setSessionCookie(request, reply, token);

    return reply.code(201).send({
      accessToken: token,
      tokenType: "Bearer",
      expiresIn: config.JWT_EXPIRES_IN,
      user: { id, email },
      profile: profilePublic(created),
    });
  });

  app.get("/api/v1/auth/session", async (request, reply) => {
    const cookies = parseCookies(request.headers.cookie);
    const cookieToken = cookies[SESSION_COOKIE];
    if (!cookieToken) {
      return reply.send({ authenticated: false });
    }
    try {
      const decoded = app.jwt.verify<JwtUserClaims>(cookieToken);
      if (!hydratedUsers.has(decoded.sub)) {
        await ensureUserProvisioned(pool, decoded);
        hydratedUsers.add(decoded.sub);
      }
      const profile = await getProfile(pool, decoded.sub);
      const pub = profilePublic(profile);
      const freshToken = tokenFor(
        app,
        {
          id: decoded.sub,
          email: decoded.email,
          displayName: pub.displayName,
          mathLevel: pub.mathLevel,
          secondLanguage: pub.secondLanguage,
          firstExamDate: pub.firstExamDate,
          targetPercentage: pub.targetPercentage,
          dailyGoalHours: pub.dailyGoalHours,
        },
        config.JWT_EXPIRES_IN,
      );
      setSessionCookie(request, reply, freshToken);
      return reply.send({
        authenticated: true,
        accessToken: freshToken,
        user: { id: decoded.sub, email: decoded.email },
        profile: pub,
      });
    } catch {
      clearSessionCookie(request, reply);
      return reply.send({ authenticated: false });
    }
  });

  app.post("/api/v1/auth/logout", async (request, reply) => {
    clearSessionCookie(request, reply);
    return reply.send({ ok: true });
  });

  app.post("/api/v1/auth/register", {
    config: { rateLimit: { max: 5, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const input = registerSchema.parse(request.body);
    const email = input.email.toLowerCase();
    const passwordHash = await import("bcryptjs").then(({ hash }) => hash(input.password, 12));
    const id = randomUUID();
    const result = await inTransaction(pool, async (client) => {
      const user = await client.query<{ id: string; email: string }>(
        "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3) RETURNING id, email",
        [id, email, passwordHash],
      );
      await client.query(
        `INSERT INTO profiles (user_id, display_name, math_level, second_language, target_percentage, daily_goal_hours, first_exam_date)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [id, input.displayName, input.mathLevel, input.secondLanguage, input.targetPercentage, input.dailyGoalHours, input.firstExamDate ?? defaultFirstExamDate()],
      );
      return user.rows[0]!;
    });
    await seedUserPyqs(pool, id, input.secondLanguage, input.mathLevel);
    const token = tokenFor(app, result, config.JWT_EXPIRES_IN);
    setSessionCookie(request, reply, token);
    return reply.code(201).send({ accessToken: token, tokenType: "Bearer", expiresIn: config.JWT_EXPIRES_IN, user: { id, email } });
  });

  app.post("/api/v1/auth/login", {
    config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const input = loginSchema.parse(request.body);
    const result = await pool.query<{ id: string; email: string; password_hash: string }>(
      "SELECT id, email, password_hash FROM users WHERE email = $1",
      [input.email.toLowerCase()],
    );
    const user = result.rows[0];
    const { compare } = await import("bcryptjs");
    if (!user || !(await compare(input.password, user.password_hash))) {
      throw new ApiError(401, "INVALID_CREDENTIALS", "Email or password is incorrect.");
    }
    const token = tokenFor(app, user, config.JWT_EXPIRES_IN);
    setSessionCookie(request, reply, token);
    return reply.send({
      accessToken: token,
      tokenType: "Bearer",
      expiresIn: config.JWT_EXPIRES_IN,
      user: { id: user.id, email: user.email },
    });
  });

  app.get("/api/v1/catalog", async (_request, reply) => {
    const compulsorySubjects = catalog.compulsory
      .map((subjectId) => getSubject(subjectId))
      .filter((subject) => subject !== undefined);
    const languageOptions = catalog.subjects.filter((subject) => catalog.languages.includes(subject.id));
    return reply.send({
      class: "CBSE Class 10",
      compulsorySubjects,
      languageOptions,
      mathsLevels: ["Standard", "Basic"],
      questionFormats: ["MCQ", "Assertion-Reason", "Case-Based", "Subjective"],
      scope: "Class 10 only; no Class 12 or unrelated subjects.",
    });
  });

  app.get("/api/v1/profile", { preHandler: [app.authenticate] }, async (request, reply) => {
    return reply.send(profilePublic(await getProfile(pool, userId(request))));
  });

  app.patch("/api/v1/profile", { preHandler: [app.authenticate] }, async (request, reply) => {
    const patch = profilePatchSchema.parse(request.body);
    const current = await getProfile(pool, userId(request));
    const nextSecondLanguage = String(patch.secondLanguage ?? current.second_language);
    const existingTargets =
      current.subject_targets && typeof current.subject_targets === "object"
        ? (current.subject_targets as Record<string, number>)
        : {};
    const mergedTargets: Record<string, number> = {
      ...existingTargets,
      ...(patch.subjectTargets ?? {}),
    };
    const activeSubjs = getSelectedSubjectIds(nextSecondLanguage);
    let nextTargetPct = patch.targetPercentage !== undefined
      ? Math.round(patch.targetPercentage * 100) / 100
      : Math.round(Number(current.target_percentage) * 100) / 100;
    if (patch.subjectTargets && Object.keys(patch.subjectTargets).length > 0 && patch.targetPercentage === undefined) {
      const normalized = normalizeSubjectTargets(mergedTargets, nextSecondLanguage, nextTargetPct);
      const sum = activeSubjs.reduce((acc, sid) => acc + (normalized[sid] ?? nextTargetPct), 0);
      nextTargetPct = Math.round((sum / activeSubjs.length) * 100) / 100;
    }

    const profile = {
      displayName: patch.displayName ?? current.display_name,
      mathLevel: (patch.mathLevel ?? current.math_level) as "Standard" | "Basic",
      secondLanguage: nextSecondLanguage,
      targetPercentage: nextTargetPct,
      subjectTargets: mergedTargets,
      dailyGoalHours: patch.dailyGoalHours ?? Number(current.daily_goal_hours),
      firstExamDate: patch.firstExamDate === undefined ? toIsoDate(current.first_exam_date) : patch.firstExamDate,
    };
    const result = await pool.query(
      `UPDATE profiles SET display_name=$2, math_level=$3, second_language=$4, target_percentage=$5,
       subject_targets=$6::jsonb, daily_goal_hours=$7, first_exam_date=$8, updated_at=now() WHERE user_id=$1 RETURNING *`,
      [
        userId(request),
        profile.displayName,
        profile.mathLevel,
        profile.secondLanguage,
        profile.targetPercentage,
        JSON.stringify(profile.subjectTargets),
        profile.dailyGoalHours,
        profile.firstExamDate,
      ],
    );
    await seedUserPyqs(pool, userId(request), profile.secondLanguage, profile.mathLevel);
    const pub = profilePublic(result.rows[0] as Record<string, unknown>);
    const refreshedToken = tokenFor(
      app,
      {
        id: userId(request),
        email: (request as UserRequest).user.email,
        displayName: pub.displayName,
        mathLevel: pub.mathLevel,
        secondLanguage: pub.secondLanguage,
        firstExamDate: pub.firstExamDate,
        targetPercentage: pub.targetPercentage,
        dailyGoalHours: pub.dailyGoalHours,
      },
      config.JWT_EXPIRES_IN,
    );
    setSessionCookie(request, reply, refreshedToken);
    return reply.send(pub);
  });

  app.get("/api/v1/chapters", async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      dueOnly: booleanQuerySchema.optional(),
      secondLanguage: z.enum(languageIds).optional(),
      mathLevel: z.enum(["Standard", "Basic"]).optional(),
    }).parse(request.query);
    const dueOnly = query.dueOnly ?? false;
    const { uid, profile } = await resolveOptionalProfile(request, {
      secondLanguage: query.secondLanguage,
      mathLevel: query.mathLevel,
    });
    const effectiveUid = uid ?? "00000000-0000-0000-0000-000000000000";
    const selected = getSelectedSubjectIds(query.secondLanguage ?? String(profile.second_language));
    if (query.subjectId && !selected.includes(query.subjectId) && !getSubject(query.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Subject is not selected on this profile.");
    }
    const effectiveSelected =
      query.subjectId && !selected.includes(query.subjectId) ? [...selected, query.subjectId] : selected;
    const values: unknown[] = [
      effectiveUid,
      effectiveSelected,
      query.mathLevel ?? String(profile.math_level),
    ];
    let filter = "c.subject_id = ANY($2::text[])";
    if (query.subjectId) {
      values.push(query.subjectId);
      filter += ` AND c.subject_id = $${values.length}`;
    }
    if (dueOnly) filter += " AND p.next_review_at <= CURRENT_DATE";
    const result = await pool.query(
      `SELECT c.id, c.subject_id, s.name AS subject_name, c.unit_name, c.unit_marks, c.name, c.high_yield,
              c.deleted_note, COALESCE(p.completed, false) AS completed, COALESCE(p.confidence, 'Shaky') AS confidence,
              COALESCE(p.pinned, false) AS pinned, COALESCE(p.checklist, '{}'::jsonb) AS checklist,
              COALESCE(p.notes, '') AS notes, p.last_review_at, p.next_review_at, p.interval_days, p.repetitions,
              COALESCE(qstats.pyq_total, 0)::int AS pyq_total,
              COALESCE(qstats.pyq_solved, 0)::int AS pyq_solved,
              COALESCE(qstats.pyq_missed, 0)::int AS pyq_missed,
              COALESCE(astats.attempts, 0)::int AS attempts,
              astats.accuracy AS accuracy,
              COALESCE(astats.avg_seconds, 0)::int AS avg_seconds
       FROM chapters c
       JOIN subjects s ON s.id = c.subject_id
       LEFT JOIN chapter_progress p ON p.chapter_id = c.id AND p.user_id = $1
       LEFT JOIN (
         SELECT chapter_id,
                COUNT(*)::int AS pyq_total,
                COUNT(*) FILTER (WHERE status = 'Mastered')::int AS pyq_solved,
                COUNT(*) FILTER (WHERE status = 'Mistake')::int AS pyq_missed
         FROM questions
         WHERE owner_id = $1 AND (subject_id <> 'math' OR maths_level = $3 OR maths_level = 'Both')
         GROUP BY chapter_id
       ) qstats ON qstats.chapter_id = c.id
       LEFT JOIN (
         SELECT q.chapter_id,
                COUNT(a.id)::int AS attempts,
                ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0), 0) AS accuracy,
                ROUND(AVG(a.time_seconds))::int AS avg_seconds
         FROM question_attempts a
         JOIN questions q ON q.id = a.question_id
         WHERE a.user_id = $1
         GROUP BY q.chapter_id
       ) astats ON astats.chapter_id = c.id
       WHERE ${filter}
       ORDER BY s.id, c.sort_order, c.id`,
      values,
    );
    return reply.send({ chapters: result.rows, count: result.rowCount ?? 0 });
  });

  app.get("/api/v1/chapters/due", { preHandler: [app.authenticate] }, async (request, reply) => {
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const result = await pool.query(
      `SELECT c.id, c.name, c.subject_id, s.name AS subject_name, c.unit_marks, p.confidence, p.next_review_at
       FROM chapter_progress p JOIN chapters c ON c.id=p.chapter_id JOIN subjects s ON s.id=c.subject_id
       WHERE p.user_id=$1 AND c.subject_id=ANY($2::text[]) AND p.next_review_at <= CURRENT_DATE
       ORDER BY p.next_review_at, c.unit_marks DESC`,
      [userId(request), selected],
    );
    return reply.send({ due: result.rows, count: result.rowCount ?? 0 });
  });

  app.patch("/api/v1/chapters/:chapterId/progress", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { chapterId } = z.object({ chapterId: z.string().min(1) }).parse(request.params);
    const chapter = getChapter(chapterId);
    if (!chapter) throw new ApiError(404, "CHAPTER_NOT_FOUND", "Chapter was not found.");
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(chapter.subjectId, String(profile.second_language));
    const body = z.object({
      completed: z.boolean().optional(),
      confidence: confidenceSchema.optional(),
      pinned: z.boolean().optional(),
      checklist: z.record(z.string(), z.boolean()).optional(),
      notes: z.string().max(20_000).optional(),
    }).strict().refine((value) => Object.keys(value).length > 0).parse(request.body);

    const computedCompleted = body.completed !== undefined
      ? body.completed
      : body.checklist
        ? Boolean(body.checklist.read || body.checklist.revised || body.checklist.boardReady || body.checklist.pyqs)
        : null;

    const result = await pool.query(
      `INSERT INTO chapter_progress (user_id, chapter_id, completed, confidence, pinned, checklist, notes)
       VALUES ($1,$2,COALESCE($3,false),COALESCE($4,'Shaky'),COALESCE($5,false),COALESCE($6,'{}'::jsonb),COALESCE($7,''))
       ON CONFLICT (user_id,chapter_id) DO UPDATE SET
       completed=COALESCE($3,chapter_progress.completed),
       confidence=COALESCE($4,chapter_progress.confidence),
       pinned=COALESCE($5,chapter_progress.pinned),
       checklist=COALESCE($6,chapter_progress.checklist),
       notes=COALESCE($7,chapter_progress.notes), updated_at=now()
       RETURNING *`,
      [userId(request), chapterId, computedCompleted, body.confidence ?? null, body.pinned ?? null, body.checklist ? JSON.stringify(body.checklist) : null, body.notes ?? null],
    );
    return reply.send(result.rows[0]);
  });

  app.post("/api/v1/chapters/:chapterId/reviews", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { chapterId } = z.object({ chapterId: z.string().min(1) }).parse(request.params);
    const chapter = getChapter(chapterId);
    if (!chapter) throw new ApiError(404, "CHAPTER_NOT_FOUND", "Chapter was not found.");
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(chapter.subjectId, String(profile.second_language));
    const { confidence } = z.object({ confidence: confidenceSchema }).strict().parse(request.body);
    const prior = await pool.query(
      "SELECT confidence, ease_factor, interval_days, repetitions FROM chapter_progress WHERE user_id=$1 AND chapter_id=$2",
      [userId(request), chapterId],
    );
    const current = prior.rows[0] ?? { ease_factor: 2.5, interval_days: 0, repetitions: 0 };
    const review = nextSm2Review({
      confidence,
      easeFactor: Number(current.ease_factor),
      intervalDays: Number(current.interval_days),
      repetitions: Number(current.repetitions),
    });
    const result = await pool.query(
      `INSERT INTO chapter_progress (user_id,chapter_id,confidence,ease_factor,interval_days,repetitions,last_review_at,next_review_at)
       VALUES ($1,$2,$3,$4,$5,$6,now(),$7)
       ON CONFLICT (user_id,chapter_id) DO UPDATE SET confidence=$3,ease_factor=$4,interval_days=$5,
       repetitions=$6,last_review_at=now(),next_review_at=$7,updated_at=now() RETURNING *`,
      [userId(request), chapterId, review.confidence, review.easeFactor, review.intervalDays, review.repetitions, review.nextReviewAt],
    );
    return reply.code(201).send(result.rows[0]);
  });

  app.get("/api/v1/tasks", { preHandler: [app.authenticate] }, async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      dueDate: dateSchema.optional(),
      status: z.enum(["open", "completed", "overdue"]).optional(),
      from: dateSchema.optional(),
      to: dateSchema.optional(),
      sort: z.enum(["dueDate", "priority", "subject"]).default("dueDate"),
      limit: z.coerce.number().int().min(1).max(100).default(100),
      offset: z.coerce.number().int().min(0).default(0),
    }).parse(request.query);
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    if (query.subjectId && !selected.includes(query.subjectId)) throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Subject is not selected on this profile.");
    const params: unknown[] = [userId(request), selected];
    const filters = ["t.user_id=$1", "t.subject_id=ANY($2::text[])"];
    if (query.subjectId) { params.push(query.subjectId); filters.push(`t.subject_id=$${params.length}`); }
    if (query.dueDate) { params.push(query.dueDate); filters.push(`t.due_date=$${params.length}`); }
    if (query.from) { params.push(query.from); filters.push(`t.due_date >= $${params.length}`); }
    if (query.to) { params.push(query.to); filters.push(`t.due_date <= $${params.length}`); }
    if (query.status === "open") filters.push("t.completed_at IS NULL");
    if (query.status === "completed") filters.push("t.completed_at IS NOT NULL");
    if (query.status === "overdue") filters.push("t.completed_at IS NULL AND t.due_date < CURRENT_DATE");
    const orderBy = {
      dueDate: "t.due_date ASC, CASE t.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END",
      priority: "CASE t.priority WHEN 'High' THEN 0 WHEN 'Medium' THEN 1 ELSE 2 END, t.due_date",
      subject: "t.subject_id, t.due_date",
    }[query.sort];
    params.push(query.limit, query.offset);
    const result = await pool.query(
      `SELECT t.*, s.name AS subject_name, c.name AS chapter_name FROM tasks t
       JOIN subjects s ON s.id=t.subject_id LEFT JOIN chapters c ON c.id=t.chapter_id
       WHERE ${filters.join(" AND ")} ORDER BY t.completed_at NULLS FIRST, ${orderBy}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return reply.send({
      tasks: result.rows.map((r) => ({ ...r, due_date: toIsoDate(r.due_date) })),
      limit: query.limit,
      offset: query.offset,
    });
  });

  app.post("/api/v1/tasks/rollover", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = z.object({
      targetDate: dateSchema,
      taskIds: z.array(uuidSchema).max(100).optional(),
    }).strict().parse(request.body);
    if (body.targetDate < new Date().toISOString().slice(0, 10)) {
      throw new ApiError(400, "INVALID_ROLLOVER_DATE", "Rollover date must be today or later.");
    }
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const result = await pool.query(
      `UPDATE tasks SET due_date=$2,updated_at=now()
       WHERE user_id=$1 AND completed_at IS NULL AND due_date<CURRENT_DATE
         AND subject_id=ANY($4::text[]) AND ($3::uuid[] IS NULL OR id=ANY($3::uuid[]))
       RETURNING id,title,subject_id,chapter_id,due_date`,
      [userId(request), body.targetDate, body.taskIds ?? null, selected],
    );
    return reply.send({ rescheduled: result.rowCount ?? 0, tasks: result.rows });
  });

  app.post("/api/v1/tasks", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = taskCreateSchema.parse(request.body);
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(body.subjectId, String(profile.second_language));
    requireChapterForSubject(body.chapterId, body.subjectId);
    const result = await pool.query(
      `INSERT INTO tasks (id,user_id,title,subject_id,chapter_id,task_type,due_date,duration_minutes,priority,time_block,subtasks)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb) RETURNING *`,
      [randomUUID(), userId(request), body.title, body.subjectId, body.chapterId ?? null, body.type, body.dueDate, body.durationMinutes, body.priority, body.timeBlock ?? null, JSON.stringify(body.subtasks)],
    );
    const row = result.rows[0] as Record<string, unknown>;
    return reply.code(201).send({ ...row, due_date: toIsoDate(row.due_date) });
  });

  app.patch("/api/v1/tasks/:taskId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { taskId } = z.object({ taskId: uuidSchema }).parse(request.params);
    const patch = taskPatchSchema.parse(request.body);
    const existing = await pool.query("SELECT * FROM tasks WHERE id=$1 AND user_id=$2", [taskId, userId(request)]);
    if (!existing.rows[0]) throw new ApiError(404, "TASK_NOT_FOUND", "Task was not found.");
    const old = existing.rows[0] as Record<string, unknown>;
    const subjectId = String(patch.subjectId ?? old.subject_id);
    const chapterId = (patch.chapterId === undefined ? old.chapter_id : patch.chapterId) as string | null;
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(subjectId, String(profile.second_language));
    requireChapterForSubject(chapterId, subjectId);
    const result = await pool.query(
      `UPDATE tasks SET title=$3,subject_id=$4,chapter_id=$5,task_type=$6,due_date=$7,duration_minutes=$8,
       priority=$9,time_block=$10,subtasks=$11::jsonb,updated_at=now()
       WHERE id=$1 AND user_id=$2 RETURNING *`,
      [
        taskId, userId(request), patch.title ?? old.title, subjectId, chapterId, patch.type ?? old.task_type,
        patch.dueDate ?? toIsoDate(old.due_date), patch.durationMinutes ?? old.duration_minutes, patch.priority ?? old.priority,
        patch.timeBlock === undefined ? old.time_block : patch.timeBlock,
        JSON.stringify(patch.subtasks ?? old.subtasks),
      ],
    );
    const row = result.rows[0] as Record<string, unknown>;
    return reply.send({ ...row, due_date: toIsoDate(row.due_date) });
  });

  app.delete("/api/v1/tasks/:taskId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { taskId } = z.object({ taskId: uuidSchema }).parse(request.params);
    const result = await pool.query("DELETE FROM tasks WHERE id=$1 AND user_id=$2", [taskId, userId(request)]);
    if (!result.rowCount) throw new ApiError(404, "TASK_NOT_FOUND", "Task was not found.");
    return reply.code(204).send();
  });

  app.post("/api/v1/tasks/:taskId/complete", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { taskId } = z.object({ taskId: uuidSchema }).parse(request.params);
    const body = z.object({ completed: z.boolean().default(true) }).strict().parse(request.body ?? {});
    const result = await pool.query(
      "UPDATE tasks SET completed_at=CASE WHEN $3 THEN COALESCE(completed_at,now()) ELSE NULL END,updated_at=now() WHERE id=$1 AND user_id=$2 RETURNING *",
      [taskId, userId(request), body.completed],
    );
    if (!result.rows[0]) throw new ApiError(404, "TASK_NOT_FOUND", "Task was not found.");
    const row = result.rows[0] as Record<string, unknown>;
    return reply.send({ ...row, due_date: toIsoDate(row.due_date) });
  });

  app.get("/api/v1/questions", { preHandler: [app.authenticate] }, async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      chapterId: z.string().optional(),
      marks: z.coerce.number().int().min(1).max(5).optional(),
      format: z.enum(["MCQ", "Assertion-Reason", "Case-Based", "Subjective"]).optional(),
      year: z.string().max(64).optional(),
      status: questionStatusSchema.optional(),
      bookmarked: booleanQuerySchema.optional(),
      mathsLevel: z.enum(["Standard", "Basic", "Both"]).optional(),
      search: z.string().trim().max(200).optional(),
      includeAnswers: booleanQuerySchema.optional(),
      limit: z.coerce.number().int().min(1).max(200).default(100),
      offset: z.coerce.number().int().min(0).default(0),
    }).parse(request.query);
    const includeAnswers = query.includeAnswers ?? true;
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    if (query.subjectId && !selected.includes(query.subjectId)) throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Subject is not selected on this profile.");
    if (query.mathsLevel && query.mathsLevel !== "Both" && query.mathsLevel !== profile.math_level) {
      throw new ApiError(400, "MATHS_LEVEL_MISMATCH", "Question filters must match the Mathematics level on this profile.");
    }
    const params: unknown[] = [userId(request), selected];
    const filters = ["q.owner_id=$1", "q.subject_id=ANY($2::text[])"];
    const filterValues: Array<[string, unknown]> = [
      ["q.subject_id", query.subjectId], ["q.chapter_id", query.chapterId], ["q.marks", query.marks],
      ["q.format", query.format], ["q.source_year", query.year], ["q.status", query.status],
      ["q.bookmarked", query.bookmarked], ["q.maths_level", query.mathsLevel],
    ];
    for (const [column, value] of filterValues) {
      if (value !== undefined) {
        params.push(value);
        filters.push(column === "q.maths_level" && value !== "Both" ? `${column} IN ($${params.length},'Both')` : `${column}=$${params.length}`);
      }
    }
    if (query.search) {
      params.push(`%${query.search}%`);
      filters.push(`(q.prompt ILIKE $${params.length} OR q.paper_source ILIKE $${params.length} OR q.source_year ILIKE $${params.length} OR c.name ILIKE $${params.length})`);
    }
    params.push(profile.math_level);
    filters.push(`(q.subject_id<>'math' OR q.maths_level=$${params.length} OR q.maths_level='Both')`);
    params.push(query.limit, query.offset);
    const result = await pool.query(
      `SELECT q.id,q.external_id,q.subject_id,s.name AS subject_name,q.chapter_id,c.name AS chapter_name,
              c.unit_marks,q.marks,q.format,q.source_year,q.paper_source,q.maths_level,q.prompt,q.answer_text,
              q.marking_scheme,q.options,q.correct_index,q.media,q.metadata,q.status,q.bookmarked,q.created_at
       FROM questions q JOIN subjects s ON s.id=q.subject_id JOIN chapters c ON c.id=q.chapter_id
       WHERE ${filters.join(" AND ")} ORDER BY q.subject_id, q.source_year DESC NULLS LAST, q.external_id
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return reply.send({
      questions: result.rows.map((row) => questionPublic(row as Record<string, unknown>, includeAnswers)),
      limit: query.limit,
      offset: query.offset,
      count: result.rowCount ?? 0,
    });
  });

  // Smart Adaptive Quiz & Board Simulator Generator
  app.post("/api/v1/quiz/generate", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = quizGenerateSchema.parse(request.body ?? {});
    const id = userId(request);
    const profile = await getProfile(pool, id);
    const selected = getSelectedSubjectIds(String(profile.second_language));
    if (body.subjectId && !selected.includes(body.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Subject is not selected on this profile.");
    }
    const params: unknown[] = [id, selected, String(profile.math_level)];
    const filters = [
      "q.owner_id = $1",
      "q.subject_id = ANY($2::text[])",
      "(q.subject_id <> 'math' OR q.maths_level = $3 OR q.maths_level = 'Both')",
    ];
    if (body.subjectId) {
      params.push(body.subjectId);
      filters.push(`q.subject_id = $${params.length}`);
    }
    if (body.chapterId) {
      params.push(body.chapterId);
      filters.push(`q.chapter_id = $${params.length}`);
    }
    if (body.pyqsOnly) {
      filters.push("q.is_pyq = true");
    }
    if (body.mode === "missed") {
      filters.push("q.status = 'Mistake'");
    }
    if (body.weakOnly) {
      filters.push("COALESCE(p.confidence, 'Shaky') = 'Weak'");
    }

    const result = await pool.query(
      `SELECT q.id, q.external_id, q.subject_id, s.name AS subject_name, q.chapter_id, c.name AS chapter_name,
              c.unit_marks, COALESCE(p.confidence, 'Shaky') AS chapter_confidence,
              q.marks, q.format, q.source_year, q.paper_source, q.maths_level, q.prompt, q.answer_text,
              q.marking_scheme, q.options, q.correct_index, q.media, q.metadata, q.status, q.bookmarked
       FROM questions q
       JOIN subjects s ON s.id = q.subject_id
       JOIN chapters c ON c.id = q.chapter_id
       LEFT JOIN chapter_progress p ON p.chapter_id = q.chapter_id AND p.user_id = $1
       WHERE ${filters.join(" AND ")}`,
      params,
    );

    let rows = result.rows as Array<Record<string, unknown>>;

    if (body.mode === "board") {
      // Order into official CBSE Board Sections A (1M) -> B (2M) -> C (3M) -> D (5M) -> E (4M Case-Based)
      const sectionWeight = (r: Record<string, unknown>) => {
        const format = String(r.format);
        const marks = Number(r.marks);
        if (marks === 1 || format === "MCQ" || format === "Assertion-Reason") return 1;
        if (marks === 2) return 2;
        if (marks === 3) return 3;
        if (marks === 5) return 4;
        return 5;
      };
      rows = rows.sort((a, b) => sectionWeight(a) - sectionWeight(b) || Number(b.unit_marks) - Number(a.unit_marks)).slice(0, body.count || 20);
    } else {
      // Adaptive priority score:
      // 1. Previously missed (status === 'Mistake') -> +100
      // 2. Unattempted from Weak chapter -> +70
      // 3. Unsolved from high-weightage chapter -> +40 + unit_marks
      // 4. Shaky chapter -> +20
      const priorityScore = (r: Record<string, unknown>) => {
        let score = 0;
        if (r.status === "Mistake") score += 100;
        else if (r.status === "Unsolved") score += 45;
        if (r.chapter_confidence === "Weak") score += 35;
        else if (r.chapter_confidence === "Shaky") score += 15;
        score += Number(r.unit_marks ?? 0);
        // Tiny deterministic jitter so repeated drills vary cleanly
        score += Math.random() * 6;
        return score;
      };
      rows = rows.sort((a, b) => priorityScore(b) - priorityScore(a)).slice(0, body.count);
    }

    return reply.send({
      mode: body.mode,
      count: rows.length,
      totalMarks: rows.reduce((sum, r) => sum + Number(r.marks ?? 0), 0),
      questions: rows.map((row) => questionPublic(row, true)),
    });
  });

  app.post("/api/v1/questions/import", { preHandler: [app.authenticate] }, async (request, reply) => {
    const batch = questionImportBatchSchema.parse(request.body);
    const profile = await getProfile(pool, userId(request));
    for (const question of batch) {
      requireProfileSubject(question.subjectId, String(profile.second_language));
      requireChapterForSubject(question.chapterId, question.subjectId);
      if (question.subjectId === "math" && question.mathsLevel !== "Both" && question.mathsLevel !== profile.math_level) {
        throw new ApiError(400, "MATHS_LEVEL_MISMATCH", `Question ${question.externalId ?? ""} is for the other Mathematics level.`);
      }
    }
    const imported = await inTransaction(pool, async (client) => {
      const result = [];
      for (const question of batch) {
        const row = await client.query(
          `INSERT INTO questions (id,owner_id,external_id,subject_id,chapter_id,marks,format,source_year,paper_source,
             maths_level,prompt,answer_text,marking_scheme,options,correct_index,media,metadata,is_pyq)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14::jsonb,$15,$16::jsonb,$17::jsonb,true)
           ON CONFLICT (owner_id,external_id) DO UPDATE SET subject_id=EXCLUDED.subject_id,chapter_id=EXCLUDED.chapter_id,
             marks=EXCLUDED.marks,format=EXCLUDED.format,source_year=EXCLUDED.source_year,paper_source=EXCLUDED.paper_source,
             maths_level=EXCLUDED.maths_level,prompt=EXCLUDED.prompt,answer_text=EXCLUDED.answer_text,
             marking_scheme=EXCLUDED.marking_scheme,options=EXCLUDED.options,correct_index=EXCLUDED.correct_index,
             media=EXCLUDED.media,metadata=EXCLUDED.metadata,updated_at=now()
           RETURNING id,external_id,subject_id,chapter_id,marks,format,source_year,paper_source,status`,
          [
            randomUUID(), userId(request), question.externalId ?? null, question.subjectId, question.chapterId,
            question.marks, question.format, question.year ?? null, question.paperSource ?? null,
            question.subjectId === "math" ? question.mathsLevel : null, question.question, question.answer,
            JSON.stringify(question.steps), JSON.stringify(question.options), question.correctIndex ?? null,
            JSON.stringify(question.media), JSON.stringify(question.metadata),
          ],
        );
        result.push(row.rows[0]);
      }
      return result;
    });
    return reply.code(201).send({ imported: imported.length, questions: imported });
  });

  app.patch("/api/v1/questions/:questionId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { questionId } = z.object({ questionId: uuidSchema }).parse(request.params);
    const patch = z.object({
      bookmarked: z.boolean().optional(),
      status: questionStatusSchema.optional(),
    }).strict().refine((value) => Object.keys(value).length > 0).parse(request.body);
    const result = await pool.query(
      `UPDATE questions SET bookmarked=COALESCE($3,bookmarked),status=COALESCE($4,status),updated_at=now()
       WHERE id=$1 AND owner_id=$2 RETURNING id,status,bookmarked`,
      [questionId, userId(request), patch.bookmarked ?? null, patch.status ?? null],
    );
    if (!result.rows[0]) throw new ApiError(404, "QUESTION_NOT_FOUND", "Question was not found.");
    return reply.send(result.rows[0]);
  });

  // Attempt grading + Twice-correct mistake clearing + Automatic Chapter Weakness Feedback Loop
  app.post("/api/v1/questions/:questionId/attempts", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { questionId } = z.object({ questionId: uuidSchema }).parse(request.params);
    const input = attemptSchema.parse(request.body);
    const uid = userId(request);

    const outcome = await inTransaction(pool, async (client) => {
      const selected = await client.query(
        "SELECT * FROM questions WHERE id=$1 AND owner_id=$2",
        [questionId, uid],
      );
      const question = selected.rows[0] as Record<string, unknown> | undefined;
      if (!question) throw new ApiError(404, "QUESTION_NOT_FOUND", "Question was not found.");

      const marks = Number(question.marks);
      let score: number;
      let correct: boolean;
      if (question.format === "MCQ" || question.format === "Assertion-Reason") {
        if (input.selectedOptionIndex === undefined) throw new ApiError(400, "ANSWER_REQUIRED", "Select an answer option.");
        const options = question.options as unknown[];
        if (input.selectedOptionIndex >= options.length) throw new ApiError(400, "INVALID_OPTION", "Selected option does not exist.");
        correct = input.selectedOptionIndex === Number(question.correct_index);
        score = correct ? marks : 0;
      } else {
        if (input.score === undefined || input.score > marks) throw new ApiError(400, "SCORE_REQUIRED", `Provide a self-assessed score from 0 to ${marks}.`);
        score = input.score;
        correct = score >= marks * 0.75;
      }

      const attempt = await client.query(
        `INSERT INTO question_attempts (id,user_id,question_id,is_correct,score,time_seconds,confidence_before,error_cause)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [randomUUID(), uid, questionId, correct, score, input.seconds ?? null, input.confidenceBefore ?? null, input.errorCause ?? null],
      );

      // Twice-correct clearing logic for missed questions
      const meta = (question.metadata && typeof question.metadata === "object" ? { ...(question.metadata as Record<string, unknown>) } : {}) as Record<string, unknown>;
      const prevStatus = String(question.status);
      const prevStreak = Number(meta.consecutiveCorrect ?? 0);
      let nextStatus: "Mastered" | "Mistake" = prevStatus === "Mistake" ? "Mistake" : "Mastered";
      let nextStreak = prevStreak;

      if (!correct) {
        nextStatus = "Mistake";
        nextStreak = 0;
        const cause = input.errorCause ?? "Conceptual Gap";
        const existingMistake = await client.query(
          "SELECT id FROM mistakes WHERE user_id=$1 AND question_id=$2 AND status='Unresolved' LIMIT 1",
          [uid, questionId],
        );
        if (!existingMistake.rows[0]) {
          await client.query(
            `INSERT INTO mistakes (id,user_id,question_id,subject_id,chapter_id,description,error_cause,source_year,paper_source)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
            [randomUUID(), uid, questionId, question.subject_id, question.chapter_id, String(question.prompt).slice(0, 4_000), cause, question.source_year, question.paper_source],
          );
        }
      } else if (prevStatus === "Mistake") {
        nextStreak = prevStreak + 1;
        if (nextStreak >= 2) {
          nextStatus = "Mastered";
          await client.query(
            `UPDATE mistakes SET status='Retested & Cleared', resolved_at=now()
             WHERE user_id=$1 AND question_id=$2 AND status='Unresolved'`,
            [uid, questionId],
          );
        } else {
          nextStatus = "Mistake";
        }
      } else {
        nextStatus = "Mastered";
        nextStreak = Math.max(1, prevStreak + 1);
      }

      meta.consecutiveCorrect = nextStreak;
      await client.query(
        "UPDATE questions SET status=$3, metadata=$4::jsonb, updated_at=now() WHERE id=$1 AND owner_id=$2",
        [questionId, uid, nextStatus, JSON.stringify(meta)],
      );

      // Automatic Weakness Feedback Loop -> recompute chapter accuracy & update confidence
      const chapterAccRes = await client.query(
        `SELECT COUNT(a.id)::int AS attempts,
                COALESCE(ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0), 0), 0)::int AS accuracy
         FROM question_attempts a
         JOIN questions q ON q.id = a.question_id
         WHERE a.user_id = $1 AND q.chapter_id = $2`,
        [uid, question.chapter_id],
      );
      const chapterAccuracy = Number(chapterAccRes.rows[0]?.accuracy ?? 0);
      const updatedConfidence: Confidence = chapterAccuracy < 60 ? "Weak" : chapterAccuracy < 85 ? "Shaky" : "Confident";

      await client.query(
        `INSERT INTO chapter_progress (user_id, chapter_id, confidence, last_review_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (user_id, chapter_id) DO UPDATE SET
           confidence = $3,
           last_review_at = now(),
           updated_at = now()`,
        [uid, question.chapter_id, updatedConfidence],
      );

      return {
        attempt: attempt.rows[0],
        isCorrect: correct,
        score,
        questionStatus: nextStatus,
        consecutiveCorrect: nextStreak,
        updatedConfidence,
        chapterAccuracy,
      };
    });

    return reply.code(201).send(outcome);
  });

  app.get("/api/v1/mistakes", { preHandler: [app.authenticate] }, async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      chapterId: z.string().optional(),
      errorCause: errorCauseSchema.optional(),
      status: errorStatusSchema.optional(),
      limit: z.coerce.number().int().min(1).max(100).default(50),
      offset: z.coerce.number().int().min(0).default(0),
    }).parse(request.query);
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const params: unknown[] = [userId(request), selected];
    const filters = ["m.user_id=$1", "m.subject_id=ANY($2::text[])"];
    for (const [column, value] of [["subject_id", query.subjectId], ["chapter_id", query.chapterId], ["error_cause", query.errorCause], ["status", query.status]] as const) {
      if (value !== undefined) { params.push(value); filters.push(`m.${column}=$${params.length}`); }
    }
    params.push(query.limit, query.offset);
    const result = await pool.query(
      `SELECT m.*,s.name AS subject_name,c.name AS chapter_name FROM mistakes m
       JOIN subjects s ON s.id=m.subject_id JOIN chapters c ON c.id=m.chapter_id
       WHERE ${filters.join(" AND ")} ORDER BY m.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params,
    );
    return reply.send({ mistakes: result.rows, limit: query.limit, offset: query.offset });
  });

  app.post("/api/v1/mistakes", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = mistakeCreateSchema.parse(request.body);
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(body.subjectId, String(profile.second_language));
    requireChapterForSubject(body.chapterId, body.subjectId);
    const result = await pool.query(
      `INSERT INTO mistakes (id,user_id,subject_id,chapter_id,description,error_cause,source_year,paper_source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [randomUUID(), userId(request), body.subjectId, body.chapterId, body.description, body.errorCause, body.sourceYear ?? null, body.paperSource ?? null],
    );
    return reply.code(201).send(result.rows[0]);
  });

  app.patch("/api/v1/mistakes/:mistakeId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { mistakeId } = z.object({ mistakeId: uuidSchema }).parse(request.params);
    const { status } = z.object({ status: errorStatusSchema }).strict().parse(request.body);
    const result = await pool.query(
      `UPDATE mistakes SET status=$3,resolved_at=CASE WHEN $3='Retested & Cleared' THEN now() ELSE NULL END
       WHERE id=$1 AND user_id=$2 RETURNING *`,
      [mistakeId, userId(request), status],
    );
    if (!result.rows[0]) throw new ApiError(404, "MISTAKE_NOT_FOUND", "Mistake was not found.");
    return reply.send(result.rows[0]);
  });

  app.post("/api/v1/focus-sessions", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = focusSessionSchema.parse(request.body);
    const profile = await getProfile(pool, userId(request));
    const linkedChapter = body.chapterId ? getChapter(body.chapterId) : undefined;
    const effectiveSubject = body.subjectId ?? linkedChapter?.subjectId;
    if (effectiveSubject) requireProfileSubject(effectiveSubject, String(profile.second_language));
    requireChapterForSubject(body.chapterId, effectiveSubject ?? "");
    const session = await inTransaction(pool, async (client) => {
      if (body.taskId) {
        const task = await client.query("SELECT id,subject_id FROM tasks WHERE id=$1 AND user_id=$2", [body.taskId, userId(request)]);
        if (!task.rows[0]) throw new ApiError(404, "TASK_NOT_FOUND", "Linked task was not found.");
        if (body.subjectId && task.rows[0].subject_id !== body.subjectId) {
          throw new ApiError(400, "TASK_SUBJECT_MISMATCH", "Focus-session subject must match its linked task.");
        }
      }
      const result = await client.query(
        `INSERT INTO focus_sessions (id,user_id,task_id,chapter_id,subject_id,minutes,energy,started_at,completed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
        [randomUUID(), userId(request), body.taskId ?? null, body.chapterId ?? null, effectiveSubject ?? null, body.minutes, body.energy ?? null, body.startedAt, body.completedAt],
      );
      if (body.taskId && body.markTaskDone) {
        await client.query("UPDATE tasks SET completed_at=now(),updated_at=now() WHERE id=$1 AND user_id=$2", [body.taskId, userId(request)]);
      }
      return result.rows[0];
    });
    return reply.code(201).send({ session });
  });

  app.put("/api/v1/exam-dates/:subjectId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { subjectId } = z.object({ subjectId: z.string() }).parse(request.params);
    const body = examDateSchema.omit({ subjectId: true }).parse(request.body);
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(subjectId, String(profile.second_language));
    const result = await pool.query(
      `INSERT INTO exam_dates (user_id,subject_id,exam_date,paper_label) VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id,subject_id) DO UPDATE SET exam_date=$3,paper_label=$4,updated_at=now() RETURNING *`,
      [userId(request), subjectId, body.examDate, body.paperLabel ?? null],
    );
    return reply.send(result.rows[0]);
  });

  app.get("/api/v1/exam-dates", { preHandler: [app.authenticate] }, async (request, reply) => {
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const result = await pool.query(
      "SELECT e.subject_id,s.name AS subject_name,e.exam_date,e.paper_label FROM exam_dates e JOIN subjects s ON s.id=e.subject_id WHERE e.user_id=$1 AND e.subject_id=ANY($2::text[]) ORDER BY e.exam_date",
      [userId(request), selected],
    );
    return reply.send({ examDates: result.rows.map((r) => ({ ...r, exam_date: toIsoDate(r.exam_date) })) });
  });

  app.get("/api/v1/planner/revision-schedule", { preHandler: [app.authenticate] }, async (request, reply) => {
    const query = z.object({
      from: dateSchema.optional(),
      days: z.coerce.number().int().min(1).max(30).default(14),
    }).parse(request.query);
    const profile = await getProfile(pool, userId(request));
    const from = query.from ? new Date(`${query.from}T00:00:00Z`) : new Date();
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const rows = await pool.query(
      `SELECT c.id AS chapter_id,c.subject_id,c.name,c.unit_marks,p.confidence,p.next_review_at,p.completed,
         e.exam_date,CASE WHEN COUNT(a.id)=0 THEN NULL ELSE AVG(CASE WHEN a.is_correct THEN 1.0 ELSE 0.0 END) END AS accuracy
       FROM chapters c
       LEFT JOIN chapter_progress p ON p.chapter_id=c.id AND p.user_id=$1
       LEFT JOIN exam_dates e ON e.subject_id=c.subject_id AND e.user_id=$1
       LEFT JOIN questions q ON q.chapter_id=c.id AND q.owner_id=$1
       LEFT JOIN question_attempts a ON a.question_id=q.id AND a.user_id=$1
       WHERE c.subject_id=ANY($2::text[])
       GROUP BY c.id,p.confidence,p.next_review_at,p.completed,e.exam_date`,
      [userId(request), selected],
    );
    const candidates: ScheduleCandidate[] = rows.rows.map((row) => ({
      chapterId: String(row.chapter_id),
      subjectId: String(row.subject_id),
      name: String(row.name),
      examDate: toIsoDate(row.exam_date),
      unitMarks: Number(row.unit_marks),
      confidence: (row.confidence ?? "Shaky") as Confidence,
      nextReviewAt: toIsoDate(row.next_review_at),
      completed: Boolean(row.completed),
      accuracy: row.accuracy === null ? null : Number(row.accuracy),
    }));
    return reply.send({
      from: query.from ?? from.toISOString().slice(0, 10),
      days: query.days,
      capacityHoursPerDay: Number(profile.daily_goal_hours),
      ...buildRevisionSchedule(candidates, from, query.days, Number(profile.daily_goal_hours)),
    });
  });

  app.get("/api/v1/internal-assessments", { preHandler: [app.authenticate] }, async (request, reply) => {
    const profile = await getProfile(pool, userId(request));
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const result = await pool.query(
      `SELECT a.*,s.name AS subject_name FROM internal_assessments a JOIN subjects s ON s.id=a.subject_id
       WHERE a.user_id=$1 AND a.subject_id=ANY($2::text[]) ORDER BY s.id,a.component`,
      [userId(request), selected],
    );
    return reply.send({ assessments: result.rows });
  });

  app.put("/api/v1/internal-assessments", { preHandler: [app.authenticate] }, async (request, reply) => {
    const body = internalAssessmentSchema.parse(request.body);
    const profile = await getProfile(pool, userId(request));
    requireProfileSubject(body.subjectId, String(profile.second_language));
    if (body.achievedMarks !== undefined && body.achievedMarks !== null && body.achievedMarks > body.maximumMarks) {
      throw new ApiError(400, "MARKS_EXCEED_MAXIMUM", "Achieved marks cannot exceed the component maximum.");
    }
    const result = await pool.query(
      `INSERT INTO internal_assessments (id,user_id,subject_id,component,maximum_marks,achieved_marks,due_date,notes,completed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CASE WHEN $6 IS NULL THEN NULL ELSE now() END)
       ON CONFLICT (user_id,subject_id,component) DO UPDATE SET maximum_marks=$5,achieved_marks=$6,due_date=$7,notes=$8,
         completed_at=CASE WHEN $6 IS NULL THEN NULL ELSE COALESCE(internal_assessments.completed_at,now()) END RETURNING *`,
      [randomUUID(), userId(request), body.subjectId, body.component, body.maximumMarks, body.achievedMarks ?? null, body.dueDate ?? null, body.notes],
    );
    return reply.send(result.rows[0]);
  });

  // Uploaded PYQ Archive Browser (all uploaded files indexed by Subject, Section, Chapter, and CBSE Question Type)
  app.get("/api/v1/pyq-archive", async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      chapterId: z.string().optional(),
      chapterIds: z.string().optional(),
      languageSection: languageSectionSchema.optional(),
      languageSections: z.string().optional(),
      questionType: questionTypeSchema.optional(),
      marks: z.coerce.number().int().min(1).max(6).optional(),
      search: z.string().trim().max(120).optional(),
      includeInTextFacts: booleanQuerySchema.optional(),
      secondLanguage: z.enum(languageIds).optional(),
      limit: z.coerce.number().int().min(1).max(60).default(20),
      offset: z.coerce.number().int().min(0).default(0),
    }).parse(request.query);
    const { profile } = await resolveOptionalProfile(request, {
      secondLanguage: query.secondLanguage,
    });
    const effectiveLang = query.secondLanguage ?? String(profile.second_language);
    const selected = getSelectedSubjectIds(effectiveLang);
    if (query.subjectId && !selected.includes(query.subjectId) && !getSubject(query.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Unsupported CBSE Class 10 subject.");
    }
    const effectiveAllowed =
      query.subjectId && !selected.includes(query.subjectId)
        ? Array.from(new Set([...selected, query.subjectId]))
        : selected;
    const parsedChapterIds = query.chapterIds
      ? query.chapterIds.split(",").map((s) => s.trim()).filter(Boolean)
      : undefined;
    const parsedSections = query.languageSections
      ? (query.languageSections
          .split(",")
          .map((s) => s.trim())
          .filter((s) => (LANGUAGE_SECTIONS as readonly string[]).includes(s)) as Array<
          (typeof LANGUAGE_SECTIONS)[number]
        >)
      : undefined;

    const result = await queryUploadedPyqs({
      allowedSubjects: effectiveAllowed,
      subjectId: query.subjectId,
      chapterId: query.chapterId,
      chapterIds: parsedChapterIds,
      languageSection: query.languageSection,
      languageSections: parsedSections,
      questionType: query.questionType,
      marks: query.marks,
      search: query.search,
      includeInTextFacts: query.includeInTextFacts,
      limit: query.limit,
      offset: query.offset,
    });
    return reply.send(result);
  });

  // Custom Configurable PYQ Quiz Builder (pulls exact question-type counts from ALL uploaded PYQs)
  app.post("/api/v1/quiz/custom", async (request, reply) => {
    const body = customPyqQuizSchema.parse(request.body);
    const { profile } = await resolveOptionalProfile(request, body.profileContext);
    const effectiveLang = body.profileContext?.secondLanguage ?? String(profile.second_language);
    const selected = getSelectedSubjectIds(effectiveLang);
    if (!getSubject(body.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Unsupported CBSE Class 10 subject.");
    }
    const allowed = selected.includes(body.subjectId) ? selected : [...selected, body.subjectId];
    requireChapterForSubject(body.chapterId, body.subjectId);
    for (const cid of body.chapterIds ?? []) {
      requireChapterForSubject(cid, body.subjectId);
    }

    const result = await buildCustomUploadedQuiz({
      allowedSubjects: allowed,
      subjectId: body.subjectId,
      chapterId: body.chapterId,
      chapterIds: body.chapterIds,
      languageSection: body.languageSection,
      languageSections: body.languageSections,
      includeInTextFacts: body.subjectId === "sst" ? body.includeInTextFacts : true,
      counts: body.counts,
    });

    return reply.send({
      subjectId: body.subjectId,
      count: result.questions.length,
      totalMarks: result.totalMarks,
      shortfalls: result.shortfalls,
      questions: result.questions,
    });
  });

  // Official CBSE 80-Mark Board Paper Filled with Uploaded PYQs (strictly per CBSE guidelines)
  app.post("/api/v1/quiz/board-paper-pyqs", async (request, reply) => {
    const body = boardPaperPyqSchema.parse(request.body);
    const { profile } = await resolveOptionalProfile(request, body.profileContext);
    const effectiveLang = body.profileContext?.secondLanguage ?? String(profile.second_language);
    const selected = getSelectedSubjectIds(effectiveLang);
    if (!getSubject(body.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Unsupported CBSE Class 10 subject.");
    }
    const allowed = selected.includes(body.subjectId) ? selected : [...selected, body.subjectId];
    for (const cid of body.chapterIds ?? []) {
      requireChapterForSubject(cid, body.subjectId);
    }

    const paper = await buildBoardPaperFromPyqs({
      allowedSubjects: allowed,
      subjectId: body.subjectId,
      mathLevel:
        (body.profileContext?.mathLevel ?? String(profile.math_level)) === "Basic"
          ? "Basic"
          : "Standard",
      chapterIds: body.chapterIds,
      includeInTextFacts: body.subjectId === "sst" ? body.includeInTextFacts : true,
    });

    return reply.send(paper);
  });

  // Official CBSE 80-Mark Blueprint Metadata (for section-batched AI paper generation)
  app.get("/api/v1/blueprints/:subjectId", async (request, reply) => {
    const { subjectId } = z.object({ subjectId: z.string().min(1) }).parse(request.params);
    if (!getSubject(subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Unsupported CBSE Class 10 subject.");
    }
    return reply.send(getBoardPaperBlueprint(subjectId));
  });

  // AI CBSE Class 10 Quiz & Full Paper Generator (server-side @google/genai gemini-4-hydrogen)
  app.post("/api/v1/quiz/ai-generate", {
    config: { rateLimit: { max: 32, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const body = aiQuizGenerateSchema.parse(request.body);
    const { profile } = await resolveOptionalProfile(request, body.profileContext);
    if (!getSubject(body.subjectId)) {
      throw new ApiError(400, "SUBJECT_NOT_SELECTED", "Unsupported CBSE Class 10 subject.");
    }
    requireChapterForSubject(body.chapterId, body.subjectId);
    for (const cid of body.chapterIds ?? []) {
      requireChapterForSubject(cid, body.subjectId);
    }

    const generated = await generateAiCbseQuiz({
      subjectId: body.subjectId,
      chapterId: body.chapterId,
      chapterIds: body.chapterIds,
      languageSection: body.languageSection,
      languageSections: body.languageSections,
      mathLevel:
        (body.profileContext?.mathLevel ?? String(profile.math_level)) === "Basic"
          ? "Basic"
          : "Standard",
      mode: body.exactBoardStructure ? "paper" : body.mode,
      exactBoardStructure: body.exactBoardStructure,
      paperStyle: body.paperStyle,
      bilingualHindi: body.bilingualHindi,
      includeVisuallyImpaired: body.includeVisuallyImpaired,
      difficulty: body.difficulty,
      includeInTextFacts: body.subjectId === "sst" ? body.includeInTextFacts : true,
      counts: body.counts,
      slotIndices: body.slotIndices,
    });

    return reply.send(generated);
  });

  // Direct inline PDF viewer for official CBSE Board Papers, SQPs, and Marking Schemes
  app.get("/api/v1/papers/pdf", async (request, reply) => {
    const query = z.object({
      paperId: z.string().min(1).max(120),
      kind: z.enum(["qp", "ms"]).default("qp"),
      set: z.string().max(40).optional(),
    }).parse(request.query);

    const paper = findCatalogPaperById(query.paperId);
    if (!paper) {
      throw new ApiError(404, "PAPER_NOT_FOUND", "Paper was not found in the CBSE Class 10 catalog.");
    }

    const targetUrl =
      query.kind === "ms"
        ? paper.markingSchemeUrl ?? (paper.category === "Marking Scheme" ? paper.officialUrl : undefined)
        : paper.officialUrl;

    if (!targetUrl) {
      throw new ApiError(404, "PDF_NOT_FOUND", "Requested PDF file is not available for this paper.");
    }

    // Already a direct PDF (SQPs, CFPQs, 2025 French/Sanskrit): redirect straight to the official PDF
    if (!targetUrl.toLowerCase().endsWith(".zip")) {
      return reply.redirect(targetUrl);
    }

    // Official CBSE ZIP archive: extract just the single matching PDF via HTTP Range (no 60 MB download!)
    try {
      const extracted = await extractPdfFromRemoteZip(targetUrl, paper, query.set);
      if (extracted) {
        reply.header("Content-Type", "application/pdf");
        reply.header("Content-Disposition", `inline; filename="${extracted.filename}"`);
        reply.header("Cache-Control", "public, max-age=86400, s-maxage=86400");
        return reply.send(extracted.buffer);
      }
    } catch (err) {
      app.log.warn({ err, paperId: query.paperId, kind: query.kind, set: query.set }, "ZIP-to-PDF range fallback");
    }

    // Fallback: redirect straight to the official CBSE file (never an HTML portal page)
    return reply.redirect(targetUrl);
  });

  // CBSE SQPs, Board Papers, Marking Schemes & Practice Papers Tracker
  app.get("/api/v1/papers", async (request, reply) => {
    const query = z.object({
      subjectId: z.string().optional(),
      category: z.enum(["Board Paper", "Sample Paper (SQP)", "Marking Scheme", "Practice Paper"]).optional(),
      status: paperStatusSchema.optional(),
      secondLanguage: z.enum(languageIds).optional(),
      mathLevel: z.enum(["Standard", "Basic"]).optional(),
    }).parse(request.query);
    const { uid, profile } = await resolveOptionalProfile(request, {
      secondLanguage: query.secondLanguage,
      mathLevel: query.mathLevel,
    });
    const selected = getSelectedSubjectIds(query.secondLanguage ?? String(profile.second_language));
    const mathLevel =
      (query.mathLevel ?? String(profile.math_level)) === "Basic" ? "Basic" : "Standard";

    const catalogPapers = getPapersForProfile(selected, mathLevel);
    const progressRes = uid
      ? await pool
          .query("SELECT paper_id, status, notes, updated_at FROM paper_progress WHERE user_id = $1", [uid])
          .catch(() => ({ rows: [] as Record<string, unknown>[] }))
      : { rows: [] as Record<string, unknown>[] };
    const progressMap = new Map(
      progressRes.rows.map((r) => [String(r.paper_id), { status: String(r.status), notes: String(r.notes ?? ""), updatedAt: r.updated_at }]),
    );

    let merged = catalogPapers.map((paper) => {
      const p = progressMap.get(paper.id);
      return {
        ...paper,
        status: (p?.status ?? "Not Started") as "Not Started" | "Read" | "Solved" | "Done",
        userNotes: p?.notes ?? "",
        updatedAt: p?.updatedAt ?? null,
      };
    });

    const summary = {
      total: merged.length,
      done: merged.filter((p) => p.status === "Done" || p.status === "Solved").length,
      solved: merged.filter((p) => p.status === "Solved").length,
      read: merged.filter((p) => p.status === "Read").length,
    };

    if (query.subjectId) merged = merged.filter((p) => p.subjectId === query.subjectId);
    if (query.category) merged = merged.filter((p) => p.category === query.category);
    if (query.status) merged = merged.filter((p) => p.status === query.status);

    return reply.send({ papers: merged, summary });
  });

  app.patch("/api/v1/papers/:paperId", { preHandler: [app.authenticate] }, async (request, reply) => {
    const { paperId } = z.object({ paperId: z.string().min(1).max(120) }).parse(request.params);
    const exists = CBSE_PAPERS_CATALOG.some((p) => p.id === paperId);
    if (!exists) throw new ApiError(404, "PAPER_NOT_FOUND", "Paper was not found in the CBSE Class 10 catalog.");
    const body = z.object({
      status: paperStatusSchema,
      notes: z.string().max(2000).optional(),
    }).strict().parse(request.body);
    const uid = userId(request);
    const result = await pool.query(
      `INSERT INTO paper_progress (user_id, paper_id, status, notes)
       VALUES ($1, $2, $3, COALESCE($4, ''))
       ON CONFLICT (user_id, paper_id) DO UPDATE SET
         status = $3,
         notes = COALESCE($4, paper_progress.notes),
         updated_at = now()
       RETURNING paper_id, status, notes, updated_at`,
      [uid, paperId, body.status, body.notes ?? null],
    );
    return reply.send(result.rows[0]);
  });

  // CBSE Class 10 AI Tutor Chatbot (strictly server-side @google/genai gemini-4-hydrogen)
  app.post("/api/v1/tutor/chat", {
    config: { rateLimit: { max: 30, timeWindow: "1 minute" } },
  }, async (request, reply) => {
    const input = tutorChatSchema.parse(request.body);
    const { uid, profile } = await resolveOptionalProfile(request, input.profileContext);
    const effectiveProfile = {
      ...profile,
      ...(input.profileContext?.displayName ? { display_name: input.profileContext.displayName } : {}),
      ...(input.profileContext?.mathLevel ? { math_level: input.profileContext.mathLevel } : {}),
      ...(input.profileContext?.secondLanguage ? { second_language: input.profileContext.secondLanguage } : {}),
      ...(input.profileContext?.targetPercentage ? { target_percentage: input.profileContext.targetPercentage } : {}),
    };
    const result = await runCbseTutorChat(pool, uid ?? "00000000-0000-0000-0000-000000000000", effectiveProfile, input);
    return reply.send(result);
  });

  app.get("/api/v1/analytics", { preHandler: [app.authenticate] }, async (request, reply) => {
    const id = userId(request);
    const [subjects, chapters, causes, trends, calibration, sessions] = await Promise.all([
      pool.query(
        `SELECT s.id AS subject_id,s.name,COUNT(a.id)::int AS attempts,
          COALESCE(ROUND(100.0*SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END)/NULLIF(COUNT(a.id),0),1),0) AS accuracy
         FROM subjects s LEFT JOIN questions q ON q.subject_id=s.id AND q.owner_id=$1
         LEFT JOIN question_attempts a ON a.question_id=q.id AND a.user_id=$1
         WHERE s.id IN ('english','math','science','sst') OR s.id=(SELECT second_language FROM profiles WHERE user_id=$1)
         GROUP BY s.id,s.name ORDER BY s.id`,
        [id],
      ),
      pool.query(
        `SELECT c.id AS chapter_id,c.name,c.subject_id,COUNT(a.id)::int AS attempts,
          COALESCE(ROUND(100.0*SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END)/NULLIF(COUNT(a.id),0),1),0) AS accuracy,
          COALESCE(AVG(a.time_seconds),0)::int AS average_seconds
         FROM chapters c LEFT JOIN questions q ON q.chapter_id=c.id AND q.owner_id=$1
         LEFT JOIN question_attempts a ON a.question_id=q.id AND a.user_id=$1
         WHERE c.subject_id IN ('english','math','science','sst') OR c.subject_id=(SELECT second_language FROM profiles WHERE user_id=$1)
         GROUP BY c.id,c.name,c.subject_id ORDER BY c.subject_id,c.sort_order`,
        [id],
      ),
      pool.query(
        "SELECT error_cause,COUNT(*)::int AS count FROM mistakes WHERE user_id=$1 GROUP BY error_cause ORDER BY count DESC",
        [id],
      ),
      pool.query(
        `SELECT date_trunc('week',attempted_at)::date AS week_start,COUNT(*)::int AS attempts,
         COALESCE(ROUND(100.0*SUM(CASE WHEN is_correct THEN 1 ELSE 0 END)/NULLIF(COUNT(*),0),1),0) AS accuracy
         FROM question_attempts WHERE user_id=$1 GROUP BY week_start ORDER BY week_start`,
        [id],
      ),
      pool.query(
        `SELECT confidence_before, is_correct, COUNT(*)::int AS count FROM question_attempts
         WHERE user_id=$1 AND confidence_before IS NOT NULL GROUP BY confidence_before,is_correct`,
        [id],
      ),
      pool.query(
        `SELECT COALESCE(SUM(minutes) FILTER (WHERE completed_at >= date_trunc('week',now())),0)::int AS minutes_this_week,
         COUNT(*) FILTER (WHERE completed_at >= CURRENT_DATE)::int AS sessions_today
         FROM focus_sessions WHERE user_id=$1`,
        [id],
      ),
    ]);
    return reply.send({
      subjects: subjects.rows,
      chapters: chapters.rows,
      errorCauses: causes.rows,
      weeklyTrend: trends.rows,
      confidenceCalibration: calibration.rows,
      focus: sessions.rows[0],
    });
  });

  app.get("/api/v1/overview", { preHandler: [app.authenticate] }, async (request, reply) => {
    const id = userId(request);
    const profile = await getProfile(pool, id);
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const mathLevel = String(profile.math_level);

    const [tasks, chapterStats, pyqStats, sessions, nextExam, weakRanked, paperRows, fullArchive] = await Promise.all([
      pool.query(
        "SELECT COUNT(*) FILTER (WHERE completed_at IS NOT NULL)::int AS completed, COUNT(*)::int AS total FROM tasks WHERE user_id=$1 AND subject_id=ANY($2::text[]) AND due_date=CURRENT_DATE",
        [id, selected],
      ),
      pool.query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE p.completed)::int AS completed,
                COUNT(*) FILTER (WHERE p.next_review_at<=CURRENT_DATE)::int AS due
         FROM chapters c LEFT JOIN chapter_progress p ON p.chapter_id=c.id AND p.user_id=$1
         WHERE c.subject_id=ANY($2::text[])`,
        [id, selected],
      ),
      pool.query(
        `SELECT COUNT(DISTINCT q.id)::int AS total,
                COUNT(DISTINCT q.id) FILTER (WHERE q.status='Mastered')::int AS solved,
                COUNT(DISTINCT q.id) FILTER (WHERE q.status='Mistake')::int AS missed,
                COUNT(a.id)::int AS attempts,
                COUNT(a.id) FILTER (WHERE a.is_correct)::int AS correct
         FROM questions q LEFT JOIN question_attempts a ON a.question_id=q.id AND a.user_id=$1
         WHERE q.owner_id=$1 AND q.subject_id=ANY($2::text[])
           AND (q.subject_id <> 'math' OR q.maths_level = $3 OR q.maths_level = 'Both')`,
        [id, selected, mathLevel],
      ),
      pool.query(
        "SELECT COALESCE(SUM(minutes),0)::int AS minutes, COALESCE(SUM(minutes) FILTER (WHERE completed_at >= CURRENT_DATE), 0)::int AS minutes_today FROM focus_sessions WHERE user_id=$1 AND completed_at>=date_trunc('week',now())",
        [id],
      ),
      pool.query(
        "SELECT subject_id,exam_date,paper_label FROM exam_dates WHERE user_id=$1 AND subject_id=ANY($2::text[]) AND exam_date>=CURRENT_DATE ORDER BY exam_date LIMIT 1",
        [id, selected],
      ),
      pool.query(
        `SELECT c.id AS chapter_id, c.name, c.subject_id, s.name AS subject_name, c.unit_marks,
                COALESCE(p.confidence, 'Shaky') AS confidence,
                COUNT(a.id)::int AS attempts,
                CASE WHEN COUNT(a.id) = 0 THEN NULL
                     ELSE ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / COUNT(a.id), 0)::int
                END AS accuracy
         FROM chapters c
         JOIN subjects s ON s.id = c.subject_id
         LEFT JOIN chapter_progress p ON p.chapter_id = c.id AND p.user_id = $1
         LEFT JOIN questions q ON q.chapter_id = c.id AND q.owner_id = $1
         LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = $1
         WHERE c.subject_id = ANY($2::text[])
         GROUP BY c.id, c.name, c.subject_id, s.name, c.unit_marks, p.confidence
         ORDER BY
           CASE COALESCE(p.confidence, 'Shaky') WHEN 'Weak' THEN 0 WHEN 'Shaky' THEN 1 ELSE 2 END,
           COALESCE(CASE WHEN COUNT(a.id) = 0 THEN 55 ELSE ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / COUNT(a.id), 0) END, 55) ASC,
           c.unit_marks DESC
         LIMIT 3`,
        [id, selected],
      ),
      pool.query("SELECT paper_id, status FROM paper_progress WHERE user_id=$1", [id]),
      getUploadedPyqArchive(),
    ]);

    const selectedSet = new Set(selected);
    const archiveTotal = fullArchive.filter((item) => selectedSet.has(item.subjectId)).length;
    const profilePapers = getPapersForProfile(selected, mathLevel === "Basic" ? "Basic" : "Standard")
      .filter((p) => p.category !== "Marking Scheme");
    const paperIds = new Set(profilePapers.map((p) => p.id));
    const papersDone = paperRows.rows.filter(
      (r) => paperIds.has(String(r.paper_id)) && (r.status === "Done" || r.status === "Solved"),
    ).length;
    const papersRead = 0;

    const stats = chapterStats.rows[0] as Record<string, number | undefined>;
    const pyqs = pyqStats.rows[0] as Record<string, number | undefined>;
    const chapterTotal = Number(stats.total ?? 0);
    const chapterDone = Number(stats.completed ?? 0);
    const attemptTotal = Number(pyqs.attempts ?? 0);
    const accuracyRatio = attemptTotal > 0 ? Number(pyqs.correct ?? 0) / attemptTotal : 0.65;
    const syllabusRatio = chapterTotal > 0 ? chapterDone / chapterTotal : 0;
    const pyqRatio = Number(pyqs.total ?? 1) > 0 ? Number(pyqs.solved ?? 0) / Number(pyqs.total ?? 1) : 0;
    const projectedScore = Math.min(99, Math.max(45, Math.round(18 + 80 * (0.35 * syllabusRatio + 0.30 * pyqRatio + 0.35 * accuracyRatio))));

    const firstExamDate = normalizeFirstExamDate(toIsoDate(profile.first_exam_date));
    const nowUtc = new Date();
    const todayUtcMidnight = Date.UTC(nowUtc.getUTCFullYear(), nowUtc.getUTCMonth(), nowUtc.getUTCDate());
    const examUtcMidnight = new Date(`${firstExamDate}T00:00:00Z`).getTime();
    const daysToBoards = Math.max(0, Math.round((examUtcMidnight - todayUtcMidnight) / 86_400_000));

    return reply.send({
      profile: profilePublic(profile),
      daysToBoards,
      projectedScore,
      chapters: {
        total: chapterTotal,
        completed: chapterDone,
        due: Number(stats.due ?? 0),
      },
      questions: {
        total: archiveTotal,
        solved: Number(pyqs.solved ?? 0),
        missed: Number(pyqs.missed ?? 0),
        attempts: attemptTotal,
        correct: Number(pyqs.correct ?? 0),
      },
      papers: {
        total: profilePapers.length,
        done: papersDone,
        read: papersRead,
      },
      tasksToday: tasks.rows[0] ?? { completed: 0, total: 0 },
      minutesThisWeek: Number(sessions.rows[0]?.minutes ?? 0),
      minutesToday: Number(sessions.rows[0]?.minutes_today ?? 0),
      targetWeeklyMinutes: Number(profile.daily_goal_hours) * 60 * 7,
      nextExam: nextExam.rows[0] ?? null,
      topWeakChapters: weakRanked.rows,
    });
  });

  app.get("/api/v1/backup", { preHandler: [app.authenticate] }, async (request, reply) => {
    const id = userId(request);
    const tables = [
      "profiles",
      "tasks",
      "chapter_progress",
      "paper_progress",
      "questions",
      "question_attempts",
      "mistakes",
      "focus_sessions",
      "exam_dates",
      "internal_assessments",
    ];
    const backup: Record<string, unknown> = { format: "class10-prep-backup-v2", exportedAt: new Date().toISOString() };
    for (const table of tables) {
      const ownerColumn = table === "questions" ? "owner_id" : "user_id";
      const result = await pool.query(`SELECT * FROM ${table} WHERE ${ownerColumn}=$1`, [id]);
      backup[table] = result.rows;
    }
    return reply.header("Content-Disposition", 'attachment; filename="class10-board-prep-backup.json"').send(backup);
  });

  app.post("/api/v1/backup/import", { preHandler: [app.authenticate] }, async (request, reply) => {
    const uid = userId(request);
    const body = z.object({
      profiles: z.array(z.record(z.string(), z.unknown())).optional(),
      chapter_progress: z.array(z.record(z.string(), z.unknown())).optional(),
      paper_progress: z.array(z.record(z.string(), z.unknown())).optional(),
      tasks: z.array(z.record(z.string(), z.unknown())).optional(),
      focus_sessions: z.array(z.record(z.string(), z.unknown())).optional(),
      questions: z.array(z.record(z.string(), z.unknown())).optional(),
    }).passthrough().parse(request.body);

    const allowedTaskTypes = new Set([
      "Homework", "Sample Paper", "PYQ Drill", "Revision", "Pre-Board / Unit Test",
      "Portfolio / Internal", "Map & Diagram Practice", "Paper: Solve", "Paper: Read",
      "Paper: Solved", "Paper: Read Done", "Chapter Target", "Study Target",
    ]);
    const allowedDurations = [15, 30, 45, 60, 120, 180];
    const snapDuration = (val: unknown): number => {
      const n = Number(val);
      if (!Number.isFinite(n)) return 45;
      return allowedDurations.reduce((best, curr) =>
        Math.abs(curr - n) < Math.abs(best - n) ? curr : best,
      );
    };

    await inTransaction(pool, async (client) => {
      if (Array.isArray(body.profiles) && body.profiles[0]) {
        const p = body.profiles[0];
        const subjectTargetsJson =
          p.subject_targets && typeof p.subject_targets === "object"
            ? JSON.stringify(p.subject_targets)
            : null;
        const parsedTarget = p.target_percentage !== undefined && p.target_percentage !== null
          ? Number(p.target_percentage)
          : NaN;
        const parsedGoal = p.daily_goal_hours !== undefined && p.daily_goal_hours !== null
          ? Number(p.daily_goal_hours)
          : NaN;
        await client.query(
          `UPDATE profiles SET
             display_name = COALESCE($2, display_name),
             math_level = COALESCE($3, math_level),
             second_language = COALESCE($4, second_language),
             target_percentage = COALESCE($5, target_percentage),
             daily_goal_hours = COALESCE($6, daily_goal_hours),
             first_exam_date = COALESCE($7, first_exam_date),
             subject_targets = COALESCE($8::jsonb, subject_targets),
             updated_at = now()
           WHERE user_id = $1`,
          [
            uid,
            typeof p.display_name === "string" && p.display_name.trim() ? p.display_name.trim().slice(0, 48) : null,
            p.math_level === "Standard" || p.math_level === "Basic" ? p.math_level : null,
            typeof p.second_language === "string" && catalog.languages.includes(p.second_language) ? p.second_language : null,
            Number.isFinite(parsedTarget) && parsedTarget >= 1 && parsedTarget <= 100 ? parsedTarget : null,
            Number.isFinite(parsedGoal) && parsedGoal >= 0.5 && parsedGoal <= 16 ? parsedGoal : null,
            typeof p.first_exam_date === "string" ? p.first_exam_date.slice(0, 10) : null,
            subjectTargetsJson,
          ],
        );
      }

      if (Array.isArray(body.chapter_progress)) {
        for (const cp of body.chapter_progress) {
          const cid = typeof cp.chapter_id === "string" ? cp.chapter_id : "";
          if (!cid || !getChapter(cid)) continue;
          const conf = cp.confidence === "Weak" || cp.confidence === "Shaky" || cp.confidence === "Confident" ? cp.confidence : "Shaky";
          await client.query(
            `INSERT INTO chapter_progress (user_id, chapter_id, completed, confidence, checklist, notes)
             VALUES ($1, $2, $3, $4, $5::jsonb, $6)
             ON CONFLICT (user_id, chapter_id) DO UPDATE SET
               completed = EXCLUDED.completed,
               confidence = EXCLUDED.confidence,
               checklist = EXCLUDED.checklist,
               notes = EXCLUDED.notes,
               updated_at = now()`,
            [uid, cid, Boolean(cp.completed), conf, JSON.stringify(cp.checklist ?? {}), typeof cp.notes === "string" ? cp.notes.slice(0, 20_000) : ""],
          );
        }
      }

      if (Array.isArray(body.paper_progress)) {
        const validPaperIds = new Set(CBSE_PAPERS_CATALOG.map((p) => p.id));
        const validStatuses = new Set(["Not Started", "Read", "Solved", "Done"]);
        for (const pp of body.paper_progress) {
          const pid = typeof pp.paper_id === "string" ? pp.paper_id : "";
          const st = typeof pp.status === "string" && validStatuses.has(pp.status) ? pp.status : "Not Started";
          if (!pid || !validPaperIds.has(pid)) continue;
          await client.query(
            `INSERT INTO paper_progress (user_id, paper_id, status, notes, updated_at)
             VALUES ($1, $2, $3, $4, now())
             ON CONFLICT (user_id, paper_id) DO UPDATE SET
               status = EXCLUDED.status,
               notes = EXCLUDED.notes,
               updated_at = now()`,
            [uid, pid, st, typeof pp.notes === "string" ? pp.notes.slice(0, 2000) : ""],
          );
        }
      }

      if (Array.isArray(body.tasks)) {
        await client.query("DELETE FROM tasks WHERE user_id = $1", [uid]);
        for (const t of body.tasks) {
          const title = typeof t.title === "string" ? t.title.trim().slice(0, 160) : "";
          const subj = typeof t.subject_id === "string" && getSubject(t.subject_id) ? t.subject_id : null;
          if (!title || !subj) continue;
          const rawType = typeof t.task_type === "string" && allowedTaskTypes.has(t.task_type) ? t.task_type : "Study Target";
          const due = typeof t.due_date === "string" ? t.due_date.slice(0, 10) : new Date().toISOString().slice(0, 10);
          const dur = snapDuration(t.duration_minutes);
          const prio = t.priority === "High" || t.priority === "Medium" || t.priority === "Low" ? t.priority : "Medium";
          const chMeta = typeof t.chapter_id === "string" ? getChapter(t.chapter_id) : undefined;
          const chId = chMeta && chMeta.subjectId === subj ? chMeta.id : null;
          const completedAt = typeof t.completed_at === "string" && t.completed_at ? t.completed_at : null;
          await client.query(
            `INSERT INTO tasks (id, user_id, title, subject_id, chapter_id, task_type, due_date, duration_minutes, priority, subtasks, completed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)`,
            [randomUUID(), uid, title, subj, chId, rawType, due, dur, prio, JSON.stringify(Array.isArray(t.subtasks) ? t.subtasks : []), completedAt],
          );
        }
      }

      if (Array.isArray(body.focus_sessions)) {
        await client.query("DELETE FROM focus_sessions WHERE user_id = $1", [uid]);
        for (const fsRow of body.focus_sessions) {
          const mins = Number(fsRow.minutes);
          if (!Number.isFinite(mins) || mins < 1) continue;
          const clampedMins = Math.min(240, Math.round(mins));
          const subj = typeof fsRow.subject_id === "string" && getSubject(fsRow.subject_id) ? fsRow.subject_id : null;
          const chId = typeof fsRow.chapter_id === "string" && getChapter(fsRow.chapter_id) ? fsRow.chapter_id : null;
          const started = typeof fsRow.started_at === "string" ? fsRow.started_at : new Date().toISOString();
          const completed = typeof fsRow.completed_at === "string" ? fsRow.completed_at : started;
          await client.query(
            `INSERT INTO focus_sessions (id, user_id, subject_id, chapter_id, minutes, started_at, completed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [randomUUID(), uid, subj, chId, clampedMins, started, completed],
          );
        }
      }

      if (Array.isArray(body.questions)) {
        for (const q of body.questions) {
          const extId = typeof q.external_id === "string" ? q.external_id : null;
          if (!extId) continue;
          const st = q.status === "Unsolved" || q.status === "Mistake" || q.status === "Mastered" ? q.status : "Unsolved";
          await client.query(
            `UPDATE questions SET status = $3, bookmarked = $4, updated_at = now()
             WHERE owner_id = $1 AND external_id = $2`,
            [uid, extId, st, Boolean(q.bookmarked)],
          );
        }
      }
    });

    const refreshed = await getProfile(pool, uid);
    await seedUserPyqs(pool, uid, String(refreshed.second_language), String(refreshed.math_level) as "Standard" | "Basic");
    const pub = profilePublic(refreshed);
    const refreshedToken = tokenFor(
      app,
      {
        id: uid,
        email: (request as UserRequest).user.email,
        displayName: pub.displayName,
        mathLevel: pub.mathLevel,
        secondLanguage: pub.secondLanguage,
        firstExamDate: pub.firstExamDate,
        targetPercentage: pub.targetPercentage,
        dailyGoalHours: pub.dailyGoalHours,
      },
      config.JWT_EXPIRES_IN,
    );
    setSessionCookie(request, reply, refreshedToken);
    return reply.send({ restored: true, profile: pub });
  });

  app.get("/api/v1/calendar.ics", { preHandler: [app.authenticate] }, async (request, reply) => {
    const id = userId(request);
    const profile = await getProfile(pool, id);
    const selected = getSelectedSubjectIds(String(profile.second_language));
    const [tasks, exams] = await Promise.all([
      pool.query("SELECT title,due_date,duration_minutes FROM tasks WHERE user_id=$1 AND subject_id=ANY($2::text[]) AND completed_at IS NULL ORDER BY due_date", [id, selected]),
      pool.query("SELECT s.name,exam_date,paper_label FROM exam_dates e JOIN subjects s ON s.id=e.subject_id WHERE user_id=$1 AND subject_id=ANY($2::text[]) ORDER BY exam_date", [id, selected]),
    ]);
    const escape = (value: string) => value.replace(/\\/g, "\\\\").replace(/[,;]/g, "\\$&").replace(/\r?\n/g, "\\n");
    const nextDay = (value: unknown) => {
      const date = new Date(`${toIsoDate(value)}T00:00:00Z`);
      date.setUTCDate(date.getUTCDate() + 1);
      return date.toISOString().slice(0, 10).replaceAll("-", "");
    };
    const events = [
      ...tasks.rows.map((task) => `BEGIN:VEVENT\r\nUID:${randomUUID()}@class10prep.local\r\nDTSTART;VALUE=DATE:${(toIsoDate(task.due_date) ?? "").replaceAll("-", "")}\r\nDTEND;VALUE=DATE:${nextDay(task.due_date)}\r\nSUMMARY:${escape(String(task.title))}\r\nDESCRIPTION:Planned duration ${task.duration_minutes} minutes\r\nEND:VEVENT`),
      ...exams.rows.map((exam) => `BEGIN:VEVENT\r\nUID:${randomUUID()}@class10prep.local\r\nDTSTART;VALUE=DATE:${(toIsoDate(exam.exam_date) ?? "").replaceAll("-", "")}\r\nDTEND;VALUE=DATE:${nextDay(exam.exam_date)}\r\nSUMMARY:${escape(`${exam.name} ${exam.paper_label ?? "Board Exam"}`)}\r\nEND:VEVENT`),
    ];
    const content = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Class 10 Board Prep//CBSE Study Plan//EN", ...events, "END:VCALENDAR"].join("\r\n");
    return reply.type("text/calendar; charset=utf-8").header("Content-Disposition", 'attachment; filename="class10-study-plan.ics"').send(content);
  });

  return app;
}
