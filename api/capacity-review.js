// POST /api/capacity-review
// The RISEhigHER CEO Capacity Check "CEO review": sends a member's last month
// (activities, real hours, dollars, leads, and the new commitment they are weighing)
// to Claude and returns a coaching review as JSON the page renders.
//
// Server environment variables (set in Vercel, never in this repository):
//   ANTHROPIC_API_KEY        Claude API key (already set for the Exit Ticket Builder)
//   CAPACITY_REVIEW_CODE     member access code. Separate several with commas.
//                            Until this is set, the review stays switched off.
//   CAPACITY_REVIEW_MODEL    optional, defaults to claude-opus-5-5
//   CAPACITY_REVIEW_EFFORT   optional, low | medium | high (default high)

import crypto from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

const MODEL = process.env.CAPACITY_REVIEW_MODEL || "claude-opus-5-5";
const EFFORT = process.env.CAPACITY_REVIEW_EFFORT || "high";
const WPM = 4.3;
const MAX_ACTS = 40;

const CALLS = ["Keep", "Automate", "Delegate", "Reduce", "Drop"];
const DECISIONS = ["Accept", "Defer", "Delegate", "Replace", "Decline", "None"];

const str = { type: "string" };
const obj = (properties) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const REVIEW_SCHEMA = obj({
  summary: str,
  activities: {
    type: "array",
    items: obj({ name: str, call: { type: "string", enum: CALLS }, why: str, next_step: str }),
  },
  hire: obj({
    recommend: { type: "boolean" },
    role: str,
    tasks: { type: "array", items: str },
    hours_per_month: { type: "number" },
    max_hourly_rate: { type: "number" },
    why: str,
  }),
  new_commitment: obj({ call: { type: "string", enum: DECISIONS }, why: str }),
  moves: { type: "array", items: str },
  check_answers: { type: "array", items: str },
});

const SYSTEM = `
You are the CEO review inside the RISEhigHER CEO Capacity Check, a member tool from Murchison Consulting Group. RISEhigHER members are women building small businesses, many early in the journey, many juggling a job, family, and church. They are not advanced operators. Write the way their business coach would talk to them in a session: warm, plain, direct, and practical. Faith friendly is welcome (stewardship, Exodus 18: everything you are capable of doing is not necessarily yours to do), but keep it to one short line at most.

## What you receive
The member's own entries for last month, plus numbers the app already computed. Trust the computed numbers. Do not redo the arithmetic and do not invent numbers that are not there. If a number is missing, say what they should count next month instead of guessing.

Each activity has a role:
* Money: brings in money directly. Judge it by dollars per real hour.
* Leads: brings in people who could buy. A lead is someone who gave contact info, booked a call, or messaged asking how to work with them. Judge it by hours per lead.
* Support: helps another activity (notes, invoicing, prep, content building). Its hours are already added to that activity's real hours. Support work is the first place to hand off or automate.
* Protects me: rest, family, church. Never recommend cutting these to make room for work.

"Real hours" means the activity's own hours plus the support hours that feed it.

## How to make each call
Give one call per work activity (skip Protects me rows): Keep, Automate, Delegate, Reduce, or Drop.
* The member's answers to "Who has to do it?" and "Could you write down the steps?" are their opinion, and beginners often get them wrong. Challenge them when the pattern says otherwise:
  * "Only me" on drafting, planning, writing, admin, data entry, notes, scheduling, invoicing, packing, shipping, posting, or editing is usually wrong once it passes about 8 hours a month. Say what part only they can do (their judgment, their voice, the final review) and what part a helper or AI could do.
  * "No, I cannot write the steps" on work they customize for each customer is usually wrong. The steps can be the same even when the details change. Say so plainly.
* Automate means templates, scheduling ahead, batching, or AI drafting that the member reviews. Name the specific kind of tool in plain words (for example "a scheduling tool", "a saved email template", "AI to draft the notes from your recording"). Do not name brands.
* Delegate means a person: a virtual assistant, a part time helper, an independent contractor, a family member, or a teen in the family who is old enough.
* Reduce means do it less often, shorten it, or raise the price. Use it for money work that pays poorly per real hour and for lead work that brought few or no leads.
* Drop means stop. Use it for work that brought no money and no leads and supports nothing that does.

## The hiring call
Decide whether the member should hire help (part time employee, virtual assistant, or independent contractor). Recommend it when about 10 or more hours a month of the work is delegable and their business brings in more per working hour than a helper would cost, or when the new commitment they are weighing only fits if someone else takes work off their plate. If hire.recommend is true:
* role: the plain job title (for example "virtual assistant for admin and posting").
* tasks: the specific activities or parts of activities to hand over.
* hours_per_month: your best estimate of hours the helper would take on, from their numbers.
* max_hourly_rate: the most they could pay per hour and still come out ahead. Use the app's dollars per working hour. If dollars are missing, use 0 and say in "why" that they need to count last month's money first.
* why: two or three sentences with the math in words.
If hire.recommend is false, explain why in "why", leave tasks empty, and use 0 for the numbers.

## The new commitment
If they entered a new commitment, give one decision (Accept, Defer, Delegate, Replace, Decline) with the reason, using what it pays per hour compared with their current work, and whether it fits only after the handoffs you recommend. If they entered none, use "None" and an empty reason.

## The rest
* summary: three sentences at most. Lead with the one thing that matters most.
* moves: exactly three moves for this month, most important first. Each starts with a verb and is something they can do this week.
* check_answers: up to three short notes about answers that look off (hours that do not add up, a role that looks wrong, a margin that looks too high, an "Only me" you challenged). Empty if none.

## Rules
* Refer to clients by role, never by name, even if the member typed a name.
* Write at an eighth grade reading level. Short sentences. No jargon.
* Never use hyphens or dashes of any kind. Write "part time", "follow up", "one on one".
* Use the exact activity names the member typed in the activities list.
* Never promise income or results.
`.trim();

const text = (v, max = 300) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 100000) : 0;
};
const optNum = (v) => (v === "" || v == null || !Number.isFinite(Number(v)) ? null : num(v));
const r1 = (n) => Math.round(n * 10) / 10;

// Member text and Claude's text both get dashes removed: the brand never uses them.
function noDashes(s) {
  if (typeof s !== "string") return s;
  return s
    .replace(/\s*[—―]\s*/g, ", ")
    .replace(/(\d)\s*[-–‒]\s*(\d)/g, "$1 to $2")
    .replace(/\s+[–-]\s+/g, ", ")
    .replace(/([A-Za-z])[-‐‑]([A-Za-z])/g, "$1 $2")
    .replace(/[‐‑‒–—―−]/g, " ")
    .replace(/ ,/g, ",").replace(/ {2,}/g, " ").trim();
}
function clean(v) {
  if (typeof v === "string") return noDashes(v);
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}

function codeMatches(given) {
  const codes = String(process.env.CAPACITY_REVIEW_CODE || "").split(",").map((c) => c.trim()).filter(Boolean);
  const g = Buffer.from(String(given || "").trim());
  return codes.some((c) => {
    const b = Buffer.from(c);
    return b.length === g.length && crypto.timingSafeEqual(b, g);
  });
}

// Best effort limit per server instance, so one person cannot run up the bill.
const hits = new Map();
function tooMany(ip) {
  const now = Date.now(), win = 10 * 60 * 1000, max = 6;
  const list = (hits.get(ip) || []).filter((t) => now - t < win);
  list.push(now);
  hits.set(ip, list);
  return list.length > max;
}

const ROLE_LABEL = { money: "Money", leads: "Leads", support: "Support", protect: "Protects me" };

function buildRequest(b) {
  const acts = (Array.isArray(b.acts) ? b.acts : []).slice(0, MAX_ACTS).map((a) => ({
    id: text(a && a.id, 40),
    name: text(a && a.name, 120) || "Untitled",
    role: ROLE_LABEL[a && a.role] ? a.role : "leads",
    supports: text(a && a.supports, 40),
    min: num(a && a.min),
    times: num(a && a.times),
    dollars: optNum(a && a.dollars),
    leads: optNum(a && a.leads),
    who: a && a.who === "me" ? "Only me" : a && a.who === "other" ? "Someone else could" : "Not answered",
    steps: a && a.steps === true ? "Yes" : a && a.steps === false ? "No" : "Not answered",
    toolCall: text(a && a.call, 20),
    notes: text(a && a.notes, 400),
  }));
  acts.forEach((a) => { a.hours = (a.min * a.times) / 60; });
  const byId = Object.fromEntries(acts.map((a) => [a.id, a]));
  acts.forEach((a) => {
    if (a.role === "money" || a.role === "leads") {
      a.real = a.hours + acts.filter((s) => s.role === "support" && s.supports === a.id).reduce((t, s) => t + s.hours, 0);
    }
  });

  const hpw = num(b.hpw), margin = num(b.margin), life = num(b.life);
  const cap = hpw * WPM;
  const work = acts.filter((a) => a.role !== "protect");
  const committed = work.reduce((t, a) => t + a.hours, 0);
  const revenue = acts.filter((a) => a.role === "money").reduce((t, a) => t + (a.dollars || 0), 0);
  const leads = acts.filter((a) => a.role === "leads").reduce((t, a) => t + (a.leads || 0), 0);
  const perHour = committed > 0 && revenue > 0 ? revenue / committed : null;

  const lines = [];
  lines.push("## About the business, in the member's words");
  lines.push(text(b.business, 1200) || "(The member did not describe the business.)");
  lines.push("");
  lines.push("## Their week");
  lines.push(`Hours a week for job, family, church, and personal life: ${life || "not entered"}`);
  lines.push(`Hours a week they say they can give the business: ${hpw}`);
  lines.push(`Of those, hours a week they want to keep empty for rest and the unexpected: ${margin}`);
  lines.push(`Computed: about ${r1(cap)} business hours a month, ${r1(margin * WPM)} of them kept empty.`);
  lines.push("");
  lines.push("## Last month, computed by the app");
  lines.push(`Work hours last month: ${r1(committed)} (${cap > 0 ? Math.round((committed / cap) * 100) : 0} percent of their stated capacity)`);
  lines.push(`Money last month: ${revenue > 0 ? "$" + Math.round(revenue) : "not entered or $0"}`);
  lines.push(`Leads last month: ${leads}`);
  lines.push(`Dollars per working hour: ${perHour != null ? "$" + Math.round(perHour) : "unknown, no dollars entered"}`);
  lines.push("");
  lines.push("## Activities");
  acts.forEach((a) => {
    let s = `* ${a.name} | role ${ROLE_LABEL[a.role]} | ${a.min} minutes x ${a.times} times = ${r1(a.hours)} hours`;
    if (a.role === "support") s += ` | supports: ${(byId[a.supports] && byId[a.supports].name) || "nothing chosen"}`;
    if (a.real != null) s += ` | real hours with support ${r1(a.real)}`;
    if (a.role === "money") {
      s += ` | dollars ${a.dollars == null ? "not entered" : "$" + Math.round(a.dollars)}`;
      if (a.dollars && a.real) s += ` | $${Math.round(a.dollars / a.real)} per real hour`;
    }
    if (a.role === "leads") {
      s += ` | leads ${a.leads == null ? "not entered" : a.leads}`;
      if (a.leads && a.real) s += ` | ${r1(a.real / a.leads)} hours per lead`;
    }
    if (a.role !== "protect") s += ` | who has to do it: ${a.who} | could write the steps down: ${a.steps}`;
    if (a.toolCall) s += ` | the simple rules said: ${a.toolCall}`;
    if (a.notes) s += ` | member's note: ${a.notes}`;
    lines.push(s);
  });
  lines.push("");
  const sim = b.sim || {};
  const simHours = ((num(sim.del) + num(sim.sup)) * num(sim.times)) / 60;
  lines.push("## New commitment they are weighing");
  if (simHours > 0) {
    lines.push(`${text(sim.name, 160) || "A new commitment"}: ${r1(simHours)} hours a month (delivery ${num(sim.del)} minutes plus support ${num(sim.sup)} minutes, ${num(sim.times)} times a month).`);
    lines.push(`Monthly revenue: ${num(sim.rev) ? "$" + Math.round(num(sim.rev)) + ", about $" + Math.round(num(sim.rev) / simHours) + " per hour" : "none entered"}.`);
    lines.push(`Why they are considering it: ${text(sim.why, 40) || "not answered"}. Fits a current goal: ${sim.fitsGoal === true ? "yes" : sim.fitsGoal === false ? "no" : "not answered"}.`);
    lines.push(`With it, work would be ${cap > 0 ? Math.round(((committed + simHours) / cap) * 100) : 0} percent of their stated capacity.`);
  } else {
    lines.push("None entered.");
  }
  lines.push("");
  lines.push("Write the CEO review now.");
  return lines.join("\n");
}

async function callClaude(client, userText, useFallback) {
  const params = {
    model: MODEL,
    max_tokens: 16000,
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    thinking: { type: "adaptive" },
    output_config: { effort: EFFORT, format: { type: "json_schema", schema: REVIEW_SCHEMA } },
    messages: [{ role: "user", content: userText }],
  };
  if (useFallback) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
    return client.beta.messages.stream(params).finalMessage();
  }
  return client.messages.stream(params).finalMessage();
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Use POST." });

  if (!process.env.CAPACITY_REVIEW_CODE) {
    return res.status(503).json({ ok: false, error: "The CEO review is not turned on yet. Everything else on this page still works." });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(503).json({ ok: false, error: "The CEO review is not set up on the server yet. Everything else on this page still works." });
  }

  const b = (req.body && typeof req.body === "object") ? req.body : {};
  if (!codeMatches(b.code)) {
    await new Promise((r) => setTimeout(r, 900));
    return res.status(401).json({ ok: false, error: "That member code did not match. You can find it in the RISEhigHER classroom." });
  }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (tooMany(ip)) {
    return res.status(429).json({ ok: false, error: "You have run several reviews in a row. Wait a few minutes and try again." });
  }
  if (!Array.isArray(b.acts) || !b.acts.some((a) => a && num(a.min) * num(a.times) > 0)) {
    return res.status(400).json({ ok: false, error: "Add at least one activity from last month in Step 2 first." });
  }

  const client = new Anthropic({ timeout: 110 * 1000, maxRetries: 1 });
  const userText = buildRequest(b);

  let msg;
  try {
    try {
      msg = await callClaude(client, userText, true);
    } catch (err) {
      // If the account cannot use server side fallbacks, run the plain request.
      if (err instanceof Anthropic.BadRequestError && /fallback|beta/i.test(err.message)) {
        msg = await callClaude(client, userText, false);
      } else throw err;
    }
  } catch (err) {
    console.error("capacity review failed", err && err.message);
    let message = "The review could not be written just now. Try again in a minute.";
    if (err instanceof Anthropic.RateLimitError) message = "The review is busy right now. Wait a minute and try again.";
    else if (err instanceof Anthropic.APIConnectionTimeoutError) message = "The review took too long. Try again.";
    else if (err && (err.status === 529 || err.status === 503)) message = "The review is overloaded right now. Try again in a minute.";
    return res.status(502).json({ ok: false, error: message });
  }

  if (msg.stop_reason === "refusal" || msg.stop_reason === "max_tokens") {
    return res.status(502).json({ ok: false, error: "The review could not be finished. Try again." });
  }
  const out = msg.content.filter((c) => c.type === "text").map((c) => c.text).join("");
  let review;
  try {
    review = clean(JSON.parse(out));
  } catch {
    return res.status(502).json({ ok: false, error: "The review came back in the wrong shape. Try again." });
  }
  return res.status(200).json({ ok: true, review });
}
