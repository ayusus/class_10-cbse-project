import {
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  FileCheck2,
  FileText,
  Filter,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { MathText } from "@/components/MathText";
import { OFFICIAL_CBSE_LINKS, REFERENCE_SHEETS } from "@/data/referenceSheets";
import { api } from "@/lib/api";
import {
  formatSubjectLabel,
  getAllowedQuestionTypes,
  inferUnitLanguageSection,
  LANGUAGE_SECTION_UI_LABELS,
  LANGUAGE_SECTIONS,
  LANGUAGE_SUBJECT_IDS,
  type ArchivePyqItem,
  type ChapterRow,
  type LanguageSectionKey,
  type PaperCategory,
  type PaperItem,
  type PaperStatus,
  type PracticeLaunchConfig,
  type QuestionTypeKey,
  type StudentProfile,
  type TutorTriggerContext,
} from "@/types";

interface VaultViewProps {
  profile: StudentProfile;
  chapters: ChapterRow[];
  papers: PaperItem[];
  activeSubjects: string[];
  onUpdatePaperStatus: (paperId: string, status: PaperStatus) => Promise<void>;
  onAddPaperTarget: (paper: PaperItem) => Promise<void>;
  onLaunchPractice: (config: PracticeLaunchConfig) => void;
  onAskTutor: (ctx: TutorTriggerContext) => void;
}

type MaterialSubTab = "papers" | "ms" | "pyqs" | "sheets" | "links";

const SOLVABLE_CATEGORIES: Array<"All" | Exclude<PaperCategory, "Marking Scheme">> = [
  "All",
  "Board Paper",
  "Sample Paper (SQP)",
  "Practice Paper",
];

type SolveFilterStatus = "All" | "Not Started" | "Solved";

export const VaultView: React.FC<VaultViewProps> = ({
  profile,
  chapters,
  papers,
  activeSubjects,
  onUpdatePaperStatus,
  onAddPaperTarget,
  onLaunchPractice,
  onAskTutor,
}) => {
  const [subTab, setSubTab] = useState<MaterialSubTab>("papers");

  // Solve-only Papers tab filters (Board Papers, SQPs, Practice Papers — excludes Marking Schemes)
  const [paperSubject, setPaperSubject] = useState<string>("all");
  const [paperCategory, setPaperCategory] =
    useState<"All" | Exclude<PaperCategory, "Marking Scheme">>("All");
  const [paperStatusFilter, setPaperStatusFilter] = useState<SolveFilterStatus>("All");
  const [updatingPaperId, setUpdatingPaperId] = useState<string | null>(null);

  // Marking Schemes (MS) tab filter — kept strictly inside Material
  const [msSubject, setMsSubject] = useState<string>("all");

  // PYQ Explorer tab filters
  const [pyqSubject, setPyqSubject] = useState<string>(activeSubjects[1] ?? activeSubjects[0] ?? "math");
  const [pyqSection, setPyqSection] = useState<"" | LanguageSectionKey>("");
  const [pyqChapterId, setPyqChapterId] = useState<string>("");
  const [pyqType, setPyqType] = useState<"" | QuestionTypeKey>("");
  const [pyqSearch, setPyqSearch] = useState<string>("");
  const [sstIncludeInTextFacts, setSstIncludeInTextFacts] = useState<boolean>(true);
  const [pyqOffset, setPyqOffset] = useState<number>(0);

  const [pyqLoading, setPyqLoading] = useState(false);
  const [pyqTotalInScope, setPyqTotalInScope] = useState(0);
  const [pyqTotalMatched, setPyqTotalMatched] = useState(0);
  const [pyqTypeCounts, setPyqTypeCounts] = useState<Record<string, number>>({});
  const [pyqSectionCounts, setPyqSectionCounts] = useState<Record<string, number>>({});
  const [pyqItems, setPyqItems] = useState<ArchivePyqItem[]>([]);

  // Reference sheets selector
  const [sheetSubject, setSheetSubject] = useState<string>(activeSubjects[1] ?? activeSubjects[0] ?? "math");

  const effectivePyqSubject = activeSubjects.includes(pyqSubject)
    ? pyqSubject
    : (activeSubjects[0] ?? "math");
  const isLanguagePyq = LANGUAGE_SUBJECT_IDS.has(effectivePyqSubject);
  const isSstPyq = effectivePyqSubject === "sst";
  const allowedPyqTypes = useMemo(
    () => getAllowedQuestionTypes(effectivePyqSubject),
    [effectivePyqSubject],
  );

  const pyqSubjectChapters = useMemo(() => {
    return chapters.filter((c) => {
      if (c.subject_id !== effectivePyqSubject) return false;
      if (isLanguagePyq && pyqSection) {
        return inferUnitLanguageSection(c.subject_id, c.unit_name) === pyqSection;
      }
      return true;
    });
  }, [chapters, effectivePyqSubject, isLanguagePyq, pyqSection]);

  const hasNarrowPyqSelection = Boolean(pyqType || pyqChapterId || pyqSearch.trim());

  useEffect(() => {
    if (subTab !== "pyqs") return;
    let active = true;
    setPyqLoading(true);
    api
      .getPyqArchive({
        subjectId: effectivePyqSubject,
        secondLanguage: profile.secondLanguage,
        chapterId: pyqChapterId || undefined,
        languageSection: isLanguagePyq && pyqSection ? pyqSection : undefined,
        questionType: pyqType || undefined,
        search: pyqSearch.trim() || undefined,
        includeInTextFacts: isSstPyq ? sstIncludeInTextFacts : undefined,
        limit: hasNarrowPyqSelection ? 20 : 1,
        offset: hasNarrowPyqSelection ? pyqOffset : 0,
      })
      .then((res) => {
        if (!active) return;
        setPyqTotalInScope(res.totalInScope);
        setPyqTotalMatched(res.total);
        setPyqTypeCounts(res.typeCounts);
        setPyqSectionCounts(res.sectionCounts);
        setPyqItems(hasNarrowPyqSelection ? res.items : []);
      })
      .catch(() => {
        if (active) setPyqItems([]);
      })
      .finally(() => {
        if (active) setPyqLoading(false);
      });
    return () => {
      active = false;
    };
  }, [
    subTab,
    effectivePyqSubject,
    profile.secondLanguage,
    pyqChapterId,
    isLanguagePyq,
    pyqSection,
    pyqType,
    pyqSearch,
    isSstPyq,
    sstIncludeInTextFacts,
    pyqOffset,
    hasNarrowPyqSelection,
  ]);

  // Separate solvable papers from Marking Schemes
  const solvablePapers = useMemo(
    () => papers.filter((p) => p.category !== "Marking Scheme"),
    [papers],
  );

  const markingSchemes = useMemo(
    () => papers.filter((p) => p.category === "Marking Scheme"),
    [papers],
  );

  const filteredSolvablePapers = useMemo(() => {
    return solvablePapers.filter((p) => {
      if (paperSubject !== "all" && p.subjectId !== paperSubject) return false;
      if (paperCategory !== "All" && p.category !== paperCategory) return false;
      const isSolved = p.status === "Solved" || p.status === "Done";
      if (paperStatusFilter === "Solved" && !isSolved) return false;
      if (paperStatusFilter === "Not Started" && isSolved) return false;
      return true;
    });
  }, [solvablePapers, paperSubject, paperCategory, paperStatusFilter]);

  const filteredMarkingSchemes = useMemo(() => {
    return markingSchemes.filter((p) => msSubject === "all" || p.subjectId === msSubject);
  }, [markingSchemes, msSubject]);

  const papersStats = useMemo(() => {
    const solved = solvablePapers.filter((p) => p.status === "Done" || p.status === "Solved").length;
    return { total: solvablePapers.length, solved };
  }, [solvablePapers]);

  const activeReferenceSheet = useMemo(() => {
    const allowedSet = new Set(activeSubjects);
    const matching = REFERENCE_SHEETS.find((s) => s.subjectId === sheetSubject && allowedSet.has(s.subjectId));
    return matching ?? REFERENCE_SHEETS.find((s) => allowedSet.has(s.subjectId)) ?? REFERENCE_SHEETS[0];
  }, [activeSubjects, sheetSubject]);

  const handlePaperStatusClick = async (paperId: string, status: "Not Started" | "Solved") => {
    setUpdatingPaperId(paperId);
    try {
      await onUpdatePaperStatus(paperId, status);
    } finally {
      setUpdatingPaperId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            CBSE Study Material
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] mt-1">
            Official SQPs &amp; Board Papers (Solve Mode), Marking Schemes (MS), Sorted PYQ Explorer &amp; Formula Sheets.
          </p>
        </div>
      </div>

      {/* 5 Material Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "papers", label: `SQPs & Board Papers (${papersStats.solved}/${papersStats.total})` },
            { id: "ms", label: `Marking Schemes (${markingSchemes.length})` },
            { id: "pyqs", label: "PYQ Explorer" },
            { id: "sheets", label: "Formula & Grammar Sheets" },
            { id: "links", label: "Official CBSE Portals" },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`min-h-[46px] px-4 rounded-xl border text-[15px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-950/30"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* SUB-TAB 1: SQPs & BOARD PAPERS — STRICTLY SOLVE MODE ONLY         */}
      {/* ================================================================= */}
      {subTab === "papers" && (
        <div className="space-y-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-bold text-[var(--text-primary)]">
                  CBSE Sample Papers (SQP) &amp; Board Papers (BP) — Solve Mode
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  Track every question paper across your 5 active subjects strictly as{" "}
                  <strong className="text-[var(--text-primary)]">Not Started</strong> or{" "}
                  <strong className="text-emerald-500">Solved</strong>. Official Marking Schemes are in the dedicated{" "}
                  <strong className="text-[var(--text-primary)]">Marking Schemes</strong> tab.
                </p>
              </div>
              <div className="font-mono-num text-[14px] font-semibold text-emerald-600 dark:text-emerald-400">
                {papersStats.solved} Solved · {papersStats.total - papersStats.solved} Remaining
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                aria-label="Filter papers by subject"
                value={paperSubject}
                onChange={(e) => setPaperSubject(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="all">All 5 Active Subjects</option>
                {activeSubjects.map((sid) => (
                  <option key={sid} value={sid}>
                    {formatSubjectLabel(sid, profile.mathLevel)}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter papers by category"
                value={paperCategory}
                onChange={(e) =>
                  setPaperCategory(e.target.value as "All" | Exclude<PaperCategory, "Marking Scheme">)
                }
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                {SOLVABLE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "All" ? "All Paper Types (SQP / BP)" : cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter papers by solve status"
                value={paperStatusFilter}
                onChange={(e) => setPaperStatusFilter(e.target.value as SolveFilterStatus)}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="All">All Statuses</option>
                <option value="Not Started">Not Started</option>
                <option value="Solved">Solved</option>
              </select>
            </div>
          </div>

          {filteredSolvablePapers.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
              No papers match the selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSolvablePapers.map((paper) => {
                const isSolved = paper.status === "Done" || paper.status === "Solved";
                return (
                  <article
                    key={paper.id}
                    className={`bg-[var(--bg-surface)] border rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors ${
                      isSolved ? "border-emerald-500/45" : "border-[var(--border-hairline)]"
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {paper.category} · {paper.year}
                        </span>
                        <span className="font-mono-num text-[var(--text-muted)]">
                          Code {paper.code} · {paper.maxMarks}M · {paper.durationMinutes}m
                        </span>
                      </div>
                      <h3 className="text-[18px] font-bold text-[var(--text-primary)] leading-snug">
                        {paper.title}
                      </h3>
                      <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                        {paper.notes}
                      </p>
                      {paper.qpSets && paper.qpSets.length > 0 && (
                        <div className="pt-1 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
                            Q.P. Sets:
                          </span>
                          {paper.qpSets.map((setCode) => (
                            <span
                              key={setCode}
                              className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                            >
                              {setCode}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
                      {/* Solve-Only Status Toggle: Not Started / Solved */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={updatingPaperId === paper.id}
                          onClick={() => void handlePaperStatusClick(paper.id, "Not Started")}
                          className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold transition-colors ${
                            !isSolved
                              ? "bg-slate-700 border-slate-600 text-white"
                              : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          }`}
                        >
                          Not Started
                        </button>
                        <button
                          type="button"
                          disabled={updatingPaperId === paper.id}
                          onClick={() => void handlePaperStatusClick(paper.id, "Solved")}
                          className={`min-h-[40px] px-3.5 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${
                            isSolved
                              ? "bg-emerald-600 border-emerald-600 text-white"
                              : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                          }`}
                        >
                          {isSolved && <Check className="w-3.5 h-3.5" />}
                          <span>Solved</span>
                        </button>
                      </div>

                      {/* Official Paper Link + Add Solve Target */}
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={paper.officialUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-semibold flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>
                            {paper.fileKind === "zip"
                              ? "Download Board Sets (.ZIP)"
                              : "Open Official Paper (PDF)"}
                          </span>
                        </a>
                        {paper.markingSchemeUrl && (
                          <a
                            href={paper.markingSchemeUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[13px] font-semibold flex items-center gap-1.5"
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-500" />
                            <span>
                              {paper.markingSchemeUrl.toLowerCase().endsWith(".zip")
                                ? "Official MS (.ZIP)"
                                : "Official MS (PDF)"}
                            </span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => void onAddPaperTarget(paper)}
                          className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13px] font-semibold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Solve Target</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 2: OFFICIAL MARKING SCHEMES (MS) — STRICTLY IN MATERIAL   */}
      {/* ================================================================= */}
      {subTab === "ms" && (
        <div className="space-y-5">
          <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-[19px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-emerald-500" />
                <span>Official CBSE Marking Schemes (MS)</span>
              </h2>
              <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                Reference answer keys &amp; official step-marking rubrics — kept strictly in Material for self-checking after solving papers.
              </p>
            </div>
            <select
              aria-label="Filter marking schemes by subject"
              value={msSubject}
              onChange={(e) => setMsSubject(e.target.value)}
              className="sm:w-64 min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
            >
              <option value="all">All 5 Active Subjects</option>
              {activeSubjects.map((sid) => (
                <option key={sid} value={sid}>
                  {formatSubjectLabel(sid, profile.mathLevel)}
                </option>
              ))}
            </select>
          </div>

          {filteredMarkingSchemes.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
              No marking schemes found for the selected subject.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredMarkingSchemes.map((ms) => (
                <article
                  key={ms.id}
                  className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        Marking Scheme · {ms.year}
                      </span>
                      <span className="font-mono-num text-[var(--text-muted)]">
                        {formatSubjectLabel(ms.subjectId, profile.mathLevel)}
                      </span>
                    </div>
                    <h3 className="text-[18px] font-bold text-[var(--text-primary)] leading-snug">
                      {ms.title}
                    </h3>
                    <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                      {ms.notes}
                    </p>
                    {ms.qpSets && ms.qpSets.length > 0 && (
                      <div className="pt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
                          Sets:
                        </span>
                        {ms.qpSets.map((setCode) => (
                          <span
                            key={setCode}
                            className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                          >
                            {setCode}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center gap-2">
                    <a
                      href={ms.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[42px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[14px] font-semibold flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>
                        {ms.fileKind === "zip"
                          ? "Download Official MS (.ZIP)"
                          : "Open Official MS (PDF)"}
                      </span>
                    </a>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 3: SORTED PYQ EXPLORER (BY SUBJECT, SECTION, CHAPTER, TYPE) */}
      {/* ================================================================= */}
      {subTab === "pyqs" && (
        <div className="space-y-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-bold text-[var(--text-primary)]">
                  Uploaded PYQ Bank — Sorted by Subject, Chapter &amp; CBSE Question Type
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  {pyqTotalInScope.toLocaleString()} PYQs indexed across your 5 active subjects. Pick a chapter or CBSE-valid question type below to browse.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onLaunchPractice({
                    mode: "uploaded",
                    subjectId: effectivePyqSubject,
                    chapterId: pyqChapterId || undefined,
                    languageSection: isLanguagePyq && pyqSection ? pyqSection : undefined,
                  })
                }
                className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <span>Build Custom Quiz from Filter</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {/* Subject Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {activeSubjects.map((sid) => {
                const active = sid === effectivePyqSubject;
                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      setPyqSubject(sid);
                      setPyqSection("");
                      setPyqChapterId("");
                      setPyqType("");
                      setPyqOffset(0);
                    }}
                    className={`min-h-[42px] px-4 rounded-xl border text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {formatSubjectLabel(sid, profile.mathLevel)}
                  </button>
                );
              })}
            </div>

            {/* Language 4-Section Filter: Paragraph | Writing | Grammar | Literature */}
            {isLanguagePyq && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setPyqSection("");
                    setPyqChapterId("");
                    setPyqOffset(0);
                  }}
                  className={`min-h-[38px] px-3 rounded-lg border text-[13px] font-semibold ${
                    pyqSection === ""
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                  }`}
                >
                  All Sections
                </button>
                {LANGUAGE_SECTIONS.map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setPyqSection(sec);
                      setPyqChapterId("");
                      setPyqOffset(0);
                    }}
                    className={`min-h-[38px] px-3 rounded-lg border text-[13px] font-semibold ${
                      pyqSection === sec
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {LANGUAGE_SECTION_UI_LABELS[sec]} ({pyqSectionCounts[sec] ?? 0})
                  </button>
                ))}
              </div>
            )}

            {/* Chapter + CBSE-Valid Question Type + Search */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                aria-label="Filter PYQs by chapter"
                value={pyqChapterId}
                onChange={(e) => {
                  setPyqChapterId(e.target.value);
                  setPyqOffset(0);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="">All Chapters</option>
                {pyqSubjectChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter PYQs by CBSE question type"
                value={pyqType}
                onChange={(e) => {
                  setPyqType(e.target.value as "" | QuestionTypeKey);
                  setPyqOffset(0);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="">Choose Question Type...</option>
                {allowedPyqTypes.map((qt) => (
                  <option key={qt} value={qt}>
                    {qt} ({pyqTypeCounts[qt] ?? 0})
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={pyqSearch}
                  onChange={(e) => {
                    setPyqSearch(e.target.value);
                    setPyqOffset(0);
                  }}
                  placeholder="Search keyword or year (e.g. 2025)..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            {/* SST-Only Toggle */}
            {isSstPyq && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[14px]">
                <span className="text-[var(--text-secondary)] font-medium">
                  SST Filter: NCERT In-Text Definitions &amp; Extra Facts
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setSstIncludeInTextFacts(true);
                      setPyqOffset(0);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg border text-[13px] font-semibold ${
                      sstIncludeInTextFacts
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    Include
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSstIncludeInTextFacts(false);
                      setPyqOffset(0);
                    }}
                    className={`min-h-[36px] px-3 rounded-lg border text-[13px] font-semibold ${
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
          </section>

          {/* Question Type Category Picker Cards (strictly CBSE-valid for subject) */}
          {!hasNarrowPyqSelection ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-[16px] font-bold text-[var(--text-primary)]">
                <Filter className="w-4 h-4 text-indigo-500" />
                <span>
                  Pick a CBSE Question Type to Browse ({formatSubjectLabel(effectivePyqSubject, profile.mathLevel)})
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {allowedPyqTypes.map((qt) => {
                  const cnt = pyqTypeCounts[qt] ?? 0;
                  return (
                    <button
                      key={qt}
                      type="button"
                      disabled={cnt === 0}
                      onClick={() => {
                        setPyqType(qt);
                        setPyqOffset(0);
                      }}
                      className="p-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] disabled:opacity-45 border border-[var(--border-hairline)] text-left transition-colors"
                    >
                      <div className="text-[15px] font-bold text-[var(--text-primary)]">{qt}</div>
                      <div className="font-mono-num text-[13px] text-indigo-600 dark:text-indigo-400 mt-1">
                        {cnt} PYQs
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : pyqLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-[var(--text-secondary)]">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
              <span>Loading filtered PYQs...</span>
            </div>
          ) : pyqItems.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
              No PYQs matched this exact filter. Try clearing the question type or chapter filter.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-[var(--text-secondary)]">
                <span>
                  Showing{" "}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    {pyqOffset + 1}–{Math.min(pyqOffset + pyqItems.length, pyqTotalMatched)}
                  </strong>{" "}
                  of{" "}
                  <strong className="font-mono-num text-[var(--text-primary)]">{pyqTotalMatched}</strong>{" "}
                  matching PYQs
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPyqType("");
                    setPyqChapterId("");
                    setPyqSearch("");
                    setPyqOffset(0);
                  }}
                  className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline"
                >
                  Reset Filters
                </button>
              </div>

              <div className="space-y-3">
                {pyqItems.map((item) => (
                  <article
                    key={item.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {item.questionType} ({item.marks}M)
                        </span>
                        {item.languageSection && (
                          <>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                              {LANGUAGE_SECTION_UI_LABELS[item.languageSection]}
                            </span>
                          </>
                        )}
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="font-medium text-[var(--text-primary)]">
                          {item.chapterTitle}
                        </span>
                      </div>
                      <span className="font-mono-num text-[var(--text-muted)]">{item.source}</span>
                    </div>

                    <div className="text-[16px] text-[var(--text-primary)] leading-[1.65]">
                      <MathText text={item.prompt} />
                    </div>

                    {item.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((opt, idx) => (
                          <div
                            key={idx}
                            className="px-3 py-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)]"
                          >
                            <span className="font-mono-num font-bold text-indigo-500 mr-1.5">
                              ({String.fromCharCode(65 + idx)})
                            </span>
                            <MathText text={opt} />
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            mode: "pyq_help",
                            subjectId: item.subjectId,
                            chapterId: item.chapterId ?? undefined,
                            label: `${item.questionType} · ${item.chapterTitle}`,
                            initialPrompt: `Solve and explain this CBSE Class 10 ${item.marks}-mark ${item.questionType} (${item.source}) with CBSE step-marking points:\n\n${item.prompt}`,
                          })
                        }
                        className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold flex items-center gap-1.5"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        <span>Solve with Study Bot</span>
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {pyqTotalMatched > 20 && (
                <div className="flex items-center justify-between pt-2">
                  <button
                    type="button"
                    disabled={pyqOffset === 0}
                    onClick={() => setPyqOffset((o) => Math.max(0, o - 20))}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] disabled:opacity-40 text-[14px] font-semibold"
                  >
                    Previous 20
                  </button>
                  <button
                    type="button"
                    disabled={pyqOffset + 20 >= pyqTotalMatched}
                    onClick={() => setPyqOffset((o) => o + 20)}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] disabled:opacity-40 text-[14px] font-semibold"
                  >
                    Next 20
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 4: QUICK REFERENCE SHEETS                                 */}
      {/* ================================================================= */}
      {subTab === "sheets" && (
        <div className="space-y-5">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {activeSubjects.map((sid) => {
              const active = sid === (activeReferenceSheet?.subjectId ?? sheetSubject);
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => setSheetSubject(sid)}
                  className={`min-h-[44px] px-4 rounded-xl border text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "bg-indigo-600 border-indigo-600 text-white"
                      : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  {formatSubjectLabel(sid, profile.mathLevel)}
                </button>
              );
            })}
          </div>

          {activeReferenceSheet && (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 space-y-6">
              <div>
                <h2 className="text-[22px] font-bold text-[var(--text-primary)]">
                  {activeReferenceSheet.title}
                </h2>
                <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                  {activeReferenceSheet.subtitle}
                </p>
              </div>

              <div className="space-y-5">
                {activeReferenceSheet.blocks.map((block) => (
                  <div key={block.heading} className="space-y-2.5">
                    <h3 className="text-[17px] font-bold text-indigo-600 dark:text-indigo-400">
                      {block.heading}
                    </h3>
                    <div className="divide-y divide-[var(--border-hairline)] border border-[var(--border-hairline)] rounded-xl bg-[var(--bg-inset)]">
                      {block.items.map((item) => (
                        <div key={item.label} className="p-4 flex flex-col sm:flex-row sm:items-baseline gap-2">
                          <span className="sm:w-52 shrink-0 text-[15px] font-semibold text-[var(--text-primary)]">
                            {item.label}
                          </span>
                          <span className="text-[15px] text-[var(--text-secondary)] leading-[1.6]">
                            <MathText text={item.detail} />
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* SUB-TAB 5: OFFICIAL CBSE PORTALS                                  */}
      {/* ================================================================= */}
      {subTab === "links" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {OFFICIAL_CBSE_LINKS.map((link) => (
            <a
              key={link.url}
              href={link.url}
              target="_blank"
              rel="noreferrer"
              className="bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[13px] font-semibold text-indigo-600 dark:text-indigo-400">
                  <span className="flex items-center gap-1.5">
                    <BookOpen className="w-4 h-4" />
                    {link.category}
                  </span>
                  <ExternalLink className="w-4 h-4" />
                </div>
                <h3 className="text-[17px] font-bold text-[var(--text-primary)] leading-snug">
                  {link.title}
                </h3>
                <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
                  {link.description}
                </p>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
};
