// The JSON shape Claude returns. The app (not Claude) turns this into the two
// Word files, so formatting is identical on every ticket.

const str = { type: "string" };
const obj = (properties) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const choice = obj({ letter: { type: "string", enum: ["A", "B", "C", "D"] }, text: str });
const distractor = obj({
  letter: { type: "string", enum: ["A", "B", "C", "D"] },
  misconception: str,
  rationale: str,
});

const mcq = obj({
  stem: str,
  choices: { type: "array", items: choice },
  correct: { type: "string", enum: ["A", "B", "C", "D"] },
  teks: str,
  dok: { type: "integer", enum: [1, 2, 3, 4] },
  correct_rationale: str,
  distractors: { type: "array", items: distractor },
});

export const TICKET_SCHEMA = obj({
  strand: str,
  strand_note: str,
  unit_title: str,
  lesson_title: str,
  objective_chosen: str,
  objective_rule: str,
  objective_inferred: { type: "boolean" },
  scholar_objective: str,
  reading_skill: str,
  teks_code: str,
  teks_text: str,
  tlr_tag: { type: "string", enum: ["Readiness", "Supporting", "Not tagged"] },
  assessment_link: str,
  think_it_up_skill: str,
  passage: obj({
    title: str,
    numbering: { type: "string", enum: ["paragraphs", "lines", "sentences"] },
    genre: { type: "string", enum: ["literary", "informational", "poetry", "drama"] },
    sections: {
      type: "array",
      items: obj({ heading: str, paragraphs: { type: "array", items: str } }),
    },
  }),
  questions: { type: "array", items: mcq },
  scr: obj({
    question: str,
    teks: str,
    dok: { type: "integer", enum: [1, 2, 3, 4] },
    specific_answer: str,
    acceptable_evidence: {
      type: "array",
      items: obj({ paragraph: { type: "integer" }, evidence: str }),
    },
    dok_reason: str,
    must_have_answer: str,
    must_have_evidence: str,
    zero_point_examples: { type: "array", items: str },
    rubric_2: str,
    rubric_1: str,
    rubric_0: str,
    exemplar_2: str,
    exemplar_1: str,
    exemplar_0: str,
    move_1_to_2: str,
  }),
  reteach_approaching: str,
  reteach_still_striving: str,
  tlr_line: str,
  notes_for_jennifer: { type: "array", items: str },
});
