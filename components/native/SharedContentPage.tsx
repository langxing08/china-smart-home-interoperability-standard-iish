import { Fragment } from "react";
import { Section } from "@/components/Layout";
import { InlineText } from "@/components/InlineText";
import { UI_STRINGS } from "@/lib/ui-strings";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { ClauseFinder, type ClauseRecord } from "./ClauseFinder";
import clauseLibrary from "@/lib/datasets/clause-library.json";
import type { NativeRouteProps } from "./registry";

/** The placeholder renderer for pages composed later: it renders the page's
 *  approved copy as-is (sections in content order, links live), in the
 *  site's system. It renders no tool. */
function rowCells(row: unknown): string[] {  if (Array.isArray(row)) return row.map(String);
  const r = row as { cells?: string[] };
  return (r.cells ?? []).map(String);
}

export default function SharedContentPage({ route, content, config }: NativeRouteProps) {
  const lastUpdated = (content as { lastUpdated?: string }).lastUpdated;
  const clauseSearch = (content as { clauseSearch?: boolean }).clauseSearch;
  const clauseSearchEntry = (content as {
    clauseSearchEntry?: { id: string; title: string; body: string; label: string; placeholder: string; cta: string };
  }).clauseSearchEntry;
  const sidebarLinks = (content as { sidebarLinks?: { label: string; href: string; note?: string }[] })
    .sidebarLinks;
  const records = clauseLibrary.records as unknown as ClauseRecord[];
  const sidebar = sidebarLinks?.length ? (
    <nav aria-label="Related pages">
      <h2 className="aside-title">Related pages</h2>
      <ul className="ss-points">
        {sidebarLinks.map((link) => (
          <li key={link.href}>
            <div className="ss-point">
              <strong className="ss-point-title"><a href={link.href}>{link.label}</a></strong>
              {link.note ? <span><InlineText text={link.note} /></span> : null}
            </div>
          </li>
        ))}
      </ul>
    </nav>
  ) : undefined;
  const clauseSearchBeforeFaq = (content as { clauseSearchBeforeFaq?: boolean })
    .clauseSearchBeforeFaq;
  const clauseSearchSection = clauseSearchEntry ? (
    <Section id={clauseSearchEntry.id} title={clauseSearchEntry.title} lead={clauseSearchEntry.body}>
      <form className="tool__search" role="search" action="/clauses/" method="get">
        <div className="tool__field">
          <label htmlFor={`${clauseSearchEntry.id}-input`} className="visually-hidden" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
            {clauseSearchEntry.label}
          </label>
          <input
            id={`${clauseSearchEntry.id}-input`}
            className="tool__input"
            type="search"
            name="q"
            placeholder={clauseSearchEntry.placeholder}
            autoComplete="off"
          />
        </div>
        <button className="btn" type="submit">{clauseSearchEntry.cta}</button>
      </form>
      <p className="small">The search opens in the clause library, which covers all five draft parts — not just this page's.</p>
    </Section>
  ) : null;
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
          {lastUpdated ? <p className="small">Last updated: <time dateTime={lastUpdated}>{lastUpdated}</time></p> : null}
          {content.ctas?.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {content.ctas.map((cta) => (
                <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>{cta.label}</a>
              ))}
            </div>
          ) : null}
          {clauseSearch ? <ClauseFinder records={records} strings={UI_STRINGS} /> : null}
        </Section>
        {content.sections.map((section, index) => {
          const table = section.table ? (
            <div className="table-wrap">
              <table className="data-table">
                {section.table.caption ? <caption className="table-caption">{section.table.caption}</caption> : null}
                <thead><tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>
                  {section.table.rows.map((row, i) => (
                    <tr key={i}>{rowCells(row).map((cell, j) => <td key={j}><InlineText text={cell} /></td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null;
          const asideLead = section.asideLead === true;
          const sectionAside = section.aside?.points?.length ? (
            <div>
              <h2 className="aside-title">{section.aside.title}</h2>
              <ul className="ss-points">
                {section.aside.points.map((point) => (
                  <li key={point.title}>
                    <div className="ss-point">
                      <strong className="ss-point-title">{point.title}</strong>
                      <span><InlineText text={point.body} /></span>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : undefined;
          return (
          <Fragment key={section.id}>
          {(section.anchors ?? []).map((a) => <span key={a} id={a} className="anchor-target" aria-hidden="true" />)}
          <Section id={section.id} title={section.title} lead={section.body} aside={index === 0 ? sidebar : asideLead ? undefined : sectionAside}>
            {asideLead && sectionAside ? sectionAside : null}
            {table}
            {section.note ? <p className="section-note"><InlineText text={section.note} /></p> : null}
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
            {section.image ? (
              <figure className="figure">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={section.image.src} alt={section.image.alt} loading="lazy" />
                {section.image.caption ? <figcaption><InlineText text={section.image.caption} /></figcaption> : null}
                {(() => {
                  const credit = (section.image as { credit?: string }).credit;
                  const sourceUrl = (section.image as { sourceUrl?: string }).sourceUrl;
                  if (!credit) return null;
                  return (
                    <figcaption className="figure-credit">
                      {sourceUrl ? <a href={sourceUrl} target="_blank" rel="noopener noreferrer">{credit}</a> : credit}
                    </figcaption>
                  );
                })()}
              </figure>
            ) : null}
          </Section>
          </Fragment>
          );
        })}
        {(content as { faqAnchors?: string[] }).faqAnchors?.length
          ? (content as { faqAnchors?: string[] }).faqAnchors!.map((a) => (
              <span key={a} id={a} className="anchor-target" aria-hidden="true" />
            ))
          : null}
        {clauseSearchBeforeFaq ? clauseSearchSection : null}
        {content.faq?.length ? (
          <Section id="faq" title={content.faqTitle ?? "Frequently asked questions"}>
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
        {!clauseSearchBeforeFaq ? clauseSearchSection : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
