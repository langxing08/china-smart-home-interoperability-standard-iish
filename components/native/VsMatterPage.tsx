// GB/T 46456 vs Matter: a comparison page. Its skeleton is built around the
// table: a short lead, then the approved sections in order, with the
// comparison section set wider than the reading column so the table keeps its
// columns at every width, and a close that hands the reader to the clause
// library for the underlying text.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import type { NativeRouteProps } from "@/components/native/registry";

export default function VsMatterPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main" className="compare-page">
        <div className="hero hero-center">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <RichText text={content.heroText} className="hero-text" />
            <div className="cta-row">
              {content.ctas?.map((cta) => (
                <a
                  key={cta.href}
                  className={cta.primary ? "button-primary" : "button-secondary"}
                  href={cta.href}
                >
                  {cta.label}
                </a>
              ))}
            </div>
          </div>
        </div>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        <section className="closing">
          <div className="container narrow">
            <h2>Read the clauses themselves</h2>
            <p>
              The comparison above points at clause numbers. Look one up to see
              the Chinese original and the English interpretation side by side.
            </p>
            <a className="button-primary" href="/clauses/">
              Open the clause library
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
