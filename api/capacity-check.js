// RISEhigHER CEO Capacity Check: receives a member's finished result from
// /members/capacity and forwards it to the GoHighLevel Inbound Webhook.
// The webhook address lives only in the Vercel environment variable
// CAPACITY_CHECK_WEBHOOK_URL, so it never shows in the page source.
// GoHighLevel does the rest: contact match, custom fields, note, tags, email.

import { isMember } from "./_lib/member.js";

const MAX_ROWS = 40;

const text = (v, max = 200) => String(v == null ? "" : v).replace(/\s+/g, " ").trim().slice(0, max);
const num = (v) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(Math.max(n, -100000), 100000) * 10) / 10;
};
// Dated in Central time so an evening check in Texas does not land on tomorrow.
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function note(p) {
  let s = `Capacity Check ${today()}\n`;
  s += `Status: ${p.status} (${p.utilPct}% committed)\n`;
  s += `Capacity ${p.capacity}h, committed ${p.committed}h, available ${p.available}h a month\n`;
  if (p.newThing) {
    s += `Considering: ${p.newThing} (adds ${p.addedHours}h a month`;
    s += p.revPerHour ? `, $${p.revPerHour} per hour)` : ")";
    s += `\n${p.decision}\n`;
  }
  s += `Last month: $${p.revenue} revenue, ${p.leads} leads`;
  s += p.perHour !== "" ? `, $${p.perHour} per working hour\n` : "\n";
  if (p.rows.length) {
    s += "Activities last month:\n";
    p.rows.forEach((r) => {
      s += `  ${r.name || "Untitled"}, ${r.type}, ${r.hours}h`;
      if (r.real > r.hours) s += ` (${r.real}h with support)`;
      if (r.rev) s += `, $${r.rev}`;
      if (r.leads) s += `, ${r.leads} leads`;
      s += `, ${r.handle}\n`;
    });
  }
  if (p.review) s += `CEO review: ${p.review}\n`;
  return s;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ ok: false, error: "Use POST." });

  if (!isMember(req)) {
    return res.status(401).json({ ok: false, error: "Your member sign in ended. Refresh the page and enter your member code again. Your numbers are saved on this device." });
  }

  const b = (req.body && typeof req.body === "object") ? req.body : {};

  // Honeypot: real people never see or fill this field. Bots do. Pretend it worked.
  if (text(b.website)) return res.status(200).json({ ok: true });

  const email = text(b.email, 254).toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ ok: false, error: "Please add a valid email so we can send your result." });
  }

  const webhook = process.env.CAPACITY_CHECK_WEBHOOK_URL;
  if (!webhook) {
    return res.status(503).json({ ok: false, error: "Sending is not set up yet. Your numbers are saved on this device, and you can still use Save as PDF." });
  }

  const p = {
    name: text(b.name, 120),
    email,
    phone: text(b.phone, 40),
    capacity: num(b.capacity),
    committed: num(b.committed),
    available: num(b.available),
    utilPct: Math.round(num(b.utilPct)),
    status: text(b.status, 60),
    newThing: text(b.newThing, 160),
    addedHours: num(b.addedHours),
    revPerHour: b.revPerHour === "" || b.revPerHour == null ? "" : Math.round(num(b.revPerHour)),
    decision: text(b.decision, 120),
    revenue: Math.round(num(b.revenue)),
    leads: Math.round(num(b.leads)),
    perHour: b.perHour === "" || b.perHour == null ? "" : Math.round(num(b.perHour)),
    review: text(b.review, 1500),
    hire: b.hireRecommended === true,
    rows: (Array.isArray(b.rows) ? b.rows : []).slice(0, MAX_ROWS).map((r) => ({
      name: text(r && r.name, 120),
      type: text(r && r.type, 30),
      hours: num(r && r.hours),
      real: num(r && r.real),
      leads: Math.round(num(r && r.leads)),
      rev: num(r && r.rev),
      handle: text(r && r.handle, 30),
    })),
  };

  const parts = p.name.split(" ");
  const ghl = {
    firstName: parts[0] || "",
    lastName: parts.slice(1).join(" "),
    name: p.name,
    email: p.email,
    phone: p.phone,
    source: "RISEhigHER CEO Capacity Check",
    tags: ["Capacity Check Completed", `Capacity ${p.status}`.trim()].concat(p.hire ? ["Capacity Hire Recommended"] : []),
    capacity_status: p.status,
    capacity_percent: p.utilPct,
    monthly_capacity_hours: p.capacity,
    committed_hours: p.committed,
    available_hours: p.available,
    considering: p.newThing,
    added_hours: p.newThing ? p.addedHours : "",
    revenue_per_hour: p.revPerHour,
    last_decision: p.decision,
    last_check_date: today(),
    last_month_revenue: p.revenue,
    last_month_leads: p.leads,
    dollars_per_hour: p.perHour,
    hire_recommended: p.hire ? "Yes" : "No",
    ai_summary: p.review,
    note: note(p),
  };

  try {
    const r = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ghl),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) throw new Error(`GoHighLevel answered ${r.status}`);
  } catch (err) {
    console.error("capacity-check forward failed:", err && err.message);
    return res.status(502).json({ ok: false, error: "We could not send that just now. Your numbers are saved on this device. Please try again in a minute." });
  }

  return res.status(200).json({ ok: true });
}
