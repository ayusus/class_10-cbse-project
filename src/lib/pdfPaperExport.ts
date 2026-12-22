import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

export interface PdfQuestionInput {
  id: string;
  subjectId: string;
  chapterTitle: string;
  questionType: string;
  marks: number;
  sourceLabel?: string;
  sectionCode?: string;
  sectionTitle?: string;
  sectionInstruction?: string;
  questionNumber?: number;
  passage?: string;
  passageHindi?: string;
  prompt: string;
  promptHindi?: string;
  orPrompt?: string;
  orPromptHindi?: string;
  options: string[];
  optionsHindi?: string[];
  visuallyImpairedPrompt?: string;
  visuallyImpairedPromptHindi?: string;
  correctIndex?: number | null;
  answer?: string;
  markingScheme: string[];
}

export interface PdfPaperInput {
  title: string;
  subjectId: string;
  subjectLabel: string;
  mathLevel: "Standard" | "Basic";
  maxMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  questions: PdfQuestionInput[];
  paperStyle?: "sqp" | "board_exam";
  bilingualHindi?: boolean;
  includeVisuallyImpaired?: boolean;
  setLabel?: string;
  seriesLabel?: string;
  qpCode?: string;
  sessionLabel?: string;
}

const SUBJECT_META: Record<
  string,
  { upperName: string; hindiName: string; code: string; defaultQp: string; defaultSeries: string }
> = {
  math: {
    upperName: "MATHEMATICS (STANDARD)",
    hindiName: "गणित (मानक)",
    code: "041",
    defaultQp: "30/4/1",
    defaultSeries: "H4EFG",
  },
  science: {
    upperName: "SCIENCE",
    hindiName: "विज्ञान",
    code: "086",
    defaultQp: "31/1/1",
    defaultSeries: "S2KLM",
  },
  sst: {
    upperName: "SOCIAL SCIENCE",
    hindiName: "सामाजिक विज्ञान",
    code: "087",
    defaultQp: "32/2/1",
    defaultSeries: "R3PQT",
  },
  english: {
    upperName: "ENGLISH (LANGUAGE AND LITERATURE)",
    hindiName: "अंग्रेजी (भाषा एवं साहित्य)",
    code: "184",
    defaultQp: "2/1/1",
    defaultSeries: "E1BCD",
  },
  "hindi-a": {
    upperName: "HINDI COURSE – A",
    hindiName: "हिन्दी (पाठ्यक्रम - अ)",
    code: "002",
    defaultQp: "3/1/1",
    defaultSeries: "H1AKP",
  },
  "hindi-b": {
    upperName: "HINDI COURSE – B",
    hindiName: "हिन्दी (पाठ्यक्रम - ब)",
    code: "085",
    defaultQp: "4/1/1",
    defaultSeries: "H2BLN",
  },
  french: {
    upperName: "FRENCH",
    hindiName: "फ़्रेंच",
    code: "018",
    defaultQp: "018/1",
    defaultSeries: "F1MRS",
  },
  sanskrit: {
    upperName: "SANSKRIT",
    hindiName: "संस्कृतम्",
    code: "122",
    defaultQp: "122/1",
    defaultSeries: "K1VGD",
  },
};

const SECTION_HINDI_MAP: Array<[string, string]> = [
  ["SECTION A — HISTORY", "खण्ड - क : इतिहास"],
  ["SECTION B — GEOGRAPHY", "खण्ड - ख : भूगोल"],
  ["SECTION C — POLITICAL SCIENCE", "खण्ड - ग : राजनीति विज्ञान"],
  ["SECTION D — ECONOMICS", "खण्ड - घ : अर्थशास्त्र"],
  ["SECTION A — BIOLOGY", "खण्ड - क : जीव विज्ञान"],
  ["SECTION B — CHEMISTRY", "खण्ड - ख : रसायन विज्ञान"],
  ["SECTION C — PHYSICS", "खण्ड - ग : भौतिक विज्ञान"],
  ["SECTION – A", "खण्ड - क"],
  ["SECTION A", "खण्ड - क"],
  ["SECTION – B", "खण्ड - ख"],
  ["SECTION B", "खण्ड - ख"],
  ["SECTION – C", "खण्ड - ग"],
  ["SECTION C", "खण्ड - ग"],
  ["SECTION – D", "खण्ड - घ"],
  ["SECTION D", "खण्ड - घ"],
  ["SECTION – E", "खण्ड - ङ"],
  ["SECTION E", "खण्ड - ङ"],
  ["SECTION – F", "खण्ड - च"],
  ["SECTION F", "खण्ड - च"],
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function makeSafeFilename(raw: string): string {
  return raw
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 72);
}

function formatDuration(minutes: number): string {
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return `${hrs} ${hrs === 1 ? "hour" : "hours"}`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} minutes`;
}

function convertLatexToHtml(expr: string): string {
  let s = escapeHtml(expr);

  // Clean \text{...} / \mathrm{...} / \mathbf{...}
  s = s.replace(/\\(?:text|mathrm|textbf|mathbf)\{([^{}]*)\}/g, "$1");
  // Handle \xrightarrow{label}
  s = s.replace(/\\xrightarrow\{([^{}]*)\}/g, '<span class="rxn-arrow"><sup>$1</sup>→</span>');
  // Handle \frac{a}{b} (two passes for simple nesting)
  for (let i = 0; i < 2; i += 1) {
    s = s.replace(
      /\\d?frac\{([^{}]+)\}\{([^{}]+)\}/g,
      '<span class="frac"><span class="num">$1</span><span class="den">$2</span></span>',
    );
  }
  // Handle \sqrt{x}
  s = s.replace(/\\sqrt\{([^{}]+)\}/g, "√($1)");

  // Common LaTeX symbols
  const symbols: Array<[RegExp, string]> = [
    [/\\alpha/g, "α"],
    [/\\beta/g, "β"],
    [/\\gamma/g, "γ"],
    [/\\delta/g, "δ"],
    [/\\Delta/g, "Δ"],
    [/\\theta/g, "θ"],
    [/\\pi/g, "π"],
    [/\\rho/g, "ρ"],
    [/\\lambda/g, "λ"],
    [/\\Omega/g, "Ω"],
    [/\\mu/g, "μ"],
    [/\\sigma/g, "σ"],
    [/\\phi/g, "φ"],
    [/\\times/g, "×"],
    [/\\div/g, "÷"],
    [/\\cdot/g, "·"],
    [/\\pm/g, "±"],
    [/\\mp/g, "∓"],
    [/\\leq|\\le/g, "≤"],
    [/\\geq|\\ge/g, "≥"],
    [/\\neq|\\ne/g, "≠"],
    [/\\approx/g, "≈"],
    [/\\equiv/g, "≡"],
    [/\\propto/g, "∝"],
    [/\\infty/g, "∞"],
    [/\\angle/g, "∠"],
    [/\\triangle/g, "△"],
    [/\\perp/g, "⊥"],
    [/\\parallel/g, "∥"],
    [/\\sim/g, "∼"],
    [/\\cong/g, "≅"],
    [/\\circ/g, "°"],
    [/\\degree/g, "°"],
    [/\\to|\\rightarrow/g, "→"],
    [/\\leftarrow/g, "←"],
    [/\\Rightarrow/g, "⇒"],
    [/\\Leftrightarrow/g, "⇔"],
    [/\\therefore/g, "∴"],
    [/\\because/g, "∵"],
    [/\\sin/g, "sin"],
    [/\\cos/g, "cos"],
    [/\\tan/g, "tan"],
    [/\\cot/g, "cot"],
    [/\\sec/g, "sec"],
    [/\\csc|\\operatorname\{cosec\}/g, "cosec"],
    [/\\log/g, "log"],
    [/\\left|\\right/g, ""],
    [/\\quad|\\qquad|\\,|\\;/g, " "],
    [/\\\{/g, "{"],
    [/\\\}/g, "}"],
    [/\\([a-zA-Z]+)/g, "$1"],
  ];
  for (const [re, rep] of symbols) {
    s = s.replace(re, rep);
  }

  // Superscripts & subscripts
  s = s.replace(/\^\{([^{}]+)\}/g, "<sup>$1</sup>");
  s = s.replace(/\^([0-9a-zA-Z°+\-]+)/g, "<sup>$1</sup>");
  s = s.replace(/_\{([^{}]+)\}/g, "<sub>$1</sub>");
  s = s.replace(/_([0-9a-zA-Z]+)/g, "<sub>$1</sub>");
  return s;
}

/**
 * Converts text containing `$...$`, `$$...$$`, bold `**...**`, newlines, and markdown pipe tables
 * into clean textbook-grade HTML using strictly classic CSS properties.
 */
function renderRichTextHtml(raw: string): string {
  if (!raw) return "";
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    // Detect markdown pipe table (like CBSE Match-the-following)
    if (
      trimmed.startsWith("|") &&
      trimmed.endsWith("|") &&
      i + 1 < lines.length &&
      /^\|[\s\-:|]+\|$/.test((lines[i + 1] ?? "").trim())
    ) {
      const tableLines: string[] = [trimmed];
      let j = i + 2;
      while (j < lines.length) {
        const tl = (lines[j] ?? "").trim();
        if (tl.startsWith("|") && tl.endsWith("|")) {
          tableLines.push(tl);
          j += 1;
        } else {
          break;
        }
      }
      const splitRow = (r: string) =>
        r
          .slice(1, -1)
          .split("|")
          .map((c) => renderInlineHtml(c.trim()));
      const headers = splitRow(tableLines[0] ?? "");
      const bodyRows = tableLines.slice(1).map(splitRow);
      out.push(
        `<table class="cbse-table"><thead><tr>${headers.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${bodyRows
          .map((row) => `<tr>${row.map((cell) => `<td>${cell}</td>`).join("")}</tr>`)
          .join("")}</tbody></table>`,
      );
      i = j;
      continue;
    }

    if (trimmed.length === 0) {
      out.push('<div class="spacer"></div>');
    } else {
      out.push(`<div>${renderInlineHtml(line)}</div>`);
    }
    i += 1;
  }
  return out.join("");
}

function renderInlineHtml(text: string): string {
  // Split around $$...$$ and $...$ math tokens first
  const segments = text.split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+\$)/g);
  return segments
    .map((seg) => {
      if (seg.startsWith("$$") && seg.endsWith("$$") && seg.length > 4) {
        return `<span class="math-expr">${convertLatexToHtml(seg.slice(2, -2).trim())}</span>`;
      }
      if (seg.startsWith("$") && seg.endsWith("$") && seg.length > 2) {
        return `<span class="math-expr">${convertLatexToHtml(seg.slice(1, -1).trim())}</span>`;
      }
      // Escape non-math text and apply simple **bold** and *italic*
      let html = escapeHtml(seg);
      html = html.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
      html = html.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
      return html;
    })
    .join("");
}

function makeQrSvg(size = 38): string {
  // Clean geometric stylized CBSE booklet QR placeholder mark
  return `<svg width="${size}" height="${size}" viewBox="0 0 21 21" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">
    <rect width="21" height="21" fill="#ffffff"/>
    <path d="M0 0h7v7H0zM1 1v5h5V1zM2 2h3v3H2zM14 0h7v7h-7zM15 1v5h5V1zM16 2h3v3h-3zM0 14h7v7H0zM1 15v5h5v-5zM2 16h3v3H2z" fill="#111111"/>
    <path d="M9 1h2v2H9zM9 4h1v2H9zM11 4h2v2h-2zM8 8h3v1H8zM12 8h2v2h-2zM15 9h2v2h-2zM18 8h2v3h-2zM2 9h2v2H2zM5 10h2v1H5zM8 11h2v3H8zM11 12h2v1h-2zM14 13h3v1h-3zM18 14h2v2h-2zM9 15h1v2H9zM11 16h2v2h-2zM15 16h2v4h-2zM18 18h2v2h-2zM9 19h2v1H9z" fill="#111111"/>
  </svg>`;
}

function makeBarcodeSvg(width = 110, height = 26): string {
  const bars = [2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 1, 2, 1, 3, 1, 1, 2];
  let x = 2;
  const rects: string[] = [];
  bars.forEach((w, idx) => {
    if (idx % 2 === 0) {
      rects.push(`<rect x="${x}" y="0" width="${w * 1.9}" height="${height}" fill="#111111"/>`);
    }
    x += w * 1.9;
  });
  return `<svg width="${width}" height="${height}" viewBox="0 0 ${Math.ceil(x + 2)} ${height}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges">${rects.join("")}</svg>`;
}

function getHindiSectionLabel(title: string): string | null {
  const upper = title.toUpperCase();
  for (const [k, v] of SECTION_HINDI_MAP) {
    if (upper.startsWith(k)) return v;
  }
  return null;
}

function groupSections(questions: PdfQuestionInput[]) {
  const groups: Array<{
    title: string;
    instruction?: string;
    marks: number;
    items: Array<{ q: PdfQuestionInput; num: number }>;
  }> = [];
  questions.forEach((q, idx) => {
    const num = q.questionNumber ?? idx + 1;
    const key = (q.sectionTitle || q.sectionCode || q.questionType || "Section A").trim();
    const last = groups[groups.length - 1];
    if (last && last.title === key) {
      last.items.push({ q, num });
      last.marks += Number(q.marks || 0);
    } else {
      groups.push({
        title: key,
        instruction: q.sectionInstruction,
        marks: Number(q.marks || 0),
        items: [{ q, num }],
      });
    }
  });
  return groups;
}

const PDF_STYLES = `
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #ffffff;
    color: #000000;
    font-family: "Times New Roman", "Georgia", "Noto Sans Devanagari", serif;
    font-size: 13.2px;
    line-height: 1.44;
    -webkit-font-smoothing: antialiased;
  }
  .page {
    width: 794px;
    height: 1123px;
    background: #ffffff;
    color: #000000;
    padding: 36px 46px 52px 46px;
    position: relative;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .page-content {
    flex: 1;
    min-height: 0;
  }
  .page-footer {
    position: absolute;
    left: 46px;
    right: 46px;
    bottom: 20px;
    border-top: 1.5px solid #000000;
    padding-top: 5px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 11px;
    color: #000000;
  }
  .sqp-footer {
    position: absolute;
    left: 46px;
    right: 46px;
    bottom: 20px;
    padding-top: 4px;
    text-align: center;
    font-size: 10.5px;
    color: #111111;
    border-top: 1px solid #cbd5e1;
  }
  .cover-top {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 14px;
  }
  .series-box {
    border: 1.8px solid #000000;
    padding: 6px 14px;
    font-size: 17px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }
  .set-box {
    border: 1.8px solid #000000;
    padding: 6px 16px;
    font-size: 17px;
    font-weight: 700;
    background: #f3f4f6;
  }
  .cover-mid {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 20px;
    margin-bottom: 18px;
  }
  .roll-area {
    flex: 1;
    text-align: center;
    padding-top: 6px;
  }
  .roll-boxes {
    display: inline-flex;
    border: 1.6px solid #000000;
    border-radius: 6px;
    overflow: hidden;
    margin: 6px 0 8px 0;
  }
  .roll-cell {
    width: 30px;
    height: 36px;
    border-right: 1px solid #4b5563;
    background: #f9fafb;
  }
  .roll-cell:last-child { border-right: none; }
  .qp-right {
    width: 270px;
  }
  .qp-code-row {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 10px;
    margin-bottom: 8px;
  }
  .qp-code-val {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: 0.4px;
  }
  .qp-warn-box {
    border: 1.6px solid #000000;
    border-radius: 10px;
    padding: 8px 10px;
    font-size: 12px;
    line-height: 1.38;
  }
  .note-grid {
    display: flex;
    border-top: 1px solid #9ca3af;
    border-bottom: 1px solid #9ca3af;
    padding: 12px 0;
    margin: 14px 0 22px 0;
  }
  .note-col {
    flex: 1;
    padding: 0 14px;
    font-size: 13px;
    line-height: 1.5;
  }
  .note-col:first-child {
    border-right: 1.2px solid #000000;
  }
  .note-col ol {
    margin: 6px 0 0 0;
    padding-left: 22px;
  }
  .note-col li {
    margin-bottom: 8px;
  }
  .subject-banner {
    border: 1.8px solid #000000;
    border-radius: 16px;
    padding: 20px 24px;
    margin-top: 16px;
    background: #f9fafb;
  }
  .subject-banner-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  .subject-title-block {
    text-align: center;
    margin: 6px 0 16px 0;
  }
  .subject-title-hi {
    font-size: 22px;
    font-weight: 700;
    font-family: "Noto Sans Devanagari", "Times New Roman", serif;
    margin-bottom: 4px;
  }
  .subject-title-en {
    font-size: 24px;
    font-weight: 700;
    letter-spacing: 0.4px;
  }
  .banner-meta {
    display: flex;
    justify-content: space-between;
    font-size: 14.5px;
    font-style: italic;
    font-weight: 600;
    border-top: 1px solid #d1d5db;
    padding-top: 10px;
  }
  .sqp-header {
    text-align: center;
    margin-bottom: 12px;
  }
  .sqp-header .title-line {
    font-size: 16px;
    font-weight: 700;
    letter-spacing: 0.25px;
  }
  .sqp-meta-bar {
    display: flex;
    justify-content: space-between;
    font-size: 13.5px;
    font-weight: 700;
    padding: 8px 0 10px 0;
    border-bottom: 1.5px solid #000000;
    margin-bottom: 10px;
  }
  .inst-block {
    margin-bottom: 12px;
    font-size: 12.2px;
    line-height: 1.42;
  }
  .inst-block ol {
    margin: 4px 0 0 0;
    padding-left: 20px;
  }
  .inst-block li {
    margin-bottom: 2.5px;
  }
  .sec-header {
    border-top: 1.6px solid #000000;
    border-bottom: 1.6px solid #000000;
    padding: 6px 8px;
    margin: 12px 0 8px 0;
    text-align: center;
    background: #f8fafc;
  }
  .sec-title {
    font-size: 13.8px;
    font-weight: 700;
    letter-spacing: 0.3px;
  }
  .sec-sub {
    font-size: 11px;
    font-style: italic;
    color: #374151;
    margin-top: 2px;
  }
  .q-block {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 7px 0;
    border-bottom: 1px solid #e5e7eb;
    font-size: 12.6px;
    line-height: 1.44;
  }
  .q-num {
    width: 28px;
    font-weight: 700;
    flex-shrink: 0;
  }
  .q-body {
    flex: 1;
    min-width: 0;
  }
  .q-marks {
    width: 34px;
    text-align: right;
    font-weight: 700;
    flex-shrink: 0;
  }
  .passage-box {
    background: #f3f4f6;
    border: 1px solid #9ca3af;
    padding: 7px 10px;
    margin-bottom: 6px;
    font-size: 12px;
    line-height: 1.42;
  }
  .q-hindi {
    font-family: "Noto Sans Devanagari", "Times New Roman", serif;
    font-size: 12.2px;
    color: #111827;
    margin-top: 3px;
  }
  .opts-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    column-gap: 16px;
    row-gap: 3px;
    margin-top: 5px;
    font-size: 12.2px;
  }
  .opt-item {
    display: flex;
    gap: 5px;
    align-items: flex-start;
  }
  .or-divider {
    text-align: center;
    font-weight: 700;
    font-size: 12px;
    margin: 6px 0 4px 0;
    letter-spacing: 0.6px;
  }
  .vi-box {
    margin-top: 6px;
    border: 1px dashed #374151;
    background: #f9fafb;
    padding: 6px 9px;
    font-size: 11.6px;
    line-height: 1.4;
  }
  .cbse-table {
    width: 100%;
    border-collapse: collapse;
    margin: 6px 0;
    font-size: 11.8px;
  }
  .cbse-table th, .cbse-table td {
    border: 1px solid #111111;
    padding: 4px 7px;
    text-align: left;
    vertical-align: top;
  }
  .cbse-table th {
    background: #f3f4f6;
    font-weight: 700;
  }
  .frac {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    vertical-align: middle;
    margin: 0 2px;
    font-size: 0.88em;
    line-height: 1.05;
  }
  .frac .num {
    border-bottom: 1px solid #000000;
    padding: 0 2px;
  }
  .frac .den {
    padding: 0 2px;
  }
  .math-expr {
    font-family: "Times New Roman", "Georgia", serif;
    font-style: italic;
  }
  .rxn-arrow {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    vertical-align: middle;
    line-height: 0.9;
    margin: 0 3px;
  }
  .spacer { height: 4px; }
  .ms-row {
    display: flex;
    border-bottom: 1px solid #cbd5e1;
    border-left: 1px solid #111111;
    border-right: 1px solid #111111;
    font-size: 12px;
    line-height: 1.42;
  }
  .ms-header-row {
    display: flex;
    background: #f3f4f6;
    border: 1.4px solid #111111;
    font-weight: 700;
    font-size: 12px;
    text-align: center;
  }
  .ms-col-q {
    width: 48px;
    padding: 6px;
    border-right: 1px solid #111111;
    font-weight: 700;
    text-align: center;
    flex-shrink: 0;
  }
  .ms-col-ans {
    flex: 1;
    padding: 6px 10px;
    border-right: 1px solid #111111;
    min-width: 0;
  }
  .ms-col-m {
    width: 56px;
    padding: 6px;
    font-weight: 700;
    text-align: center;
    flex-shrink: 0;
  }
  .end-banner {
    text-align: center;
    font-weight: 700;
    font-size: 12px;
    letter-spacing: 0.8px;
    border-top: 1.5px solid #000000;
    margin-top: 16px;
    padding-top: 8px;
  }
`;

function buildCoverPageHtml(
  paper: PdfPaperInput,
  meta: (typeof SUBJECT_META)[string],
  totalQuestions: number,
  maxMarks: number,
  totalPagesEstimate: number,
): string {
  const qpCode = paper.qpCode || meta.defaultQp;
  const series = (paper.seriesLabel || meta.defaultSeries).replace(/^Series:\s*/i, "");
  const setLabel = paper.setLabel || "SET ~ 1";
  const dur = formatDuration(paper.durationMinutes || 180);
  return `
    <div class="cover-top">
      <div class="series-box">Series : ${escapeHtml(series)}</div>
      <div>${makeQrSvg(42)}</div>
      <div class="set-box">${escapeHtml(setLabel)}</div>
    </div>

    <div class="cover-mid">
      <div class="roll-area">
        <div style="font-size:14px;font-weight:700;font-family:'Noto Sans Devanagari',serif;">रोल नं.</div>
        <div style="font-size:14px;font-weight:700;">Roll No.</div>
        <div class="roll-boxes">
          ${Array.from({ length: 8 }).map(() => '<div class="roll-cell"></div>').join("")}
        </div>
        <div>${makeBarcodeSvg(140, 32)}</div>
      </div>

      <div class="qp-right">
        <div class="qp-code-row">
          <div style="text-align:right;font-size:12px;font-weight:700;line-height:1.25;">
            <div style="font-family:'Noto Sans Devanagari',serif;">प्रश्न-पत्र कोड</div>
            <div>Q.P. Code</div>
          </div>
          <div class="qp-code-val">${escapeHtml(qpCode)}</div>
        </div>
        <div class="qp-warn-box">
          <div style="font-family:'Noto Sans Devanagari',serif;margin-bottom:3px;">
            परीक्षार्थी प्रश्न-पत्र कोड को उत्तर-पुस्तिका के मुख-पृष्ठ पर अवश्य लिखें।
          </div>
          <div style="font-weight:600;">
            Candidates must write the Q.P. Code on the title page of the answer-book.
          </div>
        </div>
      </div>
    </div>

    <div class="note-grid">
      <div class="note-col" style="font-family:'Noto Sans Devanagari',serif;">
        <div style="font-weight:700;font-size:13.5px;">नोट</div>
        <ol type="I">
          <li>कृपया जाँच कर लें कि इस प्रश्न-पत्र में मुद्रित पृष्ठ <strong>${totalPagesEstimate}</strong> हैं।</li>
          <li>कृपया जाँच कर लें कि इस प्रश्न-पत्र में <strong>${totalQuestions}</strong> प्रश्न हैं।</li>
          <li>प्रश्न-पत्र में दाहिने हाथ की ओर दिए गए प्रश्न-पत्र कोड को परीक्षार्थी उत्तर-पुस्तिका के मुख-पृष्ठ पर लिखें।</li>
          <li>कृपया प्रश्न का उत्तर लिखना शुरू करने से पहले, उत्तर-पुस्तिका में यथास्थान पर प्रश्न का क्रमांक अवश्य लिखें।</li>
          <li>इस प्रश्न-पत्र को पढ़ने के लिए 15 मिनट का समय दिया गया है। इस अवधि के दौरान छात्र केवल प्रश्न-पत्र को पढ़ेंगे और उत्तर-पुस्तिका पर कोई उत्तर नहीं लिखेंगे।</li>
        </ol>
      </div>
      <div class="note-col">
        <div style="font-weight:700;font-size:13.5px;">NOTE</div>
        <ol type="I">
          <li>Please check that this question paper contains <strong>${totalPagesEstimate}</strong> printed pages.</li>
          <li>Please check that this question paper contains <strong>${totalQuestions}</strong> questions.</li>
          <li>Q.P. Code given on the right hand side of the question paper should be written on the title page of the answer-book by the candidate.</li>
          <li>Please write down the Serial Number of the question in the answer-book at the given place before attempting it.</li>
          <li>15 minutes time has been allotted to read this question paper. The students will read the question paper only and will not write any answer on the answer-book during this period.</li>
        </ol>
      </div>
    </div>

    <div class="subject-banner">
      <div class="subject-banner-top">
        <div>${makeQrSvg(40)}</div>
        <div>${makeBarcodeSvg(140, 28)}</div>
      </div>
      <div class="subject-title-block">
        <div class="subject-title-hi">${escapeHtml(meta.hindiName)}</div>
        <div class="subject-title-en">${escapeHtml(meta.upperName)}</div>
        <div style="font-size:12.5px;margin-top:4px;font-weight:600;">(Subject Code : ${escapeHtml(meta.code)})</div>
      </div>
      <div class="banner-meta">
        <div>
          <span style="font-family:'Noto Sans Devanagari',serif;font-style:normal;">निर्धारित समय : 3 घण्टे</span><br/>
          Time allowed : ${escapeHtml(dur)}
        </div>
        <div style="text-align:right;">
          <span style="font-family:'Noto Sans Devanagari',serif;font-style:normal;">अधिकतम अंक : ${maxMarks}</span><br/>
          Maximum Marks : ${maxMarks}
        </div>
      </div>
    </div>
  `;
}

function buildFlowBlocks(
  paper: PdfPaperInput,
  mode: "paper" | "ms",
  meta: (typeof SUBJECT_META)[string],
): string[] {
  const isMs = mode === "ms";
  const isBoardExam = paper.paperStyle === "board_exam";
  const showHindi = Boolean(paper.bilingualHindi);
  const showVi = Boolean(paper.includeVisuallyImpaired);
  const maxMarks = paper.maxMarks || paper.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const dur = formatDuration(paper.durationMinutes || 180);
  const session = paper.sessionLabel || "2025-26";
  const qpCode = paper.qpCode || meta.defaultQp;
  const blocks: string[] = [];

  if (isMs) {
    blocks.push(`
      <div class="sqp-header">
        <div class="title-line">CENTRAL BOARD OF SECONDARY EDUCATION</div>
        <div class="title-line">MARKING SCHEME — CLASS X (${escapeHtml(session)})</div>
        <div class="title-line">${escapeHtml(meta.upperName)} (Code–${escapeHtml(meta.code)}) · Q.P. Code: ${escapeHtml(qpCode)}</div>
      </div>
      <div class="sqp-meta-bar">
        <span>Time Allowed: ${escapeHtml(dur)}</span>
        <span>Maximum Marks: ${maxMarks}</span>
      </div>
      <div class="passage-box" style="font-style:italic;margin-bottom:10px;">
        <strong>Evaluation Guidelines:</strong> Award step marks strictly as indicated in brackets (e.g., [½M], [1M]). Accept valid alternative mathematical/scientific methods leading to the correct answer with proper SI units.
      </div>
    `);
  } else if (!isBoardExam) {
    blocks.push(`
      <div class="sqp-header">
        <div class="title-line">${escapeHtml(meta.upperName)}–Code–${escapeHtml(meta.code)}</div>
        <div class="title-line">SAMPLE QUESTION PAPER</div>
        <div class="title-line">CLASS: X (${escapeHtml(session)})</div>
      </div>
      <div class="sqp-meta-bar">
        <span>Time Allowed: ${escapeHtml(dur)}</span>
        <span>Maximum Marks: ${maxMarks}</span>
      </div>
    `);
  }

  // General Instructions (both SQP and Board Exam interior start)
  if (!isMs) {
    const instList =
      paper.generalInstructions.length > 0
        ? paper.generalInstructions
        : [
            "All questions are compulsory. However, internal choice is provided in select questions.",
            "Draw neat, labelled diagrams and write SI units wherever required.",
          ];
    blocks.push(`
      <div class="inst-block">
        <div style="font-weight:700;font-size:13px;text-decoration:underline;">
          ${showHindi && isBoardExam ? "सामान्य निर्देश / General Instructions :" : "General Instructions:"}
        </div>
        <ol>
          ${instList.map((inst) => `<li>${escapeHtml(inst)}</li>`).join("")}
        </ol>
      </div>
    `);
  }

  const sections = groupSections(paper.questions);
  if (isMs) {
    blocks.push(`
      <div class="ms-header-row">
        <div class="ms-col-q">Q. No.</div>
        <div class="ms-col-ans">Expected Answer / Value Points &amp; Step-Marking Split</div>
        <div class="ms-col-m">Marks</div>
      </div>
    `);
    for (const sec of sections) {
      blocks.push(`
        <div class="sec-header" style="margin:8px 0 0 0;">
          <div class="sec-title">${escapeHtml(sec.title)} (${sec.marks} ${sec.marks === 1 ? "mark" : "marks"})</div>
        </div>
      `);
      for (const { q, num } of sec.items) {
        const mcqLine =
          q.correctIndex !== null && q.correctIndex !== undefined && q.options[q.correctIndex]
            ? `<div style="margin-bottom:3px;"><strong>Correct Option:</strong> (${String.fromCharCode(65 + q.correctIndex)}) ${renderInlineHtml(q.options[q.correctIndex]!)}</div>`
            : "";
        const ansLine = q.answer
          ? `<div style="margin-bottom:3px;"><strong>Answer / Value Point:</strong> ${renderRichTextHtml(q.answer)}</div>`
          : "";
        const stepsLine =
          q.markingScheme.length > 0
            ? `<ol style="margin:3px 0 0 0;padding-left:18px;">${q.markingScheme
                .map((s) => `<li style="margin-bottom:2px;">${renderInlineHtml(s)}</li>`)
                .join("")}</ol>`
            : "";
        blocks.push(`
          <div class="ms-row">
            <div class="ms-col-q">${num}.</div>
            <div class="ms-col-ans">
              ${mcqLine}
              ${ansLine}
              ${stepsLine}
              ${!mcqLine && !ansLine && !stepsLine ? "<em>Step marks as per NCERT value points.</em>" : ""}
            </div>
            <div class="ms-col-m">${q.marks}</div>
          </div>
        `);
      }
    }
    blocks.push(`<div class="end-banner">— END OF MARKING SCHEME —</div>`);
    return blocks;
  }

  for (const sec of sections) {
    const hiLabel = showHindi ? getHindiSectionLabel(sec.title) : null;
    blocks.push(`
      <div class="sec-header">
        <div class="sec-title">
          ${hiLabel ? `<span style="font-family:'Noto Sans Devanagari',serif;">${escapeHtml(hiLabel)}</span> / ` : ""}${escapeHtml(sec.title)} (${sec.marks} ${sec.marks === 1 ? "mark" : "marks"})
        </div>
        ${sec.instruction ? `<div class="sec-sub">${escapeHtml(sec.instruction)}</div>` : ""}
      </div>
    `);

    for (const { q, num } of sec.items) {
      const needsVi =
        showVi &&
        (Boolean(q.visuallyImpairedPrompt) ||
          q.questionType === "Picture-Based" ||
          /diagram|figure|graph|map|cartoon|image|picture|circuit|ray/i.test(q.prompt));

      const passageHtml = q.passage
        ? `<div class="passage-box">
            <div style="font-weight:700;font-style:italic;font-size:11px;margin-bottom:3px;">
              ${showHindi ? "निम्नलिखित गद्यांश / स्रोत को ध्यानपूर्वक पढ़ें / Read the given text carefully:" : "Read the given text and answer the following questions:"}
            </div>
            ${renderRichTextHtml(q.passage)}
            ${showHindi && q.passageHindi ? `<div class="q-hindi" style="border-top:1px solid #cbd5e1;padding-top:3px;">${renderRichTextHtml(q.passageHindi)}</div>` : ""}
          </div>`
        : "";

      const optsHtml =
        q.options.length > 0
          ? `<div class="opts-grid">
              ${q.options
                .map(
                  (opt, oIdx) => `
                  <div class="opt-item">
                    <strong>(${String.fromCharCode(65 + oIdx)})</strong>
                    <span>
                      ${renderInlineHtml(opt)}
                      ${showHindi && q.optionsHindi?.[oIdx] ? `<span class="q-hindi" style="display:block;">${renderInlineHtml(q.optionsHindi[oIdx]!)}</span>` : ""}
                    </span>
                  </div>`,
                )
                .join("")}
            </div>`
          : "";

      const orHtml = q.orPrompt
        ? `<div class="or-divider">${showHindi ? "अथवा / OR" : "OR"}</div>
           <div>${renderRichTextHtml(q.orPrompt)}</div>
           ${showHindi && q.orPromptHindi ? `<div class="q-hindi">${renderRichTextHtml(q.orPromptHindi)}</div>` : ""}`
        : "";

      const viHtml = needsVi
        ? `<div class="vi-box">
            <strong>${showHindi ? `केवल दृष्टिबाधित परीक्षार्थियों के लिए / Note: The following question is for Visually Impaired Candidates only in lieu of Q. No. ${num}:` : `Note: The following question is for Visually Impaired Candidates only in lieu of Q. No. ${num}:`}</strong>
            <div style="margin-top:2px;">
              ${q.visuallyImpairedPrompt ? renderRichTextHtml(q.visuallyImpairedPrompt) : "Explain the core concept, cause, or geographical/scientific principle related to this question in words without referring to the visual input or map."}
            </div>
            ${showHindi && q.visuallyImpairedPromptHindi ? `<div class="q-hindi">${renderRichTextHtml(q.visuallyImpairedPromptHindi)}</div>` : ""}
          </div>`
        : "";

      blocks.push(`
        <div class="q-block">
          <div class="q-num">${num}.</div>
          <div class="q-body">
            ${passageHtml}
            <div>${renderRichTextHtml(q.prompt)}</div>
            ${showHindi && q.promptHindi ? `<div class="q-hindi">${renderRichTextHtml(q.promptHindi)}</div>` : ""}
            ${optsHtml}
            ${orHtml}
            ${viHtml}
          </div>
          <div class="q-marks">${q.marks}</div>
        </div>
      `);
    }
  }

  blocks.push(`<div class="end-banner">— END OF QUESTION PAPER —</div>`);
  return blocks;
}

function makeFooterHtml(
  mode: "paper" | "ms",
  isBoardExam: boolean,
  qpCode: string,
  pageNum: number,
  totalPages: number,
  session: string,
): string {
  if (isBoardExam && mode === "paper") {
    return `
      <div class="page-footer">
        <span style="font-weight:700;">${escapeHtml(qpCode)}</span>
        <span style="font-weight:700;">${pageNum} | Page</span>
        <span style="display:flex;align-items:center;gap:10px;">
          ${makeQrSvg(20)}
          ${pageNum < totalPages ? '<em style="font-weight:700;">P.T.O.</em>' : ""}
        </span>
      </div>
    `;
  }
  return `
    <div class="sqp-footer">
      <div style="font-weight:700;margin-bottom:2px;">${pageNum}</div>
      <div>${mode === "ms" ? `Official-Style CBSE Class X Marking Scheme · Session ${escapeHtml(session)}` : `Please note that the assessment scheme of the Academic Session 2024-25 will continue in the current session i.e. ${escapeHtml(session)}`}</div>
    </div>
  `;
}

async function generateCbsePdf(paper: PdfPaperInput, mode: "paper" | "ms"): Promise<string> {
  const baseMeta = SUBJECT_META[paper.subjectId] ?? {
    upperName: paper.subjectLabel.replace(/\(\d+\)/g, "").trim().toUpperCase(),
    hindiName: paper.subjectLabel,
    code: "086",
    defaultQp: "31/1/1",
    defaultSeries: "CBSE/X",
  };
  const meta =
    paper.subjectId === "math" && paper.mathLevel === "Basic"
      ? {
          upperName: "MATHEMATICS (BASIC)",
          hindiName: "गणित (बुनियादी)",
          code: "241",
          defaultQp: "430/4/1",
          defaultSeries: "B4EFG",
        }
      : baseMeta;

  const isBoardExam = paper.paperStyle === "board_exam";
  const qpCode = paper.qpCode || meta.defaultQp;
  const session = paper.sessionLabel || "2025-26";
  const maxMarks = paper.maxMarks || paper.questions.reduce((s, q) => s + Number(q.marks || 0), 0);

  // Create isolated offscreen iframe with zero Tailwind/oklch CSS so html2canvas renders flawlessly
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "820px";
  iframe.style.height = "1200px";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument;
    if (!doc) throw new Error("Unable to initialize PDF layout engine.");

    doc.open();
    doc.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"/>
      <link rel="preconnect" href="https://fonts.googleapis.com"/>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+Devanagari:wght@400;600;700&display=swap" rel="stylesheet"/>
      <style>${PDF_STYLES}</style>
    </head><body><div id="measure" style="width:702px;background:#fff;"></div><div id="pages"></div></body></html>`);
    doc.close();

    // Wait briefly for web fonts (Devanagari) if online
    await Promise.race([
      iframe.contentWindow?.document.fonts?.ready ?? Promise.resolve(),
      new Promise((r) => setTimeout(r, 1200)),
    ]);

    const measureEl = doc.getElementById("measure")!;
    const pagesEl = doc.getElementById("pages")!;
    const flowBlocks = buildFlowBlocks(paper, mode, meta);

    // Measure every block and pack into discrete A4 pages (usable content height ~ 1015px)
    const USABLE_HEIGHT = 1005;
    const packedPages: string[][] = [];
    let currentPage: string[] = [];
    let usedHeight = 0;

    for (const blockHtml of flowBlocks) {
      measureEl.innerHTML = blockHtml;
      const h = measureEl.getBoundingClientRect().height + 2;
      if (currentPage.length > 0 && usedHeight + h > USABLE_HEIGHT) {
        packedPages.push(currentPage);
        currentPage = [blockHtml];
        usedHeight = h;
      } else {
        currentPage.push(blockHtml);
        usedHeight += h;
      }
    }
    if (currentPage.length > 0) packedPages.push(currentPage);

    const hasCoverPage = isBoardExam && mode === "paper";
    const totalPages = (hasCoverPage ? 1 : 0) + packedPages.length;

    // Build final discrete page elements
    measureEl.style.display = "none";
    const pageHtmlList: string[] = [];

    if (hasCoverPage) {
      pageHtmlList.push(`
        <div class="page">
          <div class="page-content">
            ${buildCoverPageHtml(paper, meta, paper.questions.length, maxMarks, totalPages)}
          </div>
          ${makeFooterHtml(mode, isBoardExam, qpCode, 1, totalPages, session)}
        </div>
      `);
    }

    packedPages.forEach((blocks, idx) => {
      const pageNum = (hasCoverPage ? 2 : 1) + idx;
      pageHtmlList.push(`
        <div class="page">
          <div class="page-content">${blocks.join("")}</div>
          ${makeFooterHtml(mode, isBoardExam, qpCode, pageNum, totalPages, session)}
        </div>
      `);
    });

    pagesEl.innerHTML = pageHtmlList.join("");
    const pageNodes = Array.from(pagesEl.querySelectorAll(".page")) as HTMLElement[];

    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });

    for (let i = 0; i < pageNodes.length; i += 1) {
      const node = pageNodes[i]!;
      const canvas = await html2canvas(node, {
        scale: 1.85,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false,
        windowWidth: 794,
        windowHeight: 1123,
      });
      const imgData = canvas.toDataURL("image/jpeg", 0.9);
      if (i > 0) pdf.addPage();
      pdf.addImage(imgData, "JPEG", 0, 0, 210, 297, undefined, "FAST");
    }

    const suffix = mode === "ms" ? "_MS" : isBoardExam ? "_BoardExam" : "_SQP";
    const filename = `${makeSafeFilename(`CBSE_X_${meta.code}_${paper.title}${suffix}`)}.pdf`;
    pdf.save(filename);
    return filename;
  } finally {
    document.body.removeChild(iframe);
  }
}

export function downloadCbsePaperPdf(paper: PdfPaperInput): Promise<string> {
  return generateCbsePdf(paper, "paper");
}

export function downloadCbseMarkingSchemePdf(paper: PdfPaperInput): Promise<string> {
  return generateCbsePdf(paper, "ms");
}
