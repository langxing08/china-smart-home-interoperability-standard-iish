// The standards timeline: dates are the page's job, so the skeleton is a
// dated rail. The approved sections arrive in order and each one becomes an
// event on the rail; the FAQ and the closing sit after it.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, PageFaq } from "@/components/site/Sections";
import AlertsSignup from "@/components/site/AlertsSignup";
import type { PageSection } from "@/lib/content";
import type { NativeRouteProps } from "@/components/native/registry";

export default function TimelinePage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main" className="timeline-page">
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
        <section className="rail-section">
          <div className="container">
            <ol className="date-rail">
              {(content.sections ?? []).map((section: PageSection) => (
                <li key={section.id} id={section.id} className="rail-event">
                  <h2>{section.title}</h2>
                  {section.body ? <RichText text={section.body} /> : null}
                  {section.items ? (
                    <ul className="point-list">
                      {section.items.map((item) => (
                        <li key={item.title}>
                          <strong>{item.title}</strong>
                          <RichText text={item.body} />
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ol>
          </div>
        </section>
        <PageFaq faq={content.faq ?? []} />
        <section className="section" id="change-alerts">
          <div className="container narrow">
            <h2>Change alerts</h2>
            <p>
              Dates on this page move as the series lands. Leave an email
              address and the editors will write when a date, number or status
              here changes — nothing else, no marketing.
            </p>
            <AlertsSignup />
          </div>
        </section>
        <section className="closing">
          <div className="container narrow">
            <h2>Check a clause against the dates</h2>
            <p>
              Each entry above names clauses and parts. Look one up in the
              library to read the text those dates refer to.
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
