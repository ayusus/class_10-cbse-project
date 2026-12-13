import {
  BookOpen,
  Loader2,
  Maximize2,
  MessageSquareText,
  Minimize2,
  RefreshCw,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { api } from "@/lib/api";
import type { StudentProfile, TutorMessage, TutorTriggerContext } from "@/types";

interface TutorDrawerProps {
  open: boolean;
  profile: StudentProfile;
  context: TutorTriggerContext | null;
  onToggle: () => void;
  onClose: () => void;
  onClearContext: () => void;
}

const STARTER_PROMPTS: Array<{ label: string; mode: TutorTriggerContext["mode"]; prompt: string }> = [
  {
    label: "Explain a Class 10 chapter simply",
    mode: "explain_chapter",
    prompt: "Explain Trigonometry (Chapter 8) simply with key CBSE Class 10 identities and 1 board example.",
  },
  {
    label: "Analyze my weak chapters & PYQ accuracy",
    mode: "test_analysis",
    prompt:
      "Analyze my current CBSE Class 10 subject accuracy, weak chapters, and unresolved mistakes. Give me a clear diagnosis and top 3 priorities.",
  },
  {
    label: "Build a 2-hour revision plan for today",
    mode: "weakness_plan",
    prompt:
      "Create a focused 2-hour CBSE Class 10 revision block for me today based on my weak chapters and target board percentage.",
  },
  {
    label: "Quiz me on a high-yield PYQ",
    mode: "pyq_help",
    prompt:
      "Pick one high-yield CBSE Class 10 PYQ from my weakest subject and quiz me on it step by step (wait for my answer before revealing the full solution).",
  },
];

export const TutorDrawer: React.FC<TutorDrawerProps> = ({
  open,
  profile,
  context,
  onToggle,
  onClose,
  onClearContext,
}) => {
  const [messages, setMessages] = useState<TutorMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastFailedRequest, setLastFailedRequest] = useState<{
    text: string;
    ctx: TutorTriggerContext | null;
  } | null>(null);
  const [expanded, setExpanded] = useState(false);
  const lastAutoSentRef = useRef<string | null>(null);
  const messagesRef = useRef<TutorMessage[]>([]);
  messagesRef.current = messages;
  const bottomRef = useRef<HTMLDivElement>(null);

  const sendMessage = useCallback(
    async (
      text: string,
      overrideCtx?: TutorTriggerContext | null,
      options?: { isRetry?: boolean },
    ) => {
      const cleaned = text.trim();
      if (!cleaned || loading) return;

      const activeCtx = overrideCtx !== undefined ? overrideCtx : context;
      const isRetry = Boolean(options?.isRetry);

      // Build clean alternating history excluding the message being retried
      const baseHistory = isRetry
        ? messagesRef.current.slice(0, -1)
        : messagesRef.current;

      const historyPayload = baseHistory.slice(-12).map((m) => ({
        role: m.role,
        text: String(m.text ?? "").slice(0, 12000),
      }));

      if (!isRetry) {
        const userMsg: TutorMessage = {
          id: `u-${Date.now()}`,
          role: "user",
          text: cleaned,
        };
        setMessages((prev) => [...prev, userMsg]);
        setDraft("");
      }

      setError(null);
      setLastFailedRequest(null);
      setLoading(true);

      try {
        const res = await api.tutorChat({
          message: cleaned,
          history: historyPayload,
          mode: activeCtx?.mode ?? "general",
          subjectId: activeCtx?.subjectId,
          chapterId: activeCtx?.chapterId,
          questionId: activeCtx?.questionId,
          profileContext: {
            displayName: profile.displayName,
            mathLevel: profile.mathLevel,
            secondLanguage: profile.secondLanguage,
            targetPercentage: profile.targetPercentage,
          },
          recentQuizSummary: activeCtx?.recentQuizSummary,
        });
        const replyText =
          typeof res?.reply === "string" && res.reply.trim().length > 0
            ? res.reply
            : "I could not generate a complete answer right now. Please click Retry.";
        setMessages((prev) => [
          ...prev,
          {
            id: `m-${Date.now()}`,
            role: "model",
            text: replyText,
            referencedPyqs: Array.isArray(res?.referencedPyqs) ? res.referencedPyqs : undefined,
          },
        ]);
      } catch (err) {
        setLastFailedRequest({ text: cleaned, ctx: activeCtx ?? null });
        setError(
          err instanceof Error
            ? err.message
            : "Could not reach the Board Study Bot right now. Please click Retry.",
        );
      } finally {
        setLoading(false);
      }
    },
    [context, loading],
  );

  useEffect(() => {
    if (!open || !context?.initialPrompt) return;
    const sig = `${context.mode}:${context.questionId ?? ""}:${context.chapterId ?? ""}:${context.initialPrompt}`;
    if (lastAutoSentRef.current === sig) return;
    lastAutoSentRef.current = sig;
    void sendMessage(context.initialPrompt, context);
  }, [open, context, sendMessage]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading, error]);

  return (
    <div className="fixed right-5 bottom-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="CBSE Class 10 Study Bot"
          className={`${
            expanded
              ? "w-[calc(100vw-2.5rem)] sm:w-[560px] h-[78vh]"
              : "w-[calc(100vw-2.5rem)] sm:w-[420px] h-[68vh] max-h-[640px]"
          } bg-[var(--bg-surface)] border border-[var(--border-hairline)] rounded-2xl shadow-2xl shadow-slate-950/50 flex flex-col overflow-hidden transition-all duration-200`}
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-[var(--bg-inset)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h2 className="text-[16px] font-bold text-[var(--text-primary)] leading-tight">
                Board Study Bot
              </h2>
              <p className="text-[12px] font-medium text-emerald-600 dark:text-emerald-400 truncate">
                Adaptive CBSE Class 10 Tutor · {profile.mathLevel} Maths · NCERT &amp; PYQ-Grounded
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  title="Start fresh chat"
                  onClick={() => {
                    setMessages([]);
                    setError(null);
                    setLastFailedRequest(null);
                    lastAutoSentRef.current = null;
                    onClearContext();
                  }}
                  className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)]"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                title={expanded ? "Compact view" : "Expand chat"}
                onClick={() => setExpanded((v) => !v)}
                className="hidden sm:flex w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] items-center justify-center text-[var(--text-secondary)]"
              >
                {expanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Board Study Bot"
                className="w-9 h-9 rounded-lg bg-[var(--bg-surface)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Context Banner */}
          {context?.label && (
            <div className="px-4 py-2 bg-indigo-500/10 border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[13px]">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-indigo-500 dark:text-indigo-400 shrink-0" />
                <span className="text-[var(--text-secondary)] truncate">
                  Focused on: <strong className="text-[var(--text-primary)]">{context.label}</strong>
                </span>
              </div>
              <button
                type="button"
                onClick={onClearContext}
                className="text-[var(--text-muted)] hover:text-[var(--text-primary)] text-[12px] font-semibold shrink-0"
              >
                Clear
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-[var(--bg-surface)]">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-[var(--bg-inset)] border border-[var(--border-hairline)] space-y-1.5">
                  <p className="text-[16px] font-semibold text-[var(--text-primary)]">
                    Hi {profile.displayName}, what are we studying today?
                  </p>
                  <p className="text-[14px] text-[var(--text-secondary)] leading-[1.6]">
                    Ask me anything from CBSE Class 10 — concept explanations, step-by-step numericals, PYQ marking schemes, grammar/writing formats, or a quick study plan.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[13px] font-semibold text-[var(--text-muted)]">
                    Quick CBSE Actions
                  </div>
                  {STARTER_PROMPTS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() =>
                        void sendMessage(item.prompt, {
                          mode: item.mode,
                          label: item.label,
                        })
                      }
                      className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-[var(--bg-inset)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-left text-[14px] font-medium text-[var(--text-primary)] transition-colors"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] rounded-2xl px-4 py-3 text-[15px] leading-[1.6] ${
                      msg.role === "user"
                        ? "bg-indigo-600 text-white"
                        : "bg-[var(--bg-inset)] border border-[var(--border-hairline)] text-[var(--text-primary)]"
                    }`}
                  >
                    <MathText text={msg.text} />

                    {msg.role === "model" && msg.referencedPyqs && msg.referencedPyqs.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] space-y-1">
                        <div className="text-[12px] font-semibold text-indigo-600 dark:text-indigo-400">
                          Grounded CBSE PYQ References
                        </div>
                        {msg.referencedPyqs.map((ref, idx) => (
                          <div key={idx} className="text-[12px] text-[var(--text-secondary)]">
                            <span className="font-mono-num text-[var(--text-muted)]">{ref.source}</span>{" "}
                            · <span className="font-medium text-[var(--text-primary)]">{ref.chapter}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="flex items-center gap-2 text-[14px] text-indigo-500 dark:text-indigo-400 py-1.5">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Thinking through CBSE NCERT &amp; PYQs...</span>
              </div>
            )}

            {error && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/40 text-red-600 dark:text-red-400 text-[14px] space-y-2.5">
                <div>{error}</div>
                {lastFailedRequest && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() =>
                      void sendMessage(lastFailedRequest.text, lastFailedRequest.ctx, { isRetry: true })
                    }
                    className="min-h-[36px] px-3.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-700 dark:text-red-300 text-[13px] font-semibold inline-flex items-center gap-1.5 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Message</span>
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(draft);
            }}
            className="p-3 bg-[var(--bg-inset)] border-t border-[var(--border-hairline)] flex items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask anything — e.g. explain trigonometry, solve a doubt..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] focus:border-indigo-500 text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
            <button
              type="submit"
              disabled={loading || !draft.trim()}
              aria-label="Send message"
              className="min-h-[44px] px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[14px] font-semibold flex items-center justify-center gap-1.5 shrink-0 transition-colors"
            >
              <Send className="w-4 h-4" />
              <span>Ask</span>
            </button>
          </form>
        </section>
      )}

      {/* Signature Floating Indigo Study Bot Trigger Button */}
      <button
        type="button"
        onClick={onToggle}
        className="min-h-[48px] px-5 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white text-[15px] font-semibold shadow-2xl shadow-indigo-950/60 border border-indigo-400/40 flex items-center gap-2.5 transition-transform active:scale-[0.98]"
      >
        <MessageSquareText className="w-4 h-4" />
        <span>{open ? "Hide Study Bot" : "Study Bot"}</span>
      </button>
    </div>
  );
};
