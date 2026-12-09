// The home page: hero with the clause lookup tool beside the approved
// statement of what the site is, then the page's sections in approved order.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import ClauseLookup from "@/components/native/ClauseLookup";
import ContactForm from "@/components/site/ContactForm";
import AlertsSignup from "@/components/site/AlertsSignup";
import type { NativeRouteProps } from "@/components/native/registry";

export default function HomePage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main">
        <div className="hero">
          <div className="container hero-grid">
            <div className="hero-copy">
              <h1>{content.h1}</h1>
              <RichText text={content.heroText} className="hero-text" />
              <div className="cta-row">
                {content.ctas?.map((cta) =>
                  cta.primary ? (
                    <a key={cta.href} className="button-primary" href={cta.href}>
                      {cta.label}
                    </a>
                  ) : (
                    <a key={cta.href} className="button-secondary" href={cta.href}>
                      {cta.label}
                    </a>
                  ),
                )}
              </div>
            </div>
            <ClauseLookup id="lookup" language={config.language ?? "en"} />
          </div>
        </div>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        <section className="section" id="change-alerts">
          <div className="container narrow">
            <h2>Change alerts</h2>
            <p>
              The series is still being dated: Part 1 is in force, and the
              mandatory parts' numbers and effective dates are still pending.
              Leave an email address and the editors will write when the dates,
              numbers or status on this site change — nothing else, no
              marketing.
            </p>
            <AlertsSignup />
          </div>
        </section>
        <section className="section" id="contact">
          <div className="container narrow">
            <h2>Ask the editors</h2>
            <p>
              A clause that reads unclear, a part missing from the library, or
              licensing the interpretation dataset — send it here and the
              editors reply by email.
            </p>
            <div data-capability="contact-message">
              <ContactForm />
            </div>
          </div>
        </section>
        <section className="closing">
          <div className="container narrow">
            <h2>Look up a clause now</h2>
            <p>
              Type a clause number like 7.2, or a topic like binding or thing
              model, and read the original Chinese beside the English
              interpretation.
            </p>
            <a className="button-primary" href="#lookup">
              Go to the clause lookup
            </a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
