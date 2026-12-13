export interface DailyProgressCheckpoint {
  date: string; // YYYY-MM-DD
  savedAt: string; // ISO timestamp
  displayName: string;
  mathLevel: "Standard" | "Basic";
  secondLanguage: string;
  chaptersStudied: number;
  tasksDone: number;
  tasksTotal: number;
  papersSolved: number;
  minutesLogged: number;
  backup: Record<string, unknown>;
}

const LATEST_SNAPSHOT_KEY = "c10_autosave_latest_v2";
const DAILY_HISTORY_KEY = "c10_autosave_daily_history_v1";
const MAX_DAILY_CHECKPOINTS = 14;

function summarizeBackup(backup: Record<string, unknown>): Omit<DailyProgressCheckpoint, "backup"> {
  const profiles = Array.isArray(backup.profiles) ? (backup.profiles as Array<Record<string, unknown>>) : [];
  const p = profiles[0] ?? {};
  const chapters = Array.isArray(backup.chapter_progress)
    ? (backup.chapter_progress as Array<Record<string, unknown>>)
    : [];
  const tasks = Array.isArray(backup.tasks) ? (backup.tasks as Array<Record<string, unknown>>) : [];
  const papers = Array.isArray(backup.paper_progress)
    ? (backup.paper_progress as Array<Record<string, unknown>>)
    : [];
  const sessions = Array.isArray(backup.focus_sessions)
    ? (backup.focus_sessions as Array<Record<string, unknown>>)
    : [];

  const now = new Date();
  return {
    date: now.toISOString().slice(0, 10),
    savedAt: now.toISOString(),
    displayName: typeof p.display_name === "string" ? p.display_name : "Student",
    mathLevel: p.math_level === "Basic" ? "Basic" : "Standard",
    secondLanguage: typeof p.second_language === "string" ? p.second_language : "french",
    chaptersStudied: chapters.filter((c) => Boolean(c.completed)).length,
    tasksDone: tasks.filter((t) => Boolean(t.completed_at)).length,
    tasksTotal: tasks.length,
    papersSolved: papers.filter((pp) => pp.status === "Solved" || pp.status === "Done").length,
    minutesLogged: sessions.reduce((sum, s) => sum + (Number(s.minutes) || 0), 0),
  };
}

export function saveAutoBackupSnapshot(backup: Record<string, unknown>): DailyProgressCheckpoint | null {
  try {
    const meta = summarizeBackup(backup);
    const checkpoint: DailyProgressCheckpoint = { ...meta, backup };

    // Always store the latest full snapshot for automatic zero-data-loss recovery
    window.localStorage.setItem(LATEST_SNAPSHOT_KEY, JSON.stringify(checkpoint));

    // Also store a rolling 14-day daily progress history (1 checkpoint per calendar day, updated automatically)
    const history = getDailyAutoSaveHistory().filter((item) => item.date !== checkpoint.date);
    const nextHistory = [checkpoint, ...history].slice(0, MAX_DAILY_CHECKPOINTS);
    try {
      window.localStorage.setItem(DAILY_HISTORY_KEY, JSON.stringify(nextHistory));
    } catch {
      // If localStorage is tight, retain fewer days while preserving the latest snapshot
      window.localStorage.setItem(DAILY_HISTORY_KEY, JSON.stringify(nextHistory.slice(0, 3)));
    }
    return checkpoint;
  } catch {
    return null;
  }
}

export function getLatestAutoBackup(): DailyProgressCheckpoint | null {
  try {
    const raw = window.localStorage.getItem(LATEST_SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DailyProgressCheckpoint;
    if (!parsed || typeof parsed !== "object" || !parsed.backup) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getDailyAutoSaveHistory(): DailyProgressCheckpoint[] {
  try {
    const raw = window.localStorage.getItem(DAILY_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DailyProgressCheckpoint =>
        Boolean(item && typeof item === "object" && typeof item.date === "string" && item.backup),
    );
  } catch {
    return [];
  }
}

export function clearAutoSaveSnapshots(): void {
  try {
    window.localStorage.removeItem(LATEST_SNAPSHOT_KEY);
    window.localStorage.removeItem(DAILY_HISTORY_KEY);
  } catch {
    // Ignore storage errors
  }
}
