import { InlineText } from "@/components/InlineText";
import { Section } from "@/components/Layout";
import { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";

type Content = {
  title?: string;
  h1: string;
  description: string;
  heroText?: string;
  sections: {
    id: string;
    title?: string;
    body: string;
    items?: { title: string; body?: string; text?: string }[];
    table?: {
      caption?: string;
      columns?: string[];
      headers?: string[];
      rows: { cells: string[] }[] | string[][];
      lastCheckedAt?: string;
    };
  }[];
  faq?: { question: string; answer: string }[];
};

/** Content tier title -> the pricing contract's tier id the checkout charges.
 *  Monthly billing only (owner decision 2026-12-10): three cards, no yearly
 *  cards — a yearly cycle exists only as an optional cycle at checkout. */
const TIER_IDS: Record<string, string> = {
  "Professional": "pro",
  "Team": "team",
};

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row as string[];
  return (row as { cells: string[] }).cells;
}

function PlanCta({ title }: { title: string }) {
  // Free-first launch (plan done-criteria: the site offers no sign-in or checkout yet).
  if (!TIER_IDS[title]) {
    return <a className="btn btn--ghost" href="/clauses/">Search the library free</a>;
  }
  return null;
}

export default function PricingPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const plans = content.sections.find((s) => s.id === "plans");
  const comparison = content.sections.find((s) => s.id === "comparison");
  const others = content.sections.filter((s) => s.id !== "plans" && s.id !== "comparison");
  const headers = comparison?.table ? comparison.table.columns : [];
  const lastChecked = comparison?.table?.lastCheckedAt;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
        </Section>
        {plans ? (
          <Section id={plans.id} title={plans.title} lead={plans.body}>
            <div className="plans-grid">
              {plans.items?.map((item) => {
                const isFree = !TIER_IDS[item.title];
                return (
                  <div className={`card plan-card${isFree ? "" : " plan-card--paid"}`} key={item.title}>
                    <h2 className="plan-card__name">{item.title}</h2>
                    <p className="plan-card__body"><InlineText text={item.body} /></p>
                    <PlanCta title={item.title} />
                  </div>
                );
              })}
            </div>
          </Section>
        ) : null}
        {comparison ? (
          <Section id={comparison.id} title={comparison.title} lead={comparison.body}>
            <p className="small">
              {comparison.table?.caption}
              {lastChecked ? (
                <> · checked <time dateTime={lastChecked}>{lastChecked}</time></>
              ) : null}
            </p>
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr>{headers.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                <tbody>
                  {comparison.table?.rows.map((row, i) => (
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
        {others.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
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
