# Book MCG — Murchison Consulting Group website

A four-doors homepage. Each door opens to a service page that ends in a
45-minute call booking button (payment collected by the booking calendar,
credited toward the service chosen). The price is not displayed on the site;
it is set in each LeadConnector booking calendar. Built to the Murchison
Consulting Group Brand Guidelines v1.0.

## Brand system in use

- **Colors** — Charcoal `#2C2C2E` (primary/text), Dusty Mauve `#A88B95`
  (signature accent, used sparingly), Warm Gray `#8E8E93` (secondary text),
  Light Gray `#E5E5EA` (tints). Defined as CSS variables at the top of
  `styles.css`.
- **Type** — Palatino Linotype for headlines and body, Georgia for italics,
  captions, and letter-spaced labels. Both are system fonts (no licensing).
- **Logo** — full lockup in the header, reverse (white) lockup on the charcoal
  footer, monogram as the favicon. Photography follows the guide's usage map.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Homepage — the four doors + environmental hero photo |
| `grant-govcon.html` | Door 01 — Grant & Government Contracting Consulting |
| `training.html` | Door 02 — Training |
| `technical-writing.html` | Door 03 — Technical Writing (Licensing & Credentialing) |
| `business-consulting.html` | Door 04 — Business Consulting |
| `about.html` | About the firm / Jennifer Murchison bio |
| `privacy.html` | Privacy Policy |
| `terms.html` | Terms & Conditions |
| `styles.css` | Shared design system |
| `vercel.json` | Deploy config (clean URLs) |
| `assets/` | Logo variants + headshots (see below) |

### Assets

| File | Use |
|------|-----|
| `mcg-logo.png` | Full-color lockup (original) |
| `mcg-logo-transparent.png` | Header (transparent background) |
| `mcg-logo-reverse.png` | White lockup for the charcoal footer |
| `mcg-monogram.png` | Favicon / square applications |
| `jennifer-environmental.png` | Homepage hero (Var 04) |
| `jennifer-authoritative.png` | Grant & GovCon + Technical Writing (Var 01) |
| `jennifer-engaged.png` | Training (Var 02) |
| `jennifer-approachable.png` | Business Consulting (Var 03) |

## Booking buttons (the strategy call)

| Door | Booking link |
|------|--------------|
| Grant & GovCon | `.../widget/bookings/strategy-call-mcg` |
| Training | `.../widget/bookings/tecpds-support-meeting` |
| Technical Writing | `.../widget/booking/TNnlBfgEX0l8BuX6gzAw` |
| Business Consulting | `.../widget/booking/7NNQY5gtIhHaTiPs9yjq` |

To change a link, open the matching `*.html` file and edit the `href` on the
`.btn-book` anchor. The price is not shown on the pages; it is configured in each booking calendar.

## Editing

- **Door names / order:** the four `.door` blocks in `index.html`.
- **Service copy:** the matching `*.html` file.
- **Brand colors / fonts:** the `:root` block at the top of `styles.css`.

Plain static HTML/CSS — no build step. Open `index.html` directly, or host the
folder on Vercel, GoHighLevel, or any static host.

## Exit Ticket Builder (contractor portal)

Password protected page at `/exit-ticket-builder` (also `/exit-tickets`),
linked as "Contractor Portal" in the homepage footer. The contractor picks a
grade (3, 4, or 5), unit, and lesson (optionally pastes teacher guide pages),
and Claude writes the ticket using that grade's Exit Ticket Builder skill. The
app then builds the scholar ticket and key Word files to the Lawson template
spec, following each grade's own rules:

| Grade | Files | Differences |
|-------|-------|-------------|
| 3 | `G3 U# L# Exit Ticket.docx`, `G3 U# L# Answer Key.docx` | Black band, 6 SCR lines, 2 point rubric |
| 4 | `Lawson Exit Ticket G4 U# L#.docx`, `... Teacher Key.docx` | Maroon band, 5 SCR lines, How to Score It with Must Haves, Q3 and SCR at DOK 3 |
| 5 | `G5 U# L# Exit Ticket.docx`, `G5 U# L# Answer Key.docx` | Maroon band, 6 SCR lines, 2 point rubric, numbered poem lines |

| File | Purpose |
|------|---------|
| `exit-ticket-builder.html` | Sign in, lesson picker, preview, downloads |
| `api/login.js`, `api/logout.js` | Password check and 12 hour signed session cookie |
| `api/lessons.js` | Lesson picker data (signed in only) |
| `api/exit-ticket.js` | Calls Claude, runs quality checks, returns the Word files |
| `api/_lib/skill-g3.md`, `skill-g4.md`, `skill-g5.md` | The skills themselves (server side only, never served) |
| `api/_lib/grades.js` | Per grade layout rules, file names, and key style |
| `api/_lib/docx.js` | Word formatting (fonts, 2 by 2 grids, ruled SCR lines, footer) |
| `api/_lib/checks.js` | Removes dashes, swaps "students" for "scholars", flags issues |

**Vercel environment variables** (Project Settings, Environment Variables):

| Name | Value |
|------|-------|
| `ANTHROPIC_API_KEY` | Claude API key from console.anthropic.com |
| `EXIT_TICKET_PASSWORD` | The portal password. Separate several with commas to give each contractor their own. Changing it signs everyone out. |
| `EXIT_TICKET_MODEL` | Optional. Defaults to `claude-opus-5-5`. |
| `EXIT_TICKET_EFFORT` | Optional. `high` (default), `medium`, or `low`. Lower is faster and cheaper. |

To update a skill, replace `api/_lib/skill-g#.md` with the new `SKILL.md`.

## RISEhigHER CEO Capacity Check (member tool)

Lives at `/rise/capacity` (short link `/capacity`). Hidden from search engines
and left off the public menu. Share it in the Skool classroom under the Scale
phase and in the monthly check in.

Members fill in their hours, commitments, and a new commitment to simulate.
For each commitment they answer three questions (who has to do it, are the
steps the same every time, does it move the business forward) and the tool
decides keep, automate, delegate, reduce, or drop. The rules are in
`decideHandle()` in `rise/capacity.html`; update the instruction sheet if
they change.
Numbers save in their browser as they type. Nothing leaves the device until
they press **Email me my result**. **Save as PDF** uses the browser's print
dialog, so it needs no server.

| File | Purpose |
|------|---------|
| `rise/capacity.html` | The tool |
| `rise/capacity-guide.html` | Member instruction sheet at `/rise/capacity-guide`, linked from the tool |
| `assets/capacity-check-instructions.pdf` | The same sheet as a PDF for the Skool classroom |
| `api/capacity-check.js` | Checks the result, blocks bots, forwards it to GoHighLevel |

**Vercel environment variable**

| Name | Value |
|------|-------|
| `CAPACITY_CHECK_WEBHOOK_URL` | The GoHighLevel Inbound Webhook URL for the workflow below. Until it is set, the Send button tells members sending is not set up yet, and Save as PDF still works. |

**GoHighLevel setup (once)**

1. Settings, Custom Fields, on the Contact: Capacity Status, Capacity Percent,
   Monthly Capacity Hours, Committed Hours, Available Hours, Considering,
   Added Hours, Revenue Per Hour, Last Decision, Last Check Date.
2. Automation, Workflows, new workflow with an **Inbound Webhook** trigger.
   Copy its URL into the Vercel variable above and redeploy.
3. Complete the tool once yourself so GoHighLevel captures a sample.
4. Actions, in order:
   * Create or Update Contact, matched on `email` (also map `firstName`,
     `lastName`, `phone`).
   * Update Contact Field for each custom field, from the incoming keys
     `capacity_status`, `capacity_percent`, `monthly_capacity_hours`,
     `committed_hours`, `available_hours`, `considering`, `added_hours`,
     `revenue_per_hour`, `last_decision`, `last_check_date`.
   * Add Note from `note` (holds the full commitment list).
   * Add Tag: `Capacity Check Completed`.
   * If/Else on Capacity Status: when it is `Reduce commitments` or
     `Reallocate before adding`, Add Tag `Capacity Needs Support`.
   * Send Email to the contact from your branded domain, using the custom
     fields above in the body. Add yourself as BCC for the coach copy.
5. Optional follow up: a second workflow triggered by the tag
   `Capacity Needs Support` that waits a day and offers a coaching session.

The page never sees the webhook URL, so it cannot be copied from the page
source.
