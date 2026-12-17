/** Every word the site's own code writes for a visitor, by key. Pages pass
 *  these to client tools as props; a client component never hard-codes copy. */

export const UI_STRINGS = {
  finder: {
    label: "Search the clause library",
    placeholder: "Clause number, product category or keyword — e.g. IF-07, lighting, security",
    submit: "Search clauses",
    searching: "Searching the library…",
    empty: "No matching clauses — nothing in the library relates to that search. Check the spelling, or try a clause number (IF-07), a product (gateway) or a topic (security).",
    resultsOne: "1 matching clause",
    resultsMany: "{n} matching clauses",
    partialNote: "No clause matches every word — these are the closest records in the library. Reword or narrow the search above to tighten the list.",
    draftNote: "Draft basis — the officially published text prevails.",
    free: "Free",
    paid: "Paid",
    part: "Part",
    source: "Draft record",
    tryExample: "Try:",
    moreOptions: "More options",
    needQuery: "Type what to look for first — a clause number (IF-07), a product (gateway) or a topic (security).",
    exampleCredit: "Example terms come from this site's own clause library of the five IISH draft parts.",
    paywallTitle: "That's the end of the free preview",
    paywallBody: "You've read the {n} free preview clause interpretations. The Basic plan ($19 a month) opens the numbered clauses (IF-07, GM-02, …) across all five draft parts.",
    paywallCta: "Get Basic — $19/month",
    limitTitle: "You've used this browser's free allowance",
    limitBody: "The free layer covers {n} clause interpretations per browser, including the Part 4 Appendix A feature-set records. The Basic plan ($19 a month) removes the limit.",
    limitCta: "Get Basic — $19/month",
    paywallNote: "Checkout opens the payment provider's hosted card page. Free reading stays free.",
    idleCoverage: "The library indexes {n} clause records across the five draft parts. Every search is free; the first 3 interpretations per browser are the free preview.",
    idleListTitle: "Start with a real clause — one click runs the search:",
  },
} as const;

export type UiStrings = typeof UI_STRINGS;

export function uiStringsFor(_language: string): UiStrings {
  return UI_STRINGS;
}
