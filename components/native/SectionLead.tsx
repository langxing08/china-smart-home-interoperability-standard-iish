import { type ReactNode } from "react";
import { inline } from "@/components/Layout";

/**
 * Chromium balances a wrapped block only up to six lines; a longer lead keeps
 * a stub last line (measured on the built site at 1440px). About 95 characters
 * fill a line at the kit's 880px lead measure, so a lead past ~600 characters
 * is split at the sentence boundary nearest the middle and each half balances
 * on its own — same words, even line lengths, no stub line.
 */
const LEAD_BALANCE_LIMIT = 600;

const SENTENCE_END = /[.!?]+["')\]]*\s+/g;
const ABBREVIATION = /(?:^|[\s(\u201c"'])(?:e\.g|i\.e|etc|vs|approx|cf|No|Fig|Ch|Dr|Mr|Mrs|Ms|St)\.$/i;

function sentenceCut(text: string): number {
  const target = text.length / 2;
  let best = -1;
  let bestDistance = Infinity;
  for (const match of text.matchAll(SENTENCE_END)) {
    const cut = match.index + match[0].length;
    if (ABBREVIATION.test(text.slice(0, cut).trimEnd())) continue;
    const distance = Math.abs(cut - target);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = cut;
    }
  }
  return best;
}

function leadChunks(text: string): string[] {
  if (text.length <= LEAD_BALANCE_LIMIT) return [text];
  const cut = sentenceCut(text);
  if (cut <= 0) return [text];
  const head = text.slice(0, cut).trimEnd();
  const tail = text.slice(cut).trimStart();
  return [...leadChunks(head), ...leadChunks(tail)];
}

/** The section lead as the kit's Section slot takes it: unchanged when it
 *  balances whole, otherwise its sentences as balanced blocks (spans stay
 *  phrasing content inside the slot's one <p>, and each half keeps its
 *  markdown links live through the kit's inline()). */
export function leadParts(text: ReactNode): ReactNode {
  if (typeof text !== "string") return text;
  const chunks = leadChunks(text);
  if (chunks.length === 1) return text;
  return chunks.map((chunk, index) => (
    <span key={index} style={{ display: "block" }}>{inline(chunk)}</span>
  ));
}
