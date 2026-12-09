import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq } from "@/components/site/PageSections";
import RichText from "@/components/site/RichText";
import type { PageSection } from "@/lib/content";
import type { NativeRouteProps } from "@/components/native/registry";

// The pricing page is its own composition: the plans section renders as plan
// cards, the comparison table and FAQ follow as approved. Payments are not
// connected yet, so no plan carries a buy control; paid plans say so.
type Cta = { label: string; href: string; primary?: boolean };

function PlanCards({ items }: { items: { title: string; body: string }[] }) {
  return (
    <div className="plan-grid">
      {items.map((item) => (
        <div key={item.title} className="plan-card">
          <h3>{item.title}</h3>
          <RichText className="plan-body" text={item.body} />
        </div>
      ))}
    </div>
  );
}

export default function PricingPage({ content, config }: NativeRouteProps) {
  const sections: PageSection[] = (content.sections ?? []) as PageSection[];
  const ctas: Cta[] = (content as { ctas?: Cta[] }).ctas ?? [];
  const closingCta = ctas.find((c) => c.href.startsWith("/"));
  const rendered = sections.map((section) =>
    section.id === "plans" ? (
      <section key={section.id} role="region" className="section" aria-label={section.title}>
        <div className="container">
          <h2>{section.title}</h2>
          <RichText className="section-lead" text={section.body} />
          <PlanCards items={section.items ?? []} />
        </div>
      </section>
    ) : (
      <PageSections key={section.id} sections={[section]} />
    ),
  );
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <section className="hero" aria-labelledby="page-h1">
          <div className="container">
            <h1 id="page-h1">{content.h1}</h1>
            {content.heroText ? <RichText className="lead" text={content.heroText} /> : null}
          </div>
        </section>
        {rendered}
        <PageFaq faq={content.faq ?? []} />
        {closingCta ? (
          <section role="region" className="closing" aria-label={closingCta.label}>
            <div className="container">
              <a className="btn-primary" href={closingCta.href}>
                {closingCta.label}
              </a>
            </div>
          </section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
