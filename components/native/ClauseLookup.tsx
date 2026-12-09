"use client";

// The clause-library lookup tool: the visitor types a clause number (7.2) or
// a topic (thing model) and reads the clause's short original-Chinese excerpt
// beside the English interpretation, with the entry's draft/official status.
// States: empty → not-ready primary, single match → clause pair card,
// several matches → list with a refine hint, no match → error. Everything the
// component writes comes from lib/ui-strings.ts by key.

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { searchClauses, type ClauseEntry } from "@/lib/clauses";
import { fill, uiStringsFor } from "@/lib/ui-strings";
import { trackEvent } from "@/lib/events";
import UpgradeCard from "@/components/site/UpgradeCard";

type Props = { language?: string; id?: string };

function ClauseCard({ entry, t }: { entry: ClauseEntry; t: ReturnType<typeof uiStringsFor> }) {
  return (
    <article className="clause-card" data-clause={entry.number}>
      <div className="clause-head">
        <span className="clause-no">{entry.number}</span>
        <strong>{entry.subject}</strong>
        <span
          className={`chip ${entry.status === "official" ? "chip-official" : "chip-draft"}`}
        >
          {entry.status === "official" ? t.statusOfficial : t.statusDraft}
        </span>
      </div>
      <div className="clause-pair">
        <div className="clause-zh">
          <h3>{t.zhLabel}</h3>
          <p lang="zh-Hans">{entry.excerptZh}</p>
        </div>
        <div className="clause-en">
          <h3>{t.enLabel}</h3>
          <p>{entry.interpretation}</p>
        </div>
      </div>
      <p className="status-date">
        <span>{entry.part}</span>
        {" · "}
        {fill(t.statusCheckLine, { date: entry.lastChecked })}
        {" · "}
        <Link href={entry.partPath}>{t.lookupOpenPart}</Link>
      </p>
    </article>
  );
}

export default function ClauseLookup({ language = "en", id = "lookup" }: Props) {
  const t = uiStringsFor(language);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");

  const matches = useMemo(
    () => (submitted ? searchClauses(submitted) : []),
    [submitted],
  );

  // Measurement (owner-accounts.md, "Events"): the lookup's task events fire
  // once per submitted query, in this effect that answers the completed
  // submit — never on page load and never twice for one rendered result.
  // attempt_id is in-memory only (aggregate privacy mode, nothing stored).
  const attemptIdRef = useRef("");
  const reportedRef = useRef("");
  useEffect(() => {
    if (!submitted || reportedRef.current === submitted) return;
    reportedRef.current = submitted;
    const attempt = `a_${Math.random().toString(16).slice(2, 10)}${Date.now().toString(16)}`;
    attemptIdRef.current = attempt;
    trackEvent("task_start", { tool: "clause_lookup", query: submitted, attempt_id: attempt });
    if (matches.length >= 1) {
      trackEvent("task_complete", { tool: "clause_lookup", query: submitted, matches: matches.length, attempt_id: attempt });
      if (matches.length === 1) {
        const c = matches[0];
        trackEvent("clause_opened", { clause: c.number, part: c.part, status: c.status, attempt_id: attempt });
      }
    } else {
      trackEvent("task_error", { tool: "clause_lookup", query: submitted, reason: "no_match", attempt_id: attempt });
    }
  }, [submitted, matches]);

  const ready = query.trim().length > 0;
  const formRef = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(query.trim());
  };

  let result: React.ReactNode;
  if (!submitted) {
    result = <p className="lookup-hint">{t.lookupErrorEmpty}</p>;
  } else if (matches.length === 1) {
    result = <ClauseCard entry={matches[0]} t={t} />;
  } else if (matches.length > 1) {
    result = (
      <div>
        <p className="lookup-count">
          {fill(t.lookupMatchCount, { count: matches.length, query: submitted })}
        </p>
        <ul className="clause-list">
          {matches.map((c) => (
            <li key={c.number}>
              <button type="button" onClick={() => { setQuery(c.number); setSubmitted(c.number); }}>
                <span className="clause-no">{c.number}</span> {c.subject}
                <span className={`chip ${c.status === "official" ? "chip-official" : "chip-draft"}`}>
                  {c.status === "official" ? t.statusOfficial : t.statusDraft}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="lookup-hint">{fill(t.lookupErrorRefine, { count: matches.length, query: submitted })}</p>
      </div>
    );
  } else {
    result = (
      <p className="clause-error">
        {fill(t.lookupErrorNone, { query: submitted })}
      </p>
    );
  }

  return (
    <section
      id={id}
      className="tool-card"
      data-capability="clause-library-search"
      data-operation="search"
      data-state={submitted ? "success" : "idle"}
      aria-label={t.lookupResultLabel}
    >
      <form className="lookup-form" onSubmit={formRef}>
        <label htmlFor={`${id}-input`}>{t.lookupLabel}</label>
        <div className="lookup-row">
          <input
            id={`${id}-input`}
            type="text"
            data-tool-input="query"
            value={query}
            placeholder={t.lookupPlaceholder}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            type="submit"
            className="button-primary"
            data-jtbd-action=""
            data-state={ready ? "ready" : "not-ready"}
            onClick={(e) => {
              if (!ready) {
                e.preventDefault();
                document.getElementById(`${id}-input`)?.focus();
              }
            }}
          >
            {ready ? t.lookupSubmit : t.lookupSubmitWaiting}
          </button>
        </div>
      </form>
      <p className="lookup-example-row">
        <button
          type="button"
          className="link-example"
          data-shipsite-example
          onClick={() => {
            setQuery("7.2");
            setSubmitted("7.2");
          }}
        >
          {t.lookupExample}
        </button>
        <span className="lookup-example-credit" data-shipsite-example-credit>
          {t.lookupExampleCredit}
        </span>
      </p>
      <div
        className="lookup-result"
        data-tool-output
        data-state={submitted ? "success" : "idle"}
        aria-live="polite"
      >
        {result}
        {/* The paid-intent entrance: the free preview layer was read — a
            clause card opened (or a matched list) — so the Professional offer
            shows here, once per result, linking to /pricing/. */}
        {matches.length >= 1 ? <UpgradeCard context="clause-opened" /> : null}
      </div>
    </section>
  );
}
