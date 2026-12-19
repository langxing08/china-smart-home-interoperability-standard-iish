"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import { onceInSession, sendFunnelEvent } from "@/lib/funnel";
import { LimitCard, OfferCard } from "@/components/Paywall";
import { useAccount } from "@/components/AccountArea";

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
// Dataset titles carry their clause number ("IF-01 · Session management and
// reconnection"); the row already shows the number in its seal chip, so the
// leading copy is stripped rather than read twice.
function displayTitle(record: {
  fields?: Record<string, string | undefined> | undefined;
  name: string;
}): string {
  const raw = record.fields?.["clause-title"] ?? record.name;
  const num = record.fields?.["clause-number"];
  if (num && raw.startsWith(num)) {
    return raw.slice(num.length).replace(/^[·:.\s]+/, "").trim() || raw;
  }
  return raw;
}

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

function matches(record: ClauseRecord, q: string): boolean {
  const haystack = [record.name, ...Object.values(record.fields)].join(" ").toLowerCase();
  return q.split(/\s+/).every((word) => haystack.includes(word));
}

/** A pasted document (the finder's real long input) is read, not searched as a
 *  phrase: no clause contains every word of a 2,000-word text. The finder
 *  keeps content words (4+ letters, common function words out), counts them,
 *  and scores each clause by how many of those terms it contains. */
const DOC_MODE_MIN = 240;
const DOC_STOPWORDS = new Set("with that this from have been were what when where while which would there their they them then than thus also because before being both about after again against almost alone along already although always among another anyone anything around below between came come could did does doing done down during each either else enough even ever every first further gave give given goes going gone good got great having hear heard hence here hers herself him himself how however into itself just keep kept know known last least less like likely made make many more most much must near need never next none nothing only onto other others ought ours ourselves over own part said same seem seen several shall should since some soon still such sure take taken themselves therefore these thing things those though through thus time times told took toward turn turned under until upon used using very want was well went whether whom whose why wide will within without won word words work works world year years your yours yourself".split(" "));

function extractDocTerms(text: string): { top: string[]; count: number; terms: string[] } {
  const counts = new Map<string, number>();
  for (const raw of text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) ?? []) {
    const word = raw.replace(/^[-']+|[-']+$/g, "");
    if (word.length < 4 || DOC_STOPWORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  const all = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return {
    top: all.slice(0, 12).map(([word]) => word),
    count: all.length,
    terms: all.map(([word]) => word),
  };
}

export function ClauseFinder({ records, strings, initialQuery }: { records: ClauseRecord[]; strings: UiStrings; initialQuery?: string }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [hint, setHint] = useState(false);
  const [readIds, setReadIds] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // A paying member (Basic or Pro) reads the whole library: the free-preview
  // counter and the upgrade cards do not apply to their plan.
  const account = useAccount();
  const hasPlan = account.status === "signed-in" && account.plan !== "free";

  // The free-preview counter lives in localStorage; loaded after mount so the
  // server render and the first client render agree.
  useEffect(() => {
    setReadIds(loadReadIds());
  }, []);

  // A search handed off from a guide page (/clauses/?q=…): the visitor's
  // query is prefilled and run once on mount, so the handoff lands on results.
  const ranInitial = useRef(false);
  useEffect(() => {
    if (ranInitial.current) return;
    const q = initialQuery?.trim();
    if (!q) return;
    ranInitial.current = true;
    setQuery(q);
    runSearch(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  // Document mode: the pasted text is scored clause by clause against its own
  // key terms, so the finder reports what the document actually relates to —
  // the clauses that share its vocabulary, or an honest reading of none.
  const doc = useMemo(() => {
    if (!submitted || submitted.length <= DOC_MODE_MIN) return null;
    const { top, count, terms } = extractDocTerms(submitted);
    const scored = records
      .map((record) => {
        const hay = [record.name, ...Object.values(record.fields)].join(" ").toLowerCase();
        let n = 0;
        for (const term of terms) if (hay.includes(term)) n += 1;
        return { record, n };
      })
      .filter((x) => x.n > 0)
      .sort((a, b) => b.n - a.n)
      .slice(0, 30)
      .map(({ record }) => ({ record, part: partLabel(record.fields.part ?? record.fields.standard ?? ""), paid: isPaid(record) }));
    return { top, count, rows: scored };
  }, [records, submitted]);

  const rows: Row[] = useMemo(() => {
    if (!submitted) return [];
    if (doc) return doc.rows;
    const q = submitted.toLowerCase().trim();
    return records
      .filter((record) => matches(record, q))
      .slice(0, 30)
      .map((record) => ({ record, part: partLabel(record.fields.part ?? record.fields.standard ?? ""), paid: isPaid(record) }));
  }, [records, submitted, doc]);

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
  const previewExhausted = !hasPlan && readIds.length >= FREE_PREVIEW_LIMIT;
  const allowanceReached = !hasPlan && readIds.length >= FREE_ALLOWANCE_LIMIT;
  const showResultCard = showResults && previewExhausted;
  const showLimitCard = showResults && allowanceReached;

  // The list stays scannable: the first few matches render in place and the
  // rest are one quiet link away, so the result — and, for a free visitor, the
  // upgrade card after it — fits one screen instead of a 30-row wall.
  const RESULTS_CAP = 4;
  const visibleRows = expanded ? rows : rows.slice(0, RESULTS_CAP);

  // The result renders below the action; bring it into view once it is on
  // screen (the tool page arc's rule). When the result carries the upgrade
  // card — part of the result area at the result moment — the scroll settles
  // on the card, so the next action arrives on screen with the result
  // instead of staying below the fold (its impression then actually fires).
  const resultsRef = useRef<HTMLOListElement | null>(null);
  useEffect(() => {
    if (!showResults) return;
    // One beat: the preview counter may still raise the card after the
    // result lands; pick the final scroll target once the area is complete.
    // Scroll instantly (no smooth ride): the card lands fully in view and
    // the delegate's observer records its impression within a frame, before
    // any funnel read on the real-use path.
    const t = window.setTimeout(() => {
      const card = document.querySelector<HTMLElement>(
        '[data-shipsite-paywall][data-shipsite-moment="result"], [data-shipsite-paywall][data-shipsite-moment="limit"]',
      );
      const target = card ?? resultsRef.current;
      if (!target) return;
      const box = target.getBoundingClientRect();
      if (box.top >= 0 && box.bottom <= window.innerHeight) return;
      target.scrollIntoView({ behavior: "auto", block: card ? "center" : "start" });
    }, 150);
    return () => window.clearTimeout(t);
  }, [showResults, showResultCard, showLimitCard, submitted]);

  // Count the free-preview clauses this search put in front of the visitor
  // (each distinct free record once, whatever search surfaced it).
  useEffect(() => {
    if (!showResults || hasPlan) return;
    const fresh = rows.filter((row) => !row.paid && !readIds.includes(row.record.name)).map((row) => row.record.name);
    if (!fresh.length) return;
    const next = [...readIds, ...fresh];
    setReadIds(next);
    saveReadIds(next);
  }, [rows, readIds, showResults, hasPlan]);

  // Selling funnel (selling-funnel.v1): paywall_shown is the selling funnel
  // delegate's own report (lib/shipsite-funnel.js, installed by SiteEvents):
  // it reads each card's data-shipsite-paywall / data-shipsite-moment /
  // data-shipsite-offer marks when the card actually enters the viewport, and
  // QA's real-use check reads that same in-page record — so the site never
  // sends the event itself (a manual send would double-report to the server
  // and never reach the record). The scroll below brings the card into view
  // at the result, which is when the impression belongs.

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
    setExpanded(false);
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
    <div className="tool" id="clause-finder" data-tool="clause-finder" data-capability="clause-finder" data-operation="search" data-tool-output={rows.length ? "results" : searching ? "searching" : submitted ? (doc ? "results" : "empty") : "idle"} data-state={searching ? "working" : submitted ? "success" : "idle"}>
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
      <div className="tool__hint">
          <span>{strings.finder.tryExample}</span>{" "}
          {["IF-07", "gateway", "security", "thing model", "sensitive data"].map((q) => (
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
        <p className="small" data-shipsite-example-credit>
          {strings.finder.exampleCredit}
        </p>
      </div>
      {hint && <p className="tool__hint" role="status">{strings.finder.needQuery}</p>}
      <p id="finder-status" className="tool__status" role="status" aria-live="polite" data-tool-output="status">
        {searching
          ? query.trim().length > DOC_MODE_MIN
            ? strings.finder.docReading
            : strings.finder.searching
          : submitted
            ? rows.length === 1
              ? strings.finder.resultsOne
              : rows.length > 0
                ? strings.finder.resultsMany.replace("{n}", String(rows.length))
                : doc
                  ? strings.finder.docStatusNone.replace("{t}", String(doc.count))
                  : strings.finder.empty
            : strings.finder.idleCoverage.replace("{n}", String(records.length))}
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
                  <span className="chip chip--seal">{record.fields.part ?? record.fields.standard ?? ""}</span>{" "}
                  <span className="result-jump__title">{displayTitle(record)}</span>{" "}
                  <span className="chip">{strings.finder.free}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {doc && !searching && !rows.length ? (
        <div className="doc-report" data-tool-output="doc-report">
          <p className="doc-report__title">{strings.finder.docTitle}</p>
          <p className="doc-report__body">{strings.finder.docBody.replace("{n}", String(doc.count))}</p>
          <p className="doc-report__terms">
            <strong>{strings.finder.docTermsLabel}</strong> {doc.top.join(", ")}
          </p>
          <p className="small">{strings.finder.docHint}</p>
        </div>
      ) : null}
      {rows.length ? (
        <ol className="tool__results" id="finder-results" data-tool-output="results" ref={resultsRef}>
          {visibleRows.map(({ record, part, paid }, i) => (
            <li className="result-row" key={`${record.name}-${i}`}>
              <div className="result-row__head">
                <span className="chip chip--seal">{record.fields["clause-number"] ?? ""}</span>{" "}
                <span className="result-row__title">{displayTitle(record)}</span>{" "}
                <span className="chip">{part}</span>{" "}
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
        <p className="tool__empty" role="status" data-tool-output="empty">{strings.finder.empty}</p>
      ) : null}
      {submitted && !searching && rows.length > visibleRows.length ? (
        <button type="button" className="quiet-link tool__show-all" onClick={() => setExpanded(true)}>
          {strings.finder.showAll.replace("{n}", String(rows.length))}
        </button>
      ) : null}
      {showLimitCard ? (
        <LimitCard
          offer={{ id: "pro", tierId: "pro", button: strings.finder.limitCta, terms: strings.finder.limitTerms, href: "/api/pay/checkout?plan=pro" }}
          title={strings.finder.limitTitle.replace("{n}", String(FREE_ALLOWANCE_LIMIT))}
          limit={{ free: FREE_ALLOWANCE_LIMIT, paid: null, unit: "clause" }}
          freeLabel={strings.finder.limitFreeLabel}
          paidLabel={strings.finder.limitPaidLabel}
          unlimitedLabel={strings.finder.limitUnlimitedLabel}
          workaround={strings.finder.limitBody.replace("{n}", String(FREE_ALLOWANCE_LIMIT))}
          id="finder-limit-card"
        />
      ) : showResultCard ? (
        <OfferCard
          moment="result"
          offer={{ id: "pro", tierId: "pro", button: strings.finder.paywallCta, terms: strings.finder.paywallTerms, href: "/api/pay/checkout?plan=pro" }}
          title={strings.finder.paywallTitle}
          bullets={strings.finder.paywallBullets}
          workaround={strings.finder.paywallBody.replace("{n}", String(FREE_PREVIEW_LIMIT))}
        />
      ) : null}
    </div>
  );
}
