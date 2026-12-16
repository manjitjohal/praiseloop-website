import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import "../../site.css";
import "./summary.css";
import { formatMoney } from "@/lib/roi";
import {
  INDUSTRIES,
  MOTIONS,
  PL_WEEKS,
  SIZES,
  answersToParams,
  buildTeam,
  completeAnswersFromParams,
  dpmLabel,
  quarter,
  slipCost,
} from "@/lib/see-your-team";
import PrintButton from "./PrintButton";

/**
 * /see-your-team/summary?{answers}: one printable page to forward to a head of
 * sales. Built on the server from the same answers in the URL as the page
 * itself, so it needs no storage. Linked from the unlocked coaching plan and
 * its email (the same soft gate as `pack=1`). "Print or save as PDF" uses the
 * browser's own print, with print styles that fit one A4 page.
 */

export const metadata: Metadata = {
  title: "Your sales assessment · PraiseLoop",
  robots: { index: false, follow: false },
};

export default async function SummaryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(raw)) if (typeof v === "string") params.set(k, v);
  const a = completeAnswersFromParams(params);

  if (!a) {
    return (
      <div className="pl sys-page">
        <main className="sys-sheet sys-empty">
          <h1>Your summary needs your answers</h1>
          <p>Answer six quick questions and the summary is built from them.</p>
          <Link className="btn btn-primary" href="/see-your-team">Start the questions</Link>
        </main>
      </div>
    );
  }

  const t = buildTeam(a);
  const s = t.stall;
  const c = slipCost(a);
  const q = quarter(a);
  const m = (v: number) => formatMoney(v, a.cur);
  const weeks = q.today === 1 ? "a week" : `${q.today}${q.plus ? "+" : ""} weeks`;
  const page = `/see-your-team?${answersToParams(a)}&pack=1`;
  const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date());
  const answers = [
    a.industry !== "any" ? INDUSTRIES[a.industry].label : null,
    MOTIONS[a.motion].label,
    `${SIZES[a.size].label} reps per manager`,
    `${formatMoney(a.deal, a.cur)} average deal`,
    `${dpmLabel(a)} deals a rep a month`,
  ].filter(Boolean).join(" · ");

  return (
    <div className="pl sys-page">
      <div className="sys-bar">
        <Link className="textlink" href={page}>Back to your page</Link>
        <PrintButton />
      </div>

      <main className="sys-sheet">
        <header className="sys-head">
          <Image src="/praiseloop-logo.png" alt="PraiseLoop" width={91} height={36} style={{ height: 30, width: "auto" }} priority />
          <div className="sys-head-r">
            <span className="sys-eyebrow">Sales assessment{t.company ? ` · ${t.company}` : ""}</span>
            <span className="sys-date">{date}</span>
          </div>
        </header>

        <section className="sys-hero">
          <p className="sys-big">{m(c.today)}</p>
          <p className="sys-big-say">of revenue potentially at risk before a slipping rep is spotted.</p>
          <p className="sys-muted">
            Where deals stall: <b>{s.label.toLowerCase()}</b>. Today a slip is spotted {t.spot.how}, about {weeks} in
            {q.back > 0 ? <>. PraiseLoop flags it in the Monday brief by week {PL_WEEKS}, {q.back}{q.plus ? "+" : ""} {q.back === 1 ? "week" : "weeks"} earlier</> : null}.
          </p>
          <p className="sys-small">
            {answers}. Based on these answers and example performance data: {s.rate.say} About {m(c.weekly)} is exposed each week it goes unnoticed.
            Spotting it sooner doesn&rsquo;t win that back by itself; it gives the plan a head start.
          </p>
        </section>

        <section className="sys-cols">
          <div className="sys-card">
            <h2>What PraiseLoop would look for</h2>
            {t.scenario && (
              <p className="sys-scenario"><span>In {t.scenario.business}:</span> {t.scenario.headline}</p>
            )}
            <p className="sys-k">Example: Sam, {t.role.toLowerCase()}</p>
            <p><b>{s.changedLead}</b> {s.changedRest}</p>
            <p className="sys-k">What we found</p>
            <p>{s.found}</p>
            <p className="sys-k">Recommended coaching</p>
            <p className="sys-fix">{s.kit.habit}</p>
          </div>

          <div className="sys-card">
            <h2>The 14-day plan</h2>
            <ol className="sys-steps">
              <li><b>Check your CRM.</b> {s.kit.find[0]}</li>
              <li><b>Open the 1:1</b> with what&rsquo;s working, then ask: &ldquo;{s.question}&rdquo;</li>
              <li><b>Agree one habit for 14 days:</b> the recommended coaching, ticked off every working day. {s.kit.track}</li>
              <li><b>Measure it twice.</b> The habit: {s.kit.behaviour.toLowerCase()}. The number it should move: {s.kit.outcome.toLowerCase()}. An early signal at two weeks, a verdict at three.</li>
            </ol>
          </div>
        </section>

        <section className="sys-next">
          <div>
            <h2>Next step: try it on one real rep</h2>
            <p>Give PraiseLoop one rep and 14 days on your own HubSpot. The coach reads their last eight weeks against their own normal, finds the one thing worth coaching, and drafts the plan with their manager. Free, no commitment.</p>
          </div>
          <p className="sys-url">praiseloop.com/see-your-team</p>
        </section>

        <footer className="sys-foot">
          Illustrative: Sam and his numbers are made up. The money is worked out from the figures given. PraiseLoop is the AI coach for revenue teams.
        </footer>
      </main>
    </div>
  );
}
