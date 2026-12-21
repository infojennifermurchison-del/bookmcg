// Checks api/_rise/speaking.json before it is published.  node scripts/check-speaking.mjs
import fs from "node:fs";
const d = JSON.parse(fs.readFileSync(new URL("../api/_rise/speaking.json", import.meta.url), "utf8"));
const errs = [], seen = new Set();
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const today = new Date().toISOString().slice(0, 10);
if (!isDate(d.lastChecked) || d.lastChecked > today) errs.push("lastChecked must be a real date, not in the future");
for (const l of d.listings) {
  const at = l.id || l.event || "listing";
  for (const k of ["id", "event", "host", "place", "when", "payNote", "who"]) if (!l[k] || typeof l[k] !== "string") errs.push(`${at}: missing ${k}`);
  if (seen.has(l.id)) errs.push(`${at}: duplicate id`);
  seen.add(l.id);
  if (l.always) { if (l.deadline || l.hideAfter || !l.deadlineNote) errs.push(`${at}: always open listings need only a deadlineNote`); }
  else if (l.deadline ? !isDate(l.deadline) : !isDate(l.hideAfter) || !l.deadlineNote) errs.push(`${at}: needs a deadline, or hideAfter plus deadlineNote`);
  if (l.deadline && l.hideAfter) errs.push(`${at}: use deadline or hideAfter, not both`);
  if (l.opens && (!isDate(l.opens) || l.opens > (l.deadline || l.hideAfter))) errs.push(`${at}: bad opens date`);
  if (!["paid", "possible", "costs", "unpaid", "unknown"].includes(l.pay)) errs.push(`${at}: bad pay value`);
  if (!Array.isArray(l.topics) || !l.topics.length) errs.push(`${at}: needs a topic`);
  for (const t of l.topics || []) if (t !== "Any topic" && !(t in d.fields)) errs.push(`${at}: unknown field ${t}`);
  if (!/^https:\/\//.test(l.url || "")) errs.push(`${at}: needs an https link`);
}
const live = d.listings.filter((l) => l.always || (l.deadline || l.hideAfter) >= today), open = live.length;
const count = Object.keys(d.fields).map((f) => [f, live.filter((l) => l.topics.includes(f)).length]);
console.log(count.map(([f, n]) => `${String(n).padStart(3)}  ${f}${n < 3 ? "   <- thin, search this first" : ""}`).join("\n"));
console.log(`${d.listings.length} listings, ${open} still showing, last checked ${d.lastChecked}`);
if (errs.length) { console.error(errs.join("\n")); process.exit(1); }
