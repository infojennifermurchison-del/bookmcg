import { clearSessionCookie, noStore } from "./_lib/auth.js";

export default function handler(req, res) {
  noStore(res);
  clearSessionCookie(res);
  res.status(200).json({ ok: true });
}
