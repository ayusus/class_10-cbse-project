import katex from "katex";
import React from "react";

interface MathTextProps {
  text?: string | null;
  className?: string;
}

type Segment =
  | { type: "text"; content: string }
  | { type: "math"; content: string; display: boolean }
  | { type: "bold"; content: string };

function tokenizeInline(line: string): Segment[] {
  if (!line) return [];
  const segments: Segment[] = [];
  // Matches $$...$$, $...$, or **...**
  const regex = /(\$\$[\s\S]+?\$\$|\$(?:\\.|[^$\n])+?\$|\*\*[^*\n]+?\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ type: "text", content: line.slice(lastIndex, match.index) });
    }
    const token = match[0];
    if (token.startsWith("$$") && token.endsWith("$$")) {
      segments.push({ type: "math", content: token.slice(2, -2).trim(), display: true });
    } else if (token.startsWith("$") && token.endsWith("$")) {
      segments.push({ type: "math", content: token.slice(1, -1).trim(), display: false });
    } else if (token.startsWith("**") && token.endsWith("**")) {
      segments.push({ type: "bold", content: token.slice(2, -2) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ type: "text", content: line.slice(lastIndex) });
  }
  return segments;
}

const KATEX_CACHE = new Map<string, string>();
const MAX_KATEX_CACHE = 800;

function renderKatexSafe(tex: string, displayMode: boolean): string | null {
  const cacheKey = `${displayMode ? "D" : "I"}::${tex}`;
  const cached = KATEX_CACHE.get(cacheKey);
  if (cached !== undefined) {
    return cached;
  }
  try {
    const html = katex.renderToString(tex, {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
    if (KATEX_CACHE.size >= MAX_KATEX_CACHE) {
      const oldestKey = KATEX_CACHE.keys().next().value;
      if (oldestKey !== undefined) KATEX_CACHE.delete(oldestKey);
    }
    KATEX_CACHE.set(cacheKey, html);
    return html;
  } catch {
    return null;
  }
}

const MathTextInner: React.FC<MathTextProps> = ({ text, className = "" }) => {
  const safeText = typeof text === "string" ? text : text == null ? "" : String(text);
  if (!safeText) {
    return null;
  }
  const lines = safeText.split("\n");

  return (
    <div className={`space-y-1.5 ${className}`}>
      {lines.map((line, lineIdx) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={lineIdx} className="h-1" />;
        }

        const isHeading = trimmed.startsWith("### ") || trimmed.startsWith("## ");
        const cleanLine = isHeading ? trimmed.replace(/^#{2,3}\s+/, "") : line;
        const segments = tokenizeInline(cleanLine);

        const rendered = segments.map((seg, idx) => {
          if (seg.type === "bold") {
            return (
              <strong key={idx} className="font-semibold text-current">
                {seg.content}
              </strong>
            );
          }
          if (seg.type === "math") {
            const html = renderKatexSafe(seg.content, seg.display);
            if (html) {
              return (
                <span
                  key={idx}
                  className={seg.display ? "block my-1" : "inline-block align-baseline"}
                  dangerouslySetInnerHTML={{ __html: html }}
                />
              );
            }
            return (
              <code key={idx} className="font-mono-num text-indigo-600 dark:text-indigo-400">
                {seg.content}
              </code>
            );
          }
          return <React.Fragment key={idx}>{seg.content}</React.Fragment>;
        });

        if (isHeading) {
          return (
            <h4 key={lineIdx} className="text-[17px] font-semibold text-indigo-600 dark:text-indigo-400 pt-1">
              {rendered}
            </h4>
          );
        }

        return (
          <p key={lineIdx} className="leading-[1.6]">
            {rendered}
          </p>
        );
      })}
    </div>
  );
};

export const MathText = React.memo(MathTextInner);
