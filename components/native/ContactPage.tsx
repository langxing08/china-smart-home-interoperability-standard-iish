"use client";

import { useState } from "react";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { PageSections } from "@/components/site/PageSections";
import RichText from "@/components/site/RichText";
import type { NativeRouteProps } from "@/components/native/registry";

// The contact page's first screen is the form itself: email, topic, message,
// send. The approved sections below answer what to write about and what the
// site cannot help with.
export default function ContactPage({ content, config }: NativeRouteProps) {
  const [status, setStatus] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          topic: String(data.get("topic") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && body.ok) {
        setStatus("Your message was stored. A reply goes to the email you gave, usually within a few days.");
        form.reset();
      } else if (body.error === "rate_limited") {
        setStatus("Too many messages from this browser just now. Please try again later.");
      } else if (body.error === "invalid_input") {
        setStatus("Please check your email address and message, then send again.");
      } else {
        setStatus("The message could not be stored. Please try again later.");
      }
    } catch {
      setStatus("The message could not be sent. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  const sections = content.sections ?? [];

  return (
    <>
      <SiteHeader config={config} currentPath="/contact/" />
      <main id="main">
        <section className="hero" aria-labelledby="page-h1">
          <div className="container">
            <h1 id="page-h1">{content.h1}</h1>
            {content.heroText ? <RichText className="lead" text={content.heroText} /> : null}
          </div>
        </section>
        <section className="ss-section" aria-labelledby="contact-form-heading">
          <div className="container section-grid">
            <div className="section-body">
              <h2 id="contact-form-heading">Write to the site</h2>
              <form
                className="contact-form surface-card"
                data-shipsite-contact
                onSubmit={send}
                aria-busy={busy || undefined}
              >
                <div className="form-field">
                  <label htmlFor="contact-email">Your email, for the reply</label>
                  <input type="email" id="contact-email" name="email" required autoComplete="email" />
                </div>
                <div className="form-field">
                  <label htmlFor="contact-topic">Topic</label>
                  <select id="contact-topic" name="topic" defaultValue="wrong-result">
                    <option value="wrong-result">A result that looks wrong</option>
                    <option value="missing-clause">A missing clause or feature</option>
                    <option value="billing">A plan or billing question</option>
                    <option value="privacy">A privacy or deletion request</option>
                    <option value="other">Something else</option>
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="contact-message">Your message</label>
                  <textarea id="contact-message" name="message" rows={6} required />
                </div>
                <button type="submit" className="btn-primary contact-send" disabled={busy}>
                  Send the message
                </button>
                <p className="contact-status" data-shipsite-status role="status" aria-live="polite">
                  {status}
                </p>
              </form>
            </div>
          </div>
        </section>
        <PageSections sections={sections} />
        <section role="region" className="closing" aria-label="Back to the clause library">
          <div className="container">
            <a className="btn-primary" href="/clauses/">Back to the clause library</a>
          </div>
        </section>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
