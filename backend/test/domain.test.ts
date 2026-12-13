import { describe, expect, it } from "vitest";
import { catalog, getChapter, getSelectedSubjectIds } from "../src/catalog.js";
import { buildRevisionSchedule, nextSm2Review } from "../src/logic.js";
import { questionImportBatchSchema } from "../src/schemas.js";

describe("Class 10 catalogue scope", () => {
  it("keeps Science and Social Science as distinct subjects with their own units", () => {
    const science = catalog.subjects.find((subject) => subject.id === "science");
    const sst = catalog.subjects.find((subject) => subject.id === "sst");
    expect(science?.code).toBe("086");
    expect(sst?.code).toBe("087");
    expect(science?.units.map((unit) => unit.unit)).toContain("World of Living");
    expect(sst?.units.map((unit) => unit.unit)).toContain("History: India & Contemporary World — II");
    expect(getChapter("s-1")?.subjectId).toBe("science");
    expect(getChapter("h-1")?.subjectId).toBe("sst");
  });

  it("selects only the four compulsory subjects and one supported language", () => {
    expect(getSelectedSubjectIds("french")).toEqual(["english", "math", "science", "sst", "french"]);
    expect(getSelectedSubjectIds("hindi-b")).not.toContain("hindi-course-a");
    expect(catalog.compulsory).toHaveLength(4);
    expect(catalog.languages).toHaveLength(3);
  });
});

describe("PYQ import validation", () => {
  it("requires source metadata, a matching chapter, and a math level", () => {
    const valid = {
      externalId: "math-2024-001",
      subjectId: "math",
      chapterId: "m-4",
      marks: 1,
      format: "MCQ",
      year: "2024",
      mathsLevel: "Standard",
      question: "Test question text",
      options: ["A", "B"],
      correctIndex: 0,
      isPYQ: true,
    };
    expect(questionImportBatchSchema.safeParse([valid]).success).toBe(true);
    expect(questionImportBatchSchema.safeParse([{ ...valid, chapterId: "s-1" }]).success).toBe(false);
    expect(questionImportBatchSchema.safeParse([{ ...valid, mathsLevel: undefined }]).success).toBe(false);
    expect(questionImportBatchSchema.safeParse([{ ...valid, year: undefined }]).success).toBe(false);
    expect(questionImportBatchSchema.safeParse([{ ...valid, externalId: undefined }]).success).toBe(false);
    expect(questionImportBatchSchema.safeParse([{ ...valid, isPYQ: false }]).success).toBe(false);
  });
});

describe("spaced repetition", () => {
  const reviewedAt = new Date("2026-01-01T00:00:00.000Z");
  it("schedules weak chapters for a short retry and increases ease for confident reviews", () => {
    const weak = nextSm2Review({ confidence: "Weak", easeFactor: 2.5, intervalDays: 0, repetitions: 0 }, reviewedAt);
    const confident = nextSm2Review({ confidence: "Confident", easeFactor: 2.5, intervalDays: 0, repetitions: 0 }, reviewedAt);
    expect(weak.nextReviewAt).toBe("2026-01-02");
    expect(confident.easeFactor).toBeGreaterThan(2.5);
    expect(confident.repetitions).toBe(1);
  });
});

describe("revision schedule", () => {
  it("respects the maximum 30-day horizon and reports prep gaps", () => {
    const result = buildRevisionSchedule([{
      chapterId: "m-4",
      subjectId: "math",
      name: "Quadratic Equations",
      examDate: "2026-01-15",
      unitMarks: 20,
      confidence: "Weak",
      nextReviewAt: "2026-01-01",
      completed: false,
      accuracy: 0.4,
    }], new Date("2026-01-01T00:00:00.000Z"), 45, 1);
    expect(result.schedule.every((item) => item.date <= "2026-01-15")).toBe(true);
    expect(result.examGaps).toEqual([{ subjectId: "math", examDate: "2026-01-15", prepDays: 14 }]);
  });
});
