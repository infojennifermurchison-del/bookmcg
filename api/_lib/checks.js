// Automatic cleanup and quality checks run on every generated ticket, based on
// the skill's "Final check before delivering" list. Cleanup fixes what can be
// fixed safely (dashes, "students"); checks report what a person must review.

const DASHES = /[‐‑‒–—―−]/g;

function cleanText(s) {
  if (typeof s !== "string") return s;
  let t = s;
  // Em and en dashes used as punctuation become commas.
  t = t.replace(/\s*[—―]\s*/g, ", ");
  // Number ranges like 3-5 or 3–5 become "3 to 5".
  t = t.replace(/(\d)\s*[-–‒]\s*(\d)/g, "$1 to $2");
  t = t.replace(/\s+[–-]\s+/g, ", ");
  // Hyphenated words become two words ("well-known" -> "well known").
  t = t.replace(/([A-Za-z])[-‐‑]([A-Za-z])/g, "$1 $2");
  // Suspended hyphens ("warm- and cold") lose the hyphen.
  t = t.replace(/([A-Za-z])[-‐‑](?=[\s,])/g, "$1");
  t = t.replace(DASHES, " ");
  // Lawson says scholars, never students.
  t = t.replace(/\bstudents\b/g, "scholars").replace(/\bStudents\b/g, "Scholars");
  t = t.replace(/\bstudent\b/g, "scholar").replace(/\bStudent\b/g, "Scholar");
  return t.replace(/ ,/g, ",").replace(/,\s*,/g, ",").replace(/ {2,}/g, " ").trim();
}

// Codes like 3.6.G or 3.2.A.ii never contain dashes; leave keys untouched.
export function deepClean(value) {
  if (typeof value === "string") return cleanText(value);
  if (Array.isArray(value)) return value.map(deepClean);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = deepClean(v);
    return out;
  }
  return value;
}

export function passageWordCount(t) {
  return t.passage.sections
    .flatMap((s) => s.paragraphs)
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
}

export function runChecks(t, grade = 3) {
  const issues = [];
  const words = passageWordCount(t);
  if (words < 120 || words > 150) issues.push(`Passage is ${words} words; Lawson needs 120 to 150.`);

  if (t.questions.length !== 3) issues.push(`Ticket has ${t.questions.length} multiple choice questions; it needs 3.`);
  const letters = [];
  t.questions.forEach((q, i) => {
    const n = i + 1;
    const ls = q.choices.map((c) => c.letter).join("");
    if (ls !== "ABCD") issues.push(`Question ${n} choices are not exactly A to D.`);
    if (grade !== 5 && !/Select the best answer\.?\s*$/.test(q.stem)) issues.push(`Question ${n} stem does not end with "Select the best answer."`);
    if (q.dok < 2) issues.push(`Question ${n} is DOK ${q.dok}; every item must be DOK 2 or higher.`);
    if (grade === 4 && q.dok !== [2, 2, 3][i]) issues.push(`Question ${n} is DOK ${q.dok}; Grade 4 needs DOK ${[2, 2, 3][i]}.`);
    if (grade === 5 && i < 2 && q.dok !== 2) issues.push(`Question ${n} is DOK ${q.dok}; Grade 5 needs DOK 2 for Questions 1 and 2.`);
    const wrong = ["A", "B", "C", "D"].filter((l) => l !== q.correct);
    const covered = new Set(q.distractors.map((d) => d.letter));
    if (!wrong.every((l) => covered.has(l))) issues.push(`Question ${n} is missing a distractor rationale.`);
    if (!q.teks) issues.push(`Question ${n} has no TEKS in the key.`);
    letters.push(q.correct);
  });
  if (new Set(letters).size < letters.length) issues.push(`Correct letters repeat (${letters.join(", ")}); vary them.`);

  if (!/^Today I can\b/.test(t.scholar_objective)) issues.push(`Scholar objective should start with "Today I can".`);
  if (!t.scr.acceptable_evidence.length) issues.push("SCR rubric lists no acceptable evidence.");
  if (!t.scr.teks) issues.push("Question 4 has no TEKS in the key.");
  if (grade === 4) {
    if (t.scr.dok !== 3) issues.push(`The SCR is DOK ${t.scr.dok}; Grade 4 needs DOK 3.`);
    if (!t.think_it_up_skill) issues.push("The Think It Up skill is not named.");
    if (!t.scr.must_have_answer || !t.scr.must_have_evidence) issues.push("A Must Have is missing from How to Score It.");
    if (t.scr.zero_point_examples.length < 2) issues.push("How to Score It needs two or three responses that earn 0.");
    if (!t.scr.exemplar_0) issues.push("The 0 point exemplar is missing.");
  }

  const all = JSON.stringify(t);
  if (/\bstudents?\b/i.test(all)) issues.push(`The word "students" appears; Lawson uses "scholars".`);
  const strings = JSON.stringify(t, (k, v) => (/teks/.test(k) ? undefined : v));
  if (/[\u2010-\u2015\u2212]|[A-Za-z]-|-[A-Za-z]|\s-\s/.test(strings)) issues.push("A hyphen or dash remains in the text.");

  return { words, issues };
}
