// The client business dashboard at /dashboard. A client gets a temporary code from
// Jennifer, picks their own password with it, and signs in with that from then on.
// Entries live in one Google Sheet per client, reached only through the Apps
// Script in api/_dashboard/Code.gs. A client's id always comes from the signed
// cookie and never from the request, so one client cannot ask for another's.
//
//   POST /api/dashboard  {action, ...}
//   everyone: signin {code} or {email, password}, signout, load
//   holding a temporary code: password {email, password}, which is all it opens
//   signed in: save {entry}, remove {id}, plan {plan}
//   coach only: list, add {name, biz, leader}, code {client}, status {client, active},
//               and load, save, remove, plan with a client id

import crypto from "node:crypto";

const COOKIE = "mcg_dash";
const DAYS = 30;
const env = (k) => String(process.env[k] || "").trim();
const ready = () => Boolean(env("DASHBOARD_SCRIPT_URL") && env("DASHBOARD_SECRET"));

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0, O, 1, I or L
const plain = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const makeCode = () => Array.from({ length: 12 }, (_, i) => (i && i % 4 === 0 ? " " : "") + LETTERS[crypto.randomInt(LETTERS.length)]).join("");
const hmac = (what, v) => crypto.createHmac("sha256", `${env("DASHBOARD_SECRET")}|${what}`).update(v).digest("base64url");
export const codeKey = (code) => hmac("code", plain(code));

function safeEqual(a, b) {
  const x = Buffer.from(hmac("compare", String(a))), y = Buffer.from(hmac("compare", String(b)));
  return crypto.timingSafeEqual(x, y);
}

// Passwords are kept only as a salted scrypt result, mixed with the secret first, so nobody can read one back.
const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(hmac("password", pw.normalize("NFKC")), salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, k) => (e ? no(e) : ok(k.toString("base64url")))));
const hashPassword = async (pw) => { const salt = crypto.randomBytes(16).toString("base64url"); return `s1.${salt}.${await scrypt(pw, salt)}`; };
async function samePassword(pw, kept) { const [v, salt, k] = String(kept || "s1.none.none").split("."); return safeEqual(await scrypt(pw, salt || "none"), k) && v === "s1" && Boolean(kept); }
const cleanEmail = (e) => String(e || "").trim().toLowerCase().slice(0, 200);
export function weakPassword(pw, email) {
  const low = pw.toLowerCase(), flat = low.replace(/[^a-z0-9]/g, "");
  if (pw.length < 10) return "Use at least 10 characters. Three or four words together work well.";
  if (pw.length > 200) return "That is too long. Keep it under 200 characters.";
  if (new Set(low).size < 5 || /^(0?1234567890?|abcdefghij|qwertyuiop)/.test(flat) || /^(password|dashboard|risehigher|murchison|bookmcg|iloveyou|welcome|letmein)[0-9]*$/.test(flat)) return "That one is easy to guess. Try three or four words that only make sense to you.";
  const name = email.split("@")[0].replace(/[^a-z0-9]/g, "");
  if (name.length > 3 && flat.includes(name)) return "Leave your email name out of your password.";
  return "";
}
// where a request comes from, kept only as a scrambled mark for 15 minutes
const place = (req) => hmac("place", String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim()).slice(0, 24);
const SLOW = "Too many tries. Wait 15 minutes, then try again.";

// cookie: role.client.code.expires.signature. Changing the coach code signs the coach out.
const sign = (v) => hmac(`cookie|${env("DASHBOARD_COACH_CODE")}`, v);
function setCookie(res, role, client, code, days = DAYS) {
  const v = [role, client, code, Date.now() + days * 864e5].join(".");
  res.setHeader("Set-Cookie", `${COOKIE}=${v}.${sign(v)}; Path=/api/dashboard; HttpOnly; Secure; SameSite=Lax; Max-Age=${Math.round(days * 86400)}`);
}
const clearCookie = (res) => res.setHeader("Set-Cookie", `${COOKIE}=; Path=/api/dashboard; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
function session(req) {
  const raw = String(req.headers.cookie || "").split(";").map((s) => s.trim()).find((s) => s.startsWith(COOKIE + "="));
  const p = raw ? raw.slice(COOKIE.length + 1).split(".") : [];
  if (p.length !== 5 || !safeEqual(p[4], sign(p.slice(0, 4).join("."))) || !(Number(p[3]) > Date.now())) return null;
  return { role: p[0], client: p[1], code: p[2] };
}

async function sheet(body) {
  const r = await fetch(env("DASHBOARD_SCRIPT_URL"), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, key: env("DASHBOARD_SECRET") }), signal: AbortSignal.timeout(40000) });
  const j = await r.json();
  if (!j.ok) throw Object.assign(new Error(j.error || "sheet error"), { gone: j.gone });
  return j;
}

// Keep only the fields each kind of entry has, in the shape it has them.
const T = (n) => (v) => (v == null ? null : String(v).slice(0, n).trim() || null);
const N = (v) => (v == null || v === "" || !Number.isFinite(Number(v)) ? null : Math.min(1e9, Math.max(0, Number(v))));
const D = (v) => (/^\d{4}-\d\d-\d\d$/.test(String(v || "")) ? String(v) : null);
const B = (v) => v === true;
const SHAPE = {
  person: { name: T(120), type: T(40), source: T(60), first: D, offered: D, bought: D, item: T(120), qty: N, amount: N, repeat: B, closed: B, note: T(1500) },
  expense: { what: T(160), amount: N, date: D, cat: T(40) },
  todo: { text: T(400), met: D, due: D, doing: T(1500), done: B, doneOn: D },
  walk: { date: D, meet: D, walked: N, claim: N, evid: N, model: N, act: T(400) }, // leadership clients
  training: { date: D, change: T(400) },
  check: { date: D, did: N, heard: N, came: N, choice: T(60), note: T(1500) },
};
const pick = (shape, o) => Object.fromEntries(Object.entries(shape).map(([k, f]) => [k, f(o?.[k])]));
export function cleanEntry(e) {
  if (!e || !Object.hasOwn(SHAPE, e.kind) || !/^[A-Za-z0-9]{8,40}$/.test(String(e.id))) return null;
  return { id: String(e.id), kind: e.kind, ...pick(SHAPE[e.kind], e) };
}
const S = (v) => T(1500)(v) || "", list = (a, n, f) => (Array.isArray(a) ? a : []).slice(0, n).map(f);
export function cleanPlan(p) {
  const w = p?.work || {};
  return {
    goal: S(p?.goal), money: N(p?.money) || 0,
    offers: list(p?.offers, 3, (o) => ({ unit: S(o?.unit), price: N(o?.price) || 0, goal: N(o?.goal) || 0, yes: Math.min(100, N(o?.yes) || 0), guess: o?.guess === true })),
    shares: [0, 1, 2, 3].map((i) => Math.min(100, N(p?.shares?.[i]) || 0)),
    work: {
      wants: list(w.wants, 8, (x) => ({ what: S(x?.what), how: S(x?.how), when: S(x?.when) })), gate: S(w.gate), miles: [0, 1, 2, 3].map((i) => S(w.miles?.[i])),
      focus: list(w.focus, 3, (f) => ({ what: S(f?.what), why: S(f?.why), did: S(f?.did), worked: S(f?.worked) })),
      problem: S(w.problem), often: S(w.often), times: N(w.times) || 0, hear: N(w.hear) || 0, come: N(w.come) || 0, day: S(w.day), review: list(w.review, 3, D).filter(Boolean),
    },
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (req.method !== "POST") return res.status(405).json({ ok: false });
  const b = req.body && typeof req.body === "object" ? req.body : {};
  const no = (status, error) => res.status(status).json({ ok: false, error });
  if (b.action === "signout") { clearCookie(res); return res.status(200).json({ ok: true }); }
  if (!ready()) return no(503, "The dashboard is not open yet. Ask Jennifer when it will be.");

  try {
    if (b.action === "signin") {
      await new Promise((r) => setTimeout(r, 700)); // slow down guessing
      if (b.email != null) {
        const email = cleanEmail(b.email), pw = String(b.password || "").slice(0, 400);
        const w = await sheet({ action: "who", email, place: place(req) });
        if (w.slow) return no(429, SLOW);
        if (!(await samePassword(pw, w.client && w.pass))) return no(401, "That email and password did not match. If you forgot it, ask Jennifer for a new code.");
        await sheet({ action: "signed", role: "client", client: w.client, code: w.code });
        setCookie(res, "client", w.client, w.code);
        return res.status(200).json({ ok: true });
      }
      const code = plain(b.code), coach = plain(env("DASHBOARD_COACH_CODE")), key = codeKey(code);
      const w = await sheet({ action: "signin", code: key, place: place(req) });
      if (w.slow) return no(429, SLOW);
      if (coach.length >= 12 && safeEqual(code, coach)) { setCookie(res, "coach", "all", "x"); return res.status(200).json({ ok: true }); }
      if (w.old) return no(401, "That code ran out. Ask Jennifer for a new one.");
      if (!w.client) return no(401, "That code did not match. If you already picked a password, sign in with that. If not, ask Jennifer for a new code.");
      setCookie(res, "setup", w.client, key, 1 / 24);
      return res.status(200).json({ ok: true, setup: true });
    }

    const me = session(req);
    if (!me) return no(401, "Please sign in.");
    if (b.action === "password") {
      if (me.role !== "setup") return no(403, "To change your password, ask Jennifer for a new code.");
      const email = cleanEmail(b.email), pw = String(b.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return no(400, "Please check your email address.");
      const weak = weakPassword(pw, email);
      if (weak) return no(400, weak);
      const stamp = crypto.randomBytes(24).toString("base64url");
      const w = await sheet({ action: "password", role: "setup", client: me.client, code: me.code, email, pass: await hashPassword(pw), stamp });
      if (w.taken) return no(400, "Another dashboard already uses that email. Please use a different one.");
      setCookie(res, "client", me.client, stamp);
      return res.status(200).json({ ok: true });
    }
    if (me.role === "setup") return b.action === "load" ? res.status(200).json({ ok: true, role: "setup" }) : no(403, "Pick your password first.");
    const coach = me.role === "coach";
    const who = coach ? { role: "coach", client: String(b.client || "") } : { role: "client", client: me.client, code: me.code };

    if (b.action === "load") {
      if (coach && !b.client) return res.status(200).json({ ok: true, role: "coach", clients: (await sheet({ action: "list" })).clients });
      const j = await sheet({ action: "load", ...who });
      return res.status(200).json({ ok: true, role: me.role, client: j.client, entries: j.entries });
    }
    if (b.action === "save") {
      const entry = cleanEntry(b.entry);
      if (!entry) return no(400, "That entry is missing something.");
      await sheet({ action: "save", ...who, entry });
      return res.status(200).json({ ok: true });
    }
    if (b.action === "remove") { await sheet({ action: "remove", ...who, id: String(b.id || "") }); return res.status(200).json({ ok: true }); }
    if (b.action === "plan") { await sheet({ action: "plan", ...who, plan: cleanPlan(b.plan) }); return res.status(200).json({ ok: true }); }

    if (!coach) return no(403, "Only the coach can do that.");
    if (b.action === "add") {
      const name = T(120)(b.name), code = makeCode(), client = crypto.randomBytes(9).toString("hex");
      if (!name) return no(400, "Please add a name.");
      await sheet({ action: "add", client, name, biz: T(160)(b.biz) || "", leader: b.leader === true, code: codeKey(code) });
      return res.status(200).json({ ok: true, client, code });
    }
    if (b.action === "code") { const code = makeCode(); await sheet({ action: "code", ...who, newCode: codeKey(code) }); return res.status(200).json({ ok: true, code }); }
    if (b.action === "status") { await sheet({ action: "status", ...who, active: b.active === true }); return res.status(200).json({ ok: true }); }
    return no(400, "Unknown request.");
  } catch (err) {
    if (err.gone && session(req)?.role !== "coach") { clearCookie(res); return no(401, "Please sign in again."); }
    console.error("dashboard", b.action, err.message);
    return no(502, "The dashboard could not reach its storage. Nothing was lost on your screen. Try again in a minute.");
  }
}
