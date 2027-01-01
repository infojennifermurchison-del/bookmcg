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
  getSheets() { return this.sheets; }, getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }, insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; } });
const sandbox = {
  console, SpreadsheetApp: { getActive: () => book("list"), create: () => book(crypto.randomUUID()), openById: (id) => { assert(books[id], "unknown sheet"); return books[id]; }, flush() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => process.env.DASHBOARD_SECRET }) },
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
  assert.equal((await call({ action: "signin", code: A.code.toLowerCase().replace(/ /g, "") }, a)).status, 200);
  assert.equal((await call({ action: "signin", code: B.code }, b)).status, 200);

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
  assert.equal((await call({ action: "signin", code: fresh.code }, a)).status, 200);
  await call({ action: "status", client: A.client, active: false }, coach);
  assert.equal((await call({ action: "load" }, a)).status, 401);
  assert.equal((await call({ action: "load" }, coach)).clients.length, 2);
  console.log("All dashboard checks passed.");
}
