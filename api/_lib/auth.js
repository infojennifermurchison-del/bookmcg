// Password gate for the Exit Ticket Builder.
//
// The password lives only in the Vercel environment variable
// EXIT_TICKET_PASSWORD. A successful login sets an HttpOnly cookie holding an
// expiry time signed with HMAC SHA 256, so no database is needed. Changing the
// password (or SESSION_SECRET) logs everyone out.

import crypto from "node:crypto";

const COOKIE = "mcg_et_session";
const SESSION_HOURS = 12;

function secret() {
  const s = process.env.SESSION_SECRET || process.env.EXIT_TICKET_PASSWORD;
  if (!s) throw new Error("EXIT_TICKET_PASSWORD is not set on the server.");
  // Mixing the password in means a password change ends every session.
  return `${s}|${process.env.EXIT_TICKET_PASSWORD || ""}`;
}

function sign(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) {
    crypto.timingSafeEqual(ab, ab); // keep timing roughly constant
    return false;
  }
  return crypto.timingSafeEqual(ab, bb);
}

export function passwordMatches(candidate) {
  const list = (process.env.EXIT_TICKET_PASSWORD || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (!list.length) return false;
  let ok = false;
  for (const p of list) if (safeEqual(candidate || "", p)) ok = true;
  return ok;
}

function readCookie(req, name) {
  const raw = req.headers.cookie || "";
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function setSessionCookie(res) {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const value = `${exp}.${sign(String(exp))}`;
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_HOURS * 3600}`
  );
}

export function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`);
}

export function isAuthed(req) {
  const v = readCookie(req, COOKIE);
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig) return false;
  try {
    if (!safeEqual(sig, sign(exp))) return false;
  } catch {
    return false;
  }
  return Number(exp) > Date.now();
}

// Returns true when the request may continue; otherwise sends 401.
export function requireAuth(req, res) {
  if (isAuthed(req)) return true;
  res.status(401).json({ error: "Please sign in again." });
  return false;
}

export function noStore(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
}
