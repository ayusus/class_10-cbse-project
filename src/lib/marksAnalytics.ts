export interface SubjectExamEntry {
  pt1: number | null;
  pt2: number | null;
  pt3: number | null;
  term1: number | null;
}

export interface SchoolExamMarksConfig {
  maxMarks: {
    pt1: number;
    pt2: number;
    pt3: number;
    term1: number;
  };
  subjects: Record<string, SubjectExamEntry>;
  updatedAt: string | null;
}

export const SCHOOL_MARKS_STORAGE_KEY = "c10_school_exam_marks_v1";

export const DEFAULT_EXAM_MAX_MARKS = {
  pt1: 40,
  pt2: 40,
  pt3: 40,
  term1: 80,
};

export function round2(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function clampPct2(val: number, fallback = 95): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(1, Math.min(100, round2(val)));
}

export function formatPct(val: number, fixedDecimals?: number): string {
  const safe = round2(Number.isFinite(val) ? val : 0);
  if (typeof fixedDecimals === "number") {
    return `${safe.toFixed(fixedDecimals)}%`;
  }
  // Keep up to 2 decimal places without trailing zeros (95 -> 95%, 95.5 -> 95.5%, 95.75 -> 95.75%)
  return `${safe.toFixed(2).replace(/\.?0+$/, "")}%`;
}

export function parseDecimalInput(raw: string): number | null {
  const cleaned = raw.trim();
  if (cleaned === "") return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return round2(num);
}

export function emptySubjectEntry(): SubjectExamEntry {
  return { pt1: null, pt2: null, pt3: null, term1: null };
}

export function createDefaultSchoolMarks(): SchoolExamMarksConfig {
  return {
    maxMarks: { ...DEFAULT_EXAM_MAX_MARKS },
    subjects: {},
    updatedAt: null,
  };
}

function sanitizeScore(raw: unknown, max: number): number | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.min(round2(max), round2(num));
}

function sanitizeMax(raw: unknown, fallback: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.min(200, Math.max(5, round2(num)));
}

export function loadSchoolExamMarks(): SchoolExamMarksConfig {
  try {
    const raw = window.localStorage.getItem(SCHOOL_MARKS_STORAGE_KEY);
    if (!raw) return createDefaultSchoolMarks();
    const parsed = JSON.parse(raw) as Partial<SchoolExamMarksConfig>;
    const maxMarks = {
      pt1: sanitizeMax(parsed.maxMarks?.pt1, DEFAULT_EXAM_MAX_MARKS.pt1),
      pt2: sanitizeMax(parsed.maxMarks?.pt2, DEFAULT_EXAM_MAX_MARKS.pt2),
      pt3: sanitizeMax(parsed.maxMarks?.pt3, DEFAULT_EXAM_MAX_MARKS.pt3),
      term1: sanitizeMax(parsed.maxMarks?.term1, DEFAULT_EXAM_MAX_MARKS.term1),
    };
    const subjects: Record<string, SubjectExamEntry> = {};
    if (parsed.subjects && typeof parsed.subjects === "object") {
      for (const [sid, entry] of Object.entries(parsed.subjects)) {
        if (!entry || typeof entry !== "object") continue;
        const e = entry as Partial<SubjectExamEntry>;
        subjects[sid] = {
          pt1: sanitizeScore(e.pt1, maxMarks.pt1),
          pt2: sanitizeScore(e.pt2, maxMarks.pt2),
          pt3: sanitizeScore(e.pt3, maxMarks.pt3),
          term1: sanitizeScore(e.term1, maxMarks.term1),
        };
      }
    }
    return {
      maxMarks,
      subjects,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : null,
    };
  } catch {
    return createDefaultSchoolMarks();
  }
}

export function saveSchoolExamMarks(config: SchoolExamMarksConfig): SchoolExamMarksConfig {
  const next: SchoolExamMarksConfig = {
    maxMarks: {
      pt1: sanitizeMax(config.maxMarks.pt1, DEFAULT_EXAM_MAX_MARKS.pt1),
      pt2: sanitizeMax(config.maxMarks.pt2, DEFAULT_EXAM_MAX_MARKS.pt2),
      pt3: sanitizeMax(config.maxMarks.pt3, DEFAULT_EXAM_MAX_MARKS.pt3),
      term1: sanitizeMax(config.maxMarks.term1, DEFAULT_EXAM_MAX_MARKS.term1),
    },
    subjects: {},
    updatedAt: new Date().toISOString(),
  };
  for (const [sid, entry] of Object.entries(config.subjects)) {
    next.subjects[sid] = {
      pt1: sanitizeScore(entry.pt1, next.maxMarks.pt1),
      pt2: sanitizeScore(entry.pt2, next.maxMarks.pt2),
      pt3: sanitizeScore(entry.pt3, next.maxMarks.pt3),
      term1: sanitizeScore(entry.term1, next.maxMarks.term1),
    };
  }
  try {
    window.localStorage.setItem(SCHOOL_MARKS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export interface SubjectMarksAnalytics {
  subjectId: string;
  targetPct: number;
  pt1Pct: number | null;
  pt2Pct: number | null;
  pt3Pct: number | null;
  ptAvgPct: number | null;
  term1Pct: number | null;
  currentPct: number | null;
  trendDelta: number | null; // term1Pct - ptAvgPct
  gapToTarget: number | null; // targetPct - currentPct (positive means behind target)
  estimatedInternalOutOf20: number | null;
  requiredTheoryOutOf80: number | null; // marks needed in 80M board exam to hit exact targetPct
  status: "on-track" | "close" | "needs-focus" | "no-data";
}

export interface OverallMarksAnalytics {
  subjects: SubjectMarksAnalytics[];
  hasAnyMarks: boolean;
  ptEnteredSubjects: number;
  term1EnteredSubjects: number;
  ptAggregatePct: number | null;
  term1AggregatePct: number | null;
  currentAggregatePct: number | null;
  targetAggregatePct: number;
  aggregateGap: number | null; // targetAggregatePct - currentAggregatePct
  aggregateTrendDelta: number | null; // term1AggregatePct - ptAggregatePct
  strongestSubjectId: string | null;
  weakestSubjectId: string | null;
  biggestGapSubjectId: string | null;
}

function scoreToPct(score: number | null | undefined, max: number): number | null {
  if (score === null || score === undefined || !Number.isFinite(score) || max <= 0) {
    return null;
  }
  return round2(Math.max(0, Math.min(100, (score / max) * 100)));
}

export function computeMarksAnalytics(
  activeSubjects: string[],
  config: SchoolExamMarksConfig,
  subjectTargets: Record<string, number>,
  targetAggregatePct: number,
): OverallMarksAnalytics {
  const safeTargetAgg = clampPct2(targetAggregatePct, 95);
  const subjects: SubjectMarksAnalytics[] = activeSubjects.map((sid) => {
    const entry = config.subjects[sid] ?? emptySubjectEntry();
    const targetPct = clampPct2(subjectTargets[sid] ?? safeTargetAgg, safeTargetAgg);

    const pt1Pct = scoreToPct(entry.pt1, config.maxMarks.pt1);
    const pt2Pct = scoreToPct(entry.pt2, config.maxMarks.pt2);
    const pt3Pct = scoreToPct(entry.pt3, config.maxMarks.pt3);
    const ptPcts = [pt1Pct, pt2Pct, pt3Pct].filter((v): v is number => v !== null);
    const ptAvgPct =
      ptPcts.length > 0 ? round2(ptPcts.reduce((a, b) => a + b, 0) / ptPcts.length) : null;

    const term1Pct = scoreToPct(entry.term1, config.maxMarks.term1);

    // Current standing weights Term 1 higher (70%) when both PT & Term 1 are entered
    const currentPct =
      ptAvgPct !== null && term1Pct !== null
        ? round2(ptAvgPct * 0.3 + term1Pct * 0.7)
        : term1Pct ?? ptAvgPct;

    const trendDelta =
      ptAvgPct !== null && term1Pct !== null ? round2(term1Pct - ptAvgPct) : null;

    const gapToTarget = currentPct !== null ? round2(targetPct - currentPct) : null;

    // CBSE internal estimate: PT best-2 average scaled to 5M + standard 15M school activities baseline (scaled by PT/Term1 ratio)
    const ptBest2 =
      ptPcts.length > 0
        ? [...ptPcts].sort((a, b) => b - a).slice(0, 2)
        : [];
    const ptBest2Avg =
      ptBest2.length > 0
        ? ptBest2.reduce((a, b) => a + b, 0) / ptBest2.length
        : term1Pct;
    const estimatedInternalOutOf20 =
      ptBest2Avg !== null
        ? round2(Math.min(20, Math.max(12, 15 + (ptBest2Avg / 100) * 5)))
        : null;

    // Exact theory marks needed out of 80 to reach targetPct given estimatedInternalOutOf20
    const requiredTheoryOutOf80 =
      estimatedInternalOutOf20 !== null
        ? round2(Math.max(0, targetPct - estimatedInternalOutOf20))
        : null;

    let status: SubjectMarksAnalytics["status"] = "no-data";
    if (gapToTarget !== null) {
      if (gapToTarget <= 0) status = "on-track";
      else if (gapToTarget <= 6) status = "close";
      else status = "needs-focus";
    }

    return {
      subjectId: sid,
      targetPct,
      pt1Pct,
      pt2Pct,
      pt3Pct,
      ptAvgPct,
      term1Pct,
      currentPct,
      trendDelta,
      gapToTarget,
      estimatedInternalOutOf20,
      requiredTheoryOutOf80,
      status,
    };
  });

  const ptRows = subjects.filter((s) => s.ptAvgPct !== null);
  const term1Rows = subjects.filter((s) => s.term1Pct !== null);
  const currentRows = subjects.filter((s) => s.currentPct !== null);

  const ptAggregatePct =
    ptRows.length > 0
      ? round2(ptRows.reduce((sum, s) => sum + (s.ptAvgPct ?? 0), 0) / ptRows.length)
      : null;

  const term1AggregatePct =
    term1Rows.length > 0
      ? round2(term1Rows.reduce((sum, s) => sum + (s.term1Pct ?? 0), 0) / term1Rows.length)
      : null;

  const currentAggregatePct =
    currentRows.length > 0
      ? round2(currentRows.reduce((sum, s) => sum + (s.currentPct ?? 0), 0) / currentRows.length)
      : null;

  const aggregateGap =
    currentAggregatePct !== null ? round2(safeTargetAgg - currentAggregatePct) : null;

  const aggregateTrendDelta =
    ptAggregatePct !== null && term1AggregatePct !== null
      ? round2(term1AggregatePct - ptAggregatePct)
      : null;

  const sortedByCurrent = [...currentRows].sort(
    (a, b) => (b.currentPct ?? 0) - (a.currentPct ?? 0),
  );
  const sortedByGap = [...currentRows].sort(
    (a, b) => (b.gapToTarget ?? -999) - (a.gapToTarget ?? -999),
  );

  return {
    subjects,
    hasAnyMarks: currentRows.length > 0,
    ptEnteredSubjects: ptRows.length,
    term1EnteredSubjects: term1Rows.length,
    ptAggregatePct,
    term1AggregatePct,
    currentAggregatePct,
    targetAggregatePct: safeTargetAgg,
    aggregateGap,
    aggregateTrendDelta,
    strongestSubjectId: sortedByCurrent[0]?.subjectId ?? null,
    weakestSubjectId:
      sortedByCurrent.length > 1
        ? sortedByCurrent[sortedByCurrent.length - 1]?.subjectId ?? null
        : sortedByCurrent[0]?.subjectId ?? null,
    biggestGapSubjectId: sortedByGap[0]?.subjectId ?? null,
  };
}
