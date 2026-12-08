// Contact: the form is the page's job, so it leads; the approved sections and
// FAQ follow it.

import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq, RichText } from "@/components/site/Sections";
import ContactForm from "@/components/site/ContactForm";
import type { NativeRouteProps } from "@/components/native/registry";

export default function ContactPage({ route, content, config }: NativeRouteProps) {
  const currentPath = route.path;
  return (
    <>
      <SiteHeader config={config} currentPath={currentPath} />
      <main id="main" className="contact-page">
        <div className="hero hero-center">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <RichText text={content.heroText} className="hero-text" />
          </div>
        </div>
        <article>
        <section className="section" id="write-to-us">
          <div className="container contact-grid">
            <div>
              <ContactForm />
            </div>
          </div>
        </section>
        <PageSections sections={content.sections ?? []} />
        <PageFaq faq={content.faq ?? []} />
        </article>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
