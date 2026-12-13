export const DEFAULT_BOARD_EXAM_DATE = "2027-02-17";

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function normalizeBoardExamDate(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  const trimmed = raw.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  // Automatically upgrade legacy default dates (Feb 15) to official Feb 17, 2027 start
  if (trimmed === "2027-02-15" || trimmed === "2026-02-15") {
    return DEFAULT_BOARD_EXAM_DATE;
  }
  return trimmed;
}

export function formatBoardExamDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return "17 Feb 2027";
  const year = Number(parts[0]);
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(day) || monthIdx < 0 || monthIdx > 11) {
    return "17 Feb 2027";
  }
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

/**
 * Computes Days to Boards reliably across every browser timezone and DST rule
 * using local calendar midnight differences.
 */
export function computeDaysToBoards(rawDate: string | null | undefined): {
  days: number;
  effectiveDate: string;
  formattedDate: string;
} {
  let effectiveDate = normalizeBoardExamDate(rawDate);
  const now = new Date();
  const todayLocalMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  const parseLocalMidnight = (iso: string): number => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y || 2027, (m || 2) - 1, d || 17).getTime();
  };

  let targetMidnight = parseLocalMidnight(effectiveDate);
  let diffDays = Math.round((targetMidnight - todayLocalMidnight) / 86_400_000);

  // If a stale past exam date was stored (e.g. from an earlier year), fall back to Feb 17, 2027
  if (diffDays < 0 && effectiveDate !== DEFAULT_BOARD_EXAM_DATE) {
    effectiveDate = DEFAULT_BOARD_EXAM_DATE;
    targetMidnight = parseLocalMidnight(effectiveDate);
    diffDays = Math.round((targetMidnight - todayLocalMidnight) / 86_400_000);
  }

  return {
    days: Math.max(0, diffDays),
    effectiveDate,
    formattedDate: formatBoardExamDate(effectiveDate),
  };
}
