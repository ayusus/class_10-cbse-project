import assert from "node:assert/strict";
import test from "node:test";
import {
  clampPct2,
  computeMarksAnalytics,
  formatPct,
  round2,
  type SchoolExamMarksConfig,
} from "./marksAnalytics";

test("round2, clampPct2, and formatPct preserve up to 2 decimal places accurately", () => {
  assert.equal(round2(95.754), 95.75);
  assert.equal(round2(95.755), 95.76);
  assert.equal(clampPct2(96.489), 96.49);
  assert.equal(clampPct2(105.5), 100);
  assert.equal(clampPct2(-5), 1);
  assert.equal(formatPct(95), "95%");
  assert.equal(formatPct(95.5), "95.5%");
  assert.equal(formatPct(95.75), "95.75%");
  assert.equal(formatPct(95.7, 2), "95.70%");
});

test("computeMarksAnalytics computes PT avg, Term 1 weighted standing, trend, and exact 2-decimal gap", () => {
  const cfg: SchoolExamMarksConfig = {
    maxMarks: { pt1: 40, pt2: 40, pt3: 40, term1: 80 },
    updatedAt: null,
    subjects: {
      math: { pt1: 36, pt2: 38, pt3: null, term1: 72 }, // PT avg = 92.5%, T1 = 90%, current = 90.75%
      science: { pt1: 32, pt2: 34, pt3: null, term1: 70 }, // PT avg = 82.5%, T1 = 87.5%, current = 86%
    },
  };
  const analytics = computeMarksAnalytics(
    ["math", "science"],
    cfg,
    { math: 96.25, science: 94.75 },
    95.5,
  );

  const math = analytics.subjects.find((s) => s.subjectId === "math")!;
  const science = analytics.subjects.find((s) => s.subjectId === "science")!;

  assert.equal(math.ptAvgPct, 92.5);
  assert.equal(math.term1Pct, 90);
  assert.equal(math.currentPct, 90.75);
  assert.equal(math.trendDelta, -2.5);
  assert.equal(math.gapToTarget, 5.5);
  assert.equal(math.status, "close");

  assert.equal(science.ptAvgPct, 82.5);
  assert.equal(science.term1Pct, 87.5);
  assert.equal(science.currentPct, 86);
  assert.equal(science.trendDelta, 5);
  assert.equal(science.gapToTarget, 8.75);
  assert.equal(science.status, "needs-focus");

  assert.equal(analytics.ptAggregatePct, 87.5);
  assert.equal(analytics.term1AggregatePct, 88.75);
  assert.equal(analytics.currentAggregatePct, 88.38);
  assert.equal(analytics.targetAggregatePct, 95.5);
  assert.equal(analytics.aggregateGap, 7.12);
  assert.equal(analytics.strongestSubjectId, "math");
  assert.equal(analytics.biggestGapSubjectId, "science");
});

test("computeMarksAnalytics handles empty entries gracefully", () => {
  const analytics = computeMarksAnalytics(
    ["english", "math"],
    { maxMarks: { pt1: 40, pt2: 40, pt3: 40, term1: 80 }, subjects: {}, updatedAt: null },
    { english: 95.25, math: 95.25 },
    95.25,
  );
  assert.equal(analytics.hasAnyMarks, false);
  assert.equal(analytics.currentAggregatePct, null);
  assert.equal(analytics.aggregateGap, null);
  assert.equal(analytics.subjects[0].status, "no-data");
});
