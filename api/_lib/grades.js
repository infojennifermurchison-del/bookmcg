// What changes from grade to grade, taken from each grade's own skill file.
// Everything not listed here is shared by the Lawson Grades 3 to 5 template.

export const GRADE_RULES = {
  3: {
    // G3 skill: black text only, SCR label in maroon, six ruled lines.
    band: "rules",
    accent: "800000",
    scrLines: 6,
    standardSep: " ",
    keyStyle: "rubric",
    summaryTable: true,
    keyHeaderLabel: "Teacher Key",
    keyTitle: null,
    responseRows: "3.7(B) and 3.7(C)",
    dok: { mcMin: 2 },
    files: (u, l) => ({ ticket: `G3 U${u} L${l} Exit Ticket.docx`, key: `G3 U${u} L${l} Answer Key.docx` }),
  },
  4: {
    // G4 skill: keep the template's maroon #6E1B2C and gold accents, five
    // writing lines, "How to Score It" key with Must Haves, Think It Up stems.
    band: "maroon",
    accent: "6E1B2C",
    scrLines: 5,
    standardSep: ": ",
    keyStyle: "musthaves",
    summaryTable: false,
    keyHeaderLabel: "Teacher Key",
    keyTitle: null,
    responseRows: "4.7(B) and 4.7(C)",
    dok: { exact: [2, 2, 3], scr: 3 },
    files: (u, l) => ({ ticket: `Lawson Exit Ticket G4 U${u} L${l}.docx`, key: `Lawson Exit Ticket G4 U${u} L${l} Teacher Key.docx` }),
  },
  5: {
    // G5 skill: maroon band, six ruled lines, "Answer Key: [title]" heading,
    // summary table, Bluebonnet 2 point rubric.
    band: "maroon",
    accent: "6E1B2C",
    scrLines: 6,
    standardSep: " ",
    keyStyle: "rubric",
    summaryTable: true,
    keyHeaderLabel: "Answer Key",
    keyTitle: "Answer Key",
    responseRows: "5.7.B and 5.7.C",
    dok: { mcMin: 2, q12: 2 },
    files: (u, l) => ({ ticket: `G5 U${u} L${l} Exit Ticket.docx`, key: `G5 U${u} L${l} Answer Key.docx` }),
  },
};

// Grade specific instructions appended to the app notes Claude sees.
export const GRADE_FIELD_NOTES = {
  3: `Grade 3 fields: use the 2 point rubric fields (rubric_2, rubric_1, rubric_0, exemplar_2, exemplar_1, move_1_to_2). Leave think_it_up_skill, scr.dok_reason, scr.must_have_answer, scr.must_have_evidence, and scr.exemplar_0 as "" and scr.zero_point_examples as [].`,
  4: `Grade 4 fields: Q1 and Q2 are DOK 2, Q3 and the SCR are DOK 3. Put the Think It Up skill used for Q3 and the SCR in think_it_up_skill. Fill the "How to Score It" fields: scr.dok_reason (one line on why it is DOK 3), scr.must_have_answer (Must Have 1: Accurate answer), scr.must_have_evidence (Must Have 2: Text evidence, what counts), scr.zero_point_examples (two or three responses that earn 0 for this prompt), and exemplars at 2, 1, and 0 (exemplar_2, exemplar_1, exemplar_0), each ending with which Must Haves it shows. Also fill rubric_2, rubric_1, rubric_0 with the scoring decision for this prompt.`,
  5: `Grade 5 fields: use the 2 point rubric fields (rubric_2, rubric_1, rubric_0, exemplar_2, exemplar_1, move_1_to_2). Leave think_it_up_skill, scr.dok_reason, scr.must_have_answer, scr.must_have_evidence, and scr.exemplar_0 as "" and scr.zero_point_examples as []. For poetry set passage.numbering to "lines" and put one poem line per item in paragraphs; cite line numbers in acceptable_evidence.paragraph.`,
};
