import { NextResponse } from "next/server";
import { formatMoney } from "@/lib/roi";
import { guardForm } from "@/lib/form-guard";
import { PL_WEEKS, answersToParams, buildTeam, isPersonalEmail, quarter, sanitizeAnswers, slipCost, summarise, summaryPath } from "@/lib/see-your-team";

/**
 * The /see-your-team email gate.
 *
 * The estimate, Sam's diagnosis and the brief are free on the page. A work
 * email unlocks the 14-day coaching plan; this (1) emails the visitor a
 * forwardable copy with a link back to their exact page, and (2) emails the
 * lead, with their answers, to the PraiseLoop inbox. Same Resend setup as
 * /api/demo (see that route for the env vars). Answers are re-sanitised here,
 * so only whitelisted values and a trimmed, escaped company name reach an
 * email. guardForm keeps it from being used to mail strangers in bulk.
 */

const TO_EMAIL = process.env.DEMO_TO_EMAIL || "hello@praiseloop.com";
const FROM_EMAIL = process.env.DEMO_FROM_EMAIL || "PraiseLoop <noreply@updates.praiseloop.com>";

const esc = (s: string) =>
  s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[c] || c);

async function send(apiKey: string, payload: Record<string, unknown>) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: FROM_EMAIL, ...payload }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Resend send failed (${res.status}): ${detail}`);
  }
}

/* ── Email building blocks (inline styles; email clients ignore <style>) ── */

const FONT = "font-family:Arial,Helvetica,sans-serif";
const heading = (text: string) =>
  `<h3 style="margin:28px 0 8px;font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:#1B6B6B">${text}</h3>`;
const row = (label: string, value: string, color = "#1A1A1A") =>
  `<tr>
    <td style="padding:9px 16px 9px 0;border-bottom:1px solid #E7E7E2;color:#1A1A1A">${label}</td>
    <td style="padding:9px 0;border-bottom:1px solid #E7E7E2;text-align:right;white-space:nowrap;font-weight:700;color:${color}">${value}</td>
  </tr>`;
const button = (href: string, label: string, bg: string) =>
  `<a href="${href}" style="display:inline-block;background:${bg};color:#fff;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:999px;margin:0 8px 8px 0">${label}</a>`;

export async function POST(req: Request) {
  let body: { email?: unknown; answers?: unknown; hp?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body?.email === "string" ? body.email.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  const guard = guardForm(req, body, { route: "syt", perIp: 5, recipient: email, perRecipient: 2 });
  if (!guard.ok) {
    if (guard.silent) return NextResponse.json({ ok: true });
    return NextResponse.json({ error: guard.error }, { status: guard.status });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.error("[see-your-team] RESEND_API_KEY is not set — cannot deliver the plan.");
    return NextResponse.json({ error: "Email delivery is not configured." }, { status: 503 });
  }

  const answers = sanitizeAnswers(body?.answers);
  const t = buildTeam(answers);
  const s = t.stall;
  const origin = new URL(req.url).origin;
  const page = `${origin}/see-your-team?${answersToParams(answers)}&pack=1`;
  const link = `${page}#pack`;
  const challengeLink = `${page}#challenge`;
  const summaryLink = `${origin}${summaryPath(answers)}`;
  const sc = s.script;
  const say = (label: string, line: string) =>
    `<p style="margin:10px 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#1B6B6B;font-weight:700">${label}</p><p style="margin:0">&ldquo;${esc(line)}&rdquo;</p>`;
  const whose = t.company ? `${esc(t.company)}’s` : "Your";
  const q = quarter(answers);
  const cost = slipCost(answers);
  const money = (v: number) => formatMoney(v, answers.cur);
  const k = s.kit;
  const weeks = (n: number) => (n === 1 ? "1 week" : `${n} weeks`);
  const step = (n: number, title: string) =>
    `<p style="margin:22px 0 6px;font-weight:700"><span style="display:inline-block;width:22px;height:22px;line-height:22px;border-radius:50%;background:#153F3F;color:#fff;text-align:center;font-size:12px;margin-right:8px">${n}</span>${title}</p>`;

  const html = `<div style="${FONT};font-size:15px;color:#1A1A1A;line-height:1.5;max-width:620px">
    <p style="margin:0 0 6px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#1B6B6B;font-weight:700">PraiseLoop · Your sales assessment</p>
    <h2 style="margin:0 0 12px;font-size:24px;line-height:1.2">${whose} 14-day coaching plan for ${esc(s.problem)}.</h2>
    <p style="margin:0 0 8px;color:#64707E">A practical plan to help your team ${esc(s.goal)}. Run it by hand for one rep. PraiseLoop runs it every morning for every rep, and remembers last week.</p>

    ${step(1, "What to check in your CRM")}
    <ul style="margin:0;padding-left:20px">${k.find.map((f) => `<li style="margin:0 0 6px">${esc(f)}</li>`).join("")}</ul>

    ${step(2, "What to coach on: the 1:1 script")}
    ${say("Open with what’s working", sc.open)}
    <p style="margin:10px 0 2px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#1B6B6B;font-weight:700">Then ask, and listen</p>
    <p style="margin:0"><b>&ldquo;${esc(s.question)}&rdquo;</b></p>
    <p style="margin:10px 0 4px;font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:#1B6B6B;font-weight:700">If you hear&hellip;</p>
    ${sc.objections.map(([said, reply]) => `<p style="margin:0 0 8px;padding:10px 12px;background:#F4F4F3;border-radius:10px"><b>&ldquo;${esc(said)}&rdquo;</b><br>&ldquo;${esc(reply)}&rdquo;</p>`).join("")}
    ${say("Agree one habit", sc.agree)}
    ${say("Set the review", sc.close)}

    ${step(3, "Agree one habit, for 14 days")}
    <p style="margin:0 0 6px;padding:12px 14px;background:#E8F0F0;border-radius:10px"><b>${esc(k.habit)}</b></p>
    <p style="margin:0">Every working day, note it: ${esc(k.track)}</p>

    ${step(4, "How to measure improvement")}
    <p style="margin:0">First the habit: <b>${esc(k.behaviour)}</b>. Then the number it should move: <b>${esc(k.outcome)}</b>. Look for an early signal after two weeks and a verdict at three. If it didn’t move, try a different habit.</p>

    ${heading("Revenue at risk, based on your answers")}
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      ${row("Exposed each week it goes unnoticed", money(cost.weekly), "#B54848")}
      ${row(`At risk before it’s spotted ${esc(t.spot.how)}`, money(cost.today), "#B54848")}
      ${q.back > 0 ? row(`Flagged in the PraiseLoop brief by week ${PL_WEEKS}`, `${weeks(q.back)} sooner`, "#1B6B6B") : ""}
    </table>
    <p style="margin:8px 0 0;font-size:13px;color:#64707E">Based on your answers and example performance data: a rep closing about ${cost.dpm} deals a month at ${esc(formatMoney(answers.deal, answers.cur))} each. ${esc(s.rate.say)} It estimates what’s at risk while nobody has noticed. Spotting it sooner doesn’t win that back by itself; it gives the plan a head start.</p>

    ${heading("Sam’s plan, as PraiseLoop would put it")}
    <p style="margin:0 0 10px"><b>${esc(s.changedLead)}</b> ${esc(s.changedRest)} ${esc(s.found)}</p>
    <p style="margin:0;padding:14px 16px;background:#153F3F;color:#fff;border-radius:12px"><b>Recommended plan · 2 weeks.</b> ${esc(s.plan)}</p>

    ${heading("Try it with a real salesperson")}
    <p style="margin:0 0 4px">Give us one rep and 14 days on your own HubSpot. The coach reads their last eight weeks, finds the one thing worth coaching, and drafts the plan with you. You’ll see an early signal by day 14, and the verdict a week later. Free, no commitment.</p>

    <div style="margin:20px 0 8px">
      ${button(challengeLink, "Apply for the 14-day challenge", "#C94B15")}
      ${button(link, "Open your full page", "#1B6B6B")}
    </div>
    <p style="margin:8px 0 0;font-size:14px">Forwarding this to your head of sales? <a href="${summaryLink}" style="color:#1B6B6B;font-weight:700">Here’s a one-page summary</a> to print or save as a PDF.</p>
    <p style="margin:12px 0 0;font-size:13px;color:#64707E">Rather see it first? Reply to this email and we’ll book 20 minutes.</p>
    <p style="margin:16px 0 0;font-size:12px;color:#64707E">Illustrative: Sam and his numbers are made up. The money is worked out from the figures you gave.</p>
  </div>`;

  const text = [
    `${t.company ? `${t.company}’s` : "Your"} 14-day coaching plan for ${s.problem}.`,
    `A practical plan to help your team ${s.goal}. Run it by hand for one rep. PraiseLoop runs it every morning for every rep.`,
    "",
    "1. What to check in your CRM",
    ...k.find.map((f) => `- ${f}`),
    "",
    "2. What to coach on: the 1:1 script",
    `Open with what’s working: "${sc.open}"`,
    `Then ask, and listen: "${s.question}"`,
    "If you hear...",
    ...sc.objections.map(([said, reply]) => `- "${said}" Say: "${reply}"`),
    `Agree one habit: "${sc.agree}"`,
    `Set the review: "${sc.close}"`,
    "",
    `3. Agree one habit, for 14 days: ${k.habit}`,
    `Every working day, note it: ${k.track}`,
    "",
    `4. How to measure improvement. The habit: ${k.behaviour}. The number it should move: ${k.outcome}. Early signal after two weeks, a verdict at three.`,
    "",
    `Revenue at risk (based on your answers and example performance data): about ${money(cost.weekly)} exposed each week it goes unnoticed; ${money(cost.today)} at risk before it’s spotted ${t.spot.how}.`,
    q.back > 0 ? `Flagged in the PraiseLoop brief by week ${PL_WEEKS}: ${weeks(q.back)} sooner.` : "",
    "",
    `Sam’s plan: ${s.plan}`,
    "",
    `Try it with a real salesperson, free for 14 days: ${challengeLink}`,
    `Open your full page: ${link}`,
    `One-page summary for your head of sales: ${summaryLink}`,
    "Rather see it first? Reply to this email and we’ll book 20 minutes.",
  ].filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n");

  const personal = isPersonalEmail(email);
  const summary = summarise(answers);
  const leadHtml = `<div style="${FONT};font-size:15px;color:#1A1A1A;line-height:1.5">
      <h2 style="margin:0 0 12px;font-size:18px">New "See your team" lead</h2>
      <p style="margin:0 0 4px"><b>${esc(email)}</b>${personal ? ' <span style="color:#D9551A">(personal email domain)</span>' : ""}</p>
      <p style="margin:0 0 16px;color:#64707E">${esc(summary)}</p>
      <p style="margin:0 0 20px"><a href="${link}">Open their exact page</a></p>
      <hr style="border:0;border-top:1px solid #E7E7E2;margin:0 0 20px">
      <p style="margin:0 0 12px;color:#64707E;font-size:13px">What they received:</p>
      ${html}
    </div>`;

  const sends = await Promise.allSettled([
    send(apiKey, {
      to: [email],
      reply_to: TO_EMAIL,
      subject: `Your 14-day coaching plan for ${s.problem}, from PraiseLoop`,
      html,
      text,
    }),
    send(apiKey, {
      to: [TO_EMAIL],
      reply_to: email,
      subject: `See your team lead · ${email.split("@")[1]} · ${t.reps} reps per manager`,
      html: leadHtml,
      text: `New "See your team" lead: ${email}${personal ? " (personal email domain)" : ""}\n${summary}\n${link}\n\n${text}`,
    }),
  ]);

  sends.forEach((r) => {
    if (r.status === "rejected") console.error("[see-your-team]", r.reason);
  });
  const [toVisitor] = sends;
  if (toVisitor.status === "rejected") {
    return NextResponse.json({ error: "Could not send your plan." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
