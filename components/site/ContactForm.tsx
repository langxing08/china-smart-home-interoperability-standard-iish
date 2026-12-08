"use client";

// The contact form: posts to the site's own Worker, which stores the message
// in D1 and answers so this status line can say whether it was stored.

import { useState } from "react";

export default function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setStatus("Sending…");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: new FormData(form).get("email"),
          topic: new FormData(form).get("topic"),
          message: new FormData(form).get("message"),
        }),
      });
      if (response.ok) {
        setStatus("Message sent and stored — we reply by email.");
        form.reset();
      } else {
        setStatus("The message could not be stored. Please try again.");
      }
    } catch {
      setStatus("The message could not be sent. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      data-shipsite-contact
      data-capability="contact-message"
      data-operation="send"
      className="contact-form"
      onSubmit={onSubmit}
    >
      <label htmlFor="contact-email">Your email</label>
      <input
        id="contact-email"
        type="email"
        name="email"
        data-tool-input="email"
        required
        autoComplete="email"
        placeholder="you@company.com"
      />
      <label htmlFor="contact-topic">What is this about</label>
      <select id="contact-topic" name="topic" data-tool-input="topic" required defaultValue="correction">
        <option value="correction">A correction</option>
        <option value="clause-question">A clause question</option>
        <option value="coverage">Missing coverage</option>
        <option value="billing">Billing</option>
      </select>
      <label htmlFor="contact-message">Your message</label>
      <textarea
        id="contact-message"
        name="message"
        data-tool-input="message"
        required
        rows={6}
        placeholder="What you need: a translation, a report, a question about a clause…"
      />
      <button type="submit" className="button-primary" aria-busy={busy}>
        {busy ? "Sending…" : "Send the message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite" className="contact-status">
        {status}
      </p>
    </form>
  );
}
