// The standards index: what the IISH series is, then each page of it in
// order, with a sticky mini-contents so a researcher can jump straight to the
// part they need. Its skeleton is the directory page: contents rail on the
// left of the hero, sections below in approved order.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import type { NativeRouteProps } from "@/components/native/registry";

export default function StandardsPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main">
        <div className="hero hero-directory">
          <div className="container hero-directory-grid">
            <div className="hero-copy">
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
            <nav className="page-contents" aria-label="On this page">
              <h2>On this page</h2>
              <ul>
                {(content.sections ?? []).map((section) => (
                  <li key={section.id}>
                    <a href={`#${section.id}`}>{section.title}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        <section className="closing">
          <div className="container narrow">
            <h2>Find the clause you need</h2>
            <p>
              Search the clause library by number or topic to read the Chinese
              original beside its English interpretation.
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
