// node scripts/check-dashboard.mjs          runs the real API and the real Apps Script against a pretend Google Sheets
// node scripts/check-dashboard.mjs --serve  the same, on http://localhost:4173/dashboard, for trying it by hand
import fs from "node:fs";
import http from "node:http";
import vm from "node:vm";
import crypto from "node:crypto";
import assert from "node:assert/strict";

process.env.DASHBOARD_SECRET = "test-secret-only-for-this-check";
process.env.DASHBOARD_COACH_CODE = "COACH TEST CODE";
process.env.DASHBOARD_SCRIPT_URL = "https://script.test/exec";

/* ---- a small pretend Google Sheets ---- */
const books = {};
let formulas = 0;
class Sheet {
  constructor(name) { this.name = name; this.g = []; }
  getName() { return this.name; } setName(n) { this.name = n; return this; }
  getLastRow() { for (let i = this.g.length; i > 0; i--) if ((this.g[i - 1] || []).some((v) => v !== "" && v != null)) return i; return 0; }
  setFrozenRows() {} setColumnWidth() {}
  getRange(r, c, h = 1, w = 1) {
    const s = this, self = new Proxy({
      getValues: () => Array.from({ length: h }, (_, i) => Array.from({ length: w }, (_, j) => s.g[r - 1 + i]?.[c - 1 + j] ?? "")),
      setValues: (v) => {
        assert.equal(v.length, h); v.forEach((row, i) => { assert.equal(row.length, w); row.forEach((x, j) => {
          if (typeof x === "string" && x[0] === "'") x = x.slice(1); else if (typeof x === "string" && (/^[=+@-]/.test(x) || (x.trim() && !isNaN(x)) || /^[a-f0-9]{16,}$/.test(x))) formulas++;
          (s.g[r - 1 + i] ??= [])[c - 1 + j] = x; }); }); return self;
      },
      setValue: (x) => self.setValues([[x]]),
      clearContent: () => self.setValues(Array.from({ length: h }, () => Array(w).fill(""))),
    }, { get: (t, k) => t[k] || (() => self) });
    return self;
  }
}
const book = (id) => (books[id] ??= { sheets: [new Sheet("Sheet1")], getId: () => id, getUrl: () => "https://sheets.test/" + id, getSpreadsheetTimeZone: () => "America/Chicago",
  getSheets() { return this.sheets; }, getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }, deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }, insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; } });
let cache = {};
const sandbox = {
  console, SpreadsheetApp: { getActive: () => book("list"), create: () => book(crypto.randomUUID()), openById: (id) => { assert(books[id], "unknown sheet"); return books[id]; }, flush() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => process.env.DASHBOARD_SECRET }) },
  CacheService: { getScriptCache: () => ({ get: (k) => cache[k] ?? null, put: (k, v) => { cache[k] = v; } }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  ContentService: { createTextOutput: (t) => ({ setMimeType: () => t }), MimeType: {} },
  Utilities: { getUuid: () => crypto.randomUUID(), formatDate: (d) => d.toISOString().slice(0, 10), parseDate: (s) => new sandbox.Date(s.replace(" ", "T") + ":00Z") },
};
vm.createContext(sandbox);
sandbox.Date = vm.runInContext("Date", sandbox);
vm.runInContext(fs.readFileSync(new URL("../api/_dashboard/Code.gs", import.meta.url), "utf8"), sandbox);
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, o) => String(url).startsWith("https://script.test") ? { json: async () => JSON.parse(sandbox.doPost({ postData: { contents: o.body } })) } : realFetch(url, o);

const { default: handler, cleanPlan } = await import("../api/dashboard.js");
async function call(body, jar = {}) {
  const out = { status: 0, headers: {} };
  const res = { setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; }, status(s) { out.status = s; return this; }, json(j) { out.body = JSON.parse(JSON.stringify(j)); return this; } };
  await handler({ method: "POST", headers: { cookie: jar.cookie || "" }, body }, res);
  const c = out.headers["set-cookie"]; if (c) jar.cookie = c.split(";")[0];
  return { ...out.body, status: out.status };
}

const coach = {}, a = {}, b = {};
assert.equal((await call({ action: "signin", code: "coach test code" }, coach)).status, 200);
const A = await call({ action: "add", name: "Client A", biz: "=IMPORTXML(1)" }, coach), B = await call({ action: "add", name: "Client B" }, coach);
assert.match(A.code, /^[A-Z2-9]{4} [A-Z2-9]{4} [A-Z2-9]{4}$/);
if (process.argv.includes("--serve")) {
  const sample = JSON.parse(fs.readFileSync(new URL("../dashboard-sample.json", import.meta.url), "utf8"));
  console.log(JSON.stringify({ coach: process.env.DASHBOARD_COACH_CODE, clientA: A.code, sample: sample.clients.length }));
  http.createServer((q, s) => {
    if (q.url.startsWith("/api/dashboard")) { let t = ""; q.on("data", (d) => (t += d)).on("end", () => { s.status = (n) => { s.statusCode = n; return s; }; s.json = (j) => s.setHeader("Content-Type", "application/json") && s.end(JSON.stringify(j)) || s.end(JSON.stringify(j)); q.body = JSON.parse(t || "{}"); const set = s.setHeader.bind(s); s.setHeader = (k, v) => { set(k, k === "Set-Cookie" ? v.replace("Secure; ", "") : v); return s; }; handler(q, s); }); return; }
    const p = q.url.split(/[?#]/)[0], f = new URL(".." + (p === "/dashboard" ? "/dashboard.html" : p), import.meta.url);
    try { const d = fs.readFileSync(f); s.setHeader("Content-Type", p.endsWith("json") ? "application/json" : p.endsWith("png") ? "image/png" : "text/html"); s.end(d); } catch { s.statusCode = 404; s.end(); }
  }).listen(4173);
} else {
  // signing in
  assert.equal((await call({ action: "load" })).status, 401);
  assert.equal((await call({ action: "signin", code: "ABCD EFGH JKLM" }, {})).status, 401);
  assert.equal((await call({ action: "signin", code: "" }, {})).status, 401);
  const clientRow = (i) => book("list").getSheetByName("Clients").g[i], PW = "blue kettle 42 porch", login = (email, password, jar = {}) => call({ action: "signin", email, password }, jar);
  const started = async (code, email, jar, password = PW) => { const s = await call({ action: "signin", code }, jar); assert.equal(s.setup, true); return call({ action: "password", email, password }, jar); };

  // a temporary code opens only the page where the client picks a password
  assert.equal((await call({ action: "signin", code: A.code.toLowerCase().replace(/ /g, "") }, a)).setup, true);
  const held = { ...a };
  assert.deepEqual(await call({ action: "load" }, a), { ok: true, role: "setup", status: 200 });
  for (const action of ["save", "remove", "plan", "list", "add", "code", "status"]) assert.equal((await call({ action, client: A.client }, a)).status, 403, action);
  for (const [email, pw] of [["nope", PW], ["a@x.com", "short"], ["a@x.com", "aaaaaaaaaaaa"], ["a@x.com", "Password2027"], ["a@x.com", "1234567890"], ["tashag@x.com", "tashag is great"]]) assert.equal((await call({ action: "password", email, password: pw }, a)).status, 400, pw);
  assert.equal((await call({ action: "password", email: " Tasha@Example.com ", password: PW }, a)).status, 200);
  assert.equal((await call({ action: "load" }, a)).client.name, "Client A");
  // the code is spent, and a second device holding it cannot pick another password
  assert.equal((await call({ action: "signin", code: A.code }, {})).status, 401);
  assert.equal((await call({ action: "password", email: "thief@x.com", password: PW }, held)).status, 401);
  // the password is never kept in a form anyone can read
  assert(!JSON.stringify(books).includes(PW)); assert.match(String(clientRow(1)[10]), /^s1\./);
  // two clients may pick the same password, but not the same email
  await call({ action: "signin", code: B.code }, b);
  assert.equal((await call({ action: "password", email: "tasha@example.com", password: PW }, b)).status, 400);
  assert.equal((await call({ action: "password", email: "b@example.com", password: PW }, b)).status, 200);
  assert.notEqual(clientRow(1)[10], clientRow(2)[10]);
  const a2 = {}; assert.equal((await login("TASHA@example.com", PW, a2)).status, 200); assert.equal((await call({ action: "load" }, a2)).client.name, "Client A");
  assert.equal((await login("b@example.com", "wrong one here")).status, 401); assert.equal((await login("who@example.com", PW)).status, 401); assert.equal((await login("", "")).status, 401);
  // the coach code still opens everything after clients pick their own
  const again = {}; assert.equal((await call({ action: "signin", code: "coach-test-code" }, again)).status, 200);
  assert.equal((await call({ action: "load", client: A.client }, again)).client.name, "Client A"); assert.equal((await call({ action: "load" }, again)).clients[0].own, true);
  // five wrong tries lock that client for 15 minutes, right password or not, and nobody else
  await login("b@example.com", PW); for (let i = 0; i < 5; i++) assert.equal((await login("b@example.com", "wrong one here")).status, 401);
  assert.equal((await login("b@example.com", PW)).status, 429); assert.equal((await login("tasha@example.com", PW)).status, 200);
  clientRow(2)[12] = new sandbox.Date(Date.now() - 1000); assert.equal((await login("b@example.com", PW)).status, 200);
  // one place can only try so many times
  cache = {}; let slow = 0; for (let i = 0; i < 31; i++) slow = JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: "signin", code: "x", place: "p", key: process.env.DASHBOARD_SECRET }) } })).slow; assert.equal(slow, true); cache = {};

  // everything saved comes back the same, and nothing typed becomes a formula
  const sale = { id: "sale000001", kind: "person", name: "=HYPERLINK(\"x\")", type: "Could buy", source: "+Referral", first: "2027-01-04", offered: null, bought: "2027-01-19", item: "1/2 day", qty: 2, amount: 300.5, repeat: false, closed: false, note: null };
  assert.equal((await call({ action: "save", entry: { ...sale, extra: "no", client: B.client } }, a)).status, 200);
  const todo = { id: "todo000001", kind: "todo", text: "Call", met: "2027-01-05", due: "2027-01-12", doing: null, done: true, doneOn: "2027-01-08" };
  await call({ action: "save", entry: todo }, a);
  const plan = cleanPlan(JSON.parse(fs.readFileSync(new URL("../dashboard-sample.json", import.meta.url), "utf8")).clients[0].plan);
  await call({ action: "plan", plan }, a);
  let mine = await call({ action: "load" }, a);
  assert.deepEqual(mine.entries, [sale, todo]); assert.deepEqual(mine.client.plan, plan); assert.equal(mine.client.biz, "=IMPORTXML(1)"); assert.equal(formulas, 0);
  await call({ action: "save", entry: { ...sale, amount: 400 } }, a);
  mine = await call({ action: "load" }, a); assert.equal(mine.entries.length, 2); assert.equal(mine.entries[0].amount, 400);

  // one client never reaches another, whatever the request says
  for (const action of ["load", "save", "remove", "plan"]) await call({ action, client: A.client, role: "coach", id: "sale000001", entry: { ...sale, id: "intruder01" }, plan: {} }, b);
  mine = await call({ action: "load" }, a); assert.equal(mine.entries.length, 2); assert.deepEqual(mine.client.plan, plan);
  assert.deepEqual((await call({ action: "load", client: A.client }, b)).entries.map((e) => e.id), ["intruder01"]);
  for (const action of ["list", "add", "code", "status"]) assert.notEqual((await call({ action, client: B.client, name: "x" }, a)).status, 200, action);
  const forged = { cookie: a.cookie.replace("=client.", "=coach.") }; assert.equal((await call({ action: "load" }, forged)).status, 401);
  assert.equal((await call({ action: "load" }, { cookie: a.cookie.replace(A.client, B.client) })).status, 401);
  assert.equal(JSON.parse(sandbox.doPost({ postData: { contents: JSON.stringify({ action: "list", key: "wrong" }) } })).ok, false);

  // bad entries are refused
  for (const e of [null, { kind: "constructor", id: "abcdefgh1" }, { kind: "person", id: "x" }]) assert.equal((await call({ action: "save", entry: e }, a)).status, 400);

  // a row added by hand in the sheet shows up and gets an ID
  const sheetA = Object.values(books).find((x) => x.getSheetByName("Expenses")?.getLastRow() === 1 && x.getSheetByName("People and sales").getLastRow() === 3 - 1);
  sheetA.getSheetByName("Expenses").g.push(["Flyers", 40, new sandbox.Date("2027-01-09T12:00:00Z"), "Marketing"]);
  const e1 = (await call({ action: "load" }, a)).entries.find((e) => e.kind === "expense"), e2 = (await call({ action: "load" }, a)).entries.find((e) => e.kind === "expense");
  assert.equal(e1.date, "2027-01-09"); assert.equal(e1.id, e2.id);
  await call({ action: "remove", id: e1.id }, a); assert.equal((await call({ action: "load" }, a)).entries.length, 2);

  // a new code, or closing access, shuts out the old sign in at once
  const fresh = await call({ action: "code", client: A.client }, coach);
  assert.equal((await call({ action: "load" }, a)).status, 401);
  assert.equal((await call({ action: "signin", code: A.code }, {})).status, 401);
  assert.equal((await login("tasha@example.com", PW)).status, 401);
  clientRow(1)[8] = new sandbox.Date(Date.now() - 1000); assert.match((await call({ action: "signin", code: fresh.code }, {})).error, /ran out/);
  clientRow(1)[8] = new sandbox.Date(Date.now() + 1e6);
  assert.equal((await started(fresh.code, "tasha@example.com", a, "a whole new phrase")).status, 200);
  assert.equal((await call({ action: "load" }, a)).entries.length, 2);
  await call({ action: "status", client: A.client, active: false }, coach);
  assert.equal((await call({ action: "load" }, a)).status, 401); assert.equal((await login("tasha@example.com", "a whole new phrase")).status, 401);
  assert.equal((await call({ action: "load" }, coach)).clients.length, 2);

  // a leadership client gets only the small version, and neither kind of client can save into the other kind
  const P = await call({ action: "add", name: "Leader P", leader: true }, coach), p = {}; cache = {};
  assert.equal((await started(P.code, "p@example.com", p)).status, 200);
  const walk = { id: "walk000001", kind: "walk", date: "2027-01-05", meet: "2027-01-06", walked: 6, claim: 3, evid: 2, model: 0, act: "=One question" };
  assert.equal((await call({ action: "save", entry: walk }, p)).status, 200); await call({ action: "save", entry: { ...todo, id: "todo000009" } }, p);
  const lead = await call({ action: "load" }, p); assert.equal(lead.client.leader, true); assert.deepEqual(lead.entries[0], walk); assert.equal(lead.entries.length, 2);
  for (const action of ["save", "plan"]) assert.equal((await call({ action, entry: sale, plan }, p)).status, 502);
  const leadBook = Object.values(books).find((x) => x.getSheetByName("Classroom walks")); assert.deepEqual(leadBook.sheets.map((x) => x.name), ["Classroom walks", "Promises", "Teacher trainings", "Meetings"]);
  const tr = { id: "train00001", kind: "training", date: "2027-01-20", change: "Students draw a model" };
  assert.equal((await call({ action: "save", entry: tr }, p)).status, 200); assert.deepEqual((await call({ action: "load" }, p)).entries.find((e) => e.kind === "training"), tr); assert.equal((await call({ action: "save", entry: tr }, b)).status, 502);
  // a date typed into the sheet by another tool can lose its date format and arrive as a bare day number
  const ps = leadBook.getSheetByName("Promises"), keep = ps.g[1][2]; ps.g[1][2] = 46393; assert.equal((await call({ action: "load" }, p)).entries.find((e) => e.kind === "todo").due, "2027-01-06"); ps.g[1][2] = keep;
  await login("b@example.com", PW, b); const before = Object.values(books).find((x) => x.getSheetByName("Checks")).sheets.map((x) => x.name);
  assert.equal((await call({ action: "save", entry: walk }, b)).status, 502); assert.equal((await call({ action: "load" }, b)).client.leader, false);
  assert.deepEqual(before, ["Plan", "People and sales", "Expenses", "Promises", "Checks"]); assert.equal(Object.values(books).filter((x) => x.getSheetByName("Classroom walks")).length, 1);
  book("list").getSheetByName("Clients").g.splice(3); assert.equal(formulas, 0);

  // a list made before passwords gets the new columns, and its codes keep working for 14 days
  const g = book("list").getSheetByName("Clients").g; g.forEach((r) => { r.length = 8; }); const key = crypto.createHmac("sha256", process.env.DASHBOARD_SECRET + "|code").update("ABCDEFGHJKMN").digest("base64url"); g[2][7] = key;
  assert.equal((await started("ABCD EFGH JKMN", "b@example.com", {})).status, 200); assert.equal(g[0][12], "Locked until"); assert(g[1][8] instanceof sandbox.Date);
  console.log("All dashboard checks passed.");
}
