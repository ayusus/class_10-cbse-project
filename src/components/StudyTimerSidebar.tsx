import { Check, Pause, Play, RotateCcw } from "lucide-react";
import React, { useMemo, useState } from "react";
import { computeDaysToBoards } from "@/lib/boardDate";
import { formatPct, round2 } from "@/lib/marksAnalytics";
import {
  formatSubjectLabel,
  type ChapterRow,
  type OverviewResponse,
  type StudentProfile,
  type StudyTask,
} from "@/types";

export interface FocusTimerController {
  secondsLeft: number;
  totalMinutes: number;
  mode: "study" | "break";
  running: boolean;
  sessionsCompleted: number;
  linkedTask: StudyTask | null;
  linkedChapterId: string | null;
  selectMode: (mode: "study" | "break", minutes: number) => void;
  startForTask: (task: StudyTask) => void;
  setLinkedChapterId: (chapterId: string | null) => void;
  toggleRunning: () => void;
  reset: () => void;
  completeAndLog: (markTaskDone: boolean) => Promise<void>;
}

interface StudyTimerSidebarProps {
  profile: StudentProfile;
  overview: OverviewResponse | null;
  chapters: ChapterRow[];
  timer: FocusTimerController;
  onEditProfile: () => void;
}

const RING_RADIUS = 78;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function formatClock(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const StudyTimerSidebar: React.FC<StudyTimerSidebarProps> = ({
  profile,
  overview,
  chapters,
  timer,
  onEditProfile,
}) => {
  const [loggingFocus, setLoggingFocus] = useState(false);
  const [customMinutes, setCustomMinutes] = useState(String(timer.totalMinutes));

  const totalSeconds = Math.max(1, timer.totalMinutes * 60);
  const progressRatio = Math.min(1, Math.max(0, 1 - timer.secondsLeft / totalSeconds));
  const strokeOffset = RING_CIRCUMFERENCE * (1 - progressRatio);

  const chaptersStudied = overview?.chapters.completed ?? 0;
  const chaptersTotal = overview?.chapters.total ?? chapters.length;
  const papersDone = overview?.papers?.done ?? 0;
  const papersTotal = overview?.papers?.total ?? 0;

  const totalCheckpoints = chaptersTotal + papersTotal;
  const completedCheckpoints = chaptersStudied + papersDone;
  const readinessPct =
    totalCheckpoints > 0 ? Math.round((completedCheckpoints / totalCheckpoints) * 100) : 0;

  const projectedScore = round2(overview?.projectedScore ?? 0);
  const targetGap = Math.max(0, round2(profile.targetPercentage - projectedScore));
  const boardCountdown = useMemo(
    () => computeDaysToBoards(profile.firstExamDate),
    [profile.firstExamDate],
  );
  const daysToBoards = boardCountdown.days;

  const applyCustomMinutes = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(1, Math.min(240, Math.round(Number(customMinutes) || 45)));
    setCustomMinutes(String(parsed));
    timer.selectMode(timer.mode, parsed);
  };

  const handlePreset = (mins: number) => {
    setCustomMinutes(String(mins));
    timer.selectMode(timer.mode, mins);
  };

  const handleModeSwitch = (nextMode: "study" | "break") => {
    const defaultMins = nextMode === "break" ? 10 : 45;
    setCustomMinutes(String(defaultMins));
    timer.selectMode(nextMode, defaultMins);
  };

  const handleLog = async () => {
    setLoggingFocus(true);
    try {
      await timer.completeAndLog(Boolean(timer.linkedTask));
    } finally {
      setLoggingFocus(false);
    }
  };

  return (
    <aside
      id="focus-timer-panel"
      aria-label="Study Timer and Board Readiness"
      className="w-full lg:w-80 xl:w-[340px] shrink-0 lg:sticky lg:top-[84px] bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-5 shadow-lg shadow-slate-950/10 dark:shadow-slate-950/50 space-y-5"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[17px] font-bold text-[var(--text-primary)] tracking-tight leading-snug">
            Study Timer
          </h2>
          <p className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-300 mt-0.5">
            {timer.mode === "break"
              ? `${timer.totalMinutes} min Recharge Break`
              : `${timer.totalMinutes} min Custom Study Block`}
          </p>
        </div>
        <span className="font-mono-num text-[13px] font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
          {timer.sessionsCompleted} done · {overview?.minutesToday ?? 0}m
        </span>
      </div>

      {/* Mode Toggle: Study vs Break */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
        <button
          type="button"
          onClick={() => handleModeSwitch("study")}
          className={`min-h-[40px] px-3 rounded-lg text-[13px] font-semibold transition-colors ${
            timer.mode === "study"
              ? "bg-indigo-600 text-white shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          Study Session
        </button>
        <button
          type="button"
          onClick={() => handleModeSwitch("break")}
          className={`min-h-[40px] px-3 rounded-lg text-[13px] font-semibold transition-colors ${
            timer.mode === "break"
              ? "bg-emerald-600 text-white shadow-sm"
              : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          }`}
        >
          Break
        </button>
      </div>

      {/* Customizable Duration: Quick Presets + Custom Minutes Input */}
      <div className="space-y-2.5">
        <div className="grid grid-cols-5 gap-1.5">
          {(timer.mode === "study" ? [15, 30, 45, 60, 180] : [5, 10, 15, 20, 30]).map((mins) => {
            const active = timer.totalMinutes === mins;
            return (
              <button
                key={mins}
                type="button"
                onClick={() => handlePreset(mins)}
                className={`min-h-[38px] rounded-lg border text-[12px] font-mono-num font-semibold transition-colors ${
                  active
                    ? "bg-indigo-600/15 border-indigo-500 text-indigo-600 dark:text-indigo-300"
                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                }`}
              >
                {mins === 180 ? "3h" : `${mins}m`}
              </button>
            );
          })}
        </div>

        <form onSubmit={applyCustomMinutes} className="flex items-center gap-2">
          <label htmlFor="custom-timer-mins" className="sr-only">
            Custom minutes
          </label>
          <input
            id="custom-timer-mins"
            type="number"
            min={1}
            max={240}
            value={customMinutes}
            onChange={(e) => setCustomMinutes(e.target.value)}
            placeholder="Custom mins"
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] font-mono-num text-[14px] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="min-h-[42px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-[var(--text-primary)] whitespace-nowrap transition-colors"
          >
            Set Min
          </button>
        </form>
      </div>

      {/* Circular SVG Progress Ring */}
      <div className="relative w-44 h-44 mx-auto flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 180 180" aria-hidden="true">
          <circle
            cx="90"
            cy="90"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            className="text-slate-200 dark:text-slate-800"
          />
          <circle
            cx="90"
            cy="90"
            r={RING_RADIUS}
            fill="none"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={strokeOffset}
            className={`transition-all duration-300 ${
              timer.mode === "break" ? "text-emerald-500" : "text-indigo-500"
            }`}
          />
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="font-mono-num text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-none">
            {formatClock(timer.secondsLeft)}
          </span>
          <span className="text-[12px] font-medium text-[var(--text-muted)] mt-1.5">
            {timer.running ? "In Session" : "Ready"}
          </span>
        </div>
      </div>

      {/* Linked Target or Chapter Selector */}
      <div>
        {timer.linkedTask ? (
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)]">
            <span className="text-[var(--text-muted)]">Active target: </span>
            <strong className="text-[var(--text-primary)]">{timer.linkedTask.title}</strong>
          </div>
        ) : (
          <select
            aria-label="Link study session to chapter"
            value={timer.linkedChapterId ?? ""}
            onChange={(e) => timer.setLinkedChapterId(e.target.value || null)}
            className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] text-[var(--text-secondary)]"
          >
            <option value="">Link chapter (optional)</option>
            {chapters.map((c) => (
              <option key={c.id} value={c.id}>
                {formatSubjectLabel(c.subject_id, profile.mathLevel)} — {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Timer Controls */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={timer.toggleRunning}
          className="col-span-2 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 active:scale-[0.99] text-white text-[15px] font-semibold shadow-md shadow-indigo-950/30 flex items-center justify-center gap-2 transition-colors"
        >
          {timer.running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          <span>{timer.running ? "Pause" : "Start"}</span>
        </button>

        <button
          type="button"
          onClick={timer.reset}
          aria-label="Reset timer"
          className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] text-[14px] font-semibold border border-[var(--border-hairline)] flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Reset</span>
        </button>
      </div>

      {timer.mode === "study" && (
        <button
          type="button"
          disabled={loggingFocus}
          onClick={handleLog}
          className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[14px] font-semibold flex items-center justify-center gap-2 transition-colors"
        >
          <Check className="w-4 h-4" />
          <span>
            {loggingFocus
              ? "Saving study session..."
              : timer.linkedTask
                ? "Log Session & Mark Target Done"
                : "Log Study Session"}
          </span>
        </button>
      )}

      {/* Overall Board Readiness Section */}
      <div className="pt-5 border-t border-[var(--border-hairline)] space-y-3">
        <div className="flex items-center justify-between text-[14px]">
          <span className="font-semibold text-[var(--text-secondary)]">
            Overall Board Readiness
          </span>
          <span className="font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
            {readinessPct}%
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-[var(--bg-inset)] overflow-hidden border border-[var(--border-hairline)]">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(readinessPct, 2)}%` }}
          />
        </div>

        <p className="text-[13px] text-[var(--text-muted)] leading-relaxed">
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {chaptersStudied}/{chaptersTotal}
          </span>{" "}
          chapters ·{" "}
          <span className="font-mono-num font-semibold text-[var(--text-primary)]">
            {papersDone}/{papersTotal}
          </span>{" "}
          SQP &amp; Board Papers completed.
        </p>

        {/* Target Aggregate Gap Summary */}
        <div className="pt-3 border-t border-[var(--border-hairline)] space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-300">
              Target Aggregate Gap
            </span>
            <button
              type="button"
              onClick={onEditProfile}
              className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
            >
              Edit Profile
            </button>
          </div>
          <p className="text-[14px] text-[var(--text-secondary)] leading-relaxed">
            Projected{" "}
            <strong className="font-mono-num text-[var(--text-primary)]">{formatPct(projectedScore)}</strong>{" "}
            vs Target{" "}
            <strong className="font-mono-num text-emerald-600 dark:text-emerald-400">
              {formatPct(profile.targetPercentage)}
            </strong>
            {targetGap > 0 ? (
              <>
                {" "}
                — close{" "}
                <strong className="font-mono-num text-amber-600 dark:text-amber-400">
                  +{formatPct(targetGap)}
                </strong>{" "}
                in{" "}
                <span className="font-mono-num text-[var(--text-primary)]">{daysToBoards}d</span>.
              </>
            ) : (
              <> — on track for your board goal!</>
            )}
          </p>
        </div>
      </div>
    </aside>
  );
};
