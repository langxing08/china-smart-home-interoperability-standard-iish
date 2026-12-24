import { InlineText } from "@/components/InlineText";
import { Section } from "@/components/Layout";
import { leadParts } from "@/components/native/SectionLead";
import { ClauseFinderParam } from "./ClauseFinderParam";
import type { ClauseRecord } from "./ClauseFinder";
import { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { UI_STRINGS } from "@/lib/ui-strings";
import clauseLibrary from "@/lib/datasets/clause-library.json";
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
    steps?: { title?: string; body?: string }[] | string[];
    items?: { title?: string; body?: string; text?: string }[];
    table?: { headers?: string[]; columns?: string[]; rows: unknown[] };
  }[];
  faq?: { question: string; answer: string }[];
};

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row as string[];
  return (row as { cells: string[] }).cells;
}

export default function ClausesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const records = clauseLibrary.records as unknown as ClauseRecord[];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          <ClauseFinderParam records={records} strings={UI_STRINGS} />
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
        </Section>
        {content.sections.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={leadParts(section.body)}>
            {section.steps?.length ? (
              <ol className="ss-points">
                {section.steps.map((step, i) => {
                  const s = typeof step === "string" ? { body: step, title: undefined as string | undefined } : step;
                  return (
                    <li key={s.title ?? i}>
                      <div className="ss-point">
                        {s.title ? <strong className="ss-point-title">{s.title}</strong> : null}
                        <span><InlineText text={s.body} /></span>
                      </div>
                    </li>
                  );
                })}
              </ol>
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
          </Section>
        ))}
        {content.faq?.length ? (
          <Section id="faq">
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
