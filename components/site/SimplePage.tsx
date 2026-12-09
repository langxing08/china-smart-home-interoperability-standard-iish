import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq } from "@/components/site/PageSections";
import RichText from "@/components/site/RichText";
import type { PageSection } from "@/lib/content";
import type { NativeRouteProps } from "@/components/native/registry";

// Shared body renderer for the site's inner pages: hero, approved sections in
// order, FAQ, and a closing action when the copy carries one. Pages that need
// their own composition (home, clauses, pricing, contact) do not use this.
export default function SimplePage({ content, config, route, closing }: NativeRouteProps & {
  closing?: { title: string; body: string; label: string; href: string };
}) {
  const sections: PageSection[] = content.sections ?? [];
  const ctas = (content as { ctas?: { label: string; href: string; primary?: boolean }[] }).ctas ?? [];
  const closingCta = ctas.find((c) => c.href.startsWith("/"));
  return (
    <>
      <SiteHeader config={config} currentPath={route.path} />
      <main id="main">
        <section className="hero" aria-labelledby="page-h1">
          <div className="container">
            <h1 id="page-h1">{content.h1}</h1>
            {content.heroText ? <RichText className="lead" text={content.heroText} /> : null}
          </div>
        </section>
        <PageSections sections={sections} />
        <PageFaq faq={content.faq ?? []} />
        {closing ? (
          <section role="region" className="closing" aria-label={closing.title}>
            <div className="container">
              <h2>{closing.title}</h2>
              <RichText className="section-lead" text={closing.body} />
              <a className="btn-primary" href={closing.href}>{closing.label}</a>
            </div>
          </section>
        ) : closingCta ? (
          <section role="region" className="closing" aria-label={closingCta.label}>
            <div className="container">
              <a className="btn-primary" href={closingCta.href}>{closingCta.label}</a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
