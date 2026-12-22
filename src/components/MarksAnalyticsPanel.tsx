import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  MessageSquareText,
  Minus,
  RotateCcw,
  Save,
  Target,
  TrendingUp,
} from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import {
  clampPct2,
  computeMarksAnalytics,
  createDefaultSchoolMarks,
  emptySubjectEntry,
  formatPct,
  parseDecimalInput,
  saveSchoolExamMarks,
  type SchoolExamMarksConfig,
  type SubjectExamEntry,
} from "@/lib/marksAnalytics";
import { formatSubjectLabel, type StudentProfile, type TutorTriggerContext } from "@/types";

interface MarksAnalyticsPanelProps {
  profile: StudentProfile;
  activeSubjects: string[];
  marksConfig: SchoolExamMarksConfig;
  subjectTargets: Record<string, number>;
  targetAggregatePct: number;
  onUpdateMarksConfig: (next: SchoolExamMarksConfig) => void;
  onSaveTargetAggregate: (nextPct: number) => Promise<void>;
  onAskTutor: (ctx: TutorTriggerContext) => void;
  onNotify?: (msg: string) => void;
}

type ScoreField = keyof SubjectExamEntry;

const EXAM_COLS: Array<{ key: ScoreField; label: string; shortLabel: string }> = [
  { key: "pt1", label: "Periodic Test 1", shortLabel: "PT-1" },
  { key: "pt2", label: "Periodic Test 2", shortLabel: "PT-2" },
  { key: "pt3", label: "Periodic Test 3", shortLabel: "PT-3" },
  { key: "term1", label: "Term 1 / Half-Yearly", shortLabel: "Term 1" },
];

export const MarksAnalyticsPanel: React.FC<MarksAnalyticsPanelProps> = React.memo(({
  profile,
  activeSubjects,
  marksConfig,
  subjectTargets,
  targetAggregatePct,
  onUpdateMarksConfig,
  onSaveTargetAggregate,
  onAskTutor,
  onNotify,
}) => {
  const [draft, setDraft] = useState<SchoolExamMarksConfig>(marksConfig);
  const [targetInput, setTargetInput] = useState<string>(formatPct(targetAggregatePct).replace("%", ""));
  const [savingTarget, setSavingTarget] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    setDraft(marksConfig);
  }, [marksConfig]);

  useEffect(() => {
    setTargetInput(String(targetAggregatePct));
  }, [targetAggregatePct]);

  const analytics = useMemo(
    () => computeMarksAnalytics(activeSubjects, draft, subjectTargets, targetAggregatePct),
    [activeSubjects, draft, subjectTargets, targetAggregatePct],
  );

  const isDirty = useMemo(
    () => JSON.stringify(draft.subjects) !== JSON.stringify(marksConfig.subjects) ||
          JSON.stringify(draft.maxMarks) !== JSON.stringify(marksConfig.maxMarks),
    [draft, marksConfig],
  );

  const updateMaxMark = (field: ScoreField, raw: string) => {
    const parsed = parseDecimalInput(raw);
    const nextMax = parsed === null ? 40 : Math.min(200, Math.max(5, parsed));
    setDraft((prev) => ({
      ...prev,
      maxMarks: {
        ...prev.maxMarks,
        [field]: nextMax,
      },
    }));
  };

  const updateScore = (sid: string, field: ScoreField, raw: string) => {
    const maxVal = draft.maxMarks[field];
    let nextVal: number | null = null;
    if (raw.trim() !== "") {
      const parsed = parseDecimalInput(raw);
      if (parsed === null) return;
      nextVal = Math.max(0, Math.min(maxVal, parsed));
    }
    setDraft((prev) => {
      const current = prev.subjects[sid] ?? emptySubjectEntry();
      return {
        ...prev,
        subjects: {
          ...prev.subjects,
          [sid]: {
            ...current,
            [field]: nextVal,
          },
        },
      };
    });
  };

  const handleSaveMarks = () => {
    const saved = saveSchoolExamMarks(draft);
    onUpdateMarksConfig(saved);
    onNotify?.("Periodic Test & Term 1 marks saved for analytics.");
  };

  const handleClearMarks = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    const cleared = saveSchoolExamMarks(createDefaultSchoolMarks());
    setDraft(cleared);
    onUpdateMarksConfig(cleared);
    setConfirmClear(false);
    onNotify?.("Cleared saved Periodic & Term 1 marks.");
  };

  const handleApplyExactTarget = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseDecimalInput(targetInput);
    if (parsed === null) return;
    const clamped = clampPct2(parsed, targetAggregatePct);
    setTargetInput(String(clamped));
    setSavingTarget(true);
    try {
      await onSaveTargetAggregate(clamped);
    } finally {
      setSavingTarget(false);
    }
  };

  const handleAskTutorFromMarks = () => {
    const lines = analytics.subjects.map((s) => {
      const name = formatSubjectLabel(s.subjectId, profile.mathLevel);
      const pt = s.ptAvgPct !== null ? formatPct(s.ptAvgPct, 2) : "—";
      const t1 = s.term1Pct !== null ? formatPct(s.term1Pct, 2) : "—";
      const gap = s.gapToTarget !== null ? formatPct(s.gapToTarget, 2) : "—";
      const req = s.requiredTheoryOutOf80 !== null ? `${s.requiredTheoryOutOf80}/80` : "—";
      return `• ${name}: PT Avg ${pt}, Term 1 ${t1}, Target ${formatPct(s.targetPct, 2)}, Gap ${gap}, Needed in Board Theory ~${req}`;
    });
    onAskTutor({
      mode: "weakness_plan",
      label: "Periodic & Term 1 Marks Plan",
      initialPrompt: `Here are my CBSE Class 10 school exam marks and exact target aggregate (${formatPct(analytics.targetAggregatePct, 2)}):\n\n${lines.join("\n")}\n\nAnalyze my PT-to-Term-1 trend, highlight the 2 highest-impact subjects to close the gap fastest, and give me a practical weekly recovery plan.`,
    });
  };

  const strongestLabel = analytics.strongestSubjectId
    ? formatSubjectLabel(analytics.strongestSubjectId, profile.mathLevel)
    : "—";
  const biggestGapLabel = analytics.biggestGapSubjectId
    ? formatSubjectLabel(analytics.biggestGapSubjectId, profile.mathLevel)
    : "—";

  return (
    <div className="space-y-6">
      {/* Executive 4 KPI Strip */}
      <section
        aria-label="School exam performance summary"
        className="grid grid-cols-2 xl:grid-cols-4 gap-4"
      >
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Periodic Test Avg</div>
          <div className="font-mono-num text-[28px] font-bold text-indigo-500 dark:text-indigo-400 mt-1">
            {analytics.ptAggregatePct !== null ? formatPct(analytics.ptAggregatePct, 2) : "—"}
          </div>
          <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {analytics.ptEnteredSubjects} / {activeSubjects.length} subjects entered
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Term 1 Aggregate</div>
          <div className="font-mono-num text-[28px] font-bold text-[var(--text-primary)] mt-1 flex items-center gap-2">
            <span>
              {analytics.term1AggregatePct !== null ? formatPct(analytics.term1AggregatePct, 2) : "—"}
            </span>
          </div>
          <div className="text-[12.5px] mt-0.5 flex items-center gap-1">
            {analytics.aggregateTrendDelta !== null ? (
              <span
                className={`font-mono-num font-semibold flex items-center gap-0.5 ${
                  analytics.aggregateTrendDelta > 0
                    ? "text-emerald-500"
                    : analytics.aggregateTrendDelta < 0
                      ? "text-rose-500"
                      : "text-[var(--text-muted)]"
                }`}
              >
                {analytics.aggregateTrendDelta > 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : analytics.aggregateTrendDelta < 0 ? (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                ) : (
                  <Minus className="w-3.5 h-3.5" />
                )}
                {analytics.aggregateTrendDelta > 0 ? "+" : ""}
                {formatPct(analytics.aggregateTrendDelta, 2)} vs PT avg
              </span>
            ) : (
              <span className="text-[var(--text-muted)]">
                {analytics.term1EnteredSubjects} / {activeSubjects.length} subjects entered
              </span>
            )}
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Target Aggregate</div>
          <form onSubmit={handleApplyExactTarget} className="mt-1 flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                type="number"
                step="0.01"
                inputMode="decimal"
                min={1}
                max={100}
                aria-label="Exact target aggregate percentage"
                value={targetInput}
                onChange={(e) => setTargetInput(e.target.value)}
                className="w-full h-10 px-2.5 pr-6 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] font-mono-num text-[20px] font-bold text-[var(--text-primary)] focus:border-indigo-500"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[13px] font-mono-num text-[var(--text-muted)]">
                %
              </span>
            </div>
            <button
              type="submit"
              disabled={savingTarget}
              className="h-10 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[13px] font-semibold shrink-0 transition-colors"
            >
              {savingTarget ? "..." : "Set"}
            </button>
          </form>
          <div className="text-[12px] text-[var(--text-muted)] mt-1">
            Supports 2 decimals (e.g. 95.75%)
          </div>
        </div>

        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5">
          <div className="text-[13px] font-medium text-[var(--text-muted)]">Gap vs Target</div>
          <div
            className={`font-mono-num text-[28px] font-bold mt-1 ${
              analytics.aggregateGap === null
                ? "text-[var(--text-muted)]"
                : analytics.aggregateGap <= 0
                  ? "text-emerald-500"
                  : analytics.aggregateGap <= 5
                    ? "text-amber-500"
                    : "text-rose-500"
            }`}
          >
            {analytics.aggregateGap === null
              ? "—"
              : analytics.aggregateGap <= 0
                ? "On Track"
                : `-${formatPct(analytics.aggregateGap, 2)}`}
          </div>
          <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
            {analytics.currentAggregatePct !== null
              ? `Current est. ${formatPct(analytics.currentAggregatePct, 2)} (30% PT · 70% T1)`
              : "Enter marks below to calculate"}
          </div>
        </div>
      </section>

      {/* Periodic & Term 1 Marks Input Matrix */}
      <section className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden">
        <div className="p-5 sm:px-6 border-b border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-bold text-[var(--text-primary)] flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-indigo-500 shrink-0" />
              <span>Periodic Tests &amp; Term 1 Marks</span>
            </h2>
            <p className="text-[13.5px] text-[var(--text-muted)] mt-0.5">
              Enter your scores (decimals allowed) and adjust maximum marks per exam. Analytics update live as you type.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleClearMarks}
              className={`min-h-[40px] px-3.5 rounded-xl border text-[13px] font-semibold flex items-center gap-1.5 transition-colors ${
                confirmClear
                  ? "bg-rose-600 border-rose-600 text-white"
                  : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{confirmClear ? "Click again to clear" : "Clear"}</span>
            </button>
            <button
              type="button"
              onClick={handleSaveMarks}
              className="min-h-[40px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13.5px] font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{isDirty ? "Save Marks" : "Saved"}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                <th className="py-3 px-5">Subject</th>
                {EXAM_COLS.map((col) => (
                  <th key={col.key} className="py-3 px-3 text-center">
                    <div>{col.shortLabel}</div>
                    <div className="mt-1 flex items-center justify-center gap-1 normal-case font-normal">
                      <span className="text-[11px]">Max:</span>
                      <input
                        type="number"
                        min={5}
                        max={200}
                        step="1"
                        aria-label={`Maximum marks for ${col.label}`}
                        value={draft.maxMarks[col.key]}
                        onChange={(e) => updateMaxMark(col.key, e.target.value)}
                        className="w-12 h-6 px-1 rounded bg-[var(--bg-surface)] border border-[var(--border-hairline)] text-center font-mono-num text-[11.5px] font-semibold text-[var(--text-primary)]"
                      />
                    </div>
                  </th>
                ))}
                <th className="py-3 px-3 text-right">PT Avg %</th>
                <th className="py-3 px-3 text-right">Term 1 %</th>
                <th className="py-3 px-3 text-right">Trend</th>
                <th className="py-3 px-5 text-right">Need /80</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-hairline)]">
              {analytics.subjects.map((row) => {
                const entry = draft.subjects[row.subjectId] ?? emptySubjectEntry();
                return (
                  <tr key={row.subjectId} className="hover:bg-[var(--bg-hover)]/40 transition-colors">
                    <td className="py-3.5 px-5">
                      <div className="text-[14.5px] font-bold text-[var(--text-primary)]">
                        {formatSubjectLabel(row.subjectId, profile.mathLevel)}
                      </div>
                      <div className="text-[12px] font-mono-num text-[var(--text-muted)]">
                        Target: {formatPct(row.targetPct, 2)}
                      </div>
                    </td>

                    {EXAM_COLS.map((col) => (
                      <td key={col.key} className="py-3 px-2 text-center">
                        <input
                          type="number"
                          step="0.01"
                          inputMode="decimal"
                          min={0}
                          max={draft.maxMarks[col.key]}
                          placeholder="—"
                          aria-label={`${formatSubjectLabel(row.subjectId, profile.mathLevel)} ${col.label}`}
                          value={entry[col.key] === null ? "" : entry[col.key]!}
                          onChange={(e) => updateScore(row.subjectId, col.key, e.target.value)}
                          className="w-[74px] h-9 px-2 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-center font-mono-num text-[14px] font-semibold text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-indigo-500"
                        />
                      </td>
                    ))}

                    <td className="py-3.5 px-3 text-right font-mono-num text-[14px] font-semibold text-indigo-500 dark:text-indigo-400">
                      {row.ptAvgPct !== null ? formatPct(row.ptAvgPct, 2) : "—"}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono-num text-[14px] font-bold text-[var(--text-primary)]">
                      {row.term1Pct !== null ? formatPct(row.term1Pct, 2) : "—"}
                    </td>

                    <td className="py-3.5 px-3 text-right font-mono-num text-[13px] font-semibold">
                      {row.trendDelta === null ? (
                        <span className="text-[var(--text-muted)]">—</span>
                      ) : row.trendDelta > 0 ? (
                        <span className="text-emerald-500">+{formatPct(row.trendDelta, 2)}</span>
                      ) : row.trendDelta < 0 ? (
                        <span className="text-rose-500">{formatPct(row.trendDelta, 2)}</span>
                      ) : (
                        <span className="text-[var(--text-muted)]">0.00%</span>
                      )}
                    </td>

                    <td className="py-3.5 px-5 text-right">
                      {row.requiredTheoryOutOf80 !== null ? (
                        <div>
                          <span className="font-mono-num text-[14px] font-bold text-[var(--text-primary)]">
                            {row.requiredTheoryOutOf80 > 80
                              ? ">80"
                              : row.requiredTheoryOutOf80.toFixed(2).replace(/\.?0+$/, "")}
                          </span>
                          <span className="text-[11.5px] font-mono-num text-[var(--text-muted)]">/80</span>
                          <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                            est. int. {row.estimatedInternalOutOf20?.toFixed(1)}/20
                          </div>
                        </div>
                      ) : (
                        <span className="text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[12px] text-[var(--text-muted)]">
          Board theory estimate (&ldquo;Need /80&rdquo;) uses your PT best-2 average to estimate your CBSE 20-mark internal assessment, then shows the exact marks needed out of 80 to hit each subject&apos;s decimal target.
        </div>
      </section>

      {/* Visual Comparison Chart + Actionable Insights */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-7 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[18px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-500 shrink-0" />
                <span>Subject Performance vs Target %</span>
              </h3>
              <p className="text-[13px] text-[var(--text-muted)]">
                Compare Periodic Test average and Term 1 score directly against each subject&apos;s target line
              </p>
            </div>
            <div className="flex items-center gap-4 text-[12px] text-[var(--text-secondary)]">
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-indigo-400" />
                PT Avg
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" />
                Term 1
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-0.5 h-3.5 bg-amber-400" />
                Target
              </span>
            </div>
          </div>

          <div className="space-y-4">
            {analytics.subjects.map((row) => {
              const t1Color =
                row.term1Pct === null
                  ? "bg-slate-500"
                  : row.term1Pct >= row.targetPct
                    ? "bg-emerald-500"
                    : row.targetPct - row.term1Pct <= 6
                      ? "bg-amber-500"
                      : "bg-rose-500";
              return (
                <div key={row.subjectId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[13.5px]">
                    <span className="font-semibold text-[var(--text-primary)] truncate">
                      {formatSubjectLabel(row.subjectId, profile.mathLevel)}
                    </span>
                    <span className="font-mono-num text-[12.5px] text-[var(--text-muted)] shrink-0">
                      PT {row.ptAvgPct !== null ? formatPct(row.ptAvgPct) : "—"} · T1{" "}
                      {row.term1Pct !== null ? formatPct(row.term1Pct) : "—"} · Goal{" "}
                      {formatPct(row.targetPct, 2)}
                    </span>
                  </div>
                  <div className="relative h-7 rounded-lg bg-[var(--bg-inset)] border border-[var(--border-hairline)] overflow-hidden p-1 flex flex-col justify-center gap-1">
                    {/* PT Avg bar */}
                    <div
                      className="h-2 rounded-sm bg-indigo-400 transition-all duration-300"
                      style={{ width: `${row.ptAvgPct ?? 0}%` }}
                    />
                    {/* Term 1 bar */}
                    <div
                      className={`h-2 rounded-sm transition-all duration-300 ${t1Color}`}
                      style={{ width: `${row.term1Pct ?? 0}%` }}
                    />
                    {/* Vertical target marker line */}
                    <div
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-[2px] bg-amber-400 shadow-[0_0_6px_rgba(251,191,36,0.65)]"
                      style={{ left: `calc(${Math.min(99.2, row.targetPct)}%)` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="xl:col-span-5 bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
          <h3 className="text-[18px] font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Target className="w-5 h-5 text-indigo-500 shrink-0" />
            <span>Actionable Insights</span>
          </h3>

          {!analytics.hasAnyMarks ? (
            <div className="p-5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)] leading-relaxed">
              Enter your Periodic Test or Term 1 scores in the table above to unlock subject gap rankings, board theory marks needed out of 80, and personalized AI study guidance.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-emerald-500">
                    Strongest Subject
                  </div>
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    {strongestLabel}
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-start gap-3">
                <Target className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <div className="text-[12px] font-semibold uppercase tracking-wide text-amber-500">
                    Biggest Gap to Close
                  </div>
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    {biggestGapLabel}
                  </div>
                  <div className="text-[12.5px] text-[var(--text-muted)] mt-0.5">
                    Focusing high-weightage chapters here lifts your overall aggregate fastest.
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleAskTutorFromMarks}
                className="w-full min-h-[46px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <MessageSquareText className="w-4 h-4 shrink-0" />
                <span>Build AI Plan from My Marks</span>
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
});
