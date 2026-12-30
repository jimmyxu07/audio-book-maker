"use client";

import { useState } from "react";

export function ContactForm() {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setBusy(true);
    setStatus("Sending…");
    try {
      const response = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: String(data.get("email") || ""),
          message: String(data.get("message") || ""),
          page: "/contact/",
        }),
      });
      const body = (await response.json()) as { ok?: boolean };
      if (response.ok && body.ok) {
        setStatus("Message stored. We reply to the email you gave.");
        form.reset();
      } else {
        setStatus("That message was not stored. Check the email and try again.");
      }
    } catch {
      setStatus("The message did not send. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="am-form" data-shipsite-contact onSubmit={onSubmit}>
      <label>
        Email
        <input type="email" name="email" required autoComplete="email" placeholder="you@example.com" />
      </label>
      <label>
        Message
        <textarea name="message" required rows={6} placeholder="What should we look at?" />
      </label>
      <button type="submit" className="ss-primary" disabled={busy} aria-busy={busy}>
        {busy ? "Sending…" : "Send message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite">{status}</p>
    </form>
  );
}
