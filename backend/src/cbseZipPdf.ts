import zlib from "node:zlib";
import { CBSE_PAPERS_CATALOG, type PaperCatalogItem } from "./papersCatalog.js";

interface ZipEntry {
  name: string;
  method: number;
  compSize: number;
  uncompSize: number;
  localHeaderOffset: number;
}

const CD_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_PDF_BYTES = 4_300_000; // Safely under Vercel's 4.5 MB serverless response limit
const TAIL_FETCH_BYTES = 65_536;

const cdCache = new Map<string, { entries: ZipEntry[]; expiresAt: number }>();

function safePdfFilename(raw: string): string {
  const base = raw.split("/").pop() || "cbse-paper.pdf";
  const cleaned = base.replace(/[^a-zA-Z0-9._\-() ]+/g, "_").trim();
  if (!cleaned) return "cbse-paper.pdf";
  return cleaned.toLowerCase().endsWith(".pdf") ? cleaned : `${cleaned}.pdf`;
}

async function fetchRange(url: string, start: number, end: number): Promise<Buffer> {
  const res = await fetch(url, {
    headers: { Range: `bytes=${start}-${end}` },
    signal: AbortSignal.timeout(12_000),
  });
  if (res.status !== 206 && res.status !== 200) {
    throw new Error(`Range request failed with HTTP ${res.status}`);
  }
  const arr = await res.arrayBuffer();
  return Buffer.from(arr);
}

function parseCentralDirectory(buf: Buffer, baseOffset: number, cdOffset: number, cdCount: number): ZipEntry[] {
  const entries: ZipEntry[] = [];
  let pos = cdOffset - baseOffset;
  for (let i = 0; i < cdCount; i += 1) {
    if (pos + 46 > buf.length) break;
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const nameEnd = pos + 46 + nameLen;
    if (nameEnd > buf.length) break;
    const name = buf.subarray(pos + 46, nameEnd).toString("utf8");
    if (name.toLowerCase().endsWith(".pdf") && uncompSize > 100 && !name.includes("__MACOSX")) {
      entries.push({ name, method, compSize, uncompSize, localHeaderOffset });
    }
    pos = nameEnd + extraLen + commentLen;
  }
  return entries;
}

export async function listPdfEntriesInRemoteZip(url: string): Promise<ZipEntry[]> {
  const cached = cdCache.get(url);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.entries;
  }

  const head = await fetch(url, {
    method: "HEAD",
    signal: AbortSignal.timeout(10_000),
  });
  if (!head.ok) {
    throw new Error(`HEAD failed with HTTP ${head.status}`);
  }
  const totalLen = Number(head.headers.get("content-length") || 0);
  if (!totalLen || totalLen < 22) {
    throw new Error("Remote archive missing valid Content-Length");
  }

  const tailStart = Math.max(0, totalLen - TAIL_FETCH_BYTES);
  const tailBuf = await fetchRange(url, tailStart, totalLen - 1);

  let eocdPos = -1;
  for (let i = tailBuf.length - 22; i >= 0; i -= 1) {
    if (tailBuf.readUInt32LE(i) === 0x06054b50) {
      eocdPos = i;
      break;
    }
  }
  if (eocdPos < 0) {
    throw new Error("ZIP end-of-central-directory record not found");
  }

  const cdCount = tailBuf.readUInt16LE(eocdPos + 10);
  const cdSize = tailBuf.readUInt32LE(eocdPos + 12);
  const cdOffset = tailBuf.readUInt32LE(eocdPos + 16);

  let entries: ZipEntry[];
  if (cdOffset >= tailStart && cdOffset + cdSize <= totalLen) {
    entries = parseCentralDirectory(tailBuf, tailStart, cdOffset, cdCount);
  } else {
    const cdBuf = await fetchRange(url, cdOffset, Math.min(totalLen - 1, cdOffset + cdSize - 1));
    entries = parseCentralDirectory(cdBuf, cdOffset, cdOffset, cdCount);
  }

  cdCache.set(url, { entries, expiresAt: Date.now() + CD_CACHE_TTL_MS });
  return entries;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function pickBestPdfEntry(
  entries: ZipEntry[],
  paper: PaperCatalogItem,
  requestedSet?: string,
): ZipEntry | null {
  if (entries.length === 0) return null;

  // Prefer entries that fit safely under the Vercel 4.5 MB response cap
  const sizeSafe = entries.filter((e) => e.uncompSize > 0 && e.uncompSize <= MAX_PDF_BYTES);
  const pool = sizeSafe.length > 0 ? sizeSafe : entries;

  // Filter Maths Standard vs Basic when CBSE bundles both inside the same ZIP
  let subjectPool = pool;
  if (paper.subjectId === "math" && paper.mathsLevel === "Basic") {
    const basicMatches = pool.filter((e) => {
      const n = e.name.toLowerCase();
      return n.includes("430") || n.includes("basic");
    });
    if (basicMatches.length > 0) subjectPool = basicMatches;
  } else if (paper.subjectId === "math" && paper.mathsLevel === "Standard") {
    const stdMatches = pool.filter((e) => {
      const n = e.name.toLowerCase();
      return !n.includes("430") && !n.includes("basic");
    });
    if (stdMatches.length > 0) subjectPool = stdMatches;
  }

  // Prefer English-medium paper versions when Hindi/English duplicates exist
  const englishPreferred = subjectPool.filter((e) => {
    const n = e.name.toLowerCase();
    return !n.includes("hindi") && !n.includes("(b)") && !n.includes("_b_");
  });
  const finalPool = englishPreferred.length > 0 ? englishPreferred : subjectPool;

  if (requestedSet) {
    const reqNorm = normalizeToken(requestedSet);
    const reqDashed = requestedSet.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const exactMatch = finalPool.find((e) => {
      const base = e.name.split("/").pop() || e.name;
      const baseNorm = normalizeToken(base);
      const baseDashed = base.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      return (
        baseDashed.includes(reqDashed) ||
        baseNorm.includes(reqNorm)
      );
    });
    if (exactMatch) return exactMatch;

    // Try full subjectPool in case the requested set is marked differently
    const broadMatch = subjectPool.find((e) => {
      const base = e.name.split("/").pop() || e.name;
      return normalizeToken(base).includes(reqNorm);
    });
    if (broadMatch) return broadMatch;
  }

  // Prefer clean main set (e.g., "-1-" or "_1_" or "set 1") when no specific set requested
  const set1 = finalPool.find((e) => /([_\-/ ])1([_\-/ .p]|$)/i.test(e.name.split("/").pop() || ""));
  return set1 ?? finalPool[0];
}

export async function extractPdfFromRemoteZip(
  url: string,
  paper: PaperCatalogItem,
  requestedSet?: string,
): Promise<{ buffer: Buffer; filename: string } | null> {
  const entries = await listPdfEntriesInRemoteZip(url);
  const chosen = pickBestPdfEntry(entries, paper, requestedSet);
  if (!chosen || chosen.uncompSize > MAX_PDF_BYTES) {
    return null;
  }

  // Read 30-byte local file header to compute exact compressed data offset
  const lh = await fetchRange(url, chosen.localHeaderOffset, chosen.localHeaderOffset + 29);
  if (lh.length < 30 || lh.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("Invalid ZIP local file header");
  }
  const nameLen = lh.readUInt16LE(26);
  const extraLen = lh.readUInt16LE(28);
  const dataStart = chosen.localHeaderOffset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + chosen.compSize - 1;

  const compressed = await fetchRange(url, dataStart, dataEnd);
  let raw: Buffer;
  if (chosen.method === 0) {
    raw = compressed;
  } else if (chosen.method === 8) {
    raw = zlib.inflateRawSync(compressed);
  } else {
    throw new Error(`Unsupported ZIP compression method ${chosen.method}`);
  }

  // Sanity check: confirm extracted bytes are a real PDF document
  if (raw.length < 5 || raw.subarray(0, 4).toString("ascii") !== "%PDF") {
    throw new Error("Extracted entry is not a valid PDF document");
  }

  return {
    buffer: raw,
    filename: safePdfFilename(chosen.name),
  };
}

export function findCatalogPaperById(paperId: string): PaperCatalogItem | undefined {
  return CBSE_PAPERS_CATALOG.find((p) => p.id === paperId);
}
