import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq } from "@/components/site/PageSections";
import ClauseLookup from "@/components/native/ClauseLookup";
import type { PageSection } from "@/lib/content";
import RichText from "@/components/site/RichText";
import type { NativeRouteProps } from "@/components/native/registry";

// The home page: the clause-lookup tool on the first screen, the five draft
// parts and the site's sections below it, ending back at the tool.
export default function HomePage({ content, config }: NativeRouteProps) {
  const sections: PageSection[] = content.sections ?? [];
  const draftSection = sections.find((s) => s.items?.length);
  return (
    <>
      <SiteHeader config={config} currentPath="/" />
      <main id="main">
        <section className="hero" aria-labelledby="home-h1">
          <div className="container">
            <h1 id="home-h1">{content.h1}</h1>
            <RichText className="lead" text={content.heroText ?? ""} />
          </div>
        </section>
        <section role="region" className="tool-section" aria-label="Clause lookup">
          <div className="container">
            <ClauseLookup />
          </div>
        </section>
        {draftSection ? (
          <section className="ss-section" aria-labelledby={`sec-${draftSection.id}`}>
            <div className="container">
              <h2 id={`sec-${draftSection.id}`}>{draftSection.title}</h2>
              {draftSection.body ? <p className="section-body-p">{draftSection.body}</p> : null}
              <div className="parts">
                {draftSection.items?.map((item) => (
                  <a className="part-card surface-card" key={item.title} href={`/standards/`}>
                    <strong>{item.title}</strong>
                    <RichText className="part-body" text={item.body ?? ""} />
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : null}
        <PageSections
          sections={sections.filter((s) => s.id !== draftSection?.id)}
        />
        <PageFaq faq={content.faq ?? []} />
        <section role="region" className="closing" aria-label="Back to the tool">
          <div className="container">
            <h2>Look up a clause now</h2>
            <p>Search the library by clause number or topic — the reading appears beside the original Chinese.</p>
            <a className="btn-primary" href="#lookup">Look up a clause</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
