"use client";

// Mounts once per page (inside SiteFooter) and wires the selling-funnel events
// that depend on where the visitor is, not on a tool press:
//   - cta_click for any [data-shipsite-cta] press anywhere on the page;
//   - clause_page_open when the visitor opens a draft clause interpretation
//     page (the clause library or a standards interpretation page), once per
//     tab; (task_start is the kit's name for starting the tool itself and is
//     sent where that happens — see ClauseFinder — never here.)
//   - first_paid_use on the first clause-page view after a purchase, keyed to
//     the cookie the payment return sets (nothing fires while checkout is
//     closed, because no visitor carries the cookie).
// The tool's own result and paywall moments are fired where they happen,
// in components/native/ClauseFinder.tsx.

import { useEffect } from "react";
import { CLAUSE_PAGE_RE, bindCtaClickTracking, onceInSession, readPaidPlan, sendFunnelEvent } from "@/lib/funnel";

export function FunnelTracker() {
  useEffect(() => {
    bindCtaClickTracking();
    const path = window.location.pathname;
    if (!CLAUSE_PAGE_RE.test(path)) return;
    if (onceInSession(`clause_page_open:${path}`)) {
      sendFunnelEvent("clause_page_open", { page: path }, path);
    }
    const plan = readPaidPlan();
    if (plan && onceInSession(`first_paid_use:${plan}`)) {
      sendFunnelEvent("first_paid_use", { plan }, path);
    }
  }, []);
  return null;
}
