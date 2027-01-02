// Checks how the Small Contract Audit grades people. Sends nothing.
//   node scripts/check-contract-audit.mjs
import assert from "node:assert/strict";
import { SECTIONS, LEVELS, runAudit, limits } from "../contract-audit.js";

const strong = { problem: "I need more buyers in my area.", felt: "EXPAND", offer: "x", buyers: ["city"], size: "50", state: "tx", vendor: "yes", naics: "yes", statereg: "yes", standing: "yes", papers: ["w9", "coi", "refs", "prices"], cash: "yes", time: "yes", cap: "yes", contacts: 12, intel: "yes", find: "yes",
  quotes: 6, wins: 3, everwon: "yes", totalsubs: 20, lastsub: "yes", lastread: "yes", speed: "yes", follow: "yes", template: "yes", calendar: "yes", repeat: 3, share: "yes", next: "yes" };
const at = (o) => { const r = runAudit({ ...strong, ...o }); return `${r.level} ${r.key}`; };
let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok  " + name); };

check("each person lands on the right level and the right first step", () => {
  const cases = [
    [{}, "EXPAND grow"], [{ next: "no" }, "EXPAND next"], [{ share: "no" }, "EXPAND share"],
    [{ vendor: "no" }, "FOUNDATION vendor"], [{ papers: ["none"] }, "FOUNDATION papers"], [{ cash: "no" }, "FOUNDATION cash"],
    [{ cash: "part" }, "EXPAND cash"], // one soft spot does not hold a person back
    [{ cap: "no", quotes: 0, wins: 0 }, "REACH cap"], [{ contacts: 0, wins: 0 }, "REACH contacts"], [{ contacts: null, wins: 1 }, "REACH contacts"],
    [{ cap: "no", contacts: 0 }, "EXPAND cap"], // already winning, so nobody is sent back to getting known
    [{ quotes: 0, wins: 0, speed: "never", follow: "never" }, "IMPACT quotes"], [{ quotes: 10, wins: 1 }, "IMPACT wins"], [{ wins: null }, "IMPACT wins"], [{ follow: "no" }, "IMPACT follow"], [{ speed: "no" }, "IMPACT speed"],
    [{ template: "no" }, "SCALE template"], [{ calendar: "no" }, "SCALE calendar"], [{ repeat: 0 }, "SCALE repeat"],
  ];
  for (const [o, want] of cases) assert.equal(at(o), want, JSON.stringify(o));
});
check("somebody brand new starts at Foundation", () => assert.equal(at({ vendor: "no", papers: ["none"], cash: "no", cap: "no", contacts: 0, intel: "no", quotes: 0, wins: 0, speed: "never", follow: "never", template: "no", calendar: "no", repeat: 0, share: "never", next: "no" }), "FOUNDATION vendor"));
check("a quote or two is too soon to grade", () => { const r = runAudit({ ...strong, quotes: 2, wins: 0 }); assert.equal(r.checks.find((c) => c.key === "wins").status, "developing"); });
check("every possible answer gives a full result with no dashes in our words", () => {
  const asks = SECTIONS.flatMap((s) => s.ask), seen = new Set();
  let seed = 7; const roll = (k) => (seed = (seed * 48271) % 2147483647) % k;
  for (let i = 0; i < 20000; i++) {
    const d = Object.fromEntries(asks.map((q) => [q.id, q.type === "text" ? "words" : q.type === "number" ? [null, 0, 1, 3, 12][roll(5)] : q.type === "many" ? (roll(3) ? q.options.filter(() => roll(2)).map(([k]) => k) : []) : q.options[roll(q.options.length)][0]]));
    if (d.wins > d.quotes) d.wins = d.quotes;
    const r = runAudit(d); seen.add(r.key);
    assert.ok(LEVELS[r.level] && r.focus && r.why && r.step && r.steps.length === 3 && r.done && r.read);
    const said = JSON.stringify([r.focus, r.why, r.step, r.steps, r.done, r.read, r.checks, limits(d).map((l) => l.slice(0, 2))]);
    assert.ok(!/undefined|NaN|null|[-–—]/.test(said), said);
  }
  assert.ok(seen.size >= 15, [...seen].join());
  assert.ok(!/[-–—]/.test(JSON.stringify(SECTIONS)));
});
check("no federal registration anywhere", () => assert.ok(!/sam\.gov|\bUEI\b|federal/i.test(JSON.stringify(SECTIONS))));
console.log(`${n} checks passed`);
