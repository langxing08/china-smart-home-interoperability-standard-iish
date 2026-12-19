/** Every word the site's own code writes for a visitor, by key. Pages pass
 *  these to client tools as props; a client component never hard-codes copy. */

export const UI_STRINGS = {
  finder: {
    label: "Search the clause library",
    placeholder: "Clause number, product category or keyword — e.g. IF-07, lighting, security",
    submit: "Search clauses",
    searching: "Searching the library…",
    empty: "No matching clauses. Try a clause number (IF-07), a product (lighting, gateway) or a topic (security, thing model).",
    // Document mode: a pasted text longer than a phrase is read as a document —
    // the finder keeps its key terms and checks them against every clause.
    docReading: "Reading your text as a document…",
    docTitle: "No clause in the five draft parts matches this document",
    docBody: "The finder read your text, kept {n} key terms, and checked every clause interpretation in all five draft parts against them. The drafts govern smart-home interconnection — products, gateways, thing models, security — and none of that vocabulary appears in this text.",
    docTermsLabel: "Key terms read:",
    docHint: "The library interprets IISH clauses, so it answers questions about smart-home interconnection. For a text like this, search a clause number (IF-07), a product (gateway, lighting) or a topic (security, thing model).",
    docStatusNone: "Read as a document: {t} key terms — no clause in the five draft parts matches them.",
    resultsOne: "1 matching clause",
    resultsMany: "{n} matching clauses",
    draftNote: "Draft basis — the officially published text prevails.",
    free: "Free",
    paid: "Paid",
    part: "Part",
    source: "Draft record",
    tryExample: "Try:",
    moreOptions: "More options",
    needQuery: "Type what to look for first — a clause number (IF-07), a product (gateway) or a topic (security).",
    exampleCredit: "Example terms come from this site's own clause library of the five IISH draft parts.",
    idleCoverage: "{n} clause interpretations across the five draft parts. Every search reads its first three free.",
    idleListTitle: "Start with a free clause:",
    showAll: "Show all {n} matching clauses",
    // Result moment: the free preview ends after the third interpretation of a search.
    paywallTitle: "That's the end of the free preview",
    paywallBody: "Your next search still reads its first three interpretations free.",
    paywallCta: "Unlock full readings — Basic $19 a month",
    paywallTerms: "Then $19 a month, billed monthly. Cancel anytime.",
    paywallBullets: [
      "Every clause interpretation across all five draft parts",
      "Diff tracking that marks what a draft revision changed",
      "An email alert within 48 hours of a draft update",
    ],
    // Limit moment: the browser's free allowance of 10 interpretations is used up.
    limitTitle: "You've read this browser's {n} free clause interpretations",
    limitBody: "Free reading stays open: every standards guide stays free, and each new search reads its first three interpretations free.",
    limitCta: "Unlock unlimited readings — Basic $19 a month",
    limitFreeLabel: "Free browser",
    limitPaidLabel: "Basic",
    limitUnlimitedLabel: "Unlimited readings",
    limitTerms: "Then $19 a month, billed monthly. Cancel anytime.",
  },
  account: {
    signedOutLine: "Free plan. Sign in to carry your plan and purchases across devices.",
    freeCoverageLine: "Free coverage: 3 preview interpretations per search, 10 clause interpretations per browser.",
    paidCoverageLine: "Full clause interpretations across all five draft parts, with diff tracking and 48-hour update alerts.",
    seatsLine: "Five seats — each seat signs in with its own Google account.",
    cardTitle: "Your plan",
    signIn: "Sign in with Google",
    signInComingSoon: "Sign-in coming soon",
    upgrade: "See plans and prices",
    manage: "Manage subscription",
    signOut: "Sign out",
  },
} as const;

export type UiStrings = typeof UI_STRINGS;
