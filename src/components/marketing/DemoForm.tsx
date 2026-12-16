"use client";

import { useState } from "react";
import Link from "next/link";
import { Icon } from "../site/icons";

const EMPTY = { name: "", email: "", company: "", teamSize: "", crm: "", calls: "" };
type Field = keyof typeof EMPTY;

export type DemoFormProps = {
  /** Values to show until the visitor edits that field (e.g. from /see-your-team). */
  defaults?: Partial<Record<Field, string>>;
  /** Sent as the lead's message, so the demo starts from what the visitor already told us. */
  context?: string;
  /** Don't ask for the email again when `defaults.email` is already known. */
  hideKnownEmail?: boolean;
  /** "challenge" turns it into the 14-day challenge application (same fields, same inbox). */
  kind?: "demo" | "challenge";
  /** Called once the request has gone through, with what was sent, e.g. to record a conversion. */
  onSent?: (lead: Record<Field, string>) => void;
};

const COPY = {
  demo: { heading: "Book your demo", submit: "Book a demo", done: "One of the team will email you within 24 hours to find a time." },
  challenge: { heading: "Apply for the 14-day challenge", submit: "Apply for the challenge", done: "We’ll email you within 24 hours to connect HubSpot and choose the rep." },
};

/** The demo request form. Posts to /api/demo, which emails the lead to the team. */
export default function DemoForm({ defaults, context, hideKnownEmail, kind = "demo", onSent }: DemoFormProps = {}) {
  const copy = COPY[kind];
  const knownEmail = hideKnownEmail && defaults?.email ? defaults.email : "";
  const [form, setForm] = useState(EMPTY);
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  /** Honeypot: hidden from people, so only a bot fills it in. */
  const [hp, setHp] = useState("");

  const value = (field: Field) => (touched[field] ? form[field] : form[field] || defaults?.[field] || "");

  const update = (field: Field) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setTouched((t) => ({ ...t, [field]: true }));
    setForm((f) => ({ ...f, [field]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("sending");
    const lead = Object.fromEntries((Object.keys(EMPTY) as Field[]).map((f) => [f, value(f)])) as Record<Field, string>;
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...lead, ...(context ? { message: context } : {}), kind, hp }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      setStatus("sent");
      onSent?.(lead);
    } catch {
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <div className="form-card done" role="status">
        <span className="done-ic"><Icon.Check /></span>
        <h2>Thanks, we&apos;ll be in touch.</h2>
        <p>{copy.done}</p>
        <Link className="textlink" href="/product">See how the product works in the meantime</Link>
      </div>
    );
  }

  const challenge = kind === "challenge";
  const crmField = (
    <div className="field">
      <label htmlFor="crm">{challenge ? "Which CRM does the team use? *" : "CRM *"}</label>
      <select id="crm" required value={value("crm")} onChange={update("crm")}>
        <option value="">Select…</option>
        <option value="HubSpot">HubSpot</option>
        <option value="Salesforce">Salesforce</option>
        <option value="Other">Something else</option>
        <option value="None">We don&apos;t use one yet</option>
      </select>
    </div>
  );
  const callsField = (
    <div className="field">
      <label htmlFor="calls">Do you record sales calls? *</label>
      <select id="calls" required value={value("calls")} onChange={update("calls")}>
        <option value="">Select…</option>
        <option value="Fathom">Yes, with Fathom</option>
        <option value="Other recorder">Yes, with another tool</option>
        <option value="No">No</option>
      </select>
    </div>
  );
  const who = challenge ? "salespeople" : "people";
  const sizeField = (
    <div className="field">
      <label htmlFor="teamSize">{challenge ? "How many salespeople? *" : "Team size *"}</label>
      <select id="teamSize" required value={value("teamSize")} onChange={update("teamSize")}>
        <option value="">Select…</option>
        <option value="Under 5">Under 5 {who}</option>
        <option value="5-20">5–20 {who}</option>
        <option value="21-50">21–50 {who}</option>
        <option value="51-200">51–200 {who}</option>
        <option value="200+">200+ {who}</option>
      </select>
    </div>
  );

  return (
    <form className="form-card" onSubmit={handleSubmit}>
      <h2>{copy.heading}</h2>
      {challenge && <div className="field-row">{crmField}{callsField}</div>}
      <div className="hp-field" aria-hidden="true">
        <label htmlFor="hp-demo">Leave this empty</label>
        <input id="hp-demo" name="hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </div>
      {knownEmail ? (
        <div className="field">
          <label htmlFor="name">Name *</label>
          <input id="name" autoComplete="name" required value={value("name")} onChange={update("name")} />
          <span className="form-note left">We&apos;ll reply to {knownEmail}.</span>
        </div>
      ) : (
        <div className="field-row">
          <div className="field">
            <label htmlFor="name">Name *</label>
            <input id="name" autoComplete="name" required value={value("name")} onChange={update("name")} />
          </div>
          <div className="field">
            <label htmlFor="email">Work email *</label>
            <input id="email" type="email" autoComplete="email" required value={value("email")} onChange={update("email")} />
          </div>
        </div>
      )}
      <div className="field">
        <label htmlFor="company">Company *</label>
        <input id="company" autoComplete="organization" required value={value("company")} onChange={update("company")} />
      </div>
      {challenge ? sizeField : <div className="field-row">{sizeField}{crmField}</div>}
      <button type="submit" className="btn btn-primary" disabled={status === "sending"}>
        {status === "sending" ? "Sending…" : copy.submit}
      </button>
      {status === "error" ? (
        <p className="form-note error" role="alert">
          Something went wrong sending your request. Please email us at <a href="mailto:hello@praiseloop.com">hello@praiseloop.com</a>.
        </p>
      ) : (
        <p className="form-note">No spam, no pressure. We&apos;ll reply within 24 hours.</p>
      )}
    </form>
  );
}
