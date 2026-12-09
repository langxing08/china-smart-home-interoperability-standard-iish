import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections, PageFaq } from "@/components/site/PageSections";
import RichText from "@/components/site/RichText";
import type { PageSection } from "@/lib/content";
import type { NativeRouteProps } from "@/components/native/registry";

// The pricing page is its own composition: the plans section renders as plan
// cards, the comparison table and FAQ follow as approved. Each paid plan's
// card carries its own checkout link straight to that tier's checkout.
type Cta = { label: string; href: string; primary?: boolean };

// Match a card's approved title to its tier by the plan name before the
// dash ("Pro — $79/month …" → "pro").
const TIER_BY_PLAN_TITLE: Record<string, string> = {
  "Free": "",
  "Pro": "pro",
  "Team": "team",
  "Single Part": "single-part",
  "All Five Parts": "all-five-parts",
};
const ANNUAL_BY_TITLE: Record<string, { tier: string; label: string }> = {
  "Pro": { tier: "pro-annual", label: "Or buy Pro annual — $790/year" },
  "Team": { tier: "team-annual", label: "Or buy Team annual — $1990/year" },
};

function PlanCards({ items }: { items: { title: string; body: string }[] }) {
  return (
    <div className="plan-grid">
      {items.map((item) => {
        const name = Object.keys(TIER_BY_PLAN_TITLE).find((k) => item.title.startsWith(k));
        const tier = name ? TIER_BY_PLAN_TITLE[name] : undefined;
        const annual = name ? ANNUAL_BY_TITLE[name] : undefined;
        return (
          <div key={item.title} className={tier ? "plan-card plan-card-paid" : "plan-card"}>
            <h3>{item.title}</h3>
            <RichText className="plan-body" text={item.body} />
            {tier ? (
              <>
                <a
                  className="btn-primary plan-cta"
                  href={`/api/pay/checkout?plan=${tier}`}
                  data-shipsite-checkout
                  data-product={tier}
                >
                  Buy {name}
                </a>
                {annual ? (
                  <a
                    className="plan-annual"
                    href={`/api/pay/checkout?plan=${annual.tier}`}
                    data-shipsite-checkout
                    data-product={annual.tier}
                  >
                    {annual.label}
                  </a>
                ) : null}
              </>
            ) : (
              <a className="btn-secondary plan-cta" href="/clauses/">
                Start free
              </a>
            )}
          </div>
        );
      })}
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
      <SiteHeader config={config} currentPath="/pricing/" />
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
