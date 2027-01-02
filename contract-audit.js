// The Small Contract Audit: the questions, the marks and the steps. contract-audit.html draws them.
// It is for SLED work only: cities, counties, school districts, colleges and state agencies, on purchases under $100,000.
// The marks are working marks, not published averages. Checks: node scripts/check-contract-audit.mjs

export const LEVELS = {
  FOUNDATION: { name: "Foundation", tag: "Get set up so a public buyer is able to pay you." },
  REACH: { name: "Reach", tag: "Get known by the people who place the orders." },
  IMPACT: { name: "Impact", tag: "Get your quotes, bids and proposals to yes." },
  SCALE: { name: "Scale", tag: "Make the next one take an hour, not a weekend." },
  EXPAND: { name: "Expand", tag: "Turn one good buyer into five." },
};
export const MARKS = { contacts: 10, quotes: 3, win: 30, winClose: 15, repeat: 2, totalsubs: 5 };

const ynp = (yes, part, no) => [["yes", yes], ["part", part], ["no", no]];
// type: text, select, number, many. Every question is asked of everybody, so the copy always shows the whole form.
export const SECTIONS = [
  { title: "What is going on with your contracts?", about: "Say it the way you would say it to a friend. We will hold it up next to your answers.", ask: [
    { id: "problem", type: "text", label: "Describe the problem", help: "Two or three sentences is plenty. (Example: \"I know the school district buys what I sell. I have no idea who to call, and the website is a maze.\")", ph: "Lately, I have been dealing with..." },
    { id: "felt", type: "select", label: "Which one sounds the most like you?", options: [["FOUNDATION", "I do not know how to get started"], ["REACH", "Buyers do not know I exist"], ["IMPACT", "I send quotes and do not win"], ["SCALE", "I win some, and every one starts from scratch"], ["EXPAND", "I have a good buyer and I want more of them"]] },
  ] },
  { title: "Now the basics.", about: "What you sell and who you want to sell it to.", ask: [
    { id: "offer", type: "text", label: "What do you sell?", help: "Finish this sentence: I help [which buyers] with [what] so they can [result]. (Example: \"I help school districts with same week lock repair so they can pass their safety checks.\")", ph: "I help ___ with ___ so they can ___." },
    { id: "buyers", type: "many", label: "Which buyers do you want?", help: "Pick every one that fits.", options: [["k12", "School districts and charter schools"], ["city", "Cities"], ["county", "Counties"], ["college", "Colleges and universities"], ["state", "State agencies"], ["other", "Another local public buyer, like a library, hospital or water district"]] },
    { id: "size", type: "select", label: "What would a normal job cost them?", help: "One purchase from one buyer.", options: [["10", "Under $10,000"], ["50", "$10,000 to $50,000"], ["100", "$50,000 to $100,000"], ["over", "More than $100,000"], ["unsure", "I do not know yet"]] },
    { id: "state", type: "select", label: "Where are those buyers?", help: "The dollar limits are different in every state.", options: [["tx", "Texas"], ["else", "Another state"]] },
  ] },
  { level: "FOUNDATION", title: "Can a buyer actually buy from you?", about: "A buyer can love you and still not be able to order from you. This is the boring part. It is also where the money gets stuck.", ask: [
    { id: "vendor", type: "select", label: "Are you set up as a vendor with the buyer you want the most?", help: "Most buyers have a vendor form or an online vendor list on their purchasing page.", options: ynp("Yes, I am set up", "I started and did not finish", "No, or I am not sure") },
    { id: "naics", type: "select", label: "Do you know your NAICS codes?", help: "The standard codes for what you sell. Buyers use them to find you and list you.", options: ynp("Yes, I know them", "I have heard of them", "No, or I am not sure") },
    { id: "statereg", type: "select", label: "Are you registered on your state vendor or bid portal?", help: "Many buyers only look at vendors who are already in the state system.", options: ynp("Yes", "I started and did not finish", "No, or I am not sure") },
    { id: "papers", type: "many", label: "Which of these could you send today?", help: "Ready means you could attach it to an email in five minutes.", none: "None of them yet", options: [["w9", "A filled out W9"], ["coi", "A certificate of insurance"], ["refs", "Three references with phone numbers"], ["prices", "A price list"]] },
    { id: "cash", type: "select", label: "Could you do the job and wait 30 days to be paid?", help: "Public buyers usually pay after the work, not before. Sometimes you have to front the cost.", options: ynp("Yes", "It would be tight", "No") },
    { id: "time", type: "select", label: "If you won today, would you have the time to deliver?", help: "Be honest about your workload and your staff.", options: ynp("Yes", "It would be tight", "No") },
  ] },
  { level: "REACH", title: "Do the right people know you?", about: "On a small purchase, somebody can often just call three vendors. You want to be one of the three.", ask: [
    { id: "cap", type: "select", label: "Do you have a one page capability statement?", help: "One page: what you do, who you have done it for, your codes and how to reach you.", options: ynp("Yes, and it is current", "I have one, and it is old", "No") },
    { id: "contacts", type: "number", label: "Buyers you contacted in the last 90 days", help: "Real people in purchasing or in the department that uses what you sell. Calls, emails and visits all count.", ph: "e.g., 6" },
    { id: "intel", type: "select", label: "Do you know who they buy this from now, and for how much?", help: "Board agendas and check registers are often posted online. If not, you can ask for them in writing.", options: ynp("Yes", "For one or two buyers", "No") },
    { id: "find", type: "select", label: "How do you find out about opportunities?", help: "The steady work is usually posted, not whispered.", options: [["yes", "I watch bid sites and state portals"], ["part", "Sometimes, when someone tells me"], ["no", "I do not really know where to look"]] },
  ] },
  { level: "IMPACT", title: "Do your proposals, bids and quotes win?", about: "Type the counts. We do the math.", ask: [
    { id: "quotes", type: "number", label: "Quotes, bids and proposals you sent to public buyers in the last 90 days", help: "Count RFQs (quotes), IFBs (bids) and RFPs (proposals). If it was zero, type 0.", ph: "e.g., 4" },
    { id: "wins", type: "number", label: "How many of those did you win?", help: "A purchase order, a signed agreement or a paid invoice.", ph: "e.g., 1" },
    { id: "everwon", type: "select", label: "Have you ever won a public contract?", options: [["yes", "Yes, at least one"], ["no", "Not yet"]] },
    { id: "totalsubs", type: "number", label: "Quotes, bids and proposals you have ever submitted", help: "Across your whole time in business. If it is zero, type 0.", ph: "e.g., 12" },
    { id: "lastsub", type: "select", label: "When did you last send a quote, bid or proposal?", options: [["yes", "In the last 90 days"], ["part", "Earlier this year"], ["no", "More than a year ago"], ["never", "I never have"]] },
    { id: "lastread", type: "select", label: "When did you last read a solicitation?", help: "An RFP, RFQ, IFB or bid notice.", options: [["yes", "In the last 30 days"], ["part", "In the last few months"], ["no", "Not in a while"], ["never", "I never have"]] },
    { id: "speed", type: "select", label: "When a buyer asks for a quote, how fast do you send it?", options: [["yes", "The same day or the next day"], ["part", "Within a week"], ["no", "Longer than a week"], ["never", "Nobody has asked yet"]] },
    { id: "follow", type: "select", label: "Do you follow up after you send a quote?", options: [["yes", "Every time"], ["part", "Sometimes"], ["no", "No, I wait to hear back"], ["never", "I have not sent one yet"]] },
  ] },
  { level: "SCALE", title: "Can you do it again without starting over?", about: "The first quote is hard. The fifth one should not be.", ask: [
    { id: "template", type: "select", label: "Do you have a quote template and one folder with all your papers?", options: ynp("Yes, both", "One of them", "No") },
    { id: "calendar", type: "select", label: "Do you keep a list of when contracts end or renew?", help: "Yours, and the ones you want to take over.", options: ynp("Yes", "Some of them", "No") },
    { id: "repeat", type: "number", label: "Public buyers who ordered from you more than once", help: "In the last two years. If it was zero, type 0.", ph: "e.g., 2" },
  ] },
  { level: "EXPAND", title: "What happens if one buyer leaves?", about: "One big buyer feels like a business until the budget gets cut.", ask: [
    { id: "share", type: "select", label: "How much of your contract money comes from one buyer?", options: [["yes", "Less than half"], ["part", "More than half"], ["no", "All of it"], ["never", "I have no contract money yet"]] },
    { id: "next", type: "select", label: "Could you name the next three buyers you are going after?", options: ynp("Yes, all three", "One or two", "No") },
  ] },
];
export const STATUS_LABEL = { healthy: "Ready", developing: "Close", broken: "Needs work", unknown: "Missing" };

const ASK = Object.fromEntries(SECTIONS.flatMap((s) => s.ask.map((q) => [q.id, q])));
const plural = (n, one, many = one + "s") => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
export const words = (id, v) => { const q = ASK[id]; return q.type === "many" ? (v || []).map((x) => x === "none" ? q.none : q.options.find(([k]) => k === x)[1]).join(", ") : q.type === "select" ? (q.options.find(([k]) => k === v) || ["", ""])[1] : String(v ?? ""); };

// The order they are fixed in. A buyer has to be able to pay before being known matters, and so on down the list.
function checks(d) {
  const grade = { yes: "healthy", part: "developing", no: "broken" }, out = [];
  const add = (level, key, label, you, mark, status) => out.push({ level, key, label, you, mark, status });
  const choice = (level, key, label, mark) => { if (d[key] !== "never") add(level, key, label, words(key, d[key]) || "Left blank", mark, grade[d[key]] || "unknown"); };
  const count = (level, key, label, good) => add(level, key, label, d[key] == null ? "Left blank" : String(d[key]), `${good} or more`, d[key] == null ? "unknown" : d[key] >= good ? "healthy" : d[key] > 0 ? "developing" : "broken");
  choice("FOUNDATION", "vendor", "Set up as a vendor", "Yes, I am set up");
  choice("FOUNDATION", "naics", "Know your NAICS codes", "Yes, I know them");
  choice("FOUNDATION", "statereg", "Registered on the state portal", "Yes");
  const have = (d.papers || []).filter((x) => x !== "none").length;
  add("FOUNDATION", "papers", "Papers ready to send", `${have} of 4`, "4 of 4", have === 4 ? "healthy" : have > 1 ? "developing" : "broken");
  choice("FOUNDATION", "cash", "Can wait 30 days to be paid", "Yes");
  choice("FOUNDATION", "time", "Time to deliver if you win", "Yes");
  choice("REACH", "cap", "One page capability statement", "Current");
  count("REACH", "contacts", "Buyers contacted in 90 days", MARKS.contacts);
  choice("REACH", "intel", "Know who they buy from now", "Yes");
  choice("REACH", "find", "Know where to find opportunities", "Watch portals");
  count("IMPACT", "quotes", "Quotes sent in 90 days", MARKS.quotes);
  if (d.quotes > 0) {
    const win = d.wins == null ? null : Math.round(Math.min(d.wins, d.quotes) / d.quotes * 100);
    add("IMPACT", "wins", "Quotes that became orders", win == null ? "Left blank" : `${win}% (${Math.min(d.wins, d.quotes)} of ${d.quotes})`, d.quotes < MARKS.quotes ? "At least 1 for now" : `${MARKS.win}% or more`,
      win == null ? "unknown" : d.quotes < MARKS.quotes ? (d.wins ? "healthy" : "developing") : win >= MARKS.win ? "healthy" : win >= MARKS.winClose ? "developing" : "broken");
  }
  choice("IMPACT", "speed", "Time to send a quote", "Same or next day");
  choice("IMPACT", "follow", "Follow up after a quote", "Every time");
  choice("IMPACT", "everwon", "Ever won a public contract", "Yes");
  choice("IMPACT", "lastsub", "Last sent a quote, bid or proposal", "In the last 90 days");
  choice("IMPACT", "lastread", "Last read a solicitation", "In the last 30 days");
  count("IMPACT", "totalsubs", "Quotes, bids and proposals ever sent", MARKS.totalsubs);
  choice("SCALE", "template", "Quote template and paper folder", "Both");
  choice("SCALE", "calendar", "List of contract end dates", "Yes");
  if (d.wins !== 0 || d.repeat > 0) count("SCALE", "repeat", "Buyers who ordered again", MARKS.repeat);
  choice("EXPAND", "share", "Money from one buyer", "Less than half");
  choice("EXPAND", "next", "Next three buyers named", "All three");
  return out;
}

const PLANS = {
  vendor: () => ["getting set up as a vendor", "They cannot send you an order until you are in their system. It does not matter how much they like you.", "Get on one buyer's vendor list.",
    ["Pick the one buyer you want the most. One.", "Search their name with the words \"vendor registration\" and fill out the form.", "Call purchasing and ask, \"Am I all set up, and what codes should I be listed under?\""], "You have a vendor number or an email that says you are set up."],
  papers: (d) => { const left = ASK.papers.options.filter(([k]) => !(d.papers || []).includes(k)).map(([, t]) => t.replace(/^(A|An|Three) /, (m) => m.toLowerCase())); return ["getting your papers ready", `You are missing ${left.length > 1 ? left.slice(0, -1).join(", ") + " and " + left.at(-1) : left[0]}. A buyer in a hurry goes to the vendor who can send it now.`, "Put all four papers in one folder.",
    ["Make one folder and name it Ready to Send.", "Put in what you already have. Write down what is missing.", "Get the missing ones this week. Call your insurance agent for the certificate, and ask your references before you list them."], "You could email all four to a buyer in five minutes."]; },
  cash: () => ["being able to wait for the money", "Public buyers usually pay after the work is done. Winning a job you cannot afford to do is a bad day with a purchase order attached.", "Find the biggest job you can carry for 30 days.",
    ["Add up what one job costs you before you get paid: supplies, help and gas.", "Look at what you could cover for 30 days without touching the rent. That is your limit for now.", "Ask the buyer two things before you quote: \"How soon do you pay after an invoice?\" and \"Can we bill in parts?\""], "You have one number written down: the largest job you can carry today."],
  cap: (d) => ["your one page capability statement", d.cap === "part" ? "An old one tells the buyer about the business you used to have." : "Buyers ask for it early. Without it you are a nice phone call they cannot forward to anybody.", d.cap === "part" ? "Bring your one page up to date." : "Write your one page.",
    [d.cap === "part" ? "Check four short parts: what you do, who you have done it for, what makes you different and how to reach you. Take out anything that is not true today." : "Write four short parts: what you do, who you have done it for, what makes you different and how to reach you.", "Add your vendor codes and the kinds of buyers you serve.", "Send it to one person who does not do your work. If they cannot tell you what you sell, fix it."], "It fits on one page and it is saved as a PDF."],
  contacts: (d) => ["being known by buyers", d.contacts ? `You contacted ${plural(d.contacts, "buyer")} in 90 days. On a small purchase they call who they know, and right now that is somebody else.` : "You have not contacted a buyer in 90 days. On a small purchase they call who they know, and right now that is somebody else.", "Call three buyers this week.",
    ["Find the purchasing office and the department that uses what you sell. Write down three names.", "Call and say: \"I do [what you sell] for [buyers like them]. Who do you call for that now, and how do I get on the list?\"", "Email your one page within the hour, while they still remember your voice."], "You have three names, three calls and three emails sent."],
  intel: () => ["knowing what they already buy", "If you do not know who has the work and what it costs, you are guessing at your price. Guessing is how people win jobs they wish they had lost.", "Look up what one buyer already pays.",
    ["Open your top buyer's board or council agenda and search for what you sell.", "Look for the check register. Write down who they paid and how much.", "If it is not online, ask for it in writing: \"Please send me your current vendors and amounts for [what you sell].\""], "You know one vendor, one price and when that work ends."],
  quotes: (d) => ["getting more quotes out", d.quotes ? `You sent ${plural(d.quotes, "quote")} in 90 days. That is too few to tell what is working.` : "You sent no quotes in 90 days. You cannot win the ones you did not send.", "Ask for one chance to quote.",
    ["Pick one buyer you have already talked to.", "Ask: \"What is coming up this quarter that is small enough for three quotes? I would like to be one of them.\"", "Send the quote the day they ask. Keep it to one page."], "One quote is in a buyer's inbox with your name on it."],
  wins: (d) => ["turning quotes into orders", d.wins == null ? "You did not tell us how many became orders. Find that out first, or you will fix the wrong thing." : `You sent ${plural(d.quotes, "quote")} and ${d.wins === 1 ? "1 became an order" : `${d.wins} became orders`}. They let you quote, so they believe you can do it. Something in the quote is stopping them.`, "Find out why you lost one.",
    ["Pick the last quote you did not win.", "Email the buyer: \"Thank you for letting me quote. Who did you go with, what did it come in at, and what would have made mine easier to say yes to?\"", "Change one thing on your next quote because of the answer. Just one."], "You have one honest answer from one buyer."],
  speed: () => ["getting the quote there faster", "Small purchases are often about who answered. While you are perfecting page three, somebody else is getting the order.", "Get a quote out in one day.",
    ["List the five things every quote needs: what, how many, price, when and how long the price is good.", "Put them on one page with your name at the top.", "The next time somebody asks, send it by the end of the next day."], "You can build a quote in under an hour."],
  follow: () => ["following up on your quotes", "Waiting quietly looks a lot like not caring. The buyer has a full inbox and a boss too.", "Follow up on every open quote.",
    ["List every quote you have not heard back on.", "Send each one: \"Checking on the quote I sent on [date]. Is there anything you need from me to move it forward?\"", "Put the next check on your calendar for five working days from now."], "Every open quote has a follow up sent and a date for the next one."],
  template: () => ["a quote you can reuse", "You are winning work and rebuilding it from scratch each time. Your weekends would like a word.", "Turn your best quote into a template.",
    ["Open the quote that won.", "Take out the names, dates and prices and put blanks there.", "Save it in the same folder as your W9, insurance, references and price list."], "Your next quote starts with filling in blanks."],
  calendar: () => ["knowing when contracts end", "The best time to talk to a buyer is before the old contract ends. Most people find out after.", "Write down five end dates.",
    ["List your own jobs and when each one ends.", "Ask two buyers: \"When does your current agreement for [what you sell] end, and when will you start looking?\"", "Put a reminder on your calendar 90 days before each date."], "Five dates are on your calendar with reminders."],
  repeat: () => ["getting the second order", "You already did the hard part. They know you, you are in the system, and nobody has asked them what is next.", "Go back to a buyer who already said yes.",
    ["Pick one buyer who ordered from you once.", "Send them the result of the work in two sentences. Ask, \"Did we get it right?\"", "Then ask, \"What else is coming up this year that I should plan for?\""], "One past buyer has told you what they need next."],
  share: () => ["not depending on one buyer", "More than half of your contract money is tied to one buyer. One budget meeting could change your whole year.", "Ask your best buyer for two introductions.",
    ["Write down what you did for them and what changed.", "Ask: \"Who does your job in the next city or district over? Would you mind if I used your name?\"", "Call both people this week and use the name."], "Two new buyers have heard from you, with a name they trust."],
  next: () => ["naming your next three buyers", "What you have is working. It grows when you know exactly who is next.", "Name your next three.",
    ["Write down what your best buyer is: what kind, what size and what they needed.", "Find three more just like it, close enough to drive to.", "Ask your buyer if they use a purchasing co op. If they do, ask how vendors get on it."], "Three names are written down and the first one has been called."],
  naics: () => ["knowing your NAICS codes", "Buyers list and search for vendors by NAICS code. If you do not know yours, you are hard to find in the systems where they look.", "Find your two or three NAICS codes.",
    ["Search the words for what you sell plus \"NAICS code\" and write down the best matches.", "Most small vendors only need two or three. Pick the ones that fit the work you really do.", "Add them to your vendor profiles and your capability statement."], "You have your NAICS codes written down and on your profiles."],
  statereg: () => ["registering on your state portal", "Many buyers only look at vendors who are already in the state system. If you are not on it, you never see the invitation.", "Get on your state vendor or bid portal.",
    ["Search your state name with the words \"vendor registration\" or \"bid portal\".", "Fill out the vendor profile and list your NAICS codes and what you sell.", "Turn on email alerts for the codes and categories that fit you."], "You are registered and getting opportunity emails."],
  time: () => ["being able to deliver", "Winning work you cannot staff is how a good contract turns into a bad review. Buyers remember who could not finish.", "Know how much new work you can take on right now.",
    ["Write down the hours a week you and your team really have free.", "Write down what one typical job takes to deliver.", "Only go after what those two numbers say you can finish on time."], "You know how much new work you can deliver this quarter."],
  find: (d) => ["finding the opportunities", d.find === "no" ? "If you wait for someone to tell you, you hear about the work late, or never." : "Word of mouth is a start, but the steady work is posted where most vendors never look.", "Set up one place to watch.",
    ["Find your top buyer bid or purchasing page and save it.", "Register on your state portal and turn on alerts for your codes.", "Check one of them every Monday for ten minutes."], "You have one page and one alert bringing you opportunities."],
  everwon: () => ["getting your first win", "Everybody starts at zero. The first win is the hardest, because you are asking a buyer to go first on you.", "Go after one small, winnable order.",
    ["Pick one buyer who already knows you and one small job under their quote limit.", "Ask to be one of the three they get a quote from.", "Send a clean, fast quote and follow up."], "You have one real shot at a first order in motion."],
  lastsub: (d) => ["getting back in the game", d.lastsub === "no" ? "It has been over a year. Buyers, contacts and prices have all moved since then." : "The habit gets weak fast. The vendors who win are the ones sending something most months.", "Send one response this month.",
    ["Find one open opportunity that fits, on a buyer page or your state portal.", "Put your response together from your template and papers.", "Send it before the deadline and mark the next one on your calendar."], "One fresh response is in this month."],
  lastread: (d) => ["getting back in front of what is out there", d.lastread === "no" ? "If you have not read a solicitation in a while, you do not know what buyers are asking for now." : "Reading one a week teaches you how buyers write and score, even before you respond.", "Read one solicitation this week.",
    ["Open your state portal or a buyer bid page and pick one that fits.", "Read how they score it and what they require.", "Write down the one thing you would need to respond well."], "You have read one live solicitation start to finish."],
  totalsubs: () => ["building a track record", "The more you send, the more you learn what buyers want. A short history just means you are still early, and that is fine.", "Get your next response out.",
    ["Pick one open opportunity that fits what you sell.", "Build the response from your template and papers.", "Send it, then save what you learned for the next one."], "Your next response is submitted and logged."],
  grow: () => ["getting into the next buyer", "Everything we checked is holding up. Now do it again with somebody new.", "Take your best job to one new buyer.",
    ["Pick the job you are proudest of and write three lines: the problem, what you did and what changed.", "Send it to the first name on your list of three.", "Ask for 15 minutes, and bring your one page and a price."], "One new buyer has your story and a date to talk."],
};

// What we can say about the dollar limits. Each line has a source, checked January 2, 2027.
export function limits(d) {
  const agency = (d.buyers || []).includes("state"), out = [];
  if (d.state === "tx") {
    out.push(["Texas cities, counties and school districts usually do not have to run a formal bid until a purchase goes over $100,000. It went up on September 1, 2025.", "Read the law", "https://capitol.texas.gov/tlodocs/89R/billtext/html/SB01173F.htm"]);
    out.push(["Each buyer can set a lower limit than that, and they will usually want a few quotes first. Ask for theirs."]);
    if (agency) out.push(["Texas state agencies work with smaller limits. Up to $10,000 they can buy without asking for other quotes. From there to $25,000 they ask for informal bids.", "Read the rule", "https://www.law.cornell.edu/regulations/texas/34-Tex-Admin-Code-SS-20-82"]);
  } else out.push(["Every state sets its own limits, and each buyer can set lower ones. Ask for theirs."]);
  out.push(["Ask purchasing this: \"Up to what amount can a department just buy it? When do you need three quotes? When does it go out to bid?\""]);
  out.push(["Never offer to split one job into smaller ones to stay under a limit. It is not allowed, and it is not a good first impression."]);
  if (d.size === "over") out.push(["You said a normal job is more than $100,000. That usually goes out to bid. Ask if there is a smaller first piece they could buy now."]);
  return out;
}

export function runAudit(d) {
  const all = checks(d), order = Object.keys(LEVELS);
  // Somebody who is already winning does not need to be sent back to getting known.
  const win = d.quotes >= MARKS.quotes && d.wins / d.quotes * 100 >= MARKS.win;
  if (win) for (const c of all) if (c.level === "REACH" && c.status === "broken") c.status = "developing";
  const weak = (l) => { const own = all.filter((c) => c.level === l), soft = own.filter((c) => c.status === "developing").length; return own.some((c) => c.status === "broken" || c.status === "unknown") || (own.length > 0 && soft >= own.length / 2 && !(win && l === "REACH")); };
  const level = order.find(weak) || "EXPAND";
  const pick = (list) => ["broken", "unknown", "developing"].map((s) => list.find((c) => c.status === s)).find(Boolean);
  const first = pick(all.filter((c) => c.level === level)) || pick(all), key = first ? first.key : "grow";
  const [focus, why, step, steps, done] = PLANS[key](d);
  const read = d.felt === level ? "Your answers say the same thing, so trust yourself on this one."
    : order.indexOf(d.felt) > order.indexOf(level) ? "That is real. Your answers also show something that comes before it, so fix this first and the other part gets easier."
    : "I hear you. Your answers in that spot are holding up, and the bigger opening is a little further along.";
  return { level, key, focus, why, step, steps, done, read, checks: all };
}
