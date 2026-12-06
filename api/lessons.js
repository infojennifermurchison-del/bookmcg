// Returns the lesson picker data. Requires a signed in session.
import { requireAuth, noStore } from "./_lib/auth.js";
import { lessonIndex } from "./_lib/skill.js";

export default function handler(req, res) {
  noStore(res);
  if (!requireAuth(req, res)) return;
  res.status(200).json({ grade: 3, units: lessonIndex(3) });
}
