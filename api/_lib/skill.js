// Loads the exit ticket skill (kept server side so it is never served to the
// public) and parses its Grade 3 Lesson Index for the lesson picker.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

export const GRADES = {
  3: { file: "skill-g3.md", label: "Grade 3" },
};

const cache = {};

export function loadSkill(grade = 3) {
  const g = GRADES[grade];
  if (!g) throw new Error(`No skill is loaded for grade ${grade}.`);
  if (!cache[grade]) cache[grade] = fs.readFileSync(path.join(here, g.file), "utf8");
  return cache[grade];
}

// Parses "### Unit N: Title" blocks under the Lesson Index heading, then
// "L# Title" lines with indented "XX: objective. TEKS" lines.
export function lessonIndex(grade = 3) {
  const text = loadSkill(grade);
  const start = text.search(/^## .*Lesson Index/m);
  if (start === -1) return [];
  const lines = text.slice(start).split("\n");
  const units = [];
  let unit = null;
  let lesson = null;
  for (const line of lines) {
    const u = line.match(/^###\s+Unit\s+(\d+):\s*(.+)$/);
    if (u) {
      unit = { unit: Number(u[1]), title: u[2].trim(), lessons: [] };
      units.push(unit);
      lesson = null;
      continue;
    }
    if (!unit) continue;
    const l = line.match(/^L(\d+)\s+(.+)$/);
    if (l) {
      lesson = { lesson: Number(l[1]), title: l[2].trim(), objectives: [] };
      unit.lessons.push(lesson);
      continue;
    }
    const o = line.match(/^\s+(SL|R|FS|LA|W):\s*(.+)$/);
    if (o && lesson) lesson.objectives.push({ strand: o[1], text: o[2].trim() });
  }
  return units;
}
