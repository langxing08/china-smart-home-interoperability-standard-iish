/** Every word the site's own code writes for a visitor, by key. Pages pass
 *  these to client tools as props; a client component never hard-codes copy. */

export const UI_STRINGS = {
  finder: {
    label: "Search the clause library",
    placeholder: "Clause number, product category or keyword — e.g. IF-07, lighting, security",
    submit: "Search clauses",
    searching: "Searching the library…",
    empty: "No matching clauses. Try a clause number (IF-07), a product (lighting, gateway) or a topic (security, thing model).",
    resultsOne: "1 matching clause",
    resultsMany: "{n} matching clauses",
    draftNote: "Draft basis — the officially published text prevails.",
    free: "Free",
    paid: "Paid",
    part: "Part",
    source: "Draft record",
    tryExample: "Try:",
    needQuery: "Type what to look for first — a clause number (IF-07), a product (gateway) or a topic (security).",
    exampleCredit: "Example terms are drawn from this site's own clause library of the five IISH draft parts (draft basis — the officially published text prevails).",
  },
} as const;

export type UiStrings = typeof UI_STRINGS;

export function uiStringsFor(_language: string): UiStrings {
  return UI_STRINGS;
}
