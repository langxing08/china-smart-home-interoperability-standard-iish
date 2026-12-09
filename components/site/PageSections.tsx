import RichText from "@/components/site/RichText";
import type { PageSection } from "@/lib/content";

// Renders one approved content section. Pages compose their own first screen
// and hand everything below it to this renderer, in the copy's array order.
export function PageSections({ sections, ctaLabelFor }: {
  sections: PageSection[];
  ctaLabelFor?: (section: PageSection) => { href: string; label: string } | null;
}) {
  return (
    <>
      {sections.map((section, i) => (
        <section className="ss-section" id={section.id} key={section.id} aria-labelledby={`sec-${section.id}`}>
          <div className="container section-grid">
            <div className="section-body">
              <h2 id={`sec-${section.id}`}>{section.title}</h2>
              {section.body ? <RichText className="section-lead" text={section.body} /> : null}
              {section.items ? (
                <ul className="point-list">
                  {section.items.map((item) => (
                    <li key={item.title}><strong>{item.title}</strong> — <RichText className="inline" text={item.body ?? ""} /></li>
                  ))}
                </ul>
              ) : null}
              {section.steps ? (
                <ol className="step-list">
                  {section.steps.map((step) => (
                    <li key={step.title}><strong>{step.title}</strong> — <RichText className="inline" text={step.body ?? ""} /></li>
                  ))}
                </ol>
              ) : null}
              {section.table ? (
                <div className="table-wrap">
                  <table className="status-table">
                    <thead>
                      <tr>{section.table.columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, ri) => (
                        <tr key={row.recordKey ?? ri}>{row.cells.map((cell, ci) => (
                          ci === 0 ? <th key={ci} scope="row">{cell}</th> : <td key={ci}>{cell}</td>
                        ))}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
              {ctaLabelFor ? (() => {
                const cta = ctaLabelFor(section);
                return cta ? <p className="section-cta"><a className="quiet-link" href={cta.href}>{cta.label}</a></p> : null;
              })() : null}
            </div>
          </div>
          {i === -1 ? null : null}
        </section>
      ))}
    </>
  );
}

export function PageFaq({ faq }: { faq: { question: string; answer: string }[] }) {
  if (!faq?.length) return null;
  return (
    <section className="ss-section" aria-labelledby="faq-heading">
      <div className="container section-grid">
        <div className="section-body">
          <h2 id="faq-heading">Frequently asked questions</h2>
          {faq.map((item) => (
            <details className="faq-item" key={item.question}>
              <summary>{item.question}</summary>
              <p><RichText className="inline" text={item.answer} /></p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
