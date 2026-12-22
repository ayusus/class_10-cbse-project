import assert from "node:assert/strict";
import test from "node:test";
import {
  computeReadinessScore,
  formatStudyHours,
  sanitizeDisplayName,
  sanitizeExamDate,
  sanitizePhotoUrl,
} from "./leaderboardScore";

test("computeReadinessScore sums chapters, papers, questions, capped study time, and accuracy", () => {
  const score = computeReadinessScore({
    chaptersCompleted: 10,
    papersSolved: 2,
    questionsSolved: 50,
    minutesLogged: 300,
    accuracyPct: 80,
  });
  assert.equal(score, 10 * 20 + 2 * 50 + 50 * 3 + 60 + 160);
});

test("computeReadinessScore clamps out-of-range and NaN values safely", () => {
  assert.equal(
    computeReadinessScore({
      chaptersCompleted: -5,
      papersSolved: Number.NaN,
      questionsSolved: 0,
      minutesLogged: -100,
      accuracyPct: -10,
    }),
    0,
  );
  assert.equal(
    computeReadinessScore({
      chaptersCompleted: 200,
      papersSolved: 500,
      questionsSolved: 50000,
      minutesLogged: 100000,
      accuracyPct: 100,
    }),
    10000,
  );
});

test("sanitize helpers enforce exact firebase-blueprint constraints", () => {
  assert.equal(sanitizeDisplayName("  "), "Student");
  assert.equal(sanitizeDisplayName("A".repeat(80)).length, 48);
  assert.equal(sanitizePhotoUrl("http://insecure.example/a.png"), "");
  assert.equal(sanitizePhotoUrl("https://lh3.googleusercontent.com/a/abc"), "https://lh3.googleusercontent.com/a/abc");
  assert.equal(sanitizeExamDate("2027-02-17"), "2027-02-17");
  assert.equal(sanitizeExamDate("17/02/2027"), "");
  assert.equal(formatStudyHours(45), "45m");
  assert.equal(formatStudyHours(125), "2h 5m");
  assert.equal(formatStudyHours(180), "3h");
});
