// The words the site's own code writes, in every language the site serves.
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.

/** Every string the site's code uses, in the primary language. */
const primary = {
  skipToContent: "Skip to content",
  openMenu: "Open menu",
  closeMenu: "Close menu",
  lookupLabel: "Clause number or topic",
  lookupPlaceholder: "e.g. 7.2, binding, thing model",
  lookupSubmit: "Look up the clause",
  lookupSubmitWaiting: "Enter a clause number or topic",
  lookupResultLabel: "Clause result",
  lookupErrorEmpty: "Enter a clause number (like 7.2) or a topic (like thing model) to look up.",
  lookupErrorNone: "No clause matches “{query}” in the library yet. Try a clause number like 7.2 or a topic like thing model.",
  lookupErrorRefine: "{count} clauses mention “{query}”. Refine to a full clause number — for example 7.2 — to open one entry.",
  lookupMatchCount: "{count} clauses mention “{query}”:",
  lookupOpenPart: "Read the part page",
  statusOfficial: "Published text",
  statusDraft: "Draft",
  statusCheckLine: "Status checked {date}",
  lookupExample: "Try an example: clause 7.2",
  lookupExampleCredit: "Example excerpt from the Part 1 draft (GB XXXXX, number to be confirmed); subject to the officially published text.",
  zhLabel: "Original Chinese",
  enLabel: "English interpretation",
  contactName: "Contact form",
  contactEmail: "Your email",
  contactTopic: "What is this about",
  contactMessage: "Message",
  contactSend: "Send the message",
  contactSending: "Sending…",
  contactSent: "Message sent. The site owner reads every message and replies by email, usually within two working days.",
  contactFailed: "The message could not be stored. Check your connection and try again, or write to the address on the contact page.",
  contactInvalidEmail: "Enter an email address the reply can reach.",
  contactRequired: "Fill in {field} before sending.",
  footerNoteFallback: "Independent interpretation. Not legal advice.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

const translations: Record<string, Partial<UiStrings>> = {};

export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill the {placeholders} a string carries. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_, key) =>
    values[key] === undefined ? `{${key}}` : String(values[key]),
  );
}
