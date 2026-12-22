import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  FileText,
  LayoutDashboard,
  MessageSquareText,
  Minus,
  Plus,
  Save,
  Target,
  Timer,
  Trash2,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { MarksAnalyticsPanel } from "@/components/MarksAnalyticsPanel";
import { computeDaysToBoards } from "@/lib/boardDate";
import {
  clampPct2,
  computeMarksAnalytics,
  formatPct,
  loadSchoolExamMarks,
  round2,
  type SchoolExamMarksConfig,
} from "@/lib/marksAnalytics";
import {
  dbToUiConfidence,
  formatSubjectLabel,
  type ChapterRow,
  type OverviewResponse,
  type PaperItem,
  type PracticeLaunchConfig,
  type StudentProfile,
  type StudyTask,
  type TutorTriggerContext,
} from "@/types";

interface TodayViewProps {
  profile: StudentProfile;
  overview: OverviewResponse | null;
  tasks: StudyTask[];
  chapters: ChapterRow[];
  papers: PaperItem[];
  activeSubjects: string[];
  activeTimerTaskId: string | null;
  onStartTaskTimer: (task: StudyTask) => void;
  onAddTask: (input: {
    title: string;
    subjectId: string;
    chapterId: string | null;
    type: string;
    dueDate: string;
    priority: "High" | "Medium";
    durationMinutes?: number;
  }) => Promise<void>;
  onUpdateTaskType: (taskId: string, type: string, completed?: boolean) => Promise<void>;
  onToggleTask: (taskId: string, completed: boolean) => Promise<void>;
  onDeleteTask: (taskId: string) => Promise<void>;
  onSaveSubjectTargets: (subjectTargets: Record<string, number>, targetPercentage?: number) => Promise<void>;
  onLaunchPractice: (config: PracticeLaunchConfig) => void;
  onAskTutor: (ctx: TutorTriggerContext) => void;
  onNotify?: (msg: string) => void;
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function isPaperTask(task: StudyTask): boolean {
  return (
    task.task_type.startsWith("Paper") ||
    /board paper|sqp|sample paper|practice paper/i.test(task.title)
  );
}

function clampPct(val: number): number {
  return clampPct2(val, 90);
}

export const TodayView: React.FC<TodayViewProps> = ({
  profile,
  overview,
  tasks,
  chapters,
  papers,
  activeSubjects,
  activeTimerTaskId,
  onStartTaskTimer,
  onAddTask,
  onUpdateTaskType,
  onToggleTask,
  onDeleteTask,
  onSaveSubjectTargets,
  onLaunchPractice,
  onAskTutor,
  onNotify,
}) => {
  const [subView, setSubView] = useState<"dashboard" | "analytics">("dashboard");
  const [marksConfig, setMarksConfig] = useState<SchoolExamMarksConfig>(() =>
    loadSchoolExamMarks(),
  );

  // Streamlined Target Builder State (Solve-only for Papers, no Marking Schemes)
  const [targetKind, setTargetKind] = useState<"quick" | "chapter" | "paper">("quick");
  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState(activeSubjects[1] ?? activeSubjects[0] ?? "math");
  const [dueDate, setDueDate] = useState(todayIso());
  const [priority, setPriority] = useState<"High" | "Medium">("Medium");
  const [chapterId, setChapterId] = useState<string>("");
  const [selectedPaperId, setSelectedPaperId] = useState<string>("");
  const [adding, setAdding] = useState(false);

  // Per-subject Board Exam Target % state + live Aggregate calculator (supports 2 decimal places)
  const [subjectTargetsDraft, setSubjectTargetsDraft] = useState<Record<string, number>>(() => {
    const initial: Record<string, number> = {};
    for (const sid of activeSubjects) {
      initial[sid] = clampPct(profile.subjectTargets?.[sid] ?? profile.targetPercentage ?? 95);
    }
    return initial;
  });
  const [exactAggregateDraft, setExactAggregateDraft] = useState<string>(() =>
    String(round2(profile.targetPercentage ?? 95)),
  );
  const [savingTargets, setSavingTargets] = useState(false);

  useEffect(() => {
    const next: Record<string, number> = {};
    for (const sid of activeSubjects) {
      next[sid] = clampPct(profile.subjectTargets?.[sid] ?? profile.targetPercentage ?? 95);
    }
    setSubjectTargetsDraft(next);
    setExactAggregateDraft(String(round2(profile.targetPercentage ?? 95)));
  }, [activeSubjects, profile.subjectTargets, profile.targetPercentage]);

  const targetsDirty = useMemo(() => {
    const subjChanged = activeSubjects.some((sid) => {
      const savedVal = clampPct(profile.subjectTargets?.[sid] ?? profile.targetPercentage ?? 95);
      return (subjectTargetsDraft[sid] ?? savedVal) !== savedVal;
    });
    const parsedExact = Number(exactAggregateDraft);
    const aggChanged =
      exactAggregateDraft.trim() !== "" &&
      Number.isFinite(parsedExact) &&
      round2(parsedExact) !== round2(profile.targetPercentage ?? 95);
    return subjChanged || aggChanged;
  }, [activeSubjects, profile.subjectTargets, profile.targetPercentage, subjectTargetsDraft, exactAggregateDraft]);

  const aggregateStats = useMemo(() => {
    const count = activeSubjects.length || 5;
    const totalMarks = round2(
      activeSubjects.reduce(
        (sum, sid) => sum + clampPct(subjectTargetsDraft[sid] ?? profile.targetPercentage ?? 95),
        0,
      ),
    );
    const maxMarks = count * 100;
    const computedAvg = round2(totalMarks / count);
    const parsedExact = Number(exactAggregateDraft);
    const aggregatePct =
      exactAggregateDraft.trim() !== "" && Number.isFinite(parsedExact)
        ? clampPct2(parsedExact, computedAvg)
        : computedAvg;
    return { totalMarks, maxMarks, aggregatePct, computedAvg };
  }, [activeSubjects, subjectTargetsDraft, profile.targetPercentage, exactAggregateDraft]);

  const liveMarksAnalytics = useMemo(
    () =>
      computeMarksAnalytics(
        activeSubjects,
        marksConfig,
        subjectTargetsDraft,
        aggregateStats.aggregatePct,
      ),
    [activeSubjects, marksConfig, subjectTargetsDraft, aggregateStats.aggregatePct],
  );

  const updateSubjectTarget = (sid: string, value: number) => {
    if (!Number.isFinite(value)) return;
    const clamped = clampPct(value);
    setSubjectTargetsDraft((prev) => {
      const next = { ...prev, [sid]: clamped };
      const sum = activeSubjects.reduce((acc, id) => acc + clampPct(next[id] ?? 95), 0);
      setExactAggregateDraft(String(round2(sum / (activeSubjects.length || 5))));
      return next;
    });
  };

  const handleSaveTargets = async (overrideAggregate?: number) => {
    setSavingTargets(true);
    try {
      const payload: Record<string, number> = {};
      for (const sid of activeSubjects) {
        payload[sid] = clampPct(subjectTargetsDraft[sid] ?? 95);
      }
      const nextAgg =
        overrideAggregate !== undefined
          ? clampPct2(overrideAggregate, aggregateStats.aggregatePct)
          : aggregateStats.aggregatePct;
      await onSaveSubjectTargets(payload, nextAgg);
    } finally {
      setSavingTargets(false);
    }
  };

  const handleSaveExactAggregateOnly = async (nextPct: number) => {
    const safe = clampPct2(nextPct, 95);
    setExactAggregateDraft(String(safe));
    await handleSaveTargets(safe);
  };

  const effectiveSubjectId = activeSubjects.includes(subjectId)
    ? subjectId
    : (activeSubjects[0] ?? "math");

  const subjectChapters = useMemo(
    () => chapters.filter((c) => c.subject_id === effectiveSubjectId),
    [chapters, effectiveSubjectId],
  );

  // Strictly exclude Marking Schemes (MS only live in Material) — Solve mode only
  const solvableSubjectPapers = useMemo(
    () =>
      papers.filter(
        (p) => p.subjectId === effectiveSubjectId && p.category !== "Marking Scheme",
      ),
    [papers, effectiveSubjectId],
  );

  // 1-Click Quick Target Presets (Solve-only papers + key chapters — zero MS, zero Read mode)
  const quickTargetPresets = useMemo(() => {
    const presets: Array<{
      label: string;
      subjectId: string;
      chapterId: string | null;
      type: string;
      durationMinutes: number;
    }> = [
      {
        label: "Solve Maths Board Paper 2023",
        subjectId: "math",
        chapterId: null,
        type: "Paper: Solve",
        durationMinutes: 180,
      },
      {
        label: "Solve Science SQP 2025-26",
        subjectId: "science",
        chapterId: null,
        type: "Paper: Solve",
        durationMinutes: 180,
      },
    ];

    const acidCh = chapters.find((c) => c.name.toLowerCase().includes("acids, bases"));
    if (acidCh) {
      presets.push({
        label: acidCh.name,
        subjectId: acidCh.subject_id,
        chapterId: acidCh.id,
        type: "Chapter Target",
        durationMinutes: 45,
      });
    }
    const quadCh = chapters.find((c) => c.name.toLowerCase().includes("quadratic"));
    if (quadCh) {
      presets.push({
        label: quadCh.name,
        subjectId: quadCh.subject_id,
        chapterId: quadCh.id,
        type: "Chapter Target",
        durationMinutes: 45,
      });
    }
    const natCh = chapters.find((c) => c.name.toLowerCase().includes("nationalism in india"));
    if (natCh) {
      presets.push({
        label: natCh.name,
        subjectId: natCh.subject_id,
        chapterId: natCh.id,
        type: "Chapter Target",
        durationMinutes: 45,
      });
    }
    return presets;
  }, [chapters]);

  const today = todayIso();

  const handleQuickPresetAdd = async (preset: (typeof quickTargetPresets)[number]) => {
    setAdding(true);
    try {
      await onAddTask({
        title: preset.label,
        subjectId: preset.subjectId,
        chapterId: preset.chapterId,
        type: preset.type,
        dueDate,
        priority: "Medium",
        durationMinutes: preset.durationMinutes,
      });
    } finally {
      setAdding(false);
    }
  };

  const handleQuickPickChapter = async (cid: string) => {
    setChapterId(cid);
    const ch = subjectChapters.find((c) => c.id === cid);
    if (!ch) return;
    setAdding(true);
    try {
      await onAddTask({
        title: ch.name,
        subjectId: effectiveSubjectId,
        chapterId: ch.id,
        type: "Chapter Target",
        dueDate,
        priority,
        durationMinutes: 45,
      });
      setChapterId("");
    } finally {
      setAdding(false);
    }
  };

  const handleQuickPickPaper = async (pid: string) => {
    setSelectedPaperId(pid);
    const paper = solvableSubjectPapers.find((p) => p.id === pid);
    if (!paper) return;
    setAdding(true);
    try {
      await onAddTask({
        title: `Solve ${paper.title}`,
        subjectId: effectiveSubjectId,
        chapterId: null,
        type: "Paper: Solve",
        dueDate,
        priority: "High",
        durationMinutes: paper.durationMinutes || 180,
      });
      setSelectedPaperId("");
    } finally {
      setAdding(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalTitle = title.trim();
    if (!finalTitle) return;

    setAdding(true);
    try {
      await onAddTask({
        title: finalTitle,
        subjectId: effectiveSubjectId,
        chapterId: null,
        type: /board paper|sqp|sample paper|practice paper/i.test(finalTitle)
          ? "Paper: Solve"
          : "Study Target",
        dueDate,
        priority,
        durationMinutes: /board paper|sqp|sample paper/i.test(finalTitle) ? 180 : 45,
      });
      setTitle("");
    } finally {
      setAdding(false);
    }
  };

  const chaptersStudied = overview?.chapters.completed ?? 0;
  const chaptersTotal = overview?.chapters.total ?? chapters.length;
  const solvablePapersAll = useMemo(
    () => papers.filter((p) => p.category !== "Marking Scheme"),
    [papers],
  );
  const papersSolved =
    overview?.papers?.done ??
    solvablePapersAll.filter((p) => p.status === "Solved" || p.status === "Done").length;
  const papersTotal = overview?.papers?.total ?? solvablePapersAll.length;
  const pyqBankTotal = overview?.questions.total ?? 0;
  const boardCountdown = useMemo(
    () => computeDaysToBoards(profile.firstExamDate),
    [profile.firstExamDate],
  );
  const daysToBoards = boardCountdown.days;
  const projectedScore = overview?.projectedScore ?? 0;
  const topWeak = overview?.topWeakChapters ?? [];

  const openTasks = tasks.filter((t) => !t.completed_at);
  const completedTasks = tasks.filter((t) => Boolean(t.completed_at));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            Good to see you, {profile.displayName}
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] mt-1">
            CBSE Class 10 · {formatSubjectLabel("math", profile.mathLevel)} ·{" "}
            {formatSubjectLabel(profile.secondLanguage, profile.mathLevel)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div
            role="tablist"
            aria-label="Today view mode"
            className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === "dashboard"}
              onClick={() => setSubView("dashboard")}
              className={`min-h-[38px] px-3 rounded-lg text-[13.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                subView === "dashboard"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Dashboard</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === "analytics"}
              onClick={() => setSubView("analytics")}
              className={`min-h-[38px] px-3 rounded-lg text-[13.5px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                subView === "analytics"
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Marks &amp; Analytics</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              onAskTutor({
                mode: "weakness_plan",
                label: "Personalized Study Plan",
                initialPrompt:
                  "Analyze my current CBSE Class 10 progress, subject percentage targets, weak chapters, and PYQ accuracy. Give me a crisp 3-step action plan for today strictly within the CBSE syllabus.",
              })
            }
            className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14.5px] font-semibold shadow-md shadow-indigo-950/30 flex items-center gap-2 whitespace-nowrap transition-colors"
          >
            <MessageSquareText className="w-4 h-4 shrink-0" />
            <span>AI Study Plan</span>
          </button>
        </div>
      </div>

      {subView === "analytics" ? (
        <MarksAnalyticsPanel
          profile={profile}
          activeSubjects={activeSubjects}
          marksConfig={marksConfig}
          subjectTargets={subjectTargetsDraft}
          targetAggregatePct={aggregateStats.aggregatePct}
          onUpdateMarksConfig={setMarksConfig}
          onSaveTargetAggregate={handleSaveExactAggregateOnly}
          onAskTutor={onAskTutor}
          onNotify={onNotify}
        />
      ) : (
      <>

      {/* Top 4 KPI Summary Cards */}
      <section
        aria-label="Board exam readiness summary"
        className="grid grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[14px] font-medium text-[var(--text-muted)]">Days to Boards</div>
          <div className="font-mono-num text-[30px] font-bold text-indigo-600 dark:text-indigo-400 mt-1">
            {daysToBoards}
          </div>
          <div className="text-[13px] text-[var(--text-muted)] mt-0.5">
            {boardCountdown.formattedDate} start
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[14px] font-medium text-[var(--text-muted)]">Chapters Studied</div>
          <div className="font-mono-num text-[30px] font-bold text-[var(--text-primary)] mt-1">
            {chaptersStudied}
            <span className="text-[18px] text-[var(--text-muted)] font-normal"> / {chaptersTotal}</span>
          </div>
          <div className="text-[13px] text-[var(--text-muted)] mt-0.5">
            Across 5 active subjects
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[14px] font-medium text-[var(--text-muted)]">Papers Solved</div>
          <div className="font-mono-num text-[30px] font-bold text-emerald-600 dark:text-emerald-400 mt-1">
            {papersSolved}
            <span className="text-[18px] text-[var(--text-muted)] font-normal"> / {papersTotal}</span>
          </div>
          <div className="text-[13px] text-[var(--text-muted)] mt-0.5">
            {pyqBankTotal.toLocaleString()} uploaded PYQs ready
          </div>
        </div>

        <button
          type="button"
          onClick={() => setSubView("analytics")}
          className="text-left bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)]/40 border border-[var(--border-hairline)] hover:border-indigo-500/50 rounded-2xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-[14px] font-medium text-[var(--text-muted)]">
            <span>Target Aggregate</span>
            <span className="text-[11.5px] font-semibold text-indigo-500 dark:text-indigo-400">
              Marks →
            </span>
          </div>
          <div className="font-mono-num text-[30px] font-bold text-[var(--text-primary)] mt-1">
            {formatPct(aggregateStats.aggregatePct)}
          </div>
          <div className="text-[13px] text-[var(--text-muted)] mt-0.5">
            {liveMarksAnalytics.term1AggregatePct !== null
              ? `T1 ${formatPct(liveMarksAnalytics.term1AggregatePct)} · PT ${liveMarksAnalytics.ptAggregatePct !== null ? formatPct(liveMarksAnalytics.ptAggregatePct) : "—"}`
              : `Projected ${formatPct(projectedScore)} · Add exam marks`}
          </div>
        </button>
      </section>

      {/* Main 2-Column Content Area: Today's Targets (Left) + Board Subject Targets & Weak Chapters (Right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Today's Targets (Simplified & Fast) */}
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[20px] sm:text-[22px] font-bold text-[var(--text-primary)]">
                Today&apos;s Targets
              </h2>
              <p className="text-[14px] text-[var(--text-muted)]">
                {openTasks.length} open · {completedTasks.length} completed
              </p>
            </div>

            {/* Clean 3-tab target helper */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
              {(
                [
                  { id: "quick", label: "Quick Add", icon: Plus },
                  { id: "chapter", label: "Pick Chapter", icon: BookOpen },
                  { id: "paper", label: "Solve Paper", icon: FileText },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = targetKind === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTargetKind(tab.id)}
                    className={`min-h-[38px] px-3 rounded-lg text-[13px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1-Click Quick Target Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-[var(--text-muted)] mr-1">
              1-Click:
            </span>
            {quickTargetPresets.map((preset) => (
              <button
                key={preset.label}
                type="button"
                disabled={adding}
                onClick={() => void handleQuickPresetAdd(preset)}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-indigo-500" />
                <span>{preset.label}</span>
              </button>
            ))}
          </div>

          {/* Effortless Target Input Row */}
          <div className="pb-5 border-b border-[var(--border-hairline)] space-y-3">
            {targetKind === "quick" && (
              <form onSubmit={handleCreateTask} className="space-y-2.5">
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Type a target (e.g. Solve Maths Board Paper 2023, Revise Light)..."
                    maxLength={160}
                    className="flex-1 min-h-[46px] px-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={adding || !title.trim()}
                    className="min-h-[46px] px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[15px] font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Target</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Target subject"
                    value={effectiveSubjectId}
                    onChange={(e) => setSubjectId(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)]"
                  >
                    {activeSubjects.map((sid) => (
                      <option key={sid} value={sid}>
                        {formatSubjectLabel(sid, profile.mathLevel)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Target priority"
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as "High" | "Medium")}
                    className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)]"
                  >
                    <option value="Medium">Normal Priority</option>
                    <option value="High">High Priority</option>
                  </select>
                  <input
                    aria-label="Due date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-primary)] font-mono-num"
                  />
                </div>
              </form>
            )}

            {targetKind === "chapter" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  aria-label="Chapter subject"
                  value={effectiveSubjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setChapterId("");
                  }}
                  className="min-h-[46px] px-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
                >
                  {activeSubjects.map((sid) => (
                    <option key={sid} value={sid}>
                      {formatSubjectLabel(sid, profile.mathLevel)}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Pick chapter to add immediately"
                  disabled={adding}
                  value={chapterId}
                  onChange={(e) => void handleQuickPickChapter(e.target.value)}
                  className="min-h-[46px] px-3.5 rounded-xl bg-[var(--bg-inset)] border border-indigo-500/50 text-[15px] text-[var(--text-primary)]"
                >
                  <option value="">Select chapter to add instantly...</option>
                  {subjectChapters.map((c) => (
                    <option key={c.id} value={c.id}>
                      + {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {targetKind === "paper" && (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    aria-label="Paper subject"
                    value={effectiveSubjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setSelectedPaperId("");
                    }}
                    className="min-h-[46px] px-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[15px] text-[var(--text-primary)]"
                  >
                    {activeSubjects.map((sid) => (
                      <option key={sid} value={sid}>
                        {formatSubjectLabel(sid, profile.mathLevel)}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Pick SQP or Board Paper to solve"
                    disabled={adding}
                    value={selectedPaperId}
                    onChange={(e) => void handleQuickPickPaper(e.target.value)}
                    className="min-h-[46px] px-3.5 rounded-xl bg-[var(--bg-inset)] border border-indigo-500/50 text-[15px] text-[var(--text-primary)]"
                  >
                    <option value="">Select SQP / Board Paper to Solve...</option>
                    {solvableSubjectPapers.map((p) => (
                      <option key={p.id} value={p.id}>
                        Solve: {p.title}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[13px] text-[var(--text-muted)]">
                  Papers are added strictly in <strong className="text-[var(--text-secondary)]">Solve mode</strong>. Official Marking Schemes are kept inside the <strong className="text-[var(--text-secondary)]">Material</strong> tab.
                </p>
              </div>
            )}
          </div>

          {/* Target List */}
          {tasks.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-[17px] font-medium text-[var(--text-secondary)]">
                No study targets scheduled yet.
              </p>
              <p className="text-[15px] text-[var(--text-muted)]">
                Tap any 1-click preset above or type a target to get started.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--border-hairline)]">
              {tasks.map((task) => {
                const isDone = Boolean(task.completed_at);
                const isOverdue = !isDone && task.due_date < today;
                const isRunningThis = activeTimerTaskId === task.id;
                const paperTarget = isPaperTask(task);

                return (
                  <li
                    key={task.id}
                    className={`py-3.5 flex flex-col gap-3 ${isDone ? "opacity-65" : ""}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <button
                          type="button"
                          aria-label={isDone ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" done`}
                          onClick={() => onToggleTask(task.id, !isDone)}
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                            isDone
                              ? "bg-emerald-500/15 border-emerald-500 text-emerald-500"
                              : "bg-[var(--bg-inset)] border-[var(--border-hairline)] hover:border-indigo-500 text-transparent"
                          }`}
                        >
                          <Check className="w-5 h-5" />
                        </button>

                        <div className="min-w-0 pt-0.5">
                          <div
                            className={`text-[17px] font-medium leading-snug ${
                              isDone ? "line-through text-[var(--text-muted)]" : "text-[var(--text-primary)]"
                            }`}
                          >
                            {task.title}
                          </div>
                          <div className="text-[14px] text-[var(--text-secondary)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            <span>{formatSubjectLabel(task.subject_id, profile.mathLevel)}</span>
                            <span className="text-[var(--text-muted)]">·</span>
                            <span
                              className={`font-mono-num ${
                                isOverdue
                                  ? "text-red-500 font-semibold"
                                  : "text-[var(--text-muted)]"
                              }`}
                            >
                              {isOverdue
                                ? `Overdue (${task.due_date})`
                                : task.due_date === today
                                  ? "Due Today"
                                  : task.due_date}
                            </span>
                            {paperTarget && (
                              <>
                                <span className="text-[var(--text-muted)]">·</span>
                                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                  {isDone ? "Solved" : "Solve Mode"}
                                </span>
                              </>
                            )}
                            {task.chapter_name && (
                              <>
                                <span className="text-[var(--text-muted)]">·</span>
                                <span className="text-[var(--text-muted)] truncate max-w-[200px]">
                                  {task.chapter_name}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pl-14 sm:pl-0 shrink-0">
                        {!isDone && (
                          <button
                            type="button"
                            onClick={() => onStartTaskTimer(task)}
                            className={`min-h-[44px] px-3.5 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                              isRunningThis
                                ? "bg-indigo-500/15 border-indigo-500 text-indigo-600 dark:text-indigo-300"
                                : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                            }`}
                          >
                            <Timer className="w-4 h-4" />
                            <span>{isRunningThis ? "Running" : "Start Timer"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete target ${task.title}`}
                          onClick={() => onDeleteTask(task.id)}
                          className="w-11 h-11 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] hover:border-red-500/60 text-[var(--text-muted)] hover:text-red-500 flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Solve-Only Status Toggle for Paper Targets */}
                    {paperTarget && (
                      <div className="pl-14 flex flex-wrap items-center gap-2">
                        <span className="text-[12px] font-semibold text-[var(--text-muted)]">
                          Paper Status:
                        </span>
                        <button
                          type="button"
                          onClick={() => void onUpdateTaskType(task.id, "Paper: Solve", false)}
                          className={`min-h-[34px] px-3 rounded-lg border text-[12px] font-semibold transition-colors ${
                            !isDone
                              ? "bg-indigo-600/15 border-indigo-500 text-indigo-600 dark:text-indigo-300"
                              : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          To Solve
                        </button>
                        <button
                          type="button"
                          onClick={() => void onUpdateTaskType(task.id, "Paper: Solved", true)}
                          className={`min-h-[34px] px-3 rounded-lg border text-[12px] font-semibold transition-colors ${
                            isDone
                              ? "bg-emerald-500/15 border-emerald-500 text-emerald-600 dark:text-emerald-300"
                              : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          Solved
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* RIGHT COLUMN: Board Exam Subject Targets + Aggregate Calculator & Top 3 Weak Chapters */}
        <div className="xl:col-span-5 space-y-6">
          {/* Board Exam Percentage Targets & Live Aggregate Calculator */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-[20px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                  <Target className="w-5 h-5 text-indigo-500 shrink-0" />
                  <span>Board Exam Percentage Targets</span>
                </h2>
                <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                  Set your goal % for each Class 10 board paper to calculate your aggregate
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-mono-num text-[26px] font-bold text-emerald-600 dark:text-emerald-400 leading-none">
                  {formatPct(aggregateStats.aggregatePct)}
                </div>
                <div className="font-mono-num text-[12px] text-[var(--text-muted)] mt-1">
                  {aggregateStats.totalMarks.toFixed(2).replace(/\.?0+$/, "")} / {aggregateStats.maxMarks}
                </div>
              </div>
            </div>

            {/* Direct Exact Target Aggregate Input (up to 2 decimal places) */}
            <div className="p-3 rounded-xl bg-[var(--bg-inset)] border border-indigo-500/35 flex items-center justify-between gap-3">
              <div>
                <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                  Exact Target Aggregate %
                </div>
                <div className="text-[11.5px] text-[var(--text-muted)]">
                  Enter up to 2 decimals (e.g. 95.75%)
                </div>
              </div>
              <div className="relative flex items-center shrink-0">
                <input
                  type="number"
                  step="0.01"
                  inputMode="decimal"
                  aria-label="Exact Target Aggregate Percentage"
                  min={1}
                  max={100}
                  value={exactAggregateDraft}
                  onChange={(e) => setExactAggregateDraft(e.target.value)}
                  className="w-24 h-9 px-2 pr-6 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center font-mono-num text-[15px] font-bold text-emerald-600 dark:text-emerald-400 focus:border-indigo-500"
                />
                <span className="pointer-events-none absolute right-2 text-[12px] font-mono-num text-[var(--text-muted)]">
                  %
                </span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              {activeSubjects.map((sid) => {
                const val = clampPct(subjectTargetsDraft[sid] ?? profile.targetPercentage ?? 95);
                return (
                  <div
                    key={sid}
                    className="p-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-semibold text-[var(--text-primary)] truncate">
                        {formatSubjectLabel(sid, profile.mathLevel)}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease target for ${sid}`}
                          onClick={() => updateSubjectTarget(sid, val - 1)}
                          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <div className="relative flex items-center">
                          <input
                            type="number"
                            step="0.01"
                            inputMode="decimal"
                            aria-label={`Target percentage for ${formatSubjectLabel(sid, profile.mathLevel)}`}
                            min={1}
                            max={100}
                            value={val}
                            onChange={(e) => updateSubjectTarget(sid, Number(e.target.value))}
                            className="w-[78px] h-9 px-2 pr-5 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center font-mono-num text-[14.5px] font-bold text-[var(--text-primary)] focus:border-indigo-500"
                          />
                          <span className="pointer-events-none absolute right-2 text-[12px] font-mono-num text-[var(--text-muted)]">
                            %
                          </span>
                        </div>
                        <button
                          type="button"
                          aria-label={`Increase target for ${sid}`}
                          onClick={() => updateSubjectTarget(sid, val + 1)}
                          className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface)] overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 transition-all duration-200"
                        style={{ width: `${val}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSubView("analytics")}
                className="text-[13px] font-semibold text-indigo-500 dark:text-indigo-400 hover:underline"
              >
                Enter Periodic &amp; Term 1 Marks →
              </button>
              <button
                type="button"
                disabled={savingTargets || !targetsDirty}
                onClick={() => void handleSaveTargets()}
                className="min-h-[42px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-45 text-white text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>{savingTargets ? "Saving..." : targetsDirty ? "Save Targets" : "Saved"}</span>
              </button>
            </div>
          </section>

          {/* Top 3 Weak Chapters to Fix Next */}
          <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-[20px] font-bold text-[var(--text-primary)]">
                Top 3 Weak Chapters to Fix Next
              </h2>
              <p className="text-[14px] text-[var(--text-muted)] mt-0.5">
                Auto-ranked by CBSE marks weightage &amp; quiz accuracy
              </p>
            </div>

            {topWeak.length === 0 ? (
              <p className="text-[15px] text-[var(--text-muted)] py-4">
                Solve a custom PYQ quiz in Practice to auto-rank your weakest chapters here.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {topWeak.map((item) => {
                  const uiConf = dbToUiConfidence(item.confidence);
                  const confColor =
                    uiConf === "Weak"
                      ? "text-red-500"
                      : uiConf === "Strong"
                        ? "text-emerald-500"
                        : "text-amber-500";
                  return (
                    <div key={item.chapter_id} className="py-4 first:pt-1 last:pb-0 space-y-3">
                      <div>
                        <div className="text-[17px] font-semibold text-[var(--text-primary)] leading-snug">
                          {item.name}
                        </div>
                        <div className="text-[14px] text-[var(--text-secondary)] mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>{formatSubjectLabel(item.subject_id, profile.mathLevel)}</span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className="font-mono-num text-[var(--text-muted)]">
                            {item.unit_marks}M unit
                          </span>
                          <span className="text-[var(--text-muted)]">·</span>
                          <span className={`font-semibold ${confColor}`}>
                            {uiConf}
                            {item.accuracy !== null ? ` (${item.accuracy}%)` : ""}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onLaunchPractice({
                              mode: "uploaded",
                              subjectId: item.subject_id,
                              chapterId: item.chapter_id,
                              autoStart: false,
                            })
                          }
                          className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14px] font-semibold flex items-center gap-1.5 transition-colors"
                        >
                          <span>Build Chapter Quiz</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutor({
                              mode: "explain_chapter",
                              subjectId: item.subject_id,
                              chapterId: item.chapter_id,
                              label: item.name,
                              initialPrompt: `Explain the highest-weightage CBSE board concepts and most common PYQ mistakes in "${item.name}" strictly per the NCERT rationalised syllabus.`,
                            })
                          }
                          className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[14px] font-semibold whitespace-nowrap transition-colors"
                        >
                          Explain Chapter
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
      </>
      )}
    </div>
  );
};
