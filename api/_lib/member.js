// Member lock for the RISEhigHER tools under /members.
//
// The member code lives only in the Vercel environment variable
// CAPACITY_REVIEW_CODE (separate several codes with commas). Entering it sets
// an HttpOnly cookie holding an expiry time signed with HMAC SHA 256, so no
// database is needed. Changing the code signs every member out.
// If the variable is not set, everything stays locked.

import crypto from "node:crypto";

const COOKIE = "rise_member";
const DAYS = 30;

const codes = () => String(process.env.CAPACITY_REVIEW_CODE || "").split(",").map((c) => c.trim()).filter(Boolean);
export const memberCodeSet = () => codes().length > 0;

function safeEqual(a, b) {
  const ab = Buffer.from(String(a)), bb = Buffer.from(String(b));
  if (ab.length !== bb.length) { crypto.timingSafeEqual(ab, ab); return false; }
  return crypto.timingSafeEqual(ab, bb);
}

export function codeMatches(given) {
  const g = String(given || "").trim();
  let ok = false;
  for (const c of codes()) if (g && safeEqual(g, c)) ok = true;
  return ok;
}

function sign(value) {
  const secret = `${process.env.SESSION_SECRET || ""}|rise|${codes().join(",")}`;
  return crypto.createHmac("sha256", secret).update(value).digest("base64url");
}

function readCookie(req, name) {
  for (const part of String(req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i !== -1 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function isMember(req) {
  if (!memberCodeSet()) return false;
  const v = readCookie(req, COOKIE);
  if (!v) return false;
  const [exp, sig] = v.split(".");
  if (!exp || !sig || !safeEqual(sig, sign(exp))) return false;
  return Number(exp) > Date.now();
}

// Lax, not Strict, so a member who taps the link inside Skool arrives signed in.
export function setMemberCookie(res) {
  const exp = Date.now() + DAYS * 86400 * 1000;
  res.setHeader("Set-Cookie", `${COOKIE}=${encodeURIComponent(`${exp}.${sign(String(exp))}`)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${DAYS * 86400}`);
}

export function clearMemberCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}
