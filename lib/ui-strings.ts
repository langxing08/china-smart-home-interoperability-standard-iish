// Every word the site's own code writes for a visitor — tool labels, states,
// chrome — comes from here by key. Pages pass uiStringsFor(language) to client
// tools as props; a client component never imports lib/site-config.

export const uiStrings = {
  en: {
    skip: "Skip to content",
    menu: "Menu",
    close: "Close",
    tool: {
      name: "Clause lookup",
      heading: "Look up a clause",
      intro: "Search the IISH clause library in English or Chinese — by clause number, keyword or term.",
      qLabel: "Clause number or keyword",
      qPlaceholder: "e.g. binding, 7.2, AES-128, 物模型",
      collectionLabel: "Which documents",
      collectionAll: "All clauses",
      collectionDraft: "The five drafts",
      collectionPublished: "Published standards",
      buttonEmpty: "Type a clause number or keyword",
      buttonReady: "Look up the clause",
      resultsHeading: "Clause reading",
      resultCount: "{count} clause(s) found",
      noResults: "No clause matches that search. Try a clause number (7.2), an English keyword (binding), or a Chinese term (物模型).",
      interpretationLabel: "English interpretation",
      draftBasis: "Draft basis — the published text governs.",
      checkedLabel: "Checked",
      stampOfficial: "Official",
      stampDraft: "Draft",
      exampleLabel: "Try an example",
      sourceLabel: "Source",
    },
  },
} as const;

export type UiStrings = (typeof uiStrings)["en"];

export function uiStringsFor(lang?: string): UiStrings {
  return uiStrings[(lang ?? "en") as keyof typeof uiStrings] ?? uiStrings.en;
}
