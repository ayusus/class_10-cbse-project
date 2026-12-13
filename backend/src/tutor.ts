import { GoogleGenAI } from "@google/genai";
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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY is not configured on the server. Add it in Settings > Secrets to use the CBSE AI Tutor.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 503;
    (err as Error & { statusCode?: number; code?: string }).code = "AI_NOT_CONFIGURED";
    throw err;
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
  const secondLanguage = String(profile.second_language);
  const mathLevel = String(profile.math_level) === "Basic" ? "Basic (241)" : "Standard (041)";
  const allowedSubjects = getSelectedSubjectIds(secondLanguage);
  const allowedSubjectNames = allowedSubjects
    .map((id) => {
      const s = getSubject(id);
      if (!s) return id;
      return id === "math" ? `Mathematics ${mathLevel}` : `${s.name} (${s.code})`;
    })
    .join(", ");

  // Pull live student telemetry from DB for true personalization & test analysis
  const [chapterStatsRes, mistakesRes, pyqSummaryRes, subjectAccRes, focusRes] = await Promise.all([
    pool.query(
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
    ),
    pool.query(
      `SELECT m.description, m.error_cause, m.source_year, s.name AS subject_name, c.name AS chapter_name
       FROM mistakes m
       JOIN subjects s ON s.id = m.subject_id
       JOIN chapters c ON c.id = m.chapter_id
       WHERE m.user_id = $1 AND m.status = 'Unresolved' AND m.subject_id = ANY($2::text[])
       ORDER BY m.created_at DESC LIMIT 8`,
      [userId, allowedSubjects],
    ),
    pool.query(
      `SELECT COUNT(*)::int AS total_pyqs,
              COUNT(*) FILTER (WHERE status = 'Mastered')::int AS mastered,
              COUNT(*) FILTER (WHERE status = 'Mistake')::int AS missed
       FROM questions WHERE owner_id = $1 AND subject_id = ANY($2::text[])`,
      [userId, allowedSubjects],
    ),
    pool.query(
      `SELECT s.name, COUNT(a.id)::int AS attempts,
              COALESCE(ROUND(100.0 * SUM(CASE WHEN a.is_correct THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0), 1), 0) AS accuracy,
              COALESCE(ROUND(AVG(a.time_seconds)), 0)::int AS avg_seconds
       FROM subjects s
       LEFT JOIN questions q ON q.subject_id = s.id AND q.owner_id = $1
       LEFT JOIN question_attempts a ON a.question_id = q.id AND a.user_id = $1
       WHERE s.id = ANY($2::text[])
       GROUP BY s.id, s.name`,
      [userId, allowedSubjects],
    ),
    pool.query(
      `SELECT COALESCE(SUM(minutes), 0)::int AS week_minutes
       FROM focus_sessions WHERE user_id = $1 AND completed_at >= date_trunc('week', now())`,
      [userId],
    ),
  ]);

  const weakChapters = chapterStatsRes.rows
    .filter((r) => r.confidence === "Weak" || (Number(r.attempts) > 0 && Number(r.accuracy) < 65))
    .sort((a, b) => Number(b.unit_marks) - Number(a.unit_marks))
    .slice(0, 8);

  const studiedCount = chapterStatsRes.rows.filter((r) => Boolean(r.completed)).length;
  const totalChapters = chapterStatsRes.rows.length;
  const pyqRow = pyqSummaryRes.rows[0] ?? { total_pyqs: 0, mastered: 0, missed: 0 };

  let activeQuestionBlock = "";
  if (input.questionId) {
    const qRes = await pool.query(
      `SELECT q.prompt, q.marks, q.format, q.source_year, q.paper_source, q.answer_text,
              q.marking_scheme, q.options, q.metadata, s.name AS subject_name, c.name AS chapter_name
       FROM questions q
       JOIN subjects s ON s.id = q.subject_id
       JOIN chapters c ON c.id = q.chapter_id
       WHERE q.id = $1 AND q.owner_id = $2`,
      [input.questionId, userId],
    );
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

  // Ground with real verbatim PYQs from the uploaded markdown archive matching the query/chapter
  const searchQuery = [
    input.message,
    activeChapter?.name ?? "",
    weakChapters.slice(0, 2).map((w) => String(w.name)).join(" "),
  ]
    .filter(Boolean)
    .join(" ");

  const archiveMatches = await findRelevantArchivePyqs({
    allowedSubjects,
    subjectId: input.subjectId ?? activeChapter?.subjectId,
    queryText: searchQuery,
    limit: 4,
  });

  const archiveContext = archiveMatches.length > 0
    ? archiveMatches
        .map(
          (item, i) =>
            `[PYQ ${i + 1}] (${item.subjectLabel} · ${item.chapterTitle} · ${item.source}):\n${item.prompt.slice(0, 420)}`,
        )
        .join("\n\n")
    : "No specific archive snippet matched; rely on the uploaded CBSE PYQ bank and NCERT Class 10.";

  const systemInstruction = `You are the **CBSE Class 10 Board Tutor** inside the student's study planner.
Follow these STRICT rules at all times:
1. **Strict CBSE Class 10 Rationalised Syllabus Scope**: ONLY teach, analyze, and explain content belonging to CBSE Class 10 (NCERT rationalised curriculum) for this student's exact 5 subjects: ${allowedSubjectNames}.
   - NEVER teach Class 11/12, JEE/NEET, or deleted CBSE topics.
   - If the student asks about a deleted topic (listed below), politely inform them it is deleted from the CBSE Class 10 board syllabus and redirect to high-yield exam topics.
   - If the student is taking Mathematics Basic (241), keep solutions NCERT-direct and accessible; if Standard (041), include board-level proofs, competency, and application depth.
   - If the student's 2nd language is Hindi Course A (002), strictly use Kshitij Bhag-2 & Kritika Bhag-2 (NEVER Sparsh/Sanchayan from Course B).
   - If the student's 2nd language is Hindi Course B (085), strictly use Sparsh Bhag-2 & Sanchayan Bhag-2 (NEVER Kshitij/Kritika from Course A).
2. **CBSE Marking Scheme Precision**: Structure explanations the way CBSE board examiners award marks — concise numbered steps showing exact keywords, formulas, balanced equations, units, and step-marking (e.g., 0.5M / 1M).
3. **Math & Science Formatting**: Use clean LaTeX enclosed in single \`$...$\` for inline math/chemical formulas (e.g., \`$x^2 - 5x + 6 = 0$\`, \`$2\\text{Pb(NO}_3)_2$\`). Keep answers crisp, scannable, and calm — no fluff, no space/mission metaphors.
4. **Actionable Personalization**: Ground every test analysis, study plan, and weakness diagnosis directly in the student's real live metrics and verbatim CBSE PYQs provided below. Cite exact PYQ years/sources when referencing PYQs.

STUDENT PROFILE & LIVE PERFORMANCE SNAPSHOT:
- Name: ${String(profile.display_name)}
- Maths Level: ${mathLevel}
- Active 5 Subjects: ${allowedSubjectNames}
- Target Board Score: ${Number(profile.target_percentage)}% · First Exam Date: ${profile.first_exam_date ? String(profile.first_exam_date).slice(0, 10) : "Not set"}
- Syllabus Studied: ${studiedCount} / ${totalChapters} chapters
- Practiced PYQ Progress: ${pyqRow.mastered} mastered, ${pyqRow.missed} in retry queue
- Focus Study This Week: ${focusRes.rows[0]?.week_minutes ?? 0} minutes

SUBJECT ACCURACY & SPEED:
${subjectAccRes.rows.map((r) => `- ${r.name}: ${r.attempts} attempts, ${r.accuracy}% accuracy, avg ${r.avg_seconds}s/question`).join("\n")}

WEAK / PRIORITY CHAPTERS TO FIX:
${weakChapters.length > 0 ? weakChapters.map((w) => `- ${w.subject_name} · ${w.name} (${w.unit_marks}M unit, confidence: ${w.confidence}, accuracy: ${Number(w.accuracy) >= 0 ? `${w.accuracy}%` : "unattempted"})`).join("\n") : "- No weak chapters flagged yet; focus on high-weightage chapters."}

UNRESOLVED MISTAKES LOG:
${mistakesRes.rows.length > 0 ? mistakesRes.rows.map((m) => `- [${m.subject_name} · ${m.chapter_name}] (${m.error_cause}, ${m.source_year ?? "PYQ"}): ${String(m.description).slice(0, 140)}`).join("\n") : "- Zero unresolved mistakes logged yet."}
${input.recentQuizSummary ? `
RECENT QUIZ SESSION JUST COMPLETED:
- Mode: ${input.recentQuizSummary.mode}
- Score: ${input.recentQuizSummary.scoreEarned}/${input.recentQuizSummary.totalMarks} marks (${input.recentQuizSummary.correctCount}/${input.recentQuizSummary.totalQuestions} correct)
- Avg time per question: ${input.recentQuizSummary.avgSeconds}s
- Chapters needing work from this test: ${input.recentQuizSummary.weakChapters.join(", ") || "None"}` : ""}
${activeChapterBlock}
${activeQuestionBlock}

DELETED CBSE TOPICS FOR THIS STUDENT (NEVER RECOMMEND STUDYING THESE):
${getDeletedTopicsSummary(allowedSubjects)}

RELEVANT VERBATIM CBSE PYQS FROM THE UPLOADED ARCHIVE:
${archiveContext}

Response length guideline: Keep responses focused, structured with short headings or bullet points, and under ~320 words unless explaining a full 5-mark proof or multi-part test analysis.`;

  const contents = [
    ...input.history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: "user" as const,
      parts: [{ text: input.message }],
    },
  ];

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents,
    config: {
      systemInstruction,
    },
  });

  const reply = (response.text ?? "").trim();
  if (!reply) {
    const err = new Error("The CBSE AI Tutor returned an empty response. Please try asking again.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 502;
    (err as Error & { statusCode?: number; code?: string }).code = "AI_EMPTY_RESPONSE";
    throw err;
  }

  return {
    reply,
    referencedPyqs: archiveMatches.slice(0, 3).map((m) => ({
      source: m.source,
      chapter: m.chapterTitle,
      snippet: m.prompt.slice(0, 160),
    })),
  };
}
