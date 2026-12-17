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
  /** True when no record matched every search word: these are the closest
   *  records, shown so every run ends with something (orq_r1ngdu306g). */
  fallback: boolean;
};

/** The free preview's length: 3 clause interpretations per browser, then the
 *  upgrade card shows at the result moment; the free allowance itself (which
 *  also covers the Part 4 Appendix A feature-set records) runs to 10, where
 *  the limit card shows. The free/paid split of the records is untouched. */
const FREE_PREVIEW_LIMIT = 3;
const FREE_ALLOWANCE_LIMIT = 10;
const READ_KEY = "shipsite_free_read";

/** The starter searches: real library terms, reused by the idle list and by
 *  the empty state's retry row (orq_r1ngdu306g: a run that finds nothing says
 *  why and offers the retry right there). */
const EXAMPLE_TERMS = ["IF-07", "gateway", "security", "thing model", "sensitive data"];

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

/** Word matching that always lands somewhere: tokens are scored (exact, then
 *  prefix, then whole-word prefix, then domain synonym, then substring) so a
 *  search that no record matches exactly still returns the closest records
 *  (orq_r1ngdu306g: every run ends with a result, never a bare empty state). */
const SYNONYMS: Record<string, string[]> = {
  wifi: ["wlan", "wireless", "wi-fi"],
  wlan: ["wifi", "wireless", "wi-fi"],
  wireless: ["wifi", "wlan"],
  "wi-fi": ["wifi", "wlan", "wireless"],
  lamp: ["lighting", "light"],
  lighting: ["lamp", "light"],
  hub: ["gateway", "bridge"],
  gateway: ["hub", "bridge"],
  bridge: ["gateway", "hub"],
  camera: ["ipc", "video"],
  ipc: ["camera", "video"],
  lock: ["door", "doorlock"],
  door: ["lock"],
  security: ["sensitive", "privacy"],
  privacy: ["security", "sensitive"],
};

function tokenScore(word: string, haystack: string, words: string[]): number {
  if (haystack.includes(word)) return 4;
  if (words.some((w) => w.startsWith(word))) return 3;
  const alts = SYNONYMS[word] ?? [];
  if (alts.some((alt) => haystack.includes(alt))) return 2.5;
  if (words.some((w) => word.length >= 4 && w.startsWith(word.slice(0, 4)))) return 2;
  if (word.length >= 4 && haystack.includes(word.slice(0, 4))) return 1.5;
  return 0;
}

function matchRows(records: ClauseRecord[], q: string): Row[] {
  // Lower-cased once here: the haystacks are lower-case, and a literal clause
  // number typed as printed ("IF-07") must hit its record exactly.
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  const scored = records.map((record) => {
    const haystack = [record.name, ...Object.values(record.fields)].join(" ").toLowerCase();
    const words = haystack.split(/[^a-z0-9-]+/).filter(Boolean);
    let score = 0;
    let matched = 0;
    for (const token of tokens) {
      const s = tokenScore(token, haystack, words);
      if (s > 0) matched += 1;
      score += s;
    }
    return { record, score, matched, full: matched === tokens.length };
  });
  const full = scored.filter((s) => s.full).sort((a, b) => b.score - a.score).slice(0, 30);
  const pool = full.length
    ? full
    : scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 5);
  return pool.map((s) => ({
    record: s.record,
    part: partLabel(s.record.fields.part ?? s.record.fields.standard ?? ""),
    paid: isPaid(s.record),
    fallback: !full.length,
  }));
}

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

  const rows: Row[] = useMemo(() => (submitted ? matchRows(records, submitted) : []), [records, submitted]);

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
          {EXAMPLE_TERMS.map((q) => (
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
        {searching ? strings.finder.searching : submitted ? (rows.length === 0 ? strings.finder.resultsMany.replace("{n}", "0") : rows.every((row) => row.fallback) ? `${strings.finder.resultsMany.replace("{n}", String(rows.length))} ${strings.finder.partialNote}` : rows.length === 1 ? strings.finder.resultsOne : strings.finder.resultsMany.replace("{n}", String(rows.length))) : strings.finder.idleCoverage.replace("{n}", String(records.length))}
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
        <div data-tool-output="empty">
          <p className="tool__empty" role="status">{strings.finder.empty}</p>
          <div className="tool__hint">
            <span>{strings.finder.tryExample}</span>{" "}
            {EXAMPLE_TERMS.map((q) => (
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
        <aside className="paywall-card" data-shipsite-paywall data-shipsite-moment="limit" data-shipsite-offer="pro" data-shipsite-variant="a">
          <p className="paywall-card__title">{strings.finder.limitTitle}</p>
          <p className="paywall-card__body">{strings.finder.limitBody.replace("{n}", String(FREE_ALLOWANCE_LIMIT))}</p>
          <a className="btn paywall-cta" href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro" data-shipsite-cta data-shipsite-moment="limit" data-shipsite-offer="pro" data-shipsite-variant="a">{strings.finder.limitCta}</a>
          <p className="small paywall-card__note">{strings.finder.paywallNote}</p>
        </aside>
      ) : showResultCard ? (
        <aside className="paywall-card" data-shipsite-paywall data-shipsite-moment="result" data-shipsite-offer="pro" data-shipsite-variant="a">
          <p className="paywall-card__title">{strings.finder.paywallTitle}</p>
          <p className="paywall-card__body">{strings.finder.paywallBody.replace("{n}", String(FREE_PREVIEW_LIMIT))}</p>
          <a className="btn paywall-cta" href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro" data-shipsite-cta data-shipsite-moment="result" data-shipsite-offer="pro" data-shipsite-variant="a">{strings.finder.paywallCta}</a>
          <p className="small paywall-card__note">{strings.finder.paywallNote}</p>
        </aside>
      ) : null}
    </div>
  );
}
