"use client";

// The account page: plan, subscription, purchase history, recovery.
//  - The plan and subscription state come from GET /api/auth/me (via the
//    shared useAccount store the header uses, so the page and the header
//    never disagree).
//  - Orders come from GET /api/account/orders: the Worker's real `orders`
//    rows for the session email — real rows only, never fabricated.
//  - A visitor who paid as a guest can bind a purchase to their account by
//    signing in with the same address, or look up what was bought with an
//    address through POST /api/account/restore (rows whose email matches).
//  - "Manage subscription" goes to /api/pay/portal; the Worker answers a
//    plain-language notice when the payment service is not connected yet,
//    never a raw error.

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Section } from "@/components/Layout";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import { InlineText } from "@/components/InlineText";
import { AccountAreaView, signOut, useAccount, type Account } from "@/components/AccountArea";
import { leadParts } from "@/components/native/SectionLead";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

type OrderRow = {
  id?: string;
  tier_id: string;
  status: string;
  amount_usd_cents?: number | null;
  provider?: string | null;
  created_at: number | string;
  updated_at?: number | string | null;
};

// The tier names the site sells under (owner decision: the three plans are
// Free, Basic, Pro; the contract tier ids pro/pro-annual are Basic,
// team/team-annual are Pro).
const PLAN_NAMES: Record<string, string> = {
  free: "Free",
  pro: "Basic",
  "pro-annual": "Basic",
  team: "Pro",
  "team-annual": "Pro",
  basic: "Basic",
  "basic-annual": "Basic",
  professional: "Basic",
  "professional-annual": "Basic",
};

function planName(tierId: string): string {
  const id = String(tierId ?? "").trim();
  return PLAN_NAMES[id] ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : "—");
}

function usd(cents: number | null | undefined): string {
  const value = typeof cents === "number" && Number.isFinite(cents) ? cents / 100 : 0;
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
}

function orderDate(value: number | string): string {
  const ms = typeof value === "number" ? value : Date.parse(String(value));
  if (!Number.isFinite(ms)) return String(value);
  return new Date(ms).toISOString().slice(0, 10);
}

function statusLabel(status: string): string {
  const id = String(status ?? "").trim().toLowerCase();
  const names: Record<string, string> = {
    paid: "Paid", complete: "Paid", completed: "Paid", settled: "Paid", active: "Active",
    pending: "Pending", refunded: "Refunded", canceled: "Cancelled", cancelled: "Cancelled", failed: "Failed",
  };
  return names[id] ?? (id ? id.charAt(0).toUpperCase() + id.slice(1) : "—");
}

// The clause-library free preview: the same allowance the clause finder
// enforces (3 readings, the same storage key), shown per the pricing contract.
const FREE_PREVIEW_LIMIT = 3;
const READ_KEY = "shipsite_free_read";

function freePreviewUsed(): number {
  try {
    const raw = window.localStorage.getItem(READ_KEY);
    const ids = raw ? JSON.parse(raw) : [];
    return Array.isArray(ids) ? ids.length : 0;
  } catch {
    return 0;
  }
}

function OrdersTable({ rows }: { rows: OrderRow[] }) {
  return (
    <div className="table-wrap">
      <table className="data-table">
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Amount</th>
            <th scope="col">Plan</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.id ?? i}>
              <td scope="row">{orderDate(row.created_at)}</td>
              <td>{usd(row.amount_usd_cents)}</td>
              <td>{planName(row.tier_id)}</td>
              <td>{statusLabel(row.status)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RestoreForm() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<OrderRow[] | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setRows(null);
    setBusy(true);
    try {
      const response = await fetch("/api/account/restore", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ email }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.ok) {
        setError(body?.error === "invalid_input" ? "Enter a valid email address." : "The lookup could not run just now. Please try again.");
        return;
      }
      setRows(Array.isArray(body.orders) ? body.orders : []);
    } catch {
      setError("The lookup could not run just now. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="ss-restore" onSubmit={submit}>
      <label htmlFor="restore-email">The email address you paid with</label>
      <div className="ss-restore-row">
        <input
          id="restore-email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
        <button type="submit" className="btn" disabled={busy}>{busy ? "Looking…" : "Look up purchases"}</button>
      </div>
      {error ? <p className="ss-field-error" role="alert">{error}</p> : null}
      {rows && rows.length > 0 ? (
        <>
          <p className="small">Purchases recorded for this address:</p>
          <OrdersTable rows={rows} />
          <p className="small">Sign in with this same address and these purchases attach to your account automatically.</p>
        </>
      ) : null}
      {rows && rows.length === 0 ? (
        <p className="small">No purchase is recorded for this address. If you paid with a different address, try that one; if the charge went through but nothing is here, <a href="/contact/">write to us</a> with the payment email and date.</p>
      ) : null}
    </form>
  );
}

function AccountSignedIn({ account }: { account: Extract<Account, { status: "signed-in" }> }) {
  const { user, plan, subscription } = account;
  const [orders, setOrders] = useState<OrderRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [previewUsed, setPreviewUsed] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/account/orders", { credentials: "same-origin", headers: { accept: "application/json" }, cache: "no-store" })
      .then(async (response) => {
        const body = await response.json().catch(() => null);
        if (!alive) return;
        if (response.ok && body?.ok && Array.isArray(body.orders)) setOrders(body.orders);
        else setFailed(true);
      })
      .catch(() => { if (alive) setFailed(true); });
    setPreviewUsed(freePreviewUsed());
    return () => { alive = false; };
  }, []);

  return (
    <Section id="your-plan" title="Your plan and purchase history">
      <div className="ss-account-card">
        <p className="ss-account-plan">
          <strong>{planName(plan)}</strong>
          <span className="small">{subscription ? "Paid subscription, active" : "Free plan"}</span>
        </p>
        <p className="small">{user.email}</p>
        <p className="small">
          Clause-library free preview: {previewUsed === null ? "—" : `${Math.min(previewUsed, FREE_PREVIEW_LIMIT)} of ${FREE_PREVIEW_LIMIT}`} free readings used in this browser
          {previewUsed !== null && previewUsed >= FREE_PREVIEW_LIMIT ? " — the free preview is used up here" : ""}.
        </p>
        {subscription ? (
          <p><a className="btn" href="/api/pay/portal" data-shipsite-billing-portal="true">Manage subscription</a></p>
        ) : plan === "free" ? (
          <p><a className="btn" href="/pricing/">See plans and prices</a></p>
        ) : null}
        <p><button type="button" className="btn" data-shipsite-sign-out="true" onClick={() => { void signOut(); }}>Sign out</button></p>
      </div>

      <h3>Purchase history</h3>
      {orders === null ? (
        <p className="small">{failed ? "Your order history could not be read just now. Please reload the page." : "Reading your purchase history…"}</p>
      ) : orders.length === 0 ? (
        <div className="ss-empty-orders">
          <p>You have no purchases yet. After you buy a plan, every order appears here with its date, amount and status.</p>
          <p><a href="/pricing/">Compare the plans and prices</a></p>
        </div>
      ) : (
        <OrdersTable rows={orders} />
      )}
    </Section>
  );
}

export default function AccountPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const account = useAccount();
  const others = content.sections.filter((s) => s.id !== "your-plan");

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
        </Section>

        {account.status === "loading" ? (
          <Section id="account-state">
            <p className="small">Checking your session…</p>
          </Section>
        ) : null}

        {account.status === "signed-out" ? (
          <Section id="sign-in" title="Sign in to see your plan and purchases">
            <AccountAreaView account={account} layout="list" planName={planName} />
            <p className="small">
              Your plan, your purchase history and your subscription management live behind the sign-in above.
              Paid as a guest? The lookup below finds the purchases made with an email address — sign in with that
              same address afterwards and they attach to your account.
            </p>
          </Section>
        ) : null}

        {account.status === "signed-in" ? <AccountSignedIn account={account} /> : null}

        <Section id="recover" title="Find a purchase by email">
          <p>Enter the address the payment was made with and the site shows the orders recorded for it. Nothing else is shown, and only you — or whoever holds that address — can run this lookup.</p>
          <RestoreForm />
        </Section>

        {others.map((section) => (
          <Section key={section.id} id={section.id} title={section.title} lead={leadParts(section.body)}>
            {section.items?.length ? (
              <ul className="ss-points">
                {section.items.map((item, i) => (
                  <li key={item.title ?? i}>
                    <div className="ss-point">
                      {item.title ? <strong className="ss-point-title">{item.title}</strong> : null}
                      <span><InlineText text={item.body} /></span>
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>
        ))}

        {content.faq?.length ? (
          <Section id="faq" title="Frequently asked questions">
            <div className="faq">
              {content.faq.map((qa) => (
                <details key={qa.question}>
                  <summary>{qa.question}</summary>
                  <div><InlineText text={qa.answer} /></div>
                </details>
              ))}
            </div>
          </Section>
        ) : null}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
