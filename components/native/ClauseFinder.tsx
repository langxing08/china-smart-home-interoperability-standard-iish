"use client";

import { useMemo, useRef, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";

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

export function ClauseFinder({ records, strings }: { records: ClauseRecord[]; strings: UiStrings }) {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [hint, setHint] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const rows: Row[] = useMemo(() => {
    if (!submitted) return [];
    const q = submitted.toLowerCase().trim();
    return records
      .filter((record) => matches(record, q))
      .slice(0, 30)
      .map((record) => ({ record, part: partLabel(record.fields.part ?? record.fields.standard ?? ""), paid: isPaid(record) }));
  }, [records, submitted]);

  function runSearch(q: string) {
    if (timer.current) clearTimeout(timer.current);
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
      <form className="tool__search" role="search" onSubmit={search} aria-controls="finder-results">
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
      </div>
      <p className="small" data-shipsite-example-credit>
        {strings.finder.exampleCredit}
      </p>
      {hint && <p className="tool__hint" role="status">{strings.finder.needQuery}</p>}
      <p id="finder-status" className="tool__status" role="status" aria-live="polite" data-tool-output="status">
        {searching ? strings.finder.searching : submitted ? (rows.length === 1 ? strings.finder.resultsOne : strings.finder.resultsMany.replace("{n}", String(rows.length))) : ""}
      </p>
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
                    <a className="quiet-link" href={record.sourceUrl} rel="noopener">{strings.finder.source}</a>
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
    </div>
  );
}
