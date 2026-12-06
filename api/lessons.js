// Returns the lesson picker data for every grade. Requires a signed in session.
import { requireAuth, noStore } from "./_lib/auth.js";
import { GRADES, lessonIndex, isAssessmentLesson } from "./_lib/skill.js";

export default function handler(req, res) {
  noStore(res);
  if (!requireAuth(req, res)) return;
  const grades = Object.keys(GRADES).map((g) => ({
    grade: Number(g),
    label: GRADES[g].label,
    units: lessonIndex(Number(g)).map((u) => ({
      ...u,
      lessons: u.lessons.map((l) => ({ ...l, noTicket: isAssessmentLesson(l) })),
    })),
  }));
  res.status(200).json({ grades });
}
