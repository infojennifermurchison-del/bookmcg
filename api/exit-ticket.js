// POST /api/exit-ticket
// Runs the Grade 3, 4, or 5 Exit Ticket Builder skill with Claude, then returns the
// ticket content, the automatic quality checks, and the two Word files.
//
// Server environment variables (set in Vercel, never in this repository):
//   ANTHROPIC_API_KEY      Claude API key
//   EXIT_TICKET_PASSWORD   portal password (comma separate several to allow more than one)
//   EXIT_TICKET_MODEL      optional, defaults to claude-opus-5-5
//   EXIT_TICKET_EFFORT     optional, low | medium | high (default high)

import Anthropic from "@anthropic-ai/sdk";
import { requireAuth, noStore } from "./_lib/auth.js";
import { GRADES, loadSkill, lessonIndex, isAssessmentLesson } from "./_lib/skill.js";
import { GRADE_FIELD_NOTES } from "./_lib/grades.js";
import { TICKET_SCHEMA } from "./_lib/schema.js";
import { deepClean, runChecks } from "./_lib/checks.js";
import { buildDocs, fileNames } from "./_lib/docx.js";

const MODEL = process.env.EXIT_TICKET_MODEL || "claude-opus-5-5";
const EFFORT = process.env.EXIT_TICKET_EFFORT || "high";
const MAX_FIELD = 60000; // characters per pasted field

const APP_NOTES = `
## Running inside the MCG Exit Ticket Builder web app

You are running inside a password protected web app that Jennifer's contractor uses. The contractor fills in a form; you return one exit ticket as JSON that matches the provided schema. The app builds both Word files (the scholar ticket and the key, named as the skill says) from your JSON to the Lawson template spec, so do not describe fonts, layout, or file names. Write content only.

What you can and cannot see: you cannot open Project files or PDFs. The only sources are this skill (its Teacher Learning Report tags, End of Unit blueprint, and Lesson Index) plus whatever the contractor pasted in the request. When a source the skill lists is missing, say so in one line in notes_for_jennifer and keep going.

Field guidance:
* scholar_objective: the full boxed sentence, starting "Today I can".
* objective_chosen: the teacher guide objective you built on, word for word from the Lesson Index or the pasted guide. objective_rule: which rule from the skill decided it. objective_inferred: true only if no objective was stated anywhere.
* strand: "Knowledge" unless the lesson comes from another strand; if you change it, explain in strand_note, otherwise strand_note is "".
* assessment_link: "Previews End of Unit [#] items [#s], DOK [level]." or the sentence saying the standard is not on the unit assessment.
* passage.numbering: "paragraphs" normally; "lines" for poems (one line per item); "sentences" for a scholar draft with numbered sentences (one sentence per item).
* passage.sections: one section with heading "" for a single text. For two short texts, two sections with headings "Text 1: [Title]" and "Text 2: [Title]". Numbers are added by the app, so do not number paragraphs, lines, or sentences yourself. Paragraph numbering runs continuously across sections; cite paragraphs with that numbering. The whole passage is 120 to 150 words.
* questions: exactly 3, each with choices A, B, C, D in order, stems in the format your grade's skill sets, and one distractor entry for each of the three wrong letters. Do not number the stems.
* scr.question: only the question itself. The app adds "Read the question carefully." before it and "Support your answer with evidence from the selection." after it.
* scr.rubric_2, rubric_1, rubric_0: the Bluebonnet 2 point descriptors written for this prompt. acceptable_evidence lists each piece with its paragraph number.
* tlr_line: the Teacher Learning Report row this ticket feeds (strand and TEKS) and, if class data was provided, how this ticket targets the gap.
* notes_for_jennifer: short internal notes for Jennifer and the contractor (missing sources, inferences to confirm, tag disagreements). These do not print on the ticket or key.
* When the skill says to ask Jennifer something, nobody can answer mid build: make the best choice the skill allows, build the ticket, and put the question in notes_for_jennifer.
* Never use hyphens or dashes anywhere. Say "scholars", never "students".
`.trim();

function clip(v) {
  return typeof v === "string" ? v.slice(0, MAX_FIELD).trim() : "";
}

function buildRequest(b, unitInfo, lessonInfo) {
  const lines = [
    `Build the exit ticket for Grade ${b.grade}, Unit ${b.unit}, Lesson ${b.lesson}.`,
    `Unit title: ${unitInfo.title}`,
    `Lesson title: ${lessonInfo ? lessonInfo.title || "(the index lists no title; use the pasted teacher guide if any)" : "(not in the Lesson Index; use the pasted materials)"}`,
  ];
  if (lessonInfo) for (const o of lessonInfo.objectives) lines.push(`Lesson Index entry, ${o.strand}: ${o.text}`);
  if (b.objective) lines.push(`Lesson objective from the contractor: ${clip(b.objective)}`);
  if (b.readingSkill) lines.push(`Reading skill of the day from the contractor: ${clip(b.readingSkill)}`);
  if (b.teks) lines.push(`TEKS from the contractor: ${clip(b.teks)}`);
  if (b.strand && b.strand !== "Knowledge") lines.push(`Strand: ${clip(b.strand)}`);
  if (b.teacherGuide) lines.push(`\n<teacher_guide_excerpt>\n${clip(b.teacherGuide)}\n</teacher_guide_excerpt>`);
  if (b.reader) lines.push(`\n<reader_excerpt>\n${clip(b.reader)}\n</reader_excerpt>`);
  if (b.tlrData) lines.push(`\n<teacher_learning_report_class_data>\n${clip(b.tlrData)}\n</teacher_learning_report_class_data>`);
  if (b.notes) lines.push(`\nAdditional notes from the contractor: ${clip(b.notes)}`);
  if (b.revision && b.previous) {
    lines.push(`\n<previous_ticket>\n${clip(JSON.stringify(b.previous))}\n</previous_ticket>`);
    lines.push(`\nThis is a revision of the previous ticket above. Change only what this note asks, keep everything else, and still follow every rule in the skill: ${clip(b.revision)}`);
  }
  return lines.join("\n");
}

async function callClaude(client, system, userText, useFallback) {
  const params = {
    model: MODEL,
    max_tokens: 32000,
    system,
    thinking: { type: "adaptive" },
    output_config: { effort: EFFORT, format: { type: "json_schema", schema: TICKET_SCHEMA } },
    messages: [{ role: "user", content: userText }],
  };
  if (useFallback) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
    return client.beta.messages.stream(params).finalMessage();
  }
  return client.messages.stream(params).finalMessage();
}

export default async function handler(req, res) {
  noStore(res);
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  if (!requireAuth(req, res)) return;
  if (!process.env.ANTHROPIC_API_KEY) {
    return res.status(500).json({ error: "The Claude API key has not been set up on the server yet. Contact Murchison Consulting Group." });
  }

  const b = req.body || {};
  const grade = Number(b.grade || 3);
  if (!GRADES[grade]) return res.status(400).json({ error: "Choose Grade 3, 4, or 5." });
  const unit = Number(b.unit);
  const lesson = Number(b.lesson);
  if (!Number.isInteger(unit) || !Number.isInteger(lesson) || lesson < 1 || lesson > 40) {
    return res.status(400).json({ error: "Choose a unit and lesson." });
  }
  const unitInfo = lessonIndex(grade).find((u) => u.unit === unit);
  if (!unitInfo) return res.status(400).json({ error: `Unit ${unit} is not in the Grade ${grade} Lesson Index.` });
  const lessonInfo = unitInfo.lessons.find((l) => l.lesson === lesson);
  if (lessonInfo && isAssessmentLesson(lessonInfo)) {
    return res.status(400).json({ error: "Lessons titled Unit Assessment get no exit ticket." });
  }

  const system = [
    { type: "text", text: loadSkill(grade) },
    { type: "text", text: `${APP_NOTES}\n\n${GRADE_FIELD_NOTES[grade]}`, cache_control: { type: "ephemeral" } },
  ];
  const userText = buildRequest({ ...b, grade, unit, lesson }, unitInfo, lessonInfo);
  const client = new Anthropic({ timeout: 285 * 1000, maxRetries: 1 });

  let msg;
  try {
    try {
      msg = await callClaude(client, system, userText, true);
    } catch (err) {
      // If the account cannot use server side fallbacks, run the plain request.
      if (err instanceof Anthropic.BadRequestError && /fallback|beta/i.test(err.message)) {
        msg = await callClaude(client, system, userText, false);
      } else throw err;
    }
  } catch (err) {
    console.error("Claude request failed", err);
    let message = "Claude could not build the ticket. Try again in a minute.";
    if (err instanceof Anthropic.AuthenticationError) message = "The Claude API key on the server is not valid. Contact Murchison Consulting Group.";
    else if (err instanceof Anthropic.RateLimitError) message = "Claude is busy right now (rate limit). Wait a minute and try again.";
    else if (err instanceof Anthropic.APIConnectionTimeoutError) message = "Claude took too long. Try again, or paste a shorter teacher guide excerpt.";
    else if (err && (err.status === 529 || err.status === 503)) message = "Claude is overloaded right now. Try again in a minute.";
    else if (err instanceof Anthropic.BadRequestError) message = `Claude rejected the request: ${err.message}`;
    return res.status(502).json({ error: message });
  }

  if (msg.stop_reason === "refusal") {
    return res.status(502).json({ error: "Claude declined this request. Adjust the pasted materials and try again." });
  }
  if (msg.stop_reason === "max_tokens") {
    return res.status(502).json({ error: "The response ran too long and was cut off. Try again." });
  }

  const text = msg.content.filter((c) => c.type === "text").map((c) => c.text).join("");
  let ticket;
  try {
    ticket = JSON.parse(text);
  } catch {
    return res.status(502).json({ error: "Claude returned something that was not a ticket. Try again." });
  }

  ticket = deepClean(ticket);
  const checks = runChecks(ticket, grade);
  const meta = { grade, unit, lesson };
  const names = fileNames(meta);

  let docs;
  try {
    docs = await buildDocs(ticket, meta);
  } catch (err) {
    console.error("Word build failed", err);
    return res.status(500).json({ error: "The ticket was written but the Word files could not be built. Try again." });
  }

  return res.status(200).json({
    meta,
    ticket,
    checks,
    files: {
      ticket: { name: names.ticket, base64: docs.ticket.toString("base64") },
      key: { name: names.key, base64: docs.key.toString("base64") },
    },
    usage: { model: msg.model, input: msg.usage?.input_tokens, output: msg.usage?.output_tokens },
  });
}
