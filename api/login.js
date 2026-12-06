import { passwordMatches, setSessionCookie, noStore } from "./_lib/auth.js";

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!process.env.EXIT_TICKET_PASSWORD) {
    return res.status(500).json({ error: "The portal password has not been set up yet. Contact Murchison Consulting Group." });
  }
  const password = (req.body && req.body.password) || "";
  if (!passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 900)); // slow down guessing
    return res.status(401).json({ error: "That password did not match." });
  }
  setSessionCookie(res);
  return res.status(200).json({ ok: true });
}
