"use client";
// Pricing: plan cards are the page's object. The paid cards carry the real
// purchase buttons once the Worker's /api/pay/status reports the payment
// platform connected for this environment; until then they carry the honest
// "Checkout is being connected" state instead of a dead button. The
// monthly/yearly toggle still switches the prices shown.
// The approved comparison table renders below the cards; plans section facts
// are carried by the cards themselves.

import { useEffect, useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { RichText, PageFaq } from "@/components/site/Sections";
import type { PageSection } from "@/lib/content";
import { trackEvent } from "@/lib/events";
import type { NativeRouteProps } from "@/components/native/registry";

type Plan = { id: string; name: string; monthly: string; annual: string };

export default function PricingPage({ content, config }: NativeRouteProps) {
  const [period, setPeriod] = useState<"monthly" | "annual">("monthly");
  // Real checkout: the page asks the Worker's /api/pay/status whether the
  // payment platform is connected for this environment. Until it answers,
  // and whenever it answers "not connected", the paid cards carry the
  // honest "Checkout is being connected" state — never a dead button.
  const [payReady, setPayReady] = useState<boolean | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/pay/status")
      .then((response) => (response.ok ? response.json() : { keysBound: false }))
      .then((data: { keysBound?: boolean }) => {
        if (!cancelled) setPayReady(Boolean(data?.keysBound));
      })
      .catch(() => {
        if (!cancelled) setPayReady(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  function tierFor(plan: Plan): string {
    if (plan.id === "professional") return period === "annual" ? "pro-annual" : "pro";
    if (plan.id === "team") return period === "annual" ? "team-annual" : "team";
    return plan.id;
  }

  function buyLabel(plan: Plan): string {
    const price = plan.id === "draft-series-report" ? plan.monthly : period === "monthly" ? plan.monthly : plan.annual;
    const unit = plan.id === "draft-series-report" ? " once" : period === "monthly" ? "/month" : "/year";
    return `Buy ${plan.name} — ${price}${unit}`;
  }

  async function startCheckout(plan: Plan) {
    const tier = tierFor(plan);
    trackEvent("checkout_click", { plan: tier, period });
    setOpening(tier);
    setOpenError(null);
    try {
      const response = await fetch("/api/pay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: plan.id, billingPeriod: period === "annual" ? "year" : "month" }),
      });
      const data = (await response.json().catch(() => ({}))) as { checkoutUrl?: string; error?: string };
      if (response.ok && typeof data.checkoutUrl === "string" && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }
      if (response.status === 503 || data.error === "payments_not_ready" || data.error === "payment_not_connected") {
        setPayReady(false);
      } else {
        setOpenError(
          `Checkout could not start (the site answered “${data.error ?? `status ${response.status}`}”). Please try again.`,
        );
      }
    } catch {
      setOpenError("Checkout could not start — please try again.");
    }
    setOpening(null);
  }

  const plans = [
    {
      id: "free",
      name: "Free",
      monthly: "$0",
      annual: "$0",
      lead: "Read the site",
      points: [
        "Every explainer page, the timeline and the GB/T vs Matter comparison",
        "The clause library's public layer",
        "No account needed",
      ],
      cta: { label: "Start reading free", href: "/" },
    },
    {
      id: "professional",
      name: "Professional",
      monthly: "$19",
      annual: "$192",
      lead: "One standards-affairs manager",
      points: [
        "Full clause-level English text and interpretation of all 5 draft parts",
        "No waiting and no preview limits on the clause library",
        "1 seat",
      ],
      terms: {
        monthly: "then $19/month, cancel any time",
        annual: "billed $192/year — two months free against monthly",
      },
    },
    {
      id: "team",
      name: "Team",
      monthly: "$79",
      annual: "$792",
      lead: "Product, certification and legal together",
      points: [
        "The same full clause coverage as the single-seat plan",
        "5 seats, one shared interpretation",
      ],
      terms: {
        monthly: "then $79/month, cancel any time",
        annual: "billed $792/year — two months free against monthly",
      },
    },
    {
      id: "draft-series-report",
      name: "Draft Series Report",
      monthly: "$149 once",
      annual: "$149 once",
      lead: "A one-time written report",
      points: [
        "What each of the five mandatory drafts requires",
        "How the drafts differ from the issued parts",
        "Pay once, no subscription",
      ],
    },
  ];

  return (
    <>
      <SiteHeader config={config} />
      <main id="main" className="pricing-page">
        <div className="hero hero-center">
          <div className="container narrow">
            <h1>{content.h1}</h1>
            <RichText text={content.heroText} className="hero-text" />
          </div>
        </div>
        <section className="plans-section" aria-labelledby="plans-heading">
          <div className="container">
            <h2 id="plans-heading">{(content.sections ?? []).find((s) => s.id === "plans")?.title ?? "Plans"}</h2>
            <div className="period-toggle" role="group" aria-label="Billing period">
              <button
                type="button"
                className={period === "monthly" ? "toggle-button is-on" : "toggle-button"}
                aria-pressed={period === "monthly"}
                onClick={() => setPeriod("monthly")}
              >
                Monthly
              </button>
              <button
                type="button"
                className={period === "annual" ? "toggle-button is-on" : "toggle-button"}
                aria-pressed={period === "annual"}
                onClick={() => setPeriod("annual")}
              >
                Yearly
              </button>
            </div>
            <div className="plan-grid">
              {plans.map((plan) => (
                <article
                  key={plan.id}
                  className={plan.id === "professional" ? "plan-card is-featured" : "plan-card"}
                >
                  <h3>{plan.name}</h3>
                  <p className="plan-lead">{plan.lead}</p>
                  <p className="plan-price">
                    {period === "monthly" ? plan.monthly : plan.annual}
                    {plan.id === "professional" || plan.id === "team" ? (
                      <span className="plan-unit">
                        {period === "monthly" ? " /month" : " /year"}
                      </span>
                    ) : null}
                  </p>
                  <ul className="point-list">
                    {plan.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  {plan.id === "free" ? (
                    <a
                      className="button-secondary"
                      href={plan.cta?.href ?? "/clauses/"}
                    >
                      {plan.cta?.label ?? "Open the clause library"}
                    </a>
                  ) : payReady ? (
                    <a
                      data-shipsite-checkout
                      data-product={tierFor(plan)}
                      href={`/api/pay/checkout?plan=${plan.id}&billingPeriod=${period === "annual" ? "year" : "month"}`}
                      className="button-primary"
                      aria-busy={opening === tierFor(plan)}
                      onClick={(event) => {
                        event.preventDefault();
                        void startCheckout(plan);
                      }}
                    >
                      {opening === tierFor(plan) ? "Opening checkout…" : buyLabel(plan)}
                    </a>
                  ) : (
                    <span className="button-primary button-soon" aria-disabled="true">
                      Checkout is being connected
                    </span>
                  )}
                  {openError && plan.id !== "free" ? (
                    <p className="plan-error" role="status">{openError}</p>
                  ) : null}
                  {plan.terms ? (
                    <p className="plan-terms">
                      {period === "monthly" ? plan.terms.monthly : plan.terms.annual}
                    </p>
                  ) : null}
                </article>
              ))}
            </div>
            <p className="plans-smallprint">
              Reading China Smart Home Interoperability Standard Iish is free; paying buys
              speed and depth for a team that has to act on the standards. Prices in US
              dollars, charged through our payment provider, cancel any time.
            </p>
            {payReady ? (
              <p className="plans-restore">
                Already paid?{" "}
                <a data-shipsite-restore-purchase href="/contact/">
                  Restore your purchase
                </a>{" "}
                — write from the address on your receipt and include the order id printed
                on it; we look the purchase up on the payment platform for you.
              </p>
            ) : null}
          </div>
        </section>
        {(content.sections ?? [])
          .filter((section: PageSection) => section.id !== "plans")
          .map((section: PageSection) => (
            <section key={section.id} id={section.id} className="section">
              <div className="container">
                <h2>{section.title}</h2>
                {section.body ? <RichText text={section.body} /> : null}
                {section.table ? (
                  <div className="table-wrap">
                    <table>
                      {section.table.caption ? <caption>{section.table.caption}</caption> : null}
                      <thead>
                        <tr>
                          {section.table.columns.map((column) => (
                            <th key={column} scope="col">{column}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row.recordKey}>
                            {row.cells.map((cell, i) => (
                              <td key={i} scope={i === 0 ? "row" : undefined}>{cell}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {section.table.lastCheckedAt ? (
                      <p className="table-checked">
                        Checked <time dateTime={section.table.lastCheckedAt}>{section.table.lastCheckedAt}</time>
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>
          ))}
        <PageFaq faq={content.faq ?? []} />
      </main>
      <SiteFooter config={config} />
    </>
  );
}
