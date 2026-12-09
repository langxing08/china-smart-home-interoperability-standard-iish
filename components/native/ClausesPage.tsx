import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq } from "@/components/site/PageSections";
import ClauseLookup from "@/components/native/ClauseLookup";
import RichText from "@/components/site/RichText";
import type { NativeRouteProps } from "@/components/native/registry";

// The clause library page: the lookup tool first, then how the library is
// built, then the questions, ending back at the tool.
export default function ClausesPage({ content, config }: NativeRouteProps) {
  return (
    <>
      <SiteHeader config={config} currentPath="/clauses/" />
      <main id="main">
        <section className="hero" aria-labelledby="clauses-h1">
          <div className="container">
            <h1 id="clauses-h1">{content.h1}</h1>
            <RichText className="lead" text={content.heroText ?? ""} />
          </div>
        </section>
        <section role="region" className="tool-section" aria-label="Clause lookup">
          <div className="container">
            <ClauseLookup />
          </div>
        </section>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        <section role="region" className="closing" aria-label="Back to the tool">
          <div className="container">
            <h2>Search the clause library</h2>
            <p>By clause number, English keyword or Chinese term — the top match reads side by side with its original.</p>
            <a className="btn-primary" href="#lookup">Look up a clause</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
