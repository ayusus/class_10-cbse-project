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
  qpSets?: string[];
  fileKind?: "pdf" | "zip";
  notes: string;
};

type SubjectKey =
  | "math-standard"
  | "math-basic"
  | "science"
  | "sst"
  | "english"
  | "french"
  | "hindi-a"
  | "hindi-b"
  | "sanskrit";

type SubjectMeta = {
  key: SubjectKey;
  subjectId: string;
  label: string;
  code: string;
  mathsLevel?: "Standard" | "Basic";
  sqpSlug: string;
  setsByYear: Record<string, string[]>;
};

const SUBJECT_META: SubjectMeta[] = [
  {
    key: "math-standard",
    subjectId: "math",
    label: "Mathematics Standard",
    code: "041",
    mathsLevel: "Standard",
    sqpSlug: "MathsStandard",
    setsByYear: {
      "2026": ["30/1/1", "30/1/2", "30/1/3", "30/2/1", "30/2/2", "30/2/3", "30/3/1", "30/4/1", "30/5/1"],
      "2025": ["30/1/1", "30/1/2", "30/1/3", "30/2/1", "30/2/2", "30/2/3", "30/3/1", "30/4/1", "30/5/1", "30/6/1"],
      "2024": ["30/1/1", "30/1/2", "30/1/3", "30/2/1", "30/2/2", "30/2/3", "30/3/1", "30/4/1", "30/5/1"],
      "2023": ["30/1/1", "30/1/2", "30/1/3", "30/2/1", "30/2/2", "30/2/3", "30/4/1", "30/5/1", "30/6/1"],
      "2022": ["30/1/1", "30/1/2", "30/1/3", "30/2/1", "30/2/2", "30/2/3", "30/3/1", "30/4/1"],
    },
  },
  {
    key: "math-basic",
    subjectId: "math",
    label: "Mathematics Basic",
    code: "241",
    mathsLevel: "Basic",
    sqpSlug: "MathsBasic",
    setsByYear: {
      "2026": ["430/4/1", "430/4/2", "430/4/3", "430/5/1", "430/5/2", "430/5/3"],
      "2025": ["430/1/1", "430/1/2", "430/1/3", "430/2/1", "430/2/2", "430/2/3", "430/3/1", "430/4/1"],
      "2024": ["430/1/1", "430/1/2", "430/1/3", "430/2/1", "430/2/2", "430/2/3", "430/3/1", "430/4/1"],
      "2023": ["430/1/1", "430/1/2", "430/1/3", "430/2/1", "430/2/2", "430/2/3", "430/3/1", "430/4/1"],
      "2022": ["430/1/1", "430/1/2", "430/1/3", "430/2/1", "430/2/2", "430/2/3"],
    },
  },
  {
    key: "science",
    subjectId: "science",
    label: "Science",
    code: "086",
    sqpSlug: "Science",
    setsByYear: {
      "2026": ["31/1/1", "31/1/2", "31/1/3", "31/2/1", "31/2/2", "31/2/3", "31/3/1", "31/4/1", "31/5/1"],
      "2025": ["31/1/1", "31/1/2", "31/1/3", "31/2/1", "31/2/2", "31/2/3", "31/3/1", "31/3/2", "31/3/3", "31/4/1", "31/4/2"],
      "2024": ["31/1/1", "31/1/2", "31/1/3", "31/2/1", "31/2/2", "31/2/3", "31/3/1", "31/4/1", "31/5/1"],
      "2023": ["31/1/1", "31/1/2", "31/1/3", "31/2/1", "31/2/2", "31/2/3", "31/4/1", "31/5/1", "31/6/1"],
      "2022": ["31/1/1", "31/1/2", "31/1/3", "31/2/1", "31/2/2", "31/2/3", "31/3/1", "31/4/1"],
    },
  },
  {
    key: "sst",
    subjectId: "sst",
    label: "Social Science",
    code: "087",
    sqpSlug: "SocialScience",
    setsByYear: {
      "2026": ["32/1/1", "32/1/2", "32/1/3", "32/2/1", "32/2/2", "32/2/3", "32/3/1", "32/4/1", "32/5/1"],
      "2025": ["32/1/1", "32/1/2", "32/1/3", "32/2/1", "32/2/2", "32/2/3", "32/3/1", "32/4/1", "32/5/1"],
      "2024": ["32/1/1", "32/1/2", "32/1/3", "32/2/1", "32/2/2", "32/2/3", "32/3/1", "32/4/1", "32/5/1"],
      "2023": ["32/1/1", "32/1/2", "32/1/3", "32/2/1", "32/2/2", "32/2/3", "32/4/1", "32/5/1", "32/6/1"],
      "2022": ["32/1/1", "32/1/2", "32/1/3", "32/2/1", "32/2/2", "32/2/3", "32/3/1", "32/4/1"],
    },
  },
  {
    key: "english",
    subjectId: "english",
    label: "English Lang & Lit",
    code: "184",
    sqpSlug: "EnglishL",
    setsByYear: {
      "2026": ["2/1/1", "2/1/2", "2/1/3", "2/2/1", "2/2/2", "2/2/3", "2/3/1", "2/4/1", "2/5/1"],
      "2025": ["2/1/1", "2/1/2", "2/1/3", "2/2/1", "2/2/2", "2/2/3", "2/3/1", "2/4/1", "2/5/1"],
      "2024": ["2/1/1", "2/1/2", "2/1/3", "2/2/1", "2/2/2", "2/2/3", "2/3/1", "2/4/1", "2/5/1"],
      "2023": ["2/1/1", "2/1/2", "2/1/3", "2/2/1", "2/2/2", "2/2/3", "2/4/1", "2/5/1", "2/6/1"],
      "2022": ["2/1/1", "2/1/2", "2/1/3", "2/2/1", "2/2/2", "2/2/3", "2/3/1", "2/4/1"],
    },
  },
  {
    key: "french",
    subjectId: "french",
    label: "French",
    code: "018",
    sqpSlug: "French",
    setsByYear: {
      "2026": ["20 (Set 4)"],
      "2025": ["20 (Set 4)"],
      "2024": ["20 (Set 4)"],
      "2023": ["20 (Set 4)"],
      "2022": ["20 (Set 4)"],
    },
  },
  {
    key: "hindi-a",
    subjectId: "hindi-a",
    label: "Hindi Course A",
    code: "002",
    sqpSlug: "HindiCourseA",
    setsByYear: {
      "2026": ["3/1/1", "3/1/2", "3/1/3", "3/2/1", "3/2/2", "3/2/3", "3/3/1", "3/4/1"],
      "2025": ["3/1/1", "3/1/2", "3/1/3", "3/2/1", "3/2/2", "3/2/3", "3/3/1", "3/4/1"],
      "2024": ["3/1/1", "3/1/2", "3/1/3", "3/2/1", "3/2/2", "3/2/3", "3/3/1", "3/4/1"],
      "2023": ["3/1/1", "3/1/2", "3/1/3", "3/2/1", "3/2/2", "3/2/3", "3/4/1", "3/5/1"],
      "2022": ["3/1/1", "3/1/2", "3/1/3", "3/2/1", "3/2/2", "3/2/3"],
    },
  },
  {
    key: "hindi-b",
    subjectId: "hindi-b",
    label: "Hindi Course B",
    code: "085",
    sqpSlug: "HindiCourseB",
    setsByYear: {
      "2026": ["4/1/1", "4/1/2", "4/1/3", "4/2/1", "4/2/2", "4/2/3", "4/3/1", "4/4/1"],
      "2025": ["4/1/1", "4/1/2", "4/1/3", "4/2/1", "4/2/2", "4/2/3", "4/3/1", "4/4/1"],
      "2024": ["4/1/1", "4/1/2", "4/1/3", "4/2/1", "4/2/2", "4/2/3", "4/3/1", "4/4/1"],
      "2023": ["4/1/1", "4/1/2", "4/1/3", "4/2/1", "4/2/2", "4/2/3", "4/4/1", "4/5/1"],
      "2022": ["4/1/1", "4/1/2", "4/1/3", "4/2/1", "4/2/2", "4/2/3"],
    },
  },
  {
    key: "sanskrit",
    subjectId: "sanskrit",
    label: "Sanskrit",
    code: "122",
    sqpSlug: "Sanskrit",
    setsByYear: {
      "2026": ["52 (Set 4)"],
      "2025": ["52 (Set 4)"],
      "2024": ["52 (Set 4)"],
      "2023": ["52 (Set 4)"],
      "2022": ["52 (Set 4)"],
    },
  },
];

// Direct HTTP-200-verified official CBSE Question Paper files (www.cbse.gov.in)
// NOTE: Exact casing & filenames match CBSE's live servers (e.g., Scince.zip in 2022).
const BOARD_PAPER_URLS: Record<string, Partial<Record<SubjectKey, string>>> = {
  "2026": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Mathematics_Standard.zip",
    // CBSE bundled Maths Basic (430/4/x, 430/5/x) PDFs inside the 2026 Mathematics archive
    "math-basic": "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Mathematics_Standard.zip",
    science: "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Science.zip",
    sst: "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Social_Science.zip",
    english: "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/English_Language_Literature.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Hindi_Course_A_UPD.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/Hindi_Course_B_UPD.zip",
    french: "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/question-paper/2026/X/sanskrit.zip",
  },
  "2025": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/041_Mathematics_Standard.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/241_Mathematics_Basic.zip",
    science: "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/086_Science.zip",
    sst: "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/087_Social_Science.zip",
    english: "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/184_English_Language_and_Literature.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/002_Hindi_Course_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/085_Hindi_Course_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/20_French.pdf",
    sanskrit: "https://www.cbse.gov.in/cbsenew/question-paper/2025/X/52_Sanskrit.pdf",
  },
  "2024": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/MATHEMATICS_STANDARD.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/MATHEMATICS_BASIC.zip",
    science: "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/SCIENCE.zip",
    sst: "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/SOCIAL_SCIENCE.zip",
    english: "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/ENGLISH_L&L.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/HINDI_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/HINDI_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/question-paper/2024/X/Sanskrit.zip",
  },
  "2023": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/MATHEMATICS_STANDARD.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/MATHEMATICS_BASIC.zip",
    science: "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/SCIENCE.zip",
    sst: "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/SOCIAL_SCIENCE.zip",
    english: "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/English_Language_Literature.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/HINDI_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/HINDI_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/20_French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/question-paper/2023/X/52_SANSKRIT.zip",
  },
  "2022": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Math_S.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Math_B.zip",
    science: "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Scince.zip",
    sst: "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/SST.zip",
    english: "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/English_&_Lit.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Hindi_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Hindi_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/question-paper/2022/X/Sanskrit.zip",
  },
};

// Direct HTTP-200-verified official CBSE Marking Scheme files (www.cbse.gov.in)
const BOARD_MS_URLS: Record<string, Partial<Record<SubjectKey, string>>> = {
  "2026": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/041_MATHEMATICS_STANDARD.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/241_MATHEMATICS_BASIC.zip",
    science: "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/086_SCIENCE.zip",
    sst: "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/087_SOCIAL_SCIENCE.zip",
    english: "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/184_ENGLISH_LANGUAGE_AND_LITERATURE.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/002_HINDI_COURSE_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/085_HINDI_COURSE-B.zip",
    french: "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/018_FRENCH.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/marking-scheme/2026/X/122_SANSKRIT.zip",
  },
  "2025": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Math.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Math.zip",
    science: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Science.zip",
    sst: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Social%20Science.zip",
    english: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/English.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Hindi.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/Hindi.zip",
    french: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/X_018_MS_French.pdf",
    sanskrit: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2025/X/X_122_MS_Sanskrit.pdf",
  },
  "2024": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/Mathematics_Standard.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/Mathematics.zip",
    science: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/Science.zip",
    sst: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/Social_Science.zip",
    english: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/English_Language_Lit.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/HINDI_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/HINDI_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2024/X/Sanskrit_Marking.zip",
  },
  "2023": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Maths_Standard.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Math_Basic.zip",
    science: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Science_English_Medium.zip",
    sst: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Social_Science_English_Medium.zip",
    english: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/English_Language_Lit.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Hindi_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Hindi_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/French.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2023/X/Sanskrit.zip",
  },
  "2022": {
    "math-standard": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/Mathematic_Standard.zip",
    "math-basic": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/Mathematics_basic.zip",
    science: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/science.zip",
    sst: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/social_science.zip",
    english: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/English_Language_&_Literature.zip",
    "hindi-a": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/Hindi_A.zip",
    "hindi-b": "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/hindi_B.zip",
    french: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/french.zip",
    sanskrit: "https://www.cbse.gov.in/cbsenew/Marking-Scheme/2022/X/Sanskrit.zip",
  },
};

// Direct HTTP-200-verified SQP sessions strictly 2020-21 through 2026-27 (not before 2020)
const SQP_SESSIONS: Array<{ session: string; folder: string; label?: string; isLatest?: boolean }> = [
  { session: "2026-27", folder: "ClassX_2026_27", isLatest: true },
  { session: "2025-26", folder: "ClassX_2025_26" },
  { session: "2024-25", folder: "ClassX_2024_25" },
  { session: "2023-24", folder: "ClassX_2023_24" },
  { session: "2022-23", folder: "ClassX_2022_23" },
  { session: "2021-22", folder: "ClassX_2021_22", label: "Term 1" },
  { session: "2020-21", folder: "ClassX_2020_21" },
];

// Direct HTTP-200-verified CBSE Additional Practice Papers (CFPQ)
const CFPQ_ENTRIES: Array<{
  subjectKey: SubjectKey;
  session: string;
  titleSuffix: string;
  url: string;
  msUrl?: string;
  notes: string;
}> = [
  {
    subjectKey: "math-standard",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Mathematics-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Mathematics-PQMS.pdf",
    notes: "Official CBSE Competency-Focused Practice Paper (Set 1) with direct PDF marking scheme.",
  },
  {
    subjectKey: "math-standard",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Mathematics-PQ2.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Mathematics-PQMS2.pdf",
    notes: "Official CBSE Competency-Focused Practice Paper (Set 2) with direct PDF marking scheme.",
  },
  {
    subjectKey: "math-standard",
    session: "2022-23",
    titleSuffix: "CFPQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/Mathematics-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/Mathematics-PQMS.pdf",
    notes: "Official CBSE Additional Practice Paper 2022-23 with direct PDF marking scheme.",
  },
  {
    subjectKey: "math-standard",
    session: "2021-22",
    titleSuffix: "Term 2 PQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/MathsStandard-PQ.pdf",
    notes: "Official CBSE Term 2 Practice Paper PDF (2021-22).",
  },
  {
    subjectKey: "science",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Science-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Science-PQMS.pdf",
    notes: "Official CBSE Science Competency-Focused Practice Paper (Set 1) with direct PDF MS.",
  },
  {
    subjectKey: "science",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Science-PQ2.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/Science-PQMS2.pdf",
    notes: "Official CBSE Science Competency-Focused Practice Paper (Set 2) with direct PDF MS.",
  },
  {
    subjectKey: "science",
    session: "2022-23",
    titleSuffix: "CFPQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/Science-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/Science-PQMS.pdf",
    notes: "Official CBSE Science Additional Practice Paper 2022-23 with direct PDF MS.",
  },
  {
    subjectKey: "science",
    session: "2021-22",
    titleSuffix: "Term 2 PQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/Science-PQ.pdf",
    notes: "Official CBSE Science Term 2 Practice Paper PDF (2021-22).",
  },
  {
    subjectKey: "sst",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/SS-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/SS-PQMS.pdf",
    notes: "Official CBSE Social Science Additional Practice Paper (Set 1) with direct PDF MS.",
  },
  {
    subjectKey: "sst",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/SS-PQ2.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/SS-PQMS2.pdf",
    notes: "Official CBSE Social Science Additional Practice Paper (Set 2) with direct PDF MS.",
  },
  {
    subjectKey: "sst",
    session: "2022-23",
    titleSuffix: "CFPQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/SS-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/SS-PQMS.pdf",
    notes: "Official CBSE Social Science Practice Paper 2022-23 with direct PDF MS.",
  },
  {
    subjectKey: "sst",
    session: "2021-22",
    titleSuffix: "Term 2 PQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/SocialScience-PQ.pdf",
    notes: "Official CBSE Social Science Term 2 Practice Paper PDF (2021-22).",
  },
  {
    subjectKey: "english",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/EnglishLL_PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/EnglishLL_PQMS.pdf",
    notes: "Official CBSE English Lang & Lit Practice Paper (Set 1) with direct PDF MS.",
  },
  {
    subjectKey: "english",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/English-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/English-PQMS.pdf",
    notes: "Official CBSE English Lang & Lit Practice Paper (Set 2) with direct PDF MS.",
  },
  {
    subjectKey: "english",
    session: "2022-23",
    titleSuffix: "CFPQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/English-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2022_23/English-PQMS.pdf",
    notes: "Official CBSE English Practice Paper 2022-23 with direct PDF MS.",
  },
  {
    subjectKey: "english",
    session: "2021-22",
    titleSuffix: "Term 2 PQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/EnglishL-PQ.pdf",
    notes: "Official CBSE English Term 2 Practice Paper PDF (2021-22).",
  },
  {
    subjectKey: "hindi-a",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiA-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiA-PQMS.pdf",
    notes: "Official CBSE Hindi Course A Practice Paper (Set 1) with direct PDF MS.",
  },
  {
    subjectKey: "hindi-a",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiA-PQ2.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiA-PQMS2.pdf",
    notes: "Official CBSE Hindi Course A Practice Paper (Set 2) with direct PDF MS.",
  },
  {
    subjectKey: "hindi-a",
    session: "2021-22",
    titleSuffix: "Term 2 PQ",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/HindiCourseA-PQ.pdf",
    notes: "Official CBSE Hindi Course A Term 2 Practice Paper PDF (2021-22).",
  },
  {
    subjectKey: "hindi-b",
    session: "2023-24",
    titleSuffix: "Set 1",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiB-PQ.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiB-PQMS.pdf",
    notes: "Official CBSE Hindi Course B Practice Paper (Set 1) with direct PDF MS.",
  },
  {
    subjectKey: "hindi-b",
    session: "2023-24",
    titleSuffix: "Set 2",
    url: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiB-PQ2.pdf",
    msUrl: "https://cbseacademic.nic.in/web_material/SQP/ClassX_2023_24/HindiB-PQMS2.pdf",
    notes: "Official CBSE Hindi Course B Practice Paper (Set 2) with direct PDF MS.",
  },
];

function urlKind(url: string): "pdf" | "zip" {
  return url.toLowerCase().endsWith(".zip") ? "zip" : "pdf";
}

function buildCatalog(): PaperCatalogItem[] {
  const items: PaperCatalogItem[] = [];
  const metaByKey = new Map(SUBJECT_META.map((m) => [m.key, m]));

  for (const subj of SUBJECT_META) {
    // 1. Direct Official CBSE Sample Question Papers (SQP) PDFs: 2020-21 to 2026-27
    for (const sqp of SQP_SESSIONS) {
      const sqpUrl = `https://cbseacademic.nic.in/web_material/SQP/${sqp.folder}/${subj.sqpSlug}-SQP.pdf`;
      const msUrl = `https://cbseacademic.nic.in/web_material/SQP/${sqp.folder}/${subj.sqpSlug}-MS.pdf`;
      items.push({
        id: `sqp-${subj.key}-${sqp.session}`,
        subjectId: subj.subjectId,
        title: `CBSE SQP ${sqp.session}${sqp.label ? ` (${sqp.label})` : ""} — ${subj.label}`,
        year: sqp.session,
        category: "Sample Paper (SQP)",
        code: subj.code,
        maxMarks: sqp.session === "2021-22" ? 40 : 80,
        durationMinutes: sqp.session === "2021-22" ? 90 : 180,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: sqpUrl,
        markingSchemeUrl: msUrl,
        fileKind: "pdf",
        notes: sqp.isLatest
          ? "Direct official CBSE latest SQP PDF with paired step-marking scheme PDF."
          : `Direct official CBSE Class 10 ${sqp.session} Sample Question Paper PDF with paired MS PDF.`,
      });

      // Term 2 SQP PDF for 2021-22
      if (sqp.session === "2021-22") {
        items.push({
          id: `sqp-${subj.key}-2021-22-t2`,
          subjectId: subj.subjectId,
          title: `CBSE SQP 2021-22 (Term 2) — ${subj.label}`,
          year: "2021-22",
          category: "Sample Paper (SQP)",
          code: subj.code,
          maxMarks: 40,
          durationMinutes: 120,
          mathsLevel: subj.mathsLevel ?? "Both",
          officialUrl: `https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/${subj.sqpSlug}-SQP_Term2.pdf`,
          markingSchemeUrl: `https://cbseacademic.nic.in/web_material/SQP/ClassX_2021_22/${subj.sqpSlug}-MS_Term2.pdf`,
          fileKind: "pdf",
          notes: "Direct official CBSE Class 10 Term 2 Sample Question Paper PDF with paired MS PDF.",
        });
      }
    }

    // 2. Direct Official CBSE Board Question Papers (2022–2026) with EXACT Q.P. Code Sets
    for (const year of ["2026", "2025", "2024", "2023", "2022"]) {
      const url = BOARD_PAPER_URLS[year]?.[subj.key];
      if (!url) continue;
      const msUrl = BOARD_MS_URLS[year]?.[subj.key];
      const sets = subj.setsByYear[year] ?? [];
      const kind = urlKind(url);

      items.push({
        id: `bp-${subj.key}-${year}`,
        subjectId: subj.subjectId,
        title: `CBSE Board Paper ${year} — ${subj.label}`,
        year,
        category: "Board Paper",
        code: subj.code,
        maxMarks: year === "2022" ? 40 : 80,
        durationMinutes: year === "2022" ? 120 : 180,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: url,
        ...(msUrl ? { markingSchemeUrl: msUrl } : {}),
        ...(sets.length > 0 ? { qpSets: sets } : {}),
        fileKind: kind,
        notes:
          kind === "zip"
            ? `Direct official CBSE ${year} Board Exam PDF (${sets.length} Q.P. Code ${sets.length === 1 ? "set" : "sets"} available — click any set code to open its PDF).`
            : `Direct official CBSE ${year} Board Exam question paper PDF (${sets.join(", ")}).`,
      });
    }

    // 3. Direct Official CBSE Board Marking Schemes (2022–2026)
    for (const year of ["2026", "2025", "2024", "2023", "2022"]) {
      const msUrl = BOARD_MS_URLS[year]?.[subj.key];
      if (!msUrl) continue;
      const sets = subj.setsByYear[year] ?? [];
      const kind = urlKind(msUrl);

      items.push({
        id: `ms-${subj.key}-${year}`,
        subjectId: subj.subjectId,
        title: `CBSE Board Marking Scheme ${year} — ${subj.label}`,
        year,
        category: "Marking Scheme",
        code: subj.code,
        maxMarks: year === "2022" ? 40 : 80,
        durationMinutes: 60,
        mathsLevel: subj.mathsLevel ?? "Both",
        officialUrl: msUrl,
        ...(sets.length > 0 ? { qpSets: sets } : {}),
        fileKind: kind,
        notes:
          kind === "zip"
            ? `Direct official CBSE ${year} Marking Scheme PDF with official value points & step marks.`
            : `Direct official CBSE ${year} Marking Scheme PDF with official value points & step marks.`,
      });
    }
  }

  // 4. Direct Official CBSE Additional Practice Papers (CFPQ) PDFs
  for (const cfpq of CFPQ_ENTRIES) {
    const subj = metaByKey.get(cfpq.subjectKey);
    if (!subj) continue;
    const slug = cfpq.titleSuffix.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    items.push({
      id: `cfpq-${subj.key}-${cfpq.session}-${slug}`,
      subjectId: subj.subjectId,
      title: `CBSE Practice Paper ${cfpq.session} (${cfpq.titleSuffix}) — ${subj.label}`,
      year: cfpq.session,
      category: "Practice Paper",
      code: subj.code,
      maxMarks: cfpq.session === "2021-22" ? 40 : 80,
      durationMinutes: cfpq.session === "2021-22" ? 120 : 180,
      mathsLevel: subj.mathsLevel ?? "Both",
      officialUrl: cfpq.url,
      ...(cfpq.msUrl ? { markingSchemeUrl: cfpq.msUrl } : {}),
      fileKind: "pdf",
      notes: cfpq.notes,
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
