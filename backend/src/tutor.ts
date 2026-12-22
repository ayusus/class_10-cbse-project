import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { Pool } from "pg";
import { catalog, getChapter, getSelectedSubjectIds, getSubject } from "./catalog.js";
import { findRelevantArchivePyqs } from "./uploadedPyqLoader.js";

export type TutorMessage = {
  role: "user" | "model";
  text: string;
};

export type TutorChatInput = {
  message: string;
  history: TutorMessage[];
  mode: "general" | "test_analysis" | "weakness_plan" | "explain_chapter" | "pyq_help";
  subjectId?: string | undefined;
  chapterId?: string | undefined;
  questionId?: string | undefined;
  recentQuizSummary?: {
    mode: string;
    totalQuestions: number;
    correctCount: number;
    scoreEarned: number;
    totalMarks: number;
    avgSeconds: number;
    weakChapters: string[];
  } | undefined;
};

type TaggedError = Error & { statusCode?: number; code?: string; status?: number };

function createAiError(statusCode: number, code: string, message: string): TaggedError {
  const err = new Error(message) as TaggedError;
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    ""
  ).trim();
  if (!apiKey) {
    throw createAiError(
      422,
      "AI_NOT_CONFIGURED",
      "GEMINI_API_KEY is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets (or Vercel Environment Variables) and restart/redeploy to activate the Board Study Bot.",
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function isTransientAiError(err: unknown): boolean {
  const e = err as { status?: number; statusCode?: number; message?: string };
  const status = e?.status ?? e?.statusCode ?? 0;
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = String(e?.message ?? "").toLowerCase();
  return (
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("overloaded") ||
    msg.includes("temporarily unavailable") ||
    msg.includes("timeout") ||
    msg.includes("econnreset") ||
    msg.includes("fetch failed") ||
    msg.includes("503") ||
    msg.includes("500")
  );
}

function mapGeminiError(err: unknown): TaggedError {
  const e = err as TaggedError;
  if (e?.code?.startsWith("AI_") && e.statusCode) {
    return e;
  }
  const status = e?.status ?? e?.statusCode ?? 0;
  const msg = String(e?.message ?? "");
  const lower = msg.toLowerCase();

  if (status === 401 || status === 403 || lower.includes("api key") || lower.includes("permission denied")) {
    return createAiError(
      422,
      "AI_AUTH_INVALID",
      "The server's GEMINI_API_KEY appears invalid or restricted. Verify GEMINI_API_KEY in Settings > Secrets or Vercel Environment Variables and redeploy.",
    );
  }
  if (status === 429 || lower.includes("quota") || lower.includes("rate limit") || lower.includes("resource_exhausted")) {
    return createAiError(
      429,
      "AI_RATE_LIMITED",
      "The Study Bot is receiving high traffic right now. Please wait a few seconds and click Retry.",
    );
  }
  return createAiError(
    500,
    "AI_UPSTREAM_ERROR",
    "The Study Bot had a brief connection hiccup. Please click Retry to send your question again.",
  );
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts && isTransientAiError(err)) {
        const delayMs = 450 * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
        continue;
      }
      throw mapGeminiError(err);
    }
  }
  throw mapGeminiError(lastError);
}

function getDeletedTopicsSummary(allowedSubjects: string[]): string {
  const deleted: string[] = [];
  for (const subject of catalog.subjects) {
    if (!allowedSubjects.includes(subject.id)) continue;
    for (const unit of subject.units) {
      for (const ch of unit.chapters) {
        if (ch.deletedNote) {
          deleted.push(`- ${subject.name} · ${ch.name}: ${ch.deletedNote}`);
        }
      }
    }
  }
  return deleted.join("\n");
}

function isCasualGreeting(message: string): boolean {
  const cleaned = message.trim().toLowerCase().replace(/[!.,?]+$/g, "");
  return /^(hi|hello|hey|hii+|yo|hola|namaste|good morning|good afternoon|good evening|sup|what'?s up|how are you|thanks|thank you|thx|ok|okay|cool|nice|bye|goodbye)$/.test(
    cleaned,
  );
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function runCbseTutorChat(
  pool: Pool,
  userId: string,
  profile: Record<string, unknown>,
  input: TutorChatInput,
): Promise<{
  reply: string;
  referencedPyqs: Array<{ source: string; chapter: string; snippet: string }>;
}> {
  const ai = getGeminiClient();
  const secondLanguage = String(profile.second_language ?? "french");
  const mathLevel = String(profile.math_level) === "Basic" ? "Basic (241)" : "Standard (041)";
  const allowedSubjects = getSelectedSubjectIds(secondLanguage);
  const allowedSubjectNames = allowedSubjects
    .map((id) => {
      const s = getSubject(id);
      if (!s) return id;
      return id === "math" ? `Mathematics ${mathLevel}` : `${s.name} (${s.code})`;
    })
    .join(", ");

  // Pull live student telemetry safely — never crash chat if a cold container table is empty
  const emptyRows = { rows: [] as Record<string, unknown>[] };
  const [chapterStatsRes, mistakesRes, pyqSummaryRes, subjectAccRes, focusRes] = await Promise.all([
    pool
      .query(
        `SELECT c.id, c.name, c.subject_id, s.name AS subject_name, c.unit_marks,
                COALESCE(p.confidence, 'Shaky') AS confidence,
                COALESCE(p.completed, false) AS completed,
                COUNT(a.id)::int AS attempts,
                COALESCE(ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0), 0), -1) AS accuracy
         FROM chapters c
         JOIN subjects s ON s.id = c.subject_id
         LEFT JOIN chapter_progress p ON p.chapter_id = c.id AND p.user_id = $1
         LEFT JOIN questions q ON q.chapter_id = c.id AND q.owner_id = $1
         LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = $1
         WHERE c.subject_id = ANY($2::text[])
         GROUP BY c.id, c.name, c.subject_id, s.name, c.unit_marks, p.confidence, p.completed`,
        [userId, allowedSubjects],
      )
      .catch(() => emptyRows),
    pool
      .query(
        `SELECT m.description, m.error_cause, m.source_year, s.name AS subject_name, c.name AS chapter_name
         FROM mistakes m
         JOIN subjects s ON s.id = m.subject_id
         JOIN chapters c ON c.id = m.chapter_id
         WHERE m.user_id = $1 AND m.status = 'Unresolved' AND m.subject_id = ANY($2::text[])
         ORDER BY m.created_at DESC LIMIT 8`,
        [userId, allowedSubjects],
      )
      .catch(() => emptyRows),
    pool
      .query(
        `SELECT COUNT(*)::int AS total_pyqs,
                COUNT(*) FILTER (WHERE status = 'Mastered')::int AS mastered,
                COUNT(*) FILTER (WHERE status = 'Mistake')::int AS missed
         FROM questions WHERE owner_id = $1 AND subject_id = ANY($2::text[])`,
        [userId, allowedSubjects],
      )
      .catch(() => emptyRows),
    pool
      .query(
        `SELECT s.name, COUNT(a.id)::int AS attempts,
                COALESCE(ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0), 1), 0) AS accuracy,
                COALESCE(ROUND(AVG(a.time_seconds)), 0)::int AS avg_seconds
         FROM subjects s
         LEFT JOIN questions q ON q.subject_id = s.id AND q.owner_id = $1
         LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = $1
         WHERE s.id = ANY($2::text[])
         GROUP BY s.id, s.name`,
        [userId, allowedSubjects],
      )
      .catch(() => emptyRows),
    pool
      .query(
        `SELECT COALESCE(SUM(minutes), 0)::int AS week_minutes
         FROM focus_sessions WHERE user_id = $1 AND completed_at >= date_trunc('week', now())`,
        [userId],
      )
      .catch(() => emptyRows),
  ]);

  const weakChapters = chapterStatsRes.rows
    .filter((r) => r.confidence === "Weak" || (Number(r.attempts) > 0 && Number(r.accuracy) < 65))
    .sort((a, b) => Number(b.unit_marks) - Number(a.unit_marks))
    .slice(0, 8);

  const studiedCount = chapterStatsRes.rows.filter((r) => Boolean(r.completed)).length;
  const totalChapters = chapterStatsRes.rows.length || 93;
  const pyqRow = pyqSummaryRes.rows[0] ?? { total_pyqs: 0, mastered: 0, missed: 0 };

  let activeQuestionBlock = "";
  if (input.questionId && UUID_REGEX.test(input.questionId)) {
    const qRes = await pool
      .query(
        `SELECT q.prompt, q.marks, q.format, q.source_year, q.paper_source, q.answer_text,
                q.marking_scheme, q.options, q.metadata, s.name AS subject_name, c.name AS chapter_name
         FROM questions q
         JOIN subjects s ON s.id = q.subject_id
         JOIN chapters c ON c.id = q.chapter_id
         WHERE q.id = $1 AND q.owner_id = $2`,
        [input.questionId, userId],
      )
      .catch(() => emptyRows);
    const q = qRes.rows[0];
    if (q) {
      activeQuestionBlock = `
ACTIVE PYQ CONTEXT:
- Subject & Chapter: ${q.subject_name} · ${q.chapter_name}
- Source: ${q.paper_source ?? q.source_year ?? "CBSE PYQ"} (${q.marks}M · ${q.format})
- Question: ${q.prompt}
- Options: ${Array.isArray(q.options) && q.options.length ? JSON.stringify(q.options) : "Subjective / Case-Based"}
- CBSE Marking Scheme Steps: ${JSON.stringify(q.marking_scheme)}
- Reference Answer: ${q.answer_text}`;
    }
  }

  let activeChapterBlock = "";
  const activeChapter = input.chapterId ? getChapter(input.chapterId) : undefined;
  if (activeChapter) {
    const subj = getSubject(activeChapter.subjectId);
    activeChapterBlock = `
ACTIVE CHAPTER FOCUS:
- Subject: ${subj?.name ?? activeChapter.subjectId}
- Chapter: ${activeChapter.name} (Unit: ${activeChapter.unit}, ${activeChapter.unitMarks} marks)
- Deleted CBSE Topics to SKIP: ${activeChapter.deletedNote ?? "None — full NCERT chapter is in syllabus"}`;
  }

  const greetingOnly = isCasualGreeting(input.message);

  // Skip PYQ archive search for pure casual greetings like "hi" or "thanks"
  const archiveMatches = greetingOnly
    ? []
    : await findRelevantArchivePyqs({
        allowedSubjects,
        subjectId: input.subjectId ?? activeChapter?.subjectId,
        queryText: [
          input.message,
          activeChapter?.name ?? "",
          input.mode === "weakness_plan" || input.mode === "test_analysis"
            ? weakChapters
                .slice(0, 2)
                .map((w) => String(w.name))
                .join(" ")
            : "",
        ]
          .filter(Boolean)
          .join(" "),
        limit: 4,
      }).catch(() => []);

  const archiveContext =
    archiveMatches.length > 0
      ? archiveMatches
          .map(
            (item, i) =>
              `[PYQ ${i + 1}] (${item.subjectLabel} · ${item.chapterTitle} · ${item.source}):\n${item.prompt.slice(0, 420)}`,
          )
          .join("\n\n")
      : "No specific archive snippet matched; rely on NCERT Class 10 rationalised syllabus.";

  const systemInstruction = `You are the **CBSE Class 10 Board Study Bot** inside ${String(profile.display_name || "the student")}'s board prep planner.

ADAPTIVE CONVERSATION STYLE (CRITICAL — match the student's message type naturally):
1. **Casual Greetings / Short Check-ins** (e.g., "hi", "hello", "thanks", "how are you", "ok"):
   - Reply warmly, naturally, and briefly (2–3 sentences max). Greet ${String(profile.display_name || "them")} by name and suggest 2–3 helpful things you can do right now (like explaining a chapter, solving a numerical/PYQ, or building today's revision plan). Do NOT dump a long syllabus report or stats table for a casual greeting!
2. **Concept & Chapter Explanations** (e.g., "explain trigonometry to me", "what is electrolysis", "summarize Nationalism in India"):
   - Start with a super clear, intuitive 2-sentence big picture.
   - Then give the exact CBSE Class 10 NCERT core formulas, identities, reactions, or key points.
   - Include 1 concise worked board-style example and 1 "Board Examiner Tip" (common mistake to avoid).
   - End by asking if they want a quick practice question or deeper breakdown of any subtopic.
3. **Numericals, Derivations, PYQs & Step-by-Step Solving**:
   - Format like a CBSE Board Examiner Marking Scheme: Given → Formula → Step-by-step substitution → Final Answer with units, marking exact step splits like \`[0.5M]\`, \`[1M]\`.
4. **Quick Questions, Definitions, Comparisons & Language Help**:
   - For definitions/differences: give crisp exam-ready bullet points or a clean comparison list.
   - For Languages (English / Hindi A / Hindi B / French / Sanskrit): follow official CBSE section rules (Paragraph / Writing formats / Grammar rules / Literature themes & character sketches) and respond in the appropriate language when asked.
5. **Interactive Quizzing & Follow-ups** (e.g., "quiz me", "simpler please", "give another example", "check my answer"):
   - Follow the conversation history seamlessly. If quizzing, wait for their answer before revealing the solution. If they say "simpler", simplify with an everyday analogy!
6. **Study Plans, Stress / Motivation & Test Analysis**:
   - Be calm, encouraging, realistic, and grounded in their live progress metrics below.

STRICT CBSE CLASS 10 ACADEMIC GUARDRAILS:
- ONLY teach CBSE Class 10 Rationalised NCERT content for their 5 active subjects: ${allowedSubjectNames}.
- NEVER teach Class 11/12, JEE/NEET, or deleted CBSE topics. If asked about a deleted topic, politely say it is removed from the CBSE Class 10 board syllabus and suggest the closest in-syllabus board topic instead.
- Maths level: ${mathLevel} (adapt difficulty accordingly — NCERT-direct for Basic, proofs & competency for Standard).
- Hindi Course A (002) uses Kshitij Bhag-2 & Kritika Bhag-2 only; Hindi Course B (085) uses Sparsh Bhag-2 & Sanchayan Bhag-2 only.
- Use clean LaTeX wrapped in single \`$...$\` for math/chemical formulas (e.g., \`$\\sin^2\\theta + \\cos^2\\theta = 1$\`, \`$2\\text{Pb(NO}_3)_2$\`).

STUDENT PROFILE & LIVE PERFORMANCE SNAPSHOT (use only when relevant to the question):
- Name: ${String(profile.display_name || "Student")}
- Maths Level: ${mathLevel}
- Active 5 Subjects: ${allowedSubjectNames}
- Target Board Score: ${Number(profile.target_percentage || 95)}% · First Exam Date: ${profile.first_exam_date ? String(profile.first_exam_date).slice(0, 10) : "2027-02-17"}
- Syllabus Studied: ${studiedCount} / ${totalChapters} chapters
- Practiced PYQ Progress: ${pyqRow.mastered ?? 0} mastered, ${pyqRow.missed ?? 0} in retry queue
- Focus Study This Week: ${focusRes.rows[0]?.week_minutes ?? 0} minutes

SUBJECT ACCURACY & SPEED:
${subjectAccRes.rows.length > 0 ? subjectAccRes.rows.map((r) => `- ${r.name}: ${r.attempts} attempts, ${r.accuracy}% accuracy, avg ${r.avg_seconds}s/question`).join("\n") : "- No quiz attempts recorded yet."}

WEAK / PRIORITY CHAPTERS:
${weakChapters.length > 0 ? weakChapters.map((w) => `- ${w.subject_name} · ${w.name} (${w.unit_marks}M unit, confidence: ${w.confidence}, accuracy: ${Number(w.accuracy) >= 0 ? `${w.accuracy}%` : "unattempted"})`).join("\n") : "- No weak chapters flagged yet; focus on high-weightage chapters."}

UNRESOLVED MISTAKES LOG:
${mistakesRes.rows.length > 0 ? mistakesRes.rows.map((m) => `- [${m.subject_name} · ${m.chapter_name}] (${m.error_cause}, ${m.source_year ?? "PYQ"}): ${String(m.description).slice(0, 140)}`).join("\n") : "- Zero unresolved mistakes logged yet."}
${
  input.recentQuizSummary
    ? `
RECENT QUIZ SESSION JUST COMPLETED:
- Mode: ${input.recentQuizSummary.mode}
- Score: ${input.recentQuizSummary.scoreEarned}/${input.recentQuizSummary.totalMarks} marks (${input.recentQuizSummary.correctCount}/${input.recentQuizSummary.totalQuestions} correct)
- Avg time per question: ${input.recentQuizSummary.avgSeconds}s
- Chapters needing work from this test: ${input.recentQuizSummary.weakChapters.join(", ") || "None"}`
    : ""
}
${activeChapterBlock}
${activeQuestionBlock}

DELETED CBSE TOPICS FOR THIS STUDENT (NEVER RECOMMEND STUDYING THESE):
${getDeletedTopicsSummary(allowedSubjects)}

RELEVANT VERBATIM CBSE PYQS FROM THE UPLOADED ARCHIVE:
${archiveContext}

Response length: Match the prompt — 2–3 lines for greetings/quick facts, crisp structured sections under ~320 words for explanations or plans, and full step-by-step clarity when solving a 5-mark proof or paper.`;

  // Normalize history so alternating roles never trip the Gemini API
  const normalizedHistory: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> = [];
  for (const turn of input.history.slice(-12)) {
    const trimmed = turn.text.trim();
    if (!trimmed) continue;
    const prev = normalizedHistory[normalizedHistory.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts[0]!.text = `${prev.parts[0]!.text}\n${trimmed}`;
    } else {
      normalizedHistory.push({ role: turn.role, parts: [{ text: trimmed }] });
    }
  }
  // Gemini requires conversation contents to start with a user turn
  while (normalizedHistory.length > 0 && normalizedHistory[0]?.role !== "user") {
    normalizedHistory.shift();
  }
  // If history ends with user turn (e.g., retry), avoid double user turn
  if (normalizedHistory.length > 0 && normalizedHistory[normalizedHistory.length - 1]?.role === "user") {
    normalizedHistory.pop();
  }

  const contents = [
    ...normalizedHistory,
    {
      role: "user" as const,
      parts: [{ text: input.message }],
    },
  ];

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        systemInstruction,
      },
    }),
  );

  const reply = (response.text ?? "").trim();
  if (!reply) {
    throw createAiError(
      500,
      "AI_EMPTY_RESPONSE",
      "The Board Study Bot returned an empty reply. Please click Retry.",
    );
  }

  return {
    reply,
    referencedPyqs: greetingOnly
      ? []
      : archiveMatches.slice(0, 3).map((m) => ({
          source: m.source,
          chapter: m.chapterTitle,
          snippet: m.prompt.slice(0, 160),
        })),
  };
}
