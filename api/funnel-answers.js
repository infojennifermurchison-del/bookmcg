// The Funnel Audit and the Small Contract Audit: the whole form and the results, as an email through GoHighLevel or as a PDF.
// POST { audit: "funnel" | "contract", mode: "send" | "pdf", first_name, email, level, focus, step, why, done, steps: [text], notes: [text],
//        answers: [{ title, about, items: [[question, answer, help text]] }], checks: [[check, you, mark, read, status]] }
//   FUNNEL_ANSWERS_WEBHOOK_URL   the Inbound Webhook of the GoHighLevel workflow "Funnel Audit: email the full answers".
//                                Keep it in Vercel only. Anyone who has it can send email from this account.
import { readFileSync } from "node:fs";
import { buildPdf } from "./_lib/pdf.js";
import { asHtml, bullets } from "./_lib/doc.js";

const AUDITS = {
  funnel: { name: "Funnel Audit", note: "These marks are a starting point. Your industry may run higher or lower, so use them as a direction and not a grade." },
  contract: { name: "Small Contract Audit", note: "These are working marks we use as a starting point. Use them as a direction and not a grade.",
    call: { line: "If you want to work through it with me, book a grant and contract call. It is $77.77 for 45 minutes on Google Meet, and it is credited toward your service.", label: "Book the grant and contract call", url: "https://api.leadconnectorhq.com/widget/bookings/strategy-call-mcg" } },
};

const LOGO = readFileSync(new URL("./_lib/logo.png", import.meta.url));
const EMAIL_RE = /^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
const DAY = 24 * 60 * 60 * 1000;
const PER_PERSON = 2, PER_ADDRESS = 20;
// Kept in memory, so these reset when the server restarts. They slow a flood down. They do not replace watching the inbox.
const seen = new Map();

// Curly braces come out so nobody can type a GoHighLevel merge field into an answer.
const clean = (v, max) => String(v ?? "").replace(/[{}<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
// Keeps a web address readable but not clickable, so nobody can mail strangers a live link from this account.
const unlink = (v) => v.replace(/[a-z][a-z0-9+.-]*:\/\//gi, "").replace(/([a-z0-9-])\.(?=[a-z]{2,})/gi, "$1 (dot) ");

function tooMany(key, limit) {
  const now = Date.now(), recent = (seen.get(key) || []).filter((t) => now - t < DAY);
  if (recent.length >= limit) return true;
  if (seen.size > 5000) seen.clear();
  seen.set(key, [...recent, now]);
  return false;
}

const list = (v, max) => (Array.isArray(v) ? v.slice(0, max) : []);
const readAnswers = (v) => list(v, 14).map((s) => ({
  title: clean(s && s.title, 120), about: clean(s && s.about, 400),
  items: list(s && s.items, 25).filter(Array.isArray).map(([q, a, help]) => [clean(q, 200), clean(a, 1500) || "Left blank", clean(help, 500)]),
})).filter((s) => s.items.length);

// Everything on one document: the result, this week's steps, the whole form with what they typed, and how each answer reads.
function copyOf(b, a, sections) {
  const got = (k, max) => clean(b[k], max), steps = list(b.steps, 6).map((t) => clean(t, 400)).filter(Boolean), why = bullets(got("why", 900)), done = got("done", 500), notes = list(b.notes, 8).map((t) => clean(t, 400)).filter(Boolean);
  const checks = list(b.checks, 20).filter(Array.isArray).map((r) => [clean(r[0], 80), clean(r[1], 60), clean(r[2], 80), clean(r[3], 40), clean(r[4], 20)]);
  const top = [["Your RISE level", got("level", 60)], ["Work on this first", got("focus", 160)], ["Your one step this week", got("step", 400)]].filter(([, v]) => v);
  return [
    top.length && { title: "Your result at a glance", blocks: [...top.map((t) => ["qa", t]), ...(why.length ? [["h", "Why this comes first"], ...why] : [])] },
    steps.length && { title: "Your steps this week", blocks: [["p", { lead: got("step", 400), text: "" }], ...steps.map((t) => ["li", t]), ...(done ? [["li", { lead: "You are done when:", text: done }]] : [])] },
    ...sections.map((s) => ({ title: s.title, sub: s.about, blocks: s.items.map((t) => ["qa", t]) })),
    notes.length && { title: "How much they can spend without a formal bid", blocks: notes.map((t) => ["li", t]) },
    checks.length && { title: "How your answers read", blocks: [["marks", checks], ["li", a.note]] },
  ].filter(Boolean);
}
// The same document with every web address made unclickable, for email.
const unlinkAll = (v) => (typeof v === "string" ? unlink(v) : Array.isArray(v) ? v.map(unlinkAll) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, unlinkAll(x)])) : v);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const no = (code, error) => res.status(code).json({ ok: false, error });
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return no(405, "Method not allowed"); }
  // Only this site's own page may use it.
  let from = "";
  try { from = new URL(req.headers.origin || "").host; } catch { /* stays empty */ }
  if (from !== (req.headers["x-forwarded-host"] || req.headers.host)) return no(403, "Open the audit on bookmcg.com and try again.");

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const a = AUDITS[b.audit === "contract" ? "contract" : "funnel"];
  const email = clean(b.email, 254).toLowerCase(), sections = readAnswers(b.answers);
  if (!EMAIL_RE.test(email)) return no(400, "That email address does not look right.");
  if (!sections.length) return no(400, "There are no answers to send yet.");
  const name = clean(b.first_name, 40).replace(/[^\p{L}' ]/gu, "").trim() || "there";
  const doc = { sections: copyOf(b, a, sections) };

  if (b.mode === "pdf") {
    const pdf = await buildPdf({
      title: `Your ${a.name}`, logo: LOGO,
      sub: `${name}   |   ${new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago", year: "numeric", month: "long", day: "numeric" })}`,
      ...doc,
    });
    return res.status(200).json({ ok: true, file: `${a.name} answers.pdf`, pdf });
  }

  const url = process.env.FUNNEL_ANSWERS_WEBHOOK_URL;
  if (!url) { console.error("funnel answers: FUNNEL_ANSWERS_WEBHOOK_URL is not set"); return no(503, "Sending is not set up yet."); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (tooMany(`ip ${ip}`, PER_ADDRESS) || tooMany(`${a.name} to ${email}`, PER_PERSON)) return no(429, "That copy was already sent today.");
  // The results workflow saves this same person a moment earlier. Waiting keeps GoHighLevel from making two contacts.
  await new Promise((done) => setTimeout(done, Number(process.env.FUNNEL_ANSWERS_WAIT_MS ?? 4000)));
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        first_name: name, email, source: a.name, summary: unlink(`RISE level: ${clean(b.level, 60) || "not given"}`), answers: asHtml(unlinkAll(doc)),
        // Left out for the Funnel Audit, whose email already has its own button.
        ...(a.call && { call_line: a.call.line, call_label: a.call.label, call_url: a.call.url }),
      }),
    });
    if (!r.ok) throw new Error(`GoHighLevel said ${r.status}`);
    return res.status(200).json({ ok: true });
  } catch (err) { console.error("funnel answers not sent", err && err.message); return no(502, "The copy of your answers did not send."); }
}
