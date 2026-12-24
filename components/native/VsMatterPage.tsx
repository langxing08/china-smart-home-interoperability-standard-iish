import { InlineText } from "@/components/InlineText";
import { Section } from "@/components/Layout";
import { leadParts } from "@/components/native/SectionLead";
import { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";

type Content = {
  title?: string;
  h1: string;
  description: string;
  heroText?: string;
  ctas?: { label: string; href: string; primary?: boolean }[];
  sections: {
    id: string;
    title?: string;
    body: string;
    items?: { title?: string; body?: string; text?: string }[];
    table?: { headers?: string[]; columns?: string[]; rows: unknown[] };
  }[];
  faq?: { question: string; answer: string }[];
};

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row as string[];
  return (row as { cells: string[] }).cells;
}

/** The drafts-vs-Matter page: the comparison table is the page's centre of
 *  gravity, set wide above the prose that reads it. */
export default function VsMatterPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const ctas = content.ctas ?? [];
  const tableSection = content.sections.find((s) => s.table);
  const rest = content.sections.filter((s) => s !== tableSection);
  const headers = tableSection?.table ? tableSection.table.columns : [];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
          {ctas.length ? (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {ctas.map((cta) => (
                <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>{cta.label}</a>
              ))}
            </div>
          ) : null}
        </Section>
        {tableSection ? (
          <Section id={tableSection.id} title={tableSection.title} lead={leadParts(tableSection.body)} band>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr>{headers.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>
                  {tableSection.table?.rows.map((row, i) => (
                    <tr key={i}>
                      {rowCells(row).map((cell, j) => (
                        <td key={j} scope={j === 0 ? "row" : undefined}><InlineText text={cell} /></td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>
        ) : null}
        {rest.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={leadParts(section.body)}>
            {section.table ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr>{(section.table.columns ?? []).map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                  <tbody>
                    {section.table.rows.map((row, i) => (
                      <tr key={i}>
                        {rowCells(row).map((cell, j) => (
                          <td key={j} scope={j === 0 ? "row" : undefined}><InlineText text={cell} /></td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {section.items?.length ? (
              <ul className="ss-points">
                {section.items.map((item, i) => (
                  <li key={item.title ?? i}>
                    <div className="ss-point">
                      {item.title ? <strong className="ss-point-title">{item.title}</strong> : null}
                      <span><InlineText text={item.body} /></span>
                    </div>
                  </li>
                ))}
              </ul>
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
      </main>
      <SiteFooter config={config} />
    </>
  );
}
