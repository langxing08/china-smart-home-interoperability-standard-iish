"use client";

import { useState } from "react";
import { InlineText } from "@/components/InlineText";
import type { PlanBilling, PlanTier } from "@/lib/content";

export type { PlanBilling, PlanTier };

/** The pricing page's billing-cycle switcher (owner decision 2026-12-10): one
 *  toggle, the same three cards for both cycles. Yearly cards show the yearly
 *  total and the per-month equivalent so yearly reads cheaper. Each paid card's
 *  button goes to checkout for the cycle the toggle picked. */
export default function PlanCards({
  plans,
  billing,
}: {
  plans: PlanTier[];
  billing?: PlanBilling;
}) {
  const defaultCycle: "monthly" | "yearly" =
    billing?.default === "yearly" ? "yearly" : "monthly";
  const [cycle, setCycle] = useState<"monthly" | "yearly">(defaultCycle);
  const options: PlanBilling["options"] =
    billing?.options ?? [
      { value: "monthly", label: "Monthly" },
      { value: "yearly", label: "Yearly" },
    ];

  return (
    <>
      {billing ? (
        <div className="billing-toggle" role="group" aria-label={billing.legend}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={`chip chip--link billing-toggle__option${cycle === option.value ? " billing-toggle__option--on" : ""}`}
              aria-pressed={cycle === option.value}
              onClick={() => setCycle(option.value)}
            >
              {option.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="plans-grid">
        {plans.map((plan) => {
          const price = plan.price[cycle];
          const isFree = !plan.paid;
          return (
            <div className={`card plan-card${isFree ? "" : " plan-card--paid"}`} key={plan.name}>
              <h2 className="plan-card__name">{plan.name}</h2>
              <p className="plan__price">
                {price.amount} <span>per {price.per}</span>
              </p>
              {price.equivalent ? (
                <p className="plan-card__equivalent">
                  {price.equivalent}
                  {price.note ? <span className="plan-card__note"> · {price.note}</span> : null}
                </p>
              ) : null}
              <p className="plan-card__body">
                <InlineText text={plan.bodies[cycle]} />
              </p>
              {isFree ? (
                <a className="btn btn--ghost" href="/clauses/">Search the library free</a>
              ) : plan.tier?.[cycle] ? (
                <a
                  className="btn"
                  href={`/api/pay/checkout?plan=${plan.tier[cycle]}`}
                  data-shipsite-checkout
                  data-product={plan.tier[cycle]}
                  data-shipsite-cta
                  data-shipsite-moment="page"
                  data-shipsite-offer={plan.tier[cycle]}
                >
                  Subscribe — {price.amount} per {price.per}
                </a>
              ) : (
                <p className="plan-card__soon chip">Coming soon</p>
              )}
            </div>
          );
        })}
      </div>
      <p className="plan-manage">
        Already paying?{" "}
        <a href="/api/pay/portal" data-shipsite-billing-portal>
          Manage or cancel your subscription
        </a>{" "}
        — the billing portal takes your purchase email; cancellations run to the end of the period you paid for.
      </p>
    </>
  );
}
