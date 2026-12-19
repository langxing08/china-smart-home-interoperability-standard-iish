import { Closing, HeroTool, Section } from "@/components/Layout";
import { InlineText } from "@/components/InlineText";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { UI_STRINGS } from "@/lib/ui-strings";
import clauseLibrary from "@/lib/datasets/clause-library.json";
import { AccountSummary } from "./AccountSummary";
import type { ClauseRecord } from "./ClauseFinder";
import { ClauseFinderParam } from "./ClauseFinderParam";
import type { NativeRouteProps } from "./registry";

/** The tier ids the account card can carry, with their display names (the
 *  pricing contract's ids: pro is sold and shown as Basic, team as Pro). */
const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  pro: "Basic",
  "pro-annual": "Basic",
  team: "Pro",
  "team-annual": "Pro",
};

/** The account page: the clause finder is the first screen (the page carries
 *  the tool, so a member exercises their coverage right here), then the plan
 *  card, then the sections and the questions, ending back at the search. */
function SectionBody({ section }: { section: NativeRouteProps["content"]["sections"][number] }) {
  return (
    <Section
      id={section.id}
      title={section.title}
      lead={section.body}
      aside={
        section.image ? (
          <figure className="figure">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={section.image.src} alt={section.image.alt} loading="lazy" />
            <figcaption>{section.image.caption}</figcaption>
          </figure>
        ) : undefined
      }
    >
      {section.table ? (
        <div className="table-wrap">
          <table className="data-table">
            {section.table.caption ? <caption className="table-caption">{section.table.caption}</caption> : null}
            <thead>
              <tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr>
            </thead>
            <tbody>
              {section.table.rows.map((row, i) => (
                <tr key={i}>{rowCells(row).map((cell, j) => <td key={j}><InlineText text={cell} /></td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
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
    </Section>
  );
}

function rowCells(row: unknown): string[] {
  if (typeof row === "string") return [row];
  if (Array.isArray(row)) return row.map(String);
  const r = row as { cells?: string[] };
  return (r.cells ?? []).map(String);
}

export default function AccountPage({ content, config }: NativeRouteProps) {
  const records = clauseLibrary.records as unknown as ClauseRecord[];
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool id="top" title={content.h1}>
          <ClauseFinderParam records={records} strings={UI_STRINGS} />
        </HeroTool>
        <AccountSummary
          strings={UI_STRINGS}
          planNames={PLAN_NAMES}
          ctas={
            <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
              {(content.ctas ?? []).map((cta) => (
                <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>
                  {cta.label}
                </a>
              ))}
            </div>
          }
        />
        {content.sections.map((section) => (
          <SectionBody key={section.id} section={section} />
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
        <Closing
          id="start-here"
          title={UI_STRINGS.finder.label}
          line={content.description}
          action={<a className="btn" href="#clause-finder">{UI_STRINGS.finder.submit}</a>}
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
