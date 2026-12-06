// Builds the two Lawson Word files from the generated ticket JSON, following the
// Lawson Exit Ticket Template spec and the December 2026 contractor formatting
// rules in the skill: US Letter, 1 inch margins, Georgia 13 pt body, Cardo
// title, Arial labels, 2 by 2 answer grids, questions that never split across
// a page, real ruled SCR lines, no blank spacer paragraphs. Grade differences
// (colors, line count, key layout, file names) come from grades.js.

import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeightRule,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableLayoutType,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import { GRADE_RULES } from "./grades.js";

const BODY = "Georgia";
const TITLE = "Cardo";
const LABEL = "Arial";
const BLACK = "000000";
const GOLD = "C9A227"; // gold accent under the Grade 4 and 5 maroon band
const CONTENT_WIDTH = 9360; // 8.5 in minus two 1 in margins, in twips

const pt = (n) => n * 2; // docx sizes are half points

const NONE = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
const NO_BORDERS = { top: NONE, bottom: NONE, left: NONE, right: NONE, insideHorizontal: NONE, insideVertical: NONE };
const LINE = { style: BorderStyle.SINGLE, size: 8, color: BLACK };
const BOX = { top: LINE, bottom: LINE, left: LINE, right: LINE, insideHorizontal: NONE, insideVertical: NONE };

function run(text, opts = {}) {
  return new TextRun({ text, font: opts.font || BODY, size: pt(opts.size || 13), bold: opts.bold, italics: opts.italics, color: opts.color || BLACK });
}

function para(children, opts = {}) {
  return new Paragraph({
    children: Array.isArray(children) ? children : [run(children, opts)],
    alignment: opts.align,
    spacing: { before: opts.before ?? 0, after: opts.after ?? 120, line: opts.line },
    keepNext: opts.keepNext,
    keepLines: true,
    border: opts.border,
    shading: opts.shading,
    indent: opts.indent,
  });
}

function cell(children, opts = {}) {
  return new TableCell({
    children,
    width: opts.width ? { size: opts.width, type: WidthType.DXA } : undefined,
    borders: opts.borders,
    margins: opts.margins || { top: 100, bottom: 100, left: 140, right: 140 },
    verticalAlign: opts.vAlign,
    shading: opts.shading,
    columnSpan: opts.span,
  });
}

function table(rows, opts = {}) {
  return new Table({
    rows,
    width: { size: opts.width || CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: opts.columns,
    borders: opts.borders || NO_BORDERS,
    layout: TableLayoutType.FIXED,
  });
}

function boxed(children) {
  return table([new TableRow({ children: [cell(children, { width: CONTENT_WIDTH, margins: { top: 140, bottom: 140, left: 180, right: 180 } })] })], {
    columns: [CONTENT_WIDTH],
    borders: BOX,
  });
}

function header(t, meta, isKey, R) {
  const left = [
    para([run("Exit Ticket", { font: TITLE, size: 22, bold: true })], { after: 40 }),
    para([run(t.strand || "Knowledge", { italics: true, size: 11 })], { after: 0 }),
  ];
  const right = isKey
    ? [para([run(R.keyHeaderLabel, { font: LABEL, size: 14, bold: true })], { align: AlignmentType.RIGHT, after: 0 })]
    : ["Name", "Date", "Cohort"].map((l, i) =>
        para([run(`${l} ______________________`, { font: LABEL, size: 10 })], { align: AlignmentType.RIGHT, after: i < 2 ? 80 : 0 })
      );
  const half = CONTENT_WIDTH / 2;
  const headerTable = table(
    [new TableRow({ children: [cell(left, { width: half, vAlign: VerticalAlign.CENTER, margins: { top: 0, bottom: 80, left: 0, right: 0 } }), cell(right, { width: half, vAlign: VerticalAlign.CENTER, margins: { top: 0, bottom: 80, left: 0, right: 0 } })] })],
    { columns: [half, half] }
  );
  const barText = `Grade ${meta.grade}  |  Unit ${meta.unit}, Lesson ${meta.lesson}  |  ${t.unit_title}`;
  // Grade 4 and 5: maroon band with white text and a gold rule beneath.
  // Grade 3: black text between two black rules.
  const infoBar =
    R.band === "maroon"
      ? para([run(barText, { font: LABEL, size: 10, bold: true, color: "FFFFFF" })], {
          before: 120,
          after: 160,
          shading: { fill: R.accent, color: "auto", type: ShadingType.CLEAR },
          border: { bottom: { style: BorderStyle.SINGLE, size: 18, color: GOLD, space: 2 } },
        })
      : para([run(barText, { font: LABEL, size: 10, bold: true })], {
          before: 120,
          after: 160,
          border: { top: { style: BorderStyle.SINGLE, size: 12, color: BLACK, space: 4 }, bottom: { style: BorderStyle.SINGLE, size: 12, color: BLACK, space: 4 } },
        });
  const objective = boxed([para([run(t.scholar_objective, { size: 13 })], { after: 0 })]);
  const standard = para([run(`Standard: TEKS ${t.teks_code}${R.standardSep}${t.teks_text}`, { font: LABEL, size: 9 })], { before: 80, after: 200 });
  return [headerTable, infoBar, objective, standard];
}

function footer() {
  return new Footer({
    children: [
      para([run("The Lawson Academy  |  5052 Scott Street, Houston, Texas 77004  |  713.225.1551", { font: LABEL, size: 8 })], {
        align: AlignmentType.CENTER,
        after: 0,
      }),
    ],
  });
}

function passageBox(t) {
  const kids = [para([run("Read the passage.", { bold: true })], { after: 100 })];
  kids.push(para([run(t.passage.title, { bold: true })], { align: AlignmentType.CENTER, after: 120 }));
  const lines = t.passage.numbering === "lines";
  let n = 0;
  for (const s of t.passage.sections) {
    if (s.heading) kids.push(para([run(s.heading, { bold: true })], { before: 60, after: 80, keepNext: true }));
    for (const p of s.paragraphs) {
      n += 1;
      // Poems: plain line numbers in a left margin column, tight spacing.
      kids.push(
        lines
          ? para([run(`${n}`, { size: 10, font: LABEL }), new TextRun({ text: "\t" }), run(p)], { after: 20, indent: { left: 560, hanging: 560 } })
          : para([run(`(${n})  `, { bold: true }), run(p)], { after: 100, line: 300 })
      );
    }
  }
  return boxed(kids);
}

function choiceGrid(q) {
  const half = CONTENT_WIDTH / 2;
  const by = Object.fromEntries(q.choices.map((c) => [c.letter, c.text]));
  // keepNext on the first row's paragraphs ties row 1 to row 2 in Word.
  const c = (l, keep) =>
    cell([para([run(`${l})  `, { bold: true }), run(by[l] || "")], { after: 0, keepNext: keep })], { width: half, margins: { top: 40, bottom: 40, left: 360, right: 120 } });
  return table(
    [new TableRow({ cantSplit: true, children: [c("A", true), c("B", true)] }), new TableRow({ cantSplit: true, children: [c("C", false), c("D", false)] })],
    { columns: [half, half] }
  );
}

// Stem and choices are chained with "keep with next" so the question never
// splits across a page.
function questionBlock(q, i) {
  return [para([run(`${i + 1}.  `, { bold: true }), run(q.stem)], { before: 160, after: 80, keepNext: true }), choiceGrid(q)];
}

function scrBlock(t, R) {
  const n = R.scrLines;
  const lines = Array.from({ length: n }, (_, i) =>
    new TableRow({
      cantSplit: true,
      height: { value: 520, rule: HeightRule.EXACT },
      children: [
        cell([para("", { after: 0, keepNext: i < n - 1 })], {
          width: CONTENT_WIDTH,
          borders: { top: NONE, left: NONE, right: NONE, bottom: { style: BorderStyle.SINGLE, size: 6, color: BLACK } },
          margins: { top: 0, bottom: 0, left: 0, right: 0 },
        }),
      ],
    })
  );
  return [
    para([run("4.  Short Constructed Response", { bold: true, color: R.accent })], { before: 200, after: 80, keepNext: true }),
    para([run("Read the question carefully. ", { bold: true }), run(t.scr.question), run(" Support your answer with evidence from the selection.")], { after: 80, keepNext: true }),
    table(lines, { columns: [CONTENT_WIDTH] }),
  ];
}

function teacherUseBar() {
  return para([run("Teacher Use:    ☐ Exceeding    ☐ Meeting    ☐ Approaching    ☐ Still Striving", { font: LABEL, size: 10, bold: true })], {
    before: 240,
    after: 0,
    border: { top: { style: BorderStyle.SINGLE, size: 8, color: BLACK, space: 6 } },
  });
}

function docFor(children) {
  return new Document({
    creator: "Murchison Consulting Group",
    styles: { default: { document: { run: { font: BODY, size: pt(13), color: BLACK } } } },
    sections: [
      {
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, footer: 500 } } },
        footers: { default: footer() },
        children,
      },
    ],
  });
}

// ---------- Teacher key helpers ----------

const H = (text) => para([run(text, { font: LABEL, size: 12, bold: true })], { before: 220, after: 100, keepNext: true });
const P = (text, opts = {}) => para([run(text, { size: opts.size || 12, bold: opts.bold, italics: opts.italics })], { after: opts.after ?? 100, keepNext: opts.keepNext });
const LP = (label, text) => para([run(`${label} `, { size: 12, bold: true }), run(text, { size: 12 })], { after: 100 });

function gridTable(head, rows, widths) {
  const border = { style: BorderStyle.SINGLE, size: 6, color: BLACK };
  const all = { top: border, bottom: border, left: border, right: border };
  const mk = (cells, bold) =>
    new TableRow({
      cantSplit: true,
      tableHeader: bold,
      children: cells.map((c, i) => cell([para([run(String(c), { size: 11, bold, font: bold ? LABEL : BODY })], { after: 0 })], { width: widths[i], borders: all, margins: { top: 60, bottom: 60, left: 100, right: 100 } })),
    });
  return table([mk(head, true), ...rows.map((r) => mk(r, false))], { columns: widths });
}

function keyChildren(t, meta, R) {
  const kids = [...header(t, meta, true, R)];
  const where = t.passage.numbering === "lines" ? "Line" : t.passage.numbering === "sentences" ? "Sentence" : "Paragraph";
  if (R.keyTitle) kids.push(para([run(`${R.keyTitle}: ${t.passage.title}`, { font: LABEL, size: 14, bold: true })], { after: 120 }));

  kids.push(H("Lesson Alignment"));
  kids.push(LP("TEKS:", `${t.teks_code} ${t.teks_text}`));
  kids.push(LP("Teacher Learning Report tag:", t.tlr_tag));
  kids.push(LP("Lesson objective:", t.objective_chosen + (t.objective_inferred ? " (inferred from teacher guide, please confirm)" : "")));
  kids.push(LP("Why this objective:", t.objective_rule));
  kids.push(LP("Reading skill:", t.reading_skill));
  kids.push(LP("Assessment link:", t.assessment_link));
  kids.push(LP("Passage:", `"${t.passage.title}." Original passage aligned to TEKS ${t.teks_code}.`));
  if (t.think_it_up_skill) kids.push(LP("Think It Up skill:", t.think_it_up_skill));
  if (t.strand_note) kids.push(LP("Strand:", t.strand_note));

  if (R.summaryTable) {
    kids.push(H("Answer Summary"));
    kids.push(
      gridTable(
        ["Question", "Correct Answer", "TEKS"],
        [...t.questions.map((q, i) => [String(i + 1), q.correct, q.teks]), ["4", "See scoring guide", t.scr.teks]],
        [1800, 3780, 3780]
      )
    );
  }

  kids.push(H("Answer Key"));
  t.questions.forEach((q, i) => {
    const by = Object.fromEntries(q.choices.map((c) => [c.letter, c.text]));
    const ds = [...q.distractors].sort((a, b) => a.letter.localeCompare(b.letter));
    // Every paragraph but the last keeps with the next, so a question's key
    // entry stays on one page.
    kids.push(
      para([run(`Question ${i + 1}  (DOK ${q.dok}, TEKS ${q.teks})`, { font: LABEL, size: 11, bold: true })], { before: 160, after: 60, keepNext: true }),
      P(q.stem, { italics: true, keepNext: true }),
      para([run(`Correct answer: ${q.correct}) ${by[q.correct] || ""}`, { size: 12, bold: true })], { after: 60, keepNext: true }),
      P(q.correct_rationale, { after: 80, keepNext: true }),
      ...ds.map((d, j) =>
        para(
          [run(`${d.letter}) ${(by[d.letter] || "").replace(/[.!?]\s*$/, "")}: `, { size: 12, bold: true }), run(`Incorrect. Misconception: ${d.misconception.replace(/\.\s*$/, "")}. ${d.rationale}`, { size: 12 })],
          { after: 80, keepNext: j < ds.length - 1 }
        )
      )
    );
  });

  kids.push(H("Question 4: Short Constructed Response"));
  kids.push(LP("Prompt:", `Read the question carefully. ${t.scr.question} Support your answer with evidence from the selection.`));
  kids.push(LP("TEKS:", `${t.scr.teks} (DOK ${t.scr.dok}). This response also feeds the Response Skills rows ${R.responseRows}, both Readiness.`));
  const evidence = () => {
    const out = [para([run("Acceptable evidence:", { size: 12, bold: true })], { before: 160, after: 60, keepNext: true })];
    for (const e of t.scr.acceptable_evidence) out.push(para([run(`${where} ${e.paragraph}: `, { size: 12, bold: true }), run(e.evidence, { size: 12 })], { after: 60, indent: { left: 360 } }));
    return out;
  };

  if (R.keyStyle === "musthaves") {
    kids.push(LP("Why this is DOK " + t.scr.dok + ":", t.scr.dok_reason));
    kids.push(H("How to Score It"));
    kids.push(LP("Must Have 1: Accurate answer.", t.scr.must_have_answer));
    kids.push(LP("Must Have 2: Text evidence.", t.scr.must_have_evidence));
    kids.push(...evidence());
    kids.push(para([run("Scoring decision:", { size: 12, bold: true })], { before: 160, after: 60, keepNext: true }));
    kids.push(gridTable(["Score", "Decision"], [["2 points", t.scr.rubric_2], ["1 point", t.scr.rubric_1], ["0 points", t.scr.rubric_0]], [1800, 7560]));
    if (t.scr.zero_point_examples.length) {
      kids.push(para([run("Responses that earn 0:", { size: 12, bold: true })], { before: 160, after: 60, keepNext: true }));
      for (const z of t.scr.zero_point_examples) kids.push(para([run(z, { size: 12 })], { after: 60, indent: { left: 360 } }));
    }
    kids.push(H("Exemplar Scholar Responses"));
    kids.push(LP("2 point response:", t.scr.exemplar_2));
    kids.push(LP("1 point response:", t.scr.exemplar_1));
    kids.push(LP("0 point response:", t.scr.exemplar_0));
    kids.push(LP("What moves a 1 to a 2:", t.scr.move_1_to_2));
  } else {
    kids.push(LP("Expected answer:", t.scr.specific_answer));
    kids.push(H("Two Point Scoring Guide"));
    kids.push(gridTable(["Score", "Description"], [["2 points", t.scr.rubric_2], ["1 point", t.scr.rubric_1], ["0 points", t.scr.rubric_0]], [1800, 7560]));
    kids.push(...evidence());
    kids.push(H("Exemplar Scholar Responses"));
    kids.push(LP("2 point response:", t.scr.exemplar_2));
    kids.push(LP("1 point response:", t.scr.exemplar_1));
    kids.push(LP("What moves a 1 to a 2:", t.scr.move_1_to_2));
  }

  kids.push(H("Teacher Use Rating Guide (5 points)"));
  kids.push(P("Three multiple choice items at 1 point each plus the SCR at 2 points.", { size: 11, after: 80 }));
  kids.push(
    gridTable(
      ["Rating", "Score", "Next Step"],
      [
        ["Exceeding", "5 of 5", "No reteach needed."],
        ["Meeting", "4 of 5", "No reteach needed. Review the missed item if time allows."],
        ["Approaching", "2 to 3 of 5", t.reteach_approaching],
        ["Still Striving", "0 to 1 of 5", t.reteach_still_striving],
      ],
      [1900, 1500, 5960]
    )
  );

  kids.push(H("Teacher Learning Report"));
  kids.push(P(t.tlr_line, { size: 12 }));
  return kids;
}

export function fileNames(meta) {
  return GRADE_RULES[meta.grade].files(meta.unit, meta.lesson);
}

export async function buildDocs(t, meta) {
  const R = GRADE_RULES[meta.grade];
  const ticketChildren = [...header(t, meta, false, R), passageBox(t)];
  t.questions.forEach((q, i) => ticketChildren.push(...questionBlock(q, i)));
  ticketChildren.push(...scrBlock(t, R));
  ticketChildren.push(teacherUseBar());

  const [ticket, key] = await Promise.all([Packer.toBuffer(docFor(ticketChildren)), Packer.toBuffer(docFor(keyChildren(t, meta, R)))]);
  return { ticket, key };
}

