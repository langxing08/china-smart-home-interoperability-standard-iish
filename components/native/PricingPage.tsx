import { InlineText } from "@/components/InlineText";
import { Section } from "@/components/Layout";
import { leadParts } from "@/components/native/SectionLead";
import { PageContent, type PlanBilling, type PlanTier } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import PlanCards from "@/components/native/PlanCards";
import ResultsProof from "@/components/native/ResultsProof";
import type { SiteConfig } from "@/lib/site-config";

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row as string[];
  return (row as { cells: string[] }).cells;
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
          <Section id={plans.id} title={plans.title} lead={leadParts(plans.body)}>
            {plans.plans?.length ? (
              <PlanCards plans={plans.plans} billing={plans.billing} />
            ) : null}
            {plans.terms ? <p className="small plan-terms"><InlineText text={plans.terms} /></p> : null}
            <ResultsProof />
            {plans.note ? <p className="small plan-note"><InlineText text={plans.note} /></p> : null}
          </Section>
        ) : null}
        {comparison ? (
          <Section id={comparison.id} title={comparison.title} lead={leadParts(comparison.body)}>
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
          <Section key={section.id} id={section.id} title={section.title} lead={leadParts(section.body)}>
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
