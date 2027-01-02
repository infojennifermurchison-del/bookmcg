// Checks the copy of the Funnel Audit answers against a pretend GoHighLevel. Emails nobody.
//   node scripts/check-funnel-answers.mjs
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";

process.env.FUNNEL_ANSWERS_WAIT_MS = "0";
const sent = []; let gone = false;
globalThis.fetch = async (url, o) => { sent.push({ url, ...JSON.parse(o.body) }); return { ok: !gone, status: gone ? 500 : 200 }; };
console.error = () => {};
const { default: handler } = await import("../api/funnel-answers.js");

const answers = [{ title: "Your business", items: [["What is the problem?", "Nobody books. See https://bad.example.com {{contact.phone}} <b>", "Two sentences is plenty."], ["Monthly views", ""]] }];
async function ask(b, { origin = "https://www.bookmcg.com", ip = "1.1.1.1", method = "POST" } = {}) {
  const out = { status: 0 };
  const res = { setHeader() {}, status(c) { out.status = c; return res; }, json(o) { Object.assign(out, o); } };
  await handler({ method, headers: { origin, host: "www.bookmcg.com", "x-forwarded-for": ip }, body: { first_name: "Test", email: "a@example.com", level: "Reach", focus: "views", step: "Post once.", why: "You had 20 views. Start there.", steps: ["Write it down.", "Post it."], done: "It is posted.", checks: [["Monthly views", "20", "10,000", "Needs work", "broken"]], answers, ...b } }, res);
  return out;
}
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };

await check("says so when the address is not set", async () => assert.equal((await ask({ mode: "send" })).status, 503));
process.env.FUNNEL_ANSWERS_WEBHOOK_URL = "https://example.com/hook";
await check("sends the answers", async () => {
  assert.equal((await ask({ mode: "send" })).status, 200);
  assert.equal(sent[0].url, "https://example.com/hook"); assert.equal(sent[0].email, "a@example.com");
  assert.equal(sent[0].source, "Funnel Audit"); assert.equal(sent[0].call_url, undefined);
  for (const t of ["Your business", "What is the problem?", "Two sentences is plenty.", "Nobody books.", "Left blank", "<li ", "You had 20 views.", "Post it.", "It is posted.", "Needs work"]) assert.ok(sent[0].answers.includes(t), t);
  assert.ok(!sent[0].answers.includes("\n"));
});
await check("typed links and merge fields are harmless", async () => assert.doesNotMatch(sent[0].answers, /https?:|example\.com|[{}]|<b> ?</));
await check("the Small Contract Audit has its own name, button and daily count", async () => {
  assert.equal((await ask({ mode: "send", audit: "contract" })).status, 200);
  const last = sent.pop(); assert.equal(last.source, "Small Contract Audit"); assert.match(last.call_url, /calendar\.app\.google/);
  assert.equal((await ask({ mode: "pdf", audit: "contract" })).file, "Small Contract Audit answers.pdf");
});
await check("every score line arrives, even when the audit grows", async () => {
  const { MARKS } = await import("../contract-audit.js"), count = Math.max(40, Object.keys(MARKS).length);
  const checks = Array.from({ length: count }, (_, i) => [`Score line ${i + 1}.`, "No", "Yes", "Needs work", "broken"]);
  await ask({ mode: "send", audit: "contract", email: "grow@example.com", checks }, { ip: "4.4.4.4" });
  const last = sent.pop(); for (const [t] of checks) assert.ok(last.answers.includes(t), t);
  assert.doesNotMatch(last.call_line + last.call_label, /grant/i);
});
await check("two copies a day for one person", async () => { await ask({ mode: "send" }); assert.equal((await ask({ mode: "send", email: "A@example.com" })).status, 429); assert.equal(sent.length, 2); });
await check("one address cannot flood it", async () => { let last; for (let i = 0; i < 21; i++) last = await ask({ mode: "send", email: `p${i}@example.com` }, { ip: "2.2.2.2" }); assert.equal(last.status, 429); });
await check("another website cannot use it", async () => assert.equal((await ask({ mode: "send" }, { origin: "https://elsewhere.com" })).status, 403));
await check("bad email, no answers, wrong method", async () => { assert.equal((await ask({ email: "nope" })).status, 400); assert.equal((await ask({ answers: "x" })).status, 400); assert.equal((await ask({}, { method: "GET" })).status, 405); });
await check("reports a failed send", async () => { gone = true; assert.equal((await ask({ mode: "send", email: "z@example.com" }, { ip: "3.3.3.3" })).status, 502); });
await check("makes the PDF without sending", async () => { const had = sent.length, r = await ask({ mode: "pdf" }); assert.equal(r.status, 200); assert.ok((await PDFDocument.load(r.pdf)).getPageCount() >= 1); assert.equal(sent.length, had); });
console.log(`${n} checks passed`);
