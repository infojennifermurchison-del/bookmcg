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

## RISEhigHER member tools portal

`/rise` (short link `/members`) is the members only home page, `api/_rise/home.html`.
It lists each tool with what it is and when to use it. Add a card there for
every new member tool, and add its pages to `PAGES` in `api/rise.js`.

## RISEhigHER CEO Capacity Check (member tool)

Lives at `/rise/capacity` (short link `/capacity`). Members only: every page and
PDF under `/rise` is served by `api/rise.js`, which shows a sign in screen until
the member enters the code in `CAPACITY_REVIEW_CODE`. The real files live in
`api/_rise/`, which is never served directly. Members stay signed in for 30 days
on that device; changing the code signs everyone out. If the variable is not
set, everything stays locked. Hidden from search engines and left off the public
menu. Share it in the Skool classroom under the Scale
phase and in the monthly check in.

Members fill out the Last Month Worksheet, then enter their week (life hours,
business hours, hours kept empty) and each activity from last month: its role
(makes money, brings in leads, supports another activity, protects me), minutes,
times, and the dollars or leads it brought in. Support rows point at the activity
they serve, and their hours roll into that activity's "real hours", so the tool
shows dollars per real hour and hours per lead. Two questions per row (who has to
do it, could you write the steps down) let the tool decide keep, automate,
delegate, or reduce. The rules are in `decideCall()` in `api/_rise/capacity.html`;
update the instruction sheet if they change.

The optional **CEO review** (`api/capacity-review.js`) sends the entries and a
short business description to Claude and returns a coaching review: a call per
activity, whether to hire a part time helper and at what top hourly rate, a call
on the new commitment, three moves, and answers to double check. It needs the member sign in and is limited to 6 runs per 10 minutes per visitor. Each run is billed
to the Anthropic account behind `ANTHROPIC_API_KEY`.

Numbers save in their browser as they type. They leave the device only when the
member presses **Get my CEO review** or **Email me my result**. **Save as PDF**
uses the browser's print dialog, so it needs no server.

| File | Purpose |
|------|---------|
| `api/_rise/capacity.html` | The tool, served at `/rise/capacity` |
| `api/_rise/capacity-worksheet.html` | Last Month Worksheet at `/rise/capacity-worksheet`, printable landscape |
| `api/_rise/capacity-worksheet.pdf` | The worksheet as a PDF, at `/rise/capacity-worksheet.pdf` |
| `api/_rise/capacity-guide.html` | Member instruction sheet at `/rise/capacity-guide`, linked from the tool |
| `api/_rise/capacity-guide.pdf` | The same sheet as a PDF, at `/rise/capacity-guide.pdf` |
| `api/rise.js`, `api/_lib/member.js` | The member lock |
| `api/capacity-check.js` | Checks the result, blocks bots, forwards it to GoHighLevel |
| `api/capacity-review.js` | The CEO review (Claude) |

**Vercel environment variable**

| Name | Value |
|------|-------|
| `CAPACITY_CHECK_WEBHOOK_URL` | The GoHighLevel Inbound Webhook URL for the workflow below. Until it is set, the Send button tells members sending is not set up yet, and Save as PDF still works. |
| `CAPACITY_REVIEW_CODE` | The RISEhigHER member code that unlocks everything under `/rise`, shared in the Skool classroom. Separate several codes with commas. Until it is set, the tools stay locked. |
| `CAPACITY_REVIEW_MODEL` | Optional. Defaults to `claude-opus-5-5`. |
| `CAPACITY_REVIEW_EFFORT` | Optional. `low`, `medium`, or `high` (default). Lower is faster and cheaper. |
| `ANTHROPIC_API_KEY` | Already set for the Exit Ticket Builder; the review reuses it. |

**GoHighLevel setup (once)**

1. Settings, Custom Fields, on the Contact: Capacity Status, Capacity Percent,
   Monthly Capacity Hours, Committed Hours, Available Hours, Considering,
   Added Hours, Revenue Per Hour, Last Decision, Last Check Date, and for v2
   Last Month Revenue, Last Month Leads, Dollars Per Hour, Hire Recommended,
   AI Summary (a large text field).
2. Automation, Workflows, new workflow with an **Inbound Webhook** trigger.
   Copy its URL into the Vercel variable above and redeploy.
3. Complete the tool once yourself so GoHighLevel captures a sample.
4. Actions, in order:
   * Create or Update Contact, matched on `email` (also map `firstName`,
     `lastName`, `phone`).
   * Update Contact Field for each custom field, from the incoming keys
     `capacity_status`, `capacity_percent`, `monthly_capacity_hours`,
     `committed_hours`, `available_hours`, `considering`, `added_hours`,
     `revenue_per_hour`, `last_decision`, `last_check_date`,
     `last_month_revenue`, `last_month_leads`, `dollars_per_hour`,
     `hire_recommended` (Yes or No), `ai_summary`.
   * Add Note from `note` (holds the full commitment list).
   * Add Tag: `Capacity Check Completed`.
   * If/Else on Capacity Status: when it is `Reduce commitments` or
     `Reallocate before adding`, Add Tag `Capacity Needs Support`.
   * If/Else on `hire_recommended` equals `Yes`: Add Tag
     `Capacity Hire Recommended`.
   * Send Email to the contact from your branded domain, using the custom
     fields above in the body. Add yourself as BCC for the coach copy.
5. Optional follow up: a second workflow triggered by the tag
   `Capacity Needs Support` that waits a day and offers a coaching session.

The page never sees the webhook URL, so it cannot be copied from the page
source.

## RISEhigHER CRM (member tool)

A Google Sheet CRM with a nurture email series that sends from each member's own
Gmail through Google Apps Script. Each morning the AI writer (`api/crm-draft.js`)
drafts every email that is due, plus a short text when the person has a phone
number. Nothing sends until the member approves it, and texts are never sent by
a tool: the member taps "Text her," which opens `/text`, copies the text, and
opens Google Voice so she sends it herself (Google Voice does not allow
automated or bulk texting). The script lives inside each member's copy of the
sheet and runs under their Google account.

| File | Purpose |
|------|---------|
| `api/_rise/crm/Code.gs` | The Apps Script: builds the tabs, runs the daily send, checks replies, handles STOP |
| `api/_rise/crm/appsscript.json` | The script manifest: narrow scopes, Gmail read only for reply checks |
| `api/crm-draft.js` | The AI writer. POST with the member's code; gets first name, stage, came from, topic, next step, and the email plan. Never a last name, email, or phone. Stores nothing |
| `text.html` | Public tap to text page at `/text`. The number and text ride after `#`, so they never reach the server |
| `api/_rise/crm-setup.html` | Member setup guide at `/rise/crm-setup` (members only) |
| `api/_rise/crm-setup.pdf` | The same guide as a PDF at `/rise/crm-setup.pdf` |

**Vercel environment variables:** `CRM_TEMPLATE_URL` is the template's "make a copy"
link (it ends in `/copy`). Until it is set, the guide's button says the link is
coming soon. The AI writer uses `ANTHROPIC_API_KEY` and accepts any code in
`CAPACITY_REVIEW_CODE` (give each member her own code there and she pastes it
into her Settings tab). Optional: `CRM_DRAFT_MODEL` (default claude-opus-5-5) and
`CRM_DRAFT_EFFORT` (default low, for speed).

**Build the master template (once)**

1. Signed in to the account that should own it, open sheets.new and name the
   sheet `RISEhigHER CRM`.
2. Extensions, Apps Script. Rename the project `RISEhigHER CRM` (members see this
   name on Google's permission screen).
3. Replace the starter code with `Code.gs`.
4. Project Settings (the gear), check "Show appsscript.json manifest file in
   editor". Back in the editor, replace `appsscript.json` with ours. Save.
5. Reload the sheet. Menu RISEhigHER CRM, then 1. Set up my CRM, and allow it.
   Delete the empty Sheet1 tab. Leave Settings blank, add no contacts, and do not
   turn on sending in the template.
6. Share, General access, Anyone with the link, Viewer. Copy the link, replace
   everything after the long ID with `/copy`, and save it as `CRM_TEMPLATE_URL`.

**How it behaves:** Nurture set to Start schedules email 1. Each daily run (an
hour before the send hour) checks replies, writes a draft for everyone due
(default cap 40, under the Apps Script limit of 100 recipients a day on free
Gmail) onto the Drafts tab, and emails the member one morning email of cards.
Approve opens the member's own web app (deployed from her copy, Execute as Me,
Anyone), shows the email, and sends it on a second tap so link scanners cannot
approve anything. Drafts set to Approved on the sheet send within the hour. A
reply or STOP cancels waiting drafts; STOP replies are remembered. Every email
gets the business name, mailing address, and a reply STOP line. If the AI is
unreachable or the code is wrong, drafts come from the Nurture Emails tab as
written, still waiting for approval.
