// Shared by the audits. A document is { sections: [{ title, sub, blocks: [[kind, words, url]] }] }.
// pdf.js draws it on letter paper, and asHtml turns the same blocks into the body of an email.
// kind: h, p, li, sub, say, link, score, funnel, qa (words: [question, answer, help text]), marks (words: rows of [check, you, mark, status words, status])
// The words of p, li and sub can be { lead, text }, where lead is bold.

// One bullet for each sentence. Does not cut inside a quote, or after Dr., Jan., U.S. and the like.
export function bits(v) {
  const out = []; let now = "";
  for (const part of String(v ?? "").trim().split(/(?<=[.!?]["”']?)\s+(?=["“'[$A-Z0-9])/)) {
    now = now ? `${now} ${part}` : part;
    const open = (now.match(/"/g) || []).length % 2 || (now.match(/“/g) || []).length > (now.match(/”/g) || []).length;
    if (open || /(^|[\s(])(Mr|Mrs|Ms|Dr|Rev|St|Ste|No|vs|etc|pp?|e\.g|i\.e|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec|[A-Z]|[A-Z]\.[A-Z])\.$/.test(now)) continue;
    out.push(now); now = "";
  }
  return now ? [...out, now] : out;
}
export const bullets = (v) => bits(v).map((x) => ["li", x]);
// A bold label with what goes under it: beside the label when it is one sentence, as smaller bullets when it is more.
export function point(lead, v) {
  const list = bits(v);
  return !list.length ? [] : list.length === 1 ? [["li", { lead, text: list[0] }]] : [["li", { lead, text: "" }], ...list.map((x) => ["sub", x])];
}

// Curly braces become look alikes, so nobody can slip a GoHighLevel merge field into an email.
const esc = (v) => String(v ?? "").replace(/[&<>"{}]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "{": "(", "}": ")" })[c]);
const say = (w) => (w && typeof w === "object" ? `<b>${esc(w.lead)}</b>${w.text ? " " + esc(w.text) : ""}` : esc(w));
const empty = (w) => !(w && typeof w === "object" ? w.lead || w.text : w);
const STATUS = { healthy: "#0E8A8F", developing: "#B45309", broken: "#DC2626" };
const CELL = "padding:9px 10px 9px 0;border-bottom:1px solid #E4E9EE;vertical-align:top;text-align:left";

// No line breaks in the result on purpose: the emails keep line breaks, and extra ones would leave gaps.
export function asHtml(doc) {
  return doc.sections.map((s) => {
    let html = `<h2 style="margin:28px 0 10px;padding-bottom:6px;border-bottom:3px solid #FFD83D;font-size:19px;line-height:1.3;color:#0D3B66">${s.badge ? esc(s.badge) + " " : ""}${esc(s.title)}</h2>${s.sub ? `<p style="margin:0 0 8px;color:#586573">${esc(s.sub)}</p>` : ""}`, open = "";
    const swap = (to) => { if (open !== to) { html += { li: "</ul>", qa: "</table>" }[open] || ""; html += { li: '<ul style="margin:0 0 12px;padding-left:22px">', qa: '<table style="width:100%;border-collapse:collapse;margin:0 0 12px;font-size:15px">' }[to] || ""; open = to; } };
    for (const [kind, w, url] of s.blocks) {
      if (kind === "funnel" || (kind !== "score" && kind !== "marks" && kind !== "qa" && empty(w))) continue;
      swap(kind === "li" || kind === "sub" ? "li" : kind === "qa" ? "qa" : "");
      if (kind === "li") html += `<li style="margin:0 0 6px">${say(w)}</li>`;
      else if (kind === "sub") html += `<li style="margin:0 0 4px 20px;list-style-type:circle">${say(w)}</li>`;
      else if (kind === "qa") html += `<tr><td style="${CELL};width:44%;color:#0D3B66;"><b>${esc(w[0])}</b>${w[2] ? `<br><span style="font-size:13px;line-height:1.4;color:#586573">${esc(w[2])}</span>` : ""}</td><td style="${CELL}">${esc(w[1])}</td></tr>`;
      else if (kind === "marks") html += `<table style="width:100%;border-collapse:collapse;margin:0 0 12px;font-size:15px"><tr>${["Check", "You", "Mark", "Read"].map((t) => `<th style="${CELL};color:#586573">${t}</th>`).join("")}</tr>${w.map((r) => `<tr>${r.slice(0, 3).map((t) => `<td style="${CELL}">${esc(t)}</td>`).join("")}<td style="${CELL};font-weight:bold;color:${STATUS[r[4]] || "#586573"}">${esc(r[3])}</td></tr>`).join("")}</table>`;
      else if (kind === "score") html += `<p style="margin:0 0 8px;font-size:18px;color:#0D3B66"><b>${w.total} of ${w.max}. ${esc(w.label)}.</b></p><ul style="margin:0 0 12px;padding-left:22px"><li>${esc(w.means)}</li><li>${esc(w.raise)}</li></ul>`;
      else if (kind === "h") html += `<p style="margin:16px 0 6px;color:#0D3B66"><b>${esc(w)}</b></p>`;
      else if (kind === "say") html += `<p style="margin:8px 0 12px;padding:10px 14px;background:#EFF8F8;border-left:3px solid #00A0A8">${esc(w)}</p>`;
      else if (kind === "link") html += /^https:\/\//.test(url) ? `<p style="margin:0 0 10px 22px"><a href="${esc(url)}" style="color:#1D64A6">${esc(w)}</a></p>` : "";
      else html += `<p style="margin:0 0 10px">${say(w)}</p>`;
    }
    swap("");
    return html;
  }).join("");
}
