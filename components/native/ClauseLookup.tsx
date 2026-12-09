"use client";

// The clause-lookup tool: filters the clause library already on the page and
// renders the top match as a clause-pair card. Nothing is sent to a server.
import { useMemo, useState } from "react";
import { searchClauses } from "@/lib/datasets/clause-library";

const FALLBACK = {
  qLabel: "Clause number or topic",
  qPlaceholder: "e.g. 7.2, binding, thing model",
  collectionLabel: "Collection",
  submitReady: "Look up the clause",
  submitEmpty: "Enter a clause number or topic",
  empty: "No clause in the library matches that yet. Try 7.2, binding or thing model.",
  original: "Original (Chinese excerpt)",
  interpretation: "Interpretation (English)",
  checked: "Checked",
  draftNote: "Draft basis: the officially published text prevails.",
  examples: "Try an example",
};

export default function ClauseLookup() {
  const [q, setQ] = useState("");
  const [collection, setCollection] = useState<"all" | "draft" | "published">("all");
  const [submitted, setSubmitted] = useState<{ q: string; collection: "all" | "draft" | "published" } | null>(null);
  const ready = q.trim().length > 0;

  const result = useMemo(() => {
    if (!submitted) return null;
    return searchClauses(submitted.q, submitted.collection, 1)[0] ?? null;
  }, [submitted]);

  const runExample = (query: string, col: "all" | "draft" | "published") => {
    setQ(query);
    setCollection(col);
    setSubmitted({ q: query, collection: col });
  };

  return (
    <div className="tool-card surface-card" id="lookup" data-tool="clause-lookup" data-capability="clause-lookup" data-operation="tool-spec" data-state={submitted ? "result" : "idle"} role="region" aria-label="Clause lookup">
      <form
        className="tool-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) setSubmitted({ q: q.trim(), collection });
        }}
      >
        <div className="tool-fields">
          <div className="tool-field">
            <label htmlFor="clause-q">Clause number or topic</label>
            <input
              id="clause-q"
              type="text"
              name="q"
              data-clause-input
              data-tool-input="q"
              value={q}
              placeholder="e.g. 7.2, binding, thing model"
              autoComplete="off"
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="tool-field">
            <label htmlFor="clause-collection">Collection</label>
            <select
              id="clause-collection"
              name="collection"
              data-collection-select
              data-tool-input="collection"
              value={collection}
              onChange={(e) => setCollection(e.target.value as "all" | "draft" | "published")}
            >
              <option value="all">All clauses</option>
              <option value="published">Published standard series</option>
              <option value="draft">Mandatory draft parts</option>
            </select>
          </div>
        </div>
        <div className="tool-actions capability-actions">
          <button
            type="submit"
            className="btn-primary tool-submit"
            data-clause-submit
            data-jtbd-action
            aria-disabled={!ready}
            onClick={(e) => {
              if (!ready) {
                e.preventDefault();
                (document.getElementById("clause-q") as HTMLInputElement | null)?.focus();
              }
            }}
          >
            {ready ? "Look up the clause" : "Enter a clause number or topic"}
          </button>
        </div>
        <div className="tool-examples">
          <span>Try an example:</span>
          <button type="button" className="example-chip" data-real-use-example="0" onClick={() => runExample("binding", "all")}>binding</button>
          <button type="button" className="example-chip" onClick={() => runExample("7.2", "all")}>7.2</button>
          <button type="button" className="example-chip" onClick={() => runExample("thing model", "draft")}>thing model</button>
        </div>
      </form>

      <div className="tool-result" data-clause-results data-tool-output={result ? "clause" : "empty"} aria-live="polite">
        {submitted && !result ? (
          <p className="tool-empty">No clause in the library matches that yet. Try 7.2, binding or thing model.</p>
        ) : null}
        {result ? (
          <article className="clause-card">
            <header className="clause-head">
              <h3>{result.clause} {result.title}</h3>
              <span className={`chip ${result.status === "published" ? "chip-official" : "chip-draft"}`}>
                {result.status === "published" ? "Official" : "Draft"}
              </span>
            </header>
            <p className="clause-meta">
              {result.partLabel} · Checked <time dateTime={result.checkedDate}>{result.checkedDate}</time>
            </p>
            <div className="pair">
              <div className="pair-col">
                <h4>Original (Chinese excerpt)</h4>
                <p className="zh">{result.excerptZh}</p>
              </div>
              <div className="pair-col">
                <h4>Interpretation (English)</h4>
                <p>{result.interpretationEn}</p>
              </div>
            </div>
            {result.status !== "published" ? (
              <p className="draft-note">Draft basis: the officially published text prevails.</p>
            ) : null}
          </article>
        ) : null}
      </div>
    </div>
  );
}
