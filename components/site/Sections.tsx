// Renders a page's approved sections in array order and its FAQ. Shared by
// every page so section markup stays identical across the site.

import type { ReactNode } from "react";
import type { PageSection } from "@/lib/content";
import { VideoEmbed } from "@/components/VideoEmbed";

/** Renders approved prose, keeping its markdown links as real anchors: the
 *  frozen copy cites sources inline and a page that prints "[text](url)"
 *  literally loses them. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const nodes: ReactNode[] = [];
  const re =
    /\[([^\]]+)\]\(((?:https?:\/\/|\/)(?:[^()]|\([^()]*\))*)\)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let key = 0;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    nodes.push(
      <a key={key++} href={match[2]} rel="noopener noreferrer">
        {match[1]}
      </a>,
    );
    last = match.index + match[0].length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return <p className={className}>{nodes}</p>;
}

export function PageSections({
  sections,
}: {
  sections: PageSection[];
}) {
  return (
    <>
      {sections.map((section) => (
        <section key={section.id} id={section.id} className="content-section">
          <div className="container narrow">
            <h2>{section.title}</h2>
            {section.body ? <RichText text={section.body} /> : null}
            {section.items ? (
              <ul className="point-list">
                {section.items.map((item) => (
                  <li key={item.title}>
                    <strong>{item.title}</strong>
                    <RichText text={item.body} />
                  </li>
                ))}
              </ul>
            ) : null}
            {section.steps ? (
              <ol className="step-list">
                {section.steps.map((step) => (
                  <li key={step.title}>
                    <strong>{step.title}</strong>
                    <RichText text={step.body} />
                  </li>
                ))}
              </ol>
            ) : null}
            {section.table ? (
              <figure className="table-figure">
                <div className="table-wrap">
                  <table>
                    {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                    <thead>
                      <tr>
                        {section.table.columns.map((cell) => (
                          <th key={cell} scope="col">{cell}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, i) => (
                        <tr key={i}>
                          {row.cells.map((cell, j) => (
                            <td key={j}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {section.table.lastCheckedAt ? (
                  <figcaption className="table-checked">
                    Table last checked <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>
                  </figcaption>
                ) : null}
              </figure>
            ) : null}
            {section.video ? (
              <figure className="section-figure">
                <VideoEmbed src={section.video.src} title={section.video.title} />
              </figure>
            ) : null}
          </div>
        </section>
      ))}
    </>
  );
}

export function PageFaq({
  faq,
  id = "faq",
}: {
  faq: { question: string; answer: string }[];
  id?: string;
}) {
  if (!faq || faq.length === 0) return null;
  return (
    <section id={id} className="content-section">
      <div className="container narrow">
        <h2>Frequently asked questions</h2>
        {faq.map((item) => (
          <details key={item.question} className="faq-item">
            <summary>{item.question}</summary>
            <RichText text={item.answer} />
          </details>
        ))}
      </div>
    </section>
  );
}
