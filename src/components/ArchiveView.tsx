import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCheck2,
  FileText,
  Loader2,
  MessageSquareText,
  Plus,
  Search,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { MathText } from "@/components/MathText";
import { api } from "@/lib/api";
import { getDirectMsPdfUrl, getDirectPaperPdfUrl } from "@/lib/paperPdfUrl";
import {
  formatSubjectLabel,
  getAllowedQuestionTypes,
  inferUnitLanguageSection,
  LANGUAGE_SECTION_UI_LABELS,
  LANGUAGE_SECTIONS,
  LANGUAGE_SUBJECT_IDS,
  QUESTION_TYPES,
  type ArchivePyqItem,
  type ChapterRow,
  type LanguageSectionKey,
  type PaperItem,
  type PaperStatus,
  type PracticeLaunchConfig,
  type QuestionTypeKey,
  type StudentProfile,
  type TutorTriggerContext,
} from "@/types";

interface ArchiveViewProps {
  profile: StudentProfile;
  chapters: ChapterRow[];
  papers: PaperItem[];
  activeSubjects: string[];
  onUpdatePaperStatus: (paperId: string, status: PaperStatus) => Promise<void>;
  onAddPaperTarget: (paper: PaperItem) => Promise<void>;
  onLaunchPractice: (config: PracticeLaunchConfig) => void;
  onAskTutor: (ctx: TutorTriggerContext) => void;
}

type ArchiveTab = "pyqs" | "sqps" | "board" | "ms";
type SolveFilter = "All" | "Not Started" | "Solved";

interface UnifiedMsEntry {
  id: string;
  paperId: string;
  subjectId: string;
  year: string;
  code: string;
  title: string;
  sourceLabel: string;
  notes: string;
  url: string;
  qpSets?: string[];
  fileKind?: "pdf" | "zip";
}

const PAGE_SIZE = 25;

export const ArchiveView: React.FC<ArchiveViewProps> = React.memo(({
  profile,
  chapters,
  papers,
  activeSubjects,
  onUpdatePaperStatus,
  onAddPaperTarget,
  onLaunchPractice,
  onAskTutor,
}) => {
  const [activeTab, setActiveTab] = useState<ArchiveTab>("pyqs");

  // All PYQs state
  const [pyqSubject, setPyqSubject] = useState<string>("all");
  const [pyqSection, setPyqSection] = useState<"" | LanguageSectionKey>("");
  const [pyqChapterId, setPyqChapterId] = useState<string>("");
  const [pyqType, setPyqType] = useState<"" | QuestionTypeKey>("");
  const [pyqSearch, setPyqSearch] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [sstIncludeInTextFacts, setSstIncludeInTextFacts] = useState<boolean>(true);
  const [pyqOffset, setPyqOffset] = useState<number>(0);

  const [pyqLoading, setPyqLoading] = useState<boolean>(true);
  const [pyqError, setPyqError] = useState<string | null>(null);
  const [pyqReloadKey, setPyqReloadKey] = useState<number>(0);
  const [pyqTotalInScope, setPyqTotalInScope] = useState<number>(0);
  const [pyqTotalMatched, setPyqTotalMatched] = useState<number>(0);
  const [pyqSubjectCounts, setPyqSubjectCounts] = useState<Record<string, number>>({});
  const [pyqTypeCounts, setPyqTypeCounts] = useState<Record<string, number>>({});
  const [pyqSectionCounts, setPyqSectionCounts] = useState<Record<string, number>>({});
  const [pyqItems, setPyqItems] = useState<ArchivePyqItem[]>([]);
  const [expandedAnswerIds, setExpandedAnswerIds] = useState<Record<string, boolean>>({});

  // Shared Paper / MS filter states
  const [paperSubject, setPaperSubject] = useState<string>("all");
  const [paperYear, setPaperYear] = useState<string>("all");
  const [paperStatusFilter, setPaperStatusFilter] = useState<SolveFilter>("All");
  const [paperSearch, setPaperSearch] = useState<string>("");
  const [updatingPaperId, setUpdatingPaperId] = useState<string | null>(null);

  // Debounce PYQ search for smooth typing
  useEffect(() => {
    const id = window.setTimeout(() => {
      setDebouncedSearch(pyqSearch.trim());
    }, 200);
    return () => window.clearTimeout(id);
  }, [pyqSearch]);

  const effectivePyqSubject =
    pyqSubject === "all" || activeSubjects.includes(pyqSubject) ? pyqSubject : "all";
  const isLanguagePyq =
    effectivePyqSubject !== "all" && LANGUAGE_SUBJECT_IDS.has(effectivePyqSubject);
  const isSstPyq = effectivePyqSubject === "sst";

  const allowedPyqTypes = useMemo<QuestionTypeKey[]>(() => {
    if (effectivePyqSubject === "all") {
      return [...QUESTION_TYPES];
    }
    return getAllowedQuestionTypes(effectivePyqSubject);
  }, [effectivePyqSubject]);

  const pyqSubjectChapters = useMemo(() => {
    if (effectivePyqSubject === "all") return [];
    return chapters.filter((c) => {
      if (c.subject_id !== effectivePyqSubject) return false;
      if (isLanguagePyq && pyqSection) {
        return inferUnitLanguageSection(c.subject_id, c.unit_name) === pyqSection;
      }
      return true;
    });
  }, [chapters, effectivePyqSubject, isLanguagePyq, pyqSection]);

  // Always load real PYQs on mount and filter change so the page is immediately populated
  useEffect(() => {
    let active = true;
    setPyqLoading(true);
    setPyqError(null);

    api
      .getPyqArchive({
        subjectId: effectivePyqSubject === "all" ? undefined : effectivePyqSubject,
        chapterId: pyqChapterId || undefined,
        languageSection: isLanguagePyq && pyqSection ? pyqSection : undefined,
        questionType: pyqType || undefined,
        search: debouncedSearch || undefined,
        includeInTextFacts: isSstPyq ? sstIncludeInTextFacts : undefined,
        secondLanguage: profile.secondLanguage,
        limit: PAGE_SIZE,
        offset: pyqOffset,
      })
      .then((res) => {
        if (!active) return;
        setPyqTotalInScope(res.totalInScope);
        setPyqTotalMatched(res.total);
        setPyqSubjectCounts(res.subjectCounts);
        setPyqTypeCounts(res.typeCounts);
        setPyqSectionCounts(res.sectionCounts);
        setPyqItems(res.items);
      })
      .catch((err) => {
        if (!active) return;
        setPyqItems([]);
        setPyqError(err instanceof Error ? err.message : "Could not load PYQs right now.");
      })
      .finally(() => {
        if (active) setPyqLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    effectivePyqSubject,
    pyqChapterId,
    isLanguagePyq,
    pyqSection,
    pyqType,
    debouncedSearch,
    isSstPyq,
    sstIncludeInTextFacts,
    pyqOffset,
    pyqReloadKey,
  ]);

  // Split papers cleanly into SQPs, Board Papers, and Unified Marking Schemes (MS)
  const sqpPapers = useMemo(
    () =>
      papers.filter(
        (p) => p.category === "Sample Paper (SQP)" || p.category === "Practice Paper",
      ),
    [papers],
  );

  const boardPapers = useMemo(
    () => papers.filter((p) => p.category === "Board Paper"),
    [papers],
  );

  const unifiedMarkingSchemes = useMemo<UnifiedMsEntry[]>(() => {
    const entries: UnifiedMsEntry[] = [];
    const seenKeys = new Set<string>();

    // First include all standalone Marking Scheme entries
    for (const p of papers) {
      if (p.category === "Marking Scheme") {
        const key = `${p.subjectId}::${p.year}::${p.officialUrl}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          entries.push({
            id: p.id,
            paperId: p.id,
            subjectId: p.subjectId,
            year: p.year,
            code: p.code,
            title: p.title,
            sourceLabel: "Official CBSE Marking Scheme",
            notes: p.notes,
            url: getDirectMsPdfUrl(p) ?? p.officialUrl,
            qpSets: p.qpSets,
            fileKind: p.fileKind,
          });
        }
      }
    }

    // Then include every SQP & Board Paper that carries an official markingSchemeUrl
    for (const p of papers) {
      if (p.category !== "Marking Scheme" && p.markingSchemeUrl) {
        const key = `${p.subjectId}::${p.year}::${p.markingSchemeUrl}`;
        if (!seenKeys.has(key)) {
          seenKeys.add(key);
          const msKind: "pdf" | "zip" = p.markingSchemeUrl.toLowerCase().endsWith(".zip") ? "zip" : "pdf";
          entries.push({
            id: `${p.id}-ms`,
            paperId: p.id,
            subjectId: p.subjectId,
            year: p.year,
            code: p.code,
            title: `${p.title} — Marking Scheme (MS)`,
            sourceLabel: p.category === "Board Paper" ? "Board Paper MS" : "SQP Marking Scheme",
            notes: p.notes,
            url: getDirectMsPdfUrl(p) ?? p.markingSchemeUrl,
            qpSets: p.qpSets,
            fileKind: msKind,
          });
        }
      }
    }

    return entries.sort((a, b) => b.year.localeCompare(a.year));
  }, [papers]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    for (const p of papers) {
      if (p.year) set.add(p.year);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [papers]);

  const filterPapersList = (list: PaperItem[]) => {
    const q = paperSearch.trim().toLowerCase();
    return list.filter((p) => {
      if (paperSubject !== "all" && p.subjectId !== paperSubject) return false;
      if (paperYear !== "all" && p.year !== paperYear) return false;
      const isSolved = p.status === "Solved" || p.status === "Done";
      if (paperStatusFilter === "Solved" && !isSolved) return false;
      if (paperStatusFilter === "Not Started" && isSolved) return false;
      if (
        q &&
        !`${p.title} ${p.year} ${p.code} ${p.notes} ${formatSubjectLabel(p.subjectId, profile.mathLevel)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  };

  const filteredSqps = useMemo(
    () => filterPapersList(sqpPapers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sqpPapers, paperSubject, paperYear, paperStatusFilter, paperSearch, profile.mathLevel],
  );

  const filteredBoardPapers = useMemo(
    () => filterPapersList(boardPapers),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [boardPapers, paperSubject, paperYear, paperStatusFilter, paperSearch, profile.mathLevel],
  );

  const filteredMs = useMemo(() => {
    const q = paperSearch.trim().toLowerCase();
    return unifiedMarkingSchemes.filter((ms) => {
      if (paperSubject !== "all" && ms.subjectId !== paperSubject) return false;
      if (paperYear !== "all" && ms.year !== paperYear) return false;
      if (
        q &&
        !`${ms.title} ${ms.year} ${ms.code} ${ms.notes} ${formatSubjectLabel(ms.subjectId, profile.mathLevel)}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [unifiedMarkingSchemes, paperSubject, paperYear, paperSearch, profile.mathLevel]);

  const sqpSolvedCount = useMemo(
    () => sqpPapers.filter((p) => p.status === "Solved" || p.status === "Done").length,
    [sqpPapers],
  );
  const boardSolvedCount = useMemo(
    () => boardPapers.filter((p) => p.status === "Solved" || p.status === "Done").length,
    [boardPapers],
  );

  const handleStatusToggle = async (paperId: string, status: "Not Started" | "Solved") => {
    setUpdatingPaperId(paperId);
    try {
      await onUpdatePaperStatus(paperId, status);
    } finally {
      setUpdatingPaperId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(pyqTotalMatched / PAGE_SIZE));
  const currentPage = Math.floor(pyqOffset / PAGE_SIZE) + 1;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            PYQs, SQPs &amp; Marking Schemes
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] mt-1">
            Browse every uploaded CBSE Class 10 PYQ, official Sample Question Paper (SQP), Past Board Paper &amp; Marking Scheme (MS) in one place.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onLaunchPractice({
              mode: "board_pyq",
              subjectId: effectivePyqSubject === "all" ? (activeSubjects[1] ?? "math") : effectivePyqSubject,
            })
          }
          className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 self-start sm:self-auto transition-colors"
        >
          <span>Generate 80M PYQ Board Paper</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setActiveTab("pyqs")}
          className={`text-left bg-[var(--bg-surface)] border rounded-2xl p-4 transition-colors ${
            activeTab === "pyqs" ? "border-indigo-500" : "border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Uploaded PYQ Bank</div>
          <div className="font-mono-num text-[26px] font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {pyqTotalInScope.toLocaleString()}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] mt-0.5">Across 5 active subjects</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sqps")}
          className={`text-left bg-[var(--bg-surface)] border rounded-2xl p-4 transition-colors ${
            activeTab === "sqps" ? "border-indigo-500" : "border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Official SQPs</div>
          <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
            {sqpSolvedCount}
            <span className="text-[16px] text-[var(--text-muted)] font-normal"> / {sqpPapers.length}</span>
          </div>
          <div className="text-[12px] text-[var(--text-muted)] mt-0.5">Solved · CBSE Sample Papers</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("board")}
          className={`text-left bg-[var(--bg-surface)] border rounded-2xl p-4 transition-colors ${
            activeTab === "board" ? "border-indigo-500" : "border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Board Papers</div>
          <div className="font-mono-num text-[26px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {boardSolvedCount}
            <span className="text-[16px] text-[var(--text-muted)] font-normal"> / {boardPapers.length}</span>
          </div>
          <div className="text-[12px] text-[var(--text-muted)] mt-0.5">Solved · Past CBSE Boards</div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("ms")}
          className={`text-left bg-[var(--bg-surface)] border rounded-2xl p-4 transition-colors ${
            activeTab === "ms" ? "border-indigo-500" : "border-[var(--border-hairline)] hover:bg-[var(--bg-hover)]"
          }`}
        >
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Marking Schemes (MS)</div>
          <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
            {unifiedMarkingSchemes.length}
          </div>
          <div className="text-[12px] text-[var(--text-muted)] mt-0.5">Official CBSE answer keys</div>
        </button>
      </section>

      {/* 4 Primary View Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {(
          [
            { id: "pyqs", label: `All PYQs (${pyqTotalInScope.toLocaleString()})` },
            { id: "sqps", label: `SQPs (${sqpPapers.length})` },
            { id: "board", label: `Board Papers (${boardPapers.length})` },
            { id: "ms", label: `Marking Schemes (${unifiedMarkingSchemes.length})` },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[46px] px-4 rounded-xl border text-[15px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                active
                  ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: ALL UPLOADED PYQs (IMMEDIATELY BROWSEABLE)                 */}
      {/* ================================================================= */}
      {activeTab === "pyqs" && (
        <div className="space-y-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-4">
            {/* Subject Filter Strip */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => {
                  setPyqSubject("all");
                  setPyqSection("");
                  setPyqChapterId("");
                  setPyqType("");
                  setPyqOffset(0);
                }}
                className={`min-h-[42px] px-3.5 rounded-xl border text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  effectivePyqSubject === "all"
                    ? "bg-indigo-600 border-indigo-600 text-white"
                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                All 5 Subjects ({pyqTotalInScope.toLocaleString()})
              </button>
              {activeSubjects.map((sid) => {
                const active = sid === effectivePyqSubject;
                const count = pyqSubjectCounts[sid];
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
                    className={`min-h-[42px] px-3.5 rounded-xl border text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    {formatSubjectLabel(sid, profile.mathLevel)}
                    {typeof count === "number" ? ` (${count})` : ""}
                  </button>
                );
              })}
            </div>

            {/* Language 4-Section Filter */}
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

            {/* Chapter + Question Type + Search */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <select
                aria-label="Filter PYQs by chapter"
                disabled={effectivePyqSubject === "all"}
                value={pyqChapterId}
                onChange={(e) => {
                  setPyqChapterId(e.target.value);
                  setPyqOffset(0);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] disabled:opacity-60"
              >
                <option value="">
                  {effectivePyqSubject === "all" ? "Pick a subject to filter chapters" : "All Chapters"}
                </option>
                {pyqSubjectChapters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter PYQs by question type"
                value={pyqType}
                onChange={(e) => {
                  setPyqType(e.target.value as "" | QuestionTypeKey);
                  setPyqOffset(0);
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="">All CBSE Question Types</option>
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
                  placeholder="Search topic, formula, or year (e.g. 2024)..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>

            {/* SST In-Text Facts Toggle + Practice Shortcut */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="text-[14px] text-[var(--text-secondary)]">
                Showing{" "}
                <strong className="font-mono-num text-[var(--text-primary)]">
                  {pyqTotalMatched === 0 ? 0 : pyqOffset + 1}–{Math.min(pyqOffset + pyqItems.length, pyqTotalMatched)}
                </strong>{" "}
                of{" "}
                <strong className="font-mono-num text-[var(--text-primary)]">
                  {pyqTotalMatched.toLocaleString()}
                </strong>{" "}
                matching PYQs
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {isSstPyq && (
                  <div className="flex items-center gap-1.5 mr-2">
                    <span className="text-[13px] text-[var(--text-muted)]">In-Text Facts:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSstIncludeInTextFacts(true);
                        setPyqOffset(0);
                      }}
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[12px] font-semibold ${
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
                      className={`min-h-[34px] px-2.5 rounded-lg border text-[12px] font-semibold ${
                        !sstIncludeInTextFacts
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                      }`}
                    >
                      Exclude
                    </button>
                  </div>
                )}

                {(pyqType || pyqChapterId || pyqSearch || pyqSection) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPyqSection("");
                      setPyqChapterId("");
                      setPyqType("");
                      setPyqSearch("");
                      setPyqOffset(0);
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] text-[13px] font-semibold text-[var(--text-secondary)]"
                  >
                    Clear Filters
                  </button>
                )}

                {effectivePyqSubject !== "all" && (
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
                    className="min-h-[38px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-semibold flex items-center gap-1.5"
                  >
                    <span>Practice Filter</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* PYQ List */}
          {pyqLoading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-[var(--text-secondary)]">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-500" />
              <span>Loading CBSE PYQ archive...</span>
            </div>
          ) : pyqError ? (
            <div className="bg-[var(--bg-surface)] border border-red-500/40 rounded-2xl p-6 text-center space-y-3">
              <p className="text-[15px] text-red-600 dark:text-red-400">{pyqError}</p>
              <button
                type="button"
                onClick={() => setPyqReloadKey((k) => k + 1)}
                className="min-h-[40px] px-4 rounded-xl bg-indigo-600 text-white text-[14px] font-semibold"
              >
                Retry
              </button>
            </div>
          ) : pyqItems.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
              No PYQs match the selected filters. Try clearing your search or choosing another question type.
            </div>
          ) : (
            <div className="space-y-3.5">
              {pyqItems.map((item, idx) => {
                const hasAnswer = Boolean(item.answer || (item.markingScheme && item.markingScheme.length > 0));
                const showAnswer = Boolean(expandedAnswerIds[item.id]);
                return (
                  <article
                    key={item.id}
                    className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-mono-num font-bold text-[var(--text-muted)]">
                          #{pyqOffset + idx + 1}
                        </span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {item.questionType} ({item.marks}M)
                        </span>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="font-semibold text-[var(--text-secondary)]">
                          {formatSubjectLabel(item.subjectId, profile.mathLevel)}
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
                        <span className="font-medium text-[var(--text-primary)]">{item.chapterTitle}</span>
                      </div>
                      <span className="font-mono-num text-[var(--text-muted)]">{item.source}</span>
                    </div>

                    {item.passage && (
                      <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)] leading-[1.65]">
                        <MathText text={item.passage} />
                      </div>
                    )}

                    <div className="text-[16px] text-[var(--text-primary)] leading-[1.65]">
                      <MathText text={item.prompt} />
                    </div>

                    {Array.isArray(item.options) && item.options.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {item.options.map((opt, oIdx) => (
                          <div
                            key={oIdx}
                            className="px-3 py-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)]"
                          >
                            <span className="font-mono-num font-bold text-indigo-500 mr-1.5">
                              ({String.fromCharCode(65 + oIdx)})
                            </span>
                            <MathText text={opt} />
                          </div>
                        ))}
                      </div>
                    )}

                    {hasAnswer && showAnswer && (
                      <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/35 space-y-2">
                        <div className="text-[13px] font-bold text-emerald-600 dark:text-emerald-400">
                          CBSE Marking Scheme &amp; Model Answer
                        </div>
                        {item.answer && (
                          <div className="text-[14px] text-[var(--text-primary)] leading-[1.65]">
                            <MathText text={item.answer} />
                          </div>
                        )}
                        {item.markingScheme && item.markingScheme.length > 0 && (
                          <ul className="list-disc pl-5 space-y-1 text-[14px] text-[var(--text-secondary)]">
                            {item.markingScheme.map((step, sIdx) => (
                              <li key={sIdx}>
                                <MathText text={step} />
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex flex-wrap items-center gap-2">
                      {hasAnswer && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAnswerIds((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400 text-[13px] font-semibold flex items-center gap-1.5"
                        >
                          {showAnswer ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                          <span>{showAnswer ? "Hide Answer / MS" : "Show Answer / MS"}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() =>
                          onAskTutor({
                            mode: "pyq_help",
                            subjectId: item.subjectId,
                            chapterId: item.chapterId ?? undefined,
                            label: `${item.questionType} · ${item.chapterTitle}`,
                            initialPrompt: `Solve and explain this CBSE Class 10 ${item.marks}-mark ${item.questionType} (${item.source}) with exact CBSE step-marking points:\n\n${item.prompt}`,
                          })
                        }
                        className="min-h-[38px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold flex items-center gap-1.5"
                      >
                        <MessageSquareText className="w-3.5 h-3.5" />
                        <span>Solve with Study Bot</span>
                      </button>
                    </div>
                  </article>
                );
              })}

              {pyqTotalMatched > PAGE_SIZE && (
                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    disabled={pyqOffset === 0}
                    onClick={() => {
                      setPyqOffset((o) => Math.max(0, o - PAGE_SIZE));
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] disabled:opacity-40 text-[14px] font-semibold"
                  >
                    Previous {PAGE_SIZE}
                  </button>
                  <span className="font-mono-num text-[14px] text-[var(--text-secondary)]">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={pyqOffset + PAGE_SIZE >= pyqTotalMatched}
                    onClick={() => {
                      setPyqOffset((o) => o + PAGE_SIZE);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] disabled:opacity-40 text-[14px] font-semibold"
                  >
                    Next {PAGE_SIZE}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TABS 2 & 3: SQPs AND BOARD PAPERS                                 */}
      {/* ================================================================= */}
      {(activeTab === "sqps" || activeTab === "board") && (
        <div className="space-y-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[19px] font-bold text-[var(--text-primary)]">
                  {activeTab === "sqps"
                    ? "Official CBSE Sample Question Papers (SQPs) & Practice Papers"
                    : "Official CBSE Past Board Question Papers"}
                </h2>
                <p className="text-[14px] text-[var(--text-muted)]">
                  Open official CBSE PDFs, check paired Marking Schemes, add to Today&apos;s Targets, or mark papers Solved.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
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
                aria-label="Filter papers by year"
                value={paperYear}
                onChange={(e) => setPaperYear(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="all">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter papers by solve status"
                value={paperStatusFilter}
                onChange={(e) => setPaperStatusFilter(e.target.value as SolveFilter)}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="All">All Statuses</option>
                <option value="Not Started">Not Started</option>
                <option value="Solved">Solved</option>
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paperSearch}
                  onChange={(e) => setPaperSearch(e.target.value)}
                  placeholder="Search paper title or code..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>
          </section>

          {(() => {
            const list = activeTab === "sqps" ? filteredSqps : filteredBoardPapers;
            if (list.length === 0) {
              return (
                <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
                  No papers match the selected filters.
                </div>
              );
            }
            return (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {list.map((paper) => {
                  const isSolved = paper.status === "Solved" || paper.status === "Done";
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
                            {formatSubjectLabel(paper.subjectId, profile.mathLevel)} · {paper.year}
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
                              Q.P. Sets (PDF):
                            </span>
                            {paper.qpSets.map((setCode) => (
                              <a
                                key={setCode}
                                href={getDirectPaperPdfUrl(paper, setCode)}
                                target="_blank"
                                rel="noreferrer"
                                title={`Open CBSE Q.P. Set ${setCode} PDF directly`}
                                className="font-mono-num text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[var(--bg-inset)] hover:bg-indigo-600 hover:text-white border border-[var(--border-hairline)] hover:border-indigo-500 text-[var(--text-primary)] transition-colors"
                              >
                                {setCode}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="space-y-3 pt-3 border-t border-[var(--border-hairline)]">
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={updatingPaperId === paper.id}
                            onClick={() => void handleStatusToggle(paper.id, "Not Started")}
                            className={`min-h-[38px] px-3.5 rounded-lg border text-[13px] font-semibold transition-colors ${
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
                            onClick={() => void handleStatusToggle(paper.id, "Solved")}
                            className={`min-h-[38px] px-3.5 rounded-lg border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${
                              isSolved
                                ? "bg-emerald-600 border-emerald-600 text-white"
                                : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                            }`}
                          >
                            {isSolved && <Check className="w-3.5 h-3.5" />}
                            <span>Solved</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={getDirectPaperPdfUrl(paper)}
                            target="_blank"
                            rel="noreferrer"
                            className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-semibold flex items-center gap-1.5"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open Paper (PDF)</span>
                          </a>

                          {paper.markingSchemeUrl && (
                            <a
                              href={getDirectMsPdfUrl(paper) ?? paper.markingSchemeUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-emerald-600 dark:text-emerald-400 text-[13px] font-semibold flex items-center gap-1.5"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Open MS (PDF)</span>
                            </a>
                          )}

                          {paper.category === "Board Paper" && (
                            <button
                              type="button"
                              onClick={() =>
                                onLaunchPractice({
                                  mode: "board_pyq",
                                  subjectId: paper.subjectId,
                                })
                              }
                              className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold flex items-center gap-1"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Build PYQ Paper (.PDF)</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => void onAddPaperTarget(paper)}
                            className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[13px] font-semibold flex items-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Add Target</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: ALL OFFICIAL MARKING SCHEMES (MS)                          */}
      {/* ================================================================= */}
      {activeTab === "ms" && (
        <div className="space-y-5">
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-[19px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-emerald-500" />
                  <span>All Official CBSE Marking Schemes (MS)</span>
                </h2>
                <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                  Every official step-marking answer key for SQPs and Past Board Papers across your 5 subjects.
                </p>
              </div>
              <span className="font-mono-num text-[14px] font-semibold text-emerald-600 dark:text-emerald-400">
                {filteredMs.length} Marking Schemes
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                aria-label="Filter marking schemes by subject"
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
                aria-label="Filter marking schemes by year"
                value={paperYear}
                onChange={(e) => setPaperYear(e.target.value)}
                className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
              >
                <option value="all">All Years</option>
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              <div className="relative">
                <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={paperSearch}
                  onChange={(e) => setPaperSearch(e.target.value)}
                  placeholder="Search marking scheme..."
                  className="w-full min-h-[44px] pl-10 pr-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>
          </section>

          {filteredMs.length === 0 ? (
            <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center text-[16px] text-[var(--text-muted)]">
              No marking schemes match the selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredMs.map((ms) => (
                <article
                  key={ms.id}
                  className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[13px]">
                      <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                        {ms.sourceLabel} · {ms.year}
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
                      href={ms.url}
                      target="_blank"
                      rel="noreferrer"
                      className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[13px] font-semibold flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open MS (PDF)</span>
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        onAskTutor({
                          mode: "general",
                          subjectId: ms.subjectId,
                          label: `${ms.title}`,
                          initialPrompt: `Explain the key CBSE step-marking rules and common examiner deductions students should keep in mind for ${ms.title} (${formatSubjectLabel(ms.subjectId, profile.mathLevel)}).`,
                        })
                      }
                      className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-indigo-600 dark:text-indigo-400 text-[13px] font-semibold flex items-center gap-1.5"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>Step-Marking Tips</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
});
