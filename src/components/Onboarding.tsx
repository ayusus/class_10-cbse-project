import { BookOpen, Check } from "lucide-react";
import React, { useState } from "react";
import type { MathLevel, SecondLanguageId } from "@/types";

interface OnboardingProps {
  onComplete: (input: {
    displayName: string;
    mathLevel: MathLevel;
    secondLanguage: SecondLanguageId;
  }) => Promise<void>;
}

const LANGUAGES: Array<{ id: SecondLanguageId; name: string; code: string; books: string }> = [
  { id: "french", name: "French", code: "018", books: "Entre Jeunes II" },
  { id: "hindi-a", name: "Hindi Course A", code: "002", books: "Kshitij & Kritika" },
  { id: "hindi-b", name: "Hindi Course B", code: "085", books: "Sparsh & Sanchayan" },
  { id: "sanskrit", name: "Sanskrit", code: "122", books: "Shemushi Bhag 2" },
];

export const Onboarding: React.FC<OnboardingProps> = ({ onComplete }) => {
  const [displayName, setDisplayName] = useState("");
  const [mathLevel, setMathLevel] = useState<MathLevel>("Standard");
  const [secondLanguage, setSecondLanguage] = useState<SecondLanguageId>("french");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = displayName.trim();
    if (!cleaned) {
      setError("Enter your name to personalize your Class 10 workspace.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onComplete({ displayName: cleaned, mathLevel, secondLanguage });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save your setup. Please try again.");
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8 shadow-2xl shadow-slate-950/40">
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center text-white shadow-lg shadow-indigo-950/50 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-[26px] sm:text-[30px] font-bold tracking-tight leading-tight text-[var(--text-primary)]">
              Class 10 Board Prep
            </h1>
            <p className="text-[15px] text-[var(--text-secondary)]">
              CBSE Rationalised Syllabus · Complete PYQ Bank · SQPs &amp; Board Papers
            </p>
          </div>
        </div>

        <p className="text-[16px] text-[var(--text-secondary)] mb-6 leading-[1.6]">
          Set up your 5 board subjects once. Everything in your syllabus, full CBSE PYQ bank, custom quiz &amp; paper builder, SQP/Board paper tracker, and Board Study Bot filters strictly to your selection.
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="student-name" className="block text-[15px] font-semibold text-[var(--text-primary)] mb-2">
              1. Your Name
            </label>
            <input
              id="student-name"
              type="text"
              maxLength={48}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              autoFocus
              className="w-full min-h-[48px] px-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[16px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-indigo-500 transition-colors"
            />
          </div>

          <div>
            <span className="block text-[15px] font-semibold text-[var(--text-primary)] mb-2">
              2. Mathematics Level
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(["Standard", "Basic"] as const).map((level) => {
                const active = mathLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setMathLevel(level)}
                    className={`min-h-[58px] px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between ${
                      active
                        ? "bg-indigo-600/15 border-indigo-500 text-[var(--text-primary)]"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div>
                      <div className="text-[16px] font-semibold">
                        {level} ({level === "Standard" ? "041" : "241"})
                      </div>
                      <div className="text-[13px] text-[var(--text-muted)]">
                        {level === "Standard" ? "Board proofs & applications" : "NCERT direct level"}
                      </div>
                    </div>
                    {active && <Check className="w-5 h-5 text-emerald-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-[15px] font-semibold text-[var(--text-primary)] mb-2">
              3. Second Language (Choose Hindi A, Hindi B, French, or Sanskrit)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LANGUAGES.map((lang) => {
                const active = secondLanguage === lang.id;
                return (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => setSecondLanguage(lang.id)}
                    className={`min-h-[66px] px-4 py-3 rounded-xl border text-left transition-colors flex flex-col justify-center ${
                      active
                        ? "bg-indigo-600/15 border-indigo-500 text-[var(--text-primary)]"
                        : "bg-[var(--bg-inset)] border-[var(--border-hairline)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[16px] font-semibold">{lang.name}</span>
                      {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </div>
                    <span className="text-[13px] text-[var(--text-muted)] font-mono-num">
                      Code {lang.code} · {lang.books}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-[14px] text-[var(--text-muted)] border-t border-[var(--border-hairline)] pt-4">
            Compulsory subjects included automatically: English (184) · Mathematics · Science (086) · Social Science (087). Target % and Board Exam Date can be adjusted anytime in Profile.
          </div>

          {error && (
            <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/40 text-red-500 text-[15px]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[50px] px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-[17px] font-semibold shadow-lg shadow-indigo-950/40 transition-colors"
          >
            {submitting ? "Setting up your CBSE Class 10 Workspace..." : "Enter Study Workspace"}
          </button>
        </form>
      </div>
    </div>
  );
};
