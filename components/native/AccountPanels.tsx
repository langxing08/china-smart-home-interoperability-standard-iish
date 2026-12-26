"use client";

// The account page's live panels: the signed-in visitor's plan and subscription
// entry, and the Restore-purchase order lookup by email (no session needed —
// the owner's P0: an order recorded by the payment webhook must be findable by
// the buyer's email whether or not they are signed in).
// Owner request orq_rc2ok4fr2v: route restored, plan/order records, Restore
// purchase lookup, subscription management entry, graceful degradation, empty state.

import { useState } from "react";

import { useAccount } from "@/components/AccountArea";

import type { Account } from "@/components/AccountArea";

/** The pricing contract's display names for the tier ids the API returns. */
const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  pro: "Basic (1 seat)",
  "pro-annual": "Basic (1 seat)",
  team: "Pro (5 seats)",
  "team-annual": "Pro (5 seats)",
  // Pre-rename ids some older sessions still carry.
  professional: "Basic (1 seat)",
  "professional-annual": "Basic (1 seat)",
  basic: "Basic (1 seat)",
  "basic-annual": "Basic (1 seat)",
};

export function planDisplayName(planId: string): string {
  return PLAN_NAMES[planId.trim().toLowerCase()] ?? planId;
}

type RestoredOrder = {
  tier: string;
  status: string;
  amount_usd_cents?: number;
  billing_period?: string;
  provider?: string;
  created_at?: string;
  order_ref?: string;
};

function money(cents?: number): string {
  if (typeof cents !== "number") return "";
  return `$${(cents / 100).toFixed(2)}`;
}

function orderDate(value?: string): string {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString().slice(0, 10);
}

/** The signed-in visitor's plan card: plan name, seats, subscription entry. */
function PlanCard() {
  const account = useAccount();

  if (account.status === "loading") {
    return <p className="small">Checking your plan…</p>;
  }

  if (account.status !== "signed-in") {
    return (
      <div>
        <p className="lead" style={{ margin: 0 }}>
          You are not signed in. Use the sign-in button in the header — your plan attaches to the
          email you paid with, and signing in shows it here.
        </p>
        <p className="small" style={{ marginTop: 12 }}>
          Not signed in yet, or paid with a different email? Use the order lookup below: it finds
          your orders by email alone, no sign-in needed.
        </p>
      </div>
    );
  }

  const plan = planDisplayName(account.plan);
  return (
    <div>
      <p className="lead" style={{ margin: 0 }}>
        Plan: {plan}
        {account.plan === "team" || account.plan === "team-annual" ? " — 5 seats, each seat with its own sign-in" : ""}
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12 }}>
        {account.subscription ? (
          <a className="btn" href="/api/pay/portal">Manage subscription</a>
        ) : null}
        <a className={account.subscription ? "btn btn--ghost" : "btn"} href="/pricing/">
          {account.subscription ? "Change plan" : "See plans and prices"}
        </a>
      </div>
    </div>
  );
}

/** The Restore-purchase card: find orders by email, no sign-in. */
function RestoreCard() {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState<string | null>(null);
  const [orders, setOrders] = useState<RestoredOrder[] | null>(null);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    setError(null);
    setPending(true);
    try {
      const response = await fetch("/api/account/restore", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email: value }),
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error === "invalid_email" ? "Enter a valid email address." : "The lookup did not answer. Please try again.");
        setOrders(null);
        setSearched(null);
        return;
      }
      const body = (await response.json().catch(() => null)) as { orders?: RestoredOrder[] } | null;
      setOrders(Array.isArray(body?.orders) ? body!.orders! : []);
      setSearched(value);
    } catch {
      setError("The lookup did not answer. Please try again.");
      setOrders(null);
      setSearched(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <div className="tool__field">
        <label htmlFor="restore-email">The email you paid with</label>
        <input
          id="restore-email"
          className="tool__input"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="you@example.com"
          required
        />
        {error ? <p className="small" role="alert" style={{ color: "var(--danger, #b3261e)", margin: "8px 0 0" }}>{error}</p> : null}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, alignItems: "center" }}>
        <button className="btn" type="submit" disabled={pending}>
          {pending ? "Looking up…" : "Find my orders"}
        </button>
      </div>
      <div aria-live="polite" style={{ marginTop: 16 }}>
        {orders !== null && searched !== null ? (
          orders.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <caption className="table-caption">Orders we found for {searched}</caption>
                <thead>
                  <tr>
                    <th scope="col">Plan</th>
                    <th scope="col">Status</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Period</th>
                    <th scope="col">Date</th>
                    <th scope="col">Reference</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order, index) => (
                    <tr key={`${order.order_ref ?? ""}-${index}`}>
                      <td>{order.tier}</td>
                      <td>{order.status}</td>
                      <td>{money(order.amount_usd_cents)}</td>
                      <td>{order.billing_period ?? ""}</td>
                      <td>{orderDate(order.created_at)}</td>
                      <td>{order.order_ref ?? ""}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="small" style={{ margin: 0 }}>
              No orders found for {searched}. If you paid very recently, the payment provider may
              still be delivering the confirmation — try again in a few minutes. Paid with another
              address? Look that one up instead.
            </p>
          )
        ) : null}
      </div>
    </form>
  );
}

/** Both panels, rendered on the account page between the intro and the FAQ. */
export default function AccountPanels() {
  return (
    <>
      <section className="card" id="your-plan" aria-labelledby="your-plan-title">
        <h2 id="your-plan-title">Your plan and subscription</h2>
        <PlanCard />
      </section>
      <section className="card" id="restore-purchase" aria-labelledby="restore-purchase-title">
        <h2 id="restore-purchase-title">Restore purchase — find your orders by email</h2>
        <p className="small" style={{ marginTop: 0 }}>
          Every order is recorded when the payment provider confirms it. Enter the email address you
          paid with to see your orders — no sign-in needed.
        </p>
        <RestoreCard />
      </section>
    </>
  );
}
