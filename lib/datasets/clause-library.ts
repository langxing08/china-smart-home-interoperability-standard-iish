// The IISH clause library dataset. The JSON holds the records; this module
// gives them types for the lookup tool.
import raw from "./clause-library.json";

export type ClauseRecord = {
  recordKey: string;
  clauseId: string;
  clause: string;
  chapter: string;
  title: string;
  part: string;
  partLabel: string;
  status: "draft" | "published";
  collection: "draft" | "published";
  tags: string[];
  excerptZh: string;
  interpretationEn: string;
  checkedDate?: string;
};

export type ClauseDataset = {
  collection: string;
  observedAt: string;
  recordCount: number;
  records: ClauseRecord[];
};

export const data = raw as unknown as ClauseDataset;
export default data;

export function searchClauses(
  query: string,
  collection: "all" | "draft" | "published",
  limit = 8,
): ClauseRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const terms = q.split(/\s+/).filter(Boolean);
  return data.records
    .filter((r) => (collection === "all" ? true : r.collection === collection))
    .map((r) => {
      const haystack = [
        r.clause,
        r.clauseId,
        r.title,
        r.chapter,
        r.partLabel,
        r.excerptZh,
        r.interpretationEn,
        r.tags.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      const hits = terms.filter((t) => haystack.includes(t)).length;
      return { r, hits, exact: r.clause.toLowerCase() === q || r.clauseId.toLowerCase() === q };
    })
    .filter((m) => m.hits === terms.length || m.exact)
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.hits - a.hits)
    .slice(0, limit)
    .map((m) => m.r);
}
