import {
  Calendar,
  Camera,
  Check,
  Clock,
  Cloud,
  CloudDownload,
  Download,
  HardDrive,
  LogOut,
  Palette,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import React, { useMemo, useRef, useState } from "react";
import { useFirebase } from "@/contexts/FirebaseContext";
import {
  COLOR_THEMES,
  type AppSettings,
  type FontSizeScale,
  type ThemeId,
} from "@/data/themes";
import { api } from "@/lib/api";
import type { DailyProgressCheckpoint } from "@/lib/autoSave";
import { normalizeBoardExamDate } from "@/lib/boardDate";
import { clampPct2 } from "@/lib/marksAnalytics";
import type { MathLevel, SecondLanguageId, StudentProfile } from "@/types";

export type SettingsTabId = "appearance" | "profile" | "study" | "backup";

interface ProfileModalProps {
  profile: StudentProfile;
  settings: AppSettings;
  initialTab?: SettingsTabId;
  lastAutoSavedAt: string | null;
  dailyCheckpoints: DailyProgressCheckpoint[];
  onClose: () => void;
  onSaveProfile: (patch: Partial<StudentProfile>) => Promise<void>;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onSaveSnapshotNow: () => Promise<void>;
  onRestoreCheckpoint: (checkpoint: DailyProgressCheckpoint) => Promise<void>;
  onBackupRestored: (profile: StudentProfile) => Promise<void>;
  onCloudSyncNow?: () => Promise<boolean>;
  onCloudRestoreNow?: () => Promise<void>;
  onNotify: (message: string) => void;
}

function formatSavedTime(iso: string | null): string {
  if (!iso) return "Not saved yet";
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  profile,
  settings,
  initialTab = "appearance",
  lastAutoSavedAt,
  dailyCheckpoints,
  onClose,
  onSaveProfile,
  onUpdateSettings,
  onSaveSnapshotNow,
  onRestoreCheckpoint,
  onBackupRestored,
  onCloudSyncNow,
  onCloudRestoreNow,
  onNotify,
}) => {
  const {
    user: firebaseUser,
    signingIn,
    syncing: cloudSyncing,
    lastCloudSyncAt,
    authError,
    cloudSyncError,
    signInWithGoogle,
    signOutGoogle,
  } = useFirebase();
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);

  // Profile fields
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [mathLevel, setMathLevel] = useState<MathLevel>(profile.mathLevel);
  const [secondLanguage, setSecondLanguage] = useState<SecondLanguageId>(profile.secondLanguage);
  const [targetPercentage, setTargetPercentage] = useState(String(profile.targetPercentage));
  const [dailyGoalHours, setDailyGoalHours] = useState(String(profile.dailyGoalHours));
  const [firstExamDate, setFirstExamDate] = useState(() =>
    normalizeBoardExamDate(profile.firstExamDate),
  );
  const [saving, setSaving] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [restoringDate, setRestoringDate] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const avatarFileRef = useRef<HTMLInputElement>(null);
  const [processingAvatar, setProcessingAvatar] = useState(false);

  const darkThemes = useMemo(() => COLOR_THEMES.filter((t) => t.mode === "dark"), []);
  const lightThemes = useMemo(() => COLOR_THEMES.filter((t) => t.mode === "light"), []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || profile.displayName,
        mathLevel,
        secondLanguage,
        targetPercentage: clampPct2(Number(targetPercentage), 95),
        dailyGoalHours: Math.min(16, Math.max(0.5, Number(dailyGoalHours) || 3)),
        firstExamDate: firstExamDate || null,
      });
      onNotify("Profile & board exam settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await api.exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `class10-board-prep-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify("Full backup JSON downloaded.");
    } catch {
      setError("Failed to export backup.");
    }
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await api.importBackup(parsed);
      await onBackupRestored(res.profile);
      onNotify("Backup restored cleanly.");
      onClose();
    } catch {
      setError("Invalid backup JSON file.");
    } finally {
      e.target.value = "";
    }
  };

  const handleManualSnapshot = async () => {
    setSavingSnapshot(true);
    setError(null);
    try {
      await onSaveSnapshotNow();
    } catch {
      setError("Could not save progress snapshot.");
    } finally {
      setSavingSnapshot(false);
    }
  };

  const handleRestoreDay = async (cp: DailyProgressCheckpoint) => {
    setRestoringDate(cp.date);
    setError(null);
    try {
      await onRestoreCheckpoint(cp);
    } catch {
      setError("Could not restore that checkpoint.");
    } finally {
      setRestoringDate(null);
    }
  };

  const handlePickTheme = (themeId: ThemeId) => {
    onUpdateSettings({ themeId });
  };

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file (PNG, JPG, or WebP).");
      e.target.value = "";
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setError("Image is too large. Please pick a photo under 8 MB.");
      e.target.value = "";
      return;
    }
    setProcessingAvatar(true);
    setError(null);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onerror = () => reject(new Error("Could not read image file."));
        reader.onload = () => {
          const img = new Image();
          img.onerror = () => reject(new Error("Could not decode image."));
          img.onload = () => {
            const size = 160;
            const canvas = document.createElement("canvas");
            canvas.width = size;
            canvas.height = size;
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              reject(new Error("Canvas unavailable."));
              return;
            }
            const side = Math.min(img.width, img.height);
            const sx = (img.width - side) / 2;
            const sy = (img.height - side) / 2;
            ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
            resolve(canvas.toDataURL("image/jpeg", 0.82));
          };
          img.src = String(reader.result);
        };
        reader.readAsDataURL(file);
      });
      onUpdateSettings({ avatarDataUrl: dataUrl });
      onNotify("Profile photo updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process profile photo.");
    } finally {
      setProcessingAvatar(false);
      e.target.value = "";
    }
  };

  const tabs: Array<{ id: SettingsTabId; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "appearance", label: "Themes & Look", icon: Palette },
    { id: "profile", label: "Profile & Exam", icon: User },
    { id: "study", label: "Study & Timer", icon: Sliders },
    { id: "backup", label: "Auto-Save & Data", icon: HardDrive },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Settings Menu"
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-2xl my-6 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <div>
            <h2 className="text-[22px] font-bold text-[var(--text-primary)]">
              Settings &amp; Customization
            </h2>
            <p className="text-[13px] text-[var(--text-muted)]">
              Switch color themes, configure study defaults, and manage automatic daily progress saving
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings menu"
            className="w-11 h-11 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] hover:bg-[var(--bg-hover)] flex items-center justify-center text-[var(--text-secondary)] shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Settings Tab Strip */}
        <div className="px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-inset)] flex items-center gap-2 overflow-x-auto shrink-0">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setError(null);
                }}
                className={`min-h-[42px] px-4 rounded-xl text-[14px] font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 text-[14px]">
              {error}
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 1: APPEARANCE & 30 COLOR THEMES (20 DARK + 10 LIGHT)          */}
          {/* =============================================================== */}
          {activeTab === "appearance" && (
            <div className="space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[17px] font-bold text-[var(--text-primary)]">
                      Dark Mode ({darkThemes.length})
                    </h3>
                    <p className="text-[13px] text-[var(--text-muted)]">
                      20 low-glare dark academic palettes saved automatically to your browser
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {darkThemes.map((theme) => {
                    const selected = settings.themeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handlePickTheme(theme.id)}
                        className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col gap-2.5 ${
                          selected
                            ? "border-indigo-500 bg-indigo-600/12 ring-1 ring-indigo-500/50"
                            : "border-[var(--border-hairline)] bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-white/20"
                              style={{ backgroundColor: theme.swatches.accent }}
                            />
                            <span className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                              {theme.name}
                            </span>
                          </div>
                          {selected && (
                            <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>

                        {/* 4-Color Swatch Preview Strip */}
                        <div className="grid grid-cols-4 gap-1.5">
                          {(
                            [
                              { label: "BG", hex: theme.swatches.canvas },
                              { label: "Card", hex: theme.swatches.surface },
                              { label: "Text", hex: theme.swatches.text },
                              { label: "Accent", hex: theme.swatches.accent },
                            ] as const
                          ).map((sw) => (
                            <div key={sw.label} className="space-y-1">
                              <div
                                className="h-6 rounded-md border border-white/15"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <div className="font-mono-num text-[10px] text-[var(--text-muted)] text-center">
                                {sw.hex}
                              </div>
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[var(--border-hairline)]">
                <div>
                  <h3 className="text-[17px] font-bold text-[var(--text-primary)]">
                    Light Mode ({lightThemes.length})
                  </h3>
                  <p className="text-[13px] text-[var(--text-muted)]">
                    10 high-contrast daylight paper themes for bright rooms
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {lightThemes.map((theme) => {
                    const selected = settings.themeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => handlePickTheme(theme.id)}
                        className={`p-3.5 rounded-xl border text-left transition-colors flex flex-col gap-2.5 ${
                          selected
                            ? "border-indigo-500 bg-indigo-600/12 ring-1 ring-indigo-500/50"
                            : "border-[var(--border-hairline)] bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 border border-slate-400/40"
                              style={{ backgroundColor: theme.swatches.accent }}
                            />
                            <span className="text-[15px] font-bold text-[var(--text-primary)] truncate">
                              {theme.name}
                            </span>
                          </div>
                          {selected && (
                            <span className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
                              <Check className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-4 gap-1.5">
                          {(
                            [
                              { label: "BG", hex: theme.swatches.canvas },
                              { label: "Card", hex: theme.swatches.surface },
                              { label: "Text", hex: theme.swatches.text },
                              { label: "Accent", hex: theme.swatches.accent },
                            ] as const
                          ).map((sw) => (
                            <div key={sw.label} className="space-y-1">
                              <div
                                className="h-6 rounded-md border border-slate-400/35"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <div className="font-mono-num text-[10px] text-[var(--text-muted)] text-center">
                                {sw.hex}
                              </div>
                            </div>
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Typography Scale & Motion Preferences */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-[var(--border-hairline)]">
                <div className="space-y-2">
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    Reading Text Size
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                    {(
                      [
                        { id: "standard", label: "16px" },
                        { id: "comfortable", label: "17px" },
                        { id: "large", label: "18px" },
                      ] as Array<{ id: FontSizeScale; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ fontSize: opt.id })}
                        className={`min-h-[40px] rounded-lg text-[14px] font-semibold font-mono-num transition-colors ${
                          settings.fontSize === opt.id
                            ? "bg-indigo-600 text-white"
                            : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                  <div>
                    <div className="text-[15px] font-bold text-[var(--text-primary)]">
                      Reduced Motion
                    </div>
                    <p className="text-[12px] text-[var(--text-muted)]">
                      Disable UI transitions for distraction-free focus
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.reducedMotion}
                    onClick={() => onUpdateSettings({ reducedMotion: !settings.reducedMotion })}
                    className={`min-h-[40px] px-4 rounded-xl border text-[13px] font-semibold shrink-0 transition-colors ${
                      settings.reducedMotion
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {settings.reducedMotion ? "On" : "Off"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 2: PROFILE & CBSE BOARD EXAM CONFIGURATION                  */}
          {/* =============================================================== */}
          {activeTab === "profile" && (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Profile Picture Upload */}
              <div className="p-4 rounded-2xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-16 h-16 rounded-full overflow-hidden shrink-0 border-2 border-indigo-500/60 bg-[var(--bg-surface)] flex items-center justify-center">
                  {settings.avatarDataUrl ? (
                    <img
                      src={settings.avatarDataUrl}
                      alt={displayName || profile.displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-[20px] font-bold text-indigo-500 dark:text-indigo-400">
                      {(displayName || profile.displayName || "S")
                        .trim()
                        .split(/\s+/)
                        .map((p) => p[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[15px] font-bold text-[var(--text-primary)]">
                    Profile Picture
                  </div>
                  <p className="text-[13px] text-[var(--text-muted)]">
                    Shown in your top bar and on your leaderboard row (auto-cropped &amp; saved locally).
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={avatarFileRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleAvatarFileChange(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={processingAvatar}
                    onClick={() => avatarFileRef.current?.click()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[13.5px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{processingAvatar ? "Saving..." : "Upload Photo"}</span>
                  </button>
                  {settings.avatarDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ avatarDataUrl: undefined });
                        onNotify("Profile photo removed.");
                      }}
                      aria-label="Remove profile photo"
                      className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-rose-500 text-[13.5px] font-semibold flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Remove</span>
                    </button>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                  Your Name
                </label>
                <input
                  type="text"
                  maxLength={48}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    Maths Level
                  </label>
                  <select
                    value={mathLevel}
                    onChange={(e) => setMathLevel(e.target.value as MathLevel)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)]"
                  >
                    <option value="Standard">Standard (041)</option>
                    <option value="Basic">Basic (241)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    2nd Language
                  </label>
                  <select
                    value={secondLanguage}
                    onChange={(e) => setSecondLanguage(e.target.value as SecondLanguageId)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)]"
                  >
                    <option value="french">French (018)</option>
                    <option value="hindi-a">Hindi Course A (002)</option>
                    <option value="hindi-b">Hindi Course B (085)</option>
                    <option value="sanskrit">Sanskrit (122)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    Target Aggregate %
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    inputMode="decimal"
                    min={1}
                    max={100}
                    value={targetPercentage}
                    onChange={(e) => setTargetPercentage(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] font-mono-num text-[16px] text-[var(--text-primary)]"
                  />
                  <p className="text-[11.5px] text-[var(--text-muted)] mt-1">
                    Up to 2 decimals (e.g. 95.75)
                  </p>
                </div>

                <div>
                  <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    Daily Study Hours
                  </label>
                  <input
                    type="number"
                    step={0.5}
                    min={0.5}
                    max={16}
                    value={dailyGoalHours}
                    onChange={(e) => setDailyGoalHours(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] font-mono-num text-[16px] text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="block text-[15px] font-semibold text-[var(--text-secondary)] mb-1.5">
                    1st Board Exam Date
                  </label>
                  <input
                    type="date"
                    value={firstExamDate}
                    onChange={(e) => setFirstExamDate(e.target.value)}
                    className="w-full min-h-[46px] px-3 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] font-mono-num text-[15px] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full min-h-[48px] rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[16px] font-semibold shadow-md transition-colors"
              >
                {saving ? "Saving Settings..." : "Save Profile Changes"}
              </button>
            </form>
          )}

          {/* =============================================================== */}
          {/* TAB 3: STUDY TIMER & QUIZ DEFAULTS                              */}
          {/* =============================================================== */}
          {activeTab === "study" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex items-center gap-2 text-[15px] font-bold text-[var(--text-primary)]">
                    <Clock className="w-4 h-4 text-indigo-500" />
                    <span>Default Study Block (Minutes)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[25, 45, 60, 90].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdateSettings({ defaultStudyMinutes: m })}
                        className={`min-h-[38px] px-3 rounded-lg border font-mono-num text-[14px] font-semibold ${
                          settings.defaultStudyMinutes === m
                            ? "bg-indigo-600 border-indigo-600 text-white"
                            : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={settings.defaultStudyMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        defaultStudyMinutes: Math.max(10, Math.min(180, Number(e.target.value) || 45)),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-num text-[15px] text-[var(--text-primary)]"
                  />
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-2.5">
                  <div className="flex items-center gap-2 text-[15px] font-bold text-[var(--text-primary)]">
                    <Clock className="w-4 h-4 text-emerald-500" />
                    <span>Default Break Length (Minutes)</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {[5, 10, 15, 20].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onUpdateSettings({ defaultBreakMinutes: m })}
                        className={`min-h-[38px] px-3 rounded-lg border font-mono-num text-[14px] font-semibold ${
                          settings.defaultBreakMinutes === m
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={3}
                    max={60}
                    value={settings.defaultBreakMinutes}
                    onChange={(e) =>
                      onUpdateSettings({
                        defaultBreakMinutes: Math.max(3, Math.min(60, Number(e.target.value) || 10)),
                      })
                    }
                    className="w-full min-h-[42px] px-3 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-hairline)] font-mono-num text-[15px] text-[var(--text-primary)]"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[15px] font-bold text-[var(--text-primary)]">
                      Timer Completion Chime
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)]">
                      Play a soft acoustic chime when a study block or break finishes
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.timerSound}
                    onClick={() => onUpdateSettings({ timerSound: !settings.timerSound })}
                    className={`min-h-[42px] px-4 rounded-xl border text-[14px] font-semibold shrink-0 ${
                      settings.timerSound
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {settings.timerSound ? "Enabled" : "Muted"}
                  </button>
                </div>

                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] flex items-center justify-between gap-4">
                  <div>
                    <div className="text-[15px] font-bold text-[var(--text-primary)]">
                      SST Quiz Default: NCERT In-Text Definitions &amp; Extra Facts
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)]">
                      Choose whether Social Science quizzes include NCERT box facts by default
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.sstIncludeInTextDefault}
                    onClick={() =>
                      onUpdateSettings({ sstIncludeInTextDefault: !settings.sstIncludeInTextDefault })
                    }
                    className={`min-h-[42px] px-4 rounded-xl border text-[14px] font-semibold shrink-0 ${
                      settings.sstIncludeInTextDefault
                        ? "bg-indigo-600 border-indigo-600 text-white"
                        : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {settings.sstIncludeInTextDefault ? "Include" : "Exclude"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* TAB 4: AUTOMATIC DAILY PROGRESS SAVING & BACKUP                 */}
          {/* =============================================================== */}
          {activeTab === "backup" && (
            <div className="space-y-5">
              {/* Google (Gmail) Cloud Sync Card */}
              <div className="p-4 rounded-xl bg-indigo-500/8 border border-indigo-500/35 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="text-[16px] font-bold text-[var(--text-primary)] flex items-center gap-2">
                      <Cloud className="w-4 h-4 text-indigo-500 shrink-0" />
                      <span>Google (Gmail) Cloud Sync &amp; Leaderboard</span>
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)]">
                      {firebaseUser
                        ? `Connected as ${firebaseUser.email} · Last cloud sync: ${formatSavedTime(lastCloudSyncAt)}`
                        : "Connect your Gmail account to back up progress across devices and appear on the student leaderboard."}
                    </p>
                  </div>

                  {!firebaseUser ? (
                    <button
                      type="button"
                      disabled={signingIn}
                      onClick={() => {
                        void (async () => {
                          const signed = await signInWithGoogle();
                          if (signed) {
                            onNotify(`Connected as ${signed.displayName || signed.email}.`);
                            if (onCloudSyncNow) await onCloudSyncNow();
                          }
                        })();
                      }}
                      className="min-h-[42px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[14px] font-semibold whitespace-nowrap shrink-0 flex items-center gap-2"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>{signingIn ? "Connecting..." : "Connect Gmail"}</span>
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onCloudSyncNow && (
                        <button
                          type="button"
                          disabled={cloudSyncing}
                          onClick={() => {
                            void (async () => {
                              const ok = await onCloudSyncNow();
                              if (ok) onNotify("Progress synced to Google Cloud.");
                            })();
                          }}
                          className="min-h-[40px] px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[13px] font-semibold flex items-center gap-1.5"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${cloudSyncing ? "animate-spin" : ""}`} />
                          <span>{cloudSyncing ? "Syncing..." : "Sync Now"}</span>
                        </button>
                      )}
                      {onCloudRestoreNow && (
                        <button
                          type="button"
                          onClick={() => void onCloudRestoreNow()}
                          className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[13px] font-semibold flex items-center gap-1.5"
                        >
                          <CloudDownload className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Restore</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          void (async () => {
                            await signOutGoogle();
                            onNotify("Disconnected Google Cloud Sync.");
                          })();
                        }}
                        className="min-h-[40px] px-3 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[13px] font-semibold flex items-center gap-1.5"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>

                {(authError || cloudSyncError) && (
                  <div className="text-[13px] text-red-500">{authError || cloudSyncError}</div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-emerald-500/8 border border-emerald-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="text-[16px] font-bold text-[var(--text-primary)]">
                    Automatic Daily Progress Saving
                  </div>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Every change to your chapters, tasks, subject targets, solved papers, and timer logs is saved to the server AND automatically mirrored to your browser so leaving or restarting never erases your data.
                  </p>
                  <div className="text-[13px] font-mono-num text-emerald-600 dark:text-emerald-400 font-semibold pt-1">
                    Last Auto-Saved: {formatSavedTime(lastAutoSavedAt)}
                  </div>
                </div>
                <div className="flex flex-col sm:items-end gap-2 shrink-0">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.autoSaveEnabled}
                    onClick={() => onUpdateSettings({ autoSaveEnabled: !settings.autoSaveEnabled })}
                    className={`min-h-[40px] px-4 rounded-xl border text-[13px] font-semibold ${
                      settings.autoSaveEnabled
                        ? "bg-emerald-600 border-emerald-600 text-white"
                        : "bg-[var(--bg-surface)] border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    }`}
                  >
                    {settings.autoSaveEnabled ? "Auto-Save: ON" : "Auto-Save: OFF"}
                  </button>
                  <button
                    type="button"
                    disabled={savingSnapshot}
                    onClick={() => void handleManualSnapshot()}
                    className="min-h-[40px] px-3.5 rounded-xl bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[13px] font-semibold flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${savingSnapshot ? "animate-spin" : ""}`} />
                    <span>{savingSnapshot ? "Saving..." : "Save Snapshot Now"}</span>
                  </button>
                </div>
              </div>

              {/* Rolling 14-Day Daily Progress Checkpoints */}
              <div className="space-y-2.5">
                <div className="text-[15px] font-bold text-[var(--text-primary)]">
                  Saved Daily Progress History ({dailyCheckpoints.length} {dailyCheckpoints.length === 1 ? "day" : "days"})
                </div>
                {dailyCheckpoints.length === 0 ? (
                  <p className="text-[14px] text-[var(--text-muted)] p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)]">
                    No daily checkpoints recorded yet. Click &ldquo;Save Snapshot Now&rdquo; above or update any task/chapter.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-hairline)] rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] max-h-[220px] overflow-y-auto">
                    {dailyCheckpoints.map((cp) => (
                      <div
                        key={cp.date}
                        className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-[var(--text-primary)] font-mono-num">
                            {cp.date} · <span className="font-sans font-medium text-[var(--text-secondary)]">{cp.displayName}</span>
                          </div>
                          <div className="text-[12px] text-[var(--text-muted)] font-mono-num mt-0.5">
                            {cp.chaptersStudied} chapters · {cp.tasksDone}/{cp.tasksTotal} targets · {cp.papersSolved} papers · {cp.minutesLogged}m study
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={restoringDate === cp.date}
                          onClick={() => void handleRestoreDay(cp)}
                          className="min-h-[38px] px-3 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{restoringDate === cp.date ? "Restoring..." : "Restore Day"}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Manual Export / Import / Calendar */}
              <div className="border-t border-[var(--border-hairline)] pt-4 space-y-3">
                <div className="text-[15px] font-bold text-[var(--text-primary)]">
                  Portable File Backup &amp; Calendar
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={handleExport}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2"
                  >
                    <Download className="w-4 h-4 text-indigo-500" />
                    <span>Export Full JSON</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] text-[14px] font-semibold flex items-center gap-2"
                  >
                    <Upload className="w-4 h-4 text-emerald-500" />
                    <span>Import JSON</span>
                  </button>
                  <input ref={fileRef} type="file" accept="application/json" onChange={handleImport} className="hidden" />

                  <a
                    href="/api/v1/calendar.ics"
                    download="class10-study-plan.ics"
                    className="min-h-[44px] px-4 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-secondary)] text-[14px] font-semibold flex items-center gap-2"
                  >
                    <Calendar className="w-4 h-4 text-indigo-500" />
                    <span>Export .ics</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
