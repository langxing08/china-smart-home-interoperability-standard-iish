// Terms of Service: the legal skeleton — muted lead band, sections in
// approved order, FAQ — with the contract's own words.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import type { NativeRouteProps } from "@/components/native/registry";

export default function TermsPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main" className="legal-page">
        <div className="hero hero-legal">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <RichText text={content.heroText} className="hero-text" />
          </div>
        </div>
        <PageSections sections={content.sections ?? []} />
        {content.faq && content.faq.length > 0 ? <PageFaq faq={content.faq} /> : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
