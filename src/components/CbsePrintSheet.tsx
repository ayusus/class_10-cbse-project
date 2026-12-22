import React from "react";
import { MathText } from "@/components/MathText";
import type { DocxPaperInput, DocxQuestionInput } from "@/lib/docxPaperExport";

interface CbsePrintSheetProps {
  paper: DocxPaperInput;
  mode: "paper" | "ms";
}

const SECTION_HINDI_MAP: Record<string, string> = {
  "SECTION A": "खण्ड - क",
  "SECTION B": "खण्ड - ख",
  "SECTION C": "खण्ड - ग",
  "SECTION D": "खण्ड - घ",
  "SECTION E": "खण्ड - ङ",
  "SECTION F": "खण्ड - च",
};

const SUBJECT_HINDI_NAME: Record<string, string> = {
  math: "गणित",
  science: "विज्ञान",
  sst: "सामाजिक विज्ञान",
  english: "अंग्रेजी",
  "hindi-a": "हिन्दी (पाठ्यक्रम - अ)",
  "hindi-b": "हिन्दी (पाठ्यक्रम - ब)",
};

const SUBJECT_META: Record<string, { upperName: string; code: string; defaultQp: string }> = {
  math: { upperName: "MATHEMATICS (STANDARD)", code: "041", defaultQp: "30/1/1" },
  science: { upperName: "SCIENCE", code: "086", defaultQp: "31/1/1" },
  sst: { upperName: "SOCIAL SCIENCE", code: "087", defaultQp: "32/1/1" },
  english: { upperName: "ENGLISH (LANGUAGE AND LITERATURE)", code: "184", defaultQp: "2/1/1" },
  "hindi-a": { upperName: "HINDI COURSE – A", code: "002", defaultQp: "3/1/1" },
  "hindi-b": { upperName: "HINDI COURSE – B", code: "085", defaultQp: "4/1/1" },
  french: { upperName: "FRENCH", code: "018", defaultQp: "018/4" },
  sanskrit: { upperName: "SANSKRIT", code: "122", defaultQp: "122/4" },
};

function getHindiSectionPrefix(title: string): string | null {
  const upper = title.toUpperCase();
  for (const [k, v] of Object.entries(SECTION_HINDI_MAP)) {
    if (upper.startsWith(k)) return v;
  }
  return null;
}

function groupSections(questions: DocxQuestionInput[]) {
  const groups: Array<{
    title: string;
    instruction?: string;
    marks: number;
    items: Array<{ q: DocxQuestionInput; num: number }>;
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

function formatDuration(minutes: number): string {
  if (minutes % 60 === 0) {
    const hrs = minutes / 60;
    return `${hrs} ${hrs === 1 ? "hour" : "hours"}`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return hrs > 0 ? `${hrs} hr ${mins} min` : `${mins} minutes`;
}

export const CbsePrintSheet: React.FC<CbsePrintSheetProps> = ({ paper, mode }) => {
  const isMs = mode === "ms";
  const isBoardExam = paper.paperStyle === "board_exam";
  const showHindi = Boolean(paper.bilingualHindi);
  const showVi = Boolean(paper.includeVisuallyImpaired);

  const baseMeta = SUBJECT_META[paper.subjectId] ?? {
    upperName: paper.subjectLabel.replace(/\(\d+\)/g, "").trim().toUpperCase(),
    code: "086",
    defaultQp: "31/1/1",
  };
  const meta =
    paper.subjectId === "math" && paper.mathLevel === "Basic"
      ? { upperName: "MATHEMATICS (BASIC)", code: "241", defaultQp: "430/1/1" }
      : baseMeta;

  const qpCode = paper.qpCode || meta.defaultQp;
  const setLabel = paper.setLabel || "SET-1";
  const seriesLabel = paper.seriesLabel || `Series: CBSE/X/${paper.sessionLabel || "2026-27"}`;
  const maxMarks = paper.maxMarks || paper.questions.reduce((s, q) => s + Number(q.marks || 0), 0);
  const sections = groupSections(paper.questions);
  const roman = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
  const subjectHindi = SUBJECT_HINDI_NAME[paper.subjectId];

  return (
    <div
      className="cbse-print-sheet hidden print:block bg-white text-black p-0 m-0"
      style={{ fontFamily: '"Times New Roman", "Noto Sans Devanagari", serif' }}
    >
      {/* Top Official Masthead */}
      {isMs ? (
        <div className="border-b-2 border-black pb-3 mb-4 text-center">
          <div className="text-[11pt] font-bold uppercase tracking-wide">
            CENTRAL BOARD OF SECONDARY EDUCATION · CLASS X ({paper.sessionLabel || "2026-27"})
          </div>
          <div className="text-[15pt] font-bold mt-1">
            MARKING SCHEME — {meta.upperName}
          </div>
          <div className="text-[10pt] font-semibold mt-0.5">
            (Subject Code: {meta.code}) &nbsp;|&nbsp; {seriesLabel} &nbsp;|&nbsp; Q.P. Code: {qpCode} &nbsp;|&nbsp; {setLabel}
          </div>
          <div className="flex justify-between text-[10.5pt] font-bold italic mt-2 pt-2 border-t border-black">
            <span>Time allowed : {formatDuration(paper.durationMinutes || 180)}</span>
            <span>Maximum Marks : {maxMarks}</span>
          </div>
        </div>
      ) : isBoardExam ? (
        <div className="mb-4">
          <div className="flex items-center justify-between gap-4 pb-2">
            <div>
              <div className="text-[10.5pt] font-bold">{seriesLabel}</div>
              <div className="text-[10pt] font-bold mt-0.5">
                {showHindi ? "प्रश्न-पत्र कोड / " : ""}Q.P. Code <span className="text-[12pt] border border-black px-2 py-0.5 ml-1">{qpCode}</span>
              </div>
            </div>
            <div className="border-2 border-black bg-neutral-100 px-4 py-1.5 text-[12pt] font-bold tracking-wider">
              {setLabel}
            </div>
            <div className="text-right">
              <div className="text-[9.5pt] font-bold mb-0.5">
                {showHindi ? "रोल नं. / " : ""}Roll No.
              </div>
              <div className="inline-flex border border-black">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div key={i} className="w-[6mm] h-[6.5mm] border-r last:border-r-0 border-black" />
                ))}
              </div>
            </div>
          </div>

          <div className="border border-black px-3 py-2 text-[9pt] leading-snug text-center mb-3">
            <div className="font-bold">
              {showHindi
                ? `• कृपया जाँच कर लें कि इस प्रश्न-पत्र में ${paper.questions.length} प्रश्न हैं।  |  `
                : ""}
              • Please check that this question paper contains {paper.questions.length} questions.
            </div>
            <div className="italic font-semibold mt-0.5">
              {showHindi ? "प्रश्न-पत्र कोड को उत्तर-पुस्तिका के मुख-पृष्ठ पर लिखें।  |  " : ""}
              Candidates must write the Q.P. Code on the title page of the answer-book.
            </div>
            <div className="italic text-[8.5pt] mt-0.5">
              15 minute time has been allotted to read this question paper prior to writing answers.
            </div>
          </div>

          <div className="text-center border-b-2 border-black pb-2">
            {showHindi && subjectHindi && (
              <div className="text-[14pt] font-bold">{subjectHindi}</div>
            )}
            <div className="text-[15pt] font-bold tracking-wide">{meta.upperName}</div>
            <div className="text-[9.5pt] font-semibold">(Subject Code : {meta.code})</div>
            <div className="flex justify-between text-[10.5pt] font-bold italic mt-2">
              <span>{showHindi ? "निर्धारित समय : " : ""}Time allowed : {formatDuration(paper.durationMinutes || 180)}</span>
              <span>{showHindi ? "अधिकतम अंक : " : ""}Maximum Marks : {maxMarks}</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="border-b-2 border-black pb-3 mb-4 text-center">
          <div className="text-[11pt] font-bold tracking-wide">
            CENTRAL BOARD OF SECONDARY EDUCATION
          </div>
          <div className="text-[12pt] font-bold mt-0.5">
            SAMPLE QUESTION PAPER ({paper.sessionLabel || "2026-27"})
          </div>
          <div className="text-[14.5pt] font-bold mt-1">
            CLASS X — {meta.upperName} ({meta.code})
          </div>
          <div className="flex justify-between text-[10.5pt] font-bold italic mt-2 pt-2 border-t border-black">
            <span>Time Allowed: {formatDuration(paper.durationMinutes || 180)}</span>
            <span>Maximum Marks: {maxMarks}</span>
          </div>
        </div>
      )}

      {/* General Instructions */}
      {!isMs ? (
        <div className="mb-4 text-[9.5pt] leading-snug">
          <div className="font-bold underline mb-1">
            {showHindi ? "सामान्य निर्देश / General Instructions :" : "General Instructions :"}
          </div>
          <ol className="space-y-0.5 pl-1">
            {(paper.generalInstructions.length > 0
              ? paper.generalInstructions
              : [
                  "All questions are compulsory. However, internal choice may be provided in select questions.",
                  "Draw neat, labelled diagrams and write SI units wherever required.",
                ]
            ).map((inst, idx) => (
              <li key={idx} className="flex gap-2">
                <span className="font-bold min-w-[24px]">({roman[idx] ?? idx + 1})</span>
                <span>{inst}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <div className="mb-4 p-2 border border-neutral-400 bg-neutral-50 text-[9pt] italic leading-snug">
          <strong>Evaluation Guidelines:</strong> Award step marks strictly as indicated in brackets (e.g., [½M], [1M]). Accept scientifically or mathematically valid alternative methods leading to the correct answer with proper SI units.
        </div>
      )}

      {/* Sections & Questions */}
      <div className="space-y-4">
        {sections.map((sec) => {
          const hindiSec = showHindi ? getHindiSectionPrefix(sec.title) : null;
          return (
            <section key={sec.title} className="space-y-2">
              <div className="border-y border-black py-1 text-center break-after-avoid">
                <div className="text-[11pt] font-bold uppercase tracking-wide">
                  {hindiSec ? `${hindiSec} / ` : ""}
                  {sec.title} [{sec.marks} {sec.marks === 1 ? "Mark" : "Marks"}]
                </div>
                {sec.instruction && (
                  <div className="text-[8.5pt] italic mt-0.5">{sec.instruction}</div>
                )}
              </div>

              <div className="divide-y divide-neutral-200">
                {sec.items.map(({ q, num }) => {
                  const needsViHint =
                    showVi &&
                    (Boolean(q.visuallyImpairedPrompt) ||
                      q.questionType === "Picture-Based" ||
                      q.questionType === "Case-Study" ||
                      /diagram|figure|graph|map|image|picture|circuit|ray/i.test(q.prompt));
                  return (
                    <div key={q.id} className="py-2 break-inside-avoid flex items-start gap-2 text-[10pt] leading-snug">
                      <div className="font-bold w-[28px] shrink-0">{num}.</div>
                      <div className="flex-1 min-w-0 space-y-1.5">
                        {q.passage && (
                          <div className="p-2 bg-neutral-100 border-l-2 border-neutral-700 text-[9pt] leading-snug space-y-1">
                            <div className="font-bold italic text-[8.5pt]">
                              {showHindi
                                ? "निम्नलिखित गद्यांश / स्रोत को ध्यानपूर्वक पढ़ें / Read the passage carefully:"
                                : "Read the following passage / source carefully:"}
                            </div>
                            <MathText text={q.passage} />
                            {showHindi && q.passageHindi && (
                              <div className="pt-1 border-t border-neutral-300">
                                <MathText text={q.passageHindi} />
                              </div>
                            )}
                          </div>
                        )}

                        <div>
                          <MathText text={q.prompt} />
                        </div>

                        {showHindi && q.promptHindi && (
                          <div className="text-[9.5pt] text-neutral-900">
                            <MathText text={q.promptHindi} />
                          </div>
                        )}

                        {!isMs && q.options.length > 0 && (
                          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 pt-0.5 text-[9.5pt]">
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="flex gap-1.5">
                                <span className="font-bold">({String.fromCharCode(65 + oIdx)})</span>
                                <span>
                                  <MathText text={opt} />
                                  {showHindi && q.optionsHindi?.[oIdx] && (
                                    <span className="block text-[9pt] text-neutral-800">
                                      <MathText text={q.optionsHindi[oIdx]!} />
                                    </span>
                                  )}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {!isMs && needsViHint && (
                          <div className="mt-1.5 p-2 border border-dashed border-neutral-700 bg-neutral-50 text-[9pt] leading-snug">
                            <div className="font-bold underline">
                              {showHindi
                                ? "केवल दृष्टिबाधित परीक्षार्थियों के लिए / For Visually Impaired Candidates Only:"
                                : "For Visually Impaired Candidates Only:"}
                            </div>
                            <div className="mt-0.5">
                              {q.visuallyImpairedPrompt ? (
                                <MathText text={q.visuallyImpairedPrompt} />
                              ) : (
                                "Explain the key principle, concept, or conclusion related to this question in words without referring to the visual diagram/map."
                              )}
                            </div>
                            {showHindi && q.visuallyImpairedPromptHindi && (
                              <div className="mt-0.5 text-neutral-900">
                                <MathText text={q.visuallyImpairedPromptHindi} />
                              </div>
                            )}
                          </div>
                        )}

                        {isMs && (
                          <div className="mt-1 pl-2 border-l-2 border-emerald-700 space-y-1 text-[9.2pt]">
                            {q.correctIndex !== null &&
                              q.correctIndex !== undefined &&
                              q.options[q.correctIndex] && (
                                <div>
                                  <strong className="text-emerald-900">Correct Option: </strong>(
                                  {String.fromCharCode(65 + q.correctIndex)}){" "}
                                  <MathText text={q.options[q.correctIndex]!} />
                                </div>
                              )}
                            {q.answer && (
                              <div>
                                <strong>Model Answer / Value Point: </strong>
                                <MathText text={q.answer} />
                              </div>
                            )}
                            {q.markingScheme.length > 0 && (
                              <div>
                                <strong>Step-Marking Split:</strong>
                                <ol className="list-decimal list-inside pl-1 mt-0.5 space-y-0.5">
                                  {q.markingScheme.map((s, sIdx) => (
                                    <li key={sIdx}>
                                      <MathText text={s} />
                                    </li>
                                  ))}
                                </ol>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="font-bold w-[34px] text-right shrink-0">{q.marks}</div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <div className="text-center font-bold text-[9.5pt] mt-6 pt-3 border-t border-black tracking-wider">
        {isMs ? "— END OF MARKING SCHEME —" : "— END OF QUESTION PAPER —"}
      </div>
    </div>
  );
};
