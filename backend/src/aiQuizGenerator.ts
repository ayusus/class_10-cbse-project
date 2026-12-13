import { GoogleGenAI, Type } from "@google/genai";
import { catalog, getChapter, getSubject } from "./catalog.js";
import {
  getAllowedQuestionTypes,
  getBoardPaperBlueprint,
  subjectAllowsAssertionReasoning,
} from "./cbseBlueprints.js";
import {
  findRelevantArchivePyqs,
  type LanguageSectionKey,
  type QuestionTypeKey,
} from "./uploadedPyqLoader.js";

export type AiQuizRequest = {
  subjectId: string;
  chapterId?: string | undefined;
  chapterIds?: string[] | undefined;
  languageSection?: LanguageSectionKey | undefined;
  languageSections?: LanguageSectionKey[] | undefined;
  mathLevel: "Standard" | "Basic";
  mode: "quiz" | "paper";
  exactBoardStructure?: boolean | undefined;
  difficulty: "NCERT Direct" | "Board Standard" | "High Competency";
  includeInTextFacts: boolean;
  counts: Partial<Record<QuestionTypeKey, number>>;
};

export type AiGeneratedQuestion = {
  id: string;
  subjectId: string;
  chapterId: string | null;
  chapterTitle: string;
  questionType: QuestionTypeKey;
  marks: 1 | 2 | 3 | 4 | 5 | 6;
  sectionLabel: string;
  prompt: string;
  passage?: string | undefined;
  options: string[];
  correctIndex: number | null;
  answer: string;
  markingScheme: string[];
  cbseGuidelineNote: string;
};

export type AiGeneratedPaperResponse = {
  title: string;
  subjectLabel: string;
  totalMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  questions: AiGeneratedQuestion[];
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.API_KEY ||
    ""
  ).trim();
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured on this server. Add GEMINI_API_KEY in Settings > Secrets (or Vercel Environment Variables) and restart/redeploy to generate AI CBSE quizzes and papers.",
    );
    (err as Error & { statusCode?: number; code?: string }).statusCode = 422;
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

async function generateWithRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const e = err as { status?: number; statusCode?: number; message?: string };
      const status = e?.status ?? e?.statusCode ?? 0;
      const msg = String(e?.message ?? "").toLowerCase();
      const transient =
        status === 429 ||
        status === 500 ||
        status === 502 ||
        status === 503 ||
        status === 504 ||
        msg.includes("rate limit") ||
        msg.includes("overloaded") ||
        msg.includes("temporarily unavailable") ||
        msg.includes("fetch failed");
      if (attempt < maxAttempts && transient) {
        await new Promise((resolve) => setTimeout(resolve, 500 * Math.pow(2, attempt - 1)));
        continue;
      }
      const wrapped = new Error(
        status === 429
          ? "AI quiz generator is busy right now. Please try again in a few seconds."
          : status === 401 || status === 403 || msg.includes("api key")
            ? "The server's GEMINI_API_KEY appears invalid or restricted. Verify GEMINI_API_KEY in Settings > Secrets or Vercel Environment Variables."
            : "AI quiz generation had a brief connection hiccup. Please try again.",
      ) as Error & { statusCode?: number; code?: string };
      wrapped.statusCode = status === 429 ? 429 : status === 401 || status === 403 || msg.includes("api key") ? 422 : 500;
      wrapped.code =
        status === 429
          ? "AI_RATE_LIMITED"
          : status === 401 || status === 403 || msg.includes("api key")
            ? "AI_AUTH_INVALID"
            : "AI_UPSTREAM_ERROR";
      throw wrapped;
    }
  }
  throw lastError;
}

function marksForType(type: QuestionTypeKey): 1 | 2 | 3 | 4 | 5 | 6 {
  switch (type) {
    case "MCQ":
    case "Assertion-Reasoning":
    case "1-Marker":
    case "Picture-Based":
      return 1;
    case "2-Marker":
      return 2;
    case "3-Marker":
    case "Competency":
      return 3;
    case "4-Marker":
    case "Case-Study":
      return 4;
    case "5-Marker":
      return 5;
    case "6-Marker":
      return 6;
  }
}

export async function generateAiCbseQuiz(input: AiQuizRequest): Promise<AiGeneratedPaperResponse> {
  const ai = getGeminiClient();
  const subject = getSubject(input.subjectId);
  if (!subject) {
    const err = new Error("Unsupported CBSE Class 10 subject.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 400;
    (err as Error & { statusCode?: number; code?: string }).code = "INVALID_SUBJECT";
    throw err;
  }

  const selectedChapterIds = input.chapterIds?.length
    ? input.chapterIds
    : input.chapterId
      ? [input.chapterId]
      : [];
  const selectedChapters = selectedChapterIds
    .map((cid) => getChapter(cid))
    .filter((c): c is NonNullable<ReturnType<typeof getChapter>> => Boolean(c));

  const selectedLanguageSections = input.languageSections?.length
    ? input.languageSections
    : input.languageSection
      ? [input.languageSection]
      : [];

  const allowedTypes = getAllowedQuestionTypes(input.subjectId);
  const allowsAR = subjectAllowsAssertionReasoning(input.subjectId);
  const boardBlueprint = input.exactBoardStructure ? getBoardPaperBlueprint(input.subjectId) : null;

  const blueprintLines: string[] = [];
  let requestedTotal = 0;

  if (boardBlueprint) {
    for (const slot of boardBlueprint.sections) {
      requestedTotal += slot.count;
      const langNote = slot.languageSection ? ` [${slot.languageSection}]` : "";
      blueprintLines.push(
        `- ${slot.sectionTitle}: ${slot.count} × ${slot.questionType}${langNote} (${slot.marksPerQuestion} mark${slot.marksPerQuestion > 1 ? "s" : ""} each) — ${slot.sectionInstruction}`,
      );
    }
  } else {
    for (const qType of allowedTypes) {
      const count = Number(input.counts[qType] ?? 0);
      if (count > 0) {
        requestedTotal += count;
        blueprintLines.push(`- ${count} × ${qType} (${marksForType(qType)} mark${marksForType(qType) > 1 ? "s" : ""} each)`);
      }
    }
  }

  if (requestedTotal === 0 || requestedTotal > 50) {
    const err = new Error("Select between 1 and 50 total questions from the CBSE-allowed question types for this subject.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 400;
    (err as Error & { statusCode?: number; code?: string }).code = "INVALID_QUESTION_COUNT";
    throw err;
  }

  const deletedTopics = subject.units
    .flatMap((u) => u.chapters)
    .filter((c) => c.deletedNote)
    .map((c) => `- ${c.name}: ${c.deletedNote}`)
    .join("\n");

  const syllabusChapters = subject.units
    .map((u) => `${u.unit} (${u.marks}M): ${u.chapters.map((c) => c.name).join(", ")}`)
    .join("\n");

  // Ground tone & phrasing with authentic uploaded PYQ samples
  const samplePyqs = await findRelevantArchivePyqs({
    allowedSubjects: [input.subjectId],
    subjectId: input.subjectId,
    queryText: [
      ...selectedChapters.map((c) => c.name),
      ...selectedLanguageSections,
      subject.name,
    ]
      .filter(Boolean)
      .join(" "),
    limit: 5,
  });

  const sampleContext = samplePyqs
    .map((q, idx) => `[Sample ${idx + 1} · ${q.questionType} · ${q.source}]: ${q.prompt.slice(0, 260)}`)
    .join("\n");

  const sstDirective =
    input.subjectId === "sst"
      ? input.includeInTextFacts
        ? "SST IN-TEXT FACT RULE: INCLUDE NCERT in-text box definitions, terminology boxes, source boxes, dates, and extra factual details where relevant."
        : "SST IN-TEXT FACT RULE: STRICTLY EXCLUDE obscure NCERT in-text box definitions, side-box trivia, and rote extra facts. Focus ONLY on core main-text concepts, cause-effect reasoning, and major analytical CBSE board themes."
      : "";

  const subjectLabel =
    input.subjectId === "math"
      ? `Mathematics ${input.mathLevel} (${input.mathLevel === "Basic" ? "241" : "041"})`
      : `${subject.name} (${subject.code})`;

  const languageNote =
    input.subjectId === "hindi-a"
      ? "Write questions and model answers in clean Hindi (Devanagari) strictly following CBSE Hindi Course A (002: Kshitij Bhag-2 & Kritika Bhag-2)."
      : input.subjectId === "hindi-b"
        ? "Write questions and model answers in clean Hindi (Devanagari) strictly following CBSE Hindi Course B (085: Sparsh Bhag-2 & Sanchayan Bhag-2)."
        : input.subjectId === "french"
          ? "Write questions and model answers in authentic CBSE Class 10 French (018: Entre Jeunes II)."
          : input.subjectId === "sanskrit"
            ? "Write questions and model answers in authentic CBSE Class 10 Sanskrit (122: Shemushi Bhag-2 & Vyakaranavithi)."
            : "Write in clear CBSE English.";

  const arRule = allowsAR
    ? `4. For "Assertion-Reasoning": format prompt with "Assertion (A): ...\\nReason (R): ...", provide the 4 standard CBSE Assertion-Reason options in \`options\`, and set \`correctIndex\` (0–3).`
    : `4. STRICT CBSE RULE FOR ${subjectLabel}: DO NOT generate ANY Assertion-Reasoning questions. Assertion-Reasoning is NOT part of the CBSE Class 10 exam pattern for this subject.`;

  const chapterScopeLine =
    selectedChapters.length > 0
      ? `- Selected Topics / Chapters ONLY (strictly draw questions ONLY from this list): ${selectedChapters.map((c) => `${c.name} [${c.unit}]`).join("; ")}`
      : "- Scope: Balanced across the CBSE Class 10 Rationalised Syllabus chapters below";

  const sectionScopeLine =
    selectedLanguageSections.length > 0
      ? `- Language Sections Selected: ${selectedLanguageSections.join(", ")}`
      : "";

  const exactStructureDirective = boardBlueprint
    ? `\nEXACT OFFICIAL CBSE 80-MARK BOARD PAPER STRUCTURE REQUIRED:
- You MUST follow the EXACT section titles, section order, marks per question, and counts above totaling 80 Marks.
- Set each question's \`sectionLabel\` to its exact section title (e.g., "Section A — Multiple Choice Questions", "Section B — Very Short Answer", etc.).
- Include official general instructions: ${boardBlueprint.generalInstructions.join(" | ")}`
    : "";

  const prompt = `Generate a ${input.mode === "paper" || input.exactBoardStructure ? "structured CBSE Class 10 Board Question Paper" : "targeted CBSE Class 10 Practice Quiz"} for:
- Subject: ${subjectLabel}
${sectionScopeLine}
${chapterScopeLine}
- Difficulty Level: ${input.difficulty}
${sstDirective}${exactStructureDirective}

EXACT QUESTION BLUEPRINT (YOU MUST GENERATE THIS EXACT COUNT AND TYPE MIX):
${blueprintLines.join("\n")}
Total Questions Required: ${requestedTotal}

STRICT CBSE CLASS 10 GUIDELINES:
1. Follow the CBSE Class 10 Rationalised NCERT syllabus ONLY. Never ask anything from Class 11/12 or deleted CBSE topics.
2. ${languageNote}
3. For "MCQ": provide exactly 4 distinct options in \`options\` and set \`correctIndex\` (0–3).
${arRule}
5. For "Case-Study": include a rich, realistic CBSE source passage / data scenario in \`passage\` and 3 sub-parts (1+1+2 marks) in \`prompt\`. Set \`options\` to [] and \`correctIndex\` to -1.
6. For subjective types (1-Marker, 2-Marker, 3-Marker, 4-Marker, 5-Marker, 6-Marker, Competency): set \`options\` to [] and \`correctIndex\` to -1.
7. Every question MUST include a step-by-step CBSE Board Examiner \`markingScheme\` array with exact mark splits like "[0.5M]" or "[1M]" summing to the question's marks.
8. For Math/Science formulas, use clean inline LaTeX wrapped in single $...$ (e.g. $x^2 - 5x + 6 = 0$, $\\text{H}_2\\text{SO}_4$).

RATIONALISED SYLLABUS FOR THIS SUBJECT:
${syllabusChapters}

DELETED TOPICS TO STRICTLY AVOID:
${deletedTopics || "None."}

SAMPLE AUTHENTIC CBSE PYQ STYLE REFERENCE:
${sampleContext || "Standard CBSE board phrasing."}`;

  const response = await generateWithRetry(() =>
    ai.models.generateContent({
      model: "gemini-4-hydrogen",
      contents: prompt,
      config: {
      systemInstruction:
        "You are a Senior CBSE Class 10 Board Paper Setter and Chief Examiner. Return strictly valid JSON matching the schema with authentic CBSE phrasing, step-marking schemes, and zero out-of-syllabus content.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          generalInstructions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                chapterTitle: { type: Type.STRING },
                questionType: {
                  type: Type.STRING,
                  enum: [...allowedTypes],
                },
                marks: { type: Type.INTEGER },
                sectionLabel: { type: Type.STRING },
                passage: { type: Type.STRING },
                prompt: { type: Type.STRING },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                correctIndex: { type: Type.INTEGER },
                answer: { type: Type.STRING },
                markingScheme: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                cbseGuidelineNote: { type: Type.STRING },
              },
              required: [
                "chapterTitle",
                "questionType",
                "marks",
                "sectionLabel",
                "prompt",
                "options",
                "correctIndex",
                "answer",
                "markingScheme",
                "cbseGuidelineNote",
              ],
            },
          },
        },
        required: ["title", "generalInstructions", "questions"],
      },
    },
  }),
  );

  const rawText = (response.text ?? "").trim();
  if (!rawText) {
    const err = new Error("The AI Paper Generator returned an empty response. Please try again.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 500;
    (err as Error & { statusCode?: number; code?: string }).code = "AI_EMPTY_RESPONSE";
    throw err;
  }

  let parsed: {
    title?: string;
    generalInstructions?: string[];
    questions?: Array<Record<string, unknown>>;
  };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    const err = new Error("Failed to parse the generated CBSE quiz. Please try generating again.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 500;
    (err as Error & { statusCode?: number; code?: string }).code = "AI_INVALID_JSON";
    throw err;
  }

  const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
  if (rawQuestions.length === 0) {
    const err = new Error("No questions were generated. Please adjust your selection and try again.");
    (err as Error & { statusCode?: number; code?: string }).statusCode = 500;
    (err as Error & { statusCode?: number; code?: string }).code = "AI_EMPTY_RESPONSE";
    throw err;
  }

  const questions: AiGeneratedQuestion[] = rawQuestions.map((q, idx) => {
    const qType = allowedTypes.includes(q.questionType as QuestionTypeKey)
      ? (q.questionType as QuestionTypeKey)
      : (allowedTypes[0] ?? "2-Marker");
    const rawMarks = Number(q.marks);
    const validMarks = ([1, 2, 3, 4, 5, 6].includes(rawMarks) ? rawMarks : marksForType(qType)) as 1 | 2 | 3 | 4 | 5 | 6;
    const opts = Array.isArray(q.options) ? q.options.map((o) => String(o)) : [];
    const cIdx = typeof q.correctIndex === "number" && q.correctIndex >= 0 && q.correctIndex < opts.length ? q.correctIndex : null;

    return {
      id: `ai-${Date.now()}-${idx + 1}`,
      subjectId: input.subjectId,
      chapterId: selectedChapters.length === 1 ? (selectedChapters[0]?.id ?? null) : null,
      chapterTitle: String(q.chapterTitle || selectedChapters[0]?.name || subject.name),
      questionType: qType,
      marks: validMarks,
      sectionLabel: String(q.sectionLabel || `Section · ${qType}`),
      passage: typeof q.passage === "string" && q.passage.trim().length > 0 ? q.passage.trim() : undefined,
      prompt: String(q.prompt || ""),
      options: opts,
      correctIndex: cIdx,
      answer: String(q.answer || ""),
      markingScheme: Array.isArray(q.markingScheme) ? q.markingScheme.map((s) => String(s)) : [],
      cbseGuidelineNote: String(q.cbseGuidelineNote || "Aligned with CBSE Class 10 Rationalised Syllabus."),
    };
  });

  const totalMarks = questions.reduce((sum, q) => sum + q.marks, 0);
  const durationMinutes = Math.min(180, Math.max(15, Math.round(totalMarks * 2.25)));

  return {
    title: String(parsed.title || `CBSE Class 10 ${subjectLabel} ${input.mode === "paper" ? "Sample Paper" : "Practice Quiz"}`),
    subjectLabel,
    totalMarks,
    durationMinutes,
    generalInstructions: Array.isArray(parsed.generalInstructions) && parsed.generalInstructions.length > 0
      ? parsed.generalInstructions.map((i) => String(i))
      : [
          "All questions are strictly aligned with the CBSE Class 10 Rationalised Syllabus.",
          "Show clear step-by-step working; CBSE awards step marks as per the official marking scheme.",
        ],
    questions,
  };
}

export function getCatalogSummaryForSubject(subjectId: string) {
  return catalog.subjects.find((s) => s.id === subjectId);
}
