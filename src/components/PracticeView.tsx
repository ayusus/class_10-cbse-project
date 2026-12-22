import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  MessageSquareText,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
  XCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GenerationLoader } from "@/components/GenerationLoader";
import { MathText } from "@/components/MathText";
import { api, ApiClientError } from "@/lib/api";
import {
  downloadCbseMarkingSchemePdf,
  downloadCbsePaperPdf,
  type PdfPaperInput,
} from "@/lib/pdfPaperExport";
import {
  formatSubjectLabel,
  getAllowedQuestionTypes,
  inferUnitLanguageSection,
  LANGUAGE_SECTION_UI_LABELS,
  LANGUAGE_SECTIONS,
  LANGUAGE_SUBJECT_IDS,
  subjectAllowsAssertionReasoning,
  type AiGeneratedPaperResponse,
  type BoardPaperPyqResponse,
  type ChapterRow,
  type LanguageSectionKey,
  type PracticeLaunchConfig,
  type QuestionTypeKey,
  type QuizBlueprintCounts,
  type StudentProfile,
  type TutorTriggerContext,
} from "@/types";

interface PracticeViewProps {
  profile: StudentProfile;
  chapters: ChapterRow[];
  activeSubjects: string[];
  missedCount: number;
  defaultSstIncludeInText?: boolean;
  launchConfig: PracticeLaunchConfig | null;
  onConsumeLaunchConfig: () => void;
  onDataChanged: () => Promise<void>;
  onAskTutor: (ctx: TutorTriggerContext) => void;
  onNotify: (message: string) => void;
}

type BuilderSource = "uploaded" | "board_pyq" | "ai";

interface ActiveQuizItem {
  id: string;
  subjectId: string;
  chapterId: string | null;
  chapterTitle: string;
  questionType: QuestionTypeKey;
  marks: number;
  sourceLabel: string;
  sectionCode?: string;
  sectionTitle?: string;
  sectionInstruction?: string;
  questionNumber?: number;
  passage?: string;
  passageHindi?: string;
  prompt: string;
  promptHindi?: string;
  orPrompt?: string;
  orPromptHindi?: string;
  options: string[];
  optionsHindi?: string[];
  visuallyImpairedPrompt?: string;
  visuallyImpairedPromptHindi?: string;
  correctIndex: number | null;
  answer?: string;
  markingScheme: string[];
  guidelineNote?: string;
}

const EMPTY_CHAPTER_IDS: string[] = [];

interface SessionResult {
  question: ActiveQuizItem;
  isCorrect: boolean;
  score: number;
  seconds: number;
}

const MARKS_BY_TYPE: Record<QuestionTypeKey, number> = {
  MCQ: 1,
  "Assertion-Reasoning": 1,
  "1-Marker": 1,
  "2-Marker": 2,
  "3-Marker": 3,
  "4-Marker": 4,
  "5-Marker": 5,
  "6-Marker": 6,
  "Case-Study": 4,
  Competency: 3,
  "Picture-Based": 1,
};

const BOARD_BLUEPRINT_SUMMARIES: Record<
  string,
  { sections: Array<{ label: string; detail: string; marks: string }>; note: string }
> = {
  math: {
    sections: [
      { label: "Section A", detail: "18 MCQs + 2 Assertion–Reason (1M each)", marks: "20M" },
      { label: "Section B", detail: "5 VSA (2M each · 2 internal OR choices)", marks: "10M" },
      { label: "Section C", detail: "6 SA (3M each · 2 internal OR choices)", marks: "18M" },
      { label: "Section D", detail: "4 LA (5M each · 2 internal OR choices)", marks: "20M" },
      { label: "Section E", detail: "3 Case-Study units (1+1+2M · OR in 2M)", marks: "12M" },
    ],
    note: "Official 2025–26 80-Mark, 3-Hour CBSE Class 10 Mathematics blueprint (38 questions, exact 30/4/1 format).",
  },
  science: {
    sections: [
      { label: "Section A — Biology", detail: "7 MCQs + 2 A–R + 3 VSA + 2 SA + 1 CBQ + 1 LA", marks: "30M" },
      { label: "Section B — Chemistry", detail: "7 MCQs + 1 A–R + 1 VSA + 2 SA + 1 CBQ + 1 LA", marks: "25M" },
      { label: "Section C — Physics", detail: "2 MCQs + 1 A–R + 2 VSA + 3 SA + 1 CBQ + 1 LA", marks: "25M" },
    ],
    note: "Official 2025–26 80-Mark, 3-Hour CBSE Class 10 Science (086) discipline-based blueprint (39 questions).",
  },
  sst: {
    sections: [
      { label: "Section A — History", detail: "Q1–4 MCQs + Q5 (2M) + Q6 (3M) + Q7 (5M) + Q8 CBQ (4M) + Q9 Map (2M)", marks: "20M" },
      { label: "Section B — Geography", detail: "Q10–15 MCQs + Q16 (2M) + Q17 (5M) + Q18 CBQ (4M) + Q19 Map (3M)", marks: "20M" },
      { label: "Section C — Political Science", detail: "Q20–23 MCQs + Q24–25 (2M) + Q26 (3M) + Q27 (5M) + Q28 CBQ (4M)", marks: "20M" },
      { label: "Section D — Economics", detail: "Q29–34 MCQs + Q35–37 (3M each) + Q38 (5M)", marks: "20M" },
    ],
    note: "Official 2025–26 80-Mark CBSE Social Science (087) 4-discipline blueprint (38 questions, exact SQP format).",
  },
  english: {
    sections: [
      { label: "Section A (Paragraph)", detail: "Discursive & Factual Unseen Passages", marks: "20M" },
      { label: "Section B (Grammar)", detail: "Tenses, Modals, Concord, Determiners, Reported Speech", marks: "10M" },
      { label: "Section B (Writing)", detail: "Formal Letter (5M) + Analytical Paragraph (5M)", marks: "10M" },
      { label: "Section C (Literature)", detail: "First Flight & Footprints Without Feet (Extracts + 3M + 6M)", marks: "40M" },
    ],
    note: "Official 80-Mark CBSE English (184) structure — strictly NO Assertion-Reasoning.",
  },
  "hindi-a": {
    sections: [
      { label: "खण्ड 'क' (Paragraph)", detail: "अपठित गद्यांश एवं काव्यांश", marks: "14M" },
      { label: "खण्ड 'ख' (Grammar)", detail: "वाक्य भेद, वाच्य, पद-परिचय, अलंकार", marks: "16M" },
      { label: "खण्ड 'ग' (Literature)", detail: "क्षितिज भाग-2 एवं कृतिका भाग-2", marks: "30M" },
      { label: "खण्ड 'घ' (Writing)", detail: "अनुच्छेद, पत्र, स्ववृत्त/ई-मेल, विज्ञापन/संदेश", marks: "20M" },
    ],
    note: "Official 80-Mark CBSE Hindi Course A (002) structure — strictly NO Assertion-Reasoning.",
  },
  "hindi-b": {
    sections: [
      { label: "खण्ड 'क' (Paragraph)", detail: "अपठित गद्यांश बोध", marks: "14M" },
      { label: "खण्ड 'ख' (Grammar)", detail: "पदबंध, वाक्य रूपांतरण, समास, मुहावरे", marks: "16M" },
      { label: "खण्ड 'ग' (Literature)", detail: "स्पर्श भाग-2 एवं संचयन भाग-2", marks: "30M" },
      { label: "खण्ड 'घ' (Writing)", detail: "अनुच्छेद, पत्र, सूचना, विज्ञापन, लघुकथा/ई-मेल", marks: "20M" },
    ],
    note: "Official 80-Mark CBSE Hindi Course B (085) structure — strictly NO Assertion-Reasoning.",
  },
  french: {
    sections: [
      { label: "Section A (Paragraph)", detail: "Compréhension Écrite (Unseen Passage)", marks: "10M" },
      { label: "Section B (Writing)", detail: "Expression Écrite (Lettre, Message, Dialogue)", marks: "20M" },
      { label: "Section C (Grammar)", detail: "Grammaire (Verbes, Pronoms, Discours, Subjonctif)", marks: "30M" },
      { label: "Section D (Literature)", detail: "Culture et Civilisation (Entre Jeunes II)", marks: "20M" },
    ],
    note: "Official 80-Mark CBSE French (018) structure — strictly NO Assertion-Reasoning.",
  },
  sanskrit: {
    sections: [
      { label: "खण्डः 'क' (Paragraph)", detail: "अपठितावबोधनम् (Unseen Passage)", marks: "10M" },
      { label: "खण्डः 'ख' (Writing)", detail: "रचनात्मककार्यम् (पत्र, चित्रवर्णन/अनुच्छेद, अनुवाद)", marks: "15M" },
      { label: "खण्डः 'ग' (Grammar)", detail: "अनुप्रयुक्तव्याकरणम् (सन्धि, समास, प्रत्यय, वाच्य, समय)", marks: "25M" },
      { label: "खण्डः 'घ' (Literature)", detail: "पठितावबोधनम् (शेमुषी भाग-2)", marks: "30M" },
    ],
    note: "Official 80-Mark CBSE Sanskrit (122) structure — strictly NO Assertion-Reasoning.",
  },
};

function defaultCountsForSubject(subjectId: string): QuizBlueprintCounts {
  const allowed = getAllowedQuestionTypes(subjectId);
  if (allowed.includes("Assertion-Reasoning")) {
    return {
      MCQ: 4,
      "Assertion-Reasoning": 1,
      "2-Marker": 2,
      "3-Marker": 2,
      "5-Marker": 1,
    };
  }
  // Languages: zero Assertion-Reasoning per CBSE guidelines
  const base: QuizBlueprintCounts = { MCQ: 4, "2-Marker": 2, "3-Marker": 2, "5-Marker": 1 };
  const cleaned: QuizBlueprintCounts = {};
  for (const qt of allowed) {
    if (base[qt]) cleaned[qt] = base[qt];
  }
  return cleaned;
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export const PracticeView: React.FC<PracticeViewProps> = ({
  profile,
  chapters,
  activeSubjects,
  defaultSstIncludeInText = true,
  launchConfig,
  onConsumeLaunchConfig,
  onAskTutor,
  onNotify,
}) => {
  // Builder configuration
  const [source, setSource] = useState<BuilderSource>("uploaded");
  const [subjectId, setSubjectId] = useState<string>(activeSubjects[1] ?? activeSubjects[0] ?? "math");

  // Syllabus scope: explicit Full Syllabus vs Pick Specific Topics
  const [syllabusScope, setSyllabusScope] = useState<"full" | "custom">("full");
  // Multi-topic selection list (adds individual chapters/topics up into a list)
  const [selectedChapterIds, setSelectedChapterIds] = useState<string[]>([]);
  // Active tab for segregating Language topics into Paragraph / Writing / Grammar / Literature
  const [activeLangTab, setActiveLangTab] = useState<LanguageSectionKey>("Unseen Comprehension");
  const [topicFilterText, setTopicFilterText] = useState<string>("");

  const [counts, setCounts] = useState<QuizBlueprintCounts>(() =>
    defaultCountsForSubject(activeSubjects[1] ?? activeSubjects[0] ?? "math"),
  );

  // AI & Paper Export options
  const [aiOutputMode, setAiOutputMode] = useState<"quiz" | "paper">("quiz");
  const [aiExactBoardPaper, setAiExactBoardPaper] = useState<boolean>(false);
  const [aiDifficulty, setAiDifficulty] = useState<"NCERT Direct" | "Board Standard" | "High Competency">("Board Standard");
  const [paperStyle, setPaperStyle] = useState<"sqp" | "board_exam">("sqp");
  const [bilingualHindi, setBilingualHindi] = useState<boolean>(false);
  const [includeVisuallyImpaired, setIncludeVisuallyImpaired] = useState<boolean>(false);

  // SST-only option: include NCERT in-text definitions & extra facts
  const [sstIncludeInTextFacts, setSstIncludeInTextFacts] = useState<boolean>(defaultSstIncludeInText);

  useEffect(() => {
    setSstIncludeInTextFacts(defaultSstIncludeInText);
  }, [defaultSstIncludeInText]);

  // Live availability facets from uploaded PYQ archive
  const [availableTypeCounts, setAvailableTypeCounts] = useState<Record<string, number>>({});
  const [loadingFacets, setLoadingFacets] = useState(false);

  // Active quiz / generated paper state
  const [generating, setGenerating] = useState(false);
  const [aiProgressLabel, setAiProgressLabel] = useState<string | null>(null);
  const [exportingPdf, setExportingPdf] = useState<"paper" | "ms" | null>(null);
  const [builderError, setBuilderError] = useState<string | null>(null);
  const [quizTitle, setQuizTitle] = useState("");
  const [paperSubtitle, setPaperSubtitle] = useState("");
  const [paperMaxMarks, setPaperMaxMarks] = useState<number>(80);
  const [paperInstructions, setPaperInstructions] = useState<string[]>([]);
  const [quizItems, setQuizItems] = useState<ActiveQuizItem[]>([]);
  const [viewStyle, setViewStyle] = useState<"interactive" | "paper">("interactive");
  const [revealedPaperIds, setRevealedPaperIds] = useState<Record<string, boolean>>({});

  // Interactive runner + 3-hour board timer state
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [graded, setGraded] = useState(false);
  const [lastGrade, setLastGrade] = useState<{ isCorrect: boolean; score: number } | null>(null);
  const [results, setResults] = useState<SessionResult[]>([]);
  const [sessionDone, setSessionDone] = useState(false);
  const [boardSecondsLeft, setBoardSecondsLeft] = useState(180 * 60);
  const [boardTimerRunning, setBoardTimerRunning] = useState(false);
  const questionStartRef = useRef<number>(Date.now());

  const effectiveSubject = activeSubjects.includes(subjectId)
    ? subjectId
    : (activeSubjects[0] ?? "math");
  const isLanguage = LANGUAGE_SUBJECT_IDS.has(effectiveSubject);
  const isSst = effectiveSubject === "sst";
  const allowedTypes = useMemo(() => getAllowedQuestionTypes(effectiveSubject), [effectiveSubject]);
  const allowsAR = useMemo(() => subjectAllowsAssertionReasoning(effectiveSubject), [effectiveSubject]);

  // All chapters belonging to effectiveSubject
  const allSubjectChapters = useMemo(
    () => chapters.filter((c) => c.subject_id === effectiveSubject),
    [chapters, effectiveSubject],
  );

  // Map chapterId -> ChapterRow for quick lookup of selected chips
  const chapterById = useMemo(() => {
    const map = new Map<string, ChapterRow>();
    for (const c of allSubjectChapters) map.set(c.id, c);
    return map;
  }, [allSubjectChapters]);

  // Chapters segregated by Language section (Paragraph, Writing, Grammar, Literature)
  const languageChaptersBySection = useMemo(() => {
    const grouped: Record<LanguageSectionKey, ChapterRow[]> = {
      "Unseen Comprehension": [],
      Writing: [],
      Grammar: [],
      Literature: [],
    };
    if (!isLanguage) return grouped;
    for (const c of allSubjectChapters) {
      const sec = inferUnitLanguageSection(c.subject_id, c.unit_name) ?? "Literature";
      grouped[sec].push(c);
    }
    return grouped;
  }, [allSubjectChapters, isLanguage]);

  // Visible chapters in the topic picker
  const visiblePickerChapters = useMemo(() => {
    const base = isLanguage ? languageChaptersBySection[activeLangTab] : allSubjectChapters;
    const needle = topicFilterText.trim().toLowerCase();
    if (!needle) return base;
    return base.filter(
      (c) => c.name.toLowerCase().includes(needle) || c.unit_name.toLowerCase().includes(needle),
    );
  }, [isLanguage, languageChaptersBySection, activeLangTab, allSubjectChapters, topicFilterText]);

  const selectedChapters = useMemo(
    () =>
      selectedChapterIds
        .map((id) => chapterById.get(id))
        .filter((c): c is ChapterRow => Boolean(c)),
    [selectedChapterIds, chapterById],
  );

  const effectiveChapterIds = useMemo(
    () => (syllabusScope === "full" ? EMPTY_CHAPTER_IDS : selectedChapterIds),
    [syllabusScope, selectedChapterIds],
  );
  const effectiveChapterKey = effectiveChapterIds.join(",");

  // Reset counts strictly to CBSE-allowed types when subject changes
  const handleSelectSubject = (newSubj: string) => {
    setSubjectId(newSubj);
    setSelectedChapterIds([]);
    setSyllabusScope("full");
    setTopicFilterText("");
    setActiveLangTab("Unseen Comprehension");
    setCounts(defaultCountsForSubject(newSubj));
    setBuilderError(null);
  };

  const toggleTopicSelection = (cid: string) => {
    setSyllabusScope("custom");
    setSelectedChapterIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid],
    );
  };

  const addAllVisibleTopics = () => {
    setSyllabusScope("custom");
    const idsToAdd = visiblePickerChapters.map((c) => c.id);
    setSelectedChapterIds((prev) => Array.from(new Set([...prev, ...idsToAdd])));
  };

  // Fetch live uploaded PYQ counts per CBSE-allowed question type whenever scope changes
  useEffect(() => {
    let active = true;
    setLoadingFacets(true);
    const chapterIds = effectiveChapterKey ? effectiveChapterKey.split(",") : undefined;
    api
      .getPyqArchive({
        subjectId: effectiveSubject,
        chapterIds,
        includeInTextFacts: isSst ? sstIncludeInTextFacts : undefined,
        secondLanguage: profile.secondLanguage,
        limit: 1,
        offset: 0,
      })
      .then((res) => {
        if (active) setAvailableTypeCounts(res.typeCounts ?? {});
      })
      .catch(() => {
        if (active) setAvailableTypeCounts({});
      })
      .finally(() => {
        if (active) setLoadingFacets(false);
      });
    return () => {
      active = false;
    };
  }, [effectiveSubject, effectiveChapterKey, isSst, sstIncludeInTextFacts, profile.secondLanguage]);

  // Apply external launch config (from Today / Syllabus / Material / Archive)
  useEffect(() => {
    if (!launchConfig) return;
    if (launchConfig.subjectId && activeSubjects.includes(launchConfig.subjectId)) {
      setSubjectId(launchConfig.subjectId);
      setCounts(defaultCountsForSubject(launchConfig.subjectId));
    }
    if (launchConfig.languageSection) {
      setActiveLangTab(launchConfig.languageSection);
    }
    if (launchConfig.chapterIds && launchConfig.chapterIds.length > 0) {
      setSelectedChapterIds(launchConfig.chapterIds);
      setSyllabusScope("custom");
    } else if (launchConfig.chapterId) {
      setSelectedChapterIds([launchConfig.chapterId]);
      setSyllabusScope("custom");
    } else {
      setSelectedChapterIds([]);
      setSyllabusScope("full");
    }
    if (launchConfig.mode === "ai") setSource("ai");
    else if (launchConfig.mode === "board_pyq" || launchConfig.mode === "board") setSource("board_pyq");
    else setSource("uploaded");
    onConsumeLaunchConfig();
  }, [launchConfig, activeSubjects, onConsumeLaunchConfig]);

  // Board paper 3-hour countdown
  useEffect(() => {
    if (!boardTimerRunning || quizItems.length === 0 || sessionDone) return;
    const id = window.setInterval(() => {
      setBoardSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [boardTimerRunning, quizItems.length, sessionDone]);

  const totalSelectedQuestions = useMemo(
    () => allowedTypes.reduce((sum, qt) => sum + Number(counts[qt] ?? 0), 0),
    [allowedTypes, counts],
  );

  const estimatedTotalMarks = useMemo(
    () => allowedTypes.reduce((sum, qt) => sum + Number(counts[qt] ?? 0) * MARKS_BY_TYPE[qt], 0),
    [allowedTypes, counts],
  );

  const adjustCount = (qType: QuestionTypeKey, delta: number) => {
    if (!allowedTypes.includes(qType)) return;
    setCounts((prev) => {
      const current = Number(prev[qType] ?? 0);
      const maxCap = source === "uploaded" ? Math.min(25, availableTypeCounts[qType] ?? 25) : 20;
      const next = Math.max(0, Math.min(Math.max(maxCap, 0), current + delta));
      return { ...prev, [qType]: next };
    });
  };

  const applyPresetBlueprint = (preset: "quick10" | "subjective" | "competency" | "miniPaper") => {
    const allowedSet = new Set(allowedTypes);
    let raw: QuizBlueprintCounts;
    if (preset === "quick10") {
      raw = allowsAR
        ? { MCQ: 4, "Assertion-Reasoning": 1, "2-Marker": 2, "3-Marker": 2, "5-Marker": 1 }
        : { MCQ: 4, "1-Marker": 2, "2-Marker": 2, "3-Marker": 1, "5-Marker": 1 };
    } else if (preset === "subjective") {
      raw = { "2-Marker": 4, "3-Marker": 3, "5-Marker": 2 };
    } else if (preset === "competency") {
      raw = allowsAR
        ? { MCQ: 3, "Assertion-Reasoning": 2, "Case-Study": 2, Competency: 3 }
        : { MCQ: 4, "3-Marker": 2, "5-Marker": 2, "6-Marker": 1, Competency: 2 };
    } else {
      raw = allowsAR
        ? { MCQ: 8, "Assertion-Reasoning": 2, "2-Marker": 3, "3-Marker": 3, "Case-Study": 2, "5-Marker": 2 }
        : { MCQ: 6, "1-Marker": 4, "2-Marker": 4, "3-Marker": 3, "5-Marker": 2, "6-Marker": 1 };
    }
    const sanitized: QuizBlueprintCounts = {};
    for (const [k, v] of Object.entries(raw)) {
      if (allowedSet.has(k as QuestionTypeKey) && v && v > 0) {
        sanitized[k as QuestionTypeKey] = v;
      }
    }
    setCounts(sanitized);
  };

  const startSession = async () => {
    setBuilderError(null);
    const usingExactStructure = source === "board_pyq" || (source === "ai" && aiExactBoardPaper);
    if (!usingExactStructure && totalSelectedQuestions === 0) {
      setBuilderError("Choose at least 1 question across the CBSE question types below.");
      return;
    }

    // Build sanitized counts strictly within allowedTypes
    const cleanCounts: QuizBlueprintCounts = {};
    for (const qt of allowedTypes) {
      const n = Number(counts[qt] ?? 0);
      if (n > 0) cleanCounts[qt] = n;
    }

    const profileContext = {
      displayName: profile.displayName,
      mathLevel: profile.mathLevel,
      secondLanguage: profile.secondLanguage,
      targetPercentage: profile.targetPercentage,
    };

    setGenerating(true);
    try {
      if (source === "board_pyq") {
        const res: BoardPaperPyqResponse = await api.generateBoardPaperFromPyqs({
          subjectId: effectiveSubject,
          chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
          includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
          profileContext,
        });
        if (res.questions.length === 0) {
          setBuilderError(
            "No uploaded PYQs matched the selected topics for a board paper. Switch to Full Syllabus to generate a complete 80-mark PYQ Board Paper.",
          );
          return;
        }
        const items: ActiveQuizItem[] = (res.questions ?? []).map((q) => ({
          id: q.id,
          subjectId: q.subjectId,
          chapterId: q.chapterId,
          chapterTitle: q.chapterTitle,
          questionType: q.questionType,
          marks: q.marks,
          sourceLabel: q.source,
          sectionCode: q.sectionCode,
          sectionTitle: q.sectionTitle,
          sectionInstruction: q.sectionInstruction,
          questionNumber: q.questionNumber,
          passage: typeof q.passage === "string" ? q.passage : undefined,
          prompt: String(q.prompt ?? ""),
          options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
          correctIndex: q.correctIndex ?? null,
          answer: typeof q.answer === "string" ? q.answer : undefined,
          markingScheme: Array.isArray(q.markingScheme)
            ? q.markingScheme.map((s) => String(s ?? ""))
            : [],
        }));
        setQuizTitle(res.title);
        setPaperSubtitle(
          `CBSE Class 10 Official Pattern · Built Strictly from Uploaded PYQs (${res.actualMarks}/${res.maxMarks} Marks · 3 Hours)`,
        );
        setPaperMaxMarks(res.actualMarks);
        setPaperInstructions(res.generalInstructions);
        setQuizItems(items);
        setViewStyle("paper");
        setRevealedPaperIds({});
        setCurrentIdx(0);
        setResults([]);
        setSessionDone(false);
        setSelectedOption(null);
        setRevealed(false);
        setGraded(false);
        setLastGrade(null);
        setBoardSecondsLeft(res.durationMinutes * 60);
        setBoardTimerRunning(true);
        questionStartRef.current = Date.now();
        onNotify(
          `Built CBSE PYQ Board Paper (${items.length} questions, ${res.actualMarks} marks, ${res.sections.length} sections).`,
        );
      } else if (source === "ai") {
        const isConfigError = (err: unknown) =>
          err instanceof ApiClientError &&
          (err.code === "AI_NOT_CONFIGURED" || err.code === "AI_AUTH_INVALID" || err.status === 422);

        const callBatchWithRetry = async (payload: Parameters<typeof api.generateAiQuiz>[0]) => {
          try {
            return await api.generateAiQuiz(payload);
          } catch (err) {
            if (isConfigError(err)) throw err;
            await new Promise((r) => setTimeout(r, 700));
            return await api.generateAiQuiz(payload);
          }
        };

        let mergedQuestions: ActiveQuizItem[] = [];
        let finalTitle = "";
        let finalInstructions: string[] = [];

        if (aiExactBoardPaper) {
          setAiProgressLabel("Loading official CBSE blueprint...");
          const bp = await api.getBlueprint(effectiveSubject);
          finalTitle = `CBSE Class 10 ${formatSubjectLabel(effectiveSubject, profile.mathLevel)} Board Question Paper`;
          finalInstructions = bp.generalInstructions;

          // Group blueprint slots into small fast batches (<=8–10 questions per request) to prevent 504 timeouts
          const batches: Array<{ slotIndices: number[]; label: string; slotStartQ: number }> = [];
          let runningQ = 1;
          let currentIndices: number[] = [];
          let currentCount = 0;
          let currentStartQ = 1;
          let currentLabel = "";

          bp.sections.forEach((slot, idx) => {
            const slotLabel = slot.sectionCode || slot.sectionTitle;
            if (slot.count > 10) {
              if (currentIndices.length > 0) {
                batches.push({ slotIndices: currentIndices, label: currentLabel, slotStartQ: currentStartQ });
                currentIndices = [];
                currentCount = 0;
              }
              batches.push({ slotIndices: [idx], label: slotLabel, slotStartQ: runningQ });
            } else if (currentCount > 0 && currentCount + slot.count > 10) {
              batches.push({ slotIndices: currentIndices, label: currentLabel, slotStartQ: currentStartQ });
              currentIndices = [idx];
              currentCount = slot.count;
              currentStartQ = runningQ;
              currentLabel = slotLabel;
            } else {
              if (currentIndices.length === 0) {
                currentStartQ = runningQ;
                currentLabel = slotLabel;
              } else if (!currentLabel.includes(slotLabel)) {
                currentLabel = `${currentLabel} & ${slotLabel}`;
              }
              currentIndices.push(idx);
              currentCount += slot.count;
            }
            runningQ += slot.count;
          });
          if (currentIndices.length > 0) {
            batches.push({ slotIndices: currentIndices, label: currentLabel, slotStartQ: currentStartQ });
          }

          const batchResults: Array<{ order: number; items: ActiveQuizItem[] }> = [];
          let completed = 0;
          setAiProgressLabel(`Generating ${batches[0]?.label || "Section A"}... (0/${batches.length} batches)`);

          // Probe first batch first so missing GEMINI_API_KEY fails immediately instead of firing multiple requests
          const firstBatch = batches[0];
          if (firstBatch) {
            const firstRes = await callBatchWithRetry({
              subjectId: effectiveSubject,
              chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
              mode: "paper",
              exactBoardStructure: true,
              paperStyle,
              bilingualHindi,
              includeVisuallyImpaired,
              difficulty: aiDifficulty,
              includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
              counts: {},
              slotIndices: firstBatch.slotIndices,
              profileContext,
            });
            completed += 1;
            batchResults.push({
              order: 0,
              items: (firstRes.questions ?? []).map((q, qIdx) => ({
                id: `${q.id}-b0-${qIdx}`,
                subjectId: q.subjectId,
                chapterId: q.chapterId,
                chapterTitle: q.chapterTitle,
                questionType: q.questionType,
                marks: q.marks,
                sourceLabel: `AI CBSE ${aiDifficulty}`,
                sectionCode: q.sectionLabel,
                sectionTitle: q.sectionLabel,
                questionNumber: firstBatch.slotStartQ + qIdx,
                passage: typeof q.passage === "string" ? q.passage : undefined,
                passageHindi: typeof q.passageHindi === "string" ? q.passageHindi : undefined,
                prompt: String(q.prompt ?? ""),
                promptHindi: typeof q.promptHindi === "string" ? q.promptHindi : undefined,
                orPrompt: typeof q.orPrompt === "string" ? q.orPrompt : undefined,
                orPromptHindi: typeof q.orPromptHindi === "string" ? q.orPromptHindi : undefined,
                options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
                optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi.map((o) => String(o ?? "")) : undefined,
                visuallyImpairedPrompt: typeof q.visuallyImpairedPrompt === "string" ? q.visuallyImpairedPrompt : undefined,
                visuallyImpairedPromptHindi: typeof q.visuallyImpairedPromptHindi === "string" ? q.visuallyImpairedPromptHindi : undefined,
                correctIndex: q.correctIndex,
                answer: typeof q.answer === "string" ? q.answer : undefined,
                markingScheme: Array.isArray(q.markingScheme)
                  ? q.markingScheme.map((s) => String(s ?? ""))
                  : [],
                guidelineNote: q.cbseGuidelineNote,
              })),
            });
            setAiProgressLabel(`Completed ${firstBatch.label} (${completed}/${batches.length} batches)...`);
          }

          // Run remaining batches with concurrency = 2
          const remaining = batches.slice(1).map((b, i) => ({ batch: b, order: i + 1 }));
          for (let i = 0; i < remaining.length; i += 2) {
            const chunk = remaining.slice(i, i + 2);
            setAiProgressLabel(
              `Generating ${chunk.map((c) => c.batch.label).join(", ")}... (${completed}/${batches.length} ready)`,
            );
            const settled = await Promise.all(
              chunk.map(async ({ batch, order }) => {
                const bRes = await callBatchWithRetry({
                  subjectId: effectiveSubject,
                  chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
                  mode: "paper",
                  exactBoardStructure: true,
                  paperStyle,
                  bilingualHindi,
                  includeVisuallyImpaired,
                  difficulty: aiDifficulty,
                  includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
                  counts: {},
                  slotIndices: batch.slotIndices,
                  profileContext,
                });
                return {
                  order,
                  items: (bRes.questions ?? []).map((q, qIdx) => ({
                    id: `${q.id}-b${order}-${qIdx}`,
                    subjectId: q.subjectId,
                    chapterId: q.chapterId,
                    chapterTitle: q.chapterTitle,
                    questionType: q.questionType,
                    marks: q.marks,
                    sourceLabel: `AI CBSE ${aiDifficulty}`,
                    sectionCode: q.sectionLabel,
                    sectionTitle: q.sectionLabel,
                    questionNumber: batch.slotStartQ + qIdx,
                    passage: typeof q.passage === "string" ? q.passage : undefined,
                    passageHindi: typeof q.passageHindi === "string" ? q.passageHindi : undefined,
                    prompt: String(q.prompt ?? ""),
                    promptHindi: typeof q.promptHindi === "string" ? q.promptHindi : undefined,
                    orPrompt: typeof q.orPrompt === "string" ? q.orPrompt : undefined,
                    orPromptHindi: typeof q.orPromptHindi === "string" ? q.orPromptHindi : undefined,
                    options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
                    optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi.map((o) => String(o ?? "")) : undefined,
                    visuallyImpairedPrompt: typeof q.visuallyImpairedPrompt === "string" ? q.visuallyImpairedPrompt : undefined,
                    visuallyImpairedPromptHindi: typeof q.visuallyImpairedPromptHindi === "string" ? q.visuallyImpairedPromptHindi : undefined,
                    correctIndex: q.correctIndex,
                    answer: typeof q.answer === "string" ? q.answer : undefined,
                    markingScheme: Array.isArray(q.markingScheme)
                      ? q.markingScheme.map((s) => String(s ?? ""))
                      : [],
                    guidelineNote: q.cbseGuidelineNote,
                  })),
                };
              }),
            );
            completed += chunk.length;
            batchResults.push(...settled);
          }

          batchResults.sort((a, b) => a.order - b.order);
          mergedQuestions = batchResults.flatMap((r) => r.items).map((q, idx) => ({
            ...q,
            questionNumber: idx + 1,
          }));
        } else if (totalSelectedQuestions > 10) {
          // Split large custom AI quizzes into <=10-question batches to avoid gateway timeouts
          const countBatches: QuizBlueprintCounts[] = [];
          let currentBatch: QuizBlueprintCounts = {};
          let currentSize = 0;
          for (const [k, rawVal] of Object.entries(cleanCounts)) {
            let left = Number(rawVal ?? 0);
            const qt = k as QuestionTypeKey;
            while (left > 0) {
              const space = 10 - currentSize;
              const take = Math.min(left, space);
              currentBatch[qt] = (currentBatch[qt] ?? 0) + take;
              currentSize += take;
              left -= take;
              if (currentSize >= 10) {
                countBatches.push(currentBatch);
                currentBatch = {};
                currentSize = 0;
              }
            }
          }
          if (currentSize > 0) countBatches.push(currentBatch);

          for (let bIdx = 0; bIdx < countBatches.length; bIdx += 1) {
            setAiProgressLabel(`Generating batch ${bIdx + 1} of ${countBatches.length}...`);
            const bRes = await callBatchWithRetry({
              subjectId: effectiveSubject,
              chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
              mode: aiOutputMode,
              exactBoardStructure: false,
              paperStyle,
              bilingualHindi,
              includeVisuallyImpaired,
              difficulty: aiDifficulty,
              includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
              counts: countBatches[bIdx],
              profileContext,
            });
            if (bIdx === 0) {
              finalTitle = bRes.title || "CBSE Class 10 AI Practice";
              finalInstructions = Array.isArray(bRes.generalInstructions) ? bRes.generalInstructions : [];
            }
            mergedQuestions.push(
              ...(bRes.questions ?? []).map((q, qIdx) => ({
                id: `${q.id}-c${bIdx}-${qIdx}`,
                subjectId: q.subjectId,
                chapterId: q.chapterId,
                chapterTitle: q.chapterTitle,
                questionType: q.questionType,
                marks: q.marks,
                sourceLabel: `AI CBSE ${aiDifficulty}`,
                sectionCode: q.sectionLabel,
                sectionTitle: q.sectionLabel,
                passage: typeof q.passage === "string" ? q.passage : undefined,
                passageHindi: typeof q.passageHindi === "string" ? q.passageHindi : undefined,
                prompt: String(q.prompt ?? ""),
                promptHindi: typeof q.promptHindi === "string" ? q.promptHindi : undefined,
                orPrompt: typeof q.orPrompt === "string" ? q.orPrompt : undefined,
                orPromptHindi: typeof q.orPromptHindi === "string" ? q.orPromptHindi : undefined,
                options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
                optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi.map((o) => String(o ?? "")) : undefined,
                visuallyImpairedPrompt: typeof q.visuallyImpairedPrompt === "string" ? q.visuallyImpairedPrompt : undefined,
                visuallyImpairedPromptHindi: typeof q.visuallyImpairedPromptHindi === "string" ? q.visuallyImpairedPromptHindi : undefined,
                correctIndex: q.correctIndex,
                answer: typeof q.answer === "string" ? q.answer : undefined,
                markingScheme: Array.isArray(q.markingScheme)
                  ? q.markingScheme.map((s) => String(s ?? ""))
                  : [],
                guidelineNote: q.cbseGuidelineNote,
              })),
            );
          }
          mergedQuestions = mergedQuestions.map((q, idx) => ({ ...q, questionNumber: idx + 1 }));
        } else {
          setAiProgressLabel("Generating CBSE questions with AI...");
          const res: AiGeneratedPaperResponse = await callBatchWithRetry({
            subjectId: effectiveSubject,
            chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
            mode: aiOutputMode,
            exactBoardStructure: false,
            paperStyle,
            bilingualHindi,
            includeVisuallyImpaired,
            difficulty: aiDifficulty,
            includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
            counts: cleanCounts,
            profileContext,
          });
          finalTitle = res.title || "CBSE Class 10 AI Practice";
          finalInstructions = Array.isArray(res.generalInstructions) ? res.generalInstructions : [];
          mergedQuestions = (res.questions ?? []).map((q, idx) => ({
            id: q.id,
            subjectId: q.subjectId,
            chapterId: q.chapterId,
            chapterTitle: q.chapterTitle,
            questionType: q.questionType,
            marks: q.marks,
            sourceLabel: `AI CBSE ${aiDifficulty}`,
            sectionCode: q.sectionLabel,
            sectionTitle: q.sectionLabel,
            questionNumber: idx + 1,
            passage: typeof q.passage === "string" ? q.passage : undefined,
            passageHindi: typeof q.passageHindi === "string" ? q.passageHindi : undefined,
            prompt: String(q.prompt ?? ""),
            promptHindi: typeof q.promptHindi === "string" ? q.promptHindi : undefined,
            orPrompt: typeof q.orPrompt === "string" ? q.orPrompt : undefined,
            orPromptHindi: typeof q.orPromptHindi === "string" ? q.orPromptHindi : undefined,
            options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
            optionsHindi: Array.isArray(q.optionsHindi) ? q.optionsHindi.map((o) => String(o ?? "")) : undefined,
            visuallyImpairedPrompt: typeof q.visuallyImpairedPrompt === "string" ? q.visuallyImpairedPrompt : undefined,
            visuallyImpairedPromptHindi: typeof q.visuallyImpairedPromptHindi === "string" ? q.visuallyImpairedPromptHindi : undefined,
            correctIndex: q.correctIndex,
            answer: typeof q.answer === "string" ? q.answer : undefined,
            markingScheme: Array.isArray(q.markingScheme)
              ? q.markingScheme.map((s) => String(s ?? ""))
              : [],
            guidelineNote: q.cbseGuidelineNote,
          }));
        }

        if (mergedQuestions.length === 0) {
          setBuilderError(
            "AI quiz generation returned no questions. Please check GEMINI_API_KEY configuration and try again.",
          );
          return;
        }
        const computedMarks = mergedQuestions.reduce((sum, item) => sum + Number(item.marks || 0), 0);
        setQuizTitle(finalTitle || "CBSE Class 10 AI Practice");
        setPaperSubtitle(
          aiExactBoardPaper
            ? `CBSE Class 10 Official 80-Mark Board Paper · AI Generated (${aiDifficulty})`
            : `CBSE Class 10 · AI Generated (${aiDifficulty})`,
        );
        setPaperMaxMarks(computedMarks);
        setPaperInstructions(finalInstructions);
        setQuizItems(mergedQuestions);
        setViewStyle(aiExactBoardPaper || aiOutputMode === "paper" ? "paper" : "interactive");
        setRevealedPaperIds({});
        setCurrentIdx(0);
        setResults([]);
        setSessionDone(false);
        setSelectedOption(null);
        setRevealed(false);
        setGraded(false);
        setLastGrade(null);
        setBoardSecondsLeft(180 * 60);
        setBoardTimerRunning(aiExactBoardPaper);
        questionStartRef.current = Date.now();
        onNotify(`Generated ${mergedQuestions.length} CBSE-aligned questions (${computedMarks} marks).`);
      } else {
        const res = await api.generateCustomPyqQuiz({
          subjectId: effectiveSubject,
          chapterIds: effectiveChapterIds.length > 0 ? effectiveChapterIds : undefined,
          includeInTextFacts: isSst ? sstIncludeInTextFacts : true,
          counts: cleanCounts,
          profileContext,
        });
        if (res.questions.length === 0) {
          setBuilderError(
            "No uploaded PYQs matched that exact combination of topics and question types. Try adding more topics, clearing the topic list, or using the AI CBSE Generator.",
          );
          return;
        }
        const items: ActiveQuizItem[] = (res.questions ?? []).map((q, idx) => ({
          id: q.id,
          subjectId: q.subjectId,
          chapterId: q.chapterId,
          chapterTitle: q.chapterTitle,
          questionType: q.questionType,
          marks: q.marks,
          sourceLabel: q.source,
          sectionTitle: q.languageSection
            ? LANGUAGE_SECTION_UI_LABELS[q.languageSection]
            : (q.subtopic || q.questionType),
          questionNumber: idx + 1,
          passage: typeof q.passage === "string" ? q.passage : undefined,
          prompt: String(q.prompt ?? ""),
          options: Array.isArray(q.options) ? q.options.map((o) => String(o ?? "")) : [],
          correctIndex: q.correctIndex ?? null,
          answer: typeof q.answer === "string" ? q.answer : undefined,
          markingScheme: Array.isArray(q.markingScheme)
            ? q.markingScheme.map((s) => String(s ?? ""))
            : [],
        }));
        const subjName = formatSubjectLabel(effectiveSubject, profile.mathLevel);
        setQuizTitle(`${subjName} — Custom PYQ Quiz`);
        setPaperSubtitle("Built from your uploaded CBSE Class 10 PYQ bank");
        setPaperMaxMarks(res.totalMarks);
        setPaperInstructions([
          "Questions pulled directly from your uploaded CBSE Class 10 PYQ archive.",
          "Self-grade subjective steps or ask the Board Study Bot for instant CBSE marking-scheme verification.",
        ]);
        setQuizItems(items);
        setViewStyle("interactive");
        setCurrentIdx(0);
        setResults([]);
        setSessionDone(false);
        setSelectedOption(null);
        setRevealed(false);
        setGraded(false);
        setLastGrade(null);
        setBoardTimerRunning(false);
        questionStartRef.current = Date.now();
        if (res.shortfalls.length > 0) {
          const msg = res.shortfalls
            .map((s) => `${s.questionType}: ${s.available}/${s.requested}`)
            .join(", ");
          onNotify(`Loaded ${items.length} PYQs (limited in selected filter: ${msg}).`);
        }
      }
    } catch (err) {
      setBuilderError(err instanceof Error ? err.message : "Could not generate quiz.");
    } finally {
      setGenerating(false);
      setAiProgressLabel(null);
    }
  };

  const buildPdfPayload = (): PdfPaperInput => ({
    title: quizTitle || `CBSE Class 10 ${formatSubjectLabel(effectiveSubject, profile.mathLevel)}`,
    subjectId: effectiveSubject,
    subjectLabel: formatSubjectLabel(effectiveSubject, profile.mathLevel),
    mathLevel: profile.mathLevel,
    maxMarks: paperMaxMarks || quizItems.reduce((s, q) => s + q.marks, 0),
    durationMinutes: Math.min(180, Math.max(30, Math.round((paperMaxMarks || 80) * 2.25))),
    generalInstructions: paperInstructions,
    questions: quizItems.map((q, idx) => ({
      id: q.id,
      subjectId: q.subjectId,
      chapterTitle: q.chapterTitle,
      questionType: q.questionType,
      marks: q.marks,
      sourceLabel: q.sourceLabel,
      sectionCode: q.sectionCode,
      sectionTitle: q.sectionTitle,
      sectionInstruction: q.sectionInstruction,
      questionNumber: q.questionNumber ?? idx + 1,
      passage: q.passage,
      passageHindi: q.passageHindi,
      prompt: q.prompt,
      promptHindi: q.promptHindi,
      orPrompt: q.orPrompt,
      orPromptHindi: q.orPromptHindi,
      options: q.options,
      optionsHindi: q.optionsHindi,
      visuallyImpairedPrompt: q.visuallyImpairedPrompt,
      visuallyImpairedPromptHindi: q.visuallyImpairedPromptHindi,
      correctIndex: q.correctIndex,
      answer: q.answer,
      markingScheme: q.markingScheme,
    })),
    paperStyle,
    bilingualHindi,
    includeVisuallyImpaired,
    setLabel: "SET ~ 1",
    seriesLabel: "CBSE/X/26",
    sessionLabel: "2025-26",
  });

  const handleDownloadPdf = async (kind: "paper" | "ms") => {
    if (quizItems.length === 0 || exportingPdf) return;
    setExportingPdf(kind);
    try {
      const payload = buildPdfPayload();
      const filename =
        kind === "paper"
          ? await downloadCbsePaperPdf(payload)
          : await downloadCbseMarkingSchemePdf(payload);
      onNotify(`Downloaded ${kind === "paper" ? "Question Paper" : "Marking Scheme"} PDF: ${filename}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "Could not generate PDF file. Please try again.");
    } finally {
      setExportingPdf(null);
    }
  };

  const currentQuestion = quizItems[currentIdx];

  const recordGrade = useCallback(
    (score: number, isCorrect: boolean) => {
      if (!currentQuestion || graded) return;
      const elapsed = Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000));
      setGraded(true);
      setRevealed(true);
      setLastGrade({ isCorrect, score });
      setResults((prev) => [
        ...prev,
        { question: currentQuestion, isCorrect, score, seconds: elapsed },
      ]);
    },
    [currentQuestion, graded],
  );

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (!currentQuestion || graded) return;
      setSelectedOption(idx);
      if (currentQuestion.correctIndex !== null && currentQuestion.correctIndex !== undefined) {
        const ok = idx === currentQuestion.correctIndex;
        recordGrade(ok ? currentQuestion.marks : 0, ok);
      } else {
        setRevealed(true);
      }
    },
    [currentQuestion, graded, recordGrade],
  );

  // Keyboard shortcuts 1–4 for interactive MCQ/AR options
  useEffect(() => {
    if (
      viewStyle !== "interactive" ||
      !currentQuestion ||
      graded ||
      sessionDone ||
      currentQuestion.options.length === 0
    ) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const n = Number(e.key);
      if (n >= 1 && n <= currentQuestion.options.length) {
        handleSelectOption(n - 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [viewStyle, currentQuestion, graded, sessionDone, handleSelectOption]);

  const goNext = () => {
    if (currentIdx + 1 >= quizItems.length) {
      setSessionDone(true);
      setBoardTimerRunning(false);
      return;
    }
    setCurrentIdx((i) => i + 1);
    setSelectedOption(null);
    setRevealed(false);
    setGraded(false);
    setLastGrade(null);
    questionStartRef.current = Date.now();
  };

  const exitRunner = () => {
    setQuizItems([]);
    setSessionDone(false);
    setResults([]);
    setCurrentIdx(0);
    setSelectedOption(null);
    setRevealed(false);
    setGraded(false);
    setBoardTimerRunning(false);
  };

  // Group items by CBSE Section for the Full Paper view
  const groupedPaperSections = useMemo(() => {
    const groups: Array<{
      title: string;
      instruction?: string;
      marks: number;
      items: Array<{ q: ActiveQuizItem; index: number }>;
    }> = [];
    for (let i = 0; i < quizItems.length; i += 1) {
      const q = quizItems[i];
      const key = q.sectionTitle || q.sectionCode || q.questionType;
      const last = groups[groups.length - 1];
      if (last && last.title === key) {
        last.items.push({ q, index: i });
        last.marks += q.marks;
      } else {
        groups.push({
          title: key,
          instruction: q.sectionInstruction,
          marks: q.marks,
          items: [{ q, index: i }],
        });
      }
    }
    return groups;
  }, [quizItems]);

  // =========================================================================
  // VIEW 1: END-OF-QUIZ PERFORMANCE SUMMARY
  // =========================================================================
  if (sessionDone && quizItems.length > 0) {
    const totalMarks = results.reduce((s, r) => s + r.question.marks, 0);
    const earnedMarks = results.reduce((s, r) => s + r.score, 0);
    const correctCount = results.filter((r) => r.isCorrect).length;
    const avgSec =
      results.length > 0
        ? Math.round(results.reduce((s, r) => s + r.seconds, 0) / results.length)
        : 0;
    const weakChapterNames = Array.from(
      new Set(results.filter((r) => !r.isCorrect).map((r) => r.question.chapterTitle)),
    );

    return (
      <div className="space-y-6">
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-[28px] font-bold text-[var(--text-primary)]">Session Complete</h1>
              <p className="text-[15px] text-[var(--text-secondary)] mt-1">{quizTitle}</p>
            </div>
            <button
              type="button"
              onClick={exitRunner}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Build Another Quiz / Paper</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[13px] text-[var(--text-muted)]">Score</div>
              <div className="font-mono-num text-[26px] font-bold text-emerald-500 mt-1">
                {earnedMarks}/{totalMarks}
              </div>
            </div>
            <div className="bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[13px] text-[var(--text-muted)]">Accuracy</div>
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
                {results.length > 0 ? Math.round((correctCount / results.length) * 100) : 0}%
              </div>
            </div>
            <div className="bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[13px] text-[var(--text-muted)]">Questions Correct</div>
              <div className="font-mono-num text-[26px] font-bold text-indigo-500 mt-1">
                {correctCount}/{results.length}
              </div>
            </div>
            <div className="bg-[var(--bg-inset)] border border-[var(--border-hairline)] rounded-xl p-4">
              <div className="text-[13px] text-[var(--text-muted)]">Avg Time / Q</div>
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
                {avgSec}s
              </div>
            </div>
          </div>

          {weakChapterNames.length > 0 && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
              <div className="text-[14px] font-semibold text-amber-600 dark:text-amber-300">
                Chapters to Revise Next
              </div>
              <p className="text-[15px] text-[var(--text-primary)] mt-1">
                {weakChapterNames.join(" · ")}
              </p>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                onAskTutor({
                  mode: "test_analysis",
                  subjectId: effectiveSubject,
                  label: quizTitle,
                  recentQuizSummary: {
                    mode: source,
                    totalQuestions: results.length,
                    correctCount,
                    scoreEarned: earnedMarks,
                    totalMarks,
                    avgSeconds: avgSec,
                    weakChapters: weakChapterNames,
                  },
                  initialPrompt: `Analyze my ${quizTitle} performance (${earnedMarks}/${totalMarks} marks, ${correctCount}/${results.length} correct, avg ${avgSec}s/Q). Give me a CBSE board weakness diagnosis and exact revision steps for: ${weakChapterNames.join(", ") || "improving speed and presentation"}.`,
                })
              }
              className="min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[15px] font-semibold flex items-center gap-2"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Analyze Test with Study Bot</span>
            </button>

            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("paper")}
              className="min-h-[46px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2 disabled:opacity-60 transition-colors"
            >
              {exportingPdf === "paper" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{exportingPdf === "paper" ? "Building PDF..." : "Download Paper (.PDF)"}</span>
            </button>

            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("ms")}
              className="min-h-[46px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[14px] font-semibold flex items-center gap-2 disabled:opacity-60 transition-colors"
            >
              {exportingPdf === "ms" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{exportingPdf === "ms" ? "Building MS..." : "Download MS (.PDF)"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FULL STRUCTURED CBSE QUESTION PAPER VIEW (PYQ Board Paper or AI Paper)
  // =========================================================================
  if (quizItems.length > 0 && viewStyle === "paper") {
    const totalPaperMarks = quizItems.reduce((s, q) => s + q.marks, 0);
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={exitRunner}
            className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Builder</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            {source === "board_pyq" && (
              <>
                <button
                  type="button"
                  onClick={() => setBoardTimerRunning((r) => !r)}
                  className="min-h-[44px] px-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-300 font-mono-num text-[14px] font-bold flex items-center gap-2"
                >
                  <Clock className="w-4 h-4" />
                  <span>{formatDuration(boardSecondsLeft)}</span>
                  {boardTimerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => void startSession()}
                  className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-1.5"
                >
                  <RefreshCw className={`w-4 h-4 ${generating ? "animate-spin" : ""}`} />
                  <span>Fresh PYQ Paper</span>
                </button>
              </>
            )}

            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("paper")}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              {exportingPdf === "paper" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{exportingPdf === "paper" ? "Creating PDF..." : "Download Paper (.PDF)"}</span>
            </button>

            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("ms")}
              className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              {exportingPdf === "ms" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{exportingPdf === "ms" ? "Creating MS..." : "Download MS (.PDF)"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setViewStyle("interactive");
                setCurrentIdx(0);
                questionStartRef.current = Date.now();
              }}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold"
            >
              Solve Question-by-Question
            </button>
          </div>
        </div>

        <article className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8 space-y-6">
          <header className="pb-5 border-b border-[var(--border-hairline)] space-y-2">
            <div className="text-[13px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              {paperSubtitle || "CBSE Class 10 Board Question Paper"}
            </div>
            <h1 className="text-[24px] sm:text-[28px] font-bold text-[var(--text-primary)]">
              {quizTitle}
            </h1>
            <div className="flex flex-wrap gap-4 text-[14px] font-mono-num text-[var(--text-secondary)]">
              <span>Max Marks: {paperMaxMarks || totalPaperMarks}</span>
              <span>·</span>
              <span>Time Allowed: 3 Hours</span>
              <span>·</span>
              <span>Total Questions: {quizItems.length}</span>
            </div>
            {paperInstructions.length > 0 && (
              <div className="pt-3">
                <div className="text-[13px] font-bold uppercase tracking-wide text-[var(--text-muted)] mb-1.5">
                  General Instructions (CBSE Guidelines)
                </div>
                <ul className="space-y-1 text-[14px] text-[var(--text-secondary)] list-disc list-inside leading-relaxed">
                  {paperInstructions.map((inst, i) => (
                    <li key={i}>{inst}</li>
                  ))}
                </ul>
              </div>
            )}
          </header>

          <div className="space-y-8">
            {groupedPaperSections.map((sec) => (
              <section key={sec.title} className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[18px] font-bold text-indigo-600 dark:text-indigo-400">
                      {sec.title}
                    </h2>
                    {sec.instruction && (
                      <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                        {sec.instruction}
                      </p>
                    )}
                  </div>
                  <span className="font-mono-num text-[14px] font-bold text-[var(--text-primary)]">
                    {sec.marks} Marks
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-hairline)]">
                  {sec.items.map(({ q, index }) => {
                    const showMs = Boolean(revealedPaperIds[q.id]);
                    const displayNum = q.questionNumber ?? index + 1;
                    return (
                      <div key={q.id} className="py-5 first:pt-2 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                              Q{displayNum}.
                            </span>
                            <span className="font-semibold text-[var(--text-primary)]">
                              {q.chapterTitle}
                            </span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="text-[var(--text-muted)]">{q.questionType}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="font-mono-num text-[var(--text-muted)]">{q.sourceLabel}</span>
                          </div>
                          <span className="font-mono-num font-bold text-[var(--text-primary)]">
                            [{q.marks} {q.marks === 1 ? "Mark" : "Marks"}]
                          </span>
                        </div>

                        {q.passage && (
                          <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-secondary)] leading-[1.65]">
                            <MathText text={q.passage} />
                          </div>
                        )}

                        <div className="text-[17px] text-[var(--text-primary)] leading-[1.65]">
                          <MathText text={q.prompt} />
                        </div>

                        {q.promptHindi && bilingualHindi && (
                          <div className="text-[15.5px] text-[var(--text-secondary)] leading-[1.6]" style={{ fontFamily: '"Noto Sans Devanagari", sans-serif' }}>
                            <MathText text={q.promptHindi} />
                          </div>
                        )}

                        {q.orPrompt && (
                          <div className="space-y-2 pt-1">
                            <div className="text-center text-[13px] font-bold tracking-wider text-[var(--text-muted)]">
                              {bilingualHindi ? "अथवा / OR" : "OR"}
                            </div>
                            <div className="text-[16.5px] text-[var(--text-primary)] leading-[1.65]">
                              <MathText text={q.orPrompt} />
                            </div>
                            {q.orPromptHindi && bilingualHindi && (
                              <div className="text-[15px] text-[var(--text-secondary)] leading-[1.6]" style={{ fontFamily: '"Noto Sans Devanagari", sans-serif' }}>
                                <MathText text={q.orPromptHindi} />
                              </div>
                            )}
                          </div>
                        )}

                        {q.options.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {q.options.map((opt, oIdx) => (
                              <div
                                key={oIdx}
                                className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
                              >
                                <span className="font-mono-num font-bold text-indigo-500 mr-2">
                                  ({String.fromCharCode(65 + oIdx)})
                                </span>
                                <MathText text={opt} />
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {(q.answer || q.markingScheme.length > 0) && (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedPaperIds((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                              }
                              className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-emerald-600 dark:text-emerald-400"
                            >
                              {showMs ? "Hide Reference Solution" : "Show Reference Solution"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              onAskTutor({
                                mode: "pyq_help",
                                subjectId: q.subjectId,
                                chapterId: q.chapterId ?? undefined,
                                label: `Q${displayNum} · ${q.chapterTitle}`,
                                initialPrompt: `Solve and explain this CBSE Class 10 ${q.marks}-mark ${q.questionType} (${q.sourceLabel}) step-by-step according to official CBSE board marking guidelines:\n\n${q.prompt}`,
                              })
                            }
                            className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5"
                          >
                            <MessageSquareText className="w-3.5 h-3.5" />
                            <span>Solve with Study Bot</span>
                          </button>
                        </div>

                        {showMs && (
                          <div className="p-4 rounded-xl bg-emerald-500/8 border border-emerald-500/30 space-y-2 text-[15px]">
                            {q.answer && (
                              <div className="font-semibold text-[var(--text-primary)]">
                                Answer: <MathText text={q.answer} />
                              </div>
                            )}
                            {q.markingScheme.length > 0 && (
                              <ol className="list-decimal list-inside space-y-1 text-[var(--text-secondary)]">
                                {q.markingScheme.map((step, sIdx) => (
                                  <li key={sIdx}>
                                    <MathText text={step} />
                                  </li>
                                ))}
                              </ol>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: INTERACTIVE ONE-BY-ONE QUIZ RUNNER
  // =========================================================================
  if (quizItems.length > 0 && currentQuestion) {
    const hasOptions = currentQuestion.options.length > 0;
    const hasAutoKey =
      hasOptions &&
      currentQuestion.correctIndex !== null &&
      currentQuestion.correctIndex !== undefined;

    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exitRunner}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Exit</span>
            </button>
            {(source === "board_pyq" || aiExactBoardPaper || aiOutputMode === "paper") && (
              <button
                type="button"
                onClick={() => setViewStyle("paper")}
                className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[14px] font-semibold"
              >
                Full Paper View
              </button>
            )}
            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("paper")}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              {exportingPdf === "paper" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>Paper .PDF</span>
            </button>
            <button
              type="button"
              disabled={exportingPdf !== null}
              onClick={() => void handleDownloadPdf("ms")}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400 text-[13px] font-semibold flex items-center gap-1.5 disabled:opacity-60 transition-colors"
            >
              {exportingPdf === "ms" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>MS .PDF</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            {source === "board_pyq" && (
              <span className="font-mono-num px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-[14px] font-bold flex items-center gap-1.5">
                <Clock className="w-4 h-4" />
                {formatDuration(boardSecondsLeft)}
              </span>
            )}
            <span className="font-mono-num text-[15px] font-bold text-[var(--text-primary)]">
              Q {currentIdx + 1} / {quizItems.length}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden border border-[var(--border-hairline)]">
          <div
            className="h-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${Math.round(((currentIdx + 1) / quizItems.length) * 100)}%` }}
          />
        </div>

        <article className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-7 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[14px]">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[var(--text-secondary)]">
              {currentQuestion.sectionCode && (
                <>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    {currentQuestion.sectionCode}
                  </span>
                  <span>·</span>
                </>
              )}
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                {currentQuestion.questionType}
              </span>
              <span>·</span>
              <span className="font-medium text-[var(--text-primary)]">
                {currentQuestion.chapterTitle}
              </span>
              <span>·</span>
              <span className="font-mono-num text-[var(--text-muted)]">
                {currentQuestion.sourceLabel}
              </span>
            </div>
            <span className="font-mono-num px-2.5 py-1 rounded-lg bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 font-bold text-[13px]">
              {currentQuestion.marks} {currentQuestion.marks === 1 ? "Mark" : "Marks"}
            </span>
          </div>

          {currentQuestion.passage && (
            <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-secondary)] leading-[1.65]">
              <MathText text={currentQuestion.passage} />
            </div>
          )}

          <div className="text-[18px] text-[var(--text-primary)] leading-[1.65] font-medium">
            <MathText text={currentQuestion.prompt} />
          </div>

          {/* Interactive MCQ / Assertion-Reason Options */}
          {hasOptions && (
            <div className="space-y-2.5">
              {currentQuestion.options.map((opt, idx) => {
                const isPicked = selectedOption === idx;
                const isCorrectOpt = hasAutoKey && currentQuestion.correctIndex === idx;
                let style =
                  "bg-[var(--bg-inset)] border-[var(--border-hairline)] hover:border-indigo-500 text-[var(--text-primary)]";
                if (graded && hasAutoKey) {
                  if (isCorrectOpt) {
                    style =
                      "bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300";
                  } else if (isPicked && !isCorrectOpt) {
                    style = "bg-red-500/15 border-red-500 text-red-600 dark:text-red-300";
                  }
                } else if (isPicked) {
                  style = "bg-indigo-600/15 border-indigo-500 text-[var(--text-primary)]";
                }
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={graded}
                    onClick={() => handleSelectOption(idx)}
                    className={`w-full min-h-[50px] px-4 py-3 rounded-xl border text-left text-[16px] flex items-start gap-3 transition-colors ${style}`}
                  >
                    <span className="font-mono-num font-bold shrink-0 mt-0.5">
                      ({String.fromCharCode(65 + idx)})
                    </span>
                    <span className="flex-1 leading-relaxed">
                      <MathText text={opt} />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Action / Marking Scheme / Self-Grading */}
          <div className="pt-3 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {!revealed && (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[15px] font-semibold"
                >
                  Reveal Answer / Self-Grade
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  onAskTutor({
                    mode: "pyq_help",
                    subjectId: currentQuestion.subjectId,
                    chapterId: currentQuestion.chapterId ?? undefined,
                    label: `${currentQuestion.questionType} · ${currentQuestion.chapterTitle}`,
                    initialPrompt: `Solve and explain this CBSE Class 10 ${currentQuestion.marks}-mark ${currentQuestion.questionType} (${currentQuestion.sourceLabel}) with exact CBSE board step-marking points:\n\n${currentQuestion.prompt}${currentQuestion.options.length ? `\nOptions: ${currentQuestion.options.map((o, i) => `(${String.fromCharCode(65 + i)}) ${o}`).join(" | ")}` : ""}`,
                  })
                }
                className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[14px] font-semibold flex items-center gap-2"
              >
                <MessageSquareText className="w-4 h-4" />
                <span>Solve / Verify with Study Bot</span>
              </button>
            </div>

            {revealed && (
              <div className="p-4 sm:p-5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-3">
                {currentQuestion.answer ? (
                  <div className="text-[16px] text-[var(--text-primary)]">
                    <strong className="text-emerald-600 dark:text-emerald-400">
                      Reference Answer:{" "}
                    </strong>
                    <MathText text={currentQuestion.answer} />
                  </div>
                ) : (
                  <div className="text-[14px] text-[var(--text-secondary)]">
                    This verbatim CBSE Board PYQ is from your uploaded archive. Click{" "}
                    <strong className="text-indigo-500">Solve / Verify with Study Bot</strong> above
                    for the full step-by-step CBSE solution, then self-grade below.
                  </div>
                )}

                {currentQuestion.markingScheme.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400">
                      CBSE Step-Marking Points
                    </div>
                    <ol className="list-decimal list-inside space-y-1 text-[15px] text-[var(--text-secondary)]">
                      {currentQuestion.markingScheme.map((step, i) => (
                        <li key={i}>
                          <MathText text={step} />
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {!graded && (
                  <div className="pt-2 space-y-2">
                    <div className="text-[14px] font-semibold text-[var(--text-primary)]">
                      Self-Grade Your Answer (out of {currentQuestion.marks}M):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => recordGrade(currentQuestion.marks, true)}
                        className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[14px] font-semibold flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Full Marks ({currentQuestion.marks}/{currentQuestion.marks})</span>
                      </button>
                      {currentQuestion.marks >= 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            recordGrade(
                              Math.round((currentQuestion.marks / 2) * 2) / 2,
                              false,
                            )
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-600 dark:text-amber-300 text-[14px] font-semibold"
                        >
                          Partial ({currentQuestion.marks / 2}/{currentQuestion.marks})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => recordGrade(0, false)}
                        className="min-h-[44px] px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-600 dark:text-red-300 text-[14px] font-semibold flex items-center gap-1.5"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Missed (0/{currentQuestion.marks})</span>
                      </button>
                    </div>
                  </div>
                )}

                {graded && lastGrade && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-hairline)]">
                    <span
                      className={`text-[15px] font-semibold ${
                        lastGrade.isCorrect ? "text-emerald-500" : "text-amber-500"
                      }`}
                    >
                      Recorded: {lastGrade.score}/{currentQuestion.marks} marks
                    </span>
                    <button
                      type="button"
                      onClick={goNext}
                      className="min-h-[44px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[15px] font-semibold flex items-center gap-2"
                    >
                      <span>{currentIdx + 1 >= quizItems.length ? "Finish Session" : "Next Question"}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </article>
      </div>
    );
  }

  // =========================================================================
  // VIEW 4: CONFIGURABLE QUIZ & CBSE BOARD PAPER BUILDER
  // =========================================================================
  const boardSummary = BOARD_BLUEPRINT_SUMMARIES[effectiveSubject] ?? BOARD_BLUEPRINT_SUMMARIES.science;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
          Practice &amp; CBSE Board Paper Builder
        </h1>
        <p className="text-[16px] text-[var(--text-secondary)] mt-1">
          Build a custom multi-topic quiz, generate an authentic 80-mark CBSE Board Paper from real PYQs, or create fresh AI papers strictly per CBSE guidelines.
        </p>
      </div>

      {/* Mode Switcher: Uploaded PYQ Quiz | Full CBSE PYQ Board Paper (80M) | AI CBSE Generator */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {(
          [
            {
              id: "uploaded" as const,
              title: "Custom PYQ Quiz",
              desc: "Select individual topics into a list and pick exact counts per CBSE question type.",
              icon: FileText,
            },
            {
              id: "board_pyq" as const,
              title: "CBSE PYQ Board Paper (80M)",
              desc: "Build a full 80-mark, 3-hour CBSE Board Paper filled strictly with uploaded PYQs.",
              icon: FileSpreadsheet,
            },
            {
              id: "ai" as const,
              title: "AI CBSE Quiz / Paper",
              desc: "Generate fresh CBSE-guideline questions & papers for your selected topics.",
              icon: Sparkles,
            },
          ] as const
        ).map((m) => {
          const Icon = m.icon;
          const active = source === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSource(m.id);
                setBuilderError(null);
              }}
              className={`p-4 rounded-2xl border text-left transition-colors space-y-1.5 ${
                active
                  ? "bg-indigo-600/15 border-indigo-500 text-[var(--text-primary)] shadow-sm"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-[16px] text-[var(--text-primary)]">
                <Icon className={`w-4 h-4 ${active ? "text-indigo-500" : "text-[var(--text-muted)]"}`} />
                <span>{m.title}</span>
              </div>
              <p className="text-[13px] text-[var(--text-muted)] leading-snug">{m.desc}</p>
            </button>
          );
        })}
      </div>

      {/* Main Builder Panel */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-6">
        {/* Step 1: Subject Selector */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[15px] font-bold text-[var(--text-primary)]">
              1. Choose CBSE Class 10 Subject
            </label>
            <span className="text-[13px] font-medium text-indigo-600 dark:text-indigo-400">
              {allowsAR
                ? "CBSE Pattern: Includes Section A Assertion-Reasoning"
                : `CBSE Pattern: No Assertion-Reasoning in ${formatSubjectLabel(effectiveSubject, profile.mathLevel)}`}
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {activeSubjects.map((sid) => {
              const active = sid === effectiveSubject;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => handleSelectSubject(sid)}
                  className={`min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                      : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {formatSubjectLabel(sid, profile.mathLevel)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Explicit Full Syllabus Toggle OR Pick Individual Topics */}
        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[17px] font-bold text-[var(--text-primary)]">
                2. Syllabus Scope
              </h2>
              <p className="text-[13px] text-[var(--text-muted)] mt-0.5">
                Choose Full Syllabus for a complete exam mix, or pick individual topics into a custom list.
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] gap-1">
              <button
                type="button"
                onClick={() => {
                  setSyllabusScope("full");
                  setSelectedChapterIds([]);
                }}
                className={`min-h-[40px] px-4 rounded-lg text-[14px] font-semibold transition-colors ${
                  syllabusScope === "full"
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Full Syllabus ({allSubjectChapters.length} topics)
              </button>
              <button
                type="button"
                onClick={() => setSyllabusScope("custom")}
                className={`min-h-[40px] px-4 rounded-lg text-[14px] font-semibold transition-colors ${
                  syllabusScope === "custom"
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Pick Specific Topics{selectedChapterIds.length > 0 ? ` (${selectedChapterIds.length})` : ""}
              </button>
            </div>
          </div>

          {syllabusScope === "full" ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[15px] font-bold text-emerald-700 dark:text-emerald-300">
                  Full Syllabus Selected — {formatSubjectLabel(effectiveSubject, profile.mathLevel)}
                </div>
                <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                  Drawing across all{" "}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    {allSubjectChapters.length}
                  </strong>{" "}
                  rationalised CBSE Class 10 chapters &amp; units (excluding deleted NCERT topics).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSyllabusScope("custom")}
                className="min-h-[38px] px-3.5 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-primary)]"
              >
                Pick Specific Chapters Instead
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] text-[var(--text-muted)]">
                  {isLanguage
                    ? "Browse Paragraph, Writing, Grammar, and Literature separately and click any topics to add them to your list."
                    : "Click individual chapters below to add them up into your custom topic list."}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={addAllVisibleTopics}
                    className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-indigo-600 dark:text-indigo-400"
                  >
                    + Add All {isLanguage ? `in ${LANGUAGE_SECTION_UI_LABELS[activeLangTab]}` : "Shown"}
                  </button>
                  {selectedChapterIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedChapterIds([])}
                      className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-muted)] hover:text-red-500"
                    >
                      Clear List
                    </button>
                  )}
                </div>
              </div>

              {/* Language 4-Section Segregation Tabs: Paragraph | Writing | Grammar | Literature */}
              {isLanguage && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LANGUAGE_SECTIONS.map((sec) => {
                    const active = activeLangTab === sec;
                    const secTopics = languageChaptersBySection[sec];
                    const selectedInSec = secTopics.filter((c) => selectedChapterIds.includes(c.id)).length;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setActiveLangTab(sec)}
                        className={`min-h-[44px] px-3.5 rounded-xl border text-[14px] font-semibold flex items-center justify-between gap-2 transition-colors ${
                          active
                            ? "bg-emerald-600 border-emerald-600 text-white shadow-sm"
                            : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <span className="truncate">{LANGUAGE_SECTION_UI_LABELS[sec]}</span>
                        <span
                          className={`font-mono-num text-[12px] px-1.5 py-0.5 rounded-md ${
                            active
                              ? "bg-white/20 text-white"
                              : selectedInSec > 0
                                ? "bg-emerald-500/20 text-emerald-500"
                                : "bg-[var(--bg-surface)] text-[var(--text-muted)]"
                          }`}
                        >
                          {selectedInSec > 0 ? `${selectedInSec}/${secTopics.length}` : secTopics.length}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Optional quick filter for large topic lists */}
              {!isLanguage && allSubjectChapters.length > 10 && (
                <input
                  type="text"
                  value={topicFilterText}
                  onChange={(e) => setTopicFilterText(e.target.value)}
                  placeholder="Filter chapters by name or unit..."
                  className="w-full sm:w-80 min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              )}

              {/* Clickable Individual Topic Picker Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-[260px] overflow-y-auto pr-1">
                {visiblePickerChapters.map((ch) => {
                  const isSelected = selectedChapterIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => toggleTopicSelection(ch.id)}
                      className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-colors ${
                        isSelected
                          ? "bg-indigo-600/15 border-indigo-500 text-[var(--text-primary)]"
                          : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[14px] font-medium leading-snug truncate">{ch.name}</div>
                        {!isLanguage && (
                          <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                            {ch.unit_name}
                          </div>
                        )}
                      </div>
                      <span
                        className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "bg-indigo-600 text-white"
                            : "bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-[var(--text-muted)]"
                        }`}
                      >
                        {isSelected ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Active Selected Topics List */}
              <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-2">
                <div className="text-[12px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Selected Topics List ({selectedChapters.length})
                </div>
                {selectedChapters.length === 0 ? (
                  <p className="text-[14px] text-[var(--text-muted)]">
                    No topics picked yet — click topics above to add them, or switch to Full Syllabus.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {selectedChapters.map((ch) => {
                      const langSec = isLanguage
                        ? inferUnitLanguageSection(ch.subject_id, ch.unit_name)
                        : null;
                      return (
                        <span
                          key={ch.id}
                          className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 rounded-lg bg-indigo-600/15 border border-indigo-500/50 text-[13px] font-medium text-[var(--text-primary)]"
                        >
                          {langSec && (
                            <span className="text-[11px] font-bold text-emerald-500 uppercase">
                              {LANGUAGE_SECTION_UI_LABELS[langSec]}:
                            </span>
                          )}
                          <span className="max-w-[240px] truncate">{ch.name}</span>
                          <button
                            type="button"
                            aria-label={`Remove ${ch.name}`}
                            onClick={() => toggleTopicSelection(ch.id)}
                            className="w-5 h-5 rounded-md hover:bg-indigo-500/30 flex items-center justify-center text-[var(--text-secondary)] hover:text-white"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* AI Generator Extra Options */}
        {source === "ai" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-hairline)]">
            <div>
              <span className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-1.5">
                Paper Structure &amp; Output
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                {(
                  [
                    { id: "quiz", label: "Custom Quiz" },
                    { id: "paper", label: "Custom Paper" },
                    { id: "exact_board", label: "Exact 80M Board" },
                  ] as const
                ).map((opt) => {
                  const active =
                    opt.id === "exact_board"
                      ? aiExactBoardPaper
                      : !aiExactBoardPaper && aiOutputMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        if (opt.id === "exact_board") {
                          setAiExactBoardPaper(true);
                          setAiOutputMode("paper");
                        } else {
                          setAiExactBoardPaper(false);
                          setAiOutputMode(opt.id);
                        }
                      }}
                      className={`min-h-[40px] px-2 rounded-lg text-[13px] font-semibold transition-colors ${
                        active
                          ? "bg-indigo-600 text-white"
                          : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-[14px] font-semibold text-[var(--text-secondary)] mb-1.5">
                CBSE Difficulty Calibration
              </span>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                {(["NCERT Direct", "Board Standard", "High Competency"] as const).map((diff) => (
                  <button
                    key={diff}
                    type="button"
                    onClick={() => setAiDifficulty(diff)}
                    className={`min-h-[40px] px-2 rounded-lg text-[13px] font-semibold transition-colors ${
                      aiDifficulty === diff
                        ? "bg-indigo-600 text-white"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {diff}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SST-ONLY Option: Include NCERT In-Text Definitions & Extra Facts */}
        {isSst && (
          <div className="p-4 rounded-xl bg-indigo-500/8 border border-indigo-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[15px] font-bold text-[var(--text-primary)]">
                Social Science (SST) Option: Include NCERT In-Text Definitions &amp; Extra Facts
              </div>
              <p className="text-[13px] text-[var(--text-secondary)] mt-0.5">
                {sstIncludeInTextFacts
                  ? "Included — questions may test NCERT box definitions, key terms, dates, and extra factual details."
                  : "Excluded — focuses strictly on main-text concepts, cause-effect reasoning, and major board themes."}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSstIncludeInTextFacts(true)}
                className={`min-h-[40px] px-4 rounded-xl border text-[14px] font-semibold transition-colors ${
                  sstIncludeInTextFacts
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                }`}
              >
                Include
              </button>
              <button
                type="button"
                onClick={() => setSstIncludeInTextFacts(false)}
                className={`min-h-[40px] px-4 rounded-xl border text-[14px] font-semibold transition-colors ${
                  !sstIncludeInTextFacts
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                }`}
              >
                Exclude
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Either Exact CBSE 80-Mark Board Paper Blueprint Preview OR Question Type Counts */}
        {source === "board_pyq" || (source === "ai" && aiExactBoardPaper) ? (
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[18px] font-bold text-[var(--text-primary)]">
                  3. Exact Official CBSE Board Paper Structure — {formatSubjectLabel(effectiveSubject, profile.mathLevel)}
                </h2>
                <p className="text-[14px] text-[var(--text-muted)] mt-0.5">{boardSummary.note}</p>
              </div>
              <span className="font-mono-num px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-600 dark:text-emerald-300 text-[14px] font-bold">
                80 Marks · 3 Hours
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {boardSummary.sections.map((s) => (
                <div
                  key={s.label}
                  className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[15px] font-bold text-indigo-600 dark:text-indigo-400">
                      {s.label}
                    </span>
                    <span className="font-mono-num text-[14px] font-bold text-[var(--text-primary)]">
                      {s.marks}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-snug">{s.detail}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[18px] font-bold text-[var(--text-primary)]">
                  3. Choose CBSE Question Types &amp; Exact Counts
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  {source === "ai"
                    ? "Only question formats valid for this subject under CBSE Class 10 guidelines are shown."
                    : loadingFacets
                      ? "Checking available uploaded PYQs for your selected scope..."
                      : "Showing live uploaded PYQ counts for your selected scope (strictly CBSE-valid formats)."}
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    if (source === "uploaded") {
                      setSource("board_pyq");
                    } else {
                      setAiExactBoardPaper(true);
                      setAiOutputMode("paper");
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-lg bg-emerald-600/15 hover:bg-emerald-600/25 border border-emerald-500/45 text-[13px] font-semibold text-emerald-700 dark:text-emerald-300"
                >
                  Exact 80M Board Structure
                </button>
                {(
                  [
                    { id: "quick10", label: "Quick 10-Q Mix" },
                    { id: "subjective", label: "2M / 3M / 5M Drill" },
                    { id: "competency", label: allowsAR ? "Case-Study & Competency" : "Long & Competency" },
                    { id: "miniPaper", label: "20-Q Mini Paper" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPresetBlueprint(preset.id)}
                    className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-secondary)]"
                  >
                    {preset.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCounts({})}
                  className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-muted)]"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {allowedTypes.map((qType) => {
                const qty = Number(counts[qType] ?? 0);
                const avail = availableTypeCounts[qType] ?? 0;
                const unavailableInUploaded = source === "uploaded" && avail === 0;
                return (
                  <div
                    key={qType}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-colors ${
                      qty > 0
                        ? "bg-indigo-600/10 border-indigo-500/60"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)]"
                    } ${unavailableInUploaded ? "opacity-55" : ""}`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
                        {qType}
                      </span>
                      <span className="text-[12px] text-[var(--text-muted)] font-mono-num whitespace-nowrap shrink-0">
                        {MARKS_BY_TYPE[qType]}M each
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12px] text-[var(--text-muted)] font-mono-num">
                        {source === "uploaded" ? `${avail} available` : "AI generated"}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease ${qType}`}
                          disabled={qty <= 0}
                          onClick={() => adjustCount(qType, -1)}
                          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)]"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center font-mono-num text-[15px] font-bold text-[var(--text-primary)]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${qType}`}
                          disabled={unavailableInUploaded}
                          onClick={() => adjustCount(qType, 1)}
                          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] disabled:opacity-40 border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-primary)]"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Export Format Style Selector (SQP vs Official Board Examination) */}
        {(source === "board_pyq" || source === "ai") && (
          <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[15px] font-bold text-[var(--text-primary)]">
                  Paper Download Format (.PDF + Marking Scheme .PDF)
                </h3>
                <p className="text-[13px] text-[var(--text-muted)]">
                  Download directly as an official CBSE SQP or Board Exam booklet PDF with a separate Marking Scheme PDF
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1 gap-1">
                <button
                  type="button"
                  onClick={() => setPaperStyle("sqp")}
                  className={`min-h-[38px] px-3.5 rounded-lg text-[13px] font-semibold transition-colors ${
                    paperStyle === "sqp"
                      ? "bg-indigo-600 text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  Official SQP Format
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaperStyle("board_exam");
                    setBilingualHindi(true);
                    setIncludeVisuallyImpaired(true);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg text-[13px] font-semibold transition-colors ${
                    paperStyle === "board_exam"
                      ? "bg-emerald-600 text-white"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  Board Exam Format (Hindi + VI)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[13px] text-[var(--text-secondary)]">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={bilingualHindi}
                  onChange={(e) => setBilingualHindi(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Include Hindi (Devanagari) questions & section headers</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeVisuallyImpaired}
                  onChange={(e) => setIncludeVisuallyImpaired(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span>Include Visually Impaired candidate alternatives</span>
              </label>
            </div>
          </div>
        )}

        {builderError && (
          <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-600 dark:text-red-400 text-[14px]">
            {builderError}
          </div>
        )}

        {generating && (
          <GenerationLoader
            title={
              source === "ai"
                ? aiExactBoardPaper
                  ? "Generating Exact 80-Mark CBSE Board Paper"
                  : "Generating AI CBSE Practice Set"
                : "Assembling Your CBSE Paper"
            }
            stageLabel={aiProgressLabel || "Structuring board-level questions and step-wise marking scheme..."}
            activeStageIndex={
              !aiProgressLabel
                ? 0
                : aiProgressLabel.toLowerCase().includes("blueprint")
                  ? 0
                  : aiProgressLabel.toLowerCase().includes("completed") || aiProgressLabel.toLowerCase().includes("batch 2")
                    ? 2
                    : aiProgressLabel.toLowerCase().includes("final")
                      ? 3
                      : 1
            }
          />
        )}

        {/* Footer Launch Bar */}
        <div className="pt-4 border-t border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="text-[15px] text-[var(--text-secondary)]">
            {source === "board_pyq" || (source === "ai" && aiExactBoardPaper) ? (
              <>
                Exact Official CBSE Blueprint ·{" "}
                <strong className="font-mono-num text-emerald-600 dark:text-emerald-400">
                  80 Marks · 3 Hours
                </strong>{" "}
                · {syllabusScope === "full" ? "Full Syllabus" : `${selectedChapterIds.length} Selected Topics`}
              </>
            ) : (
              <>
                Selected:{" "}
                <strong className="font-mono-num text-[var(--text-primary)]">
                  {totalSelectedQuestions} questions
                </strong>{" "}
                · Estimated{" "}
                <strong className="font-mono-num text-emerald-600 dark:text-emerald-400">
                  {estimatedTotalMarks} marks
                </strong>{" "}
                · {syllabusScope === "full" ? "Full Syllabus" : `${selectedChapterIds.length} Topics`}
              </>
            )}
          </div>

          <button
            type="button"
            disabled={
              generating ||
              (source !== "board_pyq" && !(source === "ai" && aiExactBoardPaper) && totalSelectedQuestions === 0)
            }
            onClick={() => void startSession()}
            className="min-h-[48px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[16px] font-semibold shadow-lg shadow-indigo-950/30 flex items-center justify-center gap-2 transition-colors"
          >
            {generating ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>
                  {source === "board_pyq"
                    ? "Assembling 80-Mark CBSE PYQ Paper..."
                    : source === "ai"
                      ? aiProgressLabel ||
                        (aiExactBoardPaper
                          ? "Generating Exact 80-Mark AI Board Paper..."
                          : "Generating CBSE Paper with AI...")
                      : "Building Custom PYQ Quiz..."}
                </span>
              </>
            ) : (
              <>
                {source === "ai" ? (
                  <Sparkles className="w-5 h-5" />
                ) : source === "board_pyq" ? (
                  <FileSpreadsheet className="w-5 h-5" />
                ) : (
                  <ArrowRight className="w-5 h-5" />
                )}
                <span>
                  {source === "board_pyq"
                    ? "Generate CBSE PYQ Board Paper"
                    : source === "ai"
                      ? aiExactBoardPaper
                        ? "Generate Exact 80M AI Board Paper"
                        : aiOutputMode === "paper"
                          ? "Generate AI CBSE Paper"
                          : "Generate AI CBSE Quiz"
                      : "Start Custom PYQ Quiz"}
                </span>
              </>
            )}
          </button>
        </div>
      </section>
    </div>
  );
};
