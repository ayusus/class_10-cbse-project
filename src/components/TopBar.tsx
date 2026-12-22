import { BookOpen, Cloud, Palette, Settings, Trophy } from "lucide-react";
import React from "react";
import { getThemeOption, type ThemeId } from "@/data/themes";
import type { MainTab, StudentProfile } from "@/types";

interface TopBarProps {
  activeTab: MainTab;
  onSelectTab: (tab: MainTab) => void;
  profile: StudentProfile;
  themeId: ThemeId;
  onOpenThemes: () => void;
  onOpenSettings: () => void;
  missedCount: number;
  cloudConnected?: boolean;
  onOpenCloud?: () => void;
  avatarDataUrl?: string;
}

const TABS: Array<{ id: MainTab; label: string }> = [
  { id: "today", label: "Today" },
  { id: "syllabus", label: "Syllabus" },
  { id: "practice", label: "Practice" },
  { id: "archive", label: "Papers" },
  { id: "revision", label: "Revision" },
  { id: "vault", label: "Material" },
  { id: "leaderboard", label: "Leaderboard" },
];

export const TopBar: React.FC<TopBarProps> = React.memo(({
  activeTab,
  onSelectTab,
  profile,
  themeId,
  onOpenThemes,
  onOpenSettings,
  missedCount,
  cloudConnected = false,
  onOpenCloud,
  avatarDataUrl,
}) => {
  const activeTheme = getThemeOption(themeId);

  return (
    <header className="sticky top-0 z-30 bg-[var(--bg-canvas)]/90 backdrop-blur-md border-b border-[var(--border-hairline)]">
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6">
        <div className="h-[68px] flex items-center justify-between gap-6">
          {/* Zone 1: Brand Emblem + Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab("today")}
            className="flex items-center gap-3 min-h-[44px] text-left whitespace-nowrap shrink-0"
          >
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center shadow-md text-white shrink-0"
              style={{
                background: `linear-gradient(135deg, var(--accent-primary), #10b981)`,
              }}
            >
              <BookOpen className="w-5 h-5" />
            </span>
            <span className="text-[18px] font-bold tracking-tight text-[var(--text-primary)]">
              Class 10 Board Prep
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Tabs (Desktop) */}
          <nav aria-label="Main workspace navigation" className="hidden md:flex items-center gap-1">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className={`min-h-[42px] px-3 rounded-xl text-[14.5px] font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {tab.id === "leaderboard" && (
                    <Trophy className="w-4 h-4 shrink-0" />
                  )}
                  <span>{tab.label}</span>
                  {tab.id === "practice" && missedCount > 0 && (
                    <span
                      className={`font-mono-num text-[13px] font-bold ${
                        isActive ? "text-amber-200" : "text-amber-500"
                      }`}
                    >
                      {missedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Quick Cloud Sync, Theme Switcher & Settings Menu */}
          <div className="flex items-center gap-2 shrink-0">
            {onOpenCloud && (
              <button
                type="button"
                onClick={onOpenCloud}
                title={cloudConnected ? "Google Cloud Sync active" : "Connect Google (Gmail) for sync & leaderboard"}
                aria-label={cloudConnected ? "Google Cloud Sync connected" : "Sign in with Google"}
                className={`min-h-[44px] px-3 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  cloudConnected
                    ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-600 dark:text-emerald-400"
                    : "bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Cloud className="w-4 h-4 shrink-0" />
                <span className="hidden 2xl:inline">
                  {cloudConnected ? "Synced" : "Sign in"}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenThemes}
              title={`Theme: ${activeTheme.name} — Click to customize`}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              <Palette className="w-4 h-4 shrink-0" style={{ color: activeTheme.swatches.accent }} />
              <span className="hidden xl:inline max-w-[130px] truncate">{activeTheme.name}</span>
              <span className="hidden sm:inline xl:hidden">Themes</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Open Settings Menu"
              className="min-h-[44px] px-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
            >
              {avatarDataUrl ? (
                <img
                  src={avatarDataUrl}
                  alt={profile.displayName}
                  className="w-7 h-7 rounded-full object-cover border border-indigo-500/50 shrink-0"
                />
              ) : (
                <Settings className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
              )}
              <span className="hidden sm:inline">Settings</span>
              <span className="hidden xl:inline text-[var(--text-muted)] font-normal">·</span>
              <span className="hidden xl:inline max-w-[100px] truncate text-[var(--text-secondary)]">
                {profile.displayName}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile 4-Tab Bar */}
        <nav aria-label="Mobile navigation" className="flex md:hidden items-center gap-1.5 pb-2.5 overflow-x-auto">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`flex-1 min-h-[44px] px-3 rounded-xl text-[14px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? "bg-indigo-600 text-white"
                    : "text-[var(--text-secondary)] bg-[var(--bg-surface)] border border-[var(--border-hairline)]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
});
