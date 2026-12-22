import type { PaperItem } from "@/types";

export function getDirectPaperPdfUrl(
  paper: Pick<PaperItem, "id" | "officialUrl" | "fileKind">,
  setCode?: string,
): string {
  const isZip =
    paper.fileKind === "zip" || paper.officialUrl.toLowerCase().endsWith(".zip");
  if (!isZip) {
    return paper.officialUrl;
  }
  const params = new URLSearchParams({
    paperId: paper.id,
    kind: "qp",
  });
  if (setCode) {
    params.set("set", setCode);
  }
  return `/api/v1/papers/pdf?${params.toString()}`;
}

export function getDirectMsPdfUrl(
  paper: Pick<PaperItem, "id" | "category" | "officialUrl" | "markingSchemeUrl">,
  setCode?: string,
): string | null {
  const target =
    paper.markingSchemeUrl ??
    (paper.category === "Marking Scheme" ? paper.officialUrl : undefined);
  if (!target) return null;
  if (!target.toLowerCase().endsWith(".zip")) {
    return target;
  }
  const params = new URLSearchParams({
    paperId: paper.id,
    kind: "ms",
  });
  if (setCode) {
    params.set("set", setCode);
  }
  return `/api/v1/papers/pdf?${params.toString()}`;
}
