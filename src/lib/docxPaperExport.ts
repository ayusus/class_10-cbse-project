import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  LevelFormat,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";

export interface DocxQuestionInput {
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
  options: string[];
  optionsHindi?: string[];
  visuallyImpairedPrompt?: string;
  visuallyImpairedPromptHindi?: string;
  correctIndex?: number | null;
  answer?: string;
  markingScheme: string[];
}

export interface DocxPaperInput {
  title: string;
  subjectId: string;
  subjectLabel: string;
  mathLevel?: "Standard" | "Basic";
  maxMarks: number;
  durationMinutes: number;
  generalInstructions: string[];
  questions: DocxQuestionInput[];
  paperStyle?: "sqp" | "board_exam";
  bilingualHindi?: boolean;
  includeVisuallyImpaired?: boolean;
  qpCode?: string;
  setLabel?: string;
  seriesLabel?: string;
  sessionLabel?: string;
}

const SUBJECT_META_MAP: Record<
  string,
  { upperName: string; code: string; defaultQp: string }
> = {
  math: {
    upperName: "MATHEMATICS (STANDARD)",
    code: "041",
    defaultQp: "30/1/1",
  },
  science: {
    upperName: "SCIENCE",
    code: "086",
    defaultQp: "31/1/1",
  },
  sst: {
    upperName: "SOCIAL SCIENCE",
    code: "087",
    defaultQp: "32/1/1",
  },
  english: {
    upperName: "ENGLISH (LANGUAGE AND LITERATURE)",
    code: "184",
    defaultQp: "2/1/1",
  },
  "hindi-a": {
    upperName: "HINDI COURSE – A",
    code: "002",
    defaultQp: "3/1/1",
  },
  "hindi-b": {
    upperName: "HINDI COURSE – B",
    code: "085",
    defaultQp: "4/1/1",
  },
  french: {
    upperName: "FRENCH",
    code: "018",
    defaultQp: "018/4",
  },
  sanskrit: {
    upperName: "SANSKRIT",
    code: "122",
    defaultQp: "122/4",
  },
};

const SUPER_MAP: Record<string, string> = {
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
  "+": "⁺",
  "-": "⁻",
  "=": "⁼",
  "(": "⁽",
  ")": "⁾",
  n: "ⁿ",
  i: "ⁱ",
  a: "ᵃ",
  b: "ᵇ",
  c: "ᶜ",
  d: "ᵈ",
  e: "ᵉ",
  x: "ˣ",
  y: "ʸ",
  k: "ᵏ",
  m: "ᵐ",
  t: "ᵗ",
};

const SUB_MAP: Record<string, string> = {
  "0": "₀",
  "1": "₁",
  "2": "₂",
  "3": "₃",
  "4": "₄",
  "5": "₅",
  "6": "₆",
  "7": "₇",
  "8": "₈",
  "9": "₉",
  "+": "₊",
  "-": "₋",
  "=": "₌",
  "(": "₍",
  ")": "₎",
  a: "ₐ",
  e: "ₑ",
  h: "ₕ",
  i: "ᵢ",
  j: "ⱼ",
  k: "ₖ",
  l: "ₗ",
  m: "ₘ",
  n: "ₙ",
  o: "ₒ",
  p: "ₚ",
  r: "ᵣ",
  s: "ₛ",
  t: "ₜ",
  u: "ᵤ",
  v: "ᵥ",
  x: "ₓ",
};

function toSuperscript(str: string): string {
  const converted = [...str].map((ch) => SUPER_MAP[ch] ?? ch).join("");
  // Keep readable "^(expr)" if unmapped characters remain
  const hasMapped = [...str].every((ch) => ch in SUPER_MAP);
  return hasMapped ? converted : `^(${str})`;
}

function toSubscript(str: string): string {
  const converted = [...str].map((ch) => SUB_MAP[ch] ?? ch).join("");
  const hasMapped = [...str].every((ch) => ch in SUB_MAP);
  return hasMapped ? converted : `_${str}`;
}

function convertLatexCore(expr: string): string {
  let s = expr;

  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \operatorname{...}, \ce{...}
  for (let i = 0; i < 4; i += 1) {
    s = s.replace(
      /\\(?:text|mathrm|textbf|mathbf|mathit|operatorname|ce|boldsymbol)\{([^{}]*)\}/g,
      "$1",
    );
  }

  // Fractions: \frac{a}{b}, \dfrac{a}{b}, \tfrac{a}{b}
  for (let i = 0; i < 4; i += 1) {
    s = s.replace(/\\[dt]?frac\{([^{}]+)\}\{([^{}]+)\}/g, (_m, a: string, b: string) => {
      const cleanA = a.trim();
      const cleanB = b.trim();
      const wrapA = /[+\-\s]/.test(cleanA) && !/^\(.*\)$/.test(cleanA) ? `(${cleanA})` : cleanA;
      const wrapB = /[+\-\s]/.test(cleanB) && !/^\(.*\)$/.test(cleanB) ? `(${cleanB})` : cleanB;
      return `${wrapA}/${wrapB}`;
    });
  }

  // Roots: \sqrt[n]{x} and \sqrt{x}
  s = s.replace(/\\sqrt\[([^{}\]]+)\]\{([^{}]+)\}/g, (_m, n: string, x: string) => {
    const cleanN = n.trim();
    const prefix = cleanN === "3" ? "∛" : `${toSuperscript(cleanN)}√`;
    return `${prefix}(${x.trim()})`;
  });
  for (let i = 0; i < 3; i += 1) {
    s = s.replace(/\\sqrt\{([^{}]+)\}/g, (_m, x: string) => {
      const t = x.trim();
      return t.length <= 2 && /^[a-zA-Z0-9]+$/.test(t) ? `√${t}` : `√(${t})`;
    });
  }

  // Overline / bar / hat / vector
  s = s.replace(/\\(?:overline|bar)\{([^{}]+)\}/g, "$1\u0304");
  s = s.replace(/\\vec\{([^{}]+)\}/g, "$1\u20D7");

  // Common LaTeX commands & Greek letters / operators / arrows
  const tokenMap: Array<[RegExp, string]> = [
    [/\\times/g, "×"],
    [/\\cdot/g, "·"],
    [/\\div/g, "÷"],
    [/\\pm/g, "±"],
    [/\\mp/g, "∓"],
    [/\\leq|\\le(?![a-zA-Z])/g, "≤"],
    [/\\geq|\\ge(?![a-zA-Z])/g, "≥"],
    [/\\neq|\\ne(?![a-zA-Z])/g, "≠"],
    [/\\approx/g, "≈"],
    [/\\equiv/g, "≡"],
    [/\\propto/g, "∝"],
    [/\\infty/g, "∞"],
    [/\\degree|\\circ/g, "°"],
    [/\\angle/g, "∠"],
    [/\\triangle/g, "△"],
    [/\\perp/g, "⊥"],
    [/\\parallel/g, "∥"],
    [/\\therefore/g, "∴"],
    [/\\because/g, "∵"],
    [/\\implies|\\Rightarrow/g, "⇒"],
    [/\\iff|\\Leftrightarrow/g, "⇔"],
    [/\\xrightarrow\{([^{}]*)\}/g, " —($1)→ "],
    [/\\rightarrow|\\to(?![a-zA-Z])/g, "→"],
    [/\\leftarrow/g, "←"],
    [/\\rightleftharpoons/g, "⇌"],
    [/\\uparrow/g, "↑"],
    [/\\downarrow/g, "↓"],
    [/\\alpha/g, "α"],
    [/\\beta/g, "β"],
    [/\\gamma/g, "γ"],
    [/\\delta/g, "δ"],
    [/\\Delta/g, "Δ"],
    [/\\theta/g, "θ"],
    [/\\Theta/g, "Θ"],
    [/\\lambda/g, "λ"],
    [/\\mu/g, "μ"],
    [/\\pi/g, "π"],
    [/\\rho/g, "ρ"],
    [/\\sigma/g, "σ"],
    [/\\Sigma/g, "Σ"],
    [/\\Omega/g, "Ω"],
    [/\\omega/g, "ω"],
    [/\\phi|\\varphi/g, "φ"],
    [/\\epsilon|\\varepsilon/g, "ε"],
    [/\\sum/g, "∑"],
    [/\\in(?![a-zA-Z])/g, "∈"],
    [/\\notin/g, "∉"],
    [/\\cup/g, "∪"],
    [/\\cap/g, "∩"],
    [/\\subset/g, "⊂"],
    [/\\emptyset/g, "∅"],
    [/\\ldots|\\cdots|\\dots/g, "…"],
    [/\\sin(?![a-zA-Z])/g, "sin"],
    [/\\cos(?![a-zA-Z])/g, "cos"],
    [/\\tan(?![a-zA-Z])/g, "tan"],
    [/\\cot(?![a-zA-Z])/g, "cot"],
    [/\\sec(?![a-zA-Z])/g, "sec"],
    [/\\cosec(?![a-zA-Z])/g, "cosec"],
    [/\\csc(?![a-zA-Z])/g, "csc"],
    [/\\log(?![a-zA-Z])/g, "log"],
    [/\\ln(?![a-zA-Z])/g, "ln"],
    [/\\left\s*/g, ""],
    [/\\right\s*/g, ""],
    [/\\[,;:!]/g, " "],
    [/\\quad|\\qquad/g, "  "],
    [/\\%/g, "%"],
    [/\\&/g, "&"],
    [/\\_/g, "_"],
    [/\\\{/g, "{"],
    [/\\\}/g, "}"],
    [/\\\\/g, "\n"],
  ];

  for (const [rx, rep] of tokenMap) {
    s = s.replace(rx, rep);
  }

  // Degree shortcut like ^{\circ} or ^\circ
  s = s.replace(/\^\s*\{?\s*°\s*\}?/g, "°");
  s = s.replace(/\^\s*\{?\s*\\circ\s*\}?/g, "°");

  // Braced superscripts & subscripts: x^{2}, H_{2}O
  s = s.replace(/\^\{([^{}]+)\}/g, (_m, exp: string) => toSuperscript(exp.trim()));
  s = s.replace(/_\{([^{}]+)\}/g, (_m, sub: string) => toSubscript(sub.trim()));

  // Single-character superscripts & subscripts: x^2, x_1
  s = s.replace(/\^([0-9+\-nxi])/g, (_m, exp: string) => toSuperscript(exp));
  s = s.replace(/_([0-9a-z])/g, (_m, sub: string) => toSubscript(sub));

  // Remove any leftover bare braces from LaTeX grouping and unknown single backslashes
  s = s.replace(/\\([a-zA-Z]+)/g, "$1");
  s = s.replace(/[{}]/g, "");
  return s;
}

/**
 * Converts inline/display LaTeX formulas ($...$, $$...$$, \(...\), \[...\])
 * and common markdown wrappers (**bold**) into clean Unicode text suitable for
 * official CBSE Word (.docx) documents with zero raw `$` LaTeX tokens.
 */
export function latexToUnicodeText(raw: string | null | undefined): string {
  if (!raw) return "";
  let s = String(raw);

  // Normalize line endings and escaped newlines
  s = s.replace(/\r\n/g, "\n").replace(/\\n/g, "\n");

  // Display math $$...$$ and \[...\]
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_m, inner: string) => convertLatexCore(inner).trim());
  s = s.replace(/\\\[([\s\S]+?)\\\]/g, (_m, inner: string) => convertLatexCore(inner).trim());

  // Inline math \(...\) and $...$
  s = s.replace(/\\\(([\s\S]+?)\\\)/g, (_m, inner: string) => convertLatexCore(inner));
  s = s.replace(/\$([^$\n]+?)\$/g, (_m, inner: string) => convertLatexCore(inner));

  // Strip stray unmatched LaTeX delimiters or markdown markers
  s = s.replace(/\$/g, "");
  // Convert stray LaTeX commands outside $...$ (e.g. \text{H}_2\text{O})
  if (/\\(?:text|frac|sqrt|times|rightarrow|theta|pi|angle|Delta|Omega|circ|leq|geq|neq)/.test(s)) {
    s = convertLatexCore(s);
  }
  // Clean markdown bold/italic asterisks without removing multiplication signs
  s = s.replace(/\*\*([^*]+)\*\*/g, "$1");
  s = s.replace(/`([^`]+)`/g, "$1");
  // Collapse excessive spaces on a line while preserving newlines
  s = s
    .split("\n")
    .map((line) => line.replace(/[ \t]{2,}/g, " ").trimEnd())
    .join("\n")
    .trim();

  return s;
}

function getFontFamilyForSubject(subjectId: string): string {
  if (subjectId === "hindi-a" || subjectId === "hindi-b" || subjectId === "sanskrit") {
    return "Noto Sans Devanagari";
  }
  return "Times New Roman";
}

function getSubjectHeaderMeta(paper: DocxPaperInput) {
  const base = SUBJECT_META_MAP[paper.subjectId] ?? {
    upperName: paper.subjectLabel.replace(/\(\d+\)/g, "").trim().toUpperCase(),
    code: "086",
    defaultQp: "31/1/1",
  };
  if (paper.subjectId === "math" && paper.mathLevel === "Basic") {
    return {
      upperName: "MATHEMATICS (BASIC)",
      code: "241",
      defaultQp: "430/1/1",
    };
  }
  return base;
}

function formatDurationLabel(durationMinutes: number): string {
  if (durationMinutes % 60 === 0) {
    const hrs = durationMinutes / 60;
    return `${hrs} ${hrs === 1 ? "hour" : "hours"}`;
  }
  const hrs = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  return hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} minutes`;
}

function textRunsFromMultiline(
  text: string,
  font: string,
  sizeHalfPoints: number,
  options?: { bold?: boolean; italics?: boolean; color?: string },
): TextRun[] {
  const lines = latexToUnicodeText(text).split("\n");
  const runs: TextRun[] = [];
  lines.forEach((line, idx) => {
    if (idx > 0) {
      runs.push(new TextRun({ break: 1, font, size: sizeHalfPoints }));
    }
    runs.push(
      new TextRun({
        text: line,
        font,
        size: sizeHalfPoints,
        bold: options?.bold,
        italics: options?.italics,
        color: options?.color ?? "111111",
      }),
    );
  });
  return runs;
}

const NO_BORDER = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = {
  top: NO_BORDER,
  bottom: NO_BORDER,
  left: NO_BORDER,
  right: NO_BORDER,
  insideHorizontal: NO_BORDER,
  insideVertical: NO_BORDER,
};
const THIN_BLACK_BORDER = { style: BorderStyle.SINGLE, size: 8, color: "111111" };
const SOLID_BOX_BORDERS = {
  top: THIN_BLACK_BORDER,
  bottom: THIN_BLACK_BORDER,
  left: THIN_BLACK_BORDER,
  right: THIN_BLACK_BORDER,
  insideHorizontal: THIN_BLACK_BORDER,
  insideVertical: THIN_BLACK_BORDER,
};

// Usable content width on A4 (210mm = 11906 twips) with 0.65in (936 twips) left/right margins
const A4_WIDTH = 11906;
const A4_HEIGHT = 16838;
const MARGIN_X = 936;
const MARGIN_Y = 792;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2; // 10034 twips

function groupQuestionsIntoSections(questions: DocxQuestionInput[]) {
  const groups: Array<{
    key: string;
    title: string;
    instruction?: string;
    marks: number;
    items: Array<{ q: DocxQuestionInput; num: number }>;
  }> = [];

  questions.forEach((q, idx) => {
    const num = q.questionNumber ?? idx + 1;
    const rawKey = (q.sectionTitle || q.sectionCode || q.questionType || "Section A").trim();
    const last = groups[groups.length - 1];
    if (last && last.key === rawKey) {
      last.items.push({ q, num });
      last.marks += Number(q.marks || 0);
    } else {
      groups.push({
        key: rawKey,
        title: rawKey,
        instruction: q.sectionInstruction,
        marks: Number(q.marks || 0),
        items: [{ q, num }],
      });
    }
  });

  return groups;
}

function buildCbseCoverHeaderElements(
  paper: DocxPaperInput,
  isMarkingScheme: boolean,
): Array<Paragraph | Table> {
  const font = getFontFamilyForSubject(paper.subjectId);
  const meta = getSubjectHeaderMeta(paper);
  const qpCode = paper.qpCode || meta.defaultQp;
  const setLabel = paper.setLabel || "SET-1";
  const seriesLabel = paper.seriesLabel || `Series: CBSE/X/${paper.sessionLabel || "2026-27"}`;
  const maxMarks = paper.maxMarks || paper.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const totalQuestions = paper.questions.length;

  const isBoardExam = paper.paperStyle === "board_exam";
  const showHindi = Boolean(paper.bilingualHindi);

  const elements: Array<Paragraph | Table> = [];

  if (!isMarkingScheme && !isBoardExam) {
    // Official CBSE Sample Question Paper (SQP) masthead
    elements.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: "CENTRAL BOARD OF SECONDARY EDUCATION",
            font,
            size: 24,
            bold: true,
            color: "111111",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: `SAMPLE QUESTION PAPER (${paper.sessionLabel || "2026-27"})`,
            font,
            size: 26,
            bold: true,
            color: "111111",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: `CLASS X   •   ${meta.upperName} (${meta.code})`,
            font,
            size: 21,
            bold: true,
            color: "333333",
          }),
        ],
      }),
    );
  } else if (!isMarkingScheme) {
    // Row 1: Series left | SET-1 box center-right | Q.P. Code box right
    elements.push(
      new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [4534, 1700, 3800],
        borders: NO_BORDERS,
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 4534, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 40, bottom: 40, left: 0, right: 80 },
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: seriesLabel, font, size: 22, bold: true, color: "111111" }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { before: 40 },
                    children: [
                      new TextRun({
                        text: "Q.P. Code ",
                        font,
                        size: 20,
                        bold: true,
                        color: "111111",
                      }),
                      new TextRun({
                        text: qpCode,
                        font,
                        size: 24,
                        bold: true,
                        color: "111111",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 1700, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                borders: SOLID_BOX_BORDERS,
                shading: { type: ShadingType.CLEAR, color: "auto", fill: "F3F4F6" },
                margins: { top: 80, bottom: 80, left: 80, right: 80 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({ text: setLabel, font, size: 24, bold: true, color: "111111" }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 3800, type: WidthType.DXA },
                verticalAlign: VerticalAlign.CENTER,
                margins: { top: 20, bottom: 20, left: 160, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.RIGHT,
                    children: [
                      new TextRun({
                        text: "Roll No.",
                        font,
                        size: 20,
                        bold: true,
                        color: "111111",
                      }),
                    ],
                  }),
                  // 10-box official CBSE Roll No. digit grid
                  new Table({
                    width: { size: 3400, type: WidthType.DXA },
                    alignment: AlignmentType.RIGHT,
                    layout: TableLayoutType.FIXED,
                    columnWidths: Array(10).fill(340),
                    borders: SOLID_BOX_BORDERS,
                    rows: [
                      new TableRow({
                        height: { value: 360, rule: "exact" },
                        cantSplit: true,
                        children: Array.from({ length: 10 }).map(
                          () =>
                            new TableCell({
                              width: { size: 340, type: WidthType.DXA },
                              verticalAlign: VerticalAlign.CENTER,
                              children: [new Paragraph({ text: "" })],
                            }),
                        ),
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    );

    // Official Candidate Instruction Box
    elements.push(
      new Paragraph({ spacing: { before: 120, after: 40 }, text: "" }),
      new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [CONTENT_WIDTH],
        borders: {
          top: { style: BorderStyle.SINGLE, size: 6, color: "111111" },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "111111" },
          left: { style: BorderStyle.SINGLE, size: 6, color: "111111" },
          right: { style: BorderStyle.SINGLE, size: 6, color: "111111" },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: CONTENT_WIDTH, type: WidthType.DXA },
                margins: { top: 80, bottom: 80, left: 160, right: 160 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 40 },
                    children: [
                      new TextRun({
                        text: `${showHindi ? `• कृपया जाँच कर लें कि इस प्रश्न-पत्र में ${totalQuestions} प्रश्न हैं।  |  ` : ""}• Please check that this question paper contains ${totalQuestions} questions.`,
                        font,
                        size: 19,
                        bold: true,
                        color: "111111",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 40 },
                    children: [
                      new TextRun({
                        text: "• Candidates must write the Q.P. Code on the title page of the answer-book.",
                        font,
                        size: 19,
                        italics: true,
                        bold: true,
                        color: "111111",
                      }),
                    ],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: [
                      new TextRun({
                        text: "• 15 minute time has been allotted to read this question paper prior to writing answers.",
                        font,
                        size: 18,
                        italics: true,
                        color: "333333",
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    );
  } else {
    elements.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          new TextRun({
            text: `CBSE CLASS X BOARD EXAMINATION — OFFICIAL MARKING SCHEME`,
            font,
            size: 24,
            bold: true,
            color: "111111",
          }),
        ],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
        children: [
          new TextRun({
            text: `${seriesLabel}   |   Q.P. Code: ${qpCode}   |   ${setLabel}`,
            font,
            size: 20,
            bold: true,
            color: "374151",
          }),
        ],
      }),
    );
  }

  // Centered Subject Heading & Code
  elements.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, after: 40 },
      children: [
        new TextRun({
          text: isMarkingScheme ? `MARKING SCHEME — ${meta.upperName}` : meta.upperName,
          font,
          size: 32,
          bold: true,
          color: "111111",
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 100 },
      children: [
        new TextRun({
          text: `(Subject Code : ${meta.code})`,
          font,
          size: 20,
          bold: true,
          color: "333333",
        }),
      ],
    }),
    // Time allowed left | Maximum Marks right
    new Table({
      width: { size: CONTENT_WIDTH, type: WidthType.DXA },
      layout: TableLayoutType.FIXED,
      columnWidths: [CONTENT_WIDTH / 2, CONTENT_WIDTH / 2],
      borders: {
        top: NO_BORDER,
        left: NO_BORDER,
        right: NO_BORDER,
        bottom: { style: BorderStyle.DOUBLE, size: 8, color: "111111" },
        insideHorizontal: NO_BORDER,
        insideVertical: NO_BORDER,
      },
      rows: [
        new TableRow({
          cantSplit: true,
          children: [
            new TableCell({
              width: { size: CONTENT_WIDTH / 2, type: WidthType.DXA },
              margins: { top: 40, bottom: 90, left: 0, right: 0 },
              children: [
                new Paragraph({
                  children: [
                    new TextRun({
                      text: `Time allowed : ${formatDurationLabel(paper.durationMinutes || 180)}`,
                      font,
                      size: 22,
                      bold: true,
                      italics: true,
                      color: "111111",
                    }),
                  ],
                }),
              ],
            }),
            new TableCell({
              width: { size: CONTENT_WIDTH / 2, type: WidthType.DXA },
              margins: { top: 40, bottom: 90, left: 0, right: 0 },
              children: [
                new Paragraph({
                  alignment: AlignmentType.RIGHT,
                  children: [
                    new TextRun({
                      text: `Maximum Marks : ${maxMarks}`,
                      font,
                      size: 22,
                      bold: true,
                      italics: true,
                      color: "111111",
                    }),
                  ],
                }),
              ],
            }),
          ],
        }),
      ],
    }),
  );

  // General Instructions
  if (!isMarkingScheme) {
    const instructions =
      paper.generalInstructions.length > 0
        ? paper.generalInstructions
        : [
            "Read the following instructions carefully and strictly follow them.",
            "All questions are compulsory. However, internal choice may be provided in select questions.",
            "Draw neat, labelled diagrams and write SI units wherever required.",
          ];

    elements.push(
      new Paragraph({
        spacing: { before: 160, after: 80 },
        keepNext: true,
        children: [
          new TextRun({
            text: "General Instructions :",
            font,
            size: 22,
            bold: true,
            underline: {},
            color: "111111",
          }),
        ],
      }),
    );

    const roman = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
    instructions.forEach((inst, idx) => {
      const label = roman[idx] ? `(${roman[idx]})` : `(${idx + 1})`;
      elements.push(
        new Paragraph({
          spacing: { after: 55 },
          indent: { left: 480, hanging: 360 },
          children: [
            new TextRun({ text: `${label}  `, font, size: 20, bold: true, color: "111111" }),
            ...textRunsFromMultiline(inst, font, 20),
          ],
        }),
      );
    });
  } else {
    elements.push(
      new Paragraph({
        spacing: { before: 140, after: 100 },
        children: [
          new TextRun({
            text: "Evaluation Guidelines: ",
            font,
            size: 20,
            bold: true,
            color: "111111",
          }),
          new TextRun({
            text: "Award step marks wherever shown in brackets (e.g., [½M], [1M]). Accept scientifically or mathematically valid alternative methods that lead to the correct final answer with proper SI units.",
            font,
            size: 19,
            italics: true,
            color: "374151",
          }),
        ],
      }),
    );
  }

  return elements;
}

function buildQuestionBlockTable(
  q: DocxQuestionInput,
  qNum: number,
  font: string,
  includeAnswers: boolean,
  showHindi = false,
  showVi = false,
): Table {
  const numColW = 680;
  const marksColW = 880;
  const bodyColW = CONTENT_WIDTH - numColW - marksColW;
  const hindiFont = "Noto Sans Devanagari";

  const bodyChildren: Array<Paragraph | Table> = [];

  // Optional shaded passage / case-study box
  if (q.passage && q.passage.trim().length > 0) {
    bodyChildren.push(
      new Table({
        width: { size: bodyColW - 80, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [bodyColW - 80],
        borders: {
          top: { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF" },
          bottom: { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF" },
          left: { style: BorderStyle.SINGLE, size: 12, color: "4B5563" },
          right: { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF" },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: bodyColW - 80, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: "auto", fill: "F5F5F5" },
                margins: { top: 80, bottom: 80, left: 130, right: 120 },
                children: [
                  new Paragraph({
                    spacing: { after: 30 },
                    children: [
                      new TextRun({
                        text: "Read the following passage / source carefully:",
                        font,
                        size: 19,
                        bold: true,
                        italics: true,
                        color: "374151",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: 20, line: 276 },
                    children: textRunsFromMultiline(q.passage, font, 20),
                  }),
                  ...(showHindi && q.passageHindi
                    ? [
                        new Paragraph({
                          spacing: { before: 40, after: 20, line: 276 },
                          children: textRunsFromMultiline(q.passageHindi, hindiFont, 19),
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 60 }, text: "" }),
    );
  }

  // Question prompt (English + optional Hindi Devanagari line)
  bodyChildren.push(
    new Paragraph({
      spacing: { after: showHindi && q.promptHindi ? 35 : q.options.length > 0 ? 70 : 40, line: 280 },
      children: textRunsFromMultiline(q.prompt, font, 21),
    }),
  );
  if (showHindi && q.promptHindi) {
    bodyChildren.push(
      new Paragraph({
        spacing: { after: q.options.length > 0 ? 70 : 40, line: 280 },
        children: textRunsFromMultiline(q.promptHindi, hindiFont, 20, { color: "1F2937" }),
      }),
    );
  }

  // MCQ / Assertion-Reasoning Options (2-column grid for short options, stacked for long options)
  if (!includeAnswers && q.options.length > 0) {
    const cleanOpts = q.options.map((o) => latexToUnicodeText(o));
    const maxLen = Math.max(...cleanOpts.map((o) => o.length));
    const useTwoCol = cleanOpts.length === 4 && maxLen <= 44 && !cleanOpts.some((o) => o.includes("\n"));

    if (useTwoCol) {
      const halfW = Math.floor((bodyColW - 40) / 2);
      bodyChildren.push(
        new Table({
          width: { size: bodyColW - 40, type: WidthType.DXA },
          layout: TableLayoutType.FIXED,
          columnWidths: [halfW, bodyColW - 40 - halfW],
          borders: NO_BORDERS,
          rows: [
            new TableRow({
              cantSplit: true,
              children: [0, 1].map(
                (idx) =>
                  new TableCell({
                    width: { size: idx === 0 ? halfW : bodyColW - 40 - halfW, type: WidthType.DXA },
                    margins: { top: 20, bottom: 28, left: 40, right: 80 },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: `(${String.fromCharCode(65 + idx)})  `,
                            font,
                            size: 20,
                            bold: true,
                          }),
                          new TextRun({ text: cleanOpts[idx] ?? "", font, size: 20 }),
                        ],
                      }),
                    ],
                  }),
              ),
            }),
            new TableRow({
              cantSplit: true,
              children: [2, 3].map(
                (idx) =>
                  new TableCell({
                    width: { size: idx === 2 ? halfW : bodyColW - 40 - halfW, type: WidthType.DXA },
                    margins: { top: 20, bottom: 28, left: 40, right: 80 },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: `(${String.fromCharCode(65 + idx)})  `,
                            font,
                            size: 20,
                            bold: true,
                          }),
                          new TextRun({ text: cleanOpts[idx] ?? "", font, size: 20 }),
                        ],
                      }),
                    ],
                  }),
              ),
            }),
          ],
        }),
      );
    } else {
      cleanOpts.forEach((opt, idx) => {
        const hiOpt = showHindi && q.optionsHindi?.[idx] ? ` / ${latexToUnicodeText(q.optionsHindi[idx]!)}` : "";
        bodyChildren.push(
          new Paragraph({
            indent: { left: 320, hanging: 320 },
            spacing: { after: 35, line: 260 },
            children: [
              new TextRun({
                text: `(${String.fromCharCode(65 + idx)})  `,
                font,
                size: 20,
                bold: true,
              }),
              ...textRunsFromMultiline(opt, font, 20),
              ...(hiOpt ? textRunsFromMultiline(hiOpt, hindiFont, 19, { color: "374151" }) : []),
            ],
          }),
        );
      });
    }
  }

  // Optional CBSE Visually Impaired Candidates Only alternative question box
  if (
    !includeAnswers &&
    showVi &&
    (Boolean(q.visuallyImpairedPrompt) ||
      q.questionType === "Picture-Based" ||
      q.questionType === "Case-Study" ||
      /diagram|figure|graph|map|image|picture|circuit|ray/i.test(q.prompt))
  ) {
    const viText =
      q.visuallyImpairedPrompt ||
      "Explain the underlying concept, principle, or conclusion related to this question in words without referring to the visual diagram/map.";
    bodyChildren.push(
      new Paragraph({ spacing: { before: 40, after: 20 }, text: "" }),
      new Table({
        width: { size: bodyColW - 80, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        columnWidths: [bodyColW - 80],
        borders: {
          top: { style: BorderStyle.DASHED, size: 6, color: "4B5563" },
          bottom: { style: BorderStyle.DASHED, size: 6, color: "4B5563" },
          left: { style: BorderStyle.DASHED, size: 6, color: "4B5563" },
          right: { style: BorderStyle.DASHED, size: 6, color: "4B5563" },
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: bodyColW - 80, type: WidthType.DXA },
                shading: { type: ShadingType.CLEAR, color: "auto", fill: "FAFAFA" },
                margins: { top: 60, bottom: 60, left: 110, right: 100 },
                children: [
                  new Paragraph({
                    spacing: { after: 20 },
                    children: [
                      new TextRun({
                        text: showHindi
                          ? "केवल दृष्टिबाधित परीक्षार्थियों के लिए / For Visually Impaired Candidates Only:"
                          : "For Visually Impaired Candidates Only:",
                        font: showHindi ? hindiFont : font,
                        size: 18,
                        bold: true,
                        underline: {},
                        color: "111111",
                      }),
                    ],
                  }),
                  new Paragraph({
                    spacing: { after: showHindi && q.visuallyImpairedPromptHindi ? 20 : 0, line: 256 },
                    children: textRunsFromMultiline(viText, font, 19, { color: "1F2937" }),
                  }),
                  ...(showHindi && q.visuallyImpairedPromptHindi
                    ? [
                        new Paragraph({
                          spacing: { after: 0, line: 256 },
                          children: textRunsFromMultiline(q.visuallyImpairedPromptHindi, hindiFont, 18, { color: "1F2937" }),
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      }),
    );
  }

  // Marking Scheme / Value Points (only in MS document — NEVER in Question Paper)
  if (includeAnswers) {
    if (q.correctIndex !== null && q.correctIndex !== undefined && q.options[q.correctIndex]) {
      const optLetter = String.fromCharCode(65 + q.correctIndex);
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 40, after: 40 },
          children: [
            new TextRun({
              text: "Correct Option: ",
              font,
              size: 20,
              bold: true,
              color: "065F46",
            }),
            ...textRunsFromMultiline(
              `(${optLetter}) ${q.options[q.correctIndex]}`,
              font,
              20,
              { bold: true, color: "065F46" },
            ),
          ],
        }),
      );
    }

    if (q.answer && q.answer.trim().length > 0) {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 30, after: 40, line: 270 },
          children: [
            new TextRun({
              text: "Model Answer / Key Value Point: ",
              font,
              size: 20,
              bold: true,
              color: "111827",
            }),
            ...textRunsFromMultiline(q.answer, font, 20, { color: "111827" }),
          ],
        }),
      );
    }

    if (q.markingScheme && q.markingScheme.length > 0) {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 40, after: 25 },
          keepNext: true,
          children: [
            new TextRun({
              text: "Step-Marking Split:",
              font,
              size: 19,
              bold: true,
              color: "1F2937",
            }),
          ],
        }),
      );
      q.markingScheme.forEach((step, idx) => {
        bodyChildren.push(
          new Paragraph({
            indent: { left: 320, hanging: 220 },
            spacing: { after: 25, line: 256 },
            children: [
              new TextRun({ text: `${idx + 1}. `, font, size: 19, bold: true, color: "374151" }),
              ...textRunsFromMultiline(step, font, 19, { color: "374151" }),
            ],
          }),
        );
      });
    }

    if (
      (!q.answer || !q.answer.trim()) &&
      (!q.markingScheme || q.markingScheme.length === 0) &&
      (q.correctIndex === null || q.correctIndex === undefined)
    ) {
      bodyChildren.push(
        new Paragraph({
          spacing: { before: 30, after: 20 },
          children: [
            new TextRun({
              text: `Refer to official CBSE Marking Scheme for ${q.sourceLabel || "this board question"} (use Study Bot for step-by-step verification).`,
              font,
              size: 19,
              italics: true,
              color: "4B5563",
            }),
          ],
        }),
      );
    }
  }

  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    layout: TableLayoutType.FIXED,
    columnWidths: [numColW, bodyColW, marksColW],
    borders: {
      top: NO_BORDER,
      bottom: { style: BorderStyle.SINGLE, size: 2, color: "E5E7EB" },
      left: NO_BORDER,
      right: NO_BORDER,
      insideHorizontal: NO_BORDER,
      insideVertical: NO_BORDER,
    },
    rows: [
      new TableRow({
        cantSplit: true,
        children: [
          new TableCell({
            width: { size: numColW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 80, bottom: 90, left: 0, right: 60 },
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: `${qNum}.`,
                    font,
                    size: 21,
                    bold: true,
                    color: "111111",
                  }),
                ],
              }),
            ],
          }),
          new TableCell({
            width: { size: bodyColW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 80, bottom: 90, left: 40, right: 100 },
            children: bodyChildren,
          }),
          new TableCell({
            width: { size: marksColW, type: WidthType.DXA },
            verticalAlign: VerticalAlign.TOP,
            margins: { top: 80, bottom: 90, left: 40, right: 0 },
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${q.marks}`,
                    font,
                    size: 21,
                    bold: true,
                    color: "111111",
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
    ],
  });
}

function buildCbseDocxDocument(paper: DocxPaperInput, isMarkingScheme: boolean): Document {
  const font = getFontFamilyForSubject(paper.subjectId);
  const meta = getSubjectHeaderMeta(paper);
  const qpCode = paper.qpCode || meta.defaultQp;

  const children: Array<Paragraph | Table> = [
    ...buildCbseCoverHeaderElements(paper, isMarkingScheme),
  ];

  const sections = groupQuestionsIntoSections(paper.questions);
  sections.forEach((sec, sIdx) => {
    // Bold centered official CBSE SECTION divider
    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        heading: HeadingLevel.HEADING_2,
        spacing: { before: sIdx === 0 ? 240 : 280, after: 40 },
        keepNext: true,
        border: {
          top: { style: BorderStyle.SINGLE, size: 6, color: "111111", space: 4 },
          bottom: { style: BorderStyle.SINGLE, size: 6, color: "111111", space: 4 },
        },
        children: [
          new TextRun({
            text: latexToUnicodeText(sec.title).toUpperCase(),
            font,
            size: 23,
            bold: true,
            color: "111111",
          }),
          new TextRun({
            text: `   [${sec.marks} ${sec.marks === 1 ? "Mark" : "Marks"}]`,
            font,
            size: 20,
            bold: true,
            color: "374151",
          }),
        ],
      }),
    );

    if (sec.instruction && sec.instruction.trim().length > 0) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 40, after: 80 },
          keepNext: true,
          children: [
            new TextRun({
              text: latexToUnicodeText(sec.instruction),
              font,
              size: 19,
              italics: true,
              color: "374151",
            }),
          ],
        }),
      );
    }

    sec.items.forEach(({ q, num }) => {
      children.push(
        buildQuestionBlockTable(
          q,
          num,
          font,
          isMarkingScheme,
          Boolean(paper.bilingualHindi),
          Boolean(paper.includeVisuallyImpaired),
        ),
      );
    });
  });

  // Official end-of-paper marker
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 320 },
      children: [
        new TextRun({
          text: isMarkingScheme ? "— END OF MARKING SCHEME —" : "— END OF QUESTION PAPER —",
          font,
          size: 20,
          bold: true,
          color: "4B5563",
        }),
      ],
    }),
  );

  // Subtle trailing PageBreak helper avoided unless needed
  void PageBreak;

  return new Document({
    creator: "Class 10 Board Prep",
    title: isMarkingScheme ? `${paper.title} - Marking Scheme` : paper.title,
    description: `Official CBSE Class 10 format ${isMarkingScheme ? "Marking Scheme" : "Question Paper"} (${qpCode})`,
    numbering: {
      config: [
        {
          reference: "cbse-list",
          levels: [
            {
              level: 0,
              format: LevelFormat.DECIMAL,
              text: "%1.",
              alignment: AlignmentType.START,
            },
          ],
        },
      ],
    },
    styles: {
      default: {
        document: {
          run: { font, size: 21, color: "111111" },
          paragraph: { spacing: { line: 276 } },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: A4_WIDTH, height: A4_HEIGHT },
            margin: {
              top: MARGIN_Y,
              bottom: MARGIN_Y,
              left: MARGIN_X,
              right: MARGIN_X,
              header: 360,
              footer: 360,
            },
          },
        },
        headers: {
          default: new Header({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `${qpCode}  •  ${meta.upperName}${isMarkingScheme ? " (MS)" : ""}`,
                    font,
                    size: 17,
                    color: "6B7280",
                  }),
                ],
              }),
            ],
          }),
        },
        footers: {
          default: new Footer({
            children: [
              new Table({
                width: { size: CONTENT_WIDTH, type: WidthType.DXA },
                layout: TableLayoutType.FIXED,
                columnWidths: [3300, 3434, 3300],
                borders: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: "9CA3AF" },
                  bottom: NO_BORDER,
                  left: NO_BORDER,
                  right: NO_BORDER,
                  insideHorizontal: NO_BORDER,
                  insideVertical: NO_BORDER,
                },
                rows: [
                  new TableRow({
                    cantSplit: true,
                    children: [
                      new TableCell({
                        width: { size: 3300, type: WidthType.DXA },
                        margins: { top: 60, bottom: 0, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            children: [
                              new TextRun({
                                text: qpCode,
                                font,
                                size: 18,
                                bold: true,
                                color: "374151",
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 3434, type: WidthType.DXA },
                        margins: { top: 60, bottom: 0, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.CENTER,
                            children: [
                              new TextRun({ text: "Page ", font, size: 18, color: "374151" }),
                              new TextRun({
                                children: [PageNumber.CURRENT],
                                font,
                                size: 18,
                                bold: true,
                                color: "111111",
                              }),
                              new TextRun({ text: " of ", font, size: 18, color: "374151" }),
                              new TextRun({
                                children: [PageNumber.TOTAL_PAGES],
                                font,
                                size: 18,
                                bold: true,
                                color: "111111",
                              }),
                            ],
                          }),
                        ],
                      }),
                      new TableCell({
                        width: { size: 3300, type: WidthType.DXA },
                        margins: { top: 60, bottom: 0, left: 0, right: 0 },
                        children: [
                          new Paragraph({
                            alignment: AlignmentType.RIGHT,
                            children: [
                              new TextRun({
                                text: isMarkingScheme ? "CBSE MS" : "P.T.O.",
                                font,
                                size: 18,
                                bold: true,
                                color: "374151",
                              }),
                            ],
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
}

function makeSafeFilename(base: string): string {
  return base
    .replace(/[^a-zA-Z0-9\-_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 72);
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildCbsePaperDocument(paper: DocxPaperInput): Document {
  return buildCbseDocxDocument(paper, false);
}

export function buildCbseMarkingSchemeDocument(paper: DocxPaperInput): Document {
  return buildCbseDocxDocument(paper, true);
}

export async function downloadCbsePaperDocx(paper: DocxPaperInput): Promise<string> {
  const doc = buildCbsePaperDocument(paper);
  const blob = await Packer.toBlob(doc);
  const meta = getSubjectHeaderMeta(paper);
  const filename = `${makeSafeFilename(`CBSE_X_${meta.code}_${paper.title}`)}.docx`;
  triggerBlobDownload(blob, filename);
  return filename;
}

export async function downloadCbseMarkingSchemeDocx(paper: DocxPaperInput): Promise<string> {
  const doc = buildCbseMarkingSchemeDocument(paper);
  const blob = await Packer.toBlob(doc);
  const meta = getSubjectHeaderMeta(paper);
  const filename = `${makeSafeFilename(`CBSE_X_${meta.code}_${paper.title}_MS`)}.docx`;
  triggerBlobDownload(blob, filename);
  return filename;
}
