import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  MessageSquareText,
  Save,
} from "lucide-react";
import React, { useMemo, useState } from "react";
import {
  dbToUiConfidence,
  formatSubjectLabel,
  inferUnitLanguageSection,
  LANGUAGE_SECTIONS,
  LANGUAGE_SUBJECT_IDS,
  uiToDbConfidence,
  type ChapterChecklist,
  type ChapterRow,
  type ConfidenceDb,
  type ConfidenceUi,
  type LanguageSectionKey,
  type PracticeLaunchConfig,
  type StudentProfile,
  type TutorTriggerContext,
} from "@/types";

interface SyllabusViewProps {
  profile: StudentProfile;
  chapters: ChapterRow[];
  activeSubjects: string[];
  onUpdateChapter: (
    chapterId: string,
    patch: {
      completed?: boolean;
      confidence?: ConfidenceDb;
      checklist?: ChapterChecklist;
      notes?: string;
    },
  ) => Promise<void>;
  onLaunchPractice: (config: PracticeLaunchConfig) => void;
  onAskTutor: (ctx: TutorTriggerContext) => void;
}

export const SyllabusView: React.FC<SyllabusViewProps> = ({
  profile,
  chapters,
  activeSubjects,
  onUpdateChapter,
  onLaunchPractice,
  onAskTutor,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<string>(activeSubjects[0] ?? "math");
  const [selectedSection, setSelectedSection] = useState<"All" | LanguageSectionKey>("All");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);
  const [filterConfidence, setFilterConfidence] = useState<"All" | ConfidenceUi>("All");

  const effectiveSubject = activeSubjects.includes(selectedSubject)
    ? selectedSubject
    : (activeSubjects[0] ?? "math");

  const isLanguageSubject = LANGUAGE_SUBJECT_IDS.has(effectiveSubject);

  const sectionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!isLanguageSubject) return counts;
    for (const ch of chapters) {
      if (ch.subject_id !== effectiveSubject) continue;
      const sec = inferUnitLanguageSection(ch.subject_id, ch.unit_name);
      if (sec) counts[sec] = (counts[sec] ?? 0) + 1;
    }
    return counts;
  }, [chapters, effectiveSubject, isLanguageSubject]);

  const subjectChapters = useMemo(() => {
    return chapters.filter((c) => {
      if (c.subject_id !== effectiveSubject) return false;
      if (isLanguageSubject && selectedSection !== "All") {
        const sec = inferUnitLanguageSection(c.subject_id, c.unit_name);
        if (sec !== selectedSection) return false;
      }
      if (filterConfidence !== "All" && dbToUiConfidence(c.confidence) !== filterConfidence) {
        return false;
      }
      return true;
    });
  }, [chapters, effectiveSubject, filterConfidence, isLanguageSubject, selectedSection]);

  const units = useMemo(() => {
    const map = new Map<string, { unitName: string; marks: number; items: ChapterRow[] }>();
    for (const ch of subjectChapters) {
      const key = `${ch.unit_name}__${ch.unit_marks}`;
      if (!map.has(key)) {
        map.set(key, { unitName: ch.unit_name, marks: ch.unit_marks, items: [] });
      }
      map.get(key)!.items.push(ch);
    }
    return Array.from(map.values());
  }, [subjectChapters]);

  const subjectProgress = useMemo(() => {
    const allInSubject = chapters.filter((c) => c.subject_id === effectiveSubject);
    const done = allInSubject.filter((c) => c.completed).length;
    const boardReady = allInSubject.filter((c) => Boolean(c.checklist?.boardReady || c.checklist?.pyqs)).length;
    const pct = allInSubject.length > 0 ? Math.round((done / allInSubject.length) * 100) : 0;
    return { done, boardReady, total: allInSubject.length, pct };
  }, [chapters, effectiveSubject]);

  const toggleChecklist = async (ch: ChapterRow, key: "read" | "revised" | "boardReady") => {
    const currentBoardReady = Boolean(ch.checklist?.boardReady ?? ch.checklist?.pyqs);
    const nextChecklist: ChapterChecklist = {
      read: Boolean(ch.checklist?.read),
      revised: Boolean(ch.checklist?.revised),
      boardReady: currentBoardReady,
      [key]: key === "boardReady" ? !currentBoardReady : !ch.checklist?.[key],
    };
    const nextCompleted = Boolean(
      nextChecklist.read || nextChecklist.revised || nextChecklist.boardReady,
    );
    await onUpdateChapter(ch.id, { checklist: nextChecklist, completed: nextCompleted });
  };

  const changeConfidence = async (ch: ChapterRow, uiConf: ConfidenceUi) => {
    await onUpdateChapter(ch.id, { confidence: uiToDbConfidence(uiConf) });
  };

  const openNotes = (ch: ChapterRow) => {
    if (expandedId === ch.id) {
      setExpandedId(null);
      return;
    }
    setNoteDrafts((prev) => ({
      ...prev,
      [ch.id]: prev[ch.id] !== undefined ? prev[ch.id] : (ch.notes ?? ""),
    }));
    setExpandedId(ch.id);
  };

  const saveNotes = async (ch: ChapterRow) => {
    setSavingNoteId(ch.id);
    try {
      await onUpdateChapter(ch.id, { notes: noteDrafts[ch.id] ?? "" });
    } finally {
      setSavingNoteId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
            Syllabus Tracker
          </h1>
          <p className="text-[16px] text-[var(--text-secondary)] mt-1">
            Rationalised CBSE Class 10 · {subjectProgress.done}/{subjectProgress.total} started ·{" "}
            <span className="font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold">
              {subjectProgress.boardReady}/{subjectProgress.total} Board Ready
            </span>
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(["All", "Weak", "Okay", "Strong"] as const).map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => setFilterConfidence(level)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-[14px] font-semibold whitespace-nowrap transition-colors ${
                filterConfidence === level
                  ? "bg-indigo-600 border-indigo-600 text-white"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              {level}
            </button>
          ))}
        </div>
      </div>

      {/* 5 Active Subject Tabs + Language Section Filter + Progress Bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {activeSubjects.map((sid) => {
            const active = sid === effectiveSubject;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => {
                  setSelectedSubject(sid);
                  setSelectedSection("All");
                  setExpandedId(null);
                }}
                className={`min-h-[46px] px-4 rounded-xl border text-[15px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-950/30"
                    : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                }`}
              >
                {formatSubjectLabel(sid, profile.mathLevel)}
              </button>
            );
          })}
        </div>

        {/* Dedicated 4-Section Filter for English, French, Sanskrit & Hindi A/B */}
        {isLanguageSubject && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedSection("All")}
              className={`min-h-[40px] px-3.5 rounded-xl border text-[14px] font-semibold transition-colors ${
                selectedSection === "All"
                  ? "bg-emerald-600 border-emerald-600 text-white"
                  : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
              }`}
            >
              All Sections
            </button>
            {LANGUAGE_SECTIONS.map((sec) => {
              const active = selectedSection === sec;
              const count = sectionCounts[sec] ?? 0;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSelectedSection(sec)}
                  className={`min-h-[40px] px-3.5 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 transition-colors ${
                    active
                      ? "bg-emerald-600 border-emerald-600 text-white"
                      : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span>{sec}</span>
                  <span className="font-mono-num text-[12px] opacity-80">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="w-full h-2 rounded-full bg-[var(--bg-surface)] overflow-hidden border border-[var(--border-hairline)]">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-300"
            style={{ width: `${Math.max(subjectProgress.pct, 2)}%` }}
          />
        </div>
      </div>

      {/* Unit Sections */}
      {units.length === 0 ? (
        <div className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-8 text-center">
          <p className="text-[17px] text-[var(--text-secondary)]">
            No chapters match the current filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setFilterConfidence("All");
              setSelectedSection("All");
            }}
            className="mt-4 min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[15px] font-semibold"
          >
            Show All Chapters
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {units.map((unit) => (
            <section
              key={`${unit.unitName}-${unit.marks}`}
              className="bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl overflow-hidden"
            >
              <div className="px-5 sm:px-6 py-4 bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[18px] sm:text-[20px] font-bold text-[var(--text-primary)]">
                  {unit.unitName}
                </h2>
                <span className="font-mono-num text-[15px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {unit.marks} Marks
                </span>
              </div>

              <div className="divide-y divide-[var(--border-hairline)]">
                {unit.items.map((ch) => {
                  const uiConf = dbToUiConfidence(ch.confidence);
                  const isExpanded = expandedId === ch.id;
                  const readDone = Boolean(ch.checklist?.read);
                  const revisedDone = Boolean(ch.checklist?.revised);
                  const boardReadyDone = Boolean(ch.checklist?.boardReady ?? ch.checklist?.pyqs);
                  const langSec = inferUnitLanguageSection(ch.subject_id, ch.unit_name);

                  return (
                    <div key={ch.id} className="p-5 sm:px-6 space-y-4">
                      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-[18px] font-semibold text-[var(--text-primary)] leading-snug">
                            {ch.name}
                          </div>
                          <div className="text-[14px] text-[var(--text-secondary)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {langSec && (
                              <>
                                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                  {langSec}
                                </span>
                                <span className="text-[var(--text-muted)]">·</span>
                              </>
                            )}
                            {ch.high_yield && (
                              <>
                                <span className="text-indigo-600 dark:text-indigo-400 font-semibold">
                                  High-Yield
                                </span>
                                <span className="text-[var(--text-muted)]">·</span>
                              </>
                            )}
                            {ch.attempts > 0 && ch.accuracy !== null ? (
                              <span className="font-mono-num text-[var(--text-secondary)]">
                                {ch.accuracy}% quiz accuracy ({ch.avg_seconds}s avg)
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">
                                {boardReadyDone
                                  ? "Board Ready"
                                  : revisedDone
                                    ? "Revised"
                                    : readDone
                                      ? "Read once"
                                      : "Not started"}
                              </span>
                            )}
                          </div>
                          {ch.deleted_note && (
                            <p className="text-[14px] text-amber-600 dark:text-amber-400">
                              CBSE Deleted: {ch.deleted_note}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          {/* Chapter Status Checkboxes: Read / Revised / Board Ready */}
                          <div className="flex items-center gap-1.5">
                            {(
                              [
                                { key: "read", label: "Read", checked: readDone },
                                { key: "revised", label: "Revised", checked: revisedDone },
                                { key: "boardReady", label: "Board Ready", checked: boardReadyDone },
                              ] as const
                            ).map((box) => (
                              <button
                                key={box.key}
                                type="button"
                                onClick={() => toggleChecklist(ch, box.key)}
                                className={`min-h-[44px] px-3 rounded-xl border text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                                  box.checked
                                    ? "bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300"
                                    : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                                }`}
                              >
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center ${
                                    box.checked
                                      ? "bg-emerald-500 border-emerald-500 text-white"
                                      : "border-[var(--text-muted)]"
                                  }`}
                                >
                                  {box.checked && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                <span>{box.label}</span>
                              </button>
                            ))}
                          </div>

                          <div className="flex items-center rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-inset)] p-0.5">
                            {(["Weak", "Okay", "Strong"] as const).map((level) => {
                              const active = uiConf === level;
                              const activeStyle =
                                level === "Weak"
                                  ? "bg-red-500/15 text-red-600 dark:text-red-400"
                                  : level === "Okay"
                                    ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                                    : "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400";
                              return (
                                <button
                                  key={level}
                                  type="button"
                                  onClick={() => changeConfidence(ch, level)}
                                  className={`min-h-[40px] px-3 rounded-lg text-[14px] font-semibold transition-colors ${
                                    active
                                      ? activeStyle
                                      : "text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                                  }`}
                                >
                                  {level}
                                </button>
                              );
                            })}
                          </div>

                          <button
                            type="button"
                            onClick={() => openNotes(ch)}
                            aria-expanded={isExpanded}
                            className="min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[14px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <span>Notes</span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
                          <div>
                            <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-2">
                              Personal Chapter Notes, Formula Cues &amp; Mistake Reminders
                            </label>
                            <textarea
                              rows={3}
                              value={noteDrafts[ch.id] ?? ""}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({ ...prev, [ch.id]: e.target.value }))
                              }
                              placeholder="Write key NCERT points, tricky formulas, or marking-scheme reminders for this chapter..."
                              className="w-full p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] leading-[1.6]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="button"
                              disabled={savingNoteId === ch.id}
                              onClick={() => saveNotes(ch)}
                              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[15px] font-semibold flex items-center gap-2"
                            >
                              <Save className="w-4 h-4" />
                              <span>{savingNoteId === ch.id ? "Saving..." : "Save Notes"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onLaunchPractice({
                                  mode: "uploaded",
                                  subjectId: ch.subject_id,
                                  chapterId: ch.id,
                                  languageSection: langSec ?? undefined,
                                  autoStart: false,
                                })
                              }
                              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-indigo-500/40 text-indigo-600 dark:text-indigo-400 text-[15px] font-semibold flex items-center gap-1.5"
                            >
                              <span>Build Chapter PYQ Quiz</span>
                              <ArrowRight className="w-4 h-4" />
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                onAskTutor({
                                  mode: "explain_chapter",
                                  subjectId: ch.subject_id,
                                  chapterId: ch.id,
                                  label: ch.name,
                                  initialPrompt: `Explain "${ch.name}" clearly per CBSE Class 10 NCERT guidelines: key concepts, must-memorize formulas/dates/points, and the most frequently asked PYQ patterns.`,
                                })
                              }
                              className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[15px] font-semibold flex items-center gap-2"
                            >
                              <MessageSquareText className="w-4 h-4 text-indigo-500 dark:text-indigo-400" />
                              <span>Explain with Study Bot</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
