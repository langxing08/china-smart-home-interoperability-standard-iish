"use client";
import { InlineText } from "@/components/InlineText";

import { useState } from "react";
import { Section } from "@/components/Layout";
import { leadParts } from "@/components/native/SectionLead";
import { PageContent } from "@/lib/content";
import { SiteFooter, SiteHeader } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";

type Content = {
  title?: string;
  h1: string;
  description: string;
  heroText?: string;
  sections: {
    id: string;
    title?: string;
    body: string;
    items?: { title: string; body?: string; text?: string }[];
    table?: { headers?: string[]; columns?: string[]; rows: unknown[] };
  }[];
};

function rowCells(row: unknown): string[] {
  if (Array.isArray(row)) return row as string[];
  return (row as { cells: string[] }).cells;
}

function ContactForm() {
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setSending(true);
    setStatus("Sending…");
    try {
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") ?? ""),
          message: String(data.get("message") ?? ""),
        }),
      });
      const body = (await res.json().catch(() => ({}))) as { stored?: boolean; error?: string };
      if (res.ok && body.stored) {
        setStatus("Message received and stored. We reply to the address you left.");
        form.reset();
      } else {
        setStatus(body.error ? `Could not store the message: ${body.error}` : "Could not store the message. Please try again.");
      }
    } catch {
      setStatus("Could not reach the server. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="panel contact-form" data-shipsite-contact onSubmit={submit}>
      <div className="field">
        <label htmlFor="contact-email">Your email (for the reply)</label>
        <input id="contact-email" type="email" name="email" required autoComplete="email" />
      </div>
      <div className="field">
        <label htmlFor="contact-message">Message</label>
        <textarea id="contact-message" name="message" required minLength={10}
          placeholder="Clause number, what you saw, what you expected…" />
      </div>
      <button className="btn" type="submit" aria-disabled={sending ? "true" : undefined} aria-busy={sending}>
        {sending ? "Sending…" : "Send the message"}
      </button>
      <p className="contact-form__status" data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}

export default function ContactPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const [first, ...rest] = content.sections;
  const lastUpdated = (content as { lastUpdated?: string }).lastUpdated;
  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <Section id="top" level={1}>
          <h1>{content.h1}</h1>
          {content.heroText ? <p className="lead"><InlineText text={content.heroText} /></p> : null}
          {lastUpdated ? <p className="small">Last updated: <time dateTime={lastUpdated}>{lastUpdated}</time></p> : null}
        </Section>
        {first ? (
          <Section id={first.id} title={first.title} lead={leadParts(first.body)}>
            <ul className="ss-points">
              {first.items?.map((item, i) => (
                <li key={item.title ?? i}>
                  <div className="ss-point">
                    {item.title ? <strong className="ss-point-title">{item.title}</strong> : null}
                    <span><InlineText text={item.body} /></span>
                  </div>
                </li>
              ))}
            </ul>
            <ContactForm />
          </Section>
        ) : null}
        {rest.map((section) => (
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
            {section.table ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr>{section.table.columns.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead>
                  <tbody>
                    {section.table.rows.map((row, i) => (
                      <tr key={i}>{rowCells(row).map((cell, j) => <td key={j}>{cell}</td>)}</tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </Section>
        ))}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
