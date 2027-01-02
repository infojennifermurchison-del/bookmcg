// Runs the Résumé Audit server against a pretend Claude. Costs nothing.
//   node scripts/check-resume-audit.mjs
//   node scripts/check-resume-audit.mjs --serve   also serves the page on port 4173 to click through
import http from "node:http";
import fs from "node:fs";
import zlib from "node:zlib";
import assert from "node:assert/strict";

const REAL = "https://example.org/real", FAKE = "https://example.org/made-up";
const calls = [], leads = [];
let breakNext = "";

// Fills any answer format with believable filler, then plants the traps we want to catch.
function filler(s, key = "") {
  if (s.enum) return s.enum[0];
  if (s.type === "object") return Object.fromEntries(Object.entries(s.properties).map(([k, v]) => [k, filler(v, k)]));
  if (s.type === "array") return [filler(s.items, key), filler(s.items, key), filler(s.items, key)];
  if (s.type === "integer") return 1;
  if (s.type === "boolean") return true;
  return `Sample ${key.replace(/_/g, " ")} — a low-cost, one-on-one thing`;
}
const each = (names, key, item) => names.map((n) => ({ ...filler(item), [key]: n }));
function answer(schema) {
  const out = filler(schema), P = schema.properties;
  if (P.is_resume) out.lines = Array.from({ length: 6 }, (_, i) => ({ original: `Cut drop-outs by ${i + 10}% — year ${i}`, job: "Campus Leader, Key Middle School", skill: "Intervention design", result: i % 2 ? "Fewer students left" : "", ask: i % 2 ? "" : "How many students did this reach?" }));
  if (P.opportunities) {
    out.opportunities.forEach((o, i) => Object.assign(o, { title: `Idea ${i + 1}`, line_ids: [i + 1, 99], roles: ["Nurses", "Astronaut"], fact_ids: ["train64", "made_up"] }));
    out.fading = [{ skill: "Filing", role: "Executive assistants", pair_with: "AI tools" }, { skill: "Care", role: "Nurses", pair_with: "x" }, { skill: "Nope", role: "Astronaut", pair_with: "x" }];
  }
  if (P.links) out.links = [{ opportunity: 2, url: REAL, kind: "price", shows: "Lists a price" }, { opportunity: 2, url: FAKE, kind: "price", shows: "x" }, { opportunity: 2, url: REAL, kind: "price", shows: "again" }];
  if (P.places) out.places = [{ side: "online", name: "Co-op Circle", url: REAL, who: "Owners.", how: "Join free." }, { side: "in_person", name: "Ghost Chamber", url: FAKE, who: "x", how: "x" }];
  if (P.online) {
    const names = ["Retention", "Awareness", "Interest", "Decision", "Conversion"];
    out.online = each(names, "stage", P.online.items); out.in_person = each(names, "stage", P.in_person.items);
    out.week = each(["Friday", "Monday", "Tuesday", "Wednesday", "Thursday"], "day", P.week.items);
  }
  return JSON.stringify(out);
}

const body = (req) => new Promise((ok) => { let s = ""; req.on("data", (d) => (s += d)); req.on("end", () => ok(s ? JSON.parse(s) : {})); });
const claude = http.createServer(async (req, res) => {
  const b = await body(req);
  if (req.url === "/lead") { leads.push(b); return res.end("ok"); }
  calls.push(b);
  const fmt = b.output_config && b.output_config.format;
  const stop = breakNext || "end_turn"; breakNext = "";
  const searching = !!b.tools;
  // The first search turn pauses, the way a long real search does.
  const paused = searching && b.messages.length === 1;
  const blocks = searching && paused
    ? [{ type: "web_search_tool_result", tool_use_id: "srvtoolu_1", content: [{ type: "web_search_result", url: REAL, title: "Real page", encrypted_content: "x", page_age: null }] }]
    : [{ type: "text", text: fmt ? answer(fmt.schema) : "Notes " + REAL }];
  res.writeHead(200, { "content-type": "text/event-stream" });
  const say = (type, d) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...d })}\n\n`);
  say("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "x", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } });
  blocks.forEach((c, index) => {
    say("content_block_start", { index, content_block: c.type === "text" ? { type: "text", text: "" } : c });
    if (c.type === "text") say("content_block_delta", { index, delta: { type: "text_delta", text: c.text } });
    say("content_block_stop", { index });
  });
  say("message_delta", { delta: { stop_reason: paused ? "pause_turn" : stop, stop_sequence: null }, usage: { output_tokens: 1 } });
  say("message_stop", {});
  res.end();
});
await new Promise((ok) => claude.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${claude.address().port}`;
Object.assign(process.env, { ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: base, RESUME_AUDIT_WEBHOOK_URL: base + "/lead", RESUME_AUDIT_HOURLY_LIMIT: "200", NO_PROXY: "127.0.0.1", no_proxy: "127.0.0.1" });
const { default: handler, docxText, basePoints, demandPoints, rate } = await import("../api/resume-audit.js");

const TYPES = { ".html": "text/html", ".css": "text/css", ".webp": "image/webp", ".js": "text/javascript", ".svg": "image/svg+xml" };
const root = new URL("../", import.meta.url);
const site = http.createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname;
  if (path === "/api/resume-audit") {
    req.body = await body(req);
    res.status = (c) => { res.statusCode = c; return res; };
    res.json = (o) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(o)); };
    return handler(req, res);
  }
  let f = path === "/" ? "/index.html" : path;
  if (!/\.\w+$/.test(f)) f += ".html";
  try { const d = fs.readFileSync(new URL("." + f, root)); res.setHeader("Content-Type", TYPES[f.match(/\.\w+$/)[0]] || "application/octet-stream"); res.end(d); } catch { res.statusCode = 404; res.end(); }
});
const serve = process.argv.includes("--serve");
await new Promise((ok) => site.listen(serve ? 4173 : 0, "127.0.0.1", ok));
const host = `127.0.0.1:${site.address().port}`;
const errorLog = console.error; console.error = () => {};
async function post(b, headers = {}) {
  const r = await fetch(`http://${host}/api/resume-audit`, { method: "POST", headers: { "Content-Type": "application/json", Origin: `http://${host}`, ...headers }, body: JSON.stringify(b) });
  return { status: r.status, ...JSON.parse(await r.text()) };
}

let n = 0;
const check = async (name, fn) => { await fn(); n++; console.log("ok  " + name); };
const lead = { name: "Test", email: "test@example.com", training: true };
const intake = { city: "Cypress", state: "TX", hours: "3 to 5", money: "Under $100", goal: 3000 };
const RESUME = "Campus Leader at Key Middle School. Led a team of 75 and cut dropouts by 86 percent over two school years.";

await check("another website cannot use the tool", async () => assert.equal((await post({ mode: "extract", text: RESUME }, { Origin: "https://elsewhere.com" })).status, 403));
await check("the honeypot stops bots", async () => assert.equal((await post({ mode: "extract", text: RESUME, website: "x" })).status, 400));
await check("no email, no opportunities", async () => assert.equal((await post({ mode: "recommend" })).status, 400));
await check("unknown modes are refused", async () => assert.equal((await post({ mode: "constructor" })).status, 400));
assert.equal(calls.length, 0, "refused requests must never reach Claude");

let lines, rec;
await check("résumé words stay exactly as written", async () => {
  const r = await post({ mode: "extract", text: RESUME });
  assert.equal(r.ok, true, r.error); assert.equal(r.result.lines[0].original, "Cut drop-outs by 10% — year 0");
  assert.ok(!/[-—]/.test(r.result.questions.join())); lines = r.result.lines;
});
await check("a PDF goes as a document", async () => {
  await post({ mode: "extract", file: { type: "pdf", data: Buffer.from("%PDF-1.4 hi").toString("base64") } });
  assert.equal(calls.at(-1).messages[0].content[0].type, "document");
});
await check("a pretend PDF is refused", async () => assert.match((await post({ mode: "extract", file: { type: "pdf", data: "aGk=" } })).error, /PDF or a Word file/));
function zip(name, words, method) {
  const nm = Buffer.from(name), d = method ? zlib.deflateRawSync(words) : Buffer.from(words);
  const a = Buffer.alloc(30); a.writeUInt32LE(0x04034b50); a.writeUInt16LE(nm.length, 26);
  const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(method, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(nm.length, 28);
  const e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(1, 10); e.writeUInt32LE(30 + nm.length + d.length, 16);
  return Buffer.concat([a, nm, d, c, nm, e]);
}
await check("Word files are read", () => assert.equal(docxText(zip("word/document.xml", "<w:p><w:t>Led R&amp;D</w:t></w:p><w:p><w:t>Two</w:t></w:p>", 8)), "Led R&D\nTwo"));
await check("a broken Word file says so", async () => assert.match((await post({ mode: "extract", file: { type: "docx", data: "aGVsbG8gaGVsbG8gaGVsbG8gaGVsbG8gaGVsbG8=" } })).error, /could not read that Word file/));

const rated = () => lines.map((l, i) => ({ ...l, confidence: 5 - (i % 3), enjoy: "yes" }));
await check("made up facts, jobs, and lines are dropped", async () => {
  const r = await post({ mode: "recommend", lines: rated(), intake, lead });
  assert.equal(r.ok, true, r.error); rec = r.result;
  const o = rec.opportunities[0];
  assert.deepEqual(o.roles, [{ name: "Nurses", change: 33 }]);
  assert.deepEqual(o.facts.map((f) => f.page), ["7"]); assert.equal(o.proof.length, 1);
  assert.equal(rec.fading.length, 1); assert.ok(rec.fading[0].change < 0);
});
await check("no dashes in what Claude writes", () => assert.ok(!/[-–—]/.test(rec.opportunities.map((o) => o.problem + o.how + o.first_offer).join())));
await check("Claude never gets their email", () => assert.ok(!JSON.stringify(calls).includes(lead.email)));
await check("too few confident lines is explained", async () => assert.match((await post({ mode: "recommend", lines: rated().slice(0, 2), intake, lead })).error, /at least three lines/));
let ranked;
await check("only links the search returned are shown, and they count once", async () => {
  const r = await post({ mode: "demand", opportunities: rec.opportunities, intake, lead });
  assert.equal(r.ok, true, r.error);
  const c = Object.fromEntries(r.result.checked.map((x) => [x.id, x]));
  assert.deepEqual([1, 2, 3].map((id) => c[id].links.length), [0, 1, 0]); assert.equal(c[2].points.demand - c[1].points.demand, 5);
  assert.equal(r.result.checked[0].id, 2); ranked = r.result.checked;
});
await check("the results go to GoHighLevel once, with the full copy", () => {
  assert.equal(leads.length, 1);
  assert.equal(leads[0].email, lead.email); assert.equal(leads[0].idea, "Idea 2"); assert.equal(leads[0].score, `${ranked[0].rating.total} of 100`); assert.match(leads[0].results, /\d+ of 100\. /); assert.ok((leads[0].results.match(/<li/g) || []).length > 30); assert.ok(!/[{}\n]/.test(leads[0].results)); assert.ok(!/undefined|\[object/.test(leads[0].results));
});
const isPdf = (r, name) => { assert.equal(r.ok, true, r.error); const d = Buffer.from(r.result.pdf, "base64"); assert.equal(d.subarray(0, 5).toString(), "%PDF-"); if (process.env.KEEP) fs.writeFileSync(`${process.env.KEEP}/${name}.pdf`, d); };
await check("the results download as a PDF", async () => isPdf(await post({ mode: "pdf", opportunities: rec.opportunities.map((o) => ({ ...o, ...ranked.find((c) => c.id === o.id) })), lead }), "results"));
await check("a paused search picks up where it left off", () => { const s = calls.filter((c) => c.tools).at(-1); assert.equal(s.messages.length, 2); assert.equal(s.messages[1].role, "assistant"); });
let found;
await check("made up places are dropped and real names keep their hyphen", async () => {
  const r = await post({ mode: "places", opportunity: rec.opportunities[0], intake, lead });
  found = r.result.places; assert.deepEqual(found.map((p) => p.name), ["Co-op Circle"]);
});
await check("the plan is complete and in order", async () => {
  const r = await post({ mode: "plan", opportunity: rec.opportunities[0], places: found, lines: rated(), intake, lead });
  assert.equal(r.ok, true, r.error);
  for (const k of ["online", "in_person"]) assert.deepEqual(r.result[k].map((s) => s.stage), ["Awareness", "Interest", "Decision", "Conversion", "Retention"]);
  assert.equal(r.result.week[0].day, "Monday");
  assert.equal(r.result.funnel.length, 5); for (const f of r.result.funnel) assert.ok(f.question && f.facts.every((x) => x.page));
  assert.equal(leads.length, 2); assert.equal(leads[1].kind, "plan"); assert.match(leads[1].results, /P6 Pipeline/); assert.ok(!/undefined|\[object/.test(leads[1].results));
  isPdf(await post({ mode: "pdf", opportunity: rec.opportunities[0], plan: r.result, places: found, lead }), "plan");
});
await check("a cut off answer is an error, not half a plan", async () => {
  breakNext = "max_tokens"; const r = await post({ mode: "extract", text: RESUME });
  assert.equal(r.ok, false); assert.match(r.error, /saved/);
});
await check("a failed start tells Jennifer once, and a fixable one does not", async () => {
  assert.equal(leads.length, 2);
  for (const retry of [false, true]) { breakNext = "max_tokens"; assert.equal((await post({ mode: "recommend", lines: rated(), intake, lead, retry })).ok, false); }
  assert.equal(leads.length, 3); assert.equal(leads[2].kind, "stuck"); assert.deepEqual(leads.map((l) => l.tag), ["resume audit", "resume audit plan", "resume audit stuck"]);
});
await check("the score key reads the same with and without the search", () => {
  const at = (proof, demand) => rate({ proof, ...(demand != null && { demand }), report: 0, access: 0, fit: 0, ease: 0 }).level;
  assert.deepEqual([at(70, 0), at(69, 0), at(50, 0), at(49, 0)], ["strong", "test", "test", "early"]);
  assert.deepEqual([at(53), at(52), at(38), at(37)], ["strong", "test", "test", "early"]);
});
await check("the score adds up to 100 at best and stays low with no proof", () => {
  const o = { line_ids: [1], roles: [{ change: 33 }], facts: [1, 2, 3], access: "know_buyers", ease: "now" };
  const best = basePoints(o, [{ id: 1, original: "Cut costs 20%", result: "", confidence: 5, enjoy: "yes" }]);
  assert.equal(Object.values(best).reduce((a, b) => a + b) + demandPoints("paid", 9), 100);
  const low = basePoints(o, [{ id: 1, original: "Helped out in 2019", result: "", confidence: 5, enjoy: "yes" }]);
  assert.equal(low.proof, 5); // a year is not a result
});
await check("the hourly limit holds", async () => {
  let last; for (let i = 0; i < 201; i++) last = await post({ mode: "extract", text: "x" }, { "X-Forwarded-For": "9.9.9.9" });
  assert.equal(last.status, 429);
});
console.error = errorLog;
console.log(`\n${n} checks passed`);
if (serve) console.log(`Open http://${host}/resume-audit`); else process.exit(0);
