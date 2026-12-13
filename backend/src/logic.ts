import { getChapter, getSelectedSubjectIds, getSubject } from "./catalog.js";

export type Confidence = "Weak" | "Shaky" | "Confident";

export type ReviewState = {
  confidence: Confidence;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
};

export type ReviewUpdate = ReviewState & { nextReviewAt: string };

export function nextSm2Review(current: ReviewState, reviewedAt = new Date()): ReviewUpdate {
  const quality = ({ Weak: 1, Shaky: 3, Confident: 5 } satisfies Record<Confidence, number>)[current.confidence];
  const easeFactor = Math.max(
    1.3,
    current.easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)),
  );
  let intervalDays: number;
  let repetitions: number;

  if (quality < 3) {
    intervalDays = 1;
    repetitions = 0;
  } else {
    intervalDays = current.repetitions === 0 ? 1 : current.repetitions === 1 ? 6 : Math.round(current.intervalDays * easeFactor);
    repetitions = current.repetitions + 1;
  }

  const next = new Date(reviewedAt);
  next.setUTCDate(next.getUTCDate() + intervalDays);
  return {
    confidence: current.confidence,
    easeFactor,
    intervalDays,
    repetitions,
    nextReviewAt: next.toISOString().slice(0, 10),
  };
}

export function assertProfileSubject(subjectId: string, language: string): void {
  if (!getSubject(subjectId) || !getSelectedSubjectIds(language).includes(subjectId)) {
    throw new Error("Subject is not part of this student's Class 10 subject selection.");
  }
}

export function assertChapterSubject(chapterId: string, subjectId: string): void {
  const chapter = getChapter(chapterId);
  if (!chapter || chapter.subjectId !== subjectId) {
    throw new Error("Chapter does not belong to the supplied Class 10 subject.");
  }
}

export function dateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export type ScheduleCandidate = {
  chapterId: string;
  subjectId: string;
  name: string;
  examDate: string | null;
  unitMarks: number;
  confidence: Confidence;
  nextReviewAt: string | null;
  completed: boolean;
  accuracy: number | null;
};

export type PlannedReview = {
  date: string;
  chapterId: string;
  subjectId: string;
  chapterName: string;
  minutes: number;
  reason: string;
};

export function buildRevisionSchedule(
  candidates: ScheduleCandidate[],
  fromDate: Date,
  days: number,
  dailyGoalHours: number,
): { schedule: PlannedReview[]; examGaps: Array<{ subjectId: string; examDate: string; prepDays: number }> } {
  const boundedDays = Math.min(30, Math.max(1, days));
  const capacityMinutes = Math.max(30, Math.floor(dailyGoalHours * 60));
  const schedule: PlannedReview[] = [];
  const examGaps = candidates
    .filter((candidate) => candidate.examDate)
    .map((candidate) => ({
      subjectId: candidate.subjectId,
      examDate: candidate.examDate as string,
      prepDays: Math.max(0, Math.round((new Date(`${candidate.examDate}T00:00:00Z`).getTime() - Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate())) / 86_400_000)),
    }))
    .filter((gap, index, list) => list.findIndex((other) => other.subjectId === gap.subjectId) === index)
    .sort((a, b) => a.examDate.localeCompare(b.examDate));

  const score = (candidate: ScheduleCandidate, dayOffset: number): number => {
    const examDays = candidate.examDate
      ? Math.max(0, Math.ceil((new Date(`${candidate.examDate}T00:00:00Z`).getTime() - fromDate.getTime()) / 86_400_000) - dayOffset)
      : 30;
    const urgency = 1 + 30 / Math.max(1, examDays + 3);
    const weakness = candidate.confidence === "Weak" ? 1.5 : candidate.confidence === "Shaky" ? 1.15 : 0.8;
    const unattempted = candidate.accuracy === null ? 1.2 : 1 + (1 - candidate.accuracy) * 0.75;
    const due = candidate.nextReviewAt && candidate.nextReviewAt <= dateOnly(new Date(fromDate.getTime() + dayOffset * 86_400_000)) ? 1.4 : 1;
    return candidate.unitMarks * weakness * unattempted * urgency * due * (candidate.completed ? 0.7 : 1);
  };

  for (let dayOffset = 0; dayOffset < boundedDays; dayOffset += 1) {
    const day = new Date(fromDate);
    day.setUTCDate(day.getUTCDate() + dayOffset);
    const dayString = dateOnly(day);
    let remaining = capacityMinutes;
    const ranked = candidates
      .filter((candidate) => !candidate.examDate || candidate.examDate >= dayString)
      .map((candidate) => ({ candidate, value: score(candidate, dayOffset) }))
      .sort((a, b) => b.value - a.value);

    for (const { candidate } of ranked) {
      if (remaining < 30) break;
      const minutes = Math.min(60, remaining);
      const reason = candidate.confidence === "Weak"
        ? "Weak confidence · prioritize retrieval"
        : candidate.nextReviewAt && candidate.nextReviewAt <= dayString
          ? "Spaced-repetition review due"
          : candidate.accuracy !== null && candidate.accuracy < 0.65
            ? "Practice accuracy needs attention"
            : `${candidate.unitMarks} unit marks · exam-gap priority`;
      schedule.push({
        date: dayString,
        chapterId: candidate.chapterId,
        subjectId: candidate.subjectId,
        chapterName: candidate.name,
        minutes,
        reason,
      });
      remaining -= minutes;
    }
  }

  return { schedule, examGaps };
}
