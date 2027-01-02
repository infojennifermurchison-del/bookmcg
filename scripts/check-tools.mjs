// Runs the build() rules of the kit tools with made up answers.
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

const candle = { name: "", mat: 7, rate: 20, uph: 5, over: 2, who: "me", ship: 8, fee: 2.9, flat: 0.3, mkt: 0, margin: 30, now: null, batch: null, disc: null }, sells = (o, ...xs) => { const t = flat(price({ ...candle, ...o })); xs.forEach((x) => assert.ok(t.includes(x), x + " in " + t)); };
check("product: shipping inside the price", () => { sells({}, "$31.75", "$21.94"); assert.ok(!/own line/.test(flat(price(candle)))); assert.equal(flat(price(candle)), flat(price({ ...candle, who: undefined }))); });
check("product: shipping on its own line covers the fee", () => sells({ who: "cust" }, "$19.83", "$8.24", "$28.07", "$13.70 plus shipping"));
check("product: own line works with a marketplace fee", () => sells({ who: "cust", mkt: 6.5 }, "$8.84"));
check("product: resold goods pay for packing time", () => { const o = { mat: 14, rate: 18, uph: 6, ship: 6 }; sells(o, "$37.71", "$3.00"); sells({ ...o, who: "cust" }, "$28.77", "$6.18"); });
check("product: 0 an hour is called out", () => { sells({ rate: 0 }, "does not pay you for your time"); assert.ok(!/does not pay you/.test(flat(price(candle)))); });
check("product: the table adds up to what the customer pays", () => { for (const who of ["me", "cust"]) for (const mkt of [0, 6.5, 15]) for (const ship of [0, 4.37, 8, 23.9]) { const rows = price({ ...candle, who, mkt, ship }).sections[1].blocks[0][2].map((r) => +r[1].replace(/[$,]/g, "")); assert.ok(Math.abs(rows.slice(0, -1).reduce((a, b) => a + b, 0) - rows.at(-1)) < 0.031, who + mkt + ship); } });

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

const review = load("quarterly-review").build, R = { period: "", stage: "est", goal: 9000, rev: 6000, buyers: 12, leadGoal: 40, leads: 48, asks: null, spend: null, who1: "a", who2: "b", how1: "c", how2: "d", what1: "the big package", what2: "the single session", work: [{ t: "Referrals", h: 2, got: "sales", felt: "easy" }, { t: "Instagram", h: 6, got: "none", felt: "heavy" }, { t: "Bookkeeping", h: 3, got: "help", felt: "heavy" }, { t: "Podcast", h: 1, got: "new", felt: "fine" }], start: "2027-01-01", next: 9000, a: "Ask for referrals", aDone: "", b: "", bDone: "", g: "", gDone: "", need: "prune" };
check("review: box score and what the next goal takes", () => { const t = flat(review(R)); for (const x of ["Short by $3,000", "Beat it by 8", "$500.00", "about 18 buyers and about 72 leads", "January 1, 2027 to March 31, 2027"]) assert.ok(t.includes(x), x); });
check("review: keep, kill, grow", () => { const t = review(R).sections[2].blocks[0][2].map((r) => [r[0], r[2]]); assert.deepEqual(t, [["Referrals", "Grow"], ["Bookkeeping", "Keep, but make it lighter"], ["Podcast", "Keep for 30 more days"], ["Instagram", "Kill"]]); assert.match(flat(review(R)), /about 6 hours a week/); });
check("review: a zero quarter does not break the math", () => assert.ok(!/NaN|Infinity|undefined|null/.test(flat(review({ ...R, rev: 0, buyers: 0, leads: 0, goal: null, leadGoal: null, work: [R.work[1]] })).replace(/,null|null,/g, ""))));

const warn = load("nurture").build, W = { me: "Ann", biz: "Example Co", who: "bakers", help: "price cakes", how: "asked for my sheet", kind: "warm", offer: "", last: "", word: "price", link: "https://example.com/book", gap: "2", send: "hand", addr: "PO Box 1, Hockley, TX", voice: "", signs: ["my receipts are in a bag", "I feel overwhelmed", "I sold out and I am broke"].map((s) => ({ s, c: "It adds up.", f: "Take a picture.", w: "" })) };
check("nurture: every email has a sign, a next step, an address, and a way out", () => { const r = warn(W), mail = r.sections.filter((s) => /^Email/.test(s.step || "")); assert.deepEqual(mail.map((m) => m.step), ["Email 1, day 1", "Email 2, day 3", "Email 3, day 5"]); for (const m of mail) { const b = m.blocks[0][1]; assert.match(b, /Have you said this lately/); assert.match(b, /PO Box 1/); assert.match(b, /STOP/); assert.match(b, /reply|book a time/i); } });
check("nurture: a feeling is not a sign, and blanks are marked", () => { assert.match(flat(warn(W)), /Sign 2 sounds like a feeling/); assert.match(flat(warn({ ...W, signs: W.signs.map((s) => ({ ...s, c: "" })) })), /\[ADD: what it costs/); });
check("nurture: a deadline shows only when one is given", () => { const L = { ...W, kind: "launch", offer: "my class" }; assert.ok(!/last day to join/.test(flat(warn(L)))); assert.match(flat(warn({ ...L, last: "Friday" })), /last day to join my class is Friday/); assert.equal(warn({ ...L, link: "", word: "" }).field, "link"); });

const magnet = load("lead-magnet").build, G = { who: "salon owners", prob: "empty chairs", win: "what to fix first", name: "", kind: "quiz", qs: [1, 2, 3, 4, 5].map((i) => ({ q: "Q" + i + "?", t: "Do " + i })), n1: "", n2: "", e1: null, e2: null, tips: "", offer: "my setup", next: "Book a call", me: "Ann" };
check("lead magnet: score bands cover every score once", () => { for (const k of [5, 6, 7, 8, 9, 10]) { const t = flat(magnet({ ...G, qs: Array.from({ length: k }, () => G.qs[0]) })), b = [...t.matchAll(/"h","(\d+) to (\d+) points/g)].map((m) => [+m[1], +m[2]]); assert.equal(b[0][1], k * 2); assert.equal(b[0][0], b[1][1] + 1); assert.equal(b[1][0], b[2][1] + 1); assert.equal(b[2][0], 0); } });
check("lead magnet: calculator math", () => assert.match(flat(magnet({ ...G, kind: "calc", qs: [], n1: "a", n2: "b", e1: 6, e2: 85, tips: "x" })), /\$510\.00 a month, or \$6,120\.00 a year/));

const shop = load("workshop").build, H = { title: "", who: "bakers", prob: "no money", at: "tried", leave: "a price", min: 60, place: "person", v1: "a", v2: "b", i1: "c", i2: "d", x1: "e", x2: "f", s1: "", s2: "", s3: "", ok: "", core: "My program", price: null, acc: "", net: "", cta: "Book a call" };
check("workshop: the minutes always match the clock, and no part falls under its floor", () => { const floor = { Hook: 3, "The real problem": 5, "True story": 7, Teach: 8, Practice: 8, Reflection: 4, Invitation: 5 }; for (const place of ["person", "online"]) for (let min = place === "online" ? 44 : 40; min <= 180; min++) { const rows = shop({ ...H, min, place }).sections[0].blocks[0][2], parts = rows.slice(0, -1); assert.equal(parts.reduce((a, r) => a + +r[2], 0), min); assert.equal(+rows.at(-1)[2], min); parts.forEach((r) => assert.ok(+r[2] >= (floor[r[1]] || 2), min + " " + r[1])); } assert.equal(shop({ ...H, min: 42, place: "online" }).field, "min"); });
check("workshop: no story is ever made up", () => assert.match(flat(shop(H)), /\[ADD YOUR TRUE STORY/));

const plan = load("content-planner").build, K = { who: "managers", prob: "do it all", want: "go home", most: "confidence", mine: "hand offs", why: "nobody has time", per: "5", where: "", inv: "my checklist", do: "comment LIST", pil: [1, 2, 3].map((i) => ({ n: "P" + i, p: "p" + i, t: "t" + i, s: "" })) };
check("content: 20 posts, no repeats, half of them conversation", () => { for (const k of [3, 4, 5]) { const r = plan({ ...K, pil: Array.from({ length: k }, (_, i) => ({ n: "P" + i, p: "p" + i, t: "t" + i, s: "" })) }), rows = r.sections.filter((s) => /^Week/.test(s.step)).flatMap((s) => s.blocks[0][2]); assert.equal(rows.length, 20); assert.equal(new Set(rows.map((x) => x[0])).size, 20); } assert.match(flat(plan(K)), /10 posts that start a conversation/); assert.match(flat(plan(K)), /4 posts that invite/); });
const mvo = load("mvo-blueprint").build, IT = (t, must = "need") => ({ t, why: "helps", must }), M = { who: "new managers", problem: "a team that stalls", heard: "", win: "run one good meeting", metric: "tasks done", done: "4 meetings held", kind: "one", detail: "4 calls", skills: "", n: 4, unit: "weeks", items: [IT("Agenda"), IT("Call")], offer: "", skip: "" };
check("mvo: a clean first offer gets no warnings", () => assert.match(flat(mvo(M)), /small enough to sell/));
check("mvo: six needed things, all extras, and repeats are refused", () => { assert.ok(mvo({ ...M, items: "abcdef".split("").map((x) => IT(x)) }).error); assert.ok(mvo({ ...M, items: [IT("a", "nice")] }).error); assert.ok(mvo({ ...M, items: [IT("a"), IT("A.")] }).error); });
check("mvo: extras move to the left out list", () => assert.match(flat(mvo({ ...M, items: [IT("Agenda"), IT("Workbook", "nice")] })), /Left out on purpose"\],\["list",\["Workbook"/));
check("mvo: two people, a guarantee, licensed work, and a long wait are flagged", () => { const r = flat(mvo({ ...M, who: "moms and dads", win: "get guaranteed peace", detail: "counseling sessions", n: 12 })); for (const w of [/two groups/, /sounds like a guarantee/, /require a license/, /12 weeks is long/]) assert.match(r, w); });
const path = load("success-path").build, ST = (i, gap = "yes") => ({ t: "Step" + i, gets: "g" + i, act: "a", quick: "q", sign: i + " done", gap }), SP = { who: "new managers", problem: "a team that stalls", win: "run one good meeting", time: "4 weeks", gap: "no help", diff: "I sit in", steps: [1, 2, 3].map((i) => ST(i)), name: "", word: "follow through" };
check("path: three, four, and five steps, each once", () => { for (const k of [3, 4, 5]) { const r = path({ ...SP, steps: Array.from({ length: k }, (_, i) => ST(i + 1)) }); assert.equal(r.sections[0].blocks.filter((b) => b && /^Step \d/.test(b[1])).length, k); assert.match(flat(r), new RegExp("The " + ["Three", "Four", "Five"][k - 3] + " Step Follow Through Plan")); } });
check("path: the rubric catches a missing gap, a vague sign, a repeat, and a guarantee", () => { const r = flat(path({ ...SP, name: "Guaranteed Calm", steps: [ST(1, "no"), { ...ST(2, "no"), sign: "they feel better" }, { ...ST(3), gets: "g1" }] })); for (const w of [/You have 1\./, /Add a number to: Step2/, /Listed twice: g1/, /sounds like a promise/]) assert.match(r, w); });
check("path: no name and no words is refused", () => assert.ok(path({ ...SP, word: "" }).error));
const ref = load("referral-partners").build, PP = (n, t = "trigger", k = "well", w = "") => ({ n, r: "owns a shop", t, k, w }), RP = { me: "Dee", biz: "Dee Sews", who: "brides", help: "get a dress that fits", when: "find a dress in the wrong size", give: "share a checklist", proof: "", reach: "dee@example.com", pay: "no", ppl: [], start: "2027-01-08", pace: "1" };
check("partners: people who know you come first, weekends are skipped, follow up is a week later", () => assert.deepEqual(ref({ ...RP, ppl: [PP("Cold", "pivot", "no"), PP("Met", "bundle", "met"), PP("Warm")] }).sections[0].blocks[0][2].map((r) => [r[0], r[1].split("\n")[0], r[3]]), [["Fri, Jan 8", "Warm", "Fri, Jan 15"], ["Mon, Jan 11", "Met", "Mon, Jan 18"], ["Tue, Jan 12", "Cold", "Tue, Jan 19"]]));
check("partners: two a day, and a Saturday start moves to Monday", () => assert.deepEqual(ref({ ...RP, start: "2027-01-09", pace: "2", ppl: [PP("A"), PP("B"), PP("C")] }).sections[0].blocks[0][2].map((r) => r[0]), ["Mon, Jan 11", "Mon, Jan 11", "Tue, Jan 12"]));
check("partners: each type gets its own message, and a stranger gets a blank to fill in", () => { const s = ref({ ...RP, ppl: ["trigger", "bundle", "authority", "pivot"].map((t) => PP(t, t, "no")) }).sections.slice(1, 5).map((x) => x.blocks[0][1]); assert.equal(new Set(s.map((x) => x.split("\n\n")[1])).size, 4); s.forEach((x) => assert.match(x, /\[ADD: one true thing/)); });
check("partners: an empty list still helps, and names never reach the AI prompt", () => { assert.match(flat(ref(RP)), /Think of ten real people/); const r = ref({ ...RP, ppl: [PP("Zelda Quill")] }).sections; assert.ok(!r[r.length - 1].blocks[1][1].includes("Zelda")); });
check("partners: paying, promises, repeats, and short lists are flagged", () => { const r = flat(ref({ ...RP, pay: "yes", help: "get guaranteed results", ppl: [PP("Ann"), PP("ann")] })); for (const w of [/Stop before you offer anyone money/, /sounds like a promise/, /on your list twice/, /Add 8 more/]) assert.match(r, w); });
check("no question uses an id the page itself needs", () => { for (const p of fs.readdirSync(DIR).filter((f) => f.endsWith(".html") && read(f).includes("RISE.tool("))) for (const f of load(p.replace(".html", "")).steps.flatMap((x) => x.fields)) assert.ok(!["form", "out", "msg", "go", "clear", "signOut", "stale", "copyMsg", "printDate"].includes(f.id), p + " " + f.id); });
check("the eight newest tools: no dashes in anything a member reads", () => { for (const p of ["quarterly-review", "nurture", "lead-magnet", "workshop", "content-planner", "mvo-blueprint", "success-path", "referral-partners"]) { const words = [...read(p + ".html").match(/<script>\n([\s\S]*?)<\/script>/)[1].replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).filter((x) => /[\u2013\u2014]|[a-z]-[a-z]| - /i.test(x.replace("en-US", "").replace(/^\/members\/[\w-]+$/, ""))); assert.deepEqual(words, [], p); } });

check("every page is in PAGES and has a card", () => { const api = fs.readFileSync(new URL("../api/rise.js", import.meta.url), "utf8"), home = read("home.html"); for (const p of ["profit", "product-price", "service-price", "quote", "signature-offer", "ideal-client", "ideal-customer", "ebook", "sop", "capability", "quarterly-review", "nurture", "lead-magnet", "workshop", "content-planner", "mvo-blueprint", "success-path", "referral-partners"]) { assert.ok(api.includes(`"${p}": ["${p}.html"`), p); assert.ok(home.includes(`href="/members/${p}"`), p); } });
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
