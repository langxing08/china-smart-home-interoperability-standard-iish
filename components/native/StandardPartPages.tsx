// The six /standards/<part>/ pages are index records for one part of the
// series: title, status line, and the part's approved sections in order.
// One renderer, one named export per part, so each route keeps its own file
// entry in the registry without six copies of the markup.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import UpgradeCard from "@/components/site/UpgradeCard";
import type { NativeRouteProps } from "@/components/native/registry";

function PartPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main" className="part-page">
        <div className="hero hero-legal">
          <div className="container narrow">
            <nav className="breadcrumb" aria-label="Where you are">
              <a href="/standards/">Standards</a>
              <span aria-hidden="true"> › </span>
              <span>{content.h1}</span>
            </nav>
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
        {/* The part page is the free preview layer; once it has been read to
            its end, the paid-intent entrance shows here, before the FAQ. */}
        <div className="container narrow">
          <UpgradeCard context="part-preview" />
        </div>
        {content.faq && content.faq.length > 0 ? <PageFaq faq={content.faq} /> : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}

export function StandardsSeriesOfMandatoryNationalStandardsForSmartHomeInterconnectionAndInteroperabilityPage(
  props: NativeRouteProps,
) {
  return <PartPage {...props} />;
}

export function StandardsInterconnectionAndIntercommunicationOfSmartHomePart1RequirementsForLanAccessPage(
  props: NativeRouteProps,
) {
  return <PartPage {...props} />;
}

export function StandardsInterconnectionAndIntercommunicationOfSmartHomePart4ThingModelPage(
  props: NativeRouteProps,
) {
  return <PartPage {...props} />;
}

export function StandardsInterconnectionAndIntercommunicationOfSmartHomePart5SecuritySpecificationsPage(
  props: NativeRouteProps,
) {
  return <PartPage {...props} />;
}

export function StandardsUnifiedSmartHomeInterconnectionSeriesStandardsOneconnectPage(
  props: NativeRouteProps,
) {
  return <PartPage {...props} />;
}

export function StandardsSmartHomeInterconnectionStandardPage(props: NativeRouteProps) {
  return <PartPage {...props} />;
}
