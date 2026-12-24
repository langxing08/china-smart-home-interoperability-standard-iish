"use client";

import { useEffect } from "react";
import { InlineText } from "@/components/InlineText";
import { ClauseFinder, type ClauseRecord } from "./ClauseFinder";
import { Cards, Closing, HeroTool, Section } from "@/components/Layout";
import { leadParts } from "@/components/native/SectionLead";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { UI_STRINGS } from "@/lib/ui-strings";
import clauseLibrary from "@/lib/datasets/clause-library.json";
import type { NativeRouteProps } from "./registry";

/** The page's composed sections, in the content's order. The tool section is
 *  the first screen; the others answer the visitor's questions below it. */
function SectionBody({ section, records }: { section: NativeRouteProps["content"]["sections"][number]; records: ClauseRecord[] }) {
  switch (section.id) {
    case "answer":
      return (
        <Section id={section.id} title={section.title} lead={leadParts(section.body)} aside={
          section.table ? (
            <figure className="figure">
              <figcaption>{section.table.caption}</figcaption>
              <div className="ss-scroll">
                <table className="data-table">
                  <thead><tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                  <tbody>
                    {section.table.rows.map((row, i) => (
                      <tr key={i}>{rowCells(row).map((cell, j) => <td key={j}><InlineText text={cell} /></td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </figure>
          ) : section.image ? (
            <figure className="figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={section.image.src} alt={section.image.alt} loading="lazy" />
              <figcaption>
                {section.image.caption}
                {section.image.credit ? <span> · {section.image.credit}</span> : null}
              </figcaption>
            </figure>
          ) : undefined
        }>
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
    case "standards-map":
      return (
        <Section id={section.id} title={section.title} lead={leadParts(section.body)} band>
          {section.table ? (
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
          ) : null}
        </Section>
      );
    case "who-its-for":
      return (
        <Section id={section.id} title={section.title} lead={leadParts(section.body)}>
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
          <Cards>
            {(section.items ?? []).map((item) => (
              <div className="card" key={item.title}>
                <h3>{item.title}</h3>
                <p><InlineText text={item.body} /></p>
              </div>
            ))}
          </Cards>
        </Section>
      );
    case "sources":
      return (
        <Section id={section.id} title={section.title} lead={leadParts(section.body)} band>
          {section.items?.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead><tr><th scope="col">Source</th><th scope="col">What it is checked against</th></tr></thead>
                <tbody>
                  {section.items.map((item) => (
                    <tr key={item.title}>
                      <th scope="row">{item.title}</th>
                      <td><InlineText text={item.body} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </Section>
      );
    default:
      return (
        <Section id={section.id} title={section.title} lead={leadParts(section.body)}>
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
}

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row.map(String);
  const r = row as { cells?: string[] };
  return (r.cells ?? []).map(String);
}

export default function HomePage({ content, config }: NativeRouteProps) {
  const records = clauseLibrary.records as unknown as ClauseRecord[];
  const ctas = content.ctas ?? [];
  // The hero title is prose, not a control — but visitors do click a big
  // headline, so the click answers visibly: it brings the clause finder to
  // view and focuses its query input (caret + focus ring), so the click is
  // never a dead one. No pointer or underline cue: the title never reads as
  // clickable (see globals.css).
  useEffect(() => {
    const title = document.querySelector(".ss-hero-head h1");
    const tool = document.getElementById("clause-finder");
    if (!title || !tool) return;
    const onTitleClick = () => {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      tool.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      const input = tool.querySelector<HTMLInputElement>("input[data-tool-input='query'], input, textarea");
      if (input) input.focus({ preventScroll: true });
    };
    title.addEventListener("click", onTitleClick);
    return () => title.removeEventListener("click", onTitleClick);
  }, []);
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <HeroTool
          id="top"
          title={content.h1}
          intro={
            <>
              {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
              {ctas.length ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
                  {ctas.map((cta) => (
                    <a key={cta.href} className={cta.primary ? "btn" : "btn btn--ghost"} href={cta.href}>{cta.label}</a>
                  ))}
                </div>
              ) : null}
            </>
          }
        >
          <ClauseFinder records={records} strings={UI_STRINGS} />
        </HeroTool>
        {content.sections.filter((s) => s.id !== "start-here").map((section) => (
          <SectionBody key={section.id} section={section} records={records} />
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
          title={content.sections.find((s) => s.id === "start-here")?.title ?? "Start with a clause"}
          line={content.sections.find((s) => s.id === "start-here")?.body ?? content.description}
          action={
            <>
              <a className="btn" href="#clause-finder">{content.ctas?.find((c) => c.primary)?.label ?? "Search the clause library"}</a>
              <a className="btn btn--ghost" href="/timeline/">Track the timeline</a>
              <a className="btn btn--ghost" href="/certification/">Read the certification guide</a>
            </>
          }
        />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
