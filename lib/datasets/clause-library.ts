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
      const clauseText = `${r.clause} ${r.clauseId}`.toLowerCase();
      const headText = `${r.title} ${r.chapter} ${r.tags.join(" ")}`.toLowerCase();
      const bodyText = `${r.partLabel} ${r.excerptZh} ${r.interpretationEn}`.toLowerCase();
      const allText = `${clauseText} ${headText} ${bodyText}`;
      const hits = terms.filter((t) => allText.includes(t)).length;
      // A term found in the clause number, title or tags outweighs a term
      // found only in the prose, so a tag query ("binding") ranks the clause
      // tagged with it over one that merely mentions the word in a body.
      const score =
        terms.reduce(
          (s, t) =>
            s +
            (clauseText.includes(t) ? 4 : 0) +
            (headText.includes(t) ? 3 : 0) +
            (bodyText.includes(t) ? 1 : 0),
          0,
        ) || hits;
      return { r, hits, score, exact: r.clause.toLowerCase() === q || r.clauseId.toLowerCase() === q };
    })
    .filter((m) => m.hits === terms.length || m.exact)
    .sort((a, b) => Number(b.exact) - Number(a.exact) || b.score - a.score)
    .slice(0, limit)
    .map((m) => m.r);
}
