"use client";

// The change-alert signup: an email address that the site's own Worker stores
// (POST /api/alerts/subscribe, backend/api.mjs handleAlerts, D1
// alert_subscribers) so the editors can write when the standard's dates,
// numbers or status change. The status line says only what actually happened.

import { useState } from "react";

type Status = { ok: boolean; text: string } | null;

export default function AlertsSignup() {
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = String(
      new FormData(event.currentTarget).get("email") ?? "",
    ).trim();
    setBusy(true);
    setStatus(null);
    try {
      const response = await fetch("/api/alerts/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, alerts: "standard-release" }),
      });
      const data = (await response.json().catch(() => null)) as
        | { ok?: boolean }
        | null;
      if (response.ok && data?.ok) {
        setStatus({
          ok: true,
          text: "You're on the list. We'll email this address when the standard's numbers, dates or status change.",
        });
      } else if (response.status === 400) {
        setStatus({
          ok: false,
          text: "That email address doesn't look right — check it and try again.",
        });
      } else {
        setStatus({
          ok: false,
          text: "The address could not be stored. Please try again in a moment.",
        });
      }
    } catch {
      setStatus({
        ok: false,
        text: "The subscription could not be sent — check your connection and try again.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="alerts-form"
      data-capability="change-alerts"
      data-operation="subscribe"
      data-state={status ? (status.ok ? "success" : "error") : "idle"}
      onSubmit={onSubmit}
    >
      <label className="alerts-label" htmlFor="alerts-email">
        Email address
      </label>
      <div className="alerts-row">
        <input
          id="alerts-email"
          type="email"
          name="email"
          data-tool-input="email"
          required
          autoComplete="email"
          placeholder="you@company.com"
        />
        <button type="submit" className="button-primary" aria-busy={busy}>
          {busy ? "Subscribing…" : "Subscribe"}
        </button>
      </div>
      <p
        className="alerts-status"
        data-shipsite-status
        role="status"
        aria-live="polite"
        data-state={status ? (status.ok ? "success" : "error") : "idle"}
      >
        {status?.text ?? ""}
      </p>
    </form>
  );
}
