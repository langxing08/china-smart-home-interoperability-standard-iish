"use client";

import { useEffect, useState } from "react";

/** The pricing page's real proof line (owner, 2026-12): the number of clause
 *  searches the tool answered with results in the past 7 days, read from the
 *  site's own event log at GET /api/_site/stats. The count is never invented
 *  here: nothing renders until the Worker answers, a failed fetch renders
 *  nothing, and a true 0 is shown as a true 0. */
export default function ResultsProof() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/_site/stats", { headers: { Accept: "application/json" } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((data: unknown) => {
        const n = (data as { results7d?: unknown } | null)?.results7d;
        if (alive && typeof n === "number" && Number.isFinite(n) && n >= 0) setCount(Math.round(n));
      })
      .catch(() => {
        // No answer, no line: an absent proof is honest, a made-up one is not.
      });
    return () => {
      alive = false;
    };
  }, []);

  if (count === null) return null;
  return (
    <p className="small plan-results-proof" data-shipsite-results-proof>
      {count === 1
        ? "1 clause search answered with real results in the past 7 days — counted from this site's own event log, not a claim."
        : `${count} clause searches answered with real results in the past 7 days — counted from this site's own event log, not a claim.`}
    </p>
  );
}
