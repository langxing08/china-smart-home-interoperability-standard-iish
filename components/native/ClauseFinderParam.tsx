"use client";

import { useEffect, useState } from "react";
import type { UiStrings } from "@/lib/ui-strings";
import { ClauseFinder, type ClauseRecord } from "./ClauseFinder";

/** The /clauses tool entry that reads a query handed off from a guide page:
 *  /clauses/?q=… prefills and runs the search once on mount. */
export function ClauseFinderParam({ records, strings }: { records: ClauseRecord[]; strings: UiStrings }) {
  const [initialQuery, setInitialQuery] = useState<string | undefined>(undefined);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q && q.trim()) setInitialQuery(q.trim());
  }, []);

  if (initialQuery === undefined) {
    return <ClauseFinder records={records} strings={strings} />;
  }
  return <ClauseFinder key={initialQuery} records={records} strings={strings} initialQuery={initialQuery} />;
}
