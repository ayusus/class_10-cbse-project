import rawCatalog from "./catalog.json" with { type: "json" };

export type Chapter = {
  id: string;
  name: string;
  highYield: boolean;
  deletedNote?: string;
};

export type Unit = {
  unit: string;
  marks: number;
  chapters: Chapter[];
};

export type Subject = {
  id: string;
  name: string;
  code: string;
  theoryMarks: number;
  internalMarks: number;
  units: Unit[];
};

export type Catalog = {
  subjects: Subject[];
  compulsory: string[];
  languages: string[];
};

export const catalog = rawCatalog as Catalog;

const subjectMap = new Map(catalog.subjects.map((subject) => [subject.id, subject]));
const chapterMap = new Map(
  catalog.subjects.flatMap((subject) =>
    subject.units.flatMap((unit) =>
      unit.chapters.map((chapter) => [
        chapter.id,
        { ...chapter, subjectId: subject.id, unit: unit.unit, unitMarks: unit.marks },
      ] as const),
    ),
  ),
);

export function getSubject(subjectId: string): Subject | undefined {
  return subjectMap.get(subjectId);
}

export function getChapter(chapterId: string) {
  return chapterMap.get(chapterId);
}

export function getSelectedSubjectIds(language: string): string[] {
  if (!catalog.languages.includes(language)) {
    throw new Error(`Unsupported second language: ${language}`);
  }
  return [...catalog.compulsory, language];
}

export function getSubjectUnits(subjectId: string): Unit[] {
  return getSubject(subjectId)?.units ?? [];
}
