// Draws the audits as a PDF. The blocks are described in doc.js.
// doc: { title, sub, logo, sections: [{ title, sub, badge, fresh, blocks: [[kind, words, url]] }] }
import { PDFDocument, PDFName, PDFString, StandardFonts, rgb } from "pdf-lib";

const hex = (h) => rgb(...[1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255));
const NAVY = hex("#0D3B66"), LEMON = hex("#FFD83D"), TEAL = hex("#00A0A8"), BLUE = hex("#1D64A6"), INK = hex("#22303C"), MUTED = hex("#586573"), TINT = hex("#EFF8F8"), LINE = hex("#E4E9EE"), WHITE = rgb(1, 1, 1);
const LEVEL = { strong: hex("#0E8A8F"), test: hex("#D97706"), early: hex("#DC2626") };
const STATUS = { healthy: LEVEL.strong, developing: LEVEL.test, broken: LEVEL.early };
const BANDS = [NAVY, BLUE, hex("#0A757A"), hex("#075457"), LEMON];
const W = 612, H = 792, M = 54;

// The built in fonts cover Western letters only, so anything else (emoji, mostly) is dropped.
const safe = (v) => String(v ?? "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2010-\u2015]/g, "-").replace(/\u2026/g, "...")
  .replace(/\s+/g, " ").replace(/[^\x20-\x7E\xA1-\xFF]/g, "").trim();

export async function buildPdf(d) {
  const doc = await PDFDocument.create();
  doc.setTitle(safe(d.title)); doc.setAuthor("Murchison Consulting Group, LLC");
  const plain = await doc.embedFont(StandardFonts.Helvetica), bold = await doc.embedFont(StandardFonts.HelveticaBold);
  let page = doc.addPage([W, H]), y = H;
  const room = (need) => { if (y - need < 62) { page = doc.addPage([W, H]); y = H - M; } };
  const wrap = (words, font, size, width) => {
    const out = []; let line = "";
    for (let word of safe(words).split(" ")) {
      while (font.widthOfTextAtSize(word, size) > width) {
        let n = word.length; while (n > 1 && font.widthOfTextAtSize(word.slice(0, n), size) > width) n--;
        if (line) { out.push(line); line = ""; }
        out.push(word.slice(0, n)); word = word.slice(n);
      }
      const next = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(next, size) > width) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
    return out;
  };
  const write = (words, { font = plain, size = 11, color = INK, x = M, url = "", back = false, dot = 0, lead = "" } = {}) => {
    const lh = size * 1.42, skip = lead ? bold.widthOfTextAtSize(safe(lead) + " ", size) : 0;
    // A label too long to share its line gets its own.
    if (skip > (W - M - x) * 0.7) { write(lead, { font: bold, size, color: NAVY, x, dot }); return write(words, { font, size, color, x }); }
    let lines = wrap(words, font, size, W - M - x);
    if (lead) {
      const first = wrap(words, font, size, W - M - x - skip)[0] || "";
      lines = [first, ...wrap(safe(words).slice(first.length), font, size, W - M - x)];
    }
    lines.forEach((l, i) => {
      room(lh); y -= lh;
      if (back) { page.drawRectangle({ x: M, y: y - 4, width: W - 2 * M, height: lh, color: TINT }); page.drawRectangle({ x: M, y: y - 4, width: 3, height: lh, color: TEAL }); }
      if (dot && !i) page.drawCircle({ x: x - 10, y: y + size * 0.32, size: dot, ...(dot < 2 ? { borderColor: TEAL, borderWidth: 0.9 } : { color: TEAL }) });
      if (lead && !i) page.drawText(safe(lead), { x, y, size, font: bold, color: NAVY });
      page.drawText(l, { x: i ? x : x + skip, y, size, font, color });
      if (URL.canParse(url) && /^https?:/.test(url)) {
        const ref = doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [x, y - 3, x + font.widthOfTextAtSize(l, size), y + size], Border: [0, 0, 0], A: { Type: "Action", S: "URI", URI: PDFString.of(new URL(url).href) } }));
        const have = page.node.Annots(); if (have) have.push(ref); else page.node.set(PDFName.of("Annots"), doc.context.obj([ref]));
      }
    });
  };

  const middle = (words, font, size, cx, ty, color) => page.drawText(safe(words), { x: cx - font.widthOfTextAtSize(safe(words), size) / 2, y: ty, size, font, color });
  const extras = {
    // The score on a scale, so the number means something at a glance.
    score(r) {
      room(118); y -= 12;
      const wide = W - 2 * M, top = y, share = Math.min(r.total / r.max, 1), x = M + wide * share;
      page.drawText(`${r.total}`, { x: M, y: top - 30, size: 32, font: bold, color: LEVEL[r.level] });
      page.drawText(`of ${r.max}`, { x: M + bold.widthOfTextAtSize(`${r.total}`, 32) + 7, y: top - 30, size: 12, font: plain, color: MUTED });
      page.drawText(safe(r.label), { x: M + 120, y: top - 28, size: 16, font: bold, color: LEVEL[r.level] });
      [["early", 0, 0.5, "Not yet"], ["test", 0.5, 0.7, "Worth testing"], ["strong", 0.7, 1, "Strong start"]].forEach(([k, a, b, words]) => {
        page.drawRectangle({ x: M + wide * a + 1, y: top - 62, width: wide * (b - a) - 2, height: 9, color: LEVEL[k], opacity: k === r.level ? 1 : 0.3 });
        middle(words, plain, 9, M + wide * (a + b) / 2, top - 76, MUTED);
      });
      page.drawSvgPath("M -6 0 L 6 0 L 0 8 Z", { x, y: top - 42, color: NAVY });
      y = top - 84; for (const t of [r.means, r.raise]) { y -= 3; write(t, { x: M + 18, dot: 2.1 }); } y -= 4;
    },
    // One question from a form, with the answer beside it.
    qa([q, a, help]) {
      const left = wrap(q, bold, 10.5, 212), under = wrap(help, plain, 8.5, 212), right = wrap(a, plain, 11, W - M - (M + 236)), tall = Math.max(left.length * 14.5 + under.length * 11.5, right.length * 15.5) + 15;
      room(tall); y -= 7;
      left.forEach((l, i) => page.drawText(l, { x: M, y: y - 10 - i * 14.5, size: 10.5, font: bold, color: NAVY }));
      under.forEach((l, i) => page.drawText(l, { x: M, y: y - 9 - left.length * 14.5 - i * 11.5, size: 8.5, font: plain, color: MUTED }));
      right.forEach((l, i) => page.drawText(l, { x: M + 236, y: y - 10 - i * 15.5, size: 11, font: plain, color: a === "Left blank" ? MUTED : INK }));
      y -= tall - 7;
      page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: LINE });
    },
    marks(rows) {
      const at = [0, 176, 276, 410], wide = [166, 92, 126, W - 2 * M - 410];
      const line = (cells, size, ink) => {
        const cols = cells.slice(0, 4).map((c, i) => wrap(c, i === 3 || ink ? bold : plain, size, wide[i])), tall = Math.max(...cols.map((c) => c.length)) * size * 1.4 + 12;
        room(tall); y -= 6;
        cols.forEach((c, i) => c.forEach((l, n) => page.drawText(l, { x: M + at[i], y: y - size + 1 - n * size * 1.4, size, font: i === 3 || ink ? bold : plain, color: ink || (i === 3 ? STATUS[cells[4]] || MUTED : INK) })));
        y -= tall - 6; page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.7, color: LINE });
      };
      line(["Check", "You", "Mark", "Read"], 10, MUTED); rows.forEach((r) => line(r, 10.5));
    },
    funnel(rows) {
      const tall = 50, wide = 440;
      room(rows.length * (tall + 4) + 20); y -= 12;
      rows.forEach(([name, ask], i) => {
        const a = wide - i * 42, b = a - 42, dark = i === 4 ? NAVY : WHITE;
        page.drawSvgPath(`M ${-a / 2} 0 L ${a / 2} 0 L ${b / 2} ${tall} L ${-b / 2} ${tall} Z`, { x: W / 2, y, color: BANDS[i] });
        middle(name, bold, 13, W / 2, y - 22, dark); middle(ask, plain, 9, W / 2, y - 37, dark);
        y -= tall + 4;
      });
      y -= 6;
    },
  };

  page.drawRectangle({ x: 0, y: H - 120, width: W, height: 120, color: NAVY });
  page.drawRectangle({ x: 0, y: H - 125, width: W, height: 5, color: LEMON });
  if (d.logo) {
    try { const img = await doc.embedPng(d.logo), k = Math.min(90 / img.height, 90 / img.width); page.drawImage(img, { x: W - M - img.width * k, y: H - 60 - img.height * k / 2, width: img.width * k, height: img.height * k }); } catch { /* the page works without it */ }
  }
  page.drawText(safe(d.title).slice(0, 40), { x: M, y: H - 60, size: 21, font: bold, color: WHITE });
  page.drawText(safe(d.sub).slice(0, 80), { x: M, y: H - 82, size: 11, font: plain, color: WHITE });
  y = H - 134;
  for (const s of d.sections) {
    if (s.fresh && y < H - 240) { page = doc.addPage([W, H]); y = H - M; }
    room(110); y -= s.badge ? 26 : 18;
    if (s.badge) {
      page.drawRectangle({ x: M, y: y - 34, width: 38, height: 34, color: NAVY }); middle(s.badge, bold, 15, M + 19, y - 23, LEMON);
      page.drawText(safe(s.title), { x: M + 50, y: y - 16, size: 17, font: bold, color: NAVY }); page.drawText(safe(s.sub), { x: M + 50, y: y - 31, size: 10.5, font: plain, color: MUTED });
      y -= 42;
    } else { write(s.title, { font: bold, size: 16, color: NAVY }); if (s.sub) { write(s.sub, { size: 10.5, color: MUTED }); y -= 4; } y -= 6; }
    page.drawRectangle({ x: M, y, width: 46, height: 3, color: LEMON }); y -= 4;
    for (const [kind, words, url] of s.blocks) {
      if (extras[kind]) { extras[kind](words); continue; }
      const { lead = "", text = words } = words && typeof words === "object" ? words : {};
      if (!safe(text) && !safe(lead)) continue;
      if (kind === "h") { room(48); y -= 9; write(words, { font: bold, size: 11.5, color: NAVY }); }
      else if (kind === "li") { if (!text) room(64); y -= 5; write(text, { x: M + 18, dot: 2.1, lead }); }
      else if (kind === "sub") { y -= 2; write(text, { x: M + 38, size: 10.5, dot: 1.6, lead }); }
      else if (kind === "say") { y -= 6; write(words, { x: M + 14, back: true }); y -= 6; }
      else if (kind === "link") { y -= 2; write(words, { x: M + 18, font: bold, color: BLUE, url }); }
      else { y -= 2; write(text, { lead }); }
    }
  }
  const pages = doc.getPages();
  pages.forEach((p, i) => p.drawText(`\u00A9 ${new Date().getFullYear()} Murchison Consulting Group, LLC. All rights reserved.   www.bookmcg.com   Page ${i + 1} of ${pages.length}`, { x: M, y: 32, size: 8.5, font: plain, color: MUTED }));
  return doc.saveAsBase64();
}
