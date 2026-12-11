import { Section } from "@/components/Layout";
import { InlineText } from "@/components/InlineText";
import { UI_STRINGS } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { NativeRouteProps } from "./registry";

/** The placeholder renderer for pages composed later: it renders the page's
 *  approved copy as-is (sections in content order, links live), in the
 *  site's system. It renders no tool. */
function rowCells(row: unknown): string[] {  if (Array.isArray(row)) return row.map(String);
  const r = row as { cells?: string[] };
  return (r.cells ?? []).map(String);
}

/** Related-page links rendered at the end of every standards info page, so the
 *  clause library, plans and contact pages (and each standards page from its
 *  siblings) are crawlable from the related older pages. Real <a> anchors. */
const STANDARDS_HUB = "/standards/";
const SERIES = "/standards/series-of-mandatory-national-standards-for-smart-home-interconnection-and-interoperability/";
const PART1 = "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/";
const PART4 = "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/";
const PART5 = "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/";
const RELATED_BASE = [
  { href: "/clauses/", label: "Clause library" },
  { href: "/pricing/", label: "Plans & pricing" },
  { href: "/contact/", label: "Contact" },
];
const RELATED_EXTRA: Record<string, { href: string; label: string }[]> = {
  [STANDARDS_HUB]: [
    { href: "/standards/smart-home-interconnection-standard/", label: "IISH explained" },
    { href: SERIES, label: "Mandatory drafts" },
    { href: PART1, label: "Draft Part 1" },
    { href: PART4, label: "Draft Part 4" },
    { href: PART5, label: "Draft Part 5" },
    { href: "/standards/unified-smart-home-interconnection-series-standards-oneconnect/", label: "Unified series" },
  ],
  ["/standards/smart-home-interconnection-standard/"]: [
    { href: STANDARDS_HUB, label: "All standards" },
    { href: SERIES, label: "Mandatory drafts" },
    { href: "/timeline/", label: "Timeline" },
    { href: "/vs-matter/", label: "IISH vs Matter" },
  ],
  [SERIES]: [
    { href: STANDARDS_HUB, label: "All standards" },
    { href: "/standards/smart-home-interconnection-standard/", label: "IISH explained" },
    { href: "/timeline/", label: "Timeline" },
  ],
  [PART1]: [
    { href: PART4, label: "Draft Part 4" },
    { href: PART5, label: "Draft Part 5" },
    { href: STANDARDS_HUB, label: "All standards" },
    { href: "/timeline/", label: "Timeline" },
    { href: "/vs-matter/", label: "IISH vs Matter" },
  ],
  [PART4]: [
    { href: PART1, label: "Draft Part 1" },
    { href: PART5, label: "Draft Part 5" },
    { href: STANDARDS_HUB, label: "All standards" },
    { href: "/timeline/", label: "Timeline" },
    { href: "/vs-matter/", label: "IISH vs Matter" },
  ],
  [PART5]: [
    { href: PART1, label: "Draft Part 1" },
    { href: PART4, label: "Draft Part 4" },
    { href: STANDARDS_HUB, label: "All standards" },
    { href: "/timeline/", label: "Timeline" },
    { href: "/vs-matter/", label: "IISH vs Matter" },
  ],
  ["/standards/unified-smart-home-interconnection-series-standards-oneconnect/"]: [
    { href: STANDARDS_HUB, label: "All standards" },
    { href: "/standards/smart-home-interconnection-standard/", label: "IISH explained" },
    { href: "/vs-matter/", label: "IISH vs Matter" },
  ],
};

export default function SharedContentPage({ route, content, config }: NativeRouteProps) {
  const draftBasis =
    route.path.startsWith("/standards/") ||
    route.path === "/timeline/" ||
    route.path === "/vs-matter/";
  return (
    <>
      <SiteHeader config={config} />
      <main id="main" data-route={route.path}>
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
          {draftBasis ? <p className="small"><InlineText text={UI_STRINGS.finder.draftNote} /></p> : null}
          {content.ctas?.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {content.ctas.map((cta) => (
                <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>{cta.label}</a>
              ))}
            </div>
          ) : null}
        </Section>
        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={<InlineText text={section.body} />}>
            {section.steps?.length ? (
              <ol className="ss-points">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <div className="ss-point">
                      <strong className="ss-point-title">{step.title}</strong>
                      <span><InlineText text={step.body} /></span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {section.items?.length ? (
              <ul className="ss-points">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <div className="ss-point">
                      <strong className="ss-point-title">{item.title}</strong>
                      <span><InlineText text={item.body} /></span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {section.table ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                  <tbody>
                    {section.table.rows.map((row, i) => (
                      <tr key={i}>{rowCells(row).map((cell, j) => <td key={j}><InlineText text={cell} /></td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {section.image ? (
              <figure className="figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={section.image.src} alt={section.image.alt} loading="lazy" />
                {section.image.caption ? <figcaption><InlineText text={section.image.caption} /></figcaption> : null}
              </figure>
            ) : null}
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq" title="Frequently asked questions">
            <div className="faq">
              {content.faq.map((qa) => (
                <details key={qa.question}>
                  <summary>{qa.question}</summary>
                  <div><InlineText text={qa.answer} /></div>
                </details>
              ))}
            </div>
          </Section>
        ) : null}
        {route.path.startsWith("/standards/") ? (
          <Section id="related-pages" title="Related pages">
            <ul style={{ display: "flex", flexWrap: "wrap", gap: "10px 28px", listStyle: "none", margin: 0, padding: 0 }}>
              {[...RELATED_BASE, ...(RELATED_EXTRA[route.path] ?? [])].map((link) => (
                <li key={link.href}><a href={link.href}>{link.label}</a></li>
              ))}
            </ul>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
