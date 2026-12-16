/**
 * "See your team on PraiseLoop" (/see-your-team): the answers a visitor gives
 * and the sample page built from them. Pure data, shared by the page and by
 * /api/see-your-team, which emails the same content.
 *
 * Every claim here must match the shipped product (coach-led, Dec 2026): the
 * Monday brief, two-week plans the manager agrees, "Did it work?" against each
 * rep’s own last eight weeks, HubSpot and Fathom as the live sources. No coins,
 * rewards or Slack/Teams. The reps and numbers are made up and labelled
 * "Illustrative" wherever they show. Money is "at risk", never "lost" or "won
 * back": spotting a slip sooner doesn't recover a week by itself.
 */

import { formatMoney, type Currency } from "./roi";

export type Motion = "outbound" | "inbound" | "field" | "account";
export type Stall = "meetings" | "qualify" | "proposal" | "nextstep";
export type Spot = "week" | "fortnight" | "month" | "quarter";
export type Size = "s" | "m" | "l" | "xl";
export type Industry = "any" | "recruitment" | "software" | "property" | "automotive";

/**
 * `deal` is an average deal size in `cur`. `dpm` is deals a rep closes in a
 * normal month; 0 means "use the default for how the team sells".
 */
export type Answers = { site: string; motion: Motion; stall: Stall; spot: Spot; size: Size; cur: Currency; deal: number; dpm: number; industry: Industry };

/** Fallbacks for anything missing or invalid (e.g. a hand-edited URL). */
export const DEFAULTS: Answers = { site: "", motion: "outbound", stall: "proposal", spot: "month", size: "m", cur: "GBP", deal: 12_000, dpm: 0, industry: "any" };

/* ── Deal size (prices the slip) ───────────────────────── */

/** Same currencies as the ROI calculator, so a link between the two keeps working. */
export const CURRENCY_LIST: Currency[] = ["GBP", "USD", "EUR", "AED"];

/** Tap-to-pick bands for the deal-size question; the value is each band's working figure. */
export const DEAL_PRESETS: Record<Currency, { label: string; value: number }[]> = {
  GBP: [{ label: "Under £5k", value: 3_000 }, { label: "£5k to £20k", value: 12_000 }, { label: "£20k to £50k", value: 35_000 }, { label: "Over £50k", value: 80_000 }],
  USD: [{ label: "Under $5k", value: 3_000 }, { label: "$5k to $20k", value: 12_000 }, { label: "$20k to $50k", value: 35_000 }, { label: "Over $50k", value: 80_000 }],
  EUR: [{ label: "Under €5k", value: 3_000 }, { label: "€5k to €20k", value: 12_000 }, { label: "€20k to €50k", value: 35_000 }, { label: "Over €50k", value: 80_000 }],
  AED: [{ label: "Under AED 20k", value: 12_000 }, { label: "AED 20k to 75k", value: 45_000 }, { label: "AED 75k to 200k", value: 130_000 }, { label: "Over AED 200k", value: 300_000 }],
};
export const DEAL_MAX = 100_000_000;

/** Tap-to-pick bands for deals a rep closes a month; the value is each band's working figure. */
export const DPM_BANDS: { label: string; value: number }[] = [
  { label: "1 to 2", value: 1.5 },
  { label: "3 to 5", value: 4 },
  { label: "6 to 10", value: 8 },
  { label: "11 or more", value: 12 },
];

export const QUARTER_WEEKS = 13;

/**
 * When a slip reaches the Monday brief: once a rep has been below their own
 * normal two weeks running (the product's own rule). Anchors the PraiseLoop
 * track of the quarter diagram, so confirm with product before changing it.
 */
export const PL_WEEKS = 2;
/**
 * The plan runs two weeks. The early signal reads when it ends (day 14) and
 * the verdict a week later (day 21), so on the quarter: flagged in week 2,
 * plan in weeks 3 and 4, early signal at the end of week 4, verdict in week 5.
 */
export const PLAN_WEEKS = 2;
export const VERDICT_WEEKS = 3;
export const EARLY_WEEK = PL_WEEKS + PLAN_WEEKS;
export const VERDICT_WEEK = PL_WEEKS + VERDICT_WEEKS;
/** How the measuring works, in one sentence, wherever the page, email or summary says it. */
export const MEASURE_SAY = "Look for an early signal when the two weeks end, and the verdict a week after that.";

/* ── The questions ─────────────────────────────────────── */

/** `dpm`: deals a rep closes in a normal month, a starting figure the visitor can change. */
export const MOTIONS: Record<Motion, { label: string; short: string; hint: string; coach: string; role: string; activity: string; dpm: number }> = {
  outbound: { label: "Outbound new business", short: "Outbound", hint: "Finding new customers", coach: "Outbound. I’ll watch how replies turn into meetings, and meetings into deals.", role: "Account executive", activity: "calls", dpm: 3 },
  inbound: { label: "Inbound leads", short: "Inbound", hint: "Converting incoming enquiries", coach: "Inbound. I’ll watch how quickly enquiries get an answer, and how many become deals.", role: "Account executive", activity: "calls", dpm: 4 },
  field: { label: "Field sales", short: "Field sales", hint: "Selling face to face", coach: "Field sales. I’ll watch visits, follow-ups and what turns into a deal.", role: "Field sales rep", activity: "visits", dpm: 5 },
  account: { label: "Account management", short: "Account mgmt", hint: "Growing existing customers", coach: "Account management. I’ll watch client conversations and what moves each account forward.", role: "Account manager", activity: "client calls", dpm: 4 },
};

export const SPOTS: Record<Spot, { label: string; weeks: number; when: string; how: string }> = {
  week: { label: "About a week", weeks: 1, when: "About a week in", how: "at the weekly pipeline review" },
  fortnight: { label: "Two to three weeks", weeks: 3, when: "Week 2 or 3", how: "when the stuck deals come up in a review" },
  month: { label: "About a month", weeks: 4, when: "Week 4", how: "in the month-end numbers" },
  quarter: { label: "Six weeks or more", weeks: 6, when: "Week 6 or later", how: "when the quarter’s numbers come in" },
};

export const SIZES: Record<Size, { label: string; reps: number }> = {
  s: { label: "Up to 5", reps: 5 },
  m: { label: "6 to 8", reps: 8 },
  l: { label: "9 to 12", reps: 11 },
  xl: { label: "More than 12", reps: 14 },
};

/* ── What each stall looks like for the lead rep, Sam ──── */

type Evidence = [label: string, value: string, tone: "ok" | "wn"];

type StallContent = {
  label: string;
  /** A few words, for the phone's mini brief. */
  short: string;
  /** The one finding the coach would lead with, about Sam. */
  found: string;
  /** What the 14-day plan helps the team do, for the email gate. */
  goal: string;
  /** What the coach says it will look at, the moment they pick this stall. */
  coachAsk: string;
  /** The first sign, in the "Today" lane. */
  slipStart: string;
  kpi: [label: string, value: string, delta: string];
  coach: string;
  gap: string;
  changedLead: string;
  changedRest: string;
  evidence: (activity: string) => Evidence[];
  /** The coach’s recommendation, to the manager. */
  plan: string;
  /** The same plan, as the coach puts it to Sam. */
  repPlan: string;
  todayStep: string;
  question: string;
  rising: string;
  did: { label: string; from: string; to: string; sub: string; fromN: string; toN: string };
  /** `series` draws the outcome chart to scale: his normal, the dip, and where it ended. */
  moved: { from: string; to: string; sub: string; normal: string; fromN: string; toN: string; series: { normal: number; from: number; to: number } };
  /** The diagnosis headline: how far the number fell, his usual against now. */
  drop: { headline: string; normal: string; now: string; normalSub: string; nowSub: string };
  planShort: string;
  /** The problem in a manager's words, for the kit's title. */
  problem: string;
  /** Sam's rate at the stall, normal vs slipped; wins are modelled to fall in step with it. */
  rate: { normal: number; slipped: number; say: string };
  /** The same 1:1, two ways. [speaker, line]; "M" is the manager. */
  talkToday: [speaker: "M" | "S", line: string][];
  talkPl: [speaker: "M" | "S", line: string][];
  /** The gated kit: find it in the CRM, run the habit for two weeks, measure it. */
  kit: { find: string[]; habit: string; track: string; behaviour: string; outcome: string };
  /**
   * The gated 1:1 script, in the manager's words: open on what's working, ask
   * `question`, answer the likely pushback, agree the habit, set the review.
   */
  script: { open: string; objections: [said: string, reply: string][]; agree: string; close: string };
};

export const STALLS: Record<Stall, StallContent> = {
  meetings: {
    label: "Getting first meetings",
    short: "First meetings",
    found: "9 of Sam’s last 14 replies waited more than a day for an answer.",
    goal: "turn more replies into first meetings",
    coachAsk: "Let’s look at what happens between someone replying and a first meeting in the diary.",
    slipStart: "Sam books fewer first meetings than usual.",
    kpi: ["Meetings booked", "31", "-9 on normal"],
    coach: "The pipeline is thin at the top, not further down. Sam is booking fewer first meetings than his own normal, though his activity hasn’t dropped. I’ve drafted a two-week plan for you to agree with Sam at your next 1:1.",
    gap: "Drop from normal: 3 meetings booked in two weeks, against about 7. Plan ready.",
    changedLead: "Meetings booked: 3 in the last two weeks.",
    changedRest: "Over his last eight weeks it was about 7 a fortnight.",
    evidence: () => [["Outreach this fortnight", "140, his normal", "ok"], ["Replies that turned into a meeting", "3 of 14", "wn"], ["Replies answered the same day", "5 of 14", "wn"]],
    plan: "Sam is still getting replies. They cool off before he answers. For two weeks: answer every reply the same day, and offer two times to meet in the first message.",
    repPlan: "Your outreach is working: people are replying. The gap is the wait after they do. For two weeks, answer every reply the same day with two times to meet. I’ll show you if it works.",
    todayStep: "Answer yesterday’s 3 replies before 11, with two times each.",
    question: "When someone replies, what usually happens next, and how quickly?",
    rising: "Rising: replies turning into meetings, up on her normal. Worth a mention at the team meeting.",
    did: { label: "What he did differently", from: "36%", to: "86%", sub: "of replies answered the same day", fromN: "5 of 14", toN: "12 of 14" },
    moved: { from: "3", to: "8", sub: "meetings booked a fortnight, against his own last 8 weeks", normal: "His 8-week normal · 7 a fortnight", fromN: "in two weeks", toN: "in two weeks", series: { normal: 7, from: 3, to: 8 } },
    drop: { headline: "Sam is booking less than half his usual first meetings.", normal: "7", now: "3", normalSub: "a fortnight, his usual", nowSub: "in the last two weeks" },
    planShort: "answer every reply the same day, with two times to meet",
    problem: "too few first meetings",
    rate: { normal: 7, slipped: 3, say: "Sam books 3 first meetings a fortnight instead of about 7, and wins fall in step later in the quarter." },
    talkToday: [
      ["M", "How’s the month looking?"],
      ["S", "Bit quiet, but I’m doing the same outreach as ever."],
      ["M", "So why are the meetings down?"],
      ["S", "People just aren’t biting at the moment."],
    ],
    talkPl: [
      ["M", "People are replying to you. 9 of your last 14 replies waited more than a day for an answer."],
      ["S", "I batch them on a Friday."],
      ["M", "For two weeks, answer the same day and offer two times to meet. The coach will help you with it day to day."],
      ["S", "Fine. Want to look at the ones from this week?"],
    ],
    kit: {
      find: [
        "Pull first meetings booked per rep for the last eight weeks: meetings logged in your CRM, or deals created at your first stage.",
        "Compare each rep’s last two weeks with their own average for the eight.",
        "For anyone well below, look at their replies: how long did each wait for an answer?",
      ],
      habit: "Answer every reply the same day, with two times to meet in the first message.",
      track: "Each reply: answered the same day, with two times? Yes or no.",
      behaviour: "Replies answered the same day",
      outcome: "First meetings booked a fortnight, against the rep’s own last eight weeks",
    },
    script: {
      open: "Your outreach is landing. People are replying to you, and that’s the hard part done.",
      objections: [
        ["I batch replies so I can focus on calls.", "Keep the focus time. Just clear replies before it starts, the same day they arrive. A reply that waits a day goes cold."],
        ["The replies just aren’t good leads.", "Some won’t be. Let’s answer them all quickly for two weeks and see which turn into meetings. Then we’ll know."],
        ["I haven’t got time to offer times in every reply.", "Use the same two slots each day. It takes ten seconds and saves the back and forth."],
      ],
      agree: "For the next two weeks, answer every reply the same day, with two times to meet in the first message. Tick it off each day, and we’ll look at the tracker together on Friday.",
      close: "In two weeks we’ll look at two numbers: replies answered the same day, and first meetings booked against your own normal.",
    },
  },
  qualify: {
    label: "First meeting to opportunity",
    short: "Qualifying",
    found: "On 7 of Sam’s last 10 first calls, timeline didn’t come up.",
    goal: "turn more first meetings into real opportunities",
    coachAsk: "Let’s look at what reps leave a first meeting knowing, and whether the next one gets booked.",
    slipStart: "Fewer of Sam’s first meetings turn into opportunities.",
    kpi: ["First meeting to qualified", "31%", "-9 pts on normal"],
    coach: "Meetings are happening; fewer of them go anywhere. Sam is qualifying fewer first meetings than his own normal. I’ve drafted a two-week plan for you to agree with Sam at your next 1:1.",
    gap: "Conversion at a stage: 2 of 10 first meetings qualified, against about 5. Plan ready.",
    changedLead: "First meetings that became opportunities: 2 of his last 10.",
    changedRest: "Over his last eight weeks it was about 5 in 10.",
    evidence: () => [["First meetings held this fortnight", "10, his normal", "ok"], ["Timeline asked about on the first call", "3 of 10", "wn"], ["Second meeting booked before the call ended", "2 of 10", "wn"]],
    plan: "Sam is getting the meetings. He’s leaving without knowing when they want to decide. For two weeks: ask about timeline and who else decides on every first call, and book the second meeting before hanging up.",
    repPlan: "You’re getting in front of the right people. The gap is what you leave with. For two weeks, ask when they want to decide and who else is involved, and book the next meeting before you hang up. I’ll show you if it works.",
    todayStep: "On the 2pm first call, ask when they want this in place.",
    question: "On your last few first calls, what did you learn about when they want to decide?",
    rising: "Rising: first meetings turning into opportunities, up on her normal. Worth a mention at the team meeting.",
    did: { label: "What he did differently", from: "30%", to: "80%", sub: "of first calls where timeline and decision-makers came up", fromN: "3 of 10", toN: "8 of 10" },
    moved: { from: "20%", to: "52%", sub: "of first meetings becoming opportunities, against his own last 8 weeks", normal: "His 8-week normal · 50%", fromN: "2 of 10", toN: "13 of 25", series: { normal: 50, from: 20, to: 52 } },
    drop: { headline: "Sam’s first meetings are qualifying at less than half his usual rate.", normal: "50%", now: "20%", normalSub: "about 5 in 10, his usual", nowSub: "2 of his last 10" },
    planShort: "ask about timeline and decision-makers on every first call",
    problem: "first meetings that go nowhere",
    rate: { normal: 0.5, slipped: 0.2, say: "2 in 10 of Sam’s first meetings become opportunities instead of about 5, and wins fall in step later in the quarter." },
    talkToday: [
      ["M", "How’s the month looking?"],
      ["S", "Plenty of first meetings in the diary."],
      ["M", "So why aren’t more of them turning into deals?"],
      ["S", "Bad fit, mostly. The leads aren’t great."],
    ],
    talkPl: [
      ["M", "You’re getting the meetings. On 7 of your last 10 first calls, timeline didn’t come up."],
      ["S", "I didn’t want to push on a first call."],
      ["M", "For two weeks, ask when they want to decide, and book the next meeting before you hang up. The coach will help you with it day to day."],
      ["S", "Fine. Can we go through Thursday’s call first?"],
    ],
    kit: {
      find: [
        "List the first meetings from the last eight weeks, and which became qualified opportunities.",
        "Group them by rep, and compare each rep’s last four weeks with the four before.",
        "For anyone well down, read the notes on a few that didn’t qualify: did timeline and decision-makers come up?",
      ],
      habit: "On every first call, ask when they want to decide and who else is involved, and book the next meeting before hanging up.",
      track: "Each first call: timeline asked and next meeting booked? Yes or no.",
      behaviour: "First calls where timeline and decision-makers came up",
      outcome: "First meetings becoming opportunities, against the rep’s own last eight weeks",
    },
    script: {
      open: "You’re getting in front of the right people. The diary is full of first meetings.",
      objections: [
        ["I don’t want to push on a first call.", "Asking when they want it in place isn’t pushing. It helps them think it through, and it tells you whether it’s real."],
        ["They don’t know their timeline yet.", "Then ask who else would be involved in deciding. Either answer helps, and booking the next meeting keeps it moving."],
        ["The leads are poor.", "Maybe. If we ask about timing on every call for two weeks, we’ll know which ones are poor and which ones we’re losing."],
      ],
      agree: "For two weeks, on every first call, ask when they want to decide and who else is involved, and book the next meeting before you hang up. Note it after each call: yes or no.",
      close: "In two weeks we’ll check how often timeline came up, then how many first meetings became opportunities against your own last eight weeks.",
    },
  },
  proposal: {
    label: "After the proposal goes out",
    short: "Proposals",
    found: "6 of Sam’s last 9 proposals went out with no decision call booked.",
    goal: "convert more proposals into closed deals",
    coachAsk: "Let’s look at what happens between sending a proposal and getting a decision.",
    slipStart: "Sam’s proposals stop closing at his usual rate.",
    kpi: ["Proposal to close", "31%", "-5 pts on normal"],
    coach: "Proposals are stalling, not pipeline. Sam is closing fewer proposals than his own normal. I’ve drafted a two-week plan for you to agree with Sam at your next 1:1.",
    gap: "Conversion at proposal: 2 of 9 closed, against about 4 in 10. Plan ready.",
    changedLead: "Proposals closed: 2 of his last 9.",
    changedRest: "Over the previous eight weeks it was about 4 in 10.",
    evidence: () => [["Pipeline against target", "1.4x, healthy", "ok"], ["Proposals sent within 2 days", "9 of 9", "ok"], ["Decision call booked after the proposal", "3 of 9", "wn"]],
    plan: "Sam’s proposals are good. The deals go quiet after them. For two weeks: book the decision call before hanging up on every proposal.",
    repPlan: "Your proposals are good. The gap is after them: 6 of your last 9 had no decision call booked. For two weeks, book it before you hang up. I’ll show you if it works.",
    todayStep: "Book the decision call on the proposal you sent yesterday.",
    question: "What happens after a proposal goes out? Who’s waiting on whom?",
    rising: "Rising: proposals closing, up on her normal. Worth a mention at the team meeting.",
    did: { label: "What he did differently", from: "33%", to: "78%", sub: "of proposals with a decision call booked", fromN: "3 of 9", toN: "7 of 9" },
    moved: { from: "22%", to: "41%", sub: "of proposals closed, against his own last 8 weeks", normal: "His 8-week normal · 40%", fromN: "2 of 9", toN: "7 of 17", series: { normal: 40, from: 22, to: 41 } },
    drop: { headline: "Sam’s proposal close rate has nearly halved.", normal: "40%", now: "22%", normalSub: "about 4 in 10, his usual", nowSub: "2 of his last 9" },
    planShort: "book the decision call before hanging up on every proposal",
    problem: "proposals that don’t close",
    rate: { normal: 0.4, slipped: 0.22, say: "Sam closes 2 in 9 proposals instead of about 4 in 10, so wins fall by the same share." },
    talkToday: [
      ["M", "How’s the month looking?"],
      ["S", "Bit slow, but there’s plenty in proposal."],
      ["M", "So why aren’t they closing?"],
      ["S", "Budgets, timing. They’re all still live."],
    ],
    talkPl: [
      ["M", "Your proposals go out fast. 6 of the last 9 had no decision call booked."],
      ["S", "I’ve been sending them and waiting to hear back."],
      ["M", "For two weeks, book the decision call before you hang up. The coach will help you with it day to day."],
      ["S", "Fine. Which deals first?"],
    ],
    kit: {
      find: [
        "List the deals that reached your proposal stage in the last eight weeks. In HubSpot, the “Date entered” property for that stage does this.",
        "Group them by deal owner, and count how many closed won.",
        "Compare each rep’s last four weeks with the four before. Anyone closing about a third fewer is worth a look.",
      ],
      habit: "Book the decision call before hanging up on every proposal.",
      track: "Each proposal: decision call booked before hanging up? Yes or no.",
      behaviour: "Proposals with a decision call booked",
      outcome: "Proposals closed, against the rep’s own last eight weeks",
    },
    script: {
      open: "Your proposals go out fast, and they’re good. Buyers are getting what they asked for.",
      objections: [
        ["They said they’d come back to me.", "They probably mean it. Booking the call before you hang up just puts a date on it, so it doesn’t drift."],
        ["Budgets are tight at the moment.", "Then the decision call is where you’ll hear that, early enough to do something about it."],
        ["I don’t want to look pushy.", "Asking when you can go through it together is service, not pressure. Most buyers want the help."],
      ],
      agree: "For two weeks, on every proposal, book the decision call before you hang up. Tick it off for each proposal, and we’ll look at it together on Friday.",
      close: "In two weeks we’ll look at how many proposals had a decision call booked, then at your close rate against your own last eight weeks.",
    },
  },
  nextstep: {
    label: "Deals drifting, no next step",
    short: "Next steps",
    found: "7 of Sam’s last 12 calls ended without an agreed next step.",
    goal: "keep every deal moving with a dated next step",
    coachAsk: "Let’s look at which deals have a dated next step, and which have gone quiet.",
    slipStart: "Sam’s deals start drifting without a dated next step.",
    kpi: ["Deals with a next step", "71%", "-12 pts on normal"],
    coach: "Deals are drifting, not disappearing. Sam has more deals with no dated next step than his own normal. I’ve drafted a two-week plan for you to agree with Sam at your next 1:1.",
    gap: "Pipeline quality: 6 deals with no dated next step, against about 2. Plan ready.",
    changedLead: "Deals with a dated next step: 9 of 15.",
    changedRest: "Over his last eight weeks it was about 13 in 15.",
    evidence: (a) => [[`${cap(a)} held this fortnight`, "22, his normal", "ok"], [`${cap(a)} that ended with an agreed next step`, "5 of 12", "wn"], ["Deals idle for 14 days or more", "6", "wn"]],
    plan: "Sam is still getting the meetings. They end without a next step. For two weeks: close every conversation with one agreed next step and a date in the diary.",
    repPlan: "Your buyers are still talking to you. The conversations are ending without a next step. For two weeks, close each one with one agreed next step and a date. I’ll show you if it works.",
    todayStep: "Put a date on the next step for your two idle deals.",
    question: "Which of your deals would you struggle to say what happens next on?",
    rising: "Rising: deals moving forward a stage, up on her normal. Worth a mention at the team meeting.",
    did: { label: "What he did differently", from: "42%", to: "80%", sub: "of conversations ending with a dated next step", fromN: "5 of 12", toN: "12 of 15" },
    moved: { from: "60%", to: "85%", sub: "of open deals with a dated next step, against his own last 8 weeks", normal: "His 8-week normal · 87%", fromN: "9 of 15", toN: "11 of 13", series: { normal: 87, from: 60, to: 85 } },
    drop: { headline: "Three times as many of Sam’s deals have no dated next step.", normal: "2", now: "6", normalSub: "deals without one, his usual", nowSub: "of his 15 open deals now" },
    planShort: "close every conversation with one agreed next step and a date",
    problem: "deals drifting without a next step",
    rate: { normal: 13 / 15, slipped: 9 / 15, say: "9 of Sam’s 15 deals have a dated next step instead of about 13, and we assume wins fall in step." },
    talkToday: [
      ["M", "How’s the month looking?"],
      ["S", "Pipeline’s full. Things are just slow."],
      ["M", "A lot of these deals haven’t moved. What’s going on?"],
      ["S", "Everyone’s busy. They’ll come back."],
    ],
    talkPl: [
      ["M", "Your buyers are still talking to you. 7 of your last 12 calls ended without a next step."],
      ["S", "They said they’d get back to me."],
      ["M", "For two weeks, end every call with one next step and a date in the diary. The coach will help you with it day to day."],
      ["S", "Fine. Let’s start with the six that have gone quiet."],
    ],
    kit: {
      find: [
        "Filter open deals with no next step date, or no activity in the last 14 days. In HubSpot, “Next activity date” and “Last activity date” do this.",
        "Group them by deal owner.",
        "Compare each rep’s count with their usual. Two or three is normal; six is a pattern.",
      ],
      habit: "Close every conversation with one agreed next step and a date in the diary.",
      track: "Each call: ended with a dated next step? Yes or no.",
      behaviour: "Calls ending with a dated next step",
      outcome: "Open deals with a dated next step, against the rep’s own last eight weeks",
    },
    script: {
      open: "Your buyers are still talking to you. The pipeline is full of live conversations.",
      objections: [
        ["They said they’d get back to me.", "Let’s give that a date. Offering to call on Thursday turns a maybe into a next step."],
        ["Everyone’s busy at the moment.", "All the more reason to get a time in their diary before you hang up."],
        ["Some of these are long-cycle deals.", "Long cycles still need a next step. It can be small, as long as it has a date."],
      ],
      agree: "For two weeks, end every call with one agreed next step and a date in the diary. Note it after each call: yes or no.",
      close: "In two weeks we’ll look at how many calls ended with a dated next step, then how many open deals have one against your own normal.",
    },
  },
};

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ── Industry packs: the same stall, in their trade's words ── */

/**
 * Hand-written, not generated, so every line stays something the coach can
 * read from a CRM (and, where calls are recorded, from Fathom). Picked by the
 * ad's link (`?ind=recruitment`) or the Industry chip on the result; "any"
 * shows no scenario. Shown as an illustrative scenario beside Sam's example.
 */
type Scenario = { headline: string; lookFor: [string, string, string] };

export const INDUSTRIES: Record<Industry, { label: string; business: string; role: string; scenarios: Record<Stall, Scenario> | null }> = {
  any: { label: "Any sales team", business: "", role: "", scenarios: null },
  recruitment: {
    label: "Recruitment",
    business: "a recruitment business",
    role: "Recruitment consultant",
    scenarios: {
      meetings: {
        headline: "Your consultant is getting replies from hiring managers, but fewer of them turn into a first client meeting.",
        lookFor: ["How quickly each reply gets an answer", "Whether the first message offers times to meet", "Which sectors and roles the replies come from"],
      },
      qualify: {
        headline: "Your consultant is meeting hiring managers, but fewer of those meetings turn into a live role to work on.",
        lookFor: ["Whether hiring urgency and a start date came up in the meeting", "Whether fees and terms were raised before it ended", "Whether a follow-up was booked before they left"],
      },
      proposal: {
        headline: "Your consultant is securing client meetings but struggling to convert them into signed terms.",
        lookFor: ["Whether hiring urgency was established before the terms went out", "Whether the fee was agreed in the meeting or left to the email", "Whether a follow-up call was booked before the meeting ended"],
      },
      nextstep: {
        headline: "Your consultant’s live roles are going quiet, with no agreed next step with the client.",
        lookFor: ["Roles with no client contact in the last 14 days", "Whether each client call ends with interview dates or feedback agreed", "Shortlists still waiting on client feedback"],
      },
    },
  },
  software: {
    label: "Software",
    business: "a software company",
    role: "Account executive",
    scenarios: {
      meetings: {
        headline: "Your rep is getting replies, but fewer of them turn into a booked demo.",
        lookFor: ["How quickly each reply gets an answer", "Whether the first reply offers times for a demo", "Which accounts and job titles are replying"],
      },
      qualify: {
        headline: "Your rep is running plenty of demos, but fewer of them turn into a real evaluation.",
        lookFor: ["Whether the buyer’s problem and timeline came up on the demo", "Whether anyone beyond the first contact was involved", "Whether a technical session was booked before the call ended"],
      },
      proposal: {
        headline: "Your rep’s proposals are going out after the evaluation, but fewer of them get signed.",
        lookFor: ["Whether the decision-maker has been on a call", "Whether security and IT review started before the proposal", "Whether a decision date was agreed before the proposal went out"],
      },
      nextstep: {
        headline: "Your rep’s deals are stalling mid-evaluation, with no dated next step.",
        lookFor: ["Deals with no activity in the last 14 days", "Whether each call ends with a dated next step", "Deals where only one person on the buyer’s side is engaged"],
      },
    },
  },
  property: {
    label: "Property",
    business: "a property business",
    role: "Sales negotiator",
    scenarios: {
      meetings: {
        headline: "Your negotiator is getting enquiries, but fewer of them turn into a booked viewing.",
        lookFor: ["How quickly each enquiry gets an answer", "Whether the first reply offers viewing times", "Which listings the enquiries come from"],
      },
      qualify: {
        headline: "Your negotiator is booking viewings, but fewer of them lead to an offer.",
        lookFor: ["Whether budget, timing and finance were logged before the viewing", "Viewings with no follow-up call logged within a day", "Whether a second viewing was booked"],
      },
      proposal: {
        headline: "Your negotiator is getting offers in, but fewer of them are agreed and moving.",
        lookFor: ["Whether the buyer’s position and finance were checked before the offer went forward", "Whether a call was booked to talk the offer through", "How long offers sit before anyone follows up"],
      },
      nextstep: {
        headline: "Your negotiator’s applicants are going quiet, with no next viewing or call booked.",
        lookFor: ["Applicants with no contact in the last 14 days", "Whether each viewing ends with an agreed next step", "Applicants who haven’t been sent a new listing"],
      },
    },
  },
  automotive: {
    label: "Car sales",
    business: "a car dealership",
    role: "Sales executive",
    scenarios: {
      meetings: {
        headline: "Your sales executive is getting enquiries, but fewer of them turn into a booked test drive.",
        lookFor: ["How quickly each online enquiry gets an answer", "Whether the first reply offers test drive times", "Which models and sources the enquiries come from"],
      },
      qualify: {
        headline: "Your sales executive is booking test drives, but fewer of them turn into a quote.",
        lookFor: ["Whether part-exchange and finance were logged after the test drive", "Test drives with no follow-up logged within a day", "Whether a quote appointment was booked before the customer left"],
      },
      proposal: {
        headline: "Your sales executive is sending quotes, but fewer customers are signing.",
        lookFor: ["Whether a finance follow-up was booked after the quote", "Whether the part-exchange value was agreed before the quote went out", "How long quotes wait for a first follow-up"],
      },
      nextstep: {
        headline: "Your sales executive’s prospects are going cold, with no next step booked.",
        lookFor: ["Prospects with no contact in the last 14 days", "Whether each visit ends with a dated follow-up", "Prospects waiting on a finance decision"],
      },
    },
  },
};

/** The scenario for their industry and stall, or null for "any sales team". */
export function scenarioFor(a: Answers): (Scenario & { business: string }) | null {
  const ind = INDUSTRIES[a.industry];
  return ind.scenarios ? { ...ind.scenarios[a.stall], business: ind.business } : null;
}

/* ── The coach, talking back while they answer ──────────── */

/**
 * The coach's line in the live preview after each answer, so the brief reads
 * like it's listening. `money` is the at-risk figure already formatted.
 */
export function coachSays(d: Partial<Answers>, last: StepKey | null, money: string | null): string {
  if (!last) return "Answer the first question and I’ll start building your Monday brief.";
  if (last === "motion" && d.motion) return MOTIONS[d.motion].coach;
  if (last === "stall" && d.stall) return STALLS[d.stall].coachAsk;
  if (last === "spot" && d.spot) {
    const w = SPOTS[d.spot].weeks;
    return w > PL_WEEKS
      ? `Today that’s ${w === 1 ? "a week" : `${w}${d.spot === "quarter" ? "+" : ""} weeks`} before anyone asks why. I’d flag it in your Monday brief by week ${PL_WEEKS}.`
      : "A week is quick. I won’t spot it sooner than you, but I’ll show you why it happened.";
  }
  if (last === "size" && d.size) return `${SIZES[d.size].reps} reps is a lot to watch. I read every one against their own normal, every week.`;
  if ((last === "deal" || last === "dpm") && money) return `That’s about ${money} at risk before it’s spotted. One more question.`;
  return "Nearly there.";
}

/* ── Parsing, sanitising and the URL ───────────────────── */

const pick = <T extends string>(v: unknown, allowed: Record<T, unknown>, fallback: T): T =>
  typeof v === "string" && Object.prototype.hasOwnProperty.call(allowed, v) ? (v as T) : fallback;

/** Whitelists every answer, so nothing a client sends is trusted as-is. */
export function sanitizeAnswers(raw: unknown): Answers {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const site = typeof r.site === "string" ? r.site.replace(/[\u0000-\u001f<>"]/g, "").trim().slice(0, 120) : "";
  const cur = (CURRENCY_LIST as string[]).includes(r.cur as string) ? (r.cur as Currency) : DEFAULTS.cur;
  const num = (v: unknown) => (v === null || v === undefined || v === "" ? NaN : Number(v));
  const deal = num(r.deal);
  const dpm = num(r.dpm);
  return {
    site,
    motion: pick(r.motion, MOTIONS, DEFAULTS.motion),
    stall: pick(r.stall, STALLS, DEFAULTS.stall),
    spot: pick(r.spot, SPOTS, DEFAULTS.spot),
    size: pick(r.size, SIZES, DEFAULTS.size),
    cur,
    deal: Number.isFinite(deal) ? Math.round(Math.min(DEAL_MAX, Math.max(0, deal))) : DEAL_PRESETS[cur][1].value,
    dpm: Number.isFinite(dpm) ? Math.round(Math.min(100, Math.max(0, dpm)) * 10) / 10 : 0,
    industry: pick(r.industry, INDUSTRIES, DEFAULTS.industry),
  };
}

export function answersFromParams(p: URLSearchParams): Answers {
  return sanitizeAnswers({
    site: p.get("site") ?? "", motion: p.get("m"), stall: p.get("s"), spot: p.get("w"), size: p.get("n"),
    cur: p.get("c"), deal: p.get("d"), dpm: p.get("k"), industry: p.get("ind"),
  });
}

/**
 * What an ad's link can set before the questions: the currency (`?c=AED`) and
 * the industry (`?ind=recruitment`). Only valid values come through.
 */
export function presetsFromParams(p: URLSearchParams): Partial<Answers> {
  const out: Partial<Answers> = {};
  const cur = p.get("c");
  if (cur && (CURRENCY_LIST as string[]).includes(cur)) out.cur = cur as Currency;
  const ind = p.get("ind");
  if (ind && Object.prototype.hasOwnProperty.call(INDUSTRIES, ind)) out.industry = ind as Industry;
  return out;
}

/**
 * A full set of answers from the URL, or null. A shared or emailed link carries
 * all four choices and skips straight to the result; anything less asks.
 */
export function completeAnswersFromParams(p: URLSearchParams): Answers | null {
  const has = (k: string, allowed: Record<string, unknown>) => {
    const v = p.get(k);
    return v !== null && Object.prototype.hasOwnProperty.call(allowed, v);
  };
  return has("m", MOTIONS) && has("s", STALLS) && has("w", SPOTS) && has("n", SIZES) ? answersFromParams(p) : null;
}

/* ── The question steps, in the order they're asked ────── */

export type ChoiceKey = "motion" | "stall" | "spot" | "size";
export type StepKey = ChoiceKey | "deal" | "dpm";
/** Everything the result lets them change: the questions, plus industry and company. */
export type ChipKey = StepKey | "industry" | "site";

export const STEPS: { key: StepKey; title: string; chip: string }[] = [
  { key: "motion", title: "How does your team mostly sell?", chip: "Sells" },
  { key: "stall", title: "Where do deals most often stall?", chip: "Stalls" },
  { key: "spot", title: "When a rep starts slipping, how long before their manager spots it?", chip: "Spotted after" },
  { key: "size", title: "How many reps does each manager look after?", chip: "Reps per manager" },
  { key: "deal", title: "Roughly what’s an average deal worth?", chip: "Deal size" },
  { key: "dpm", title: "Last one: how many deals does a typical rep close a month?", chip: "Deals a month" },
];

export const CHIPS: { key: ChipKey; title: string; chip: string }[] = [
  ...STEPS,
  { key: "industry", title: "What does your team sell into?", chip: "Industry" },
  { key: "site", title: "What’s the company called?", chip: "Company" },
];

/** Deals a rep closes a month, as a band label where it matches one. */
export function dpmLabel(a: Answers): string {
  const band = DPM_BANDS.find((b) => b.value === a.dpm);
  if (band) return band.label;
  return `About ${a.dpm > 0 ? a.dpm : MOTIONS[a.motion].dpm}`;
}

export const OPTIONS: Record<ChoiceKey, Record<string, { label: string }>> = {
  motion: MOTIONS,
  stall: STALLS,
  spot: SPOTS,
  size: SIZES,
};

/* ── The quarter: when a slip gets noticed ─────────────── */

/** Weeks of the quarter gone before anyone asks why, today and with PraiseLoop. */
export function quarter(a: Answers) {
  const today = SPOTS[a.spot].weeks;
  return { today, withPl: PL_WEEKS, back: Math.max(0, today - PL_WEEKS), plus: a.spot === "quarter" };
}

/* ── What the slip costs ───────────────────────────────── */

export const WEEKS_PER_MONTH = 52 / 12;

/**
 * What Sam's slip puts at risk, in the visitor's money. Arithmetic on their
 * inputs only: deals a rep closes a month × the share Sam's stall rate fell ×
 * deal size, per week. `today` (the headline) is the revenue at risk in the
 * weeks before it's spotted. It never claims what spotting it sooner, or the
 * plan, wins back. Every assumption is shown on the page.
 */
export function slipCost(a: Answers) {
  const s = STALLS[a.stall];
  const dpm = a.dpm > 0 ? a.dpm : MOTIONS[a.motion].dpm;
  const drop = 1 - s.rate.slipped / s.rate.normal;
  // Round the weekly figure first and build every total from it, so the page adds up (2 × £19,000 = £38,000).
  const weekly = roundSig((dpm / WEEKS_PER_MONTH) * drop * a.deal);
  const q = quarter(a);
  return {
    dpm,
    drop,
    weekly,
    today: weekly * q.today,
    withPl: weekly * PL_WEEKS,
    back: weekly * q.back,
    /** One slip like this a quarter, unnoticed for the same number of weeks. */
    yearly: weekly * q.today * 4,
  };
}

/** Two significant figures, e.g. 18,692 → 19,000. */
export function roundSig(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  const step = Math.pow(10, Math.max(0, Math.floor(Math.log10(value)) - 1));
  return Math.round(value / step) * step;
}

/** Money rounded to two significant figures, for "about £3,700". */
export function approx(value: number, cur: Currency): string {
  return formatMoney(roundSig(value), cur);
}

export function answersToParams(a: Answers): URLSearchParams {
  const p = new URLSearchParams();
  if (a.site) p.set("site", a.site);
  p.set("m", a.motion);
  p.set("s", a.stall);
  p.set("w", a.spot);
  p.set("n", a.size);
  p.set("c", a.cur);
  p.set("d", String(a.deal));
  if (a.dpm > 0) p.set("k", String(a.dpm));
  if (a.industry !== "any") p.set("ind", a.industry);
  return p;
}

/** The printable one-page summary for their answers (to forward to a head of sales). */
export function summaryPath(a: Answers): string {
  return `/see-your-team/summary?${answersToParams(a)}`;
}

const PERSONAL_DOMAINS = /@(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|msn|icloud|me|mac|aol|proton|protonmail|gmx|mail|yandex)\./i;

export function isPersonalEmail(email: string): boolean {
  return PERSONAL_DOMAINS.test(email);
}

/** "sam@dune-freight.ae" → "dune-freight.ae", so a work email can name the company. Empty for personal addresses. */
export function siteFromEmail(email: string): string {
  const domain = email.trim().toLowerCase().split("@")[1] ?? "";
  return domain && domain.includes(".") && !isPersonalEmail(email) ? domain.slice(0, 120) : "";
}

/**
 * "dune-freight.ae/about" → "Dune Freight". Without a dot it’s taken as a
 * name someone typed ("Dune Freight"). Empty when there’s nothing usable.
 */
export function companyFromSite(site: string): string {
  const raw = site.trim();
  if (!raw.includes(".")) {
    return raw.replace(/[^\p{L}\p{N}&'’ -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
  }
  const host = raw.toLowerCase()
    .replace(/^[a-z][a-z0-9+.-]*:\/\//, "")
    .replace(/^www\./, "")
    .split(/[/?#\s]/)[0];
  const label = host.includes(".") ? host.split(".")[0] : host;
  const words = label.split(/[-_]+/).filter((w) => /^[a-z0-9]+$/.test(w));
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ").slice(0, 40);
}

export function initials(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  if (!parts.length) return "PL";
  return (parts.length === 1 ? parts[0].slice(0, 2) : parts[0][0] + parts[1][0]).toUpperCase();
}

/* ── The page, built from the answers ──────────────────── */

export type RepLine = { initials: string; name: string; teal?: boolean; status: "ahead" | "ontrack" | "behind"; gap: string };

export function buildTeam(a: Answers) {
  const company = companyFromSite(a.site);
  const motion = MOTIONS[a.motion];
  const stall = STALLS[a.stall];
  const spot = SPOTS[a.spot];
  const reps = SIZES[a.size].reps;

  const sam: RepLine = { initials: "SA", name: "Sam A.", teal: true, status: "behind", gap: stall.gap };
  const priya: RepLine = { initials: "PK", name: "Priya K.", status: "ahead", gap: stall.rising };
  const rest: RepLine[] = [
    { initials: "OR", name: "Omar R.", status: "ontrack", gap: "Plan running, day 6. Early signal: the habit is sticking." },
    { initials: "JL", name: "Jess L.", teal: true, status: "ontrack", gap: "Steady against her normal. Nothing to do." },
    { initials: "DM", name: "Dan M.", status: "behind", gap: "Early read: one signal so far. The coach is watching; nothing to do yet." },
  ].slice(0, Math.max(0, reps - 2)) as RepLine[];
  const more = Math.max(0, reps - 2 - rest.length);

  return {
    company,
    teamName: company ? `${company}’s team` : "your team",
    at: company || "your team",
    avatar: initials(company || "Your team"),
    role: INDUSTRIES[a.industry].role || motion.role,
    activity: motion.activity,
    scenario: scenarioFor(a),
    reps,
    spot,
    stall,
    sam,
    priya,
    rest,
    more,
    evidence: stall.evidence(motion.activity),
  };
}

export type Team = ReturnType<typeof buildTeam>;

/** One line per answer, for the lead email and the demo form’s message. */
export function summarise(a: Answers): string {
  return [
    a.site ? `Website: ${a.site}` : null,
    `Sells: ${MOTIONS[a.motion].label}`,
    `Deals stall: ${STALLS[a.stall].label}`,
    `A slipping rep is spotted after: ${SPOTS[a.spot].label}`,
    a.industry !== "any" ? `Industry: ${INDUSTRIES[a.industry].label}` : null,
    `Reps per manager: ${SIZES[a.size].label}`,
    `Average deal: ${formatMoney(a.deal, a.cur)}`,
    `Deals a rep closes a month: ${a.dpm > 0 ? a.dpm : `${MOTIONS[a.motion].dpm} (default)`}`,
  ].filter(Boolean).join(" · ");
}
