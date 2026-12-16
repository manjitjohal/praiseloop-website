import { NextResponse } from "next/server";
import { guardForm } from "@/lib/form-guard";

/**
 * Demo-request handler.
 *
 * Receives the /demo form submission and emails the lead to the PraiseLoop
 * inbox via Resend (https://resend.com). Uses Resend's REST API directly so we
 * don't add an npm dependency.
 *
 * Env:
 *   RESEND_API_KEY   (required) — secret API key from the Resend dashboard.
 *   DEMO_TO_EMAIL    (optional) — where leads are sent. Default hello@praiseloop.com.
 *   DEMO_FROM_EMAIL  (optional) — sender address. Defaults to the verified Resend
 *                                 subdomain sender below (updates.praiseloop.com);
 *                                 only override if the verified domain changes. Must
 *                                 always be an address on a domain verified in Resend.
 *
 * Without RESEND_API_KEY the route fails loudly (503) rather than silently
 * dropping the lead — the caller shows a "email us directly" fallback.
 */

const TO_EMAIL = process.env.DEMO_TO_EMAIL || "hello@praiseloop.com";
const FROM_EMAIL = process.env.DEMO_FROM_EMAIL || "PraiseLoop <noreply@updates.praiseloop.com>";

type DemoLead = {
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  company?: string;
  jobTitle?: string;
  team?: string;
  teamSize?: string;
  crm?: string;
  csTool?: string;
  message?: string;
  /** Whether (and with what) they record sales calls; asked on challenge applications. */
  calls?: string;
  /** "challenge" when it's an application for the free 14-day challenge (from /see-your-team). */
  kind?: string;
  /** Honeypot; see guardForm. */
  hp?: unknown;
};

const esc = (s: string) =>
  s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c] || c);

export async function POST(req: Request) {
  let data: DemoLead;
  try {
    data = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const guard = guardForm(req, data, { route: "demo", perIp: 5 });
  if (!guard.ok) {
    if (guard.silent) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const { name, firstName, lastName, email, company, jobTitle, team, teamSize, crm, calls, csTool, message, kind } = data || {};
  const isChallenge = kind === "challenge";
  // The form sends a single `name`; first/last are still accepted from older clients.
  const fullName = (name || `${firstName || ""} ${lastName || ""}`).trim();

  // Mirror the form's required fields. Team size and CRM qualify the lead.
  if (!fullName || !email || !company || !teamSize || !crm) {
    return NextResponse.json({ error: "Missing required fields." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[demo] RESEND_API_KEY is not set — cannot deliver demo request.");
    return NextResponse.json({ error: "Email delivery is not configured." }, { status: 503 });
  }

  const fields: [string, string | undefined][] = [
    ["Name", fullName],
    ["Work email", email],
    ["Company", company],
    ["Job title", jobTitle],
    ["Team", team],
    ["Team size", teamSize],
    ["CRM", crm],
    ["Call recording", calls],
    ["Customer success tool", csTool],
    ["Message", message],
  ];
  const present = fields.filter(([, v]) => v && v.trim());

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#1a1a1a;line-height:1.5">
      <h2 style="margin:0 0 16px;font-size:18px">${isChallenge ? "New 14-day challenge application" : "New demo request"}</h2>
      <table style="border-collapse:collapse">
        ${present
          .map(
            ([k, v]) =>
              `<tr><td style="padding:5px 16px 5px 0;color:#667;vertical-align:top"><strong>${k}</strong></td><td style="padding:5px 0">${esc(v!)}</td></tr>`,
          )
          .join("")}
      </table>
    </div>`;
  const text = present.map(([k, v]) => `${k}: ${v}`).join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [TO_EMAIL],
        reply_to: email,
        subject: `${isChallenge ? "14-day challenge application" : "New demo request"} · ${company} · ${teamSize} people · ${crm}`,
        html,
        text,
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error(`[demo] Resend send failed (${res.status}): ${detail}`);
      return NextResponse.json({ error: "Could not send your request." }, { status: 502 });
    }
  } catch (err) {
    console.error("[demo] Resend request threw:", err);
    return NextResponse.json({ error: "Could not send your request." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
