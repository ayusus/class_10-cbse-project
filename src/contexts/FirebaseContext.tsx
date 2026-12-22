import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from "firebase/firestore";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { auth, db, googleProvider, handleFirestoreError, OperationType } from "@/lib/firebase";
import {
  clampNumber,
  computeReadinessScore,
  sanitizeDisplayName,
  sanitizeExamDate,
  sanitizePhotoUrl,
} from "@/lib/leaderboardScore";
import type { ChapterRow, ConfidenceDb, MathLevel, PaperItem, SecondLanguageId, StudentProfile } from "@/types";

export interface LeaderboardEntry {
  uid: string;
  displayName: string;
  photoURL: string;
  mathLevel: MathLevel;
  secondLanguage: SecondLanguageId;
  readinessScore: number;
  chaptersCompleted: number;
  chaptersTotal: number;
  papersSolved: number;
  questionsSolved: number;
  minutesLogged: number;
  accuracyPct: number;
  updatedAtMs: number;
}

export interface CloudSyncInput {
  profile: StudentProfile;
  chapters: ChapterRow[];
  papers: PaperItem[];
  questionsSolved: number;
  minutesLogged: number;
  accuracyPct: number;
}

export interface CloudRestoredData {
  profilePatch: Partial<StudentProfile>;
  subjectTargets: Record<string, number>;
  completedChapters: Record<string, boolean>;
  chapterConfidence: Record<string, ConfidenceDb>;
  solvedPapers: Record<string, string>;
}

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  signingIn: boolean;
  authError: string | null;
  syncing: boolean;
  lastCloudSyncAt: string | null;
  cloudSyncError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  signOutGoogle: () => Promise<void>;
  syncProgressToCloud: (input: CloudSyncInput, options?: { force?: boolean }) => Promise<boolean>;
  restoreProgressFromCloud: () => Promise<CloudRestoredData | null>;
  fetchLeaderboard: () => Promise<LeaderboardEntry[]>;
  clearErrors: () => void;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function normalizeMathLevel(val: unknown): MathLevel {
  return val === "Basic" ? "Basic" : "Standard";
}

function normalizeLanguage(val: unknown): SecondLanguageId {
  if (val === "hindi-a" || val === "hindi-b" || val === "sanskrit" || val === "french") {
    return val;
  }
  return "french";
}

function buildBoundedStringMap(entries: Array<[string, string]>, maxKeys: number): Record<string, string> {
  const out: Record<string, string> = {};
  let count = 0;
  for (const [k, v] of entries) {
    if (count >= maxKeys) break;
    if (!k || k.length > 80) continue;
    out[k] = String(v).slice(0, 32);
    count += 1;
  }
  return out;
}

function buildBoundedBoolMap(entries: Array<[string, boolean]>, maxKeys: number): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  let count = 0;
  for (const [k, v] of entries) {
    if (count >= maxKeys) break;
    if (!k || k.length > 80) continue;
    if (v) {
      out[k] = true;
      count += 1;
    }
  }
  return out;
}

function buildBoundedNumberMap(entries: Array<[string, number]>, maxKeys: number): Record<string, number> {
  const out: Record<string, number> = {};
  let count = 0;
  for (const [k, v] of entries) {
    if (count >= maxKeys) break;
    if (!k || k.length > 32) continue;
    out[k] = clampNumber(Number(v), 40, 100);
    count += 1;
  }
  return out;
}

function formatReadableAuthError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (msg.includes("popup-closed-by-user") || msg.includes("cancelled-popup-request")) {
    return "Sign-in cancelled before finishing.";
  }
  if (msg.includes("popup-blocked")) {
    return "Your browser blocked the Google sign-in popup. Please allow popups for this site and try again.";
  }
  if (msg.includes("unauthorized-domain")) {
    return "This domain is not authorized for Google Sign-In in Firebase Console yet.";
  }
  if (msg.includes("Quota exceeded")) {
    return "Daily database quota exceeded. It resets at midnight Pacific time.";
  }
  return "Could not connect to Google Sign-In right now. Please try again.";
}

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [lastCloudSyncAt, setLastCloudSyncAt] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const lastSignatureRef = useRef<string | null>(null);
  const lastSyncAttemptRef = useRef<number>(0);
  const knownDocsRef = useRef<{ uid: string; hasProfile: boolean; hasSnapshot: boolean; hasLeaderboard: boolean } | null>(
    null,
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        lastSignatureRef.current = null;
        knownDocsRef.current = null;
        setLastCloudSyncAt(null);
      } else if (knownDocsRef.current?.uid !== nextUser.uid) {
        lastSignatureRef.current = null;
        knownDocsRef.current = {
          uid: nextUser.uid,
          hasProfile: false,
          hasSnapshot: false,
          hasLeaderboard: false,
        };
      }
    });
    return unsubscribe;
  }, []);

  const clearErrors = useCallback(() => {
    setAuthError(null);
    setCloudSyncError(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      return cred.user;
    } catch (err) {
      setAuthError(formatReadableAuthError(err));
      return null;
    } finally {
      setSigningIn(false);
    }
  }, []);

  const signOutGoogle = useCallback(async (): Promise<void> => {
    setAuthError(null);
    try {
      await signOut(auth);
      lastSignatureRef.current = null;
      knownDocsRef.current = null;
      setLastCloudSyncAt(null);
    } catch (err) {
      setAuthError(formatReadableAuthError(err));
    }
  }, []);

  const syncProgressToCloud = useCallback(
    async (input: CloudSyncInput, options?: { force?: boolean }): Promise<boolean> => {
      const currentUser = auth.currentUser;
      if (!authReady || !currentUser || !currentUser.emailVerified) return false;

      const uid = currentUser.uid;
      const force = options?.force ?? false;

      const chaptersCompleted = clampNumber(
        input.chapters.filter((ch) => ch.completed).length,
        0,
        200,
      );
      const chaptersTotal = clampNumber(input.chapters.length, 0, 200);
      const papersSolved = clampNumber(
        input.papers.filter((p) => p.status === "Solved" || p.status === "Done").length,
        0,
        500,
      );
      const questionsSolved = clampNumber(Math.round(input.questionsSolved), 0, 50000);
      const minutesLogged = clampNumber(Math.round(input.minutesLogged), 0, 100000);
      const accuracyPct = Math.round(clampNumber(input.accuracyPct, 0, 100));
      const readinessScore = computeReadinessScore({
        chaptersCompleted,
        papersSolved,
        questionsSolved,
        minutesLogged,
        accuracyPct,
      });

      const displayName = sanitizeDisplayName(
        input.profile.displayName || currentUser.displayName || "Student",
      );
      const photoURL = sanitizePhotoUrl(currentUser.photoURL);
      const mathLevel = normalizeMathLevel(input.profile.mathLevel);
      const secondLanguage = normalizeLanguage(input.profile.secondLanguage);
      const targetPercentage = clampNumber(
        Math.round((Number(input.profile.targetPercentage) || 95) * 100) / 100,
        1,
        100,
      );
      const dailyGoalHours = clampNumber(Number(input.profile.dailyGoalHours) || 3, 0.5, 16);
      const firstExamDate = sanitizeExamDate(input.profile.firstExamDate);

      const subjectTargets = buildBoundedNumberMap(
        Object.entries(input.profile.subjectTargets ?? {}),
        10,
      );
      const completedChapters = buildBoundedBoolMap(
        input.chapters.map((ch) => [ch.id, ch.completed]),
        150,
      );
      const chapterConfidence = buildBoundedStringMap(
        input.chapters
          .filter((ch) => ch.confidence !== "Shaky")
          .map((ch) => [ch.id, ch.confidence]),
        150,
      );
      const solvedPapers = buildBoundedStringMap(
        input.papers
          .filter((p) => p.status !== "Not Started")
          .map((p) => [p.id, p.status]),
        250,
      );

      const signature = JSON.stringify({
        uid,
        displayName,
        photoURL,
        mathLevel,
        secondLanguage,
        targetPercentage,
        dailyGoalHours,
        firstExamDate,
        chaptersCompleted,
        chaptersTotal,
        papersSolved,
        questionsSolved,
        minutesLogged,
        accuracyPct,
        readinessScore,
        subjectTargets,
        completedChapters,
        chapterConfidence,
        solvedPapers,
      });

      if (!force && signature === lastSignatureRef.current) {
        return false;
      }

      const now = Date.now();
      if (!force && now - lastSyncAttemptRef.current < 1500) {
        return false;
      }
      lastSyncAttemptRef.current = now;

      setSyncing(true);
      setCloudSyncError(null);

      try {
        if (!knownDocsRef.current || knownDocsRef.current.uid !== uid) {
          knownDocsRef.current = { uid, hasProfile: false, hasSnapshot: false, hasLeaderboard: false };
        }
        const flags = knownDocsRef.current;

        const userDocRef = doc(db, "users", uid);
        const snapshotDocRef = doc(db, "users", uid, "progress", "snapshot");
        const leaderboardDocRef = doc(db, "leaderboard", uid);

        if (!flags.hasProfile) {
          try {
            const snap = await getDoc(userDocRef);
            flags.hasProfile = snap.exists();
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${uid}`);
          }
        }

        const profileMutable = {
          displayName,
          mathLevel,
          secondLanguage,
          targetPercentage,
          dailyGoalHours,
          firstExamDate,
          chaptersCompleted,
          papersSolved,
          questionsSolved,
          minutesLogged,
          accuracyPct,
          readinessScore,
          updatedAt: serverTimestamp(),
        };

        try {
          if (flags.hasProfile) {
            await updateDoc(userDocRef, profileMutable);
          } else {
            await setDoc(userDocRef, {
              uid,
              ...profileMutable,
              createdAt: serverTimestamp(),
            });
            flags.hasProfile = true;
          }
        } catch (err) {
          handleFirestoreError(
            err,
            flags.hasProfile ? OperationType.UPDATE : OperationType.CREATE,
            `users/${uid}`,
          );
        }

        if (!flags.hasSnapshot) {
          try {
            const snap = await getDoc(snapshotDocRef);
            flags.hasSnapshot = snap.exists();
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `users/${uid}/progress/snapshot`);
          }
        }

        const snapshotMutable = {
          subjectTargets,
          completedChapters,
          chapterConfidence,
          solvedPapers,
          updatedAt: serverTimestamp(),
        };

        try {
          if (flags.hasSnapshot) {
            await updateDoc(snapshotDocRef, snapshotMutable);
          } else {
            await setDoc(snapshotDocRef, {
              ownerId: uid,
              ...snapshotMutable,
            });
            flags.hasSnapshot = true;
          }
        } catch (err) {
          handleFirestoreError(
            err,
            flags.hasSnapshot ? OperationType.UPDATE : OperationType.CREATE,
            `users/${uid}/progress/snapshot`,
          );
        }

        if (!flags.hasLeaderboard) {
          try {
            const snap = await getDoc(leaderboardDocRef);
            flags.hasLeaderboard = snap.exists();
          } catch (err) {
            handleFirestoreError(err, OperationType.GET, `leaderboard/${uid}`);
          }
        }

        const leaderboardMutable = {
          displayName,
          photoURL,
          mathLevel,
          secondLanguage,
          readinessScore,
          chaptersCompleted,
          chaptersTotal,
          papersSolved,
          questionsSolved,
          minutesLogged,
          accuracyPct,
          updatedAt: serverTimestamp(),
        };

        try {
          if (flags.hasLeaderboard) {
            await updateDoc(leaderboardDocRef, leaderboardMutable);
          } else {
            await setDoc(leaderboardDocRef, {
              uid,
              ...leaderboardMutable,
              createdAt: serverTimestamp(),
            });
            flags.hasLeaderboard = true;
          }
        } catch (err) {
          handleFirestoreError(
            err,
            flags.hasLeaderboard ? OperationType.UPDATE : OperationType.CREATE,
            `leaderboard/${uid}`,
          );
        }

        lastSignatureRef.current = signature;
        setLastCloudSyncAt(new Date().toISOString());
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes("Quota exceeded")) {
          setCloudSyncError("Daily Firestore quota reached. Sync resumes after midnight Pacific.");
        } else {
          setCloudSyncError("Could not sync progress to the cloud right now.");
        }
        return false;
      } finally {
        setSyncing(false);
      }
    },
    [authReady],
  );

  const restoreProgressFromCloud = useCallback(async (): Promise<CloudRestoredData | null> => {
    const currentUser = auth.currentUser;
    if (!authReady || !currentUser || !currentUser.emailVerified) return null;

    const uid = currentUser.uid;
    setCloudSyncError(null);
    try {
      const userSnap = await getDoc(doc(db, "users", uid));
      if (!userSnap.exists()) return null;
      const userData = userSnap.data();

      let snapData: Record<string, unknown> = {};
      try {
        const progSnap = await getDoc(doc(db, "users", uid, "progress", "snapshot"));
        if (progSnap.exists()) {
          snapData = progSnap.data();
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${uid}/progress/snapshot`);
      }

      const rawConfidence = (snapData.chapterConfidence ?? {}) as Record<string, string>;
      const chapterConfidence: Record<string, ConfidenceDb> = {};
      for (const [k, v] of Object.entries(rawConfidence)) {
        if (v === "Weak" || v === "Shaky" || v === "Confident") {
          chapterConfidence[k] = v;
        }
      }

      return {
        profilePatch: {
          displayName: typeof userData.displayName === "string" ? userData.displayName : undefined,
          mathLevel: normalizeMathLevel(userData.mathLevel),
          secondLanguage: normalizeLanguage(userData.secondLanguage),
          targetPercentage:
            typeof userData.targetPercentage === "number" ? userData.targetPercentage : undefined,
          dailyGoalHours:
            typeof userData.dailyGoalHours === "number" ? userData.dailyGoalHours : undefined,
          firstExamDate:
            typeof userData.firstExamDate === "string" && userData.firstExamDate
              ? userData.firstExamDate
              : undefined,
        },
        subjectTargets: (snapData.subjectTargets ?? {}) as Record<string, number>,
        completedChapters: (snapData.completedChapters ?? {}) as Record<string, boolean>,
        chapterConfidence,
        solvedPapers: (snapData.solvedPapers ?? {}) as Record<string, string>,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    }
  }, [authReady]);

  const fetchLeaderboard = useCallback(async (): Promise<LeaderboardEntry[]> => {
    const currentUser = auth.currentUser;
    if (!authReady || !currentUser || !currentUser.emailVerified) return [];

    const colPath = "leaderboard";
    try {
      const q = query(
        collection(db, colPath),
        where("readinessScore", ">=", 0),
        orderBy("readinessScore", "desc"),
        limit(50),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => {
        const data = d.data();
        const updatedAt = data.updatedAt as { toMillis?: () => number } | undefined;
        return {
          uid: String(data.uid ?? d.id),
          displayName: sanitizeDisplayName(String(data.displayName ?? "Student")),
          photoURL: sanitizePhotoUrl(typeof data.photoURL === "string" ? data.photoURL : ""),
          mathLevel: normalizeMathLevel(data.mathLevel),
          secondLanguage: normalizeLanguage(data.secondLanguage),
          readinessScore: clampNumber(Number(data.readinessScore ?? 0), 0, 10000),
          chaptersCompleted: clampNumber(Number(data.chaptersCompleted ?? 0), 0, 200),
          chaptersTotal: clampNumber(Number(data.chaptersTotal ?? 0), 0, 200),
          papersSolved: clampNumber(Number(data.papersSolved ?? 0), 0, 500),
          questionsSolved: clampNumber(Number(data.questionsSolved ?? 0), 0, 50000),
          minutesLogged: clampNumber(Number(data.minutesLogged ?? 0), 0, 100000),
          accuracyPct: Math.round(clampNumber(Number(data.accuracyPct ?? 0), 0, 100)),
          updatedAtMs: typeof updatedAt?.toMillis === "function" ? updatedAt.toMillis() : 0,
        };
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, colPath);
    }
  }, [authReady]);

  const value = useMemo<FirebaseContextValue>(
    () => ({
      authReady,
      user,
      signingIn,
      authError,
      syncing,
      lastCloudSyncAt,
      cloudSyncError,
      signInWithGoogle,
      signOutGoogle,
      syncProgressToCloud,
      restoreProgressFromCloud,
      fetchLeaderboard,
      clearErrors,
    }),
    [
      authReady,
      user,
      signingIn,
      authError,
      syncing,
      lastCloudSyncAt,
      cloudSyncError,
      signInWithGoogle,
      signOutGoogle,
      syncProgressToCloud,
      restoreProgressFromCloud,
      fetchLeaderboard,
      clearErrors,
    ],
  );

  return <FirebaseContext.Provider value={value}>{children}</FirebaseContext.Provider>;
};

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error("useFirebase must be used inside a FirebaseProvider");
  }
  return ctx;
}
