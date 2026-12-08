// Refund & cancellation policy: the legal skeleton with the policy's own
// sections and FAQ in approved order.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import type { NativeRouteProps } from "@/components/native/registry";

export default function RefundPolicyPage({ route, content, config }: NativeRouteProps) {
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
