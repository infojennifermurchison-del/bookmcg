# Book MCG — Murchison Consulting Group website

A four-doors homepage. Each door opens to a service page that ends in a
45-minute call booking button (payment collected by the booking calendar,
credited toward the service chosen). The $77.77 price is shown on the site and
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
| `compliance.html` | Door 01, Compliance: choose preaward or post award |
| `grant-govcon.html` | Door 01, preaward: grant writing and government contracting |
| `grant-compliance.html` | Door 01, post award: compliance and reporting |
| `small-business-consulting.html` | Door 02, Business Consulting (business development) |
| `education-consulting.html` | Door 03, Education Consulting: choose training, leaders or charter schools |
| `training.html` | Door 03, staff training and curriculum |
| `trainings-early-childhood.html` | Door 03, child care and TECPDS training |
| `trainings-leaders.html` | Door 03, school and district leaders |
| `charter-school-transformation.html` | Door 03, charter school transformation |
| `community.html` | Door 04, Community: student support, skills training, reading tutoring, parent training |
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
`.btn-book` anchor. The price is shown on the pages, so update them if a calendar price changes.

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

`/members` is the members only home page (old `/rise` links redirect here), `api/_rise/home.html`.
It lists each tool with what it is and when to use it. Add a card there for
every new member tool, and add its pages to `PAGES` in `api/rise.js`.

## RISEhigHER CEO Capacity Check (member tool)

Lives at `/members/capacity` (short link `/capacity`). Members only: every page and
PDF under `/members` is served by `api/rise.js`, which shows a sign in screen until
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
| `api/_rise/capacity.html` | The tool, served at `/members/capacity` |
| `api/_rise/capacity-worksheet.html` | Last Month Worksheet at `/members/capacity-worksheet`, printable landscape |
| `api/_rise/capacity-worksheet.pdf` | The worksheet as a PDF, at `/members/capacity-worksheet.pdf` |
| `api/_rise/capacity-guide.html` | Member instruction sheet at `/members/capacity-guide`, linked from the tool |
| `api/_rise/capacity-guide.pdf` | The same sheet as a PDF, at `/members/capacity-guide.pdf` |
| `api/rise.js`, `api/_lib/member.js` | The member lock |
| `api/capacity-check.js` | Checks the result, blocks bots, forwards it to GoHighLevel |
| `api/capacity-review.js` | The CEO review (Claude) |

**Vercel environment variable**

| Name | Value |
|------|-------|
| `CAPACITY_CHECK_WEBHOOK_URL` | The GoHighLevel Inbound Webhook URL for the workflow below. Until it is set, the Send button tells members sending is not set up yet, and Save as PDF still works. |
| `CAPACITY_REVIEW_CODE` | The RISEhigHER member code that unlocks everything under `/members`, shared in the Skool classroom. Separate several codes with commas. Until it is set, the tools stay locked. |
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

## Funnel Audit and Small Contract Audit: the copy they keep

`api/funnel-answers.js` takes the whole form and the results from `/audit` or `/contract-audit`
and either makes the PDF they download or sends the same thing to GoHighLevel. `api/_lib/doc.js`
turns it into an email and `api/_lib/pdf.js` draws it on paper. The workflow **Funnel Audit: email the
full answers** then emails them to the person and to Jennifer. The results email is a
separate workflow, **Funnel Auditor matched to results page**.

| Vercel variable | What it is |
|---|---|
| `FUNNEL_ANSWERS_WEBHOOK_URL` | That workflow's Inbound Webhook. Without it nobody gets the copy. Keep it in Vercel only, because anyone who has it can send email from this account |

One person gets two copies a day at most. Run `node scripts/check-funnel-answers.mjs`
before publishing. It emails nobody.

## Small Contract Audit (public)

Lives at `/contract-audit`, linked from the grants and contracts page. It is for SLED work
only: cities, counties, school districts, colleges and state agencies, on purchases under
$100,000. It does not cover federal contracting.

| File | What it does |
|---|---|
| `contract-audit.html` | The page |
| `contract-audit.js` | The questions, the marks, the steps and the dollar limits. Change the words here |
| `audit.css` | The look, shared with the Funnel Audit |
| `scripts/check-contract-audit.mjs` | Run it before publishing |

The dollar limits were checked on January 2, 2027. Check them again when the Texas
legislature changes the purchasing rules. The emails use the same GoHighLevel workflow as
the Funnel Audit copy, so there is nothing extra to set in Vercel.

## Résumé Audit (public)

Lives at `/resume-audit` (short link `/resume`), next to the Funnel Audit. It is for
people with no business yet: résumé in, 3 to 5 ranked business ideas out, then a
full plan (Proof, Problem, People, Positioning, Point of Entry, Pipeline) for the
one they choose.

| File | Purpose |
|------|---------|
| `resume-audit.html` | The page |
| `api/resume-audit.js` | The coaching rules, the score, the live search, and the Claude calls |
| `api/_lib/pdf.js`, `api/_lib/logo.png` | Draw the PDF people download |
| `api/_lib/jobs-report-2027.json` | The facts from the World Economic Forum Future of Jobs Report 2027, each with its page number |
| `scripts/check-resume-audit.mjs` | Run `node scripts/check-resume-audit.mjs` before publishing. It uses a pretend Claude, so it costs nothing |

Claude can only pick facts from the facts file, and a link shows only if the live
search returned it. The score is arithmetic in `basePoints` and `demandPoints`:
results 25, proof that people pay 25, the report 20, access to buyers 15,
confidence and interest 10, ease 5. The score key is `KEY`: 70 and up is a strong
start, 50 to 69 is worth testing, under 50 is not yet. Those cutoffs are a judgment
call, not research. `PS` and `FUNNEL` hold the 6 Ps and the five funnel stages.

One full run is five requests to Claude, two of them with live web search, billed
to the account behind `ANTHROPIC_API_KEY`. This page is public, so set a monthly
spending limit in the Claude Console. Nothing in the code can replace that.

**Vercel environment variables**

| Variable | |
|------|---------|
| `RESUME_AUDIT_WEBHOOK_URL` | GoHighLevel Inbound Webhook. Without it the tool works but **leads are not saved** |
| `RESUME_AUDIT_HOURLY_LIMIT` | Optional. Requests per address per hour, default 30 (six full runs). Raise it before a class on shared wifi |
| `RESUME_AUDIT_MODEL`, `RESUME_AUDIT_EFFORT` | Optional. Default `claude-opus-5-5` and `medium` |

The webhook receives `kind` (`results`, `plan`, or `stuck` when the ideas failed),
`tag`, `headline`, `headline_note`,
`first_name`, `email`, `source`, `heard_from`, `wants_training`, `city`, `state`,
`hours`, `startup_money`, `revenue_goal`, `working_now`, `idea`, `one_line`, `buyer`,
`first_offer`, `watch_out`, `proof`, `score`, `score_meaning`, `raise`, `all_ideas`,
and `results` (everything in the PDF, as text, with the résumé lines that back it up).
It never receives the résumé file. GoHighLevel has contact fields named "Resume
Audit ..." for the follow up emails to fill in. The emails are in
`email-templates/resume-audit-nurture.html`. Two workflows use them:
**Resume Audit 1** (the webhook) saves the contact, emails Jennifer a copy, and adds
the tag. **Resume Audit 2** starts on the tag `resume audit`, sends five emails over
ten days, and stops when the person replies. It cannot see Google Calendar bookings.
Keep the webhook address in Vercel only. Anyone who has it can start the emails.

## Speaker Opportunity Board (member tool)

Lives at `/members/speaking` (short link `/speaking`), behind the member code.
Shows open calls for speakers by deadline, with filters, a pitch prompt to copy,
and Saved or Applied marks kept in the member's browser. Closed calls disappear
on their own the day after the deadline. If the list has not been checked in
three weeks, the page says so.

| File | Purpose |
|------|---------|
| `api/_rise/speaking.html` | The page |
| `api/_rise/speaking.json` | The listings. This is the only file a routine update touches |
| `scripts/check-speaking.mjs` | Run `node scripts/check-speaking.mjs` before publishing |

**Updating the list**

1. Search for new calls in the United States across all 18 fields in `fields`.
   The check script prints how many calls each field has. Search the thin ones
   first and aim for at least three in each, so whoever joins finds something.
   Every listing uses those exact field names, or `Any topic`. The words after
   each field are everyday job titles the search box understands.
2. Confirm each one on the organizer's own page, never a roundup. If the call is
   clearly open but no closing date is posted, leave out `deadline` and set
   `deadlineNote` plus `hideAfter` (the day before the event).
   Year round stages use `always: true` with a `deadlineNote`. Skip it if you
   cannot tell that it is open, or if it charges people to speak. Say "not
   confirmed" for any other gap.
3. Recheck listings already on the board, remove closed ones, and add new ones.
   `pay` is `paid`, `possible`, `costs`, `unpaid`, or `unknown`.
4. Set `lastChecked` only when the whole list was rechecked, run the check
   script, and publish.

## Funnel Architect (member tool)

Lives at `/members/funnel` (short link `/funnel`), behind the member code. It
replaces the retired Gemini Gem of the same name. The member enters the answers
from their MVO Blueprint (one audience, one problem, the single win, what the
customer gets), then picks an offer type. **Not sure yet** compares service,
digital, and physical first and lets them choose. The result is all five stages
(Awareness, Interest, Conversion, Core Offer, Community) with a script, the next
action, and what to count for each, plus the review and referral requests.

If the answers hold two audiences or do not match each other, it asks before it
builds. The member can fix the answer or press **My answers are right, keep going**.

Answers save in their browser. They leave the device only when the member presses
the button, which sends them to Claude. **Copy my funnel** copies real tables, so
it pastes into the Google Doc worksheet. Limited to 10 runs per 10 minutes per
visitor. Each run is billed to the account behind `ANTHROPIC_API_KEY`.

| File | Purpose |
|------|---------|
| `api/_rise/funnel.html` | The page |
| `api/funnel-architect.js` | The coaching rules (`SYSTEM`), the answer format, and the Claude call |

**Optional Vercel environment variables:** `FUNNEL_ARCHITECT_MODEL` (defaults to
`claude-opus-5-5`) and `FUNNEL_ARCHITECT_EFFORT` (`low`, `medium` by default, or
`high`).

## The stage filter on /members

Members filter the cards in `api/_rise/home.html` by stage (Foundation, Reach,
Impact, Scale, Expand, Exit) or topic (Faith, Finances, Government contracts).
A tool's filters follow the Skool classroom it is used in, and each card names
that lesson. To add a tool, copy a card, then set `data-for` (one or more filter
names with a space between) and its "In the classroom" line. Expand and
Exit have no tools yet, so they show a short note from `EMPTY` in that file; the
note goes away by itself when a card uses that filter. To link to one
filter, add it to the address: `/members?stage=reach`.

`node scripts/check-tools.mjs` also checks that every card has a real filter,
a classroom link, and a page that exists.

## The eighteen kit tools (member tools)

Rebuilt in December 2026, ten from Jennifer's Canva versions, five from her
Gemini Gems, and three from her ChatGPT GPTs. All of them live behind
the member code and run in the member's browser. They never call a server or an
AI, so they cost nothing to run. Some end with a prompt the member can paste into
an AI of their own.

The Canva niche and founder identity quizzes were left out on purpose. The network
serves people who already have a niche or business and are stuck.

| Page | Tool | Replaces |
|------|------|----------|
| `/members/profit` | Profit Checkup | Business Profit Calculator |
| `/members/product-price` | Product Price Calculator | Product Pricing & Batch Calculator |
| `/members/service-price` | 70/30 Pricing Strategist | 70/30 Transformation Pricing Calculator |
| `/members/quote` | Quote Builder | Universal Pricing Calculator |
| `/members/signature-offer` | Signature Offer Builder | Signature Offer Blueprint Builder |
| `/members/ideal-client` | Ideal Client Finder | Find Your Ideal Client Quiz |
| `/members/ideal-customer` | Ideal Customer Finder | Find Your Ideal Customer Quiz |
| `/members/ebook` | Ebook Prompt Builder | ChatGPT Prompt Generator for Ebooks |
| `/members/sop` | SOP Builder | SOP Generator |
| `/members/capability` | Capability Statement Builder | GovContractSync |
| `/members/quarterly-review` | Quarterly Review | Quarterly Business Review Strategist (Gem) |
| `/members/lead-magnet` | Interactive Lead Magnet Builder | Interactive Lead Magnet Specialist (Gem) |
| `/members/nurture` | W.A.R.N. Email Sequence Builder | Nurture Email Sequence Generator (Gem) |
| `/members/workshop` | Workshop Architect | Workshop Architect (Gem) |
| `/members/content-planner` | Content Planner | Anchor Statement & Content Pillar Generator (Gem) |
| `/members/mvo-blueprint` | MVO Blueprint Builder | MVO Blueprint Generator (GPT) |
| `/members/success-path` | Success Path Builder | MVO Framework Builder (GPT) |
| `/members/referral-partners` | Referral Partner Planner | Partner Architect (GPT) |

The blueprint answers carry forward on the same device. `success-path` and
`funnel` read `rise_mvo_blueprint_v1` when the member has not typed anything there
yet, so keep the field ids in `mvo-blueprint.html` the same.

`nurture` writes to a whole list and does not need the CRM. The CRM's prompt
(`buildPrompt_` in `api/_rise/crm/Code.gs`) writes to one person. Both use the
W.A.R.N. method, so change the method in both places. The scripture in
`quarterly-review.html` is the NLT; check the wording before changing a verse.

Each page in `api/_rise/` is only its questions and a `build()` function.
`kit.js` draws the form, checks the answers, saves them on the device, and
handles copy and PDF. `kit.css` is the shared look. The comment at the top of
`kit.js` explains the field and answer types. To add a tool, copy a small page
such as `profit.html`, then add it to `PAGES` in `api/rise.js` and give it a card.

**Checks:** `node scripts/check-tools.mjs` runs the math and the rules with made up
answers. Run it before publishing a change to any of them.

**Codes in the Capability Statement Builder:** the NAICS and NIGP lists are in
`capability.html`. A 2027 NAICS revision was proposed in July 2026. When it is
final, recheck the list.

## RISEhigHER CRM (member tool)

A Google Sheet CRM with a personal nurture series that sends from each member's
own Gmail through Google Apps Script. No API key and no outside service: for each
person, the member copies a W.A.R.N. prompt (built from Settings plus that
person's "What They Want Help With" and "What I Remember," both required) into
her own AI account, then pastes the AI's emails and texts back. The CRM puts them
on the Messages tab with send dates and sends each email on its day. Texts are
never sent by a tool: each morning the member gets one email with a card per text
due, and "Text her" opens `/text`, which copies the text and opens Google Voice so
she sends it herself (Google Voice does not allow automated or bulk texting). The
script lives inside each member's copy of the sheet and runs under her account.

| File | Purpose |
|------|---------|
| `api/_rise/crm/Code.gs` | The Apps Script: builds the tabs, writes the W.A.R.N. prompt, reads pasted messages, runs the daily send, checks replies, handles STOP, sends the morning text cards |
| `api/_rise/crm/appsscript.json` | The script manifest: this spreadsheet only, send mail, Gmail read only for reply checks, triggers, dialogs |
| `text.html` | Public tap to text page at `/text`. The number and text ride after `#`, so they never reach the server |
| `api/_rise/crm-setup.html` | Member setup guide at `/members/crm-setup` (members only) |
| `api/_rise/crm-setup.pdf` | The same guide as a PDF at `/members/crm-setup.pdf` |

**Vercel environment variable:** `CRM_TEMPLATE_URL` is the template's "make a copy"
link (it ends in `/copy`). Until it is set, the guide's button says the link is
coming soon.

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

**How it behaves:** Saving pasted messages checks the row still matches, the
email is valid, the person is not unsubscribed, and every turned on plan message
is present; it then cancels any old waiting messages and sets Nurture to
Sending. Each daily run at the send hour checks replies and STOP, sends at most
one due email per person (default cap 40 a day, under the Apps Script limit of
100 recipients a day on free Gmail), and emails the member her text cards (texts
stay listed for 3 days unless marked Texted or Skipped). A reply sets Replied and
holds the rest; Resume shifts the held dates so the next one goes today. Every
email gets the business name, mailing address, and a reply STOP line. The
member is told plainly that the CRM cannot know whether an email was delivered
or read; the only signal is a reply.

## Client business dashboard

Lives at `/dashboard`. Jennifer gives a client a temporary code. It works once, within
14 days, and only to pick an email and password of their own, which they sign in with
from then on. Each client sees only their own plan, sales, expenses, promises and checks. The coach code
opens every client on one screen, adds clients, makes new codes and closes access.
**Practice with made up numbers** needs no code and saves nothing. Add `#practice`
to the address to also see the coach view with made up clients.

Entries are kept in one Google Sheet per client in Jennifer's Drive, so Jennifer and
Claude can read and edit them there. Clients never open the sheets. The unit math
always rounds up, from Jennifer's revenue unit goals lesson.

Passwords are stored only as a salted scrypt result, so nobody can read one. Five wrong
tries lock that client for 15 minutes, and one network gets 30 tries in 15 minutes. A new
code clears the old password and signs the client out everywhere. Clients who pick the
same password do not clash, because each signs in with their own email.

| File | Purpose |
|------|---------|
| `dashboard.html` | The page. It holds no client data |
| `dashboard-help.html`, `assets/dashboard-how-to.mp4` | The how to video and the steps for putting it on a phone. No sign in needed |
| `dashboard.webmanifest`, `assets/dashboard-icon-*.png` | The name and icon a phone uses on the home screen |
| `dashboard-sample.json` | The made up businesses used for practice |
| `api/dashboard.js` | Codes, sign in, and the only path to the sheets. The client always comes from the signed cookie, never the request |
| `api/_dashboard/Code.gs`, `appsscript.json` | The Apps Script that reads and writes the sheets |
| `scripts/check-dashboard.mjs` | Run `node scripts/check-dashboard.mjs` before publishing a change. Add `--serve` to try it on your computer |

**Leadership clients** lead others and do not run a business, so they get one small screen:
classrooms visited, three percentages against the month before, the next teacher training and
three promises. They answer five questions before each meeting at `/dashboard#update`, which
opens the form. The coach picks Leadership when adding the client. What makes it a leadership
dashboard is the `Classroom walks` tab in that client's sheet. Training dates and meeting
dates are typed into the sheet.

**Vercel environment variables**

| Name | Value |
|------|-------|
| `DASHBOARD_SCRIPT_URL` | The Apps Script web app address, ending in `/exec` |
| `DASHBOARD_SECRET` | The connection key from the sheet menu. Changing it means every client needs a new code |
| `DASHBOARD_COACH_CODE` | Jennifer's own code, at least 12 letters and numbers. Changing it signs everyone out |

Until all three are set, the page says it is not open yet and practice still works.

**Setup, once**

1. Make a new Google Sheet named `MCG Client Dashboards`. Extensions, Apps Script.
2. Paste in `Code.gs`. In Project Settings show the manifest, then paste in `appsscript.json`. Save.
3. Reload the sheet. Menu MCG Dashboards, Set up. Allow it, then copy the key into Vercel.
4. In Apps Script choose Deploy, New deployment, Web app. Execute as: Me. Who has access: Anyone. Copy the address into Vercel.
5. Add the coach code in Vercel and redeploy. Open `/dashboard` and sign in with it.

"Anyone" lets bookmcg.com reach the script. Every request without the connection key is refused.
After a change to `Code.gs`, use Deploy, Manage deployments, Edit, New version, so the address stays the same.
