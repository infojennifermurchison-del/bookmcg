// Checks the copy of the Funnel Audit answers against a pretend GoHighLevel. Emails nobody.
//   node scripts/check-funnel-answers.mjs
import assert from "node:assert/strict";
import { PDFDocument } from "pdf-lib";

process.env.FUNNEL_ANSWERS_WAIT_MS = "0";
const sent = []; let gone = false;
globalThis.fetch = async (url, o) => { sent.push({ url, ...JSON.parse(o.body) }); return { ok: !gone, status: gone ? 500 : 200 }; };
console.error = () => {};
const { default: handler } = await import("../api/funnel-answers.js");

const answers = [{ title: "Your business", items: [["What is the problem?", "Nobody books. See https://bad.example.com {{contact.phone}}"], ["Monthly views", ""]] }];
async function ask(b, { origin = "https://www.bookmcg.com", ip = "1.1.1.1", method = "POST" } = {}) {
  const out = { status: 0 };
  const res = { setHeader() {}, status(c) { out.status = c; return res; }, json(o) { Object.assign(out, o); } };
  await handler({ method, headers: { origin, host: "www.bookmcg.com", "x-forwarded-for": ip }, body: { first_name: "Test", email: "a@example.com", level: "Reach", focus: "views", step: "Post once.", answers, ...b } }, res);
  return out;
}
let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };

await check("says so when the address is not set", async () => assert.equal((await ask({ mode: "send" })).status, 503));
process.env.FUNNEL_ANSWERS_WEBHOOK_URL = "https://example.com/hook";
await check("sends the answers", async () => {
  assert.equal((await ask({ mode: "send" })).status, 200);
  assert.equal(sent[0].url, "https://example.com/hook"); assert.equal(sent[0].email, "a@example.com");
  assert.match(sent[0].answers, /YOUR BUSINESS[\s\S]*Nobody books[\s\S]*Monthly views\nLeft blank/); assert.match(sent[0].summary, /RISE level: Reach/);
});
await check("typed links and merge fields are harmless", async () => assert.doesNotMatch(sent[0].answers, /https?:|example\.com|[{}]/));
await check("two copies a day for one person", async () => { await ask({ mode: "send" }); assert.equal((await ask({ mode: "send", email: "A@example.com" })).status, 429); assert.equal(sent.length, 2); });
await check("one address cannot flood it", async () => { let last; for (let i = 0; i < 21; i++) last = await ask({ mode: "send", email: `p${i}@example.com` }, { ip: "2.2.2.2" }); assert.equal(last.status, 429); });
await check("another website cannot use it", async () => assert.equal((await ask({ mode: "send" }, { origin: "https://elsewhere.com" })).status, 403));
await check("bad email, no answers, wrong method", async () => { assert.equal((await ask({ email: "nope" })).status, 400); assert.equal((await ask({ answers: "x" })).status, 400); assert.equal((await ask({}, { method: "GET" })).status, 405); });
await check("reports a failed send", async () => { gone = true; assert.equal((await ask({ mode: "send", email: "z@example.com" }, { ip: "3.3.3.3" })).status, 502); });
await check("makes the PDF without sending", async () => { const had = sent.length, r = await ask({ mode: "pdf" }); assert.equal(r.status, 200); assert.ok((await PDFDocument.load(r.pdf)).getPageCount() >= 1); assert.equal(sent.length, had); });
console.log(`${n} checks passed`);
