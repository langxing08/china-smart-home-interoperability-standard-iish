"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import { onceInSession, sendFunnelEvent } from "@/lib/funnel";

export type ClauseRecord = {
  name: string;
  fields: Record<string, string>;
  sourceUrl?: string;
};

type Row = {
  record: ClauseRecord;
  part: string;
  paid: boolean;
};

/** The free preview's length: 3 clause interpretations per browser, then the
 *  upgrade card shows at the result moment; the free allowance itself (which
 *  also covers the Part 4 Appendix A feature-set records) runs to 10, where
 *  the limit card shows. The free/paid split of the records is untouched. */
const FREE_PREVIEW_LIMIT = 3;
const FREE_ALLOWANCE_LIMIT = 10;
const READ_KEY = "shipsite_free_read";

function loadReadIds(): string[] {
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((item): item is string => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function saveReadIds(ids: string[]): void {
  try {
    window.localStorage.setItem(READ_KEY, JSON.stringify(ids.slice(-100)));
  } catch {
    // Storage closed: the preview counts this visit only, and never errors.
  }
}

function partLabel(standard: string): string {
  const m = standard.match(/^([^(]+)/);
  return (m?.[1] ?? standard).trim();
}

/** Plain numeric clauses (scope, general requirements, definitions) are the
 *  library's free layer; numbered signal/function clauses (IF-07, GM-02, …)
 *  are the paid layer. Deterministic from the record itself. */
function isPaid(record: ClauseRecord): boolean {
  return /[A-Za-z]-\d+/.test(record.fields["clause-number"] ?? "");
}

/** Query tokens: lowercase words, keeping clause ids (if-07, 7.2.1) whole. */
function tokenize(q: string): string[] {
  return q
    .toLowerCase()
    .split(/[^a-z0-9.-]+/)
    .filter((token) => token.length > 0);
}

/** Hits in the clause number and clause title weigh double, like the name. */
const DOUBLE_WEIGHT_KEYS = new Set(["clause-number", "clause-title"]);

/** Weighted tokens of one record: the name, clause number and clause title
 *  at weight 2, every other field at weight 1. */
function recordTokens(record: ClauseRecord): { token: string; weight: number }[] {
  const out: { token: string; weight: number }[] = [];
  const push = (text: string, weight: number) => {
    for (const token of tokenize(text)) out.push({ token, weight });
  };
  push(record.name, 2);
  for (const [key, value] of Object.entries(record.fields)) {
    push(value, DOUBLE_WEIGHT_KEYS.has(key) ? 2 : 1);
  }
  return out;
}

/** Best weight one query word earns in a record: whole word, or a prefix of
 *  a record token (from 3 characters so "gate" still reaches "gateway"). */
function wordHit(tokens: { token: string; weight: number }[], word: string): number {
  let best = 0;
  for (const { token, weight } of tokens) {
    if (weight <= best) continue;
    if (token === word || (word.length >= 3 && token.startsWith(word))) best = weight;
  }
  return best;
}

/** Direct score: one point per query word found, doubled for weighted fields. */
function scoreRecord(tokens: { token: string; weight: number }[], words: string[]): number {
  let score = 0;
  for (const word of words) score += wordHit(tokens, word);
  return score;
}

/** Stem fallback: strip a plural "s" and match record tokens by a prefix of
 *  at least 4 characters ("sensors" → "sensor" → "sensor…", "pairs" → "pair…"). */
function stemScore(tokens: { token: string; weight: number }[], words: string[]): number {
  let score = 0;
  for (const word of words) {
    const stem = word.length >= 5 ? word.replace(/s$/, "") : word;
    if (stem.length < 4) continue;
    for (const { token, weight } of tokens) {
      if (token.startsWith(stem)) {
        score += weight;
        break;
      }
    }
  }
  return score;
}

type ScoredRecord = { record: ClauseRecord; score: number };

/** Keep the hits above zero, strongest first; equal scores keep library order
 *  (Array#sort is stable). */
function rank(scores: ScoredRecord[]): ClauseRecord[] {
  return scores
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ record }) => record);
}

/** Ranked search so a multi-word or paraphrased query still answers with the
 *  library's relevant clauses: (a) records containing every query word whole
 *  or as a prefix first; (b) else records scored by how many query words they
 *  contain (weighted: name/clause number/clause title count double); (c) else
 *  a token-stem fallback (plural "s" stripped, prefixes of ≥4 chars). Only a
 *  literal zero overlap across all three reaches the empty state. */
function rankedMatches(records: ClauseRecord[], q: string): ClauseRecord[] {
  const words = tokenize(q);
  if (!words.length) return [];
  const scored = records.map((record) => {
    const tokens = recordTokens(record);
    return { record, tokens, score: scoreRecord(tokens, words) };
  });
  const full = scored.filter(({ tokens }) => words.every((word) => wordHit(tokens, word) > 0));
  if (full.length) return rank(full);
  const partial = rank(scored);
  if (partial.length) return partial;
  return rank(scored.map(({ record, tokens }) => ({ record, score: stemScore(tokens, words) })));
}

/** Example chips: shown under "More options" and reused by the empty state so
 *  a visitor can retry immediately. */
const EXAMPLE_CHIPS = ["IF-07", "gateway", "security", "thing model", "sensitive data"];

export function ClauseFinder({ records, strings }: { records: ClauseRecord[]; strings: UiStrings }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [hint, setHint] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // The free-preview counter lives in localStorage; loaded after mount so the
  // server render and the first client render agree.
  useEffect(() => {
    setReadIds(loadReadIds());
  }, []);

  const rows: Row[] = useMemo(() => {
    if (!submitted) return [];
    const q = submitted.toLowerCase().trim();
    return rankedMatches(records, q)
      .slice(0, 30)
      .map((record) => ({ record, part: partLabel(record.fields.part ?? record.fields.standard ?? ""), paid: isPaid(record) }));
  }, [records, submitted]);

  // The idle screen's three starters: real free records from the library, one
  // click each away from a run search (the tool is the first screen's subject,
  // so it shows something a visitor can act on before typing).
  const starters = useMemo(
    () =>
      records
        .filter((record) => !isPaid(record) && (record.fields["clause-title"] ?? "").length >= 20)
        .slice(0, 3),
    [records],
  );

  const showResults = submitted !== null && !searching && rows.length > 0;
  const previewExhausted = readIds.length >= FREE_PREVIEW_LIMIT;
  const allowanceReached = readIds.length >= FREE_ALLOWANCE_LIMIT;
  const showResultCard = showResults && previewExhausted;
  const showLimitCard = showResults && allowanceReached;

  // Count the free-preview clauses this search put in front of the visitor
  // (each distinct free record once, whatever search surfaced it).
  useEffect(() => {
    if (!showResults) return;
    const fresh = rows.filter((row) => !row.paid && !readIds.includes(row.record.name)).map((row) => row.record.name);
    if (!fresh.length) return;
    const next = [...readIds, ...fresh];
    setReadIds(next);
    saveReadIds(next);
  }, [rows, readIds, showResults]);

  // Selling funnel (selling-funnel.v1): when the third free preview clause has
  // been read and the upgrade card shows, the paywall_shown event fires; when
  // the free allowance runs out, the limit moment fires its own paywall_shown.
  // (task_start/task_complete fire where they happen, on the search itself.)
  useEffect(() => {
    // At the limit moment the limit card replaces the upgrade card, so the
    // result moment only fires while the upgrade card is the one on show.
    if (!showResultCard || showLimitCard || !onceInSession("paywall_result")) return;
    sendFunnelEvent("paywall_shown", { moment: "result", offer: "pro" });
  }, [showResultCard, showLimitCard]);

  useEffect(() => {
    if (!showLimitCard || !onceInSession("paywall_limit")) return;
    sendFunnelEvent("paywall_shown", { moment: "limit", offer: "pro" });
  }, [showLimitCard]);

  // task_complete (owner-accounts.md "Events"): the search finished and its
  // result — a result list or a measured empty state — is on screen. Sent at
  // the moment it happens, once per finished search, with the site's one
  // helper; the kit defers to this report.
  useEffect(() => {
    if (submitted === null || searching) return;
    sendFunnelEvent("task_complete", { tool: "clause-finder", results: rows.length });
  }, [submitted, searching]);

  // Real proof for the pricing page (owner, 2026-12): every submitted search
  // that comes back with results is one real result, recorded as a
  // clause_search event so the past-7-day count is this site's own event
  // log, never a claim. Once per tab per query, so re-running the same
  // search does not inflate the count.
  useEffect(() => {
    if (!showResults || !onceInSession(`clause_search:${submitted}`)) return;
    sendFunnelEvent("clause_search", { tool: "clause-finder", results: rows.length });
  }, [showResults, submitted, rows]);

  function runSearch(q: string) {
    if (timer.current) clearTimeout(timer.current);
    // task_start (owner-accounts.md "Events"): every non-empty submit is the
    // visitor starting the tool, whether or not results come back — a 0-result
    // submit is still a visitor using the tool. Sent at the moment it happens
    // with the site's one helper; the kit defers to this report.
    sendFunnelEvent("task_start", { tool: "clause-finder", query: q.slice(0, 120) });
    setSearching(true);
    timer.current = setTimeout(() => {
      setSubmitted(q);
      setSearching(false);
    }, 350);
  }

  function search(event: React.FormEvent) {
    event.preventDefault();
    const q = query.trim();
    if (!q) {
      setSubmitted("");
      setHint(true);
      return;
    }
    setHint(false);
    runSearch(q);
  }

  function tryExample(q: string) {
    setQuery(q);
    setHint(false);
    runSearch(q);
  }

  return (
    <div className="tool" id="clause-finder" data-tool="clause-finder" data-capability="clause-finder" data-operation="search" data-tool-output={rows.length ? "results" : searching ? "searching" : submitted ? "empty" : "idle"} data-state={searching ? "working" : submitted ? "success" : "idle"}>
      <form className="tool__search" role="search" onSubmit={search}>
        <div className="tool__field">
          <label htmlFor="finder-input" className="visually-hidden" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {strings.finder.label}
          </label>
          <input
            id="finder-input"
            className="tool__input"
            data-tool-input="query"
            type="search"
            name="query"
            placeholder={strings.finder.placeholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
        </div>
        <button className="btn" type="submit" data-jtbd-action>
          {searching ? strings.finder.searching : strings.finder.submit}
        </button>
      </form>
      <details className="tool__more">
        <summary>{strings.finder.moreOptions}</summary>
        <div className="tool__hint">
          <span>{strings.finder.tryExample}</span>{" "}
          {EXAMPLE_CHIPS.map((q) => (
            <button
              key={q}
              type="button"
              className="chip chip--link"
              data-shipsite-example
              aria-label={`${strings.finder.tryExample} ${q}`}
              onClick={() => tryExample(q)}
            >
              {q}
            </button>
          ))}
        </div>
        <p className="small" data-shipsite-example-credit>
          {strings.finder.exampleCredit}
        </p>
      </details>
      {hint && <p className="tool__hint" role="status">{strings.finder.needQuery}</p>}
      <p id="finder-status" className="tool__status" role="status" aria-live="polite" data-tool-output="status">
        {searching ? strings.finder.searching : submitted ? (rows.length === 1 ? strings.finder.resultsOne : strings.finder.resultsMany.replace("{n}", String(rows.length))) : strings.finder.idleCoverage.replace("{n}", String(records.length))}
      </p>
      {!submitted && !searching && starters.length ? (
        <div className="tool__idle">
          <p className="small">{strings.finder.idleListTitle}</p>
          <ul className="tool__idle-list">
            {starters.map((record) => (
              <li key={record.name}>
                <button
                  type="button"
                  className="result-jump"
                  onClick={() => tryExample(record.fields["clause-number"] ?? record.name)}
                >
                  <span className="chip chip--seal">{record.fields.part ?? record.fields.standard ?? ""}</span>
                  <span className="result-jump__title">{record.fields["clause-title"] ?? record.name}</span>
                  <span className="chip">{strings.finder.free}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {rows.length ? (
        <ol className="tool__results" id="finder-results" data-tool-output="results">
          {rows.map(({ record, part, paid }, i) => (
            <li className="result-row" key={`${record.name}-${i}`}>
              <div className="result-row__head">
                <span className="chip chip--seal">{record.fields["clause-number"] ?? ""}</span>
                <span className="result-row__title">{record.fields["clause-title"] ?? record.name}</span>
                <span className="chip">{part}</span>
                <span className={`chip ${paid ? "chip--gold" : "chip"}`}>{paid ? strings.finder.paid : strings.finder.free}</span>
              </div>
              {record.fields.describes || record.fields.specifies ? (
                <p className="result-row__body">{record.fields.describes ?? record.fields.specifies}</p>
              ) : null}
              {record.fields["general-requirements"] || record.fields.subclauses ? (
                <p className="result-row__body">{record.fields["general-requirements"] ?? record.fields.subclauses}</p>
              ) : null}
              <p className="small">
                {record.sourceUrl ? (
                  <>
                    <a
                      className="quiet-link"
                      href={record.sourceUrl}
                      rel="noopener"
                      onClick={() => sendFunnelEvent("interpretation_opened", { tool: "clause-finder", clause: record.fields["clause-number"] ?? record.name })}
                    >{strings.finder.source}</a>
                    {" · "}
                  </>
                ) : null}
                {strings.finder.draftNote}
              </p>
            </li>
          ))}
        </ol>
      ) : submitted && !searching ? (
        <div className="tool__empty" role="status" data-tool-output="empty">
          <p>{strings.finder.empty.replace("{q}", submitted)}</p>
          <div className="tool__hint">
            <span>{strings.finder.retryWith}</span>{" "}
            {EXAMPLE_CHIPS.slice(0, 3).map((q) => (
              <button
                key={q}
                type="button"
                className="chip chip--link"
                data-shipsite-example
                aria-label={`${strings.finder.tryExample} ${q}`}
                onClick={() => tryExample(q)}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {showLimitCard ? (
        <aside className="paywall-card" data-shipsite-paywall data-shipsite-moment="limit" data-shipsite-offer="team" data-shipsite-variant="a">
          <p className="paywall-card__title">{strings.finder.limitTitle}</p>
          <p className="paywall-card__body">{strings.finder.limitBody.replace("{n}", String(FREE_ALLOWANCE_LIMIT))}</p>
          <a className="btn" href="/api/pay/checkout?plan=team" data-shipsite-checkout data-product="team" data-shipsite-cta data-shipsite-moment="limit" data-shipsite-offer="team" data-shipsite-variant="a">{strings.finder.limitCta}</a>
          <p className="small paywall-card__note">{strings.finder.comingSoonNote}</p>
        </aside>
      ) : showResultCard ? (
        <aside className="paywall-card" data-shipsite-paywall data-shipsite-moment="result" data-shipsite-offer="team" data-shipsite-variant="a">
          <p className="paywall-card__title">{strings.finder.paywallTitle}</p>
          <p className="paywall-card__body">{strings.finder.paywallBody.replace("{n}", String(FREE_PREVIEW_LIMIT))}</p>
          <a className="btn" href="/api/pay/checkout?plan=team" data-shipsite-checkout data-product="team" data-shipsite-cta data-shipsite-moment="result" data-shipsite-offer="team" data-shipsite-variant="a">{strings.finder.paywallCta}</a>
          <p className="small paywall-card__note">{strings.finder.comingSoonNote}</p>
        </aside>
      ) : null}
    </div>
  );
}
