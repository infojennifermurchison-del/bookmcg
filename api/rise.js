// Serves the RISEhigHER member tools only to signed in members.
// vercel.json rewrites /members/<page> here. The real files live in api/_rise,
// which the public site never serves directly.
//   GET  /members/<page>        the page or PDF, or the sign in screen
//   POST /api/rise           {code} signs in, {signout:true} signs out

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isMember, codeMatches, memberCodeSet, setMemberCookie, clearMemberCookie } from "./_lib/member.js";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "_rise");
const PAGES = {
  "home": ["home.html", "text/html; charset=utf-8"],
  "capacity": ["capacity.html", "text/html; charset=utf-8"],
  "capacity-guide": ["capacity-guide.html", "text/html; charset=utf-8"],
  "capacity-worksheet": ["capacity-worksheet.html", "text/html; charset=utf-8"],
  "capacity-worksheet.pdf": ["capacity-worksheet.pdf", "application/pdf"],
  "capacity-guide.pdf": ["capacity-guide.pdf", "application/pdf"],
  "speaking": ["speaking.html", "text/html; charset=utf-8"],
  "funnel": ["funnel.html", "text/html; charset=utf-8"],
  "crm-setup": ["crm-setup.html", "text/html; charset=utf-8"],
  "crm-setup.pdf": ["crm-setup.pdf", "application/pdf"],
  // These seventeen run on the shared kit and never call a server.
  "kit.css": ["kit.css", "text/css; charset=utf-8"],
  "kit.js": ["kit.js", "text/javascript; charset=utf-8"],
  "profit": ["profit.html", "text/html; charset=utf-8"],
  "product-price": ["product-price.html", "text/html; charset=utf-8"],
  "service-price": ["service-price.html", "text/html; charset=utf-8"],
  "quote": ["quote.html", "text/html; charset=utf-8"],
  "signature-offer": ["signature-offer.html", "text/html; charset=utf-8"],
  "ideal-client": ["ideal-client.html", "text/html; charset=utf-8"],
  "ideal-customer": ["ideal-customer.html", "text/html; charset=utf-8"],
  "ebook": ["ebook.html", "text/html; charset=utf-8"],
  "sop": ["sop.html", "text/html; charset=utf-8"],
  "capability": ["capability.html", "text/html; charset=utf-8"],
  "quarterly-review": ["quarterly-review.html", "text/html; charset=utf-8"],
  "nurture": ["nurture.html", "text/html; charset=utf-8"],
  "lead-magnet": ["lead-magnet.html", "text/html; charset=utf-8"],
  "workshop": ["workshop.html", "text/html; charset=utf-8"],
  "mvo-blueprint": ["mvo-blueprint.html", "text/html; charset=utf-8"],
  "success-path": ["success-path.html", "text/html; charset=utf-8"],
  "content-planner": ["content-planner.html", "text/html; charset=utf-8"],
  "referral-partners": ["referral-partners.html", "text/html; charset=utf-8"],
};

const LOCK = (configured) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Members only | RISEhigHER Network</title><meta name="robots" content="noindex, nofollow">
<link rel="icon" href="/assets/mcg-monogram.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Poppins:wght@600;700&family=Source+Sans+3:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{--navy:#0D3B66;--navy-deep:#0A2F52;--teal:#00A0A8;--lemon:#FFD83D;--orange:#FF8A3D;--orange-hover:#F0731F;--ink:#22303C;--muted:#586573;--line:#E4E9EE;--tint:#F6F8FA}
*{box-sizing:border-box}html,body{margin:0}
body{min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(160deg,var(--navy),var(--navy-deep));font-family:"Source Sans 3",-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);font-size:17px;line-height:1.5}
.box{width:100%;max-width:420px;background:#fff;border-radius:18px;padding:28px 24px;border-top:6px solid var(--lemon);box-shadow:0 20px 50px rgba(0,0,0,.25)}
.brand{font-family:Poppins,sans-serif;font-weight:700;font-size:12.5px;letter-spacing:.12em;color:var(--teal);text-transform:uppercase}
h1{font-family:Poppins,sans-serif;color:var(--navy);font-size:24px;margin:6px 0 8px}
p{margin:0 0 14px;color:var(--muted)}
label{display:block;font-weight:600;margin:0 0 6px}
input{width:100%;font:inherit;padding:12px 14px;border:1.5px solid var(--line);border-radius:10px;background:var(--tint);color:var(--ink)}
input:focus{outline:none;border-color:var(--teal);background:#fff}
button{width:100%;margin-top:14px;font-family:Poppins,sans-serif;font-weight:700;font-size:16px;color:#fff;background:var(--orange);border:0;border-radius:10px;padding:13px;cursor:pointer}
button:hover{background:var(--orange-hover)}button:disabled{opacity:.6}
.err{color:#B3261E;font-weight:600;margin:12px 0 0;min-height:1.2em}
.small{font-size:14px;margin:16px 0 0}
</style></head><body>
<main class="box">
  <div class="brand">RISEhigHER Network</div>
  <h1>Members only</h1>
  ${configured
    ? `<p>Enter your RISEhigHER member code to open your tools. You can find it in the Skool classroom.</p>
  <form id="f"><label for="c">Member code</label><input id="c" autocomplete="current-password" type="password" required autofocus>
  <button id="b" type="submit">Open my tools</button><p class="err" id="e" role="alert"></p></form>
  <p class="small">You stay signed in on this device for 30 days.</p>`
    : `<p>These tools are not open yet. Check back soon, or ask your RISEhigHER coach.</p>`}
</main>
<script>
var f=document.getElementById("f");
if(f)f.addEventListener("submit",function(ev){ev.preventDefault();var b=document.getElementById("b"),e=document.getElementById("e");b.disabled=true;e.textContent="";
fetch("/api/rise",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({code:document.getElementById("c").value})})
.then(function(r){if(r.ok){location.reload();return;}return r.json().then(function(j){e.textContent=j.error||"That code did not match.";});})
.catch(function(){e.textContent="Something went wrong. Try again in a minute.";}).then(function(){b.disabled=false;});});
</script></body></html>`;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");

  if (req.method === "POST") {
    const b = (req.body && typeof req.body === "object") ? req.body : {};
    if (b.signout) { clearMemberCookie(res); return res.status(200).json({ ok: true }); }
    if (!memberCodeSet()) return res.status(503).json({ ok: false, error: "These tools are not open yet." });
    if (!codeMatches(b.code)) {
      await new Promise((r) => setTimeout(r, 900)); // slow down guessing
      return res.status(401).json({ ok: false, error: "That code did not match. You can find it in the Skool classroom." });
    }
    setMemberCookie(res);
    return res.status(200).json({ ok: true });
  }
  if (req.method !== "GET" && req.method !== "HEAD") return res.status(405).end();

  const page = PAGES[String((req.query && req.query.p) || "")];
  if (!page) { res.statusCode = 404; res.setHeader("Content-Type", "text/plain"); return res.end("Not found"); }

  if (!isMember(req)) {
    res.statusCode = 401;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.end(LOCK(memberCodeSet()));
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", page[1]);
  let body = fs.readFileSync(path.join(DIR, page[0]));
  if (page[0] === "crm-setup.html" || page[0] === "home.html") {
    // The Make a copy link for the CRM template lives in Vercel, so it can change without a code change.
    const ready = /^https:\/\/docs\.google\.com\//.test(process.env.CRM_TEMPLATE_URL || "");
    const url = ready ? process.env.CRM_TEMPLATE_URL.replace(/"/g, "%22") : "/members/crm-setup";
    body = body.toString("utf8").replaceAll("{{CRM_TEMPLATE_URL}}", url);
    if (!ready) {
      body = body.replace("Make my copy of the CRM</a>", "Make my copy of the CRM</a><span class=\"muted\"> Your coach will turn this link on soon.</span>");
      body = body.replace(/<a href="\/members\/crm-setup" target="_blank" rel="noopener" data-copy>Make my copy<\/a>/, "");
    }
  }
  if (page[0] === "speaking.html") {
    // Escape < so nothing in a listing can close the script tag it sits in.
    const data = fs.readFileSync(path.join(DIR, "speaking.json"), "utf8").replace(/</g, "\\u003c");
    body = body.toString("utf8").replace("{{SPEAKING_DATA}}", () => data);
  }
  return res.end(body);
}
