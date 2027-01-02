// Funnel Audit: the full answers, as an email through GoHighLevel or as a PDF to download.
// POST { mode: "send" | "pdf", first_name, email, level, focus, step, answers: [{ title, items: [[question, answer]] }] }
//   FUNNEL_ANSWERS_WEBHOOK_URL   the Inbound Webhook of the GoHighLevel workflow "Funnel Audit: email the full answers".
//                                Keep it in Vercel only. Anyone who has it can send email from this account.
import { readFileSync } from "node:fs";
import { buildPdf } from "./_lib/pdf.js";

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

const readAnswers = (list) => (Array.isArray(list) ? list : []).slice(0, 12).map((s) => ({
  title: clean(s && s.title, 120),
  items: (s && Array.isArray(s.items) ? s.items : []).slice(0, 25).filter(Array.isArray).map(([q, a]) => [clean(q, 160), clean(a, 1500) || "Left blank"]),
})).filter((s) => s.items.length);

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const no = (code, error) => res.status(code).json({ ok: false, error });
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return no(405, "Method not allowed"); }
  // Only this site's own page may use it.
  let from = "";
  try { from = new URL(req.headers.origin || "").host; } catch { /* stays empty */ }
  if (from !== (req.headers["x-forwarded-host"] || req.headers.host)) return no(403, "Open the Funnel Audit on bookmcg.com and try again.");

  const b = req.body && typeof req.body === "object" ? req.body : {};
  const email = clean(b.email, 254).toLowerCase(), sections = readAnswers(b.answers);
  if (!EMAIL_RE.test(email)) return no(400, "That email address does not look right.");
  if (!sections.length) return no(400, "There are no answers to send yet.");
  const name = clean(b.first_name, 40).replace(/[^\p{L}' ]/gu, "").trim() || "there";
  const top = [["RISE level", clean(b.level, 60)], ["Focus on this", clean(b.focus, 160)], ["Your one step this week", clean(b.step, 400)]].filter(([, v]) => v);

  if (b.mode === "pdf") {
    const pdf = await buildPdf({
      title: "Your Funnel Audit answers", logo: LOGO,
      sub: `${name}   |   ${new Date().toLocaleDateString("en-US", { timeZone: "America/Chicago", year: "numeric", month: "long", day: "numeric" })}`,
      sections: [...(top.length ? [{ title: "Your result", items: top }] : []), ...sections].map((s) => ({ title: s.title, blocks: s.items.flatMap(([q, a]) => [["h", q], ["p", a]]) })),
    });
    return res.status(200).json({ ok: true, file: "Funnel Audit answers.pdf", pdf });
  }

  const url = process.env.FUNNEL_ANSWERS_WEBHOOK_URL;
  if (!url) { console.error("funnel answers: FUNNEL_ANSWERS_WEBHOOK_URL is not set"); return no(503, "Sending is not set up yet."); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (tooMany(`ip ${ip}`, PER_ADDRESS) || tooMany(`to ${email}`, PER_PERSON)) return no(429, "That copy was already sent today.");
  // The results workflow saves this same person a moment earlier. Waiting keeps GoHighLevel from making two contacts.
  await new Promise((done) => setTimeout(done, Number(process.env.FUNNEL_ANSWERS_WAIT_MS ?? 4000)));
  try {
    const r = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({
        first_name: name, email, source: "Funnel Audit",
        summary: unlink(top.map(([q, v]) => `${q}: ${v}`).join("\n")),
        answers: unlink(sections.map((s) => [s.title.toUpperCase(), ...s.items.map(([q, a]) => `${q}\n${a}`)].join("\n\n")).join("\n\n\n")),
      }),
    });
    if (!r.ok) throw new Error(`GoHighLevel said ${r.status}`);
    return res.status(200).json({ ok: true });
  } catch (err) { console.error("funnel answers not sent", err && err.message); return no(502, "The copy of your answers did not send."); }
}
