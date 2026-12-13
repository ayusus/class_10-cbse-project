import type { LanguageSectionKey, QuestionTypeKey } from "./uploadedPyqLoader.js";

export type BoardPaperSlot = {
  sectionCode: string;
  sectionTitle: string;
  sectionInstruction: string;
  questionType: QuestionTypeKey;
  languageSection?: LanguageSectionKey;
  marksPerQuestion: 1 | 2 | 3 | 4 | 5 | 6;
  count: number;
};

export type SubjectCbseBlueprint = {
  subjectId: string;
  maxMarks: number;
  durationMinutes: number;
  hasAssertionReasoning: boolean;
  allowedQuestionTypes: QuestionTypeKey[];
  generalInstructions: string[];
  sections: BoardPaperSlot[];
};

export type SubjectBlueprintId =
  | "math"
  | "science"
  | "sst"
  | "english"
  | "hindi-a"
  | "hindi-b"
  | "french"
  | "sanskrit";

export const ALLOWED_TYPES_BY_SUBJECT: Record<SubjectBlueprintId, QuestionTypeKey[]> = {
  math: ["MCQ", "Assertion-Reasoning", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  science: ["MCQ", "Assertion-Reasoning", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  sst: ["MCQ", "Assertion-Reasoning", "Picture-Based", "2-Marker", "3-Marker", "5-Marker", "Case-Study", "Competency"],
  english: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "5-Marker", "6-Marker", "Competency"],
  "hindi-a": ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "6-Marker", "Competency"],
  "hindi-b": ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "6-Marker", "Competency"],
  french: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "5-Marker", "Competency"],
  sanskrit: ["MCQ", "1-Marker", "2-Marker", "3-Marker", "4-Marker", "5-Marker", "Picture-Based", "Competency"],
};

export function getAllowedQuestionTypes(subjectId: string): QuestionTypeKey[] {
  return (ALLOWED_TYPES_BY_SUBJECT as Partial<Record<string, QuestionTypeKey[]>>)[subjectId] ?? ALLOWED_TYPES_BY_SUBJECT.science;
}

export function subjectAllowsAssertionReasoning(subjectId: string): boolean {
  return getAllowedQuestionTypes(subjectId).includes("Assertion-Reasoning");
}

export function getBoardPaperBlueprint(subjectId: string): SubjectCbseBlueprint {
  return (BOARD_PAPER_BLUEPRINTS as Partial<Record<string, SubjectCbseBlueprint>>)[subjectId] ?? BOARD_PAPER_BLUEPRINTS.science;
}

export const BOARD_PAPER_BLUEPRINTS: Record<SubjectBlueprintId, SubjectCbseBlueprint> = {
  math: {
    subjectId: "math",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: true,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.math,
    generalInstructions: [
      "This Question Paper has 5 Sections A, B, C, D and E strictly following CBSE Class 10 Mathematics guidelines.",
      "Section A has 18 MCQs and 2 Assertion-Reasoning questions carrying 1 mark each (20 Marks).",
      "Section B has 5 Very Short Answer questions carrying 2 marks each (10 Marks).",
      "Section C has 6 Short Answer questions carrying 3 marks each (18 Marks).",
      "Section D has 4 Long Answer questions carrying 5 marks each (20 Marks).",
      "Section E has 3 Case-Study / Integrated Assessment units carrying 4 marks each (12 Marks).",
      "All questions are compulsory. Draw neat figures wherever required. Take π = 22/7 unless stated otherwise.",
    ],
    sections: [
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Multiple Choice Questions (Q1–Q18)",
        sectionInstruction: "Each question carries 1 mark. Choose the single most appropriate option.",
        questionType: "MCQ",
        marksPerQuestion: 1,
        count: 18,
      },
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Assertion-Reasoning Questions (Q19–Q20)",
        sectionInstruction: "Each question consists of Assertion (A) and Reason (R). Select the correct option (1 mark each).",
        questionType: "Assertion-Reasoning",
        marksPerQuestion: 1,
        count: 2,
      },
      {
        sectionCode: "Section B",
        sectionTitle: "Section B — Very Short Answer Questions (Q21–Q25)",
        sectionInstruction: "Each question carries 2 marks. Show key formula and steps clearly.",
        questionType: "2-Marker",
        marksPerQuestion: 2,
        count: 5,
      },
      {
        sectionCode: "Section C",
        sectionTitle: "Section C — Short Answer Questions (Q26–Q31)",
        sectionInstruction: "Each question carries 3 marks. Show complete algebraic/geometric justification.",
        questionType: "3-Marker",
        marksPerQuestion: 3,
        count: 6,
      },
      {
        sectionCode: "Section D",
        sectionTitle: "Section D — Long Answer Questions (Q32–Q35)",
        sectionInstruction: "Each question carries 5 marks. Include neat labelled diagrams or proofs wherever needed.",
        questionType: "5-Marker",
        marksPerQuestion: 5,
        count: 4,
      },
      {
        sectionCode: "Section E",
        sectionTitle: "Section E — Case-Study Based Questions (Q36–Q38)",
        sectionInstruction: "Each case study carries 4 marks with sub-parts (1 + 1 + 2 marks).",
        questionType: "Case-Study",
        marksPerQuestion: 4,
        count: 3,
      },
    ],
  },
  science: {
    subjectId: "science",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: true,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.science,
    generalInstructions: [
      "This Question Paper consists of 39 questions in 5 sections strictly as per CBSE Class 10 Science (086) guidelines.",
      "Section A consists of 16 objective MCQs and 4 Assertion-Reasoning questions carrying 1 mark each (20 Marks).",
      "Section B consists of 6 Very Short Answer questions carrying 2 marks each (12 Marks, 30–50 words).",
      "Section C consists of 7 Short Answer questions carrying 3 marks each (21 Marks, 50–80 words).",
      "Section D consists of 3 Long Answer questions carrying 5 marks each (15 Marks, 80–120 words).",
      "Section E consists of 3 Source-based / Case-based units of assessment of 4 marks each (12 Marks).",
      "Write balanced chemical equations, SI units, and neat labelled ray/bio diagrams wherever required.",
    ],
    sections: [
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Multiple Choice Questions (Q1–Q16)",
        sectionInstruction: "1 mark each. Select the single most accurate scientific answer.",
        questionType: "MCQ",
        marksPerQuestion: 1,
        count: 16,
      },
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Assertion-Reasoning Questions (Q17–Q20)",
        sectionInstruction: "1 mark each. Evaluate Assertion (A) and Reason (R) carefully.",
        questionType: "Assertion-Reasoning",
        marksPerQuestion: 1,
        count: 4,
      },
      {
        sectionCode: "Section B",
        sectionTitle: "Section B — Very Short Answer Questions (Q21–Q26)",
        sectionInstruction: "2 marks each. Answer concisely in 30–50 words.",
        questionType: "2-Marker",
        marksPerQuestion: 2,
        count: 6,
      },
      {
        sectionCode: "Section C",
        sectionTitle: "Section C — Short Answer Questions (Q27–Q33)",
        sectionInstruction: "3 marks each. Answer in 50–80 words with balanced equations / diagrams.",
        questionType: "3-Marker",
        marksPerQuestion: 3,
        count: 7,
      },
      {
        sectionCode: "Section D",
        sectionTitle: "Section D — Long Answer Questions (Q34–Q36)",
        sectionInstruction: "5 marks each. Answer in 80–120 words with clear sub-parts.",
        questionType: "5-Marker",
        marksPerQuestion: 5,
        count: 3,
      },
      {
        sectionCode: "Section E",
        sectionTitle: "Section E — Case-Study / Data-Based Questions (Q37–Q39)",
        sectionInstruction: "4 marks each. Read the experimental passage/data and answer all sub-parts.",
        questionType: "Case-Study",
        marksPerQuestion: 4,
        count: 3,
      },
    ],
  },
  sst: {
    subjectId: "sst",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: true,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.sst,
    generalInstructions: [
      "The Question Paper comprises six sections — A, B, C, D, E and F strictly per CBSE Class 10 Social Science (087) guidelines.",
      "Section A: 20 objective questions of 1 mark each (16 MCQs, 2 Assertion-Reasoning, 2 Picture-Based = 20 Marks).",
      "Section B: 4 Very Short Answer questions of 2 marks each (8 Marks, max 40 words each).",
      "Section C: 5 Short Answer questions of 3 marks each (15 Marks, max 60 words each).",
      "Section D: 4 Long Answer questions of 5 marks each (20 Marks, max 120 words each).",
      "Section E: 3 Case-Based questions of 4 marks each (12 Marks).",
      "Section F: Map Skill / Source Application carrying 5 marks (History 2M + Geography 3M).",
    ],
    sections: [
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Multiple Choice Questions (Q1–Q16)",
        sectionInstruction: "1 mark each.",
        questionType: "MCQ",
        marksPerQuestion: 1,
        count: 16,
      },
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Assertion-Reasoning Questions (Q17–Q18)",
        sectionInstruction: "1 mark each.",
        questionType: "Assertion-Reasoning",
        marksPerQuestion: 1,
        count: 2,
      },
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Picture-Based Objective Questions (Q19–Q20)",
        sectionInstruction: "1 mark each.",
        questionType: "Picture-Based",
        marksPerQuestion: 1,
        count: 2,
      },
      {
        sectionCode: "Section B",
        sectionTitle: "Section B — Very Short Answer Questions (Q21–Q24)",
        sectionInstruction: "2 marks each (up to 40 words).",
        questionType: "2-Marker",
        marksPerQuestion: 2,
        count: 4,
      },
      {
        sectionCode: "Section C",
        sectionTitle: "Section C — Short Answer Questions (Q25–Q29)",
        sectionInstruction: "3 marks each (up to 60 words, write 3 distinct points).",
        questionType: "3-Marker",
        marksPerQuestion: 3,
        count: 5,
      },
      {
        sectionCode: "Section D",
        sectionTitle: "Section D — Long Answer Questions (Q30–Q33)",
        sectionInstruction: "5 marks each (up to 120 words, write 5 bulleted points with headings).",
        questionType: "5-Marker",
        marksPerQuestion: 5,
        count: 4,
      },
      {
        sectionCode: "Section E",
        sectionTitle: "Section E — Case-Based Questions (Q34–Q36)",
        sectionInstruction: "4 marks each.",
        questionType: "Case-Study",
        marksPerQuestion: 4,
        count: 3,
      },
      {
        sectionCode: "Section F",
        sectionTitle: "Section F — Map Skill / High-Order Application (Q37)",
        sectionInstruction: "5 marks (History 2 marks + Geography 3 marks).",
        questionType: "5-Marker",
        marksPerQuestion: 5,
        count: 1,
      },
    ],
  },
  english: {
    subjectId: "english",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: false,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.english,
    generalInstructions: [
      "The Question Paper contains THREE sections strictly per CBSE Class 10 English Language & Literature (184) guidelines (NO Assertion-Reasoning).",
      "Section A — Reading / Unseen Paragraph Comprehension (20 Marks).",
      "Section B — Grammar (10 Marks) and Creative Writing Skills (10 Marks).",
      "Section C — Literature Textbooks (First Flight & Footprints Without Feet) (40 Marks).",
      "Adhere strictly to CBSE word limits: 40–50 words for 3-markers and 100–120 words for 5/6-markers.",
    ],
    sections: [
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Unseen Paragraph Comprehension (20 Marks)",
        sectionInstruction: "Discursive & Case-based factual passage questions (1–2 marks per item).",
        questionType: "MCQ",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 1,
        count: 10,
      },
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Unseen Paragraph Short Responses",
        sectionInstruction: "Inference & vocabulary questions based on unseen paragraphs (2 marks each).",
        questionType: "2-Marker",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 2,
        count: 5,
      },
      {
        sectionCode: "Section B (Grammar)",
        sectionTitle: "Section B — Grammar (10 Marks)",
        sectionInstruction: "Attempt 10 questions on Tenses, Modals, Determiners, Subject-Verb Concord, and Reported Speech (1 mark each).",
        questionType: "1-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 1,
        count: 10,
      },
      {
        sectionCode: "Section B (Writing)",
        sectionTitle: "Section B — Creative Writing Skills (10 Marks)",
        sectionInstruction: "Formal Letter & Analytical Paragraph (5 marks each, 100–120 words).",
        questionType: "5-Marker",
        languageSection: "Writing",
        marksPerQuestion: 5,
        count: 2,
      },
      {
        sectionCode: "Section C (Literature)",
        sectionTitle: "Section C — Literature Short Answer Questions (24 Marks)",
        sectionInstruction: "Short Answer questions from First Flight & Footprints Without Feet (3 marks each, 40–50 words).",
        questionType: "3-Marker",
        languageSection: "Literature",
        marksPerQuestion: 3,
        count: 8,
      },
      {
        sectionCode: "Section C (Literature)",
        sectionTitle: "Section C — Literature Extract Responses (4 Marks)",
        sectionInstruction: "Two reference-to-context extract questions (2 marks each).",
        questionType: "2-Marker",
        languageSection: "Literature",
        marksPerQuestion: 2,
        count: 2,
      },
      {
        sectionCode: "Section C (Literature)",
        sectionTitle: "Section C — Literature Long Answer Questions (12 Marks)",
        sectionInstruction: "Two competency/extrapolative long answers (6 marks each, 100–120 words).",
        questionType: "6-Marker",
        languageSection: "Literature",
        marksPerQuestion: 6,
        count: 2,
      },
    ],
  },
  "hindi-a": {
    subjectId: "hindi-a",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: false,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT["hindi-a"],
    generalInstructions: [
      "यह प्रश्न-पत्र CBSE कक्षा 10 हिंदी कोर्स 'अ' (002) के नवीनतम प्रारूप पर आधारित है (कोई Assertion-Reasoning नहीं)।",
      "खण्ड 'क' — अपठित बोध / Unseen Paragraph (14 अंक)।",
      "खण्ड 'ख' — व्यावहारिक व्याकरण / Grammar (16 अंक)।",
      "खण्ड 'ग' — पाठ्यपुस्तक क्षितिज भाग-2 एवं पूरक पुस्तिका कृतिका भाग-2 / Literature (30 अंक)।",
      "खण्ड 'घ' — रचनात्मक लेखन / Writing (20 अंक)।",
    ],
    sections: [
      {
        sectionCode: "खण्ड 'क'",
        sectionTitle: "खण्ड 'क' — अपठित बोध / Unseen Paragraph (14 अंक)",
        sectionInstruction: "अपठित गद्यांश एवं काव्यांश पर आधारित प्रश्न।",
        questionType: "2-Marker",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 2,
        count: 7,
      },
      {
        sectionCode: "खण्ड 'ख'",
        sectionTitle: "खण्ड 'ख' — व्यावहारिक व्याकरण / Grammar (16 अंक)",
        sectionInstruction: "रचना के आधार पर वाक्य भेद, वाच्य, पद-परिचय एवं अलंकार (1 अंक प्रत्येक)।",
        questionType: "1-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 1,
        count: 16,
      },
      {
        sectionCode: "खण्ड 'ग'",
        sectionTitle: "खण्ड 'ग' — क्षितिज एवं कृतिका / Literature (30 अंक)",
        sectionInstruction: "गद्य खंड, काव्य खंड (2 अंक प्रत्येक) एवं कृतिका पूरक पाठ्यपुस्तक (4 अंक प्रत्येक)।",
        questionType: "2-Marker",
        languageSection: "Literature",
        marksPerQuestion: 2,
        count: 11,
      },
      {
        sectionCode: "खण्ड 'ग'",
        sectionTitle: "खण्ड 'ग' — कृतिका दीर्घ उत्तरीय प्रश्न",
        sectionInstruction: "कृतिका भाग-2 से दो 4-अंकीय प्रश्न (8 अंक)।",
        questionType: "4-Marker",
        languageSection: "Literature",
        marksPerQuestion: 4,
        count: 2,
      },
      {
        sectionCode: "खण्ड 'घ'",
        sectionTitle: "खण्ड 'घ' — रचनात्मक लेखन / Writing (20 अंक)",
        sectionInstruction: "अनुच्छेद (6 अंक), पत्र (5 अंक), स्ववृत्त/ई-मेल (5 अंक), विज्ञापन/संदेश (4 अंक)।",
        questionType: "5-Marker",
        languageSection: "Writing",
        marksPerQuestion: 5,
        count: 4,
      },
    ],
  },
  "hindi-b": {
    subjectId: "hindi-b",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: false,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT["hindi-b"],
    generalInstructions: [
      "यह प्रश्न-पत्र CBSE कक्षा 10 हिंदी कोर्स 'ब' (085) के नवीनतम प्रारूप पर आधारित है (कोई Assertion-Reasoning नहीं)।",
      "खण्ड 'क' — अपठित बोध / Unseen Paragraph (14 अंक)।",
      "खण्ड 'ख' — व्यावहारिक व्याकरण / Grammar (16 अंक)।",
      "खण्ड 'ग' — पाठ्यपुस्तक स्पर्श भाग-2 एवं संचयन भाग-2 / Literature (30 अंक)।",
      "खण्ड 'घ' — रचनात्मक लेखन / Writing (20 अंक)।",
    ],
    sections: [
      {
        sectionCode: "खण्ड 'क'",
        sectionTitle: "खण्ड 'क' — अपठित बोध / Unseen Paragraph (14 अंक)",
        sectionInstruction: "अपठित गद्यांश आधारित प्रश्न।",
        questionType: "2-Marker",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 2,
        count: 7,
      },
      {
        sectionCode: "खण्ड 'ख'",
        sectionTitle: "खण्ड 'ख' — व्यावहारिक व्याकरण / Grammar (16 अंक)",
        sectionInstruction: "पदबंध, वाक्य रूपांतरण, समास और मुहावरे (1 अंक प्रत्येक)।",
        questionType: "1-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 1,
        count: 16,
      },
      {
        sectionCode: "खण्ड 'ग'",
        sectionTitle: "खण्ड 'ग' — स्पर्श एवं संचयन / Literature (30 अंक)",
        sectionInstruction: "स्पर्श भाग-2 एवं संचयन भाग-2 पर आधारित प्रश्न।",
        questionType: "2-Marker",
        languageSection: "Literature",
        marksPerQuestion: 2,
        count: 11,
      },
      {
        sectionCode: "खण्ड 'ग'",
        sectionTitle: "खण्ड 'ग' — संचयन दीर्घ उत्तरीय प्रश्न",
        sectionInstruction: "संचयन भाग-2 से 4-अंकीय प्रश्न (8 अंक)।",
        questionType: "4-Marker",
        languageSection: "Literature",
        marksPerQuestion: 4,
        count: 2,
      },
      {
        sectionCode: "खण्ड 'घ'",
        sectionTitle: "खण्ड 'घ' — रचनात्मक लेखन / Writing (20 अंक)",
        sectionInstruction: "अनुच्छेद, औपचारिक पत्र, सूचना, विज्ञापन एवं लघुकथा/ई-मेल।",
        questionType: "5-Marker",
        languageSection: "Writing",
        marksPerQuestion: 5,
        count: 4,
      },
    ],
  },
  french: {
    subjectId: "french",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: false,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.french,
    generalInstructions: [
      "Strict CBSE Class 10 French (018) Blueprint — 4 Sections (NO Assertion-Reasoning).",
      "Section A: Compréhension / Unseen Paragraph (10 Marks).",
      "Section B: Expression Écrite / Writing — Lettre, Message, Dialogue/Histoire (20 Marks).",
      "Section C: Grammaire / Grammar (30 Marks).",
      "Section D: Culture et Civilisation / Literature (20 Marks).",
    ],
    sections: [
      {
        sectionCode: "Section A",
        sectionTitle: "Section A — Compréhension / Unseen Paragraph (10 Marks)",
        sectionInstruction: "Read the unseen French passage and answer comprehension & vocabulary items.",
        questionType: "2-Marker",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 2,
        count: 5,
      },
      {
        sectionCode: "Section B",
        sectionTitle: "Section B — Expression Écrite / Writing (20 Marks)",
        sectionInstruction: "Informal Letter (10M = 2 × 5M parts) + Message / Dialogue / Story completion.",
        questionType: "5-Marker",
        languageSection: "Writing",
        marksPerQuestion: 5,
        count: 4,
      },
      {
        sectionCode: "Section C",
        sectionTitle: "Section C — Grammaire / Grammar (30 Marks)",
        sectionInstruction: "Verbes (temps convenables), Pronoms personnels, Pronoms relatifs composés, Discours rapporté, Subjonctif, Négation.",
        questionType: "1-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 1,
        count: 20,
      },
      {
        sectionCode: "Section C",
        sectionTitle: "Section C — Grammaire Transformation Tasks",
        sectionInstruction: "2-mark sentence transformations (10 Marks).",
        questionType: "2-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 2,
        count: 5,
      },
      {
        sectionCode: "Section D",
        sectionTitle: "Section D — Culture et Civilisation / Literature (20 Marks)",
        sectionInstruction: "Short answers (2M each) and objective items from Entre Jeunes II.",
        questionType: "2-Marker",
        languageSection: "Literature",
        marksPerQuestion: 2,
        count: 10,
      },
    ],
  },
  sanskrit: {
    subjectId: "sanskrit",
    maxMarks: 80,
    durationMinutes: 180,
    hasAssertionReasoning: false,
    allowedQuestionTypes: ALLOWED_TYPES_BY_SUBJECT.sanskrit,
    generalInstructions: [
      "अस्मिन् प्रश्नपत्रे चत्वारः खण्डाः सन्ति — CBSE कक्षा 10 संस्कृतम् (122) नियमानुसारम् (Assertion-Reasoning नास्ति)।",
      "खण्डः 'क' — अपठितावबोधनम् / Unseen Paragraph (10 अङ्काः)।",
      "खण्डः 'ख' — रचनात्मककार्यम् / Writing (15 अङ्काः)।",
      "खण्डः 'ग' — अनुप्रयुक्तव्याकरणम् / Grammar (25 अङ्काः)।",
      "खण्डः 'घ' — पठितावबोधनम् / Literature (शेमुषी भाग-2) (30 अङ्काः)।",
    ],
    sections: [
      {
        sectionCode: "खण्डः 'क'",
        sectionTitle: "खण्डः 'क' — अपठितावबोधनम् / Unseen Paragraph (10 अङ्काः)",
        sectionInstruction: "एकपदेन, पूर्णवाक्येन, शीर्षकम् तथा भाषिककार्यम्।",
        questionType: "2-Marker",
        languageSection: "Unseen Comprehension",
        marksPerQuestion: 2,
        count: 5,
      },
      {
        sectionCode: "खण्डः 'ख'",
        sectionTitle: "खण्डः 'ख' — रचनात्मककार्यम् / Writing (15 अङ्काः)",
        sectionInstruction: "पत्रलेखनम् (5), चित्रवर्णनम्/अनुच्छेदः (5), संस्कृत-अनुवादः (5)।",
        questionType: "5-Marker",
        languageSection: "Writing",
        marksPerQuestion: 5,
        count: 3,
      },
      {
        sectionCode: "खण्डः 'ग'",
        sectionTitle: "खण्डः 'ग' — अनुप्रयुक्तव्याकरणम् / Grammar (25 अङ्काः)",
        sectionInstruction: "सन्धिः, समासः, प्रत्ययाः, वाच्यपरिवर्तनम्, समयः, अव्ययपदानि, अशुद्धिसंशोधनम्।",
        questionType: "1-Marker",
        languageSection: "Grammar",
        marksPerQuestion: 1,
        count: 25,
      },
      {
        sectionCode: "खण्डः 'घ'",
        sectionTitle: "खण्डः 'घ' — पठितावबोधनम् / Literature (30 अङ्काः)",
        sectionInstruction: "पठितगद्यांशः, पद्यांशः, नाट्यांशः, प्रश्ननिर्माणम्, अन्वयः/भावार्थः, घटनाक्रमः।",
        questionType: "2-Marker",
        languageSection: "Literature",
        marksPerQuestion: 2,
        count: 15,
      },
    ],
  },
};
