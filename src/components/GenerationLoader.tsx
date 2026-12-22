import { CheckCircle2, FileText, Sparkles } from "lucide-react";
import React from "react";

interface GenerationLoaderProps {
  title: string;
  stageLabel: string;
  stages?: string[];
  activeStageIndex?: number;
  progressPct?: number;
}

export const GenerationLoader: React.FC<GenerationLoaderProps> = ({
  title,
  stageLabel,
  stages = [
    "Loading official CBSE blueprint",
    "Drafting board-level questions",
    "Adding Hindi & VI alternatives",
    "Finalizing step-marking scheme",
  ],
  activeStageIndex = 1,
  progressPct,
}) => {
  const pct =
    progressPct !== undefined
      ? Math.max(8, Math.min(98, progressPct))
      : Math.max(15, Math.min(92, Math.round(((activeStageIndex + 0.5) / stages.length) * 100)));

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl bg-[var(--bg-surface)] border border-indigo-500/35 p-6 sm:p-8 shadow-lg animate-view-enter"
    >
      <div className="flex flex-col sm:flex-row items-center gap-6">
        {/* Smooth Orbital Spinner */}
        <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20" />
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-indigo-500 border-r-emerald-400 animate-spin" />
          <div
            className="absolute inset-2 rounded-full border-2 border-transparent border-b-indigo-400/70"
            style={{ animation: "spin 1.8s linear infinite reverse" }}
          />
          <Sparkles className="w-5 h-5 text-indigo-500 dark:text-indigo-400" />
        </div>

        <div className="flex-1 w-full min-w-0 space-y-3">
          <div>
            <h3 className="text-[18px] font-bold text-[var(--text-primary)]">{title}</h3>
            <p className="text-[14px] text-[var(--text-secondary)] mt-0.5">{stageLabel}</p>
          </div>

          {/* Fluid Shimmer Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-[var(--bg-inset)] border border-[var(--border-hairline)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out relative overflow-hidden"
              style={{
                width: `${pct}%`,
                background: "linear-gradient(90deg, var(--accent-primary), #10b981)",
              }}
            >
              <div className="absolute inset-0 animate-shimmer-bar" />
            </div>
          </div>

          {/* Compact Stage Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-1">
            {stages.map((label, idx) => {
              const done = idx < activeStageIndex;
              const current = idx === activeStageIndex;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-2 text-[12.5px] px-2.5 py-1.5 rounded-lg border transition-all duration-300 ${
                    done
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                      : current
                        ? "bg-indigo-500/12 border-indigo-500/40 text-indigo-600 dark:text-indigo-300 font-semibold"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-muted)]"
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : current ? (
                    <FileText className="w-3.5 h-3.5 shrink-0 animate-pulse" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-current opacity-50 shrink-0" />
                  )}
                  <span className="truncate">{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
