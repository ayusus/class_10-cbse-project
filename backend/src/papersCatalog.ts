export type PaperCategory = "Board Paper" | "Sample Paper (SQP)" | "Marking Scheme" | "Practice Paper";

export type PaperCatalogItem = {
  id: string;
  subjectId: string;
  title: string;
  year: string;
  category: PaperCategory;
  code: string;
  maxMarks: number;
  durationMinutes: number;
  mathsLevel?: "Standard" | "Basic" | "Both";
  officialUrl: string;
  markingSchemeUrl?: string;
  notes: string;
};

const SUBJECT_META: Array<{
  subjectId: string;
  label: string;
  code: string;
  mathsLevel?: "Standard" | "Basic";
  sqpSlug: string;
}> = [
  { subjectId: "math", label: "Mathematics Standard", code: "041", mathsLevel: "Standard", sqpSlug: "MathsStandard" },
  { subjectId: "math", label: "Mathematics Basic", code: "241", mathsLevel: "Basic", sqpSlug: "MathsBasic" },
  { subjectId: "science", label: "Science", code: "086", sqpSlug: "Science" },
  { subjectId: "sst", label: "Social Science", code: "087", sqpSlug: "SocialScience" },
  { subjectId: "english", label: "English Lang & Lit", code: "184", sqpSlug: "EnglishL" },
  { subjectId: "french", label: "French", code: "018", sqpSlug: "French" },
  { subjectId: "hindi-a", label: "Hindi Course A", code: "002", sqpSlug: "HindiCourseA" },
  { subjectId: "hindi-b", label: "Hindi Course B", code: "085", sqpSlug: "HindiCourseB" },
  { subjectId: "sanskrit", label: "Sanskrit", code: "122", sqpSlug: "Sanskrit" },
];

const SQP_SESSIONS: Array<{ session: string; sqpIndexUrl: string; isLatest?: boolean }> = [
  { session: "2025-26", sqpIndexUrl: "https://cbseacademic.nic.in/SQP_CLASSX_2025-26.html", isLatest: true },
  { session: "2024-25", sqpIndexUrl: "https://cbseacademic.nic.in/SQP_CLASSX_2024-25.html" },
  { session: "2023-24", sqpIndexUrl: "https://cbseacademic.nic.in/SQP_CLASSX_2023-24.html" },
  { session: "2022-23", sqpIndexUrl: "https://cbseacademic.nic.in/SQP_CLASSX_2022-23.html" },
];

const BOARD_YEARS: Array<{ year: string; archiveUrl: string; msUrl: string; setLabel: string }> = [
  {
    year: "2025",
    archiveUrl: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    msUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    setLabel: "Main Board Set 1–3",
  },
  {
    year: "2024",
    archiveUrl: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    msUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    setLabel: "Main Board Set 1–3",
  },
  {
    year: "2023",
    archiveUrl: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    msUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    setLabel: "Main Board Set 1–3",
  },
  {
    year: "2022",
    archiveUrl: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    msUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    setLabel: "Term 2 Board Paper",
  },
  {
    year: "2020",
    archiveUrl: "https://www.cbse.gov.in/cbsenew/question-paper.html",
    msUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
    setLabel: "Pre-Rationalisation Set 1",
  },
];

function buildCatalog(): PaperCatalogItem[] {
  const items: PaperCatalogItem[] = [];

  for (const subj of SUBJECT_META) {
    const idPrefix = subj.mathsLevel ? `${subj.subjectId}-${subj.mathsLevel.toLowerCase()}` : subj.subjectId;

    // Official CBSE Sample Question Papers (SQP) + paired Marking Schemes
    for (const sqp of SQP_SESSIONS) {
      items.push({
        id: `sqp-${idPrefix}-${sqp.session}`,
        subjectId: subj.subjectId,
        title: `CBSE SQP ${sqp.session} — ${subj.label}`,
        year: sqp.session,
        category: "Sample Paper (SQP)",
        code: subj.code,
        maxMarks: 80,
        durationMinutes: 180,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: sqp.sqpIndexUrl,
        markingSchemeUrl: sqp.sqpIndexUrl,
        notes: sqp.isLatest
          ? "Official CBSE latest blueprint with 50% competency-based questions and official marking scheme."
          : `Official CBSE Class 10 ${sqp.session} Sample Question Paper with step-marking scheme.`,
      });
    }

    // Official CBSE Board Papers (BP)
    for (const bp of BOARD_YEARS) {
      items.push({
        id: `bp-${idPrefix}-${bp.year}`,
        subjectId: subj.subjectId,
        title: `CBSE Board Paper ${bp.year} — ${subj.label}`,
        year: bp.year,
        category: "Board Paper",
        code: subj.code,
        maxMarks: 80,
        durationMinutes: 180,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: bp.archiveUrl,
        markingSchemeUrl: bp.msUrl,
        notes: `${bp.setLabel} (${subj.code}). Solve under strict 3-hour timed exam conditions.`,
      });
    }

    // Official CBSE Board Marking Schemes (MS)
    for (const msYear of ["2025", "2024", "2023"]) {
      items.push({
        id: `ms-${idPrefix}-${msYear}`,
        subjectId: subj.subjectId,
        title: `CBSE Marking Scheme ${msYear} — ${subj.label}`,
        year: msYear,
        category: "Marking Scheme",
        code: subj.code,
        maxMarks: 80,
        durationMinutes: 60,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: "https://www.cbse.gov.in/cbsenew/marking-scheme.html",
        notes: "Official CBSE Board Examiner value points, keywords, and 0.5M/1M step-marking rubric.",
      });
    }

    // CBSE Additional Competency / Practice Paper (CFPQ)
    items.push({
      id: `cfpq-${idPrefix}-2024`,
      subjectId: subj.subjectId,
      title: `CBSE Additional Practice Paper (CFPQ) — ${subj.label}`,
      year: "2024-25",
      category: "Practice Paper",
      code: subj.code,
      maxMarks: 80,
      durationMinutes: 180,
      mathsLevel: subj.mathsLevel ?? "Both",
      officialUrl: "https://cbseacademic.nic.in/additionalPQ.html",
      markingSchemeUrl: "https://cbseacademic.nic.in/additionalPQ.html",
      notes: "High-difficulty competency-focused practice questions published by CBSE Academic.",
    });
  }

  return items;
}

export const CBSE_PAPERS_CATALOG: PaperCatalogItem[] = buildCatalog();

export function getPapersForProfile(allowedSubjects: string[], mathLevel: "Standard" | "Basic"): PaperCatalogItem[] {
  const allowed = new Set(allowedSubjects);
  return CBSE_PAPERS_CATALOG.filter((paper) => {
    if (!allowed.has(paper.subjectId)) return false;
    if (paper.subjectId === "math" && paper.mathsLevel && paper.mathsLevel !== "Both") {
      return paper.mathsLevel === mathLevel;
    }
    return true;
  });
}
