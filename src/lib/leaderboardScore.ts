export interface ReadinessMetrics {
  chaptersCompleted: number;
  papersSolved: number;
  questionsSolved: number;
  minutesLogged: number;
  accuracyPct: number;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeReadinessScore(metrics: ReadinessMetrics): number {
  const chapters = Math.round(clampNumber(metrics.chaptersCompleted, 0, 200));
  const papers = Math.round(clampNumber(metrics.papersSolved, 0, 500));
  const questions = Math.round(clampNumber(metrics.questionsSolved, 0, 50000));
  const minutes = Math.round(clampNumber(metrics.minutesLogged, 0, 100000));
  const accuracy = clampNumber(metrics.accuracyPct, 0, 100);

  const raw =
    chapters * 20 +
    papers * 50 +
    questions * 3 +
    Math.min(2000, Math.round(minutes / 5)) +
    Math.round(accuracy * 2);

  return Math.round(clampNumber(raw, 0, 10000));
}

export function sanitizeDisplayName(raw: string, fallback = "Student"): string {
  const trimmed = raw.trim().replace(/\s+/g, " ");
  if (!trimmed) return fallback.slice(0, 48);
  return trimmed.slice(0, 48);
}

export function sanitizePhotoUrl(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  if (trimmed.startsWith("https://") && trimmed.length <= 500) return trimmed;
  return "";
}

export function sanitizeExamDate(raw: string | null | undefined): string {
  if (!raw) return "";
  const trimmed = raw.trim();
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(trimmed) ? trimmed : "";
}

export function formatStudyHours(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  if (safe < 60) return `${safe}m`;
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
