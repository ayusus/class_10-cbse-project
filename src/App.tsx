import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArchiveView } from "@/components/ArchiveView";
import { LeaderboardView } from "@/components/LeaderboardView";
import { Onboarding } from "@/components/Onboarding";
import { PracticeView } from "@/components/PracticeView";
import { ProfileModal, type SettingsTabId } from "@/components/ProfileModal";
import { QuickRevisionView } from "@/components/QuickRevisionView";
import { StudyTimerSidebar, type FocusTimerController } from "@/components/StudyTimerSidebar";
import { SyllabusView } from "@/components/SyllabusView";
import { TodayView } from "@/components/TodayView";
import { TopBar } from "@/components/TopBar";
import { TutorDrawer } from "@/components/TutorDrawer";
import { VaultView } from "@/components/VaultView";
import { useFirebase } from "@/contexts/FirebaseContext";
import {
  applySettingsToDocument,
  getThemeOption,
  loadAppSettings,
  saveAppSettings,
  type AppSettings,
} from "@/data/themes";
import { api, setAuthRecoveryHandler, setAuthToken } from "@/lib/api";
import {
  getDailyAutoSaveHistory,
  getLatestAutoBackup,
  saveAutoBackupSnapshot,
  type DailyProgressCheckpoint,
} from "@/lib/autoSave";
import { normalizeBoardExamDate } from "@/lib/boardDate";
import type {
  CatalogResponse,
  ChapterChecklist,
  ChapterRow,
  ConfidenceDb,
  MainTab,
  MathLevel,
  OverviewResponse,
  PaperItem,
  PaperStatus,
  PracticeLaunchConfig,
  PyqQuestion,
  SecondLanguageId,
  StudentProfile,
  StudyTask,
  TutorTriggerContext,
} from "@/types";

function playCompletionChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.18);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  } catch {
    // Ignore audio context restrictions
  }
}

function synthesizeChaptersFromCatalog(
  catalog: CatalogResponse | null,
  secondLanguage: SecondLanguageId,
): ChapterRow[] {
  if (!catalog) return [];
  const chosenLang = catalog.languageOptions.find((l) => l.id === secondLanguage);
  const subjects = [...catalog.compulsorySubjects, ...(chosenLang ? [chosenLang] : [])];
  const rows: ChapterRow[] = [];
  for (const subj of subjects) {
    for (const unit of subj.units) {
      for (const ch of unit.chapters) {
        rows.push({
          id: ch.id,
          subject_id: subj.id,
          subject_name: subj.name,
          unit_name: unit.unit,
          unit_marks: unit.marks,
          name: ch.name,
          high_yield: ch.highYield,
          deleted_note: ch.deletedNote ?? null,
          completed: false,
          confidence: "Shaky",
          pinned: false,
          checklist: {},
          notes: "",
          last_review_at: null,
          next_review_at: null,
          pyq_total: 0,
          pyq_solved: 0,
          pyq_missed: 0,
          attempts: 0,
          accuracy: null,
          avg_seconds: 0,
        });
      }
    }
  }
  return rows;
}

function normalizeProfile(p: StudentProfile): StudentProfile {
  return {
    ...p,
    firstExamDate: normalizeBoardExamDate(p.firstExamDate),
  };
}

export const App: React.FC = () => {
  const {
    authReady,
    user: firebaseUser,
    syncProgressToCloud,
    restoreProgressFromCloud,
  } = useFirebase();
  const [booting, setBooting] = useState(true);
  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [activeTab, setActiveTab] = useState<MainTab>("today");

  // Persistent App Settings & 10-Theme Customization
  const [settings, setSettings] = useState<AppSettings>(() => loadAppSettings());

  useEffect(() => {
    applySettingsToDocument(settings);
    saveAppSettings(settings);
  }, [settings]);

  // Workspace data + public catalog fallback so Syllabus is NEVER blank
  const [catalogData, setCatalogData] = useState<CatalogResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [chapters, setChapters] = useState<ChapterRow[]>([]);
  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [questions, setQuestions] = useState<PyqQuestion[]>([]);
  const [papers, setPapers] = useState<PaperItem[]>([]);

  // Daily Auto-Save tracking
  const [lastAutoSavedAt, setLastAutoSavedAt] = useState<string | null>(
    () => getLatestAutoBackup()?.savedAt ?? null,
  );
  const [dailyCheckpoints, setDailyCheckpoints] = useState<DailyProgressCheckpoint[]>(() =>
    getDailyAutoSaveHistory(),
  );
  const autoSaveEnabledRef = useRef(settings.autoSaveEnabled);
  autoSaveEnabledRef.current = settings.autoSaveEnabled;
  const profileRef = useRef<StudentProfile | null>(null);
  profileRef.current = profile;

  // Overlays & cross-tab triggers
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>("appearance");
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorContext, setTutorContext] = useState<TutorTriggerContext | null>(null);
  const [launchPracticeConfig, setLaunchPracticeConfig] = useState<PracticeLaunchConfig | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Persistent Customizable Side Study Timer
  const [timerMode, setTimerMode] = useState<"study" | "break">("study");
  const [timerTotalMins, setTimerTotalMins] = useState(() => settings.defaultStudyMinutes);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(() => settings.defaultStudyMinutes * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);
  const [timerLinkedTask, setTimerLinkedTask] = useState<StudyTask | null>(null);
  const [timerLinkedChapterId, setTimerLinkedChapterId] = useState<string | null>(null);
  const timerStartedAtRef = useRef<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3400);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Fetch public CBSE catalog once on mount so Syllabus & Practice ALWAYS have complete chapter lists
  useEffect(() => {
    api
      .getCatalog()
      .then((res) => setCatalogData(res))
      .catch(() => {
        // Non-fatal; live /chapters handles primary data
      });
  }, []);

  // Register transparent 401 auto-recovery so NO button or AI call ever gets stuck on "Authentication required."
  useEffect(() => {
    setAuthRecoveryHandler(async () => {
      try {
        const sess = await api.getSession();
        if (sess.authenticated && sess.accessToken) {
          setAuthToken(sess.accessToken);
          return true;
        }
        const current = profileRef.current;
        const latest = getLatestAutoBackup();
        const displayName = current?.displayName || latest?.displayName || "Student";
        const mathLevel: MathLevel =
          (current?.mathLevel ?? latest?.mathLevel) === "Basic" ? "Basic" : "Standard";
        const rawLang = current?.secondLanguage ?? latest?.secondLanguage ?? "french";
        const secondLanguage = (
          ["french", "hindi-a", "hindi-b", "sanskrit"].includes(rawLang) ? rawLang : "french"
        ) as SecondLanguageId;

        const started = await api.quickStart({ displayName, mathLevel, secondLanguage });
        setAuthToken(started.accessToken);
        if (latest?.backup) {
          try {
            await api.importBackup(latest.backup);
          } catch {
            // Keep fresh session even if snapshot restore fails
          }
        }
        return true;
      } catch {
        return false;
      }
    });
    return () => setAuthRecoveryHandler(null);
  }, []);

  const performAutoSaveSnapshot = useCallback(async (force = false): Promise<void> => {
    if (!force && !autoSaveEnabledRef.current) return;
    if (!profileRef.current) return;
    try {
      const backup = await api.exportBackup();
      const saved = saveAutoBackupSnapshot(backup);
      if (saved) {
        setLastAutoSavedAt(saved.savedAt);
        setDailyCheckpoints(getDailyAutoSaveHistory());
      }
    } catch {
      // Non-fatal background sync error
    }
  }, []);

  // Resilient workspace loader: Promise.allSettled guarantees one hiccup never empties Syllabus or Papers
  const loadWorkspaceData = useCallback(
    async (triggerAutoSave = true) => {
      const currentProf = profileRef.current;
      const [ovRes, chRes, taskRes, qRes, paperRes] = await Promise.allSettled([
        api.getOverview(),
        api.getChapters(undefined, currentProf?.secondLanguage, currentProf?.mathLevel),
        api.getTasks(),
        api.getQuestions({ limit: 150 }),
        api.getPapers({
          secondLanguage: currentProf?.secondLanguage,
          mathLevel: currentProf?.mathLevel,
        }),
      ]);

      if (ovRes.status === "fulfilled") {
        const normalized = normalizeProfile(ovRes.value.profile);
        setOverview({ ...ovRes.value, profile: normalized });
        setProfile(normalized);
        profileRef.current = normalized;
      }
      if (chRes.status === "fulfilled" && chRes.value.chapters.length > 0) {
        setChapters(chRes.value.chapters);
      }
      if (taskRes.status === "fulfilled") {
        setTasks(taskRes.value.tasks);
      }
      if (qRes.status === "fulfilled") {
        setQuestions(qRes.value.questions);
      }
      if (paperRes.status === "fulfilled") {
        setPapers(paperRes.value.papers);
      }

      if (triggerAutoSave && autoSaveEnabledRef.current) {
        void performAutoSaveSnapshot(false);
      }
    },
    [performAutoSaveSnapshot],
  );

  // Restore HttpOnly cookie session OR auto-recover from daily browser snapshot so data is NEVER erased
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const sess = await api.getSession();
        if (active && sess.authenticated && sess.accessToken && sess.profile) {
          const normalized = normalizeProfile(sess.profile);
          setAuthToken(sess.accessToken);
          setProfile(normalized);
          profileRef.current = normalized;
          await loadWorkspaceData(true);
          return;
        }

        // Fallback zero-loss recovery: if server restarted or container reset, seamlessly restore from auto-saved daily snapshot
        const latest = getLatestAutoBackup();
        if (active && latest && latest.backup) {
          const validLang = (
            ["french", "hindi-a", "hindi-b", "sanskrit"].includes(latest.secondLanguage)
              ? latest.secondLanguage
              : "french"
          ) as SecondLanguageId;
          const started = await api.quickStart({
            displayName: latest.displayName || "Student",
            mathLevel: latest.mathLevel === "Basic" ? "Basic" : "Standard",
            secondLanguage: validLang,
          });
          setAuthToken(started.accessToken);
          const restored = await api.importBackup(latest.backup);
          if (active) {
            const normalized = normalizeProfile(restored.profile);
            setProfile(normalized);
            profileRef.current = normalized;
            await loadWorkspaceData(true);
            showToast(`Welcome back, ${normalized.displayName}! Your saved progress was restored automatically.`);
          }
        }
      } catch {
        // Fresh onboarding flow if no session and no saved snapshot
      } finally {
        if (active) setBooting(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspaceData, showToast]);

  // Periodic background daily auto-save + save when leaving/hiding tab
  useEffect(() => {
    if (!profile || !settings.autoSaveEnabled) return;
    const intervalId = window.setInterval(() => {
      void performAutoSaveSnapshot(false);
    }, 120_000);
    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        void performAutoSaveSnapshot(false);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [profile, settings.autoSaveEnabled, performAutoSaveSnapshot]);

  // Customizable Study Timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          if (settings.timerSound) {
            playCompletionChime();
          }
          if (timerMode === "study") {
            setSessionsCompleted((c) => c + 1);
            showToast("Study session complete! Click Log Study Session to record your minutes.");
          } else {
            showToast("Break complete! Ready for your next study block.");
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, timerMode, settings.timerSound, showToast]);

  const activeSubjects = useMemo(() => {
    if (!profile) return ["english", "math", "science", "sst", "french"];
    return ["english", "math", "science", "sst", profile.secondLanguage];
  }, [profile]);

  // Instant catalog fallback ensures Syllabus & Practice ALWAYS display all 5 active subjects & chapters
  const effectiveChapters = useMemo(() => {
    if (chapters.length > 0) return chapters;
    return synthesizeChaptersFromCatalog(catalogData, profile?.secondLanguage ?? "french");
  }, [chapters, catalogData, profile?.secondLanguage]);

  const handleSyncCloudNow = useCallback(
    async (force = true): Promise<boolean> => {
      if (!authReady || !firebaseUser || !profileRef.current) return false;
      const attempts = overview?.questions.attempts ?? 0;
      const correct = overview?.questions.correct ?? 0;
      const accuracyPct = attempts > 0 ? Math.round((correct / attempts) * 100) : 0;
      return syncProgressToCloud(
        {
          profile: profileRef.current,
          chapters: effectiveChapters,
          papers,
          questionsSolved: overview?.questions.solved ?? 0,
          minutesLogged: overview?.minutesThisWeek ?? 0,
          accuracyPct,
        },
        { force },
      );
    },
    [authReady, firebaseUser, effectiveChapters, papers, overview, syncProgressToCloud],
  );

  // Debounced automatic cloud progress sync when signed in with Google (skips no-op writes)
  const cloudSyncFingerprint = useMemo(() => {
    if (!profile) return "";
    const chDone = effectiveChapters.filter((c) => c.completed).length;
    const pDone = papers.filter((p) => p.status === "Solved" || p.status === "Done").length;
    return [
      profile.displayName,
      profile.mathLevel,
      profile.secondLanguage,
      profile.targetPercentage,
      profile.dailyGoalHours,
      profile.firstExamDate ?? "",
      chDone,
      pDone,
      overview?.questions.solved ?? 0,
      overview?.minutesThisWeek ?? 0,
      overview?.questions.correct ?? 0,
      overview?.questions.attempts ?? 0,
    ].join("|");
  }, [profile, effectiveChapters, papers, overview]);

  useEffect(() => {
    if (!authReady || !firebaseUser || !profile || !cloudSyncFingerprint) return;
    const timer = window.setTimeout(() => {
      void handleSyncCloudNow(false);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [authReady, firebaseUser, profile, cloudSyncFingerprint, handleSyncCloudNow]);

  const handleRestoreFromCloud = useCallback(async () => {
    try {
      const restored = await restoreProgressFromCloud();
      if (!restored) {
        showToast("No cloud backup found yet. Click Sync & Refresh to save your current progress.");
        return;
      }

      if (Object.keys(restored.profilePatch).length > 0 || Object.keys(restored.subjectTargets).length > 0) {
        const updated = normalizeProfile(
          await api.updateProfile({
            ...restored.profilePatch,
            ...(Object.keys(restored.subjectTargets).length > 0
              ? { subjectTargets: restored.subjectTargets }
              : {}),
          }),
        );
        setProfile(updated);
        profileRef.current = updated;
      }

      const chapterIdsToUpdate = new Set([
        ...Object.keys(restored.completedChapters),
        ...Object.keys(restored.chapterConfidence),
      ]);
      const chapterUpdates = Array.from(chapterIdsToUpdate).map((chapterId) => {
        const patch: { completed?: boolean; confidence?: ConfidenceDb } = {};
        if (restored.completedChapters[chapterId]) patch.completed = true;
        if (restored.chapterConfidence[chapterId]) patch.confidence = restored.chapterConfidence[chapterId];
        return api.updateChapterProgress(chapterId, patch);
      });

      const paperUpdates = Object.entries(restored.solvedPapers).map(([paperId, status]) => {
        const validStatus = (
          status === "Read" || status === "Solved" || status === "Done" ? status : "Not Started"
        ) as PaperStatus;
        return api.updatePaperStatus(paperId, validStatus);
      });

      await Promise.allSettled([...chapterUpdates, ...paperUpdates]);
      await loadWorkspaceData(true);
      showToast("Cloud progress restored from your Google account.");
    } catch {
      showToast("Could not restore cloud progress right now.");
    }
  }, [restoreProgressFromCloud, loadWorkspaceData, showToast]);

  const missedCount = useMemo(
    () => questions.filter((q) => q.status === "Mistake").length,
    [questions],
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        if (patch.themeId && patch.themeId !== prev.themeId) {
          const opt = getThemeOption(patch.themeId);
          showToast(`Theme switched to ${opt.name}.`);
        }
        if (patch.defaultStudyMinutes && !timerRunning && timerMode === "study") {
          setTimerTotalMins(patch.defaultStudyMinutes);
          setTimerSecondsLeft(patch.defaultStudyMinutes * 60);
        }
        if (patch.defaultBreakMinutes && !timerRunning && timerMode === "break") {
          setTimerTotalMins(patch.defaultBreakMinutes);
          setTimerSecondsLeft(patch.defaultBreakMinutes * 60);
        }
        return next;
      });
    },
    [showToast, timerRunning, timerMode],
  );

  const handleOnboarding = async (input: {
    displayName: string;
    mathLevel: MathLevel;
    secondLanguage: SecondLanguageId;
  }) => {
    const res = await api.quickStart(input);
    const normalized = normalizeProfile(res.profile);
    setProfile(normalized);
    profileRef.current = normalized;
    await loadWorkspaceData(true);
    showToast(`Welcome, ${normalized.displayName}! Auto-save is active for all your daily progress.`);
  };

  const handleSaveProfile = async (patch: Partial<StudentProfile>) => {
    const updated = normalizeProfile(await api.updateProfile(patch));
    setProfile(updated);
    profileRef.current = updated;
    await loadWorkspaceData(true);
  };

  const handleSaveSubjectTargets = async (
    subjectTargets: Record<string, number>,
    targetPercentage?: number,
  ) => {
    try {
      const payload: { subjectTargets: Record<string, number>; targetPercentage?: number } = {
        subjectTargets,
      };
      if (typeof targetPercentage === "number" && Number.isFinite(targetPercentage)) {
        payload.targetPercentage = Math.max(1, Math.min(100, Math.round(targetPercentage * 100) / 100));
      }
      const updated = normalizeProfile(await api.updateProfile(payload));
      setProfile(updated);
      profileRef.current = updated;
      void loadWorkspaceData(true);
      showToast(
        `Saved board exam targets — Aggregate: ${Number(updated.targetPercentage).toFixed(2).replace(/\.?0+$/, "")}%`,
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save board exam targets.");
    }
  };

  const handleAddTask = async (input: {
    title: string;
    subjectId: string;
    chapterId: string | null;
    type: string;
    dueDate: string;
    priority: "High" | "Medium";
    durationMinutes?: number;
  }) => {
    try {
      const created = await api.createTask({
        title: input.title,
        subjectId: input.subjectId,
        chapterId: input.chapterId,
        type: input.type || "Study Target",
        dueDate: input.dueDate,
        durationMinutes: input.durationMinutes ?? settings.defaultStudyMinutes,
        priority: input.priority,
      });
      setTasks((prev) => [created, ...prev]);
      showToast(`Added target: ${input.title}`);
      void loadWorkspaceData(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add target right now.");
    }
  };

  const handleUpdateTaskType = async (taskId: string, type: string, completed?: boolean) => {
    const prevTasks = tasks;
    setTasks((curr) =>
      curr.map((t) =>
        t.id === taskId
          ? {
              ...t,
              task_type: type,
              ...(completed !== undefined
                ? { completed_at: completed ? new Date().toISOString() : null }
                : {}),
            }
          : t,
      ),
    );
    try {
      await api.updateTask(taskId, { type });
      if (completed !== undefined) {
        await api.toggleTaskComplete(taskId, completed);
      }
      void loadWorkspaceData(true);
    } catch (err) {
      setTasks(prevTasks);
      showToast(err instanceof Error ? err.message : "Could not update target.");
    }
  };

  const handleToggleTask = async (taskId: string, completed: boolean) => {
    const prevTasks = tasks;
    setTasks((curr) =>
      curr.map((t) =>
        t.id === taskId
          ? { ...t, completed_at: completed ? new Date().toISOString() : null }
          : t,
      ),
    );
    try {
      await api.toggleTaskComplete(taskId, completed);
      void loadWorkspaceData(true);
    } catch (err) {
      setTasks(prevTasks);
      showToast(err instanceof Error ? err.message : "Could not update target status.");
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    const prevTasks = tasks;
    setTasks((curr) => curr.filter((t) => t.id !== taskId));
    if (timerLinkedTask?.id === taskId) {
      setTimerLinkedTask(null);
    }
    try {
      await api.deleteTask(taskId);
      showToast("Target removed.");
      void loadWorkspaceData(true);
    } catch (err) {
      setTasks(prevTasks);
      showToast(err instanceof Error ? err.message : "Could not delete target.");
    }
  };

  // Instant optimistic updates on Syllabus checkboxes, confidence toggles, and notes
  const handleUpdateChapter = async (
    chapterId: string,
    patch: {
      completed?: boolean;
      confidence?: ConfidenceDb;
      checklist?: ChapterChecklist;
      notes?: string;
    },
  ) => {
    const baseList = effectiveChapters;
    const prevChapters = chapters;
    const updatedList = baseList.map((ch) =>
      ch.id === chapterId
        ? {
            ...ch,
            ...(patch.completed !== undefined ? { completed: patch.completed } : {}),
            ...(patch.confidence !== undefined ? { confidence: patch.confidence } : {}),
            ...(patch.checklist !== undefined ? { checklist: patch.checklist } : {}),
            ...(patch.notes !== undefined ? { notes: patch.notes } : {}),
          }
        : ch,
    );
    setChapters(updatedList);

    try {
      await api.updateChapterProgress(chapterId, patch);
      if (patch.notes !== undefined) {
        showToast("Chapter notes saved.");
      }
      void loadWorkspaceData(true);
    } catch (err) {
      setChapters(prevChapters);
      showToast(err instanceof Error ? err.message : "Could not save chapter update.");
    }
  };

  // Instant optimistic updates on Paper Solve / Not Started buttons
  const handleUpdatePaperStatus = async (paperId: string, status: PaperStatus) => {
    const prevPapers = papers;
    setPapers((curr) =>
      curr.map((p) =>
        p.id === paperId ? { ...p, status, updatedAt: new Date().toISOString() } : p,
      ),
    );
    try {
      await api.updatePaperStatus(paperId, status);
      showToast(`Paper marked as ${status}.`);
      void loadWorkspaceData(true);
    } catch (err) {
      setPapers(prevPapers);
      showToast(err instanceof Error ? err.message : "Could not update paper status.");
    }
  };

  const handleAddPaperTarget = async (paper: PaperItem) => {
    try {
      const created = await api.createTask({
        title: `Solve ${paper.title}`,
        subjectId: paper.subjectId,
        chapterId: null,
        type: "Paper: Solve",
        dueDate: new Date().toISOString().slice(0, 10),
        durationMinutes: paper.durationMinutes || 180,
        priority: "High",
      });
      setTasks((prev) => [created, ...prev]);
      showToast(`Added "Solve ${paper.title}" to Today's Targets.`);
      void loadWorkspaceData(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not add paper target.");
    }
  };

  const handleRestoreCheckpoint = async (checkpoint: DailyProgressCheckpoint) => {
    const res = await api.importBackup(checkpoint.backup);
    const normalized = normalizeProfile(res.profile);
    setProfile(normalized);
    profileRef.current = normalized;
    await loadWorkspaceData(true);
    showToast(`Restored saved progress from ${checkpoint.date}.`);
  };

  const timerController: FocusTimerController = useMemo(
    () => ({
      secondsLeft: timerSecondsLeft,
      totalMinutes: timerTotalMins,
      mode: timerMode,
      running: timerRunning,
      sessionsCompleted,
      linkedTask: timerLinkedTask,
      linkedChapterId: timerLinkedChapterId,
      selectMode: (mode: "study" | "break", minutes: number) => {
        setTimerRunning(false);
        setTimerMode(mode);
        setTimerTotalMins(minutes);
        setTimerSecondsLeft(minutes * 60);
      },
      startForTask: (task: StudyTask) => {
        const mins = Math.max(
          10,
          Math.min(180, task.duration_minutes || settings.defaultStudyMinutes || 45),
        );
        setTimerLinkedTask(task);
        setTimerLinkedChapterId(task.chapter_id);
        setTimerMode("study");
        setTimerTotalMins(mins);
        setTimerSecondsLeft(mins * 60);
        timerStartedAtRef.current = new Date().toISOString();
        setTimerRunning(true);
        showToast(`${mins}m Study Timer started for "${task.title}".`);
      },
      setLinkedChapterId: (cid: string | null) => {
        setTimerLinkedTask(null);
        setTimerLinkedChapterId(cid);
      },
      toggleRunning: () => {
        setTimerRunning((prev) => {
          if (!prev && !timerStartedAtRef.current) {
            timerStartedAtRef.current = new Date().toISOString();
          }
          return !prev;
        });
      },
      reset: () => {
        setTimerRunning(false);
        setTimerSecondsLeft(timerTotalMins * 60);
        timerStartedAtRef.current = null;
      },
      completeAndLog: async (markTaskDone: boolean) => {
        const elapsedMinutes = Math.max(
          1,
          Math.round((timerTotalMins * 60 - timerSecondsLeft) / 60) || timerTotalMins,
        );
        const completedAt = new Date().toISOString();
        const startedAt =
          timerStartedAtRef.current ??
          new Date(Date.now() - elapsedMinutes * 60_000).toISOString();

        try {
          await api.logFocusSession({
            taskId: timerLinkedTask?.id ?? null,
            chapterId: timerLinkedChapterId ?? timerLinkedTask?.chapter_id ?? null,
            subjectId: timerLinkedTask?.subject_id ?? null,
            minutes: Math.min(240, elapsedMinutes),
            startedAt,
            completedAt,
            markTaskDone,
          });
          setTimerRunning(false);
          setSessionsCompleted((c) => c + 1);
          setTimerSecondsLeft(timerTotalMins * 60);
          timerStartedAtRef.current = null;
          if (markTaskDone) setTimerLinkedTask(null);
          await loadWorkspaceData(true);
          showToast(`Logged & auto-saved ${elapsedMinutes} minutes of focused study.`);
        } catch (err) {
          showToast(err instanceof Error ? err.message : "Could not log study session right now.");
        }
      },
    }),
    [
      timerSecondsLeft,
      timerTotalMins,
      timerMode,
      timerRunning,
      sessionsCompleted,
      timerLinkedTask,
      timerLinkedChapterId,
      settings.defaultStudyMinutes,
      loadWorkspaceData,
      showToast,
    ],
  );

  const handleLaunchPractice = useCallback((config: PracticeLaunchConfig) => {
    setLaunchPracticeConfig(config);
    setActiveTab("practice");
  }, []);

  const handleAskTutor = useCallback((ctx: TutorTriggerContext) => {
    setTutorContext(ctx);
    setTutorOpen(true);
  }, []);

  const openSettingsAt = useCallback((tab: SettingsTabId) => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  }, []);

  const handleOpenThemes = useCallback(() => openSettingsAt("appearance"), [openSettingsAt]);
  const handleOpenProfileSettings = useCallback(() => openSettingsAt("profile"), [openSettingsAt]);
  const handleOpenCloudTab = useCallback(() => setActiveTab("leaderboard"), []);
  const handleConsumeLaunchConfig = useCallback(() => setLaunchPracticeConfig(null), []);
  const handleDataChanged = useCallback(() => loadWorkspaceData(true), [loadWorkspaceData]);
  const handleSyncNowFromView = useCallback(() => handleSyncCloudNow(true), [handleSyncCloudNow]);

  if (booting) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] flex flex-col">
        <div className="h-[68px] border-b border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl animate-skeleton" />
            <div className="w-44 h-5 rounded-lg animate-skeleton" />
          </div>
          <div className="hidden md:flex items-center gap-2">
            {[72, 82, 76, 68, 82, 76].map((w, i) => (
              <div key={i} className="h-9 rounded-xl animate-skeleton" style={{ width: w }} />
            ))}
          </div>
          <div className="w-28 h-10 rounded-xl animate-skeleton" />
        </div>
        <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex flex-col lg:flex-row gap-6">
          <div className="w-full lg:w-[320px] h-[420px] rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-4 shrink-0">
            <div className="w-32 h-5 rounded-lg animate-skeleton" />
            <div className="w-40 h-40 rounded-full mx-auto animate-skeleton" />
            <div className="h-11 rounded-xl animate-skeleton" />
          </div>
          <div className="flex-1 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[0, 1, 2, 3].map((k) => (
                <div
                  key={k}
                  className="h-28 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3"
                >
                  <div className="w-24 h-3.5 rounded animate-skeleton" />
                  <div className="w-16 h-7 rounded-lg animate-skeleton" />
                </div>
              ))}
            </div>
            <div className="h-72 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
              <div className="w-48 h-6 rounded-lg animate-skeleton" />
              <div className="h-12 rounded-xl animate-skeleton" />
              <div className="h-12 rounded-xl animate-skeleton" />
              <div className="h-12 rounded-xl animate-skeleton" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <Onboarding onComplete={handleOnboarding} />;
  }

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col selection:bg-indigo-500/30 selection:text-indigo-200">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        themeId={settings.themeId}
        onOpenThemes={handleOpenThemes}
        onOpenSettings={handleOpenProfileSettings}
        missedCount={missedCount}
        cloudConnected={Boolean(firebaseUser)}
        onOpenCloud={handleOpenCloudTab}
        avatarDataUrl={settings.avatarDataUrl}
      />

      {/* Two-Column Shell: Persistent Customizable Study Timer + Main Content */}
      <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col lg:flex-row gap-6 items-start pb-24">
        <StudyTimerSidebar
          profile={profile}
          overview={overview}
          chapters={effectiveChapters}
          timer={timerController}
          onEditProfile={handleOpenProfileSettings}
        />

        <main className="flex-1 w-full min-w-0">
          <div key={activeTab} className="animate-view-enter">
          {activeTab === "today" && (
            <TodayView
              profile={profile}
              overview={overview}
              tasks={tasks}
              chapters={effectiveChapters}
              papers={papers}
              activeSubjects={activeSubjects}
              activeTimerTaskId={timerRunning ? timerLinkedTask?.id ?? null : null}
              onStartTaskTimer={timerController.startForTask}
              onAddTask={handleAddTask}
              onUpdateTaskType={handleUpdateTaskType}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
              onSaveSubjectTargets={handleSaveSubjectTargets}
              onLaunchPractice={handleLaunchPractice}
              onAskTutor={handleAskTutor}
              onNotify={showToast}
            />
          )}

          {activeTab === "syllabus" && (
            <SyllabusView
              profile={profile}
              chapters={effectiveChapters}
              activeSubjects={activeSubjects}
              onUpdateChapter={handleUpdateChapter}
              onLaunchPractice={handleLaunchPractice}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeTab === "practice" && (
            <PracticeView
              profile={profile}
              chapters={effectiveChapters}
              activeSubjects={activeSubjects}
              missedCount={missedCount}
              defaultSstIncludeInText={settings.sstIncludeInTextDefault}
              launchConfig={launchPracticeConfig}
              onConsumeLaunchConfig={handleConsumeLaunchConfig}
              onDataChanged={handleDataChanged}
              onAskTutor={handleAskTutor}
              onNotify={showToast}
            />
          )}

          {activeTab === "archive" && (
            <ArchiveView
              profile={profile}
              chapters={effectiveChapters}
              papers={papers}
              activeSubjects={activeSubjects}
              onUpdatePaperStatus={handleUpdatePaperStatus}
              onAddPaperTarget={handleAddPaperTarget}
              onLaunchPractice={handleLaunchPractice}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeTab === "revision" && (
            <QuickRevisionView
              profile={profile}
              activeSubjects={activeSubjects}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeTab === "vault" && (
            <VaultView
              profile={profile}
              chapters={effectiveChapters}
              papers={papers}
              activeSubjects={activeSubjects}
              onUpdatePaperStatus={handleUpdatePaperStatus}
              onAddPaperTarget={handleAddPaperTarget}
              onLaunchPractice={handleLaunchPractice}
              onAskTutor={handleAskTutor}
            />
          )}

          {activeTab === "leaderboard" && (
            <LeaderboardView
              profile={profile}
              overview={overview}
              chapters={effectiveChapters}
              papers={papers}
              onSyncNow={handleSyncNowFromView}
              onRestoreFromCloud={handleRestoreFromCloud}
              onNotify={showToast}
              localAvatarUrl={settings.avatarDataUrl}
            />
          )}
          </div>
        </main>
      </div>

      {settingsOpen && (
        <ProfileModal
          profile={profile}
          settings={settings}
          initialTab={settingsTab}
          lastAutoSavedAt={lastAutoSavedAt}
          dailyCheckpoints={dailyCheckpoints}
          onClose={() => setSettingsOpen(false)}
          onSaveProfile={handleSaveProfile}
          onUpdateSettings={handleUpdateSettings}
          onSaveSnapshotNow={async () => {
            await performAutoSaveSnapshot(true);
            showToast("Daily progress snapshot saved.");
          }}
          onRestoreCheckpoint={handleRestoreCheckpoint}
          onBackupRestored={async (restoredProfile) => {
            const normalized = normalizeProfile(restoredProfile);
            setProfile(normalized);
            profileRef.current = normalized;
            await loadWorkspaceData(true);
          }}
          onCloudSyncNow={() => handleSyncCloudNow(true)}
          onCloudRestoreNow={handleRestoreFromCloud}
          onNotify={showToast}
        />
      )}

      {/* Floating Bottom-Right CBSE Study Bot */}
      <TutorDrawer
        open={tutorOpen}
        profile={profile}
        context={tutorContext}
        onToggle={() => setTutorOpen((v) => !v)}
        onClose={() => setTutorOpen(false)}
        onClearContext={() => setTutorContext(null)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 px-5 py-3.5 rounded-xl bg-[var(--bg-surface)] border border-emerald-500/50 text-[var(--text-primary)] text-[15px] font-medium shadow-xl max-w-sm"
        >
          {toast}
        </div>
      )}
    </div>
  );
};

export default App;
