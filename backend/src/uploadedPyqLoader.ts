import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { catalog } from "./catalog.js";
import { getAllowedQuestionTypes, getBoardPaperBlueprint } from "./cbseBlueprints.js";
import { PYQ_BANK } from "./pyqBank.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
function resolveAssetsDir(): string {
  const candidates = [
    path.resolve(__dirname, "../../public/assets/aistudio"),
    path.resolve(__dirname, "../../../public/assets/aistudio"),
    path.resolve(process.cwd(), "public/assets/aistudio"),
    path.resolve(process.cwd(), "../public/assets/aistudio"),
  ];
  return candidates.find((dir) => existsSync(dir)) ?? candidates[0]!;
}
const ASSETS_DIR = resolveAssetsDir();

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

export const LANGUAGE_SECTIONS = [
  "Unseen Comprehension",
  "Writing",
  "Grammar",
  "Literature",
] as const;

export type LanguageSectionKey = (typeof LANGUAGE_SECTIONS)[number];

export const LANGUAGE_SUBJECT_IDS = new Set(["english", "french", "hindi-a", "hindi-b", "sanskrit"]);

export type ArchivePyqItem = {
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
  correctIndex?: number | null | undefined;
  answer?: string | undefined;
  markingScheme?: string[] | undefined;
  passage?: string | undefined;
  isInTextFact: boolean;
  origin: "uploaded" | "curated";
};

const SUBJECT_FILES: Array<{
  subjectId: string;
  subjectLabel: string;
  fileName: string;
}> = [
  { subjectId: "math", subjectLabel: "Mathematics (041/241)", fileName: "maths_standard_041_class10_pyqs_674b4c74.md" },
  { subjectId: "science", subjectLabel: "Science (086)", fileName: "science_086_class10_pyqs_d41e5c80.md" },
  { subjectId: "sst", subjectLabel: "Social Science (087)", fileName: "social_science_087_class10_pyqs_48595ea2.md" },
  { subjectId: "english", subjectLabel: "English Lang & Lit (184)", fileName: "english_lang_lit_184_class10_pyqs_6de8fdd9.md" },
  { subjectId: "french", subjectLabel: "French (018)", fileName: "french_018_class10_pyqs_7f5100bf.md" },
  { subjectId: "hindi-a", subjectLabel: "Hindi Course A (002)", fileName: "hindi_course_a_002_class10_pyqs_65c8f764.md" },
  { subjectId: "sanskrit", subjectLabel: "Sanskrit (122)", fileName: "sanskrit_122_class10_pyqs_c69411fe.md" },
];

let cachedArchive: ArchivePyqItem[] | null = null;

function normalizeForMatch(text: string): string {
  return text
    .toLowerCase()
    .replace(/^(chapter|unit|lesson|leçon|section|subtopic|खंड|पाठ)\s*[a-z0-9ivx.\-–:]*\s*/gi, "")
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function inferLanguageSection(subjectId: string, chapterTitle: string, subtopic: string): LanguageSectionKey | null {
  if (!LANGUAGE_SUBJECT_IDS.has(subjectId)) return null;
  const hay = `${chapterTitle} ${subtopic}`.toLowerCase();

  if (
    hay.includes("reading") ||
    hay.includes("unseen") ||
    hay.includes("comprehension") ||
    hay.includes("compréhension") ||
    hay.includes("discursive") ||
    hay.includes("factual passage") ||
    hay.includes("अपठित") ||
    hay.includes("अपठितावबोधन")
  ) {
    return "Unseen Comprehension";
  }
  if (
    hay.includes("writing") ||
    hay.includes("expression écrite") ||
    hay.includes("lettre") ||
    hay.includes("message") ||
    hay.includes("dialogue") ||
    hay.includes("रचनात्मक") ||
    hay.includes("लेखन") ||
    hay.includes("पत्र") ||
    hay.includes("अनुच्छेद") ||
    hay.includes("चित्रवर्णन") ||
    hay.includes("अनुवाद")
  ) {
    return "Writing";
  }
  if (
    hay.includes("grammar") ||
    hay.includes("grammaire") ||
    hay.includes("व्याकरण") ||
    hay.includes("tenses") ||
    hay.includes("modals") ||
    hay.includes("reported speech") ||
    hay.includes("determiners") ||
    hay.includes("concord") ||
    hay.includes("pronom") ||
    hay.includes("verbe") ||
    hay.includes("सन्धि") ||
    hay.includes("समास") ||
    hay.includes("प्रत्यय") ||
    hay.includes("वाच्य") ||
    hay.includes("अलंकार") ||
    hay.includes("पद") ||
    hay.includes("वाक्य") ||
    hay.includes("समय") ||
    hay.includes("अव्यय") ||
    hay.includes("अशुद्धि")
  ) {
    return "Grammar";
  }
  return "Literature";
}

function enforceSubjectQuestionType(
  subjectId: string,
  questionType: QuestionTypeKey,
  marks: 1 | 2 | 3 | 4 | 5 | 6,
): { questionType: QuestionTypeKey; marks: 1 | 2 | 3 | 4 | 5 | 6 } {
  const allowed = getAllowedQuestionTypes(subjectId);
  if (allowed.includes(questionType)) {
    return { questionType, marks };
  }
  if (questionType === "Assertion-Reasoning") {
    return { questionType: "MCQ", marks: 1 };
  }
  if (questionType === "Picture-Based") {
    return { questionType: allowed.includes("MCQ") ? "MCQ" : "1-Marker", marks: 1 };
  }
  if (questionType === "Case-Study") {
    if (allowed.includes("4-Marker")) return { questionType: "4-Marker", marks: 4 };
    if (allowed.includes("3-Marker")) return { questionType: "3-Marker", marks: 3 };
    return { questionType: "2-Marker", marks: 2 };
  }
  if (questionType === "6-Marker") {
    return { questionType: "5-Marker", marks: 5 };
  }
  if (questionType === "4-Marker") {
    if (allowed.includes("Case-Study")) return { questionType: "Case-Study", marks: 4 };
    return { questionType: "3-Marker", marks: 3 };
  }
  if (questionType === "1-Marker") {
    return { questionType: "MCQ", marks: 1 };
  }
  return { questionType: allowed[0] ?? "2-Marker", marks };
}

function classifyQuestionType(
  subjectId: string,
  rawCategory: string,
  prompt: string,
): { questionType: QuestionTypeKey; marks: 1 | 2 | 3 | 4 | 5 | 6 } {
  const cat = rawCategory.toLowerCase();
  const body = prompt.toLowerCase();

  let base: { questionType: QuestionTypeKey; marks: 1 | 2 | 3 | 4 | 5 | 6 };
  if (cat.includes("assertion")) {
    base = { questionType: "Assertion-Reasoning", marks: 1 };
  } else if (cat.includes("case study") || cat.includes("case-based") || cat.includes("case based")) {
    base = { questionType: "Case-Study", marks: 4 };
  } else if (cat.includes("competency")) {
    const m = body.includes("5 mark") ? 5 : body.includes("4 mark") ? 4 : body.includes("2 mark") ? 2 : 3;
    base = { questionType: "Competency", marks: m as 1 | 2 | 3 | 4 | 5 | 6 };
  } else if (cat.includes("picture")) {
    base = { questionType: "Picture-Based", marks: 1 };
  } else if (cat.includes("6-mark") || cat.includes("6 mark")) {
    base = { questionType: "6-Marker", marks: 6 };
  } else if (cat.includes("5-mark") || cat.includes("5 mark")) {
    base = { questionType: "5-Marker", marks: 5 };
  } else if (cat.includes("4-mark") || cat.includes("4 mark")) {
    base = { questionType: "4-Marker", marks: 4 };
  } else if (cat.includes("3-mark") || cat.includes("3 mark")) {
    base = { questionType: "3-Marker", marks: 3 };
  } else if (cat.includes("2-mark") || cat.includes("2 mark")) {
    base = { questionType: "2-Marker", marks: 2 };
  } else if (cat.includes("1-mark") || cat.includes("1 mark") || cat.includes("gap filling") || cat.includes("transformation")) {
    base = { questionType: "1-Marker", marks: 1 };
  } else if (cat.includes("mcq")) {
    base = { questionType: "MCQ", marks: 1 };
  } else {
    base = { questionType: "2-Marker", marks: 2 };
  }
  return enforceSubjectQuestionType(subjectId, base.questionType, base.marks);
}

function extractOptionsFromPrompt(text: string, questionType: QuestionTypeKey): { cleanedPrompt: string; options: string[] } {
  if (questionType !== "MCQ" && questionType !== "Assertion-Reasoning" && questionType !== "Picture-Based") {
    return { cleanedPrompt: text, options: [] };
  }

  const lines = text.split("\n");
  const optionLines: string[] = [];
  const promptLines: string[] = [];
  let inOptions = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^(Options|विकल्प)\s*:?$/i.test(trimmed)) {
      inOptions = true;
      continue;
    }
    const isTableRow = trimmed.includes("|");
    const optMatch = !isTableRow ? trimmed.match(/^(?:\(([A-Da-d])\)|([A-Da-d])[.)])\s+(.+)$/) : null;
    const numOptMatch = inOptions && !isTableRow ? trimmed.match(/^([1-4])[.)]\s+(.+)$/) : null;
    if (optMatch?.[3]) {
      inOptions = true;
      optionLines.push(optMatch[3].trim());
      continue;
    }
    if (numOptMatch?.[2]) {
      optionLines.push(numOptMatch[2].trim());
      continue;
    }
    if (/^\(CBSE[^)]+\)$/i.test(trimmed)) {
      continue;
    }
    if (!inOptions) {
      promptLines.push(line);
    } else if (inOptions && trimmed.length > 0 && optionLines.length > 0 && optionLines.length < 4) {
      optionLines[optionLines.length - 1] += ` ${trimmed}`;
    } else {
      promptLines.push(line);
    }
  }

  if (optionLines.length === 4) {
    return {
      cleanedPrompt: promptLines.join("\n").trim(),
      options: optionLines,
    };
  }

  if (questionType === "Assertion-Reasoning") {
    return {
      cleanedPrompt: text.replace(/\(CBSE[^)]+\)/gi, "").trim(),
      options: [
        "Both Assertion (A) and Reason (R) are true and Reason (R) is the correct explanation of Assertion (A).",
        "Both Assertion (A) and Reason (R) are true, but Reason (R) is not the correct explanation of Assertion (A).",
        "Assertion (A) is true, but Reason (R) is false.",
        "Assertion (A) is false, but Reason (R) is true.",
      ],
    };
  }

  return { cleanedPrompt: text, options: [] };
}

function detectSstInTextFact(subjectId: string, prompt: string, subtopic: string): boolean {
  if (subjectId !== "sst") return false;
  const cleanedPrompt = prompt.replace(/\(CBSE[^)]+\)/gi, "");
  const hay = `${cleanedPrompt} ${subtopic}`.toLowerCase();
  const patterns = [
    /\bdefine\b/,
    /\bwhat is meant by\b/,
    /\bwhat does .* mean\b/,
    /\bmeaning of\b/,
    /\bdefinition\b/,
    /\bin which year\b/,
    /\bchronological\b/,
    /\bwho wrote\b/,
    /\bwho painted\b/,
    /\bwho founded\b/,
    /\bwho hosted\b/,
    /\bwho composed\b/,
    /\bwho among the following\b/,
    /\bstatue of liberty\b/,
    /\bsorrieu\b/,
    /\bplebiscite\b/,
    /\butopian\b/,
    /\bzollverein\b/,
    /\ballegory\b/,
    /\bverna(cular)? press\b/,
    /\binquisition\b/,
    /\bballad\b/,
    /\bchapbook\b/,
    /\bdespotism\b/,
    /\btaverns\b/,
    /\bheretic\b/,
    /\bsatiety\b/,
    /\bjunkers\b/,
    /\bgermania\b/,
    /\bmarianne\b/,
    /\bbegar\b/,
    /\bsatyagraha\b/,
    /\bkhilafat\b/,
    /\bindentured\b/,
    /\bcorn laws\b/,
    /\brinderpest\b/,
    /\bbretton woods\b/,
    /\b1[56789]\d{2}\b/,
  ];
  return patterns.some((rx) => rx.test(hay));
}

function matchCatalogChapterId(subjectId: string, chapterTitle: string, subtopic: string, languageSection: LanguageSectionKey | null): string | null {
  const subject = catalog.subjects.find((s) => s.id === subjectId);
  if (!subject) return null;

  const allChapters = subject.units.flatMap((u) => u.chapters.map((c) => ({ ...c, unit: u.unit })));
  const normChapter = normalizeForMatch(chapterTitle);
  const normSub = normalizeForMatch(subtopic);
  const combined = `${normChapter} ${normSub}`.trim();

  // Direct numeric prefix match for Maths/Science/SST chapters (e.g. "Chapter 2: ...")
  const numMatch = chapterTitle.match(/(?:Chapter|Leçon)\s+(\d+)/i);
  if (numMatch && (subjectId === "math" || subjectId === "science")) {
    const idx = Number(numMatch[1]) - 1;
    if (allChapters[idx]) return allChapters[idx].id;
  }

  // Exact or substring match against catalog chapter names
  let bestId: string | null = null;
  let bestScore = 0;

  for (const ch of allChapters) {
    const chNorm = normalizeForMatch(ch.name);
    if (!chNorm) continue;
    let score = 0;

    if (normChapter && (chNorm === normChapter || chNorm.includes(normChapter) || normChapter.includes(chNorm))) {
      score += 12;
    }
    if (normSub && (chNorm === normSub || chNorm.includes(normSub) || normSub.includes(chNorm))) {
      score += 10;
    }

    const chWords = chNorm.split(" ").filter((w) => w.length >= 3);
    for (const w of chWords) {
      if (combined.includes(w)) score += 2;
    }

    if (languageSection && ch.unit.toLowerCase().includes(languageSection.toLowerCase())) {
      score += 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestId = ch.id;
    }
  }

  if (bestScore >= 3) return bestId;

  // Fallback by language section first chapter
  if (languageSection) {
    const secUnit = subject.units.find((u) => u.unit.toLowerCase().includes(languageSection.toLowerCase()));
    if (secUnit?.chapters[0]) return secUnit.chapters[0].id;
  }

  return allChapters[0]?.id ?? null;
}

const STANDALONE_BOLD_CATEGORY_RX = /^\*\*(MCQs|Assertion-Reasoning|1-Markers?(?:\s*\([^)]+\))?|2-Markers?|3-Markers?|4-Markers?|5-Markers?|6-Markers?|Case Study|Case-Based|COMPETENCY BASED|Picture-Based Questions)\*\*$/i;

function parseMarkdownPyqs(raw: string, subjectId: string, subjectLabel: string): ArchivePyqItem[] {
  const lines = raw.split(/\r?\n/);
  const items: ArchivePyqItem[] = [];
  let h2 = "General";
  let h3 = "";
  let subtopic = "";
  let category = "2-Markers";
  let currentNum: string | null = null;
  let currentLines: string[] = [];

  const isSstHierarchy = subjectId === "sst";

  const flush = () => {
    if (!currentNum || currentLines.length === 0) return;
    const rawText = currentLines.join("\n").trim();
    if (!rawText) return;

    const sourceMatch = rawText.match(/\((CBSE[^)]+)\)/i);
    const source = sourceMatch?.[1]?.trim() ?? "CBSE Board PYQ";
    const yearMatch = source.match(/(20\d{2}(?:-\d{2})?)/);
    const year = yearMatch?.[1] ?? "Board PYQ";

    const chapterTitle = isSstHierarchy ? (h3 || h2) : h2;
    const activeSubtopic = isSstHierarchy ? subtopic : h3;
    const languageSection = inferLanguageSection(subjectId, chapterTitle, activeSubtopic);
    const { questionType, marks } = classifyQuestionType(subjectId, category, rawText);
    const { cleanedPrompt, options } = extractOptionsFromPrompt(rawText, questionType);
    const chapterId = matchCatalogChapterId(subjectId, chapterTitle, activeSubtopic, languageSection);

    items.push({
      id: `arch-${subjectId}-${items.length + 1}`,
      subjectId,
      subjectLabel,
      chapterId,
      chapterTitle,
      subtopic: activeSubtopic,
      languageSection,
      category,
      questionType,
      marks,
      source,
      year,
      prompt: cleanedPrompt.slice(0, 2600),
      options,
      correctIndex: null,
      isInTextFact: detectSstInTextFact(subjectId, rawText, activeSubtopic),
      origin: "uploaded",
    });

    currentNum = null;
    currentLines = [];
  };

  let inOptionsBlock = false;
  let numberedOptionsSeen = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith("## ")) {
      flush();
      inOptionsBlock = false;
      numberedOptionsSeen = 0;
      h2 = trimmed.replace(/^##\s+/, "").trim();
      h3 = "";
      subtopic = "";
      continue;
    }
    if (trimmed.startsWith("### ")) {
      flush();
      inOptionsBlock = false;
      numberedOptionsSeen = 0;
      h3 = trimmed.replace(/^###\s+/, "").trim();
      if (isSstHierarchy) subtopic = "";
      continue;
    }
    if (trimmed.startsWith("#### ")) {
      flush();
      inOptionsBlock = false;
      numberedOptionsSeen = 0;
      const val = trimmed.replace(/^####\s+/, "").trim();
      if (isSstHierarchy || /^Subtopic\s*:/i.test(val)) {
        subtopic = val.replace(/^Subtopic\s*:\s*/i, "").trim();
      } else {
        category = val;
      }
      continue;
    }
    if (STANDALONE_BOLD_CATEGORY_RX.test(trimmed)) {
      flush();
      inOptionsBlock = false;
      numberedOptionsSeen = 0;
      category = trimmed.replace(/\*\*/g, "").trim();
      continue;
    }

    if (currentNum && /^(Options|विकल्प)\s*:?$/i.test(trimmed)) {
      inOptionsBlock = true;
      numberedOptionsSeen = 0;
      currentLines.push(trimmed);
      continue;
    }

    const qMatch = line.match(/^(\d+)\.\s+(.*)$/);
    if (qMatch) {
      const n = Number(qMatch[1]);
      if (currentNum && inOptionsBlock && n >= 1 && n <= 4 && numberedOptionsSeen < 4) {
        numberedOptionsSeen += 1;
        currentLines.push(trimmed);
        if (numberedOptionsSeen >= 4) {
          inOptionsBlock = false;
        }
        continue;
      }
      flush();
      inOptionsBlock = false;
      numberedOptionsSeen = 0;
      currentNum = qMatch[1] ?? null;
      currentLines = [qMatch[2] ?? ""];
      continue;
    }
    if (currentNum && trimmed !== "---") {
      if (trimmed.length > 0) {
        if (/^\(CBSE[^)]+\)$/i.test(trimmed)) {
          inOptionsBlock = false;
        }
        currentLines.push(line.replace(/^\s{2,4}/, " "));
      }
    }
  }
  flush();
  return items;
}

function buildCuratedSupplement(uploadedItems: ArchivePyqItem[]): ArchivePyqItem[] {
  // Include curated PYQs for Hindi Course B (not in the 7 uploaded .md files) and chapters/sections
  // not covered in the uploaded files (e.g. English Literature/Writing, SST Geo/PolSci/Econ)
  const coveredChapters = new Set(uploadedItems.map((i) => i.chapterId).filter(Boolean));
  const supplements: ArchivePyqItem[] = [];

  for (const q of PYQ_BANK) {
    const needsSupplement =
      q.subjectId === "hindi-b" ||
      !coveredChapters.has(q.chapterId);
    if (!needsSupplement) continue;

    const subject = catalog.subjects.find((s) => s.id === q.subjectId);
    const chObj = subject?.units.flatMap((u) => u.chapters.map((c) => ({ ...c, unit: u.unit }))).find((c) => c.id === q.chapterId);
    const chapterTitle = chObj?.name ?? q.metadata.topic ?? "General";
    const languageSection = inferLanguageSection(q.subjectId, chObj?.unit ?? "", chapterTitle);

    let rawQuestionType: QuestionTypeKey = "2-Marker";
    if (q.format === "MCQ") rawQuestionType = "MCQ";
    else if (q.format === "Assertion-Reason") rawQuestionType = "Assertion-Reasoning";
    else if (q.format === "Case-Based") rawQuestionType = "Case-Study";
    else if (q.marks === 1) rawQuestionType = "1-Marker";
    else if (q.marks === 2) rawQuestionType = "2-Marker";
    else if (q.marks === 3) rawQuestionType = "3-Marker";
    else if (q.marks === 4) rawQuestionType = "4-Marker";
    else rawQuestionType = "5-Marker";

    const enforced = enforceSubjectQuestionType(q.subjectId, rawQuestionType, q.marks);

    supplements.push({
      id: `cur-${q.externalId}`,
      subjectId: q.subjectId,
      subjectLabel: subject ? `${subject.name} (${subject.code})` : q.subjectId,
      chapterId: q.chapterId,
      chapterTitle,
      subtopic: q.metadata.topic ?? "",
      languageSection,
      category: enforced.questionType,
      questionType: enforced.questionType,
      marks: enforced.marks,
      source: q.paperSource,
      year: q.year,
      prompt: q.question,
      options: q.options,
      correctIndex: q.correctIndex ?? null,
      answer: q.answer,
      markingScheme: q.steps,
      passage: q.metadata.passage,
      isInTextFact: detectSstInTextFact(q.subjectId, q.question, q.metadata.topic ?? ""),
      origin: "curated",
    });
  }

  return supplements;
}

export async function getUploadedPyqArchive(): Promise<ArchivePyqItem[]> {
  if (cachedArchive) return cachedArchive;
  const uploaded: ArchivePyqItem[] = [];
  for (const entry of SUBJECT_FILES) {
    try {
      const content = await readFile(path.join(ASSETS_DIR, entry.fileName), "utf8");
      const parsed = parseMarkdownPyqs(content, entry.subjectId, entry.subjectLabel);
      uploaded.push(...parsed);
    } catch {
      // Skip if file missing in minimal environments
    }
  }
  const supplements = buildCuratedSupplement(uploaded);
  cachedArchive = [...uploaded, ...supplements];
  return cachedArchive;
}

export type ArchiveFilterParams = {
  allowedSubjects: string[];
  subjectId?: string | undefined;
  chapterId?: string | undefined;
  chapterIds?: string[] | undefined;
  languageSection?: LanguageSectionKey | undefined;
  languageSections?: LanguageSectionKey[] | undefined;
  questionType?: QuestionTypeKey | undefined;
  marks?: number | undefined;
  search?: string | undefined;
  includeInTextFacts?: boolean | undefined;
};

export async function queryUploadedPyqs(params: ArchiveFilterParams & { limit?: number | undefined; offset?: number | undefined }) {
  const archive = await getUploadedPyqArchive();
  const allowed = new Set(params.allowedSubjects);
  const scoped = archive.filter((item) => allowed.has(item.subjectId));

  const subjectCounts: Record<string, number> = {};
  for (const item of scoped) {
    subjectCounts[item.subjectId] = (subjectCounts[item.subjectId] ?? 0) + 1;
  }

  let bySubject = scoped;
  if (params.subjectId) {
    bySubject = bySubject.filter((item) => item.subjectId === params.subjectId);
  }

  const sectionCounts: Record<string, number> = {};
  for (const item of bySubject) {
    if (item.languageSection) {
      sectionCounts[item.languageSection] = (sectionCounts[item.languageSection] ?? 0) + 1;
    }
  }

  let filtered = bySubject;
  const activeSections = params.languageSections?.length
    ? params.languageSections
    : params.languageSection
      ? [params.languageSection]
      : [];
  if (activeSections.length > 0) {
    const secSet = new Set(activeSections);
    filtered = filtered.filter((item) => item.languageSection !== null && secSet.has(item.languageSection));
  }

  const chapterCounts: Record<string, number> = {};
  for (const item of filtered) {
    if (item.chapterId) {
      chapterCounts[item.chapterId] = (chapterCounts[item.chapterId] ?? 0) + 1;
    }
  }

  const activeChapterIds = params.chapterIds?.length
    ? params.chapterIds
    : params.chapterId
      ? [params.chapterId]
      : [];
  if (activeChapterIds.length > 0) {
    const chSet = new Set(activeChapterIds);
    filtered = filtered.filter((item) => item.chapterId !== null && chSet.has(item.chapterId));
  }

  if (params.subjectId === "sst" && params.includeInTextFacts === false) {
    filtered = filtered.filter((item) => !item.isInTextFact);
  }

  const allowedTypesForSubject = params.subjectId ? new Set(getAllowedQuestionTypes(params.subjectId)) : null;
  const typeCounts: Record<string, number> = {};
  for (const item of filtered) {
    if (allowedTypesForSubject && !allowedTypesForSubject.has(item.questionType)) continue;
    typeCounts[item.questionType] = (typeCounts[item.questionType] ?? 0) + 1;
  }

  if (params.questionType) {
    filtered = filtered.filter((item) => item.questionType === params.questionType);
  }
  if (params.marks) {
    filtered = filtered.filter((item) => item.marks === params.marks);
  }
  if (params.search && params.search.trim()) {
    const needle = params.search.trim().toLowerCase();
    filtered = filtered.filter(
      (item) =>
        item.prompt.toLowerCase().includes(needle) ||
        item.chapterTitle.toLowerCase().includes(needle) ||
        item.subtopic.toLowerCase().includes(needle) ||
        item.source.toLowerCase().includes(needle),
    );
  }

  const offset = params.offset ?? 0;
  const limit = params.limit ?? 20;

  return {
    totalInScope: scoped.length,
    total: filtered.length,
    subjectCounts,
    sectionCounts,
    chapterCounts,
    typeCounts,
    allowedQuestionTypes: params.subjectId ? getAllowedQuestionTypes(params.subjectId) : [...QUESTION_TYPES],
    items: filtered.slice(offset, offset + limit),
  };
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export async function buildCustomUploadedQuiz(params: {
  allowedSubjects: string[];
  subjectId: string;
  chapterId?: string | undefined;
  chapterIds?: string[] | undefined;
  languageSection?: LanguageSectionKey | undefined;
  languageSections?: LanguageSectionKey[] | undefined;
  includeInTextFacts?: boolean | undefined;
  counts: Partial<Record<QuestionTypeKey, number>>;
}): Promise<{
  questions: ArchivePyqItem[];
  totalMarks: number;
  shortfalls: Array<{ questionType: QuestionTypeKey; requested: number; available: number }>;
}> {
  const archive = await getUploadedPyqArchive();
  const allowed = new Set(params.allowedSubjects);
  const allowedTypes = getAllowedQuestionTypes(params.subjectId);

  let pool = archive.filter((item) => allowed.has(item.subjectId) && item.subjectId === params.subjectId);

  const activeSections = params.languageSections?.length
    ? params.languageSections
    : params.languageSection
      ? [params.languageSection]
      : [];
  if (activeSections.length > 0) {
    const secSet = new Set(activeSections);
    pool = pool.filter((item) => item.languageSection !== null && secSet.has(item.languageSection));
  }

  const activeChapterIds = params.chapterIds?.length
    ? params.chapterIds
    : params.chapterId
      ? [params.chapterId]
      : [];
  if (activeChapterIds.length > 0) {
    const chSet = new Set(activeChapterIds);
    pool = pool.filter((item) => item.chapterId !== null && chSet.has(item.chapterId));
  }

  if (params.subjectId === "sst" && params.includeInTextFacts === false) {
    pool = pool.filter((item) => !item.isInTextFact);
  }

  const selected: ArchivePyqItem[] = [];
  const shortfalls: Array<{ questionType: QuestionTypeKey; requested: number; available: number }> = [];

  for (const qType of allowedTypes) {
    const want = Number(params.counts[qType] ?? 0);
    if (want <= 0) continue;

    const matching = shuffle(pool.filter((item) => item.questionType === qType));
    const taken = matching.slice(0, want);
    selected.push(...taken);
    if (taken.length < want) {
      shortfalls.push({ questionType: qType, requested: want, available: taken.length });
    }
  }

  return {
    questions: selected,
    totalMarks: selected.reduce((sum, q) => sum + q.marks, 0),
    shortfalls,
  };
}

export type BoardPaperPyqQuestion = ArchivePyqItem & {
  sectionCode: string;
  sectionTitle: string;
  sectionInstruction: string;
  questionNumber: number;
};

export async function buildBoardPaperFromPyqs(params: {
  allowedSubjects: string[];
  subjectId: string;
  mathLevel: "Standard" | "Basic";
  chapterIds?: string[] | undefined;
  includeInTextFacts?: boolean | undefined;
}): Promise<{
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
}> {
  const archive = await getUploadedPyqArchive();
  const allowed = new Set(params.allowedSubjects);
  const blueprint = getBoardPaperBlueprint(params.subjectId);
  const subject = catalog.subjects.find((s) => s.id === params.subjectId);
  const subjectLabel =
    params.subjectId === "math"
      ? `Mathematics ${params.mathLevel} (${params.mathLevel === "Basic" ? "241" : "041"})`
      : subject
        ? `${subject.name} (${subject.code})`
        : params.subjectId;

  let pool = archive.filter((item) => allowed.has(item.subjectId) && item.subjectId === params.subjectId);
  if (params.chapterIds && params.chapterIds.length > 0) {
    const chSet = new Set(params.chapterIds);
    const scopedPool = pool.filter((item) => item.chapterId !== null && chSet.has(item.chapterId));
    if (scopedPool.length > 0) {
      pool = scopedPool;
    }
  }
  if (params.subjectId === "sst" && params.includeInTextFacts === false) {
    pool = pool.filter((item) => !item.isInTextFact);
  }

  const usedIds = new Set<string>();
  const allQuestions: BoardPaperPyqQuestion[] = [];
  const sectionGroups: Array<{
    sectionCode: string;
    sectionTitle: string;
    sectionInstruction: string;
    marksTotal: number;
    questions: BoardPaperPyqQuestion[];
  }> = [];
  const shortfalls: Array<{ sectionTitle: string; requested: number; available: number }> = [];

  let qNum = 1;

  for (const slot of blueprint.sections) {
    const basePool = slot.languageSection
      ? pool.filter((item) => item.languageSection === slot.languageSection)
      : pool;

    // 1st priority: exact questionType match not yet used
    const exactMatches = shuffle(
      basePool.filter((item) => !usedIds.has(item.id) && item.questionType === slot.questionType),
    );
    const picked: ArchivePyqItem[] = [...exactMatches.slice(0, slot.count)];
    for (const p of picked) usedIds.add(p.id);

    // 2nd priority: same marks match within same languageSection/subject (still obeying CBSE allowed types)
    if (picked.length < slot.count) {
      const sameMarks = shuffle(
        basePool.filter(
          (item) =>
            !usedIds.has(item.id) &&
            item.marks === slot.marksPerQuestion &&
            item.questionType !== "Assertion-Reasoning",
        ),
      );
      const needed = slot.count - picked.length;
      const extra = sameMarks.slice(0, needed);
      for (const p of extra) {
        usedIds.add(p.id);
        picked.push(p);
      }
    }

    // 3rd priority: closest available question in the same languageSection (never pulling A-R if disallowed)
    if (picked.length < slot.count && slot.languageSection) {
      const sameSec = shuffle(
        basePool.filter((item) => !usedIds.has(item.id) && item.questionType !== "Assertion-Reasoning"),
      );
      const needed = slot.count - picked.length;
      const extra = sameSec.slice(0, needed);
      for (const p of extra) {
        usedIds.add(p.id);
        picked.push({ ...p, marks: slot.marksPerQuestion });
      }
    }

    if (picked.length < slot.count) {
      shortfalls.push({
        sectionTitle: slot.sectionTitle,
        requested: slot.count,
        available: picked.length,
      });
    }

    const mapped: BoardPaperPyqQuestion[] = picked.map((item) => ({
      ...item,
      marks: slot.marksPerQuestion,
      sectionCode: slot.sectionCode,
      sectionTitle: slot.sectionTitle,
      sectionInstruction: slot.sectionInstruction,
      questionNumber: qNum++,
    }));

    allQuestions.push(...mapped);
    if (mapped.length > 0) {
      sectionGroups.push({
        sectionCode: slot.sectionCode,
        sectionTitle: slot.sectionTitle,
        sectionInstruction: slot.sectionInstruction,
        marksTotal: mapped.reduce((s, q) => s + q.marks, 0),
        questions: mapped,
      });
    }
  }

  return {
    title: `CBSE Class 10 ${subjectLabel} — PYQ Board Examination Paper`,
    subjectLabel,
    maxMarks: blueprint.maxMarks,
    actualMarks: allQuestions.reduce((s, q) => s + q.marks, 0),
    durationMinutes: blueprint.durationMinutes,
    generalInstructions: blueprint.generalInstructions,
    sections: sectionGroups,
    questions: allQuestions,
    shortfalls,
  };
}

export async function findRelevantArchivePyqs(params: {
  allowedSubjects: string[];
  subjectId?: string | undefined;
  queryText: string;
  limit?: number | undefined;
}): Promise<ArchivePyqItem[]> {
  const archive = await getUploadedPyqArchive();
  const allowed = new Set(params.allowedSubjects);
  const pool = archive.filter((item) => {
    if (!allowed.has(item.subjectId)) return false;
    if (params.subjectId && item.subjectId !== params.subjectId) return false;
    return true;
  });

  const tokens = params.queryText
    .toLowerCase()
    .replace(/[^a-z0-9\u0900-\u097f\u00c0-\u017f\s]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  const limit = params.limit ?? 5;
  if (tokens.length === 0) return pool.slice(0, limit);

  const scored = pool
    .map((item) => {
      const hay = `${item.chapterTitle} ${item.subtopic} ${item.prompt}`.toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (item.chapterTitle.toLowerCase().includes(tok)) score += 4;
        if (item.subtopic.toLowerCase().includes(tok)) score += 3;
        if (hay.includes(tok)) score += 1;
      }
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((entry) => entry.item);

  return scored.length > 0 ? scored : pool.slice(0, Math.min(3, limit));
}
