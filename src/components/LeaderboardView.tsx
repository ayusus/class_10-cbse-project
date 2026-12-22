import {
  Award,
  BookCheck,
  Clock,
  Cloud,
  CloudDownload,
  FileCheck2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Target,
  Trophy,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useFirebase, type LeaderboardEntry } from "@/contexts/FirebaseContext";
import { computeReadinessScore, formatStudyHours } from "@/lib/leaderboardScore";
import type { ChapterRow, OverviewResponse, PaperItem, StudentProfile } from "@/types";

type SortMetric = "readinessScore" | "chaptersCompleted" | "papersSolved" | "minutesLogged" | "accuracyPct";
type MathFilter = "All" | "Standard" | "Basic";

interface LeaderboardViewProps {
  profile: StudentProfile;
  overview: OverviewResponse | null;
  chapters: ChapterRow[];
  papers: PaperItem[];
  onSyncNow: () => Promise<boolean>;
  onRestoreFromCloud: () => Promise<void>;
  onNotify: (msg: string) => void;
  localAvatarUrl?: string;
}

const SORT_TABS: Array<{ id: SortMetric; label: string }> = [
  { id: "readinessScore", label: "Board Points" },
  { id: "chaptersCompleted", label: "Chapters" },
  { id: "papersSolved", label: "Papers" },
  { id: "minutesLogged", label: "Study Time" },
  { id: "accuracyPct", label: "Accuracy" },
];

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Not synced yet";
  try {
    return new Date(iso).toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "Synced";
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "S";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const AvatarCircle: React.FC<{ name: string; photoURL: string; highlight?: boolean }> = ({
  name,
  photoURL,
  highlight = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (photoURL && !imgFailed) {
    return (
      <img
        src={photoURL}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`w-10 h-10 rounded-full object-cover shrink-0 border ${
          highlight ? "border-indigo-400" : "border-[var(--border-hairline)]"
        }`}
      />
    );
  }

  return (
    <span
      className={`w-10 h-10 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 border ${
        highlight
          ? "bg-indigo-600 text-white border-indigo-400"
          : "bg-[var(--bg-inset)] text-[var(--text-primary)] border-[var(--border-hairline)]"
      }`}
    >
      {getInitials(name)}
    </span>
  );
};

export const LeaderboardView: React.FC<LeaderboardViewProps> = React.memo(({
  profile,
  overview,
  chapters,
  papers,
  onSyncNow,
  onRestoreFromCloud,
  onNotify,
  localAvatarUrl,
}) => {
  const {
    authReady,
    user,
    signingIn,
    authError,
    syncing,
    lastCloudSyncAt,
    cloudSyncError,
    signInWithGoogle,
    signOutGoogle,
    fetchLeaderboard,
  } = useFirebase();

  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [sortMetric, setSortMetric] = useState<SortMetric>("readinessScore");
  const [mathFilter, setMathFilter] = useState<MathFilter>("All");
  const [restoring, setRestoring] = useState(false);

  const localStats = useMemo(() => {
    const chaptersCompleted = chapters.filter((c) => c.completed).length;
    const papersSolved = papers.filter((p) => p.status === "Solved" || p.status === "Done").length;
    const questionsSolved = overview?.questions.solved ?? 0;
    const minutesLogged = overview?.minutesThisWeek ?? 0;
    const attempts = overview?.questions.attempts ?? 0;
    const correct = overview?.questions.correct ?? 0;
    const accuracyPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
    const readinessScore = computeReadinessScore({
      chaptersCompleted,
      papersSolved,
      questionsSolved,
      minutesLogged,
      accuracyPct,
    });
    return {
      chaptersCompleted,
      chaptersTotal: chapters.length,
      papersSolved,
      questionsSolved,
      minutesLogged,
      accuracyPct,
      readinessScore,
    };
  }, [chapters, papers, overview]);

  const loadEntries = useCallback(async () => {
    if (!authReady || !user) return;
    setLoadingList(true);
    setListError(null);
    try {
      const rows = await fetchLeaderboard();
      setEntries(rows);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes("Quota exceeded")) {
        setListError("Daily database quota reached. Rankings reset at midnight Pacific.");
      } else {
        setListError("Could not load leaderboard rankings right now. Click Refresh to try again.");
      }
    } finally {
      setLoadingList(false);
    }
  }, [authReady, user, fetchLeaderboard]);

  useEffect(() => {
    if (authReady && user) {
      void loadEntries();
    }
  }, [authReady, user, loadEntries]);

  const sortedEntries = useMemo(() => {
    const filtered = mathFilter === "All" ? entries : entries.filter((e) => e.mathLevel === mathFilter);
    return [...filtered].sort((a, b) => {
      const diff = b[sortMetric] - a[sortMetric];
      if (diff !== 0) return diff;
      return b.readinessScore - a.readinessScore;
    });
  }, [entries, mathFilter, sortMetric]);

  const myRank = useMemo(() => {
    if (!user) return null;
    const idx = sortedEntries.findIndex((e) => e.uid === user.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [sortedEntries, user]);

  const handleSignIn = async () => {
    const signedInUser = await signInWithGoogle();
    if (signedInUser) {
      onNotify(`Connected as ${signedInUser.displayName || signedInUser.email}. Syncing progress...`);
      await onSyncNow();
      await loadEntries();
    }
  };

  const handleSyncAndRefresh = async () => {
    const didSync = await onSyncNow();
    await loadEntries();
    onNotify(didSync ? "Progress synced & leaderboard updated." : "Leaderboard refreshed.");
  };

  const handleRestore = async () => {
    setRestoring(true);
    try {
      await onRestoreFromCloud();
    } finally {
      setRestoring(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setEntries([]);
    onNotify("Signed out of Google cloud sync. Your local progress stays safe.");
  };

  if (!authReady) {
    return (
      <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-8 text-center text-[var(--text-secondary)]">
        Checking Google account connection...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-6">
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-10">
          <div className="max-w-2xl space-y-5">
            <div className="inline-flex items-center gap-2 text-indigo-500 dark:text-indigo-400 text-[14px] font-semibold">
              <Trophy className="w-5 h-5" />
              <span>Class 10 Student Leaderboard &amp; Cloud Sync</span>
            </div>

            <h1 className="text-[28px] sm:text-[34px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
              Connect your Gmail to back up progress and compare with classmates
            </h1>

            <p className="text-[16px] text-[var(--text-secondary)] leading-relaxed">
              Sign in with Google to sync your chapters, solved papers, confidence levels, and subject targets across devices, and appear on the live Class 10 board readiness leaderboard.
            </p>

            {authError && (
              <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 text-[14px]">
                {authError}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleSignIn()}
                className="min-h-[48px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[16px] font-semibold flex items-center gap-2.5 shadow-md transition-colors"
              >
                <Cloud className="w-5 h-5" />
                <span>{signingIn ? "Connecting Google..." : "Continue with Google (Gmail)"}</span>
              </button>
            </div>

            <div className="pt-4 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-3 gap-4 text-[14px]">
              <div className="space-y-1">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Email stays private</span>
                </div>
                <p className="text-[var(--text-muted)]">
                  Only your name, avatar, and study scores appear on the leaderboard.
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <CloudDownload className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Cross-device restore</span>
                </div>
                <p className="text-[var(--text-muted)]">
                  Pick up right where you left off on any laptop, tablet, or phone.
                </p>
              </div>
              <div className="space-y-1">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Fair readiness score</span>
                </div>
                <p className="text-[var(--text-muted)]">
                  Ranked by chapters, papers, questions, accuracy, and focus minutes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Local Preview Card */}
        <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6">
          <h2 className="text-[17px] font-bold text-[var(--text-primary)] mb-4">
            Your Current Local Stats ({profile.displayName})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
              <div className="text-[13px] text-[var(--text-muted)]">Board Points</div>
              <div className="font-mono-num text-[26px] font-bold text-indigo-500 dark:text-indigo-400 mt-1">
                {localStats.readinessScore}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
              <div className="text-[13px] text-[var(--text-muted)]">Chapters Done</div>
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
                {localStats.chaptersCompleted}/{localStats.chaptersTotal}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
              <div className="text-[13px] text-[var(--text-muted)]">Papers Solved</div>
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
                {localStats.papersSolved}
              </div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
              <div className="text-[13px] text-[var(--text-muted)]">Study Time</div>
              <div className="font-mono-num text-[26px] font-bold text-[var(--text-primary)] mt-1">
                {formatStudyHours(localStats.minutesLogged)}
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Connected Account & Sync Header */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4 min-w-0">
            <AvatarCircle
              name={profile.displayName || user.displayName || "Student"}
              photoURL={localAvatarUrl || user.photoURL || ""}
              highlight
            />
            <div className="min-w-0">
              <h1 className="text-[22px] sm:text-[26px] font-bold text-[var(--text-primary)] truncate">
                Class 10 Board Leaderboard
              </h1>
              <p className="text-[14px] text-[var(--text-secondary)] truncate">
                Signed in as {user.email} · Last cloud sync: {formatRelativeTime(lastCloudSyncAt)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={syncing || loadingList}
              onClick={() => void handleSyncAndRefresh()}
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[14px] font-semibold flex items-center gap-2 transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${syncing || loadingList ? "animate-spin" : ""}`} />
              <span>{syncing ? "Syncing..." : "Sync & Refresh"}</span>
            </button>

            <button
              type="button"
              disabled={restoring}
              onClick={() => void handleRestore()}
              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2 transition-colors"
            >
              <CloudDownload className="w-4 h-4 text-emerald-500" />
              <span>{restoring ? "Restoring..." : "Restore Cloud"}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {(cloudSyncError || authError) && (
          <div className="mt-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 text-[14px]">
            {cloudSyncError || authError}
          </div>
        )}

        {/* Your Live Summary Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5 pt-5 border-t border-[var(--border-hairline)]">
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
            <div className="text-[12px] text-[var(--text-muted)]">Your Rank</div>
            <div className="font-mono-num text-[24px] font-bold text-indigo-500 dark:text-indigo-400 mt-0.5">
              {myRank !== null ? `#${myRank}` : "—"}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
            <div className="text-[12px] text-[var(--text-muted)]">Board Points</div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-0.5">
              {localStats.readinessScore}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
            <div className="text-[12px] text-[var(--text-muted)]">Chapters</div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-0.5">
              {localStats.chaptersCompleted}/{localStats.chaptersTotal}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
            <div className="text-[12px] text-[var(--text-muted)]">Papers Solved</div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-0.5">
              {localStats.papersSolved}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] col-span-2 md:col-span-1">
            <div className="text-[12px] text-[var(--text-muted)]">Study Time</div>
            <div className="font-mono-num text-[24px] font-bold text-[var(--text-primary)] mt-0.5">
              {formatStudyHours(localStats.minutesLogged)}
            </div>
          </div>
        </div>
      </section>

      {/* Controls & Rankings Table */}
      <section className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[var(--border-hairline)] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Sort leaderboard">
            {SORT_TABS.map((tab) => {
              const active = sortMetric === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSortMetric(tab.id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-[14px] font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? "bg-indigo-600 text-white"
                      : "bg-[var(--bg-inset)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-hairline)]"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="lb-math-filter" className="text-[13px] font-semibold text-[var(--text-muted)]">
              Maths Track
            </label>
            <select
              id="lb-math-filter"
              value={mathFilter}
              onChange={(e) => setMathFilter(e.target.value as MathFilter)}
              className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[14px] font-semibold text-[var(--text-primary)]"
            >
              <option value="All">All Students</option>
              <option value="Standard">Standard (041)</option>
              <option value="Basic">Basic (241)</option>
            </select>
          </div>
        </div>

        {listError && (
          <div className="m-5 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 text-[14px]">
            {listError}
          </div>
        )}

        {loadingList && entries.length === 0 ? (
          <div className="p-10 text-center text-[var(--text-secondary)] text-[15px]">
            Loading rankings...
          </div>
        ) : sortedEntries.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-[16px] font-semibold text-[var(--text-primary)]">
              No entries match this view yet.
            </p>
            <p className="text-[14px] text-[var(--text-muted)]">
              Click &ldquo;Sync &amp; Refresh&rdquo; above to publish your progress to the leaderboard.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[var(--bg-inset)] text-[12px] font-semibold uppercase tracking-wide text-[var(--text-muted)] border-b border-[var(--border-hairline)]">
                  <th className="py-3 px-4 w-16">Rank</th>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Board Points</th>
                  <th className="py-3 px-4">
                    <span className="inline-flex items-center gap-1">
                      <BookCheck className="w-3.5 h-3.5" /> Chapters
                    </span>
                  </th>
                  <th className="py-3 px-4">
                    <span className="inline-flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5" /> Papers
                    </span>
                  </th>
                  <th className="py-3 px-4">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> Study Time
                    </span>
                  </th>
                  <th className="py-3 px-4">
                    <span className="inline-flex items-center gap-1">
                      <Target className="w-3.5 h-3.5" /> Accuracy
                    </span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {sortedEntries.map((row, idx) => {
                  const rank = idx + 1;
                  const isMe = row.uid === user.uid;
                  return (
                    <tr
                      key={row.uid}
                      className={
                        isMe
                          ? "bg-indigo-600/12 text-[var(--text-primary)]"
                          : "hover:bg-[var(--bg-hover)] text-[var(--text-primary)]"
                      }
                    >
                      <td className="py-3.5 px-4 font-mono-num text-[16px] font-bold">
                        {rank === 1 ? (
                          <span className="text-amber-500">#1</span>
                        ) : rank === 2 ? (
                          <span className="text-slate-400">#2</span>
                        ) : rank === 3 ? (
                          <span className="text-amber-700 dark:text-amber-400">#3</span>
                        ) : (
                          <span className="text-[var(--text-muted)]">#{rank}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3 min-w-[200px]">
                          <AvatarCircle
                            name={row.displayName}
                            photoURL={isMe && localAvatarUrl ? localAvatarUrl : row.photoURL}
                            highlight={isMe}
                          />
                          <div className="min-w-0">
                            <div className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                              {row.displayName}
                              {isMe && (
                                <span className="ml-2 text-[12px] font-semibold text-indigo-500 dark:text-indigo-400">
                                  (You)
                                </span>
                              )}
                            </div>
                            <div className="text-[12px] text-[var(--text-muted)]">
                              Maths {row.mathLevel}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[16px] font-bold text-indigo-500 dark:text-indigo-400">
                        {row.readinessScore}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[14px] text-[var(--text-secondary)]">
                        {row.chaptersCompleted}/{row.chaptersTotal || "—"}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[14px] text-[var(--text-secondary)]">
                        {row.papersSolved}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[14px] text-[var(--text-secondary)]">
                        {formatStudyHours(row.minutesLogged)}
                      </td>
                      <td className="py-3.5 px-4 font-mono-num text-[14px] text-[var(--text-secondary)]">
                        {row.accuracyPct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-inset)] text-[12px] text-[var(--text-muted)]">
          Scoring formula: 20 pts per chapter · 50 pts per solved paper · 3 pts per solved question · 1 pt per 5 study minutes (max 2,000) · 2 pts per accuracy %. Showing top {sortedEntries.length} signed-in students.
        </div>
      </section>
    </div>
  );
});
