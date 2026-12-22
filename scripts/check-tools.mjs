// Runs the build() rules of the ten kit tools with made up answers.
//   node scripts/check-tools.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
const DIR = new URL("../api/_rise/", import.meta.url), read = (f) => fs.readFileSync(new URL(f, DIR), "utf8");
const win = {};
new Function("window", "document", "localStorage", read("kit.js"))(win, {}, {});
const helpers = win.RISE;
function load(page) {
  const src = read(page + ".html").match(/<script>\n([\s\S]*?)<\/script>/)[1];
  let cfg; new Function("RISE", src)({ ...helpers, tool: (t) => { cfg = t; } });
  return cfg;
}
const flat = (r) => JSON.stringify(r);
let n = 0;
const check = (name, fn) => { fn(); n++; console.log("ok  " + name); };

const profit = load("profit").build, P = (rev, cogs, ops, pay) => profit({ period: "", rev, cogs, ops, pay }).sections[0].title;
check("profit: good gross margin cannot hide a loss", () => assert.equal(P(10000, 4000, 8000, 0), "The business is losing money"));
check("profit: selling below cost", () => assert.equal(P(1000, 1200, 0, 0), "Every sale is losing money"));
check("profit: bills paid, owner not covered", () => assert.equal(P(10000, 2000, 5000, 4000), "The business cannot cover your pay yet"));
check("profit: levels", () => assert.deepEqual([P(100, 50, 50, 0), P(100, 50, 46, 0), P(100, 50, 45, 0), P(100, 50, 40, 0), P(100, 50, 30, 0)], ["You broke even", "Thin", "Getting there", "Healthy", "Strong"]));
check("profit: break even sales", () => assert.match(flat(profit({ period: "", rev: 10000, cogs: 5000, ops: 5000, pay: 1000 })), /about \$12,000 in sales/));

const price = load("product-price").build, base = { name: "", mat: 8, rate: 20, uph: 4, over: null, ship: 9, fee: 3, flat: 0, mkt: 0, margin: 40, now: null, batch: null, disc: null };
check("product: 22 in cost at 40 percent is 38.60", () => assert.match(flat(price(base)), /"\$38\.60"/));
check("product: impossible margin is refused", () => assert.ok(price({ ...base, margin: 95, mkt: 5 }).error));
check("product: flat fee is covered", () => assert.match(flat(price({ ...base, flat: 0.3 })), /"\$39\.13"/));
check("product: a price under cost says so", () => assert.match(flat(price({ ...base, now: 20 })), /you lose \$2\.60/));
check("product: store price under cost says so", () => assert.match(flat(price({ ...base, disc: 80 })), /You lose \$5\.28/));

const service = load("service-price").build, S = { goal: 7500, costs: 0, tax: 25, last: null, comm: "47", share: 70, hours: 10, len: "60", prep: 0, per: "2", months: 6, want: 20, ramp: 12, buy: 5, lead: 10, churn: 0 };
check("service: program price is the monthly price times the months", () => { const t = flat(service(S)); assert.match(t, /\$150 a month/); assert.match(t, /\$900 for the full 6 month/); assert.match(t, /149 members/); });
check("service: programs that end are refilled", () => assert.match(flat(service(S)), /73 leads/)); // (149/12 + 20/6) / 5% * 12/52 = 72.6
check("service: no community puts it all on clients", () => assert.match(flat(service({ ...S, comm: "0" })), /\$500 a month/));
check("service: too few hours is refused", () => assert.equal(service({ ...S, hours: 0.5, per: "4" }).field, "hours"));
check("service: more clients than room is refused", () => assert.equal(service({ ...S, want: 40 }).field, "want"));
check("service: typed price", () => { assert.match(flat(service({ ...S, comm: "$37/month" })), /at \$37 a month/); assert.equal(service({ ...S, comm: "cheap" }).field, "comm"); });

const quote = load("quote").build, Q = { biz: "B", contact: "c", client: "d", job: "", date: "2026-12-22", good: 14, tax: 8.25, dep: 50, incl: "", terms: "", yes: "", items: [{ name: "x", unit: "hour", price: 49.99, qty: 3 }, { name: "y", unit: "flat", price: 100, qty: 9 }] };
check("quote: cents, tax, deposit, dates", () => { const t = flat(quote(Q)); for (const x of ["$149.97", "$249.97", "$20.62", "$270.59", "$135.30", "$135.29", "January 5, 2027"]) assert.ok(t.includes(x), x); });

const offer = load("signature-offer").build, O = { who: "a", from: "b", to: "c", time: "", pains: [{ t: "p" }], name: "", call: null, a: "1", aP: 200, aH: 2, b: "2", bP: 1000, bH: 20, c: "3", cP: 900, cH: 30, min: 75 };
check("offer: catches prices and hourly pay going the wrong way", () => { const t = flat(offer(O)); assert.match(t, /prices should climb/); assert.match(t, /earn less an hour/); assert.match(t, /at least \$1,500/); });
check("offer: never promises a guarantee", () => assert.ok(!/guarantee/i.test(flat(offer(O)).replace(/Do not promise or guarantee results/g, ""))));


const ebook = load("ebook").build, E = { kind: "ebook", title: "", topic: "t", who: "w", win: "x", ch: [1, 2, 3, 4, 5].map(() => ({ p: "p", s: "s" })), len: "600", tone: [], you: "" };
check("ebook: word counts add up", () => assert.match(flat(ebook(E)), /about 3,400 words: 5 chapters of about 600/));

const cap = load("capability").build, C = { biz: "Example Bakery", tag: "Cakes", about: "We bake.", person: "A", email: "a@example.com", phone: "", web: "", area: "", core: [{ t: "Cakes" }, { t: "Pies" }, { t: "Bread" }], diff: [], past: [], exp: [], naics: [], naics2: "", nigp: [], nigp2: "", uei: "", cage: "", cert: "", ins: "", veh: "" };
check("capability: nothing is claimed that was not typed", () => { const doc = flat(cap(C).sections[0]); assert.ok(!/GSA|100%|under budget|mission|proven|years/i.test(doc), doc); });
check("capability: bad codes are refused", () => { assert.equal(cap({ ...C, uei: "ABC" }).field, "uei"); assert.equal(cap({ ...C, cage: "12" }).field, "cage"); assert.equal(cap({ ...C, naics2: "5416" }).field, "naics2"); assert.match(cap({ ...C, naics2: "517311" }).error, /517111/); });
check("capability: code lists are well formed", () => load("capability").steps.flatMap((s) => s.fields).filter((f) => f.list).forEach((f) => { const c = f.list.map((x) => x[0]); assert.equal(new Set(c).size, c.length); c.forEach((x) => assert.match(x, f.id === "naics" ? /^\d{6}$/ : /^\d{3}$/)); }));

check("every page is in PAGES and has a card", () => { const api = fs.readFileSync(new URL("../api/rise.js", import.meta.url), "utf8"), home = read("home.html"); for (const p of ["profit", "product-price", "service-price", "quote", "signature-offer", "ideal-client", "ideal-customer", "ebook", "sop", "capability"]) { assert.ok(api.includes(`"${p}": ["${p}.html"`), p); assert.ok(home.includes(`href="/members/${p}"`), p); } });
check("every card on the tools page has a real filter, a classroom link, and a page", () => {
  const api = fs.readFileSync(new URL("../api/rise.js", import.meta.url), "utf8"), home = read("home.html");
  const buttons = [...home.matchAll(/data-f="([\w-]+)"/g)].map((m) => m[1]);
  let words; new Function("set", home.match(/var FILTERS=\{[\s\S]*?\};/)[0] + "set(FILTERS)")((f) => { words = f; });
  assert.deepEqual([...buttons].sort(), Object.keys(words).sort());
  const empty = home.match(/var EMPTY=\{[\s\S]*?\n\};/)[0];
  buttons.filter((b) => b !== "all" && !new RegExp(`data-for="[^"]*\\b${b}\\b`).test(home)).forEach((b) => assert.ok(empty.includes(`  ${b}:`), b + " has no tools and no note"));
  const cards = home.match(/<section class="tool"[\s\S]*?<\/section>/g);
  assert.equal(cards.length, (home.match(/class="cta"/g) || []).length);
  for (const c of cards) {
    const page = c.match(/class="cta" href="\/members\/([\w-]+)"/)[1], tags = (c.match(/data-for="([^"]+)"/) || ["", ""])[1].split(" ");
    assert.ok(api.includes(`"${page}": [`), page);
    tags.forEach((t) => assert.ok(t !== "all" && buttons.includes(t), page + " has an unknown filter: " + t));
    assert.match(c, /class="room"[\s\S]*skool\.com\/the-risehigher-network-3707\/classroom\/\w+/, page + " has no classroom link");
  }
});
console.log(n + " checks passed");
