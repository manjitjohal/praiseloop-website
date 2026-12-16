"use client";

/**
 * /see-your-team (and its ad landing page, /revenue-check): answers first.
 *
 * 1. Six questions, one at a time, while the Monday brief builds beside them
 *    (on a phone, a mini brief at the top of the question card). The money at
 *    risk is the biggest thing in it, and whatever an answer changed glows.
 * 2. The result, in the order a cold visitor needs it:
 *    - one number: revenue at risk before a slip is spotted, with the working
 *      (and every input) in "How we worked this out";
 *    - what PraiseLoop would find: Sam's diagnosis, the evidence and the plan,
 *      free, with an industry scenario when the ad's link or the chip set one;
 *    - the same 1:1 two ways, then the Monday brief and the rest of it, free;
 *    - one email gate, for the 14-day coaching plan (the kit), which it also
 *      emails;
 *    - the free 14-day challenge as the next step, with a demo as the other.
 *
 * Money is "at risk", never "gone": spotting it sooner doesn't win it back.
 * A link that already carries the answers (shared, or from the email) skips
 * the questions. Content and claims live in src/lib/see-your-team.ts.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import posthog from "posthog-js";
import "../../app/see-your-team.css";
import { DemoCta } from "../marketing/MarketingPage";
import { ExampleData, Kpi, RepRow } from "../marketing/mocks";
import { Icon } from "../site/icons";
import { formatMoney, type Currency } from "@/lib/roi";
import {
  CHIPS,
  CURRENCY_LIST,
  DEAL_MAX,
  DEAL_PRESETS,
  DEFAULTS,
  DPM_BANDS,
  EARLY_WEEK,
  INDUSTRIES,
  MEASURE_SAY,
  MOTIONS,
  OPTIONS,
  PL_WEEKS,
  QUARTER_WEEKS,
  SIZES,
  STALLS,
  STEPS,
  VERDICT_WEEK,
  answersToParams,
  buildTeam,
  companyFromSite,
  completeAnswersFromParams,
  dpmLabel,
  initials,
  isPersonalEmail,
  presetsFromParams,
  quarter,
  siteFromEmail,
  slipCost,
  summarise,
  summaryPath,
  type Answers,
  type ChipKey,
  type ChoiceKey,
  type Industry,
  type StepKey,
  type Team,
} from "@/lib/see-your-team";

const UNLOCK_KEY = "pl-syt-pack";

/**
 * Every step goes to PostHog (when its key is set) and to the GTM dataLayer, so
 * ads can optimise on them. The ones to map in GTM: syt_completed (finished the
 * questions), syt_pack_requested (gave an email: the lead), syt_challenge_applied
 * and syt_demo_requested. No email or name is ever pushed.
 */
const track = (event: string, props?: Record<string, unknown>) => {
  if (posthog.__loaded) posthog.capture(event, props);
  try {
    const w = window as unknown as { dataLayer?: unknown[] };
    (w.dataLayer = w.dataLayer || []).push({ event, ...props });
  } catch {
    /* analytics never breaks the page */
  }
};

/**
 * Ties this visitor's PostHog history (their answers, what they opened) to
 * their email once they give it, so a lead can be looked up by who they are.
 * Only runs where PostHog is running, which means they accepted cookies. The
 * email never goes to the dataLayer.
 */
const identify = (email: string, props: Record<string, unknown>) => {
  const id = email.trim().toLowerCase();
  if (!id || !posthog.__loaded) return;
  try {
    posthog.identify(id, { email: id, ...props });
  } catch {
    /* analytics never breaks the page */
  }
};

/** What we know about them from their answers, as PostHog person properties. */
const personProps = (a: Answers) => ({
  company: companyFromSite(a.site) || undefined,
  syt_motion: a.motion,
  syt_stall: a.stall,
  syt_spot: a.spot,
  syt_size: a.size,
  syt_industry: a.industry,
  syt_currency: a.cur,
  syt_deal: a.deal,
  syt_deals_a_month: slipCost(a).dpm,
});

const noopSubscribe = () => () => {};
const readSearch = () => window.location.search;
const readStoredUnlock = () => {
  try {
    return localStorage.getItem(UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
};

const isComplete = (d: Partial<Answers>) => Boolean(d.motion && d.stall && d.spot && d.size);

const smooth = () =>
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";

const scrollToId = (id: string) =>
  requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: smooth(), block: "start" }));

/** "a week", "3 weeks", "6+ weeks": how long a slip goes unnoticed today. */
const weeksLabel = (n: number, plus = false) => (n === 1 ? "a week" : `${n}${plus ? "+" : ""} weeks`);

/** At risk before it's spotted, once the answers that drive it are in. */
const riskFrom = (d: Partial<Answers>) =>
  d.stall && d.spot && d.deal !== undefined ? slipCost({ ...DEFAULTS, ...d }).today : null;

type Delivery = "idle" | "sending" | "sent" | "failed";
type TabId = "team" | "diw" | "rep";
const TABS: { id: TabId; label: string }[] = [
  { id: "team", label: "The team" },
  { id: "diw", label: "Did it work?" },
  { id: "rep", label: "Sam’s view" },
];
type FindOpen = { plan: boolean };
type Last = { key: StepKey; n: number } | null;

/** What a chip shows for each answer. */
const chipLabel = (a: Answers, k: ChipKey) =>
  k === "site" ? companyFromSite(a.site)
  : k === "industry" ? INDUSTRIES[a.industry].label
  : k === "deal" ? formatMoney(a.deal, a.cur)
  : k === "dpm" ? dpmLabel(a)
  : OPTIONS[k][a[k]].label;

export default function SeeYourTeam({ campaign = false }: { campaign?: boolean }) {
  // The URL and a stored unlock are read after hydration (the server renders
  // the first question), so a shared or emailed link reopens the exact page.
  const search = useSyncExternalStore(noopSubscribe, readSearch, () => "");
  const storedUnlock = useSyncExternalStore(noopSubscribe, readStoredUnlock, () => false);
  const params = new URLSearchParams(search);
  const fromUrl = completeAnswersFromParams(params);
  // An ad's link can set the currency and industry before the questions.
  const presets = fromUrl ? {} : presetsFromParams(params);

  const [picked, setPicked] = useState<Partial<Answers>>({});
  const [finished, setFinished] = useState(false);
  const [step, setStep] = useState(0);
  /** The answer just given, so the brief can show what it changed. */
  const [last, setLast] = useState<Last>(null);
  /** The visitor's currency from where they are, when the link doesn't set one. */
  const [geoCur, setGeoCur] = useState<Currency | null>(null);
  const draft: Partial<Answers> = { ...(geoCur && !fromUrl ? { cur: geoCur } : {}), ...presets, ...(fromUrl ?? {}), ...picked };
  const showResult = isComplete(draft) && (finished || fromUrl !== null);
  // Defaults only fill gaps while the questions are still being asked.
  const a: Answers = { ...DEFAULTS, ...draft };
  const t = buildTeam(a);

  const [unlockedNow, setUnlockedNow] = useState(false);
  const [delivery, setDelivery] = useState<Delivery>("idle");
  const [sentTo, setSentTo] = useState("");
  const [copied, setCopied] = useState(false);
  const unlocked = unlockedNow || storedUnlock || params.get("pack") === "1";

  const [showAnswers, setShowAnswers] = useState(false);
  const [editing, setEditing] = useState<ChipKey | null>(null);
  const [pulse, setPulse] = useState<{ key: ChipKey; n: number } | null>(null);
  const [findOpen, setFindOpen] = useState<FindOpen>({ plan: false });
  const [tab, setTab] = useState<TabId>("team");
  const [formKind, setFormKind] = useState<"challenge" | "demo">("challenge");

  const stepHead = useRef<HTMLHeadingElement>(null);
  const resultHead = useRef<HTMLHeadingElement>(null);
  const interacted = useRef(false);
  const justFinished = useRef(false);
  /** "See Sam's plan" glows once, the first time the brief comes into view. */
  const nudged = useRef(false);

  // No currency in the link: start in the visitor's own (AED in the UAE), from Vercel's
  // country header. Only a starting point; they can still pick another.
  const hasCurParam = params.has("c");
  useEffect(() => {
    if (hasCurParam) return;
    let live = true;
    fetch("/api/geo")
      .then((r) => (r.ok ? r.json() : null))
      .then((g: { currency?: Currency } | null) => {
        if (live && g?.currency) setGeoCur(g.currency);
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [hasCurParam]);

  // Move focus with the questions, so keyboard and screen-reader users land on each one.
  useEffect(() => {
    if (interacted.current) stepHead.current?.focus();
  }, [step]);

  // On the reveal, start at the top of the result and announce its heading.
  useEffect(() => {
    if (showResult && justFinished.current) {
      justFinished.current = false;
      window.scrollTo({ top: 0, behavior: smooth() });
      resultHead.current?.focus({ preventScroll: true });
    }
  }, [showResult]);

  const writeUrl = (next: Answers, pack: boolean) => {
    try {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}?${answersToParams(next)}${pack ? "&pack=1" : ""}`);
    } catch {
      /* the page still works; only the shareable URL lags */
    }
  };

  /* ── asking ── */
  const answered = (key: StepKey) => {
    if (!interacted.current) track("syt_started", { campaign });
    interacted.current = true;
    setLast((l) => ({ key, n: (l?.n ?? 0) + 1 }));
    track("syt_answered", { key });
  };
  const advanceFrom = (key: StepKey) => setStep(STEPS.findIndex((s) => s.key === key) + 1);
  const choose = (key: ChoiceKey, value: string) => {
    answered(key);
    setPicked((p) => ({ ...p, [key]: value }));
    advanceFrom(key);
  };
  const chooseDeal = (cur: Currency, deal: number) => {
    answered("deal");
    setPicked((p) => ({ ...p, cur, deal }));
    advanceFrom("deal");
  };
  const back = () => {
    interacted.current = true;
    setStep((s) => Math.max(0, s - 1));
  };
  /** The last question: deals a month. Answering it shows the result. */
  const finish = (dpm: number) => {
    answered("dpm");
    const next = { ...a, dpm };
    setPicked((p) => ({ ...p, dpm }));
    setFinished(true);
    justFinished.current = true;
    writeUrl(next, unlocked);
    track("syt_completed", {
      campaign, motion: next.motion, stall: next.stall, spot: next.spot, size: next.size, cur: next.cur, deal: next.deal, dpm: next.dpm, industry: next.industry,
    });
  };

  /* ── the result ── */
  /** An answer changed from its chip: update, close the editor, highlight what it changed. */
  const edit = (key: ChipKey, patch: Partial<Answers>) => {
    const next = { ...a, ...patch };
    setPicked((p) => ({ ...p, ...patch }));
    setEditing(null);
    setPulse((p) => ({ key, n: (p?.n ?? 0) + 1 }));
    writeUrl(next, unlocked);
    track("syt_answer_edited", { key });
  };
  /** A figure typed into the working: update quietly, so the field keeps focus. */
  const tweak = (patch: Partial<Answers>) => {
    setPicked((p) => ({ ...p, ...patch }));
    writeUrl({ ...a, ...patch }, unlocked);
  };

  /** "See Sam's plan" / "See the evidence" in the brief: go to Sam's diagnosis (opening the plan for the first). */
  const openFind = (which: "plan" | "evidence", from: string) => {
    if (which === "plan") setFindOpen({ plan: true });
    track("syt_find_opened", { which, from });
    scrollToId("find-card");
  };

  const unlock = async (email: string, hp: string) => {
    // A work email names the company when they haven't.
    const site = a.site || siteFromEmail(email);
    const next = site === a.site ? a : { ...a, site };
    if (next !== a) setPicked((p) => ({ ...p, site }));
    setDelivery("sending");
    let delivered = false;
    try {
      const res = await fetch("/api/see-your-team", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, answers: next, hp }),
      });
      delivered = res.ok;
    } catch {
      delivered = false;
    }
    // It opens either way: the visitor asked for it and shouldn't pay for an email outage.
    setSentTo(email);
    setDelivery(delivered ? "sent" : "failed");
    setUnlockedNow(true);
    writeUrl(next, true);
    try {
      localStorage.setItem(UNLOCK_KEY, "1");
    } catch {
      /* private mode: it still opens for this visit */
    }
    identify(email, { ...personProps(next), personal_email: isPersonalEmail(email) });
    track("syt_pack_requested", {
      campaign, delivered, personal: isPersonalEmail(email), motion: next.motion, stall: next.stall, spot: next.spot, size: next.size, cur: next.cur, industry: next.industry,
    });
    scrollToId("pack");
  };

  /** Back to question 1 with nothing filled in, keeping the ad's currency and industry. An unlock stays unlocked. */
  const restart = () => {
    setPicked({});
    setFinished(false);
    setStep(0);
    setLast(null);
    setEditing(null);
    setShowAnswers(false);
    setPulse(null);
    setFindOpen({ plan: false });
    const keep = new URLSearchParams();
    if (a.cur !== DEFAULTS.cur) keep.set("c", a.cur);
    if (a.industry !== "any") keep.set("ind", a.industry);
    const qs = keep.toString();
    try {
      window.history.replaceState(window.history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}`);
    } catch {
      /* the questions still show; the old answers just stay in the URL */
    }
    track("syt_restarted");
    window.scrollTo({ top: 0, behavior: smooth() });
    requestAnimationFrame(() => stepHead.current?.focus({ preventScroll: true }));
  };

  const copyLink = async () => {
    const url = `${window.location.origin}/see-your-team?${answersToParams(a)}&pack=1`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt("Copy this link", url);
    }
    track("syt_link_copied");
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  // A short highlight on the blocks an edited answer changed (none on first render).
  const fresh = (deps: ChipKey[]) => (pulse && deps.includes(pulse.key) ? " syt-fresh" : "");
  const whose = t.company ? `${t.company}’s` : "your";
  const Whose = t.company ? `${t.company}’s` : "Your";

  /* ── 1. The questions ── */
  if (!showResult) {
    const index = Math.min(step, STEPS.length - 1);
    const current = STEPS[index];
    return (
      <section className="hero syt-hero">
        <div className="container syt-ask">
          <div className="syt-ask-main">
            <h1>How much revenue is <span className="kw">slipping</span> through your sales team?</h1>
            <p className="lede">Answer six quick questions to estimate what underperformance could be costing you, and see how to address it.</p>
            <p className="syt-promise"><span>60 seconds</span><span>No email needed</span><span>Instant results</span></p>
            <StepCard
              index={index}
              title={current.title}
              stepKey={current.key}
              draft={draft}
              last={last}
              headRef={stepHead}
              onChoose={choose}
              onCurrency={(cur) => setPicked((p) => ({ ...p, cur }))}
              onDeal={chooseDeal}
              onDpm={finish}
              onBack={back}
            />
            {!campaign && <p className="syt-aside">Rather talk it through? <Link className="textlink" href="/demo">Book a demo</Link></p>}
          </div>
          <Preview d={draft} last={last} />
        </div>
      </section>
    );
  }

  /* ── 2. The result ── */
  const c = slipCost(a);
  const q = quarter(a);
  const changed = pulse ? CHIPS.find((s) => s.key === pulse.key) : null;
  return (
    <>
      <section className="hero syt-hero is-result">
        <div className="container">
          <div className="syt-result-grid">
          <div className="syt-result-head">
            <span className="eyebrow">Your sales assessment{t.company ? ` · ${t.company}` : ""}</span>
            <div key={`h${pulse?.n ?? 0}`} className={`syt-headline${fresh(["motion", "stall", "spot", "deal", "dpm"])}`}>
              <h1 ref={resultHead} tabIndex={-1}>
                <span className="syt-big">{formatMoney(c.today, a.cur)}</span>
                <span className="syt-h1-rest">of revenue potentially at risk before a slipping rep is spotted.</span>
              </h1>
            </div>
            <p className="lede">
              Today that happens {t.spot.how}, about {weeksLabel(q.today, q.plus)} in. Based on your answers and example performance data.
            </p>
            <div className="syt-result-actions">
              <a className="btn btn-primary" href="#find" onClick={(e) => { e.preventDefault(); track("syt_find_clicked"); scrollToId("find"); }}>
                See what PraiseLoop would find <Icon.ArrowDown />
              </a>
              <button type="button" className="btn btn-ghost" aria-expanded={showAnswers} aria-controls="syt-answers" onClick={() => { setShowAnswers((v) => !v); setEditing(null); }}>
                Edit my answers <Icon.Chevron />
              </button>
            </div>
            <p className="sr-only" aria-live="polite">{changed ? `Updated: ${changed.chip}.` : ""}</p>
          </div>
          <div key={`q${pulse?.n ?? 0}`} className={`syt-when${fresh(["spot"])}`}>
            <TimelineCard today={q.today} plus={q.plus} />
          </div>
          </div>
          {showAnswers && <AnswerChips a={a} open={editing} setOpen={setEditing} onPick={edit} onRestart={restart} />}
          <details className="syt-how" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open) track("syt_working_opened"); }}>
            <summary>How we worked this out <Icon.Chevron /></summary>
            <CostDetail a={a} onTweak={tweak} />
          </details>
        </div>
      </section>

      <section id="find" className="syt-find-sec">
        <div className="container">
          <div className="syt-head">
            <h2>Here&rsquo;s what PraiseLoop would look for.</h2>
            <p className="syt-flag">Sam is an example. The coach finds patterns like his in your CRM and calls, against each rep&rsquo;s own normal, and drafts the plan.</p>
          </div>
          <div key={`f${pulse?.n ?? 0}`} className={`syt-find${t.scenario ? " has-scenario" : ""}${fresh(["stall", "industry", "motion"])}`}>
            {t.scenario && <ScenarioCard scenario={t.scenario} />}
            <Diagnosis
              t={t}
              planOpen={findOpen.plan}
              onTogglePlan={() => { if (!findOpen.plan) track("syt_find_opened", { which: "plan", from: "card" }); setFindOpen({ plan: !findOpen.plan }); }}
              onAgree={() => track("syt_plan_agreed", { stall: a.stall })}
            />
          </div>
        </div>
      </section>

      <section className="syt-talk-sec">
        <div className="container">
          <div key={`t${pulse?.n ?? 0}`} className={`syt-talkx${fresh(["stall"])}`}>
            <TalkBlock t={t} />
          </div>
        </div>
      </section>

      <section className="syt-brief-sec">
        <div className="container">
          <div className="syt-head">
            <h2>The brief {whose} sales manager opens on Monday.</h2>
            <p className="syt-flag">Every rep against their own normal, with the reason and a plan ready.</p>
          </div>
          <div key={`b${pulse?.n ?? 0}`} className={`syt-brief${fresh(["motion", "stall", "size", "site"])}`}>
            <BriefTop t={t} onPlan={() => openFind("plan", "brief")} onEvidence={() => openFind("evidence", "brief")} nudgedRef={nudged} />
          </div>
          <div className="syt-more-brief">
            <h3>More of the brief</h3>
            <FullBrief t={t} tab={tab} setTab={setTab} />
          </div>
        </div>
      </section>

      <section id="pack" className="syt-pack-sec">
        <div className="container">
          {unlocked ? (
            <div key={`p${pulse?.n ?? 0}`} className={`syt-full${fresh(["stall", "site"])}`}>
              <div className="syt-full-head">
                <div>
                  <h2>{Whose} 14-day coaching plan.</h2>
                  {delivery === "sent" && <p className="syt-flag">We&rsquo;ve emailed it to <b>{sentTo}</b>, ready to keep or forward to your head of sales.</p>}
                  {delivery === "failed" && <p className="syt-flag">We couldn&rsquo;t email it just now. Copy the link instead, or write to <a className="textlink" href="mailto:hello@praiseloop.com">hello@praiseloop.com</a>.</p>}
                </div>
                <div className="actions">
                  <a className="btn btn-ghost" href={summaryPath(a)} target="_blank" rel="noopener" onClick={() => track("syt_summary_opened")}><Icon.File /> One-page summary</a>
                  <button type="button" className="btn btn-ghost" onClick={copyLink}>{copied ? <><Icon.Check /> Link copied</> : <><Icon.Link /> Copy link</>}</button>
                  <a className="btn btn-primary" href="#challenge" onClick={(e) => { e.preventDefault(); scrollToId("challenge"); }}>Try it with a real rep <Icon.Arrow /></a>
                </div>
              </div>
              <KitTab t={t} />
            </div>
          ) : (
            <Gate t={t} sending={delivery === "sending"} onUnlock={unlock} />
          )}
        </div>
      </section>

      <DemoCta
        id="challenge"
        eyebrow={formKind === "challenge" ? "Free 14-day challenge" : "Book a demo"}
        title={formKind === "challenge"
          ? <>Now try it with a <span className="kw">real salesperson</span>.</>
          : <>Book 20 minutes. We&rsquo;ll start from <span className="kw">this page</span>.</>}
        body={formKind === "challenge"
          ? "One salesperson. One performance gap. 14 days. The coach reads their recent activity in your HubSpot, finds the one thing worth coaching, and tracks what changes."
          : "We’ll pick up where your page leaves off: where your deals stall, what’s at risk, and the number we’d measure with you."}
        aside={
          <div className="syt-challenge-aside">
            {formKind === "challenge" ? (
              <>
                <div className="book-pts">
                  <div><Icon.Check /><span>Free for 14 days, no commitment</span></div>
                  <div><Icon.Check /><span>A coaching plan for that rep, agreed with their manager</span></div>
                  <div><Icon.Check /><span>A before-and-after report: the early signal at day 14, the verdict a week later</span></div>
                </div>
                <div className="syt-next">
                  <span className="syt-next-h">What happens after you apply</span>
                  <ol>
                    <li>We reply within 24 hours.</li>
                    <li>You connect HubSpot on a short call and choose the rep.</li>
                    <li>The coach reads their last eight weeks, and the plan starts that week.</li>
                  </ol>
                </div>
                <p className="syt-challenge-note">HubSpot today, other CRMs on request. If you record calls with Fathom, the coach reads those too.</p>
                <p className="syt-alt">Rather see it first? <button type="button" className="syt-link" onClick={() => { setFormKind("demo"); track("syt_demo_opened"); }}>Book a 20-minute demo instead</button></p>
              </>
            ) : (
              <p className="syt-alt">Ready to try it on a real rep? <button type="button" className="syt-link" onClick={() => setFormKind("challenge")}>Apply for the 14-day challenge</button></p>
            )}
            <p className="syt-roi">Want your whole team modelled? <Link className="textlink" href={`/roi-calculator?cur=${a.cur}`}>Try the ROI calculator</Link></p>
          </div>
        }
        form={{
          kind: formKind,
          defaults: { company: t.company, email: sentTo },
          hideKnownEmail: true,
          context: `${formKind === "challenge" ? "14-day challenge" : "Demo"}, from See your team · ${summarise(a)}`,
          onSent: (lead) => {
            identify(lead.email || sentTo, { ...personProps(a), name: lead.name || undefined, company: lead.company || personProps(a).company, team_size: lead.teamSize || undefined, crm: lead.crm || undefined, call_recording: lead.calls || undefined });
            track(formKind === "challenge" ? "syt_challenge_applied" : "syt_demo_requested", { campaign, unlocked, industry: a.industry, crm: lead.crm, calls: lead.calls || undefined });
          },
        }}
      />
    </>
  );
}

/* ── The question card ─────────────────────────────────── */

function StepCard({
  index, title, stepKey, draft, last, headRef, onChoose, onCurrency, onDeal, onDpm, onBack,
}: {
  index: number; title: string; stepKey: StepKey; draft: Partial<Answers>; last: Last;
  headRef: React.RefObject<HTMLHeadingElement | null>;
  onChoose: (key: ChoiceKey, value: string) => void;
  onCurrency: (cur: Currency) => void;
  onDeal: (cur: Currency, deal: number) => void;
  onDpm: (dpm: number) => void;
  onBack: () => void;
}) {
  const cur = draft.cur ?? DEFAULTS.cur;
  return (
    <div className="syt-stepcard">
      <MiniBrief d={draft} last={last} />
      <div className="syt-progress">
        <span>Question {index + 1} of {STEPS.length}</span>
        <span className="syt-dots" aria-hidden="true">
          {STEPS.map((s, i) => <i key={s.key} className={i < index ? "done" : i === index ? "now" : undefined} />)}
        </span>
      </div>
      <h2 ref={headRef} tabIndex={-1} id="syt-q">
        <span className="sr-only">Question {index + 1} of {STEPS.length}: </span>{title}
      </h2>

      {stepKey === "deal" ? (
        <>
          <CurrencyPicker value={cur} onChange={onCurrency} />
          <div className="syt-choices" role="group" aria-labelledby="syt-q">
            {DEAL_PRESETS[cur].map((p) => (
              <button key={p.label} type="button" className="syt-choice" aria-pressed={draft.cur === cur && draft.deal === p.value} onClick={() => onDeal(cur, p.value)}>
                <span>{p.label}</span>
                <Icon.Arrow />
              </button>
            ))}
          </div>
          <p className="syt-step-note">A rough band is fine. You can type the exact figure on the next page.</p>
        </>
      ) : stepKey === "dpm" ? (
        <>
          <div className="syt-choices" role="group" aria-labelledby="syt-q">
            {DPM_BANDS.map((b) => (
              <button key={b.label} type="button" className="syt-choice" aria-pressed={draft.dpm === b.value} onClick={() => onDpm(b.value)}>
                <span>{b.label}</span>
                <Icon.Arrow />
              </button>
            ))}
          </div>
          <p className="syt-step-note">Closed-won deals, for one rep in a normal month. This one shows your result.</p>
        </>
      ) : (
        <div className="syt-choices" role="group" aria-labelledby="syt-q">
          {Object.entries(OPTIONS[stepKey]).map(([v, o]) => (
            <button key={v} type="button" className="syt-choice" aria-pressed={draft[stepKey] === v} onClick={() => onChoose(stepKey, v)}>
              <span>{o.label}</span>
              <Icon.Arrow />
            </button>
          ))}
        </div>
      )}

      {index > 0 && (
        <button type="button" className="syt-back" onClick={onBack}><Icon.Arrow /> Back</button>
      )}
    </div>
  );
}

function CurrencyPicker({ value, onChange }: { value: Currency; onChange: (c: Currency) => void }) {
  return (
    <div className="syt-cur" role="group" aria-label="Currency">
      {CURRENCY_LIST.map((c) => (
        <button key={c} type="button" aria-pressed={value === c} onClick={() => onChange(c)}>{c}</button>
      ))}
    </div>
  );
}

/* ── The brief, building as they answer ────────────────── */

function Sk({ w }: { w: number | string }) {
  return <span className="syt-sk" style={{ width: typeof w === "number" ? `${w}px` : w }} />;
}

function SkKpi() {
  return (
    <div className="kpi">
      <Sk w="70%" />
      <Sk w={44} />
      <Sk w="55%" />
    </div>
  );
}

const Spark = () => (
  <span className="spark"><svg width="13" height="13" viewBox="0 0 24 24" aria-hidden><circle cx="12" cy="12" r="5" fill="currentColor" /></svg></span>
);

/**
 * A glow on the parts the last answer changed. The key remounts them on each
 * new answer, so the animation plays again.
 */
const glow = (last: Last, id: string, keys: StepKey[]) => {
  const hit = Boolean(last && keys.includes(last.key));
  return { key: hit ? `${id}-${last!.n}` : id, className: hit ? " syt-hl" : "" };
};

function Preview({ d, last }: { d: Partial<Answers>; last: Last }) {
  const company = d.site ? companyFromSite(d.site) : "";
  const stall = d.stall ? STALLS[d.stall] : null;
  const reps = d.size ? SIZES[d.size].reps : null;
  const risk = riskFrom(d);
  const cur = d.cur ?? DEFAULTS.cur;
  const spot = d.spot ? quarter({ ...DEFAULTS, ...d }) : null;
  const gRisk = glow(last, "risk", ["stall", "spot", "deal", "dpm"]);
  const gTeam = glow(last, "team", ["motion", "size"]);
  const gStall = glow(last, "stall", ["stall"]);
  const gReps = glow(last, "reps", ["size"]);
  return (
    <div className="syt-preview" aria-hidden="true">
      <p className="syt-preview-lab">Your Monday brief, building as you answer</p>
      <div key={gRisk.key} className={`syt-risk${gRisk.className}`}>
        <span className="syt-risk-k">
          At risk before it&rsquo;s spotted{spot ? <>, about {weeksLabel(spot.today, spot.plus)} in</> : null}
        </span>
        {risk !== null ? <b>{formatMoney(risk, cur)}</b> : <Sk w={150} />}
        <span className="syt-risk-sub">{risk === null ? "Builds as you answer" : d.dpm ? "Worked out from your answers" : "Uses a typical deal count until your last answer"}</span>
      </div>
      <div className="app">
        <div className="app-top">
          <span className="av">{company ? initials(company) : "?"}</span>
          <div>
            <div className="hello">Good morning</div>
            <div key={gTeam.key} className={`sub${gTeam.className}`}>
              {company || "Your team"} · {d.motion ? <span className="syt-in">{MOTIONS[d.motion].label}</span> : <Sk w={92} />} · {reps ? <span className="syt-in">{reps} reps</span> : <Sk w={40} />}
            </div>
          </div>
          <ExampleData />
        </div>
        <div className="kpis">
          <Kpi l="Team to target" v="84%" d="+6 pts this month" />
          {reps ? <div key={gReps.key} className={`syt-kpi-wrap${gReps.className}`}><Kpi l="Reps on track" v={`${reps - 2} of ${reps}`} d="Same as last week" /></div> : <SkKpi />}
          {stall ? <div key={gStall.key} className={`syt-kpi-wrap is-down${gStall.className}`}><Kpi l={stall.kpi[0]} v={stall.kpi[1]} d={stall.kpi[2]} down /></div> : <SkKpi />}
          <Kpi l="Plans running" v="1" d="Early signal" />
        </div>
        <div className="coach">
          <div className="coach-h"><Spark />Your coach</div>
          {stall ? <p key={d.stall} className="syt-in">{stall.coach}</p> : <div className="syt-sk-lines"><Sk w="94%" /><Sk w="82%" /><Sk w="56%" /></div>}
        </div>
        <div className="panel">
          <div className="panel-h"><span>Needs you this week</span><span className="sub">1 rep</span></div>
          <div className="rep">
            <span className="av s t">SA</span>
            <span className="nm">Sam A.</span>
            <span className="pill behind">Behind target</span>
            {stall ? <span key={d.stall} className="gap syt-in">{stall.gap}</span> : <span className="gap"><Sk w="90%" /></span>}
          </div>
        </div>
      </div>
    </div>
  );
}

/** The phone's version of the preview: three cells at the top of the question card. */
function MiniBrief({ d, last }: { d: Partial<Answers>; last: Last }) {
  const team = d.motion ? `${MOTIONS[d.motion].short}${d.size ? ` · ${SIZES[d.size].reps} reps` : ""}` : null;
  const stall = d.stall ? STALLS[d.stall].short : null;
  const risk = riskFrom(d);
  const gTeam = glow(last, "team", ["motion", "size"]);
  const gStall = glow(last, "stall", ["stall"]);
  const gRisk = glow(last, "risk", ["stall", "spot", "deal", "dpm"]);
  return (
    <div className="syt-mini" aria-hidden="true">
      <div key={gTeam.key} className={`syt-mini-c${gTeam.className}`}><span className="k">Team</span>{team ? <b>{team}</b> : <Sk w={64} />}</div>
      <div key={gStall.key} className={`syt-mini-c${gStall.className}`}><span className="k">Stalls at</span>{stall ? <b>{stall}</b> : <Sk w={56} />}</div>
      <div key={gRisk.key} className={`syt-mini-c is-risk${gRisk.className}`}><span className="k">At risk</span>{risk !== null ? <b>{formatMoney(risk, d.cur ?? DEFAULTS.cur)}</b> : <Sk w={60} />}</div>
    </div>
  );
}

/* ── Their answers, as chips they can change ───────────── */

function AnswerChips({
  a, open, setOpen, onPick, onRestart,
}: {
  a: Answers; open: ChipKey | null; setOpen: (k: ChipKey | null) => void;
  onPick: (k: ChipKey, patch: Partial<Answers>) => void; onRestart: () => void;
}) {
  return (
    <div className="syt-answers" id="syt-answers">
      <ul className="syt-chips" aria-label="Your answers">
        {CHIPS.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              className={`syt-chip${open === s.key ? " on" : ""}`}
              aria-expanded={open === s.key}
              aria-controls={open === s.key ? "syt-edit" : undefined}
              onClick={() => setOpen(open === s.key ? null : s.key)}
            >
              <span className="k">{s.chip}</span>
              <span className="v">{chipLabel(a, s.key) || "Add a name"}</span>
              <Icon.Chevron />
            </button>
          </li>
        ))}
        <li><button type="button" className="syt-link syt-restart" onClick={onRestart}><Icon.Reset /> Start over</button></li>
      </ul>
      {open && <EditPanel key={open} k={open} a={a} onPick={onPick} onClose={() => setOpen(null)} />}
    </div>
  );
}

function EditPanel({ k, a, onPick, onClose }: { k: ChipKey; a: Answers; onPick: (k: ChipKey, patch: Partial<Answers>) => void; onClose: () => void }) {
  const step = CHIPS.find((s) => s.key === k)!;
  const [site, setSite] = useState(a.site);
  const [cur, setCur] = useState<Currency>(a.cur);
  return (
    <div className="syt-edit" id="syt-edit" onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}>
      <p className="syt-edit-q" id="syt-edit-q">{step.title}</p>
      {k === "site" ? (
        <form className="syt-edit-site" onSubmit={(e) => { e.preventDefault(); onPick("site", { site: site.trim() }); }}>
          <div className="field">
            <label className="sr-only" htmlFor="syt-edit-in">Company name or website</label>
            <input id="syt-edit-in" autoComplete="organization" spellCheck={false} maxLength={120} placeholder="e.g. dunefreight.com" value={site} onChange={(e) => setSite(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Update</button>
        </form>
      ) : k === "deal" ? (
        <>
          <CurrencyPicker value={cur} onChange={setCur} />
          <div className="syt-opts" role="group" aria-labelledby="syt-edit-q">
            {DEAL_PRESETS[cur].map((p) => (
              <button key={p.label} type="button" className="syt-opt" aria-pressed={a.cur === cur && a.deal === p.value} onClick={() => onPick("deal", { cur, deal: p.value })}>{p.label}</button>
            ))}
          </div>
        </>
      ) : k === "dpm" ? (
        <div className="syt-opts" role="group" aria-labelledby="syt-edit-q">
          {DPM_BANDS.map((b) => (
            <button key={b.label} type="button" className="syt-opt" aria-pressed={a.dpm === b.value} onClick={() => onPick("dpm", { dpm: b.value })}>{b.label}</button>
          ))}
        </div>
      ) : k === "industry" ? (
        <div className="syt-opts" role="group" aria-labelledby="syt-edit-q">
          {(Object.keys(INDUSTRIES) as Industry[]).map((v) => (
            <button key={v} type="button" className="syt-opt" aria-pressed={a.industry === v} onClick={() => onPick("industry", { industry: v })}>{INDUSTRIES[v].label}</button>
          ))}
        </div>
      ) : (
        <div className="syt-opts" role="group" aria-labelledby="syt-edit-q">
          {Object.entries(OPTIONS[k]).map(([v, o]) => (
            <button key={v} type="button" className="syt-opt" aria-pressed={a[k] === v} onClick={() => onPick(k, { [k]: v })}>{o.label}</button>
          ))}
        </div>
      )}
      <button type="button" className="syt-close" onClick={onClose} aria-label="Close"><Icon.X /></button>
    </div>
  );
}

/* ── How we worked it out: every input, editable ───────── */

/** A number field that keeps its own text while typing and commits valid numbers. */
function NumberField({ id, value, onCommit, max }: { id: string; value: number; onCommit: (n: number) => void; max: number }) {
  const show = (n: number) => n.toLocaleString("en-GB");
  const [text, setText] = useState(show(value));
  return (
    <input
      id={id}
      className="syt-num"
      inputMode="decimal"
      value={text}
      onChange={(e) => {
        setText(e.target.value);
        const n = Number(e.target.value.replace(/[^0-9.]/g, ""));
        if (e.target.value.trim() !== "" && Number.isFinite(n)) onCommit(Math.min(max, Math.max(0, n)));
      }}
      onBlur={() => setText(show(value))}
    />
  );
}

function CostDetail({ a, onTweak }: { a: Answers; onTweak: (patch: Partial<Answers>) => void }) {
  const c = slipCost(a);
  const q = quarter(a);
  const s = STALLS[a.stall];
  // The weekly figure is already rounded; totals are exact multiples of it, so they add up on the page.
  const m = (v: number) => formatMoney(v, a.cur);
  return (
    <div className="syt-how-body">
      <div className="syt-inputs">
        <div className="field">
          <label htmlFor="syt-dpm">Deals a rep closes a month</label>
          <NumberField id="syt-dpm" value={c.dpm} max={100} onCommit={(n) => onTweak({ dpm: n })} />
        </div>
        <div className="field">
          <label htmlFor="syt-deal">Average deal</label>
          <span className="syt-money">
            <select aria-label="Currency" value={a.cur} onChange={(e) => { const cur = e.target.value as Currency; onTweak({ cur, deal: DEAL_PRESETS[cur][1].value }); }}>
              {CURRENCY_LIST.map((cur) => <option key={cur} value={cur}>{cur}</option>)}
            </select>
            <NumberField key={a.cur} id="syt-deal" value={a.deal} max={DEAL_MAX} onCommit={(n) => onTweak({ deal: Math.round(n) })} />
          </span>
        </div>
      </div>
      <p className="syt-model"><b>The example:</b> {s.rate.say}</p>
      <dl className="syt-sums">
        <div><dt>Revenue exposed each week it goes unnoticed</dt><dd>{m(c.weekly)}</dd></div>
        <div><dt>Weeks before it&rsquo;s spotted today</dt><dd>{q.today}{q.plus ? "+" : ""}</dd></div>
        <div className="is-total"><dt>Potentially at risk before it&rsquo;s spotted</dt><dd>{m(c.today)}</dd></div>
        <div><dt>If one slip like this happens each quarter</dt><dd>{m(c.yearly)} a year</dd></div>
      </dl>
      {q.back > 0 ? (
        <p className="syt-how-note">PraiseLoop flags it in the Monday brief by week {PL_WEEKS}, {q.back}{q.plus ? "+" : ""} {q.back === 1 ? "week" : "weeks"} earlier. Spotting it sooner doesn&rsquo;t win that revenue back by itself; it gives the plan a head start.</p>
      ) : (
        <p className="syt-how-note">PraiseLoop won&rsquo;t spot it sooner than you do. What changes is knowing why, and that&rsquo;s the next section.</p>
      )}
    </div>
  );
}

/** The first eight weeks of the quarter, where everything happens; labels sit on the markers. */
const SHOW_WEEKS = 8;

function QuarterDiagram({ today }: { today: number }) {
  const pctOf = (w: number) => (w / SHOW_WEEKS) * 100;
  const pct = (w: number) => `${pctOf(w)}%`;
  const span = (from: number, to: number) => ({ left: pct(from), width: pct(Math.min(SHOW_WEEKS, to) - from) });
  const edge = (w: number) => (pctOf(w) < 16 ? " at-l" : pctOf(w) > 84 ? " at-r" : "");
  return (
    <figure className="syt-qd">
      <figcaption className="syt-qd-note">
        Say Sam starts slipping in the first week of the quarter.
        <span className="sr-only"> Today it&rsquo;s spotted around week {today}, then a 1:1 works out why. With PraiseLoop it&rsquo;s in the brief by week {PL_WEEKS}, the plan runs weeks {PL_WEEKS + 1} to {EARLY_WEEK} with an early signal when it ends, and the verdict reads in week {VERDICT_WEEK}.</span>
      </figcaption>
      <div className="syt-qd-chart" aria-hidden="true">
        <div className="syt-qd-row">
          <span className="syt-qd-name">Today</span>
          <div className="syt-qd-track">
            <span className="seg qd-slip" style={span(0, today)}><em>Unnoticed</em></span>
            <span className="seg qd-why" style={span(today, today + 1)}><em>Why?</em></span>
            <i className="mark qd-today" style={{ left: pct(today) }} />
            <span className={`qd-lab qd-today${edge(today)}`} style={{ left: pct(today) }}>Spotted · wk {today}</span>
          </div>
        </div>
        <div className="syt-qd-row">
          <span className="syt-qd-name">PraiseLoop</span>
          <div className="syt-qd-track">
            <span className="seg qd-slip" style={span(0, PL_WEEKS)} />
            <span className="seg qd-plan" style={span(PL_WEEKS, EARLY_WEEK)}><em>Coach</em></span>
            <span className="seg qd-measure" style={span(EARLY_WEEK, VERDICT_WEEK)}><em>Measure</em></span>
            <i className="mark qd-brief" style={{ left: pct(PL_WEEKS) }} />
            <i className="mark qd-verdict" style={{ left: pct(VERDICT_WEEK) }} />
            <span className={`qd-lab qd-brief${edge(PL_WEEKS)}`} style={{ left: pct(PL_WEEKS) }}>Flagged · wk {PL_WEEKS}</span>
            <span className={`qd-lab qd-verdict${edge(VERDICT_WEEK)}`} style={{ left: pct(VERDICT_WEEK) }}>Verdict · wk {VERDICT_WEEK}</span>
          </div>
        </div>
        <div className="syt-qd-row axis">
          <span className="syt-qd-name">Week</span>
          <div className="syt-qd-weeks">
            {Array.from({ length: SHOW_WEEKS }, (_, i) => <span key={i}>{i + 1}</span>)}
          </div>
        </div>
        <p className="syt-qd-tail">The quarter runs to week {QUARTER_WEEKS}.</p>
      </div>
    </figure>
  );
}

/* ── What PraiseLoop would find (free) ─────────────────── */

function ScenarioCard({ scenario }: { scenario: NonNullable<Team["scenario"]> }) {
  return (
    <div className="syt-scenario">
      <span className="rec-k">Illustrative scenario for {scenario.business}</span>
      <p className="syt-scenario-h">{scenario.headline}</p>
      <span className="syt-scenario-k">What PraiseLoop would look at</span>
      <ul>
        {scenario.lookFor.map((l) => <li key={l}><Icon.Search />{l}</li>)}
      </ul>
    </div>
  );
}

/** Right of the number: when Sam's slip gets noticed, today and with PraiseLoop. */
function TimelineCard({ today, plus }: { today: number; plus: boolean }) {
  return (
    <div className="syt-when-card">
      <span className="syt-when-h">When a slip gets noticed</span>
      <QuarterDiagram today={today} />
      <ol className="syt-when-key">
        <li><b>Detect</b> in the Monday brief by week {PL_WEEKS}{today > PL_WEEKS ? `, ${today - PL_WEEKS}${plus ? "+" : ""} ${today - PL_WEEKS === 1 ? "week" : "weeks"} sooner` : ""}</li>
        <li><b>Coach</b> a two-week plan, agreed at the 1:1</li>
        <li><b>Measure</b> an early signal at day 14, the verdict at day 21</li>
      </ol>
    </div>
  );
}

/**
 * Sam's diagnosis: how far the number fell, what PraiseLoop checked (and ruled
 * out), the one habit behind it, and the plan. The evidence is always shown.
 */
function Diagnosis({ t, planOpen, onTogglePlan, onAgree }: { t: Team; planOpen: boolean; onTogglePlan: () => void; onAgree: () => void }) {
  const d = t.stall.drop;
  const warn = t.evidence.find(([, , tone]) => tone === "wn");
  return (
    <div className="app rec syt-diag" id="find-card">
      <div className="app-top">
        <span className="av t">SA</span>
        <div>
          <div className="hello">Sam A. · {t.role}</div>
          <div className="sub">{t.stall.kpi[0]}, against his own normal</div>
        </div>
        <ExampleData />
      </div>
      <div className="syt-drop">
        <h3>{d.headline}</h3>
        <div className="syt-drop-nums" aria-label={`${d.normal}, ${d.normalSub}, down to ${d.now}, ${d.nowSub}`}>
          <span className="was"><b>{d.normal}</b><small>{d.normalSub}</small></span>
          <Icon.Arrow />
          <span className="now"><b>{d.now}</b><small>{d.nowSub}</small></span>
        </div>
      </div>
      <div className="syt-checks">
        <span className="rec-k">What PraiseLoop checked</span>
        <ul>
          {t.evidence.map(([k, v, tone]) => (
            <li key={k} className={tone === "ok" ? "is-ok" : "is-off"}>
              <span className="mk" aria-hidden="true">{tone === "ok" ? <Icon.Check /> : <Icon.X />}</span>
              <span className="lab">{k}</span>
              <b>{v}</b>
              <span className="sr-only">{tone === "ok" ? " (in line with his normal)" : " (off his normal)"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="syt-diag-row is-found">
        <span className="rec-k">Coaching opportunity identified</span>
        <p>{t.stall.found}</p>
      </div>
      <div className="syt-diag-row is-fix">
        <span className="rec-k">Recommended coaching</span>
        <p>{t.stall.kit.habit}</p>
      </div>
      <div className="syt-diag-actions">
        <button type="button" className="syt-diag-btn" aria-expanded={planOpen} aria-controls="syt-plan" onClick={onTogglePlan}>
          Preview Sam&rsquo;s coaching plan <Icon.Chevron />
        </button>
      </div>
      {planOpen && (
        <div className="syt-in" id="syt-plan">
          <PlanCoach
            label="Recommended plan · 2 weeks"
            text={t.stall.plan}
            primary="Agree plan"
            done="Agreed. Sam has the plan"
            onDone={onAgree}
            why={warn ? <>Because of this: {warn[0].toLowerCase()}, {warn[1]}. The plan works on that one habit and nothing else.</> : null}
          />
        </div>
      )}
      <div className="rec-foot"><Icon.Check /> Tracked against Sam&rsquo;s own last eight weeks.</div>
    </div>
  );
}

/**
 * "Did it work?": the habit and the number it moved, before and after, with
 * sample sizes, and a chart drawn to scale from the same numbers. Weekly
 * points: his normal, the dip (flagged, plan starts), two plan weeks, then
 * the verdict a week later.
 */
function Outcome({ t, play = 0 }: { t: Team; play?: number }) {
  const { did, moved, planShort } = t.stall;
  const { normal: n, from: f, to } = moved.series;
  const vals = [n, n * 1.03, n * 0.97, n * 1.01, n - (n - f) * 0.5, f, f + (to - f) * 0.35, f + (to - f) * 0.75, to];
  const lo = Math.min(...vals);
  const hi = Math.max(...vals);
  const pad = (hi - lo) * 0.18 || 1;
  const top = 34;
  const bottom = 138;
  const y = (v: number) => bottom - ((v - (lo - pad)) / (hi + 2 * pad - lo) * (bottom - top));
  const x = (i: number) => 40 + i * 50;
  const pts = vals.map((v, i) => `${x(i)},${y(v).toFixed(1)}`).join(" ");
  const endY = y(to);
  const normY = y(n);
  const unit = moved.to.endsWith("%") ? "%" : "";
  const sample = (v: string, nn: string) => <>{v}{nn ? <small>{nn}</small> : null}</>;
  return (
    <div className="syt-outcome">
      <div className="syt-outcome-h">
        <span className="av t">SA</span>
        <div>
          <div className="hello">Sam A. · Did it work?</div>
          <div className="sub">Plan: {planShort}</div>
        </div>
        <ExampleData />
      </div>
      <table className="syt-ba">
        <thead><tr><th scope="col"><span className="sr-only">Measure</span></th><th scope="col">Before</th><th scope="col">After</th></tr></thead>
        <tbody>
          <tr>
            <th scope="row"><span className="k">The habit</span>{did.sub}</th>
            <td>{sample(did.from, did.fromN)}</td>
            <td className="up">{sample(did.to, did.toN)}</td>
          </tr>
          <tr>
            <th scope="row"><span className="k">The number it moved</span>{moved.sub}</th>
            <td>{sample(moved.from, moved.fromN)}</td>
            <td className="up">{sample(moved.to, moved.toN)}</td>
          </tr>
        </tbody>
      </table>
      <svg key={play} className="syt-chart" viewBox="0 0 480 170" role="img" aria-label={`Sam, ${moved.sub}: around his normal of ${n}${unit}, down to ${f}${unit}, then ${to}${unit} by the verdict.`}>
        <rect x="290" y="14" width="100" height="126" className="c-plan" />
        <text x="296" y="28" className="c-tag">PLAN · 2 WEEKS</text>
        <line x1="30" y1={normY} x2="470" y2={normY} className="c-norm" />
        <text x="34" y={normY - 7} className="c-lab">{moved.normal}</text>
        <polyline points={pts} pathLength={1} className="c-line" />
        <circle cx={x(5)} cy={y(f)} r="4.5" className="c-flag" />
        <circle cx={x(8)} cy={endY} r="5.5" className="c-end" />
        <text x={x(8) - 6} y={endY - 11} textAnchor="end" className="c-val">{moved.to}</text>
        <line x1="30" y1="148" x2="470" y2="148" className="c-axis" />
        <text x="40" y="164" className="c-tick">His normal</text>
        <text x={x(5)} y="164" textAnchor="middle" className="c-tick">Flagged</text>
        <text x={x(7)} y="164" textAnchor="middle" className="c-tick">Day 14</text>
        <text x={x(8)} y="164" textAnchor="end" className="c-tick">Day 21</text>
      </svg>
      <p className="syt-outcome-foot"><Icon.Check /> {MEASURE_SAY} <span className="muted">Illustrative outcome.</span></p>
    </div>
  );
}

/* ── The same 1:1, two ways ────────────────────────────── */

function TalkBlock({ t }: { t: Team }) {
  const line = ([who, text]: [string, string], i: number) => (
    <p key={i} className={`syt-line ${who === "M" ? "m" : "s"}`}>
      <span className="who">{who === "M" ? "You" : "Sam"}</span>
      <span className="say">{text}</span>
    </p>
  );
  return (
    <>
      <div className="syt-head">
        <h2>The same 1:1 with Sam, two ways.</h2>
        <p className="syt-flag">The difference is what you walk in knowing. <ExampleData /></p>
      </div>
      <div className="syt-convos">
        <figure className="syt-convo is-today">
          <figcaption>Today</figcaption>
          {t.stall.talkToday.map(line)}
          <p className="syt-convo-foot">Twenty minutes in, you&rsquo;re still working out why.</p>
        </figure>
        <figure className="syt-convo is-pl">
          <figcaption>With PraiseLoop</figcaption>
          {t.stall.talkPl.map(line)}
          <p className="syt-convo-foot">The plan is agreed early, and the rest of the 1:1 is about Sam&rsquo;s deals.</p>
        </figure>
      </div>
    </>
  );
}

/* ── Mock buttons that do what they say ────────────────── */

function CoachCard({
  label = "Your coach", text, primary, secondary, onPrimary, onSecondary, primaryPressed, secondaryExpanded, note, nudge,
}: {
  label?: string; text: string; primary: React.ReactNode; secondary: string;
  onPrimary: () => void; onSecondary: () => void;
  primaryPressed?: boolean; secondaryExpanded?: boolean; note?: React.ReactNode;
  /** A one-off glow on the primary button, to show it's clickable. */
  nudge?: boolean;
}) {
  return (
    <div className="coach">
      <div className="coach-h"><Spark />{label}</div>
      <p>{text}</p>
      <div className="row">
        <button type="button" className={`cbtn o${nudge ? " syt-nudge" : ""}`} onClick={onPrimary} aria-pressed={primaryPressed}>{primary}</button>
        <button type="button" className="cbtn g" onClick={onSecondary} aria-expanded={secondaryExpanded}>{secondary}</button>
      </div>
      {note && <p className="syt-coach-note">{note}</p>}
    </div>
  );
}

/** A plan card: the primary button agrees/starts it, "Why this?" shows the reason. */
function PlanCoach({ label, text, primary, done, why, onDone }: { label?: string; text: string; primary: string; done: string; why: React.ReactNode; onDone?: () => void }) {
  const [isDone, setDone] = useState(false);
  const [showWhy, setShowWhy] = useState(false);
  return (
    <CoachCard
      label={label}
      text={text}
      primary={isDone ? <><Icon.Check /> {done}</> : primary}
      onPrimary={() => { if (!isDone) onDone?.(); setDone(true); }}
      primaryPressed={isDone}
      secondary="Why this?"
      onSecondary={() => setShowWhy((v) => !v)}
      secondaryExpanded={showWhy}
      note={showWhy ? why : null}
    />
  );
}

/* ── The top of the brief ──────────────────────────────── */

function BriefTop({ t, onPlan, onEvidence, nudgedRef }: { t: Team; onPlan: () => void; onEvidence: () => void; nudgedRef: React.RefObject<boolean> }) {
  const [kl, kv, kd] = t.stall.kpi;
  const box = useRef<HTMLDivElement>(null);
  const [nudge, setNudge] = useState(false);

  // The first time the brief is properly in view, "See Sam's plan" glows once. Never again after that.
  useEffect(() => {
    const el = box.current;
    if (!el || nudgedRef.current || !("IntersectionObserver" in window)) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting || nudgedRef.current) return;
      nudgedRef.current = true;
      io.disconnect();
      setNudge(true);
      timer = setTimeout(() => setNudge(false), 2600);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => {
      io.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [nudgedRef]);

  return (
    <div className="app" ref={box}>
      <div className="app-top">
        <span className="av">{t.avatar}</span>
        <div>
          <div className="hello">Good morning</div>
          <div className="sub">Monday brief · {t.company || "Your team"} · {t.reps} reps</div>
        </div>
        <ExampleData />
      </div>
      <div className="kpis">
        <Kpi l="Team to target" v="84%" d="+6 pts this month" />
        <Kpi l="Reps on track" v={`${t.reps - 2} of ${t.reps}`} d="Same as last week" />
        <Kpi l={kl} v={kv} d={kd} down />
        <Kpi l="Plans running" v="1" d="Early signal" />
      </div>
      <CoachCard text={t.stall.coach} primary="See Sam’s plan" secondary="See the evidence" onPrimary={onPlan} onSecondary={onEvidence} nudge={nudge} />
      <div className="panel">
        <div className="panel-h"><span>Needs you this week</span><span className="sub">1 rep</span></div>
        <RepRow {...t.sam} />
      </div>
    </div>
  );
}

/* ── The gate: the 14-day coaching plan, for a work email ── */

function Gate({ t, sending, onUnlock }: { t: Team; sending: boolean; onUnlock: (email: string, hp: string) => void }) {
  const [email, setEmail] = useState("");
  const [hp, setHp] = useState("");
  const k = t.stall.kit;
  return (
    <div className="syt-gate">
      <div className="syt-gate-copy">
        <span className="eyebrow">Free coaching plan</span>
        <h2>Get your 14-day coaching plan.</h2>
        <p className="lede">A practical plan to help your team {t.stall.goal}.</p>
        <ul className="syt-ticks">
          <li><Icon.Check />What to check in your CRM</li>
          <li><Icon.Check />A 1:1 script: what to say, and answers to the pushback</li>
          <li><Icon.Check />How to measure improvement</li>
          <li><Icon.Check />A one-page summary to forward to your head of sales</li>
        </ul>
        <form className="syt-form" onSubmit={(e) => { e.preventDefault(); onUnlock(email.trim(), hp); }}>
          <div className="hp-field" aria-hidden="true">
            <label htmlFor="hp-syt">Leave this empty</label>
            <input id="hp-syt" name="hp" tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
          </div>
          <span className="syt-input">
            <Icon.Mail />
            <input type="email" required placeholder="Work email" aria-label="Work email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </span>
          <button type="submit" className="btn btn-primary" disabled={sending}>
            {sending ? "Sending…" : <>Send me my coaching plan <Icon.Arrow /></>}
          </button>
        </form>
        <p className="syt-fine">Opens here straight away. One email with the plan, and no mailing list. Our team sees your answers, so any follow-up starts from this page.</p>
      </div>
      <div className="syt-gate-peek" aria-hidden="true">
        <span className="syt-peek-h">The 14-day coaching plan for {t.stall.problem}</span>
        <div className="syt-peek-step">
          <span className="n">1</span>
          <div><b>What to check in your CRM</b><p>{k.find[0]}</p></div>
        </div>
        <div className="syt-peek-step is-locked">
          <span className="n">2</span>
          <div><b>The 1:1 script, with answers to the pushback</b><Sk w="88%" /><Sk w="64%" /></div>
        </div>
        <div className="syt-peek-step is-locked">
          <span className="n">3</span>
          <div><b>One habit, for 14 days, with a tracker</b><Sk w="80%" /><Sk w="50%" /></div>
        </div>
        <div className="syt-peek-step is-locked">
          <span className="n">4</span>
          <div><b>How to measure improvement</b><Sk w="72%" /></div>
        </div>
        <div className="syt-peek-step is-locked">
          <span className="n"><Icon.File /></span>
          <div><b>A one-page summary for your head of sales</b><Sk w="60%" /></div>
        </div>
        <span className="syt-peek-lock"><Icon.Lock /> Unlocks with your email</span>
      </div>
    </div>
  );
}

/* ── More of the brief, as tabs (free) ─────────────────── */

function FullBrief({ t, tab, setTab }: { t: Team; tab: TabId; setTab: (id: TabId) => void }) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: React.KeyboardEvent) => {
    const i = TABS.findIndex((x) => x.id === tab);
    const j = e.key === "ArrowRight" ? (i + 1) % TABS.length
      : e.key === "ArrowLeft" ? (i - 1 + TABS.length) % TABS.length
      : e.key === "Home" ? 0
      : e.key === "End" ? TABS.length - 1
      : -1;
    if (j < 0) return;
    e.preventDefault();
    setTab(TABS[j].id);
    tabRefs.current[j]?.focus();
  };
  return (
    <>
      <div className="syt-tabs" role="tablist" aria-label="More of the brief" onKeyDown={onKey}>
        {TABS.map((x, i) => (
          <button
            key={x.id}
            ref={(el) => { tabRefs.current[i] = el; }}
            type="button"
            role="tab"
            id={`syt-tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls="syt-panel"
            tabIndex={tab === x.id ? 0 : -1}
            className={`syt-tab${tab === x.id ? " on" : ""}`}
            onClick={() => { setTab(x.id); track("syt_tab", { tab: x.id }); if (x.id === "diw") track("syt_outcome_viewed", { from: "tab" }); }}
          >
            {x.label}
          </button>
        ))}
      </div>
      <div className="syt-panel" role="tabpanel" id="syt-panel" aria-labelledby={`syt-tab-${tab}`} tabIndex={0}>
        {tab === "team" && <TeamTab t={t} />}
        {tab === "diw" && <Outcome t={t} />}
        {tab === "rep" && <RepTab t={t} />}
      </div>
    </>
  );
}

/** The manager's 1:1, line by line: open, ask, the likely pushback, agree, review. */
function Script1to1({ t }: { t: Team }) {
  const sc = t.stall.script;
  return (
    <div className="syt-script">
      <div className="syt-script-step">
        <span className="syt-script-k">Open with what&rsquo;s working</span>
        <p className="syt-script-say">&ldquo;{sc.open}&rdquo;</p>
      </div>
      <div className="syt-script-step">
        <span className="syt-script-k">Then ask, and listen</span>
        <p className="syt-kit-q">&ldquo;{t.stall.question}&rdquo;</p>
      </div>
      <div className="syt-script-step">
        <span className="syt-script-k">If you hear&hellip;</span>
        <dl className="syt-objections">
          {sc.objections.map(([said, reply]) => (
            <div key={said}>
              <dt>&ldquo;{said}&rdquo;</dt>
              <dd>&ldquo;{reply}&rdquo;</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="syt-script-step">
        <span className="syt-script-k">Agree one habit</span>
        <p className="syt-script-say">&ldquo;{sc.agree}&rdquo;</p>
      </div>
      <div className="syt-script-step">
        <span className="syt-script-k">Set the review</span>
        <p className="syt-script-say">&ldquo;{sc.close}&rdquo;</p>
      </div>
    </div>
  );
}

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];

function KitTab({ t }: { t: Team }) {
  const k = t.stall.kit;
  return (
    <div className="syt-kit">
      <div className="syt-kit-h">
        <h3>The 14-day coaching plan for {t.stall.problem}</h3>
        <p>Run it by hand for one rep. PraiseLoop runs it every morning for every rep, and remembers last week.</p>
      </div>
      <ol className="syt-kit-steps">
        <li>
          <span className="n" aria-hidden="true">1</span>
          <div>
            <h4>What to check in your CRM</h4>
            <ul>{k.find.map((f) => <li key={f}>{f}</li>)}</ul>
          </div>
        </li>
        <li>
          <span className="n" aria-hidden="true">2</span>
          <div>
            <h4>What to coach on: the 1:1 script</h4>
            <Script1to1 t={t} />
          </div>
        </li>
        <li>
          <span className="n" aria-hidden="true">3</span>
          <div>
            <h4>Agree one habit, for 14 days</h4>
            <p className="syt-kit-habit">{k.habit}</p>
            <p>Every working day, note it: {k.track}</p>
            <div className="syt-tracker" role="group" aria-label="Two-week tracker">
              {[1, 2].map((w) => (
                <div key={w} className="syt-tracker-row">
                  <span className="wk">Week {w}</span>
                  {DAYS.map((d) => (
                    <label key={d}><input type="checkbox" aria-label={`Week ${w}, ${d}`} /><span>{d}</span></label>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </li>
        <li>
          <span className="n" aria-hidden="true">4</span>
          <div>
            <h4>How to measure improvement</h4>
            <p>First the habit: <b>{k.behaviour}</b>. Then the number it should move: <b>{k.outcome}</b>.</p>
            <p>{MEASURE_SAY} If it didn&rsquo;t move, try a different habit, not more of the same.</p>
          </div>
        </li>
      </ol>
    </div>
  );
}

function TeamTab({ t }: { t: Team }) {
  return (
    <div className="syt-team">
      <div className="panel">
        <div className="panel-h"><span>What moved</span><span className="sub">Worth recognising</span></div>
        <RepRow {...t.priya} />
      </div>
      <div className="panel">
        <div className="panel-h"><span>Your team, rep by rep</span><span className="sub">{t.reps} reps</span></div>
        <RepRow {...t.sam} />
        <RepRow {...t.priya} gap="Rising. See above." />
        {t.rest.map((r) => <RepRow key={r.name} {...r} />)}
        {t.more > 0 && <div className="syt-more">+ {t.more} more, on track against their own normal</div>}
      </div>
    </div>
  );
}

function RepTab({ t }: { t: Team }) {
  return (
    <div className="syt-rep">
      <div className="app narrow">
        <div className="app-top">
          <span className="av t">SA</span>
          <div>
            <div className="hello">Today, Sam</div>
            <div className="sub">Tuesday · 9 working days left this month</div>
          </div>
          <ExampleData />
        </div>
        <div className="panel target">
          <div className="target-h"><span>Month to target</span><span>74%</span></div>
          <div className="bar lt"><span style={{ width: "74%" }} /></div>
          <div className="target-note"><b>Forecast 92%.</b> One more win this month gets you there.</div>
        </div>
        <PlanCoach
          text={t.stall.repPlan}
          primary="Start this week"
          done="Started. Day 1 of 10"
          why={<>{t.stall.changedLead} {t.stall.changedRest}</>}
        />
        <div className="mini note">
          <span className="lab">Your plan · 10 working days</span>
          <div>Agreed with your manager. First step: {t.stall.todayStep}</div>
        </div>
      </div>
      <div className="syt-rep-copy">
        <p>Sam sees his own numbers, his plan and how far he is from target.</p>
        <p>He&rsquo;s measured against his own best weeks, not ranked against the team. And there are no labels: ahead of target, on track or behind it.</p>
        <p><Link className="textlink" href="/for/reps">More on what reps get</Link></p>
      </div>
    </div>
  );
}
