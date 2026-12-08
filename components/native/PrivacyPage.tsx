// Legal pages share one quiet skeleton: a muted lead band, then the policy's
// sections in approved order, then the FAQ. Each legal page is its own
// component file; the treatment stays deliberately plain.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import type { NativeRouteProps } from "@/components/native/registry";

export default function PrivacyPage({ route, content, config }: NativeRouteProps) {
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
        <article>
          <PageSections sections={content.sections ?? []} />
          {content.faq && content.faq.length > 0 ? <PageFaq faq={content.faq} /> : null}
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
