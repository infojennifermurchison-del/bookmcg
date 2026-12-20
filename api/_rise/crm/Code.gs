/**
 * RISEhigHER CRM
 * Murchison Consulting Group
 *
 * A Google Sheet CRM. For each person, the member copies a W.A.R.N. prompt
 * (built from her settings, what the person wants help with, and what she
 * remembers about them), pastes it into her own AI account, and pastes the
 * answer back. The CRM then sends each email on its date from her own Gmail,
 * stops when the person replies or says STOP, and emails her each morning
 * with the texts that are due. She sends every text herself from her phone.
 *
 * No server, no AI bill, no stored passwords. Everything stays in her Google
 * account.
 *
 * Tabs: Start Here, Contacts, Messages, Series Plan, Settings, Send Log.
 * Menu: RISEhigHER CRM.
 */

const APP = 'RISEhigHER CRM';
const TAB = {
  start: 'Start Here',
  contacts: 'Contacts',
  messages: 'Messages',
  plan: 'Series Plan',
  settings: 'Settings',
  log: 'Send Log',
};

const C = {
  first: 0, last: 1, email: 2, phone: 3, stage: 4, from: 5, topic: 6, nextStep: 7, remember: 8,
  followUp: 9, nurture: 10, nextEmail: 11, nextDate: 12, sentCount: 13, lastSent: 14, watchSince: 15, added: 16,
};
const CONTACT_HEADERS = [
  'First Name', 'Last Name', 'Email', 'Phone', 'Stage', 'Came From', 'What They Want Help With', 'Next Step', 'What I Remember',
  'Follow Up Date', 'Nurture', 'Next Email', 'Next Send Date', 'Emails Sent', 'Last Sent On', 'Watching Replies Since', 'Date Added',
];
const MEMBER_COLS = 11;          // A to K are the member's to edit
const STAGES = ['New lead', 'Talking', 'Booked a call', 'Client', 'Not right now'];
const NURTURE = ['Sending', 'Paused', 'Resume', 'Replied', 'Unsubscribed', 'Finished', 'Fix email', 'Needs messages'];

const M = { name: 0, email: 1, phone: 2, n: 3, date: 4, subject: 5, body: 6, text: 7, status: 8, textStatus: 9, sentAt: 10 };
const MESSAGE_HEADERS = ['Name', 'Email', 'Phone', 'Message #', 'Send On', 'Email Subject', 'Email Message', 'Text Message',
  'Email Status', 'Text Status', 'Sent At'];
const EMAIL_STATUS = ['Waiting', 'Sent', 'Held', 'Cancelled', 'Not sent'];
const TEXT_STATUS = ['Texted', 'Skipped', 'Cancelled'];
const TEXT_DAYS = 3;             // a text stays on your morning email for 3 days

const PLAN_HEADERS = ['Message #', 'Wait Days', 'What This Message Does', 'Turned On'];
const DEFAULT_PLAN = [
  [1, 0, 'Thank them for connecting, in a way that shows I was listening. Teach one warning sign that their goal is slipping, then one action step for when it shows up, backed by research or what I have my clients try. Close with a low pressure way to work with me.'],
  [2, 3, 'A second warning sign tied to their goal, and one action step for it. Back it with one thing that has always worked for me. Low pressure invite.'],
  [3, 4, 'A third warning sign. Say kindly what it costs if they keep ignoring it, then one action step backed by research or a client example. Low pressure invite.'],
  [4, 5, 'A fourth warning sign and its action step. Then a clear, friendly invitation to book a call with my booking link or reply with my reply word.'],
  [5, 7, 'Close the loop. Name the one sign that matters most for their goal, give the one action step to remember, and leave the door open. Invite them to reply anytime.'],
];

const LOG_HEADERS = ['When', 'Name', 'Email', 'Message #', 'Subject', 'Result'];

const SETTINGS = [
  ['my_name', 'Your name', '', 'How you sign your emails, and the sender name people see.'],
  ['business', 'Business name', '', 'Shows at the bottom of every email.'],
  ['booking_link', 'Booking link', '', 'Your calendar link for booking a call.'],
  ['address', 'Mailing address', '', 'Required by law at the bottom of marketing email. A PO box is fine.'],
  ['reply_to', 'Reply to email (optional)', '', 'Leave blank to get replies at the Gmail you send from.'],
  ['help_with', 'What you help people with', '', 'One sentence, like "I help moms who run a home bakery price their cakes so they make a profit."'],
  ['signs', 'Warning signs you see', '', 'From your W.A.R.N. Worksheet: what people go through one to three months before they need you, in their words. Leave blank and the AI will suggest some.'],
  ['go_to', 'Your go to fixes', '', 'What you have your clients try, and one thing that has always worked for you. A few short lines. The AI uses these to build trust in each email. Leave blank and the AI will suggest some, and list them for you to check.'],
  ['reply_word', 'Your reply word', '', 'The one word people reply with to get help, like PLAN or BUDGET.'],
  ['my_voice', 'How you sound', '', 'A few words, like "warm, a little funny, faith filled, short sentences."'],
  ['send_hour', 'Send hour', '9 AM', 'About when each day your emails go out and your text list arrives.'],
  ['max_per_day', 'Most emails per day', 40, 'A free Gmail account can send to about 100 people a day from a script. Keep this well under that.'],
  ['stop_on_reply', 'Stop when someone replies', 'Yes', 'When a person replies, their emails stop so you can answer them yourself.'],
  ['summary', 'Email me each morning', 'Yes', 'Your texts for the day, who replied, and who to follow up with. Choose No to skip it on days with no texts.'],
  ['sending', 'Daily sending', 'Off', 'Use the RISEhigHER CRM menu to turn this on or off.'],
];
const YELLOW_SETTINGS = ['my_name', 'business', 'booking_link', 'address', 'reply_to', 'help_with', 'signs', 'go_to', 'reply_word', 'my_voice'];
const HOURS = ['6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM'];

const TEXT_PAGE = 'https://www.bookmcg.com/text';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAVY = '#0D3B66', TEAL = '#00A0A8', LEMON = '#FFD83D', TINT = '#F6F8FA', SKY_TINT = '#E6F6F7', MUTED = '#586573';

const WARNING = 'Once your emails go out on their own, you will not know if a person got them or read them. An email can land in spam or sit unopened, and the CRM cannot tell you. The only sign is a reply. When someone goes quiet, your texts and your follow up dates are how you check in personally.';

/* ---------------- Menu ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP)
    .addItem('1. Set up my CRM (first time only)', 'setupCrm')
    .addItem('2. Turn on daily sending', 'turnOnSending')
    .addSeparator()
    .addItem('Copy the AI prompt for the selected person', 'showPrompt')
    .addItem('Paste messages for the selected person', 'showPaste')
    .addItem('Send me a test of the selected person\'s emails', 'sendTestToMe')
    .addSeparator()
    .addItem('Send emails that are due right now', 'sendDueNow')
    .addItem('Turn off daily sending', 'turnOffSending')
    .addToUi();
}

/* Stamps Date Added the moment you type a new person on the Contacts tab.
   A simple trigger: it needs no permission and touches only that column. */
function onEdit(e) {
  try {
    const r = e && e.range;
    if (!r) return;
    const sh = r.getSheet();
    if (sh.getName() !== TAB.contacts || r.getLastRow() < 2 || r.getColumn() > MEMBER_COLS) return;
    const top = Math.max(2, r.getRow());
    const n = r.getLastRow() - top + 1;
    const rows = sh.getRange(top, 1, n, CONTACT_HEADERS.length).getValues();
    const tz = tz_(sh.getParent());
    const today = dateFromKey_(dayKey_(new Date(), tz), tz);
    let changed = false;
    const added = rows.map((row) => {
      if (!row[C.added] && (row[C.first] || row[C.last] || row[C.email])) { changed = true; return [today]; }
      return [row[C.added]];
    });
    if (changed) sh.getRange(top, C.added + 1, n, 1).setValues(added);
  } catch (err) {
    // Never get in the way of typing. The daily run fills any date this misses.
  }
}

/* ---------------- Setup ---------------- */

function setupCrm() {
  const ss = SpreadsheetApp.getActive();
  buildStartHere_(ss);
  buildContacts_(ss);
  buildMessages_(ss);
  buildPlan_(ss);
  buildSettings_(ss);
  buildLog_(ss);
  ss.setActiveSheet(ss.getSheetByName(TAB.settings));
  alert_('Your CRM is ready.\n\nNext: fill in the yellow boxes on the Settings tab, then follow the steps on the Start Here tab.');
}

function getOrMake_(ss, name, index) {
  let sh = ss.getSheetByName(name);
  const isNew = !sh;
  if (isNew) sh = ss.insertSheet(name, index);
  return { sh, isNew };
}

function styleHeader_(range, color) {
  range.setBackground(color || NAVY).setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontFamily('Poppins').setVerticalAlignment('middle').setWrap(true);
}

const START_LINES = [
  'RISEhigHER CRM',
  'Your contacts, your follow up emails, and your texts, in one sheet. You write each person\'s messages with your own AI and the W.A.R.N. method. The CRM sends the emails on their dates from your own Gmail, and tells you each morning who to text.',
  '',
  'First time only',
  '1. Settings tab: fill in the yellow boxes. Your mailing address is required by law at the bottom of marketing email. A PO box is fine. Use your W.A.R.N. Worksheet for your warning signs and reply word.',
  '2. Menu RISEhigHER CRM, then "Turn on daily sending." Google will ask you to allow the CRM. Choose your account, click Advanced, then Go to RISEhigHER CRM, then Allow.',
  '',
  'For each new person (about 5 minutes)',
  '1. Contacts tab: add their name, email, phone if they gave it, stage, what they want help with, their next step, and What I Remember. The last two make your messages personal.',
  '2. Click their row. Menu RISEhigHER CRM, then "Copy the AI prompt for the selected person." Click Copy.',
  '3. Open your own AI (ChatGPT, Claude, or Gemini, free is fine). Paste the prompt and send it. Read what it writes and ask it to fix anything that does not sound like you.',
  '4. Copy the AI\'s whole answer, all of the emails and texts at once. Back in your sheet, click their row, then menu "Paste messages for the selected person." Paste everything into the one box and click Save. The CRM gives each email its own row on the Messages tab, with its name, email, phone, and send date filled in for you.',
  '5. That is it. Their emails go out on their dates. Want to see them first? Use "Send me a test of the selected person\'s emails."',
  '',
  'Every morning',
  'You get one email with a card for each person who has a text due. Tap Text her. Your text is copied and Google Voice opens. Start a message to their number, paste, and send it yourself.',
  'When someone replies, their emails stop and Nurture changes to Replied. Answer them yourself. That is the whole point. To continue their emails later, set Nurture to Resume. To pause, set Paused.',
  '',
  'Know this before you start',
  WARNING,
  '',
  'Protect people\'s trust',
  'What I Remember is a friendly detail, like "met at the vendor fair, makes wedding cakes." Never write what someone shared with you in confidence. It goes into the prompt you paste into your AI.',
  'Only email people who said yes to hearing from you. Only text people who gave you their number.',
  'If someone replies STOP, the CRM marks them Unsubscribed and never emails them again. Do not change that back.',
];
const START_HEADS = [4, 8, 15, 19, 22];
const START_LEMON_ROWS = [20, 23];

function buildStartHere_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.start, 0);
  if (!isNew) return;
  const lines = START_LINES.map((l) => [l]);
  sh.getRange(1, 1, lines.length, 1).setValues(lines).setWrap(true).setFontFamily('Source Sans 3').setFontSize(11).setVerticalAlignment('top');
  sh.setColumnWidth(1, 760);
  sh.getRange('A1').setFontFamily('Poppins').setFontSize(20).setFontWeight('bold').setFontColor(NAVY);
  sh.getRange('A2').setFontColor(MUTED);
  START_HEADS.forEach((r) => sh.getRange(r, 1).setFontFamily('Poppins').setFontWeight('bold').setFontColor(TEAL).setFontSize(12));
  START_LEMON_ROWS.forEach((r) => sh.getRange(r, 1).setBackground(LEMON));
  sh.setHiddenGridlines(true);
}

function buildContacts_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.contacts, 1);
  if (!isNew) return;
  sh.getRange(1, 1, 1, CONTACT_HEADERS.length).setValues([CONTACT_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, MEMBER_COLS));
  styleHeader_(sh.getRange(1, MEMBER_COLS + 1, 1, CONTACT_HEADERS.length - MEMBER_COLS), MUTED);
  sh.setFrozenRows(1);
  sh.setFrozenColumns(2);
  sh.setRowHeight(1, 36);
  [110, 120, 220, 120, 130, 130, 200, 180, 260, 120, 130, 90, 120, 100, 150, 170, 110].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const rows = 1000;
  const v = (list) => SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
  sh.getRange(2, C.stage + 1, rows, 1).setDataValidation(v(STAGES));
  sh.getRange(2, C.nurture + 1, rows, 1).setDataValidation(v(NURTURE));
  sh.getRange(2, C.topic + 1, rows, 1).setWrap(true);
  sh.getRange(2, C.remember + 1, rows, 1).setWrap(true);
  sh.getRange(2, C.followUp + 1, rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build()).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, C.nextDate + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, C.lastSent + 1, rows, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
  sh.getRange(2, C.watchSince + 1, rows, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
  sh.getRange(2, C.added + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, MEMBER_COLS + 1, rows, CONTACT_HEADERS.length - MEMBER_COLS).setBackground(TINT).setFontColor(MUTED);
  sh.getRange(1, C.topic + 1).setNote('In a few words, like "pricing her cakes" or "getting out of debt". The AI ties every message to this.');
  sh.getRange(1, C.nextStep + 1).setNote('What they agreed to do next, like "book a call" or "read the guide".');
  sh.getRange(1, C.remember + 1).setNote('A friendly detail, like "met at the vendor fair, makes wedding cakes." Never what they shared with you in confidence.');
  sh.getRange(1, C.nurture + 1).setNote('Pasting their messages sets this to Sending. Paused stops them. Resume continues after a reply. The CRM sets the rest.');
  sh.getRange(1, C.added + 1).setNote('Fills in by itself the moment you type a new person.');
  sh.getRange(1, C.followUp + 1).setNote('Your own reminder to reach out personally. It turns yellow when the day comes.');
  const fu = sh.getRange(2, C.followUp + 1, rows, 1);
  const nu = sh.getRange(2, C.nurture + 1, rows, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($J2<>"",$J2<=TODAY())').setBackground(LEMON).setRanges([fu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Replied').setBackground(SKY_TINT).setFontColor(NAVY).setBold(true).setRanges([nu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Fix email').setBackground(LEMON).setBold(true).setRanges([nu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Needs messages').setBackground(LEMON).setBold(true).setRanges([nu]).build(),
  ]);
}

function buildMessages_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.messages, 2);
  if (!isNew) return;
  sh.getRange(1, 1, 1, MESSAGE_HEADERS.length).setValues([MESSAGE_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, MESSAGE_HEADERS.length - 1));
  styleHeader_(sh.getRange(1, MESSAGE_HEADERS.length, 1, 1), MUTED);
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 36);
  [140, 200, 120, 80, 110, 240, 460, 300, 110, 110, 150].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const rows = 3000;
  sh.getRange(2, 1, rows, MESSAGE_HEADERS.length).setVerticalAlignment('top');
  sh.getRange(2, M.body + 1, rows, 2).setWrap(true);
  sh.getRange(2, M.date + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, M.sentAt + 1, rows, 1).setNumberFormat('mmm d, yyyy h:mm am/pm').setBackground(TINT).setFontColor(MUTED);
  const v = (list) => SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
  sh.getRange(2, M.status + 1, rows, 1).setDataValidation(v(EMAIL_STATUS));
  sh.getRange(2, M.textStatus + 1, rows, 1).setDataValidation(v(TEXT_STATUS));
  sh.getRange(1, M.name + 1).setNote('Name, Email, Phone, and Send On fill in for you from the Contacts tab when you paste their messages. Make changes to a person on the Contacts tab.');
  sh.getRange(1, M.date + 1).setNote('Filled in for you: message 1 goes out the day they were added (or today, if that day has passed), then the Wait Days on your Series Plan. Change a date here if you like.');
  sh.getRange(1, M.subject + 1).setNote('Edit anything before it sends.');
  sh.getRange(1, M.text + 1).setNote('You send this yourself from your phone. Tap Text her in your morning email.');
  sh.getRange(1, M.status + 1).setNote('Waiting sends on its date. Held means paused or they replied. Cancelled never sends.');
  sh.getRange(1, M.textStatus + 1).setNote('Optional. Mark Texted or Skipped and it leaves your morning email. Otherwise it drops off after 3 days.');
  const st = sh.getRange(2, M.status + 1, rows, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Sent').setBackground(SKY_TINT).setFontColor(NAVY).setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Not sent').setBackground(LEMON).setBold(true).setRanges([st]).build(),
  ]);
}

function buildPlan_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.plan, 3);
  if (!isNew) return;
  sh.getRange(1, 1, 1, PLAN_HEADERS.length).setValues([PLAN_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, PLAN_HEADERS.length));
  const rows = DEFAULT_PLAN.map((p) => p.concat(['Yes']));
  sh.getRange(2, 1, rows.length, PLAN_HEADERS.length).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(2, 4, 20, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
  sh.setFrozenRows(1);
  [90, 80, 620, 90].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(1, 2).setNote('Days after the message before it. Message 1 with 0 goes out the first send hour after you paste.');
  sh.getRange(1, 3).setNote('Your AI prompt uses this to plan each email and text. Change the words to fit your business. Your messages are written by your own AI.');
}

function buildSettings_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.settings, 4);
  if (!isNew) return;
  sh.getRange(1, 1, 1, 3).setValues([['Setting', 'Your answer', 'What it is for']]);
  styleHeader_(sh.getRange(1, 1, 1, 3));
  const rows = SETTINGS.map((s) => [s[1], s[2], s[3]]);
  const rowOf = (key) => 2 + SETTINGS.findIndex((s) => s[0] === key);
  sh.getRange(2, 1, rows.length, 3).setValues(rows).setWrap(true).setVerticalAlignment('middle');
  sh.getRange(2, 1, rows.length, 1).setFontWeight('bold').setFontColor(NAVY);
  YELLOW_SETTINGS.forEach((k) => sh.getRange(rowOf(k), 2).setBackground('#FFF6C7'));
  sh.getRange(2, 3, rows.length, 1).setFontColor(MUTED);
  const list = (vals) => SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(false).build();
  sh.getRange(rowOf('send_hour'), 2).setDataValidation(list(HOURS));
  sh.getRange(rowOf('stop_on_reply'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('summary'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('max_per_day'), 2).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, 90).setAllowInvalid(false).build());
  sh.getRange(rowOf('sending'), 2).setBackground(TINT).setFontWeight('bold');
  sh.setFrozenRows(1);
  [210, 340, 460].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildLog_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.log, 5);
  if (!isNew) return;
  sh.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, LOG_HEADERS.length));
  sh.setFrozenRows(1);
  [150, 160, 220, 80, 280, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(2, 1, 2000, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
}

/* ---------------- Settings and helpers ---------------- */

function readSettings_(ss) {
  const sh = ss.getSheetByName(TAB.settings);
  if (!sh) throw new Error('The Settings tab is missing. Use the menu: Set up my CRM.');
  const vals = sh.getRange(2, 1, Math.max(SETTINGS.length, sh.getLastRow() - 1), 2).getValues();
  const byLabel = {};
  vals.forEach((r) => { byLabel[String(r[0]).trim()] = r[1]; });
  const out = {};
  SETTINGS.forEach((s) => { const v = byLabel[s[1]]; out[s[0]] = (v === '' || v == null) ? s[2] : v; });
  out.max_per_day = Math.max(1, Math.min(90, Number(out.max_per_day) || 40));
  out.stop_on_reply = String(out.stop_on_reply) !== 'No';
  out.summary = String(out.summary) !== 'No';
  return out;
}

function setSetting_(ss, key, value) {
  const sh = ss.getSheetByName(TAB.settings);
  const s = SETTINGS.find((x) => x[0] === key);
  if (!sh || !s) return;
  const labels = sh.getRange(2, 1, Math.max(1, sh.getLastRow() - 1), 1).getValues();
  const i = labels.findIndex((r) => String(r[0]).trim() === s[1]);
  if (i >= 0) sh.getRange(2 + i, 2).setValue(value);
}

function missingSettings_(st) {
  const miss = [];
  if (!String(st.my_name).trim()) miss.push('Your name');
  if (!String(st.business).trim()) miss.push('Business name');
  if (!String(st.address).trim()) miss.push('Mailing address');
  return miss;
}

function hourOf_(label) {
  // Sheets can turn "9 AM" into a time, so accept a time or a fraction of a day too.
  if (label instanceof Date && !isNaN(label)) return label.getHours();
  if (typeof label === 'number' && label >= 0 && label < 1) return Math.round(label * 24) % 24;
  const m = String(label).match(/^(\d{1,2})\s*(AM|PM)$/i);
  if (!m) return 9;
  let h = Number(m[1]) % 12;
  if (m[2].toUpperCase() === 'PM') h += 12;
  return h;
}

function tz_(ss) { return ss.getSpreadsheetTimeZone() || Session.getScriptTimeZone(); }
function dayKey_(d, tz) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); }
function dateFromKey_(key, tz) { return Utilities.parseDate(key + ' 12:00', tz, 'yyyy-MM-dd HH:mm'); }
function addDays_(key, n, tz) {
  const d = dateFromKey_(key, tz);
  return dayKey_(new Date(d.getTime() + n * 86400000), tz);
}
function daysBetween_(a, b, tz) {
  return Math.round((dateFromKey_(b, tz).getTime() - dateFromKey_(a, tz).getTime()) / 86400000);
}
function asDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  if (v === '' || v == null) return null;
  const d = new Date(v);
  return isNaN(d) ? null : d;
}
function key_(email) { return String(email || '').trim().toLowerCase(); }

function readPlan_(ss) {
  const sh = ss.getSheetByName(TAB.plan);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, PLAN_HEADERS.length).getValues()
    .map((r) => ({ n: Number(r[0]), wait: Math.max(0, Number(r[1]) || 0), goal: String(r[2] || '').trim(), on: String(r[3]) !== 'No' }))
    .filter((p) => p.n > 0 && p.on && p.goal)
    .sort((a, b) => a.n - b.n);
}

function footer_(st) {
  return '\n\n' + [String(st.business).trim(), String(st.address).trim()].filter(Boolean).join(', ') +
    '\nIf you would rather not get these emails, reply with the word STOP and I will take you off my list.';
}

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function toHtml_(body, foot) {
  const link = (s) => esc_(s).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#1D64A6">$1</a>').replace(/\n/g, '<br>');
  return '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#22303C;max-width:600px">' +
    link(body) + '<p style="margin-top:28px;font-size:12px;color:#586573">' + link(foot.trim()) + '</p></div>';
}

function send_(to, subject, body, st) {
  const foot = footer_(st);
  const opts = { to, subject, body: body + foot, htmlBody: toHtml_(body, foot), name: String(st.my_name || '').trim() };
  const rt = String(st.reply_to || '').trim();
  if (EMAIL_RE.test(rt)) opts.replyTo = rt;
  MailApp.sendEmail(opts);
}

function log_(ss, rows) {
  if (!rows.length) return;
  const sh = ss.getSheetByName(TAB.log);
  if (!sh) return;
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, LOG_HEADERS.length).setValues(rows);
}

function phoneOf_(v) {
  let d = String(v || '').replace(/[^\d+]/g, '');
  if (/^\d{10}$/.test(d)) d = '+1' + d;
  else if (/^1\d{10}$/.test(d)) d = '+' + d;
  return /^\+\d{8,15}$/.test(d) ? d : '';
}

/* Replies: reads only messages FROM a person on your list, received after their
   emails started. Returns 'stop', 'reply', or ''. */
let gmailWarned = false;
function checkReply_(email, since) {
  if (!since) return '';
  try {
    const q = 'from:' + email + ' after:' + Math.floor(since.getTime() / 1000) + ' -in:chats';
    const res = Gmail.Users.Messages.list('me', { q, maxResults: 5 });
    const msgs = (res && res.messages) || [];
    if (!msgs.length) return '';
    for (const m of msgs) {
      const full = Gmail.Users.Messages.get('me', m.id, { format: 'minimal' });
      const snip = String((full && full.snippet) || '').trim();
      if (/^(stop|unsubscribe|remove me)\b/i.test(snip) || /^(please\s+)?(stop|unsubscribe|remove me)[\s.!]*$/i.test(snip)) return 'stop';
    }
    return 'reply';
  } catch (err) {
    gmailWarned = true;
    console.warn('Reply check skipped: ' + err);
    return '';
  }
}

/* People who asked to stop are remembered here too, so changing their row
   back by mistake can never email them again. */
function unsubList_() {
  try { return JSON.parse(PropertiesService.getDocumentProperties().getProperty('unsubscribed') || '[]'); } catch (e) { return []; }
}
function addUnsub_(email) {
  const list = unsubList_();
  const e = key_(email);
  if (list.indexOf(e) === -1) { list.push(e); PropertiesService.getDocumentProperties().setProperty('unsubscribed', JSON.stringify(list)); }
}

function contactRows_(ss) {
  const sh = ss.getSheetByName(TAB.contacts);
  const last = sh.getLastRow();
  const data = last < 2 ? [] : sh.getRange(2, 1, last - 1, CONTACT_HEADERS.length).getValues();
  return { sh, data };
}

/* Writes back only Nurture and the gray columns, so edits you make while the
   CRM is working are never overwritten. */
function writeManaged_(sh, data) {
  if (!data.length) return;
  sh.getRange(2, C.nurture + 1, data.length, CONTACT_HEADERS.length - C.nurture).setValues(data.map((r) => r.slice(C.nurture, CONTACT_HEADERS.length)));
}

function readMessages_(ss) {
  const sh = ss.getSheetByName(TAB.messages);
  if (!sh) throw new Error('The Messages tab is missing. Use the menu: Set up my CRM.');
  const last = sh.getLastRow();
  const data = last < 2 ? [] : sh.getRange(2, 1, last - 1, MESSAGE_HEADERS.length).getValues();
  return { sh, data };
}

function writeMessages_(ms) {
  if (!ms.data.length) return;
  ms.sh.getRange(2, M.status + 1, ms.data.length, MESSAGE_HEADERS.length - M.status).setValues(ms.data.map((r) => r.slice(M.status)));
}

/* Keeps Name and Phone on messages not sent yet matching the Contacts tab,
   so a fix you make on Contacts shows up on Messages too. */
function syncPerson_(ms, idx, name, phone) {
  idx.forEach((i) => {
    const r = ms.data[i];
    if (r[M.status] !== 'Waiting' && r[M.status] !== 'Held') return;
    if (String(r[M.name]) === name && String(r[M.phone]) === phone) return;
    r[M.name] = name; r[M.phone] = phone;
    ms.sh.getRange(i + 2, M.name + 1, 1, 3).setValues([[name, r[M.email], phone]]);
  });
}

function messagesFor_(ms, email) {
  const e = key_(email);
  const out = [];
  ms.data.forEach((r, i) => { if (e && key_(r[M.email]) === e) out.push(i); });
  return out;
}

/* Fills the gray columns on a contact from their Messages rows. */
function refreshContact_(row, ms, tz) {
  const idx = messagesFor_(ms, row[C.email]);
  const waiting = idx.map((i) => ms.data[i]).filter((r) => r[M.status] === 'Waiting' || r[M.status] === 'Held')
    .sort((a, b) => (asDate_(a[M.date]) || 0) - (asDate_(b[M.date]) || 0));
  const sent = idx.map((i) => ms.data[i]).filter((r) => r[M.status] === 'Sent');
  row[C.sentCount] = sent.length || '';
  row[C.nextEmail] = waiting.length ? waiting[0][M.n] : '';
  row[C.nextDate] = waiting.length ? asDate_(waiting[0][M.date]) || '' : '';
  return { waiting: waiting.length, sent: sent.length };
}

/* ---------------- The W.A.R.N. prompt ---------------- */

function buildPrompt_(row, st, plan) {
  const first = String(row[C.first] || '').trim() || 'this person';
  const hasPhone = !!phoneOf_(row[C.phone]);
  const val = (v, blank) => String(v == null ? '' : v).trim() || blank;
  let day = 0;
  const timing = plan.map((p) => {
    day += p.wait;
    return 'Message ' + p.n + ' (day ' + day + '): ' + p.goal;
  });
  const lines = [
    'Please write a short, personal follow up series for one person I met. I will send the emails from my own Gmail' + (hasPhone ? ' and the texts from my own phone' : '') + '.',
    '',
    'Use the W.A.R.N. method from my RISEhigHER coach. Each email teaches ONE warning sign:',
    'W, Write down the signs: a sign is a moment they could see or hear one to three months before they need help, like "my receipts are in a grocery bag," not a feeling like "I feel overwhelmed." Every sign must be a sign that THEIR goal (what they want help with) is slipping. Start from their goal, not from my general list.',
    'A, Analyze how they describe it: open the email with the sign in their own everyday words, the way they would say it to a friend or type it into a search bar.',
    'R, Record one message per sign: right after the sign, say kindly and truthfully what it costs if they keep ignoring it. True and kind, never scary.',
    'N, Name the next step: one tactical action step for when the sign shows up, then a low pressure way to work with me.',
    '',
    'EVERY EMAIL HAS THESE PARTS, IN THIS ORDER',
    '1. Hi and their first name.',
    '2. The sign, tied to what they want help with, in their words.',
    '3. The cost of ignoring it, in one or two sentences.',
    '4. One tactical action step: exactly what to do the next time the sign shows up. Specific, doable in 10 minutes or less, with the how spelled out (what to say, write, or do). Not "notice it" or "be kind to yourself."',
    '5. Why they can trust that step, in one or two sentences, using ONE of these: real research ("Research from ... found ..."), what I have my clients try ("I have my clients try ..."), or one thing that has always worked for me ("One thing that has always worked for me is ..."). Use each kind at least once across the series.',
    '6. A low pressure way to work with me, in one sentence. Rotate between replying with my reply word, booking with my booking link, and just hitting reply. Make it easy to say yes and easy to ignore. No pressure, no urgency.',
    '',
    'ABOUT ME',
    'My name: ' + val(st.my_name, '(not given)'),
    'My business: ' + val(st.business, '(not given)'),
    'What I help people with: ' + val(st.help_with, '(not given)'),
    'Warning signs I see: ' + val(st.signs, '(not given, so suggest the best ones for what I help with)'),
    'My go to fixes (what I have clients try, and what has always worked for me): ' + val(st.go_to, '(not given, so suggest some and list them under NOTES FOR ME)'),
    'My reply word: ' + val(st.reply_word, '(none, so ask them to reply to the email)'),
    'My booking link: ' + val(st.booking_link, '(none, so ask them to reply instead)'),
    'How I sound: ' + val(st.my_voice, 'warm, plain, and encouraging'),
    '',
    'ABOUT THEM',
    'First name: ' + first,
    'Stage: ' + val(row[C.stage], '(not given)'),
    'Where we met: ' + val(row[C.from], '(not given)'),
    'What they want help with: ' + val(row[C.topic], '(not given)'),
    'Their next step: ' + val(row[C.nextStep], '(not given)'),
    'What I remember about them: ' + val(row[C.remember], '(nothing yet)'),
    '',
    'THE SERIES',
  ].concat(timing).concat([
    '',
    'RULES',
    'Write as me, in first person, in my voice. Use their first name in each greeting.',
    'Tie every email to what they want help with. Never invent details about them or anything they said.',
    'What I remember about them is background for you, not words to repeat. Let it shape message 1 so it feels like it came from someone who was really listening, the way a friend would bring it up. Never write "I remember," never repeat it back word for word, and never list what they told me.',
    'Keep what you say about them light and public. Never bring up anything private about them personally, like their health, money troubles, work hours, family or marriage problems, grief, or faith struggles, even if it is in what I remember. If it would feel awkward to read out loud in a coffee shop, leave it out. Warning signs are fine, because they describe what many people go through, not this one person.',
    'Every email teaches a different warning sign, and every sign ties to what they want help with. Use my warning signs list only where a sign truly fits their goal.',
    'Research: only cite research you are certain is real and widely known, and name who did it in plain words. Never make up a study, a number, a quote, or a source. Write researchers\' names only as published, and if you are not sure of a first name, use last names or their university instead. If you are not sure, use a client example or what works for me instead.',
    'Client examples and what works for me: use my go to fixes. If I did not give any, write a sensible one, and list it under NOTES FOR ME so I can check it is true before I send it.',
    'Each email is 100 to 180 words, plain text, short paragraphs with a blank line between them, signed with my first name.',
    'Write out my booking link in full exactly as given. Never make up a link, price, date, offer, or result.',
    'Do not add an unsubscribe line or my address. My CRM adds those.',
    'No hyphens or dashes. Write at an eighth grade reading level. Never promise income or results.',
    hasPhone
      ? 'For each email, also write one text under 240 characters that I will send myself the same day. It should sound like me texting one person: start with Hi and their first name, mention I sent them an email, and invite a reply. No links in texts.'
      : 'They did not give me a phone number, so write the emails only. No texts.',
    '',
    'FORMAT',
    'Answer in exactly this format so my CRM can read it. Nothing before EMAIL 1. After the last message, add NOTES FOR ME with every research claim, client example, or fix you made up or are not sure of, so I can check them. If there is nothing to check, write NOTES FOR ME: none.',
    '',
  ]);
  plan.forEach((p) => {
    lines.push('EMAIL ' + p.n, 'Subject: (the subject)', 'Message:', '(the email)');
    if (hasPhone) lines.push('TEXT ' + p.n + ': (the text)');
    lines.push('');
  });
  lines.push('NOTES FOR ME:', '(anything I should check before I send)');
  return lines.join('\n').trim();
}

/* Reads the AI's answer. Forgiving about bold marks, headings, and spacing. */
function notesOf_(raw) {
  const t = String(raw || '').replace(/\r/g, '').replace(/\*\*|__/g, '');
  const i = t.search(/^[ \t]*#*[ \t]*NOTES FOR ME\b/im);
  if (i === -1) return '';
  const n = t.slice(i).replace(/^[ \t]*#*[ \t]*NOTES FOR ME[ \t]*:?[ \t]*/i, '').trim();
  return /^none\.?$/i.test(n) ? '' : n;
}

/* Some AI apps drop the blank lines between paragraphs when you copy. If a
   message has none, give each line its own paragraph, but keep a sign off
   like "Warmly," right above the name. */
function spaceParagraphs_(body) {
  if (/\n[ \t]*\n/.test(body) || body.indexOf('\n') === -1) return body;
  const lines = body.split('\n').map((l) => l.trim()).filter(Boolean);
  const signOff = /^(warmly|best|best wishes|thanks|thank you|many thanks|blessings|many blessings|with love|love|cheers|sincerely|talk soon|grace and peace|rooting for you|with gratitude|gratefully)[ \w]{0,12}[,!.]?$/i;
  return lines.map((l, i) => l + (i === lines.length - 1 ? '' : (signOff.test(l) ? '\n' : '\n\n'))).join('');
}

function parseMessages_(raw) {
  let text = String(raw || '').replace(/\r/g, '').replace(/\*\*|__/g, '').replace(/^[ \t]*#+[ \t]*/gm, '');
  const cut = text.search(/^[ \t]*NOTES FOR ME\b/im);   // the AI's notes to the member are never sent
  if (cut !== -1) text = text.slice(0, cut);
  const re = /^[ \t]*(EMAIL|TEXT)[ \t]*#?[ \t]*(\d+)[ \t]*[:.)]?[ \t]*(.*)$/gim;
  const marks = [];
  let m;
  while ((m = re.exec(text)) !== null) marks.push({ kind: m[1].toUpperCase(), n: Number(m[2]), rest: m[3], start: m.index, after: re.lastIndex });
  const out = {};
  marks.forEach((mk, i) => {
    const end = i + 1 < marks.length ? marks[i + 1].start : text.length;
    const block = (mk.rest + '\n' + text.slice(mk.after, end)).trim();
    const item = out[mk.n] || (out[mk.n] = { n: mk.n, subject: '', body: '', text: '' });
    // A text ends at the first blank line, so any chatter the AI adds after it is left out.
    if (mk.kind === 'TEXT') { item.text = block.split(/\n[ \t]*\n/)[0].replace(/\s*\n\s*/g, ' ').trim(); return; }
    const sub = block.match(/^[ \t]*Subject[ \t]*:[ \t]*(.+)$/im);
    if (sub) item.subject = sub[1].trim();
    let body = block;
    const msg = body.search(/^[ \t]*Message[ \t]*:/im);
    if (msg !== -1) body = body.slice(msg).replace(/^[ \t]*Message[ \t]*:[ \t]*/i, '');
    else if (sub) body = body.replace(sub[0], '');
    item.body = spaceParagraphs_(body.replace(/\n{3,}/g, '\n\n').trim());
  });
  return Object.keys(out).map((k) => out[k]).sort((a, b) => a.n - b.n);
}

function selectedContact_() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getActiveSheet();
  if (sh.getName() !== TAB.contacts || sh.getActiveRange().getRow() < 2) return null;
  const r = sh.getActiveRange().getRow();
  const row = sh.getRange(r, 1, 1, CONTACT_HEADERS.length).getValues()[0];
  if (!String(row[C.first] || '').trim() && !String(row[C.email] || '').trim()) return null;
  return { r, row };
}

function dialog_(html, title, h) {
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput(
    '<style>body{font-family:Arial,Helvetica,sans-serif;color:#22303C;font-size:14px;margin:0}textarea{width:100%;box-sizing:border-box;font:13px/1.45 Arial,Helvetica,sans-serif;border:1px solid #E4E9EE;border-radius:8px;padding:10px}' +
    'button{font:bold 14px Arial,Helvetica,sans-serif;border:0;border-radius:8px;padding:10px 16px;cursor:pointer;margin:10px 8px 0 0}.go{background:#FF8A3D;color:#fff}.go:hover{background:#F0731F}.alt{background:#E4E9EE;color:#0D3B66}' +
    '.muted{color:#586573;font-size:12.5px}.ok{color:#0D3B66;font-weight:bold}a{color:#1D64A6}</style>' + html).setWidth(680).setHeight(h || 560), title);
}

function showPrompt() {
  const pick = selectedContact_();
  if (!pick) { alert_('Click on a person\'s row on the Contacts tab first.'); return; }
  const ss = SpreadsheetApp.getActive();
  const st = readSettings_(ss);
  const plan = readPlan_(ss);
  if (!plan.length) { alert_('Turn on at least one message on the Series Plan tab first.'); return; }
  const missing = [];
  if (!String(pick.row[C.topic] || '').trim()) missing.push('What They Want Help With');
  if (!String(pick.row[C.remember] || '').trim()) missing.push('What I Remember');
  if (missing.length) {
    alert_('Fill in ' + missing.join(' and ') + ' for ' + (String(pick.row[C.first] || '').trim() || 'this person') + ' on the Contacts tab first.\n\nThose are what make the messages personal. Without them, the AI can only write something general.');
    return;
  }
  const bl = String(st.booking_link || '').trim();
  const linkTip = bl && !/^https?:\/\/\S+$/i.test(bl) ? '<p class="muted" style="background:#FFF6C7;padding:8px 10px;border-radius:8px">Your Booking link on the Settings tab is not a web address. Paste the full link, starting with https://, so people can click it.</p>' : '';
  const tip = linkTip + (!String(st.help_with).trim() ? '<p class="muted" style="background:#FFF6C7;padding:8px 10px;border-radius:8px">Tip: fill in "What you help people with" on the Settings tab for even better messages.</p>' : '');
  const prompt = buildPrompt_(pick.row, st, plan);
  dialog_(tip +
    '<p>Copy this, paste it into your own AI, and send it. <a href="https://chatgpt.com" target="_blank">ChatGPT</a> &middot; <a href="https://claude.ai" target="_blank">Claude</a> &middot; <a href="https://gemini.google.com" target="_blank">Gemini</a></p>' +
    '<textarea id="p" rows="20" readonly>' + esc_(prompt) + '</textarea>' +
    '<button class="go" onclick="var t=document.getElementById(\'p\');t.select();var ok=false;try{ok=document.execCommand(\'copy\')}catch(e){}document.getElementById(\'m\').textContent=ok?\'Copied. Now paste it into your AI.\':\'Press Ctrl+C (or Command+C on a Mac) to copy.\'">Copy</button>' +
    '<span id="m" class="ok"></span>' +
    '<p class="muted">When your AI answers, read it once. Ask it to fix anything that does not sound like you. Then copy its whole answer and use the menu: Paste messages for the selected person.</p>',
    'AI prompt for ' + (String(pick.row[C.first] || '').trim() || 'this person'), 600);
}

function showPaste() {
  const pick = selectedContact_();
  if (!pick) { alert_('Click on a person\'s row on the Contacts tab first.'); return; }
  const first = String(pick.row[C.first] || '').trim() || 'this person';
  dialog_(
    '<p>Paste your AI\'s <b>whole answer</b> for <b>' + esc_(first) + '</b> into this one box: all of the emails and all of the texts at once, from EMAIL 1 to the last TEXT. ' +
    'You do not paste them one at a time. The CRM splits them up and gives each one its own row on the Messages tab, with its own send date.</p>' +
    '<textarea id="t" rows="15" oninput="count()" placeholder="EMAIL 1&#10;Subject: ...&#10;Message:&#10;...&#10;TEXT 1: ...&#10;&#10;EMAIL 2&#10;Subject: ...&#10;..."></textarea>' +
    '<p id="c" class="muted">Found so far: 0 emails, 0 texts.</p>' +
    '<button class="go" id="s" onclick="save()">Save and schedule</button><button class="alt" onclick="google.script.host.close()">Cancel</button>' +
    '<p id="m" class="ok" style="white-space:pre-wrap"></p>' +
    '<script>function count(){var v=document.getElementById("t").value;var e=(v.match(/^[\\s*#]*EMAIL\\s*\\d+/gim)||[]).length;var x=(v.match(/^[\\s*#]*TEXT\\s*\\d+/gim)||[]).length;' +
    'document.getElementById("c").textContent="Found so far: "+e+(e===1?" email, ":" emails, ")+x+(x===1?" text.":" texts.");}' +
    'function save(){var b=document.getElementById("s");b.disabled=true;var m=document.getElementById("m");m.textContent="Saving...";' +
    'google.script.run.withSuccessHandler(function(t){m.textContent=t;b.style.display="none";})' +
    '.withFailureHandler(function(e){m.textContent=e.message;b.disabled=false;})' +
    '.savePastedMessages(' + pick.r + ',' + JSON.stringify(key_(pick.row[C.email])) + ',document.getElementById("t").value);}</script>',
    'Paste messages for ' + first, 620);
}

/* Called from the paste dialog. Schedules this person's emails and texts. */
function savePastedMessages(rowNum, emailKey, raw) {
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) throw new Error('Your CRM is busy for a moment. Try again in a minute.');
  try {
    const ss = SpreadsheetApp.getActive();
    const tz = tz_(ss);
    const today = dayKey_(new Date(), tz);
    const plan = readPlan_(ss);
    const { sh, data } = contactRows_(ss);
    const row = data[rowNum - 2];
    if (!row || key_(row[C.email]) !== emailKey) throw new Error('That row changed. Close this, click the person again, and paste once more.');
    const email = String(row[C.email] || '').trim();
    if (!EMAIL_RE.test(email)) throw new Error('Fix this person\'s email address on the Contacts tab first.');
    if (unsubList_().indexOf(key_(email)) !== -1 || String(row[C.nurture]) === 'Unsubscribed') throw new Error('This person asked to stop getting emails, so the CRM will not email them again.');
    const found = parseMessages_(raw);
    const phone = phoneOf_(row[C.phone]);
    const name = [row[C.first], row[C.last]].filter(Boolean).join(' ').trim() || email;
    const ms = readMessages_(ss);
    const mine = messagesFor_(ms, email);
    const sentNs = mine.filter((i) => ms.data[i][M.status] === 'Sent').map((i) => Number(ms.data[i][M.n]));
    const todo = plan.filter((p) => sentNs.indexOf(p.n) === -1);
    const problems = [];
    const ready = [];
    todo.forEach((p) => {
      const f = found.find((x) => x.n === p.n);
      if (!f || !f.subject || !f.body) { problems.push('message ' + p.n); return; }
      ready.push({ p, f });
    });
    if (!ready.length) throw new Error('I could not find any emails in what you pasted. Make sure you copied the AI\'s whole answer, starting with EMAIL 1.');
    if (problems.length) throw new Error('I could not find a subject and message for ' + problems.join(', ') + '. Ask your AI to answer again in the exact format from the prompt, then paste the whole answer.');

    // Replace anything not sent yet.
    mine.forEach((i) => { const s = ms.data[i][M.status]; if (s === 'Waiting' || s === 'Held') { ms.data[i][M.status] = 'Cancelled'; ms.data[i][M.textStatus] = 'Cancelled'; } });
    writeMessages_(ms);
    // Message 1 goes out on the day they were added. If that day has passed, it
    // goes out today instead, and the rest keep their spacing, so no one gets
    // a pile of emails on back to back days.
    const addedOn = asDate_(row[C.added]);
    const addedKey = addedOn ? dayKey_(addedOn, tz) : today;
    let day = !sentNs.length && addedKey > today ? addedKey : today;
    const rows = ready.map((x, i) => {
      if (i > 0 || sentNs.length) day = addDays_(day, x.p.wait, tz);
      return [name, email, phone, x.p.n, dateFromKey_(day, tz), x.f.subject, x.f.body, phone ? x.f.text : '', 'Waiting', '', ''];
    });
    const start = ms.sh.getLastRow() + 1;
    const room = ms.sh.getMaxRows() - start + 1;
    if (room < rows.length) ms.sh.insertRowsAfter(ms.sh.getMaxRows(), rows.length - room + 500);
    const put = ms.sh.getRange(start, 1, rows.length, MESSAGE_HEADERS.length);
    put.setValues(rows).setVerticalAlignment('top');
    ms.sh.getRange(start, M.body + 1, rows.length, 2).setWrap(true);   // Email Message and Text Message wrap
    ms.sh.getRange(start, M.date + 1, rows.length, 1).setNumberFormat('mmm d, yyyy');

    row[C.nurture] = 'Sending';
    if (!asDate_(row[C.watchSince])) row[C.watchSince] = new Date();
    if (!row[C.added]) row[C.added] = dateFromKey_(today, tz);
    refreshContact_(row, readMessages_(ss), tz);
    writeManaged_(sh, data);

    const texts = rows.filter((r) => r[M.text]).length;
    const missingTexts = phone && texts < rows.length ? '\nSome texts were missing, so those days have an email only.' : '';
    const notes = notesOf_(raw);
    const check = notes ? '\n\nYour AI asked you to check these before they send. Fix anything that is not true on the Messages tab:\n' + notes : '';
    const on = String(readSettings_(ss).sending) === 'On' ? '' : '\n\nDaily sending is off. Turn it on from the menu so these go out.';
    const list = rows.map((r) => 'Email ' + r[M.n] + ', ' + Utilities.formatDate(r[M.date], tz, 'MMM d') + ': ' + r[M.subject] + (r[M.text] ? ' (plus a text)' : '')).join('\n');
    return 'Saved. ' + rows.length + ' emails' + (texts ? ' and ' + texts + ' texts' : '') + ' are scheduled for ' + name + ', each on its own row on the Messages tab:\n\n' + list +
      '\n\nEach one goes out at your send hour on its date. Change a date on the Messages tab if you like.' + check + missingTexts + on + '\n\nRemember: you will not know if they got or read an email. The only sign is a reply.';
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- The daily run ---------------- */

function runNurture(opts) {
  opts = opts || {};
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(20000)) return { busy: true };
  try {
    return runNurtureLocked_(opts);
  } finally {
    lock.releaseLock();
  }
}

function runNurtureLocked_(opts) {
  const ss = SpreadsheetApp.getActive();
  const tz = tz_(ss);
  const st = readSettings_(ss);
  const now = new Date();
  const today = dayKey_(now, tz);
  const result = { sent: [], replied: [], stopped: [], fixed: [], followUps: [], finished: [], needs: [], texts: [], notSent: '', capped: 0, problems: [] };

  if (!opts.manual && String(st.sending) !== 'On') return result;
  const miss = missingSettings_(st);
  if (miss.length) {
    result.notSent = 'Add these on the Settings tab first: ' + miss.join(', ') + '.';
    log_(ss, [[now, '', '', '', '', 'Nothing sent. ' + result.notSent]]);
    return result;
  }

  const { sh, data } = contactRows_(ss);
  const ms = readMessages_(ss);
  const unsub = unsubList_();
  const quota = Math.min(st.max_per_day - (st.summary ? 1 : 0), MailApp.getRemainingDailyQuota() - 1);
  let left = Math.max(0, quota);
  const logRows = [];
  const setAll = (idx, from, to, textTo) => idx.forEach((i) => {
    if (from.indexOf(ms.data[i][M.status]) !== -1) { ms.data[i][M.status] = to; if (textTo && !ms.data[i][M.textStatus]) ms.data[i][M.textStatus] = textTo; }
  });

  data.forEach((row, ri) => {
    const name = [row[C.first], row[C.last]].filter(Boolean).join(' ').trim();
    const email = String(row[C.email] || '').trim();
    const mine = messagesFor_(ms, email);
    let status = String(row[C.nurture] || '').trim();
    syncPerson_(ms, mine, name || email, phoneOf_(row[C.phone]));

    if (!row[C.added] && (name || email)) row[C.added] = dateFromKey_(today, tz);
    const fu = asDate_(row[C.followUp]);
    if (fu && dayKey_(fu, tz) <= today && status !== 'Unsubscribed') result.followUps.push(name || email);
    if (!status) return;

    if (status !== 'Unsubscribed' && email && unsub.indexOf(key_(email)) !== -1) status = row[C.nurture] = 'Unsubscribed';
    if (status === 'Unsubscribed') { setAll(mine, ['Waiting', 'Held'], 'Cancelled', 'Cancelled'); refreshContact_(row, ms, tz); return; }
    if ((status === 'Sending' || status === 'Resume') && !EMAIL_RE.test(email)) {
      row[C.nurture] = 'Fix email'; result.fixed.push(name || email || 'Row ' + (ri + 2)); return;
    }
    if (status === 'Fix email' && EMAIL_RE.test(email)) status = row[C.nurture] = 'Sending';
    if (status === 'Paused' || status === 'Replied') { setAll(mine, ['Waiting'], 'Held'); refreshContact_(row, ms, tz); return; }

    if (status === 'Resume') {
      // Pick up where they left off: the next held message goes out today, with the same gaps after it.
      const held = mine.filter((i) => ms.data[i][M.status] === 'Held' || ms.data[i][M.status] === 'Waiting')
        .sort((a, b) => (asDate_(ms.data[a][M.date]) || 0) - (asDate_(ms.data[b][M.date]) || 0));
      if (held.length) {
        const firstDay = dayKey_(asDate_(ms.data[held[0]][M.date]) || now, tz);
        const shift = Math.max(0, daysBetween_(firstDay, today, tz));
        held.forEach((i) => {
          const d = dayKey_(asDate_(ms.data[i][M.date]) || now, tz);
          ms.data[i][M.date] = dateFromKey_(addDays_(d, shift, tz), tz);
          ms.data[i][M.status] = 'Waiting';
        });
        ms.sh.getRange(2, M.date + 1, ms.data.length, 1).setValues(ms.data.map((r) => [r[M.date]]));
      }
      status = row[C.nurture] = 'Sending';
      row[C.watchSince] = now;
    }
    if (status !== 'Sending') return;

    if (st.stop_on_reply) {
      const r = checkReply_(email, asDate_(row[C.watchSince]));
      if (r === 'stop') { addUnsub_(email); row[C.nurture] = 'Unsubscribed'; setAll(mine, ['Waiting', 'Held'], 'Cancelled', 'Cancelled'); refreshContact_(row, ms, tz); result.stopped.push(name || email); return; }
      if (r === 'reply') { row[C.nurture] = 'Replied'; setAll(mine, ['Waiting'], 'Held'); refreshContact_(row, ms, tz); result.replied.push(name || email); return; }
    }

    const due = mine.filter((i) => ms.data[i][M.status] === 'Waiting' && asDate_(ms.data[i][M.date]) && dayKey_(asDate_(ms.data[i][M.date]), tz) <= today)
      .sort((a, b) => Number(ms.data[a][M.n]) - Number(ms.data[b][M.n]));
    due.slice(0, 1).forEach((i) => {   // at most one email per person per day
      const msg = ms.data[i];
      if (left <= 0) { result.capped++; return; }
      try {
        send_(email, String(msg[M.subject]).trim(), String(msg[M.body]), st);
        left--;
        msg[M.status] = 'Sent'; msg[M.sentAt] = new Date();
        row[C.lastSent] = new Date();
        result.sent.push((name || email) + ', email ' + msg[M.n]);
        logRows.push([new Date(), name, email, msg[M.n], msg[M.subject], 'Sent']);
      } catch (err) {
        msg[M.status] = 'Not sent';
        logRows.push([new Date(), name, email, msg[M.n], msg[M.subject], 'Not sent: ' + String(err && err.message || err).slice(0, 200)]);
        result.problems.push((name || email) + ': email ' + msg[M.n] + ' could not send. See the Send Log tab.');
      }
    });
    const counts = refreshContact_(row, ms, tz);
    if (!counts.waiting) {
      if (counts.sent) { row[C.nurture] = 'Finished'; result.finished.push(name || email); }
      else { row[C.nurture] = 'Needs messages'; result.needs.push(name || email); }
    }
  });

  writeManaged_(sh, data);
  writeMessages_(ms);

  // Texts due today, and up to two days back if you have not marked them.
  const live = {};
  data.forEach((row) => { live[key_(row[C.email])] = String(row[C.nurture]); });
  ms.data.forEach((r) => {
    const d = asDate_(r[M.date]);
    const phone = phoneOf_(r[M.phone]);
    if (!d || !phone || !String(r[M.text]).trim() || r[M.textStatus]) return;
    if (r[M.status] !== 'Sent' && r[M.status] !== 'Waiting') return;
    const s = live[key_(r[M.email])];
    if (s !== 'Sending' && s !== 'Finished') return;
    const age = daysBetween_(dayKey_(d, tz), today, tz);
    if (age < 0 || age >= TEXT_DAYS) return;
    result.texts.push({ name: String(r[M.name]), phone, text: String(r[M.text]), n: r[M.n], age });
  });

  if (result.capped) logRows.push([new Date(), '', '', '', '', result.capped + ' emails waited until tomorrow because of your daily limit.']);
  log_(ss, logRows);
  if (!opts.manual) sendSummary_(ss, st, result);
  return result;
}

/* ---------------- The morning email ---------------- */

function textCard_(t) {
  const first = t.name.split(' ')[0];
  const link = TEXT_PAGE + '#to=' + encodeURIComponent(t.phone) + '&n=' + encodeURIComponent(first) + '&m=' + encodeURIComponent(t.text);
  return '<div style="border:1px solid #E4E9EE;border-top:4px solid #FFD83D;border-radius:10px;padding:14px 16px;margin:0 0 14px;background:#FFFFFF">' +
    '<div style="font-size:12px;color:#586573;text-transform:uppercase;letter-spacing:.04em">Text ' + esc_(t.n) + ' for ' + esc_(t.name) +
    (t.age ? ' &middot; from ' + (t.age === 1 ? 'yesterday' : t.age + ' days ago') : '') + '</div>' +
    '<div style="font-size:15px;line-height:1.5;color:#22303C;margin:8px 0 10px">' + esc_(t.text) + '</div>' +
    '<a href="' + esc_(link) + '" style="display:inline-block;padding:10px 16px;border-radius:8px;background:#00A0A8;color:#FFFFFF;font-weight:bold;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px">Text ' + esc_(first) + '</a></div>';
}

function sendSummary_(ss, st, r) {
  const quiet = !r.texts.length && !r.sent.length && !r.replied.length && !r.followUps.length && !r.stopped.length && !r.fixed.length && !r.needs.length && !r.problems.length;
  if (quiet || (!r.texts.length && !st.summary)) return;
  const me = Session.getEffectiveUser().getEmail();
  if (!me) return;
  const sec = (title, list) => list.length ? '<p style="margin:18px 0 4px;font-weight:bold;color:#0D3B66">' + title + '</p><ul style="margin:0;padding-left:20px">' +
    list.map((x) => '<li>' + esc_(x) + '</li>').join('') + '</ul>' : '';
  let html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#22303C;max-width:640px">' +
    '<div style="background:#0D3B66;color:#FFFFFF;padding:18px 20px;border-radius:10px 10px 0 0"><div style="font-size:20px;font-weight:bold">Good morning!</div>' +
    '<div style="color:#55C4E0;margin-top:4px">' + (r.texts.length ? r.texts.length + (r.texts.length === 1 ? ' text to send today.' : ' texts to send today.') : 'Here is your CRM for today.') + '</div></div>' +
    '<div style="height:4px;background:#FFD83D;margin-bottom:18px"></div>';
  if (r.texts.length) {
    html += '<p style="color:#586573;margin:0 0 14px">Tap the button. Your text is copied and Google Voice opens. Start a message to their number, paste, and send it yourself.</p>';
    r.texts.slice(0, 50).forEach((t) => { html += textCard_(t); });
  }
  html += sec('Replied. Their emails stopped, so answer them yourself:', r.replied) +
    sec('Follow up with today:', r.followUps) +
    sec('Emails sent this morning:', r.sent) +
    sec('Need messages. Copy their AI prompt from the menu:', r.needs) +
    sec('Asked to stop. They will not get any more emails:', r.stopped) +
    sec('Check these email addresses:', r.fixed) +
    sec('Please look at these:', r.problems);
  if (r.capped) html += '<p>' + r.capped + ' emails will go out tomorrow because of your daily limit.</p>';
  if (r.sent.length) html += '<p style="color:#586573;font-size:13px;margin-top:18px">Remember: the CRM cannot tell you if an email was received or read. A reply is the only sign. When someone goes quiet, check in personally.</p>';
  html += '<p style="margin-top:22px"><a href="' + esc_(ss.getUrl()) + '" style="color:#1D64A6">Open your CRM</a></p></div>';
  const subject = r.texts.length ? 'Your CRM: ' + r.texts.length + (r.texts.length === 1 ? ' text' : ' texts') + ' to send today' :
    'Your CRM today: ' + r.replied.length + ' replied, ' + r.followUps.length + ' to follow up';
  MailApp.sendEmail({ to: me, subject, htmlBody: html, body: 'Open this email in Gmail to see your texts, or open your CRM: ' + ss.getUrl(), name: APP });
}

/* ---------------- Menu actions ---------------- */

function turnOnSending() {
  const ss = SpreadsheetApp.getActive();
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Almost there. Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  try { Gmail.Users.Messages.list('me', { maxResults: 1 }); } catch (err) { gmailWarned = true; }
  removeTriggers_();
  const h = hourOf_(st.send_hour);
  ScriptApp.newTrigger('runNurture').timeBased().everyDays(1).atHour(h).create();
  setSetting_(ss, 'sending', 'On');
  alert_('Daily sending is on. Every day around ' + ((h % 12) || 12) + (h < 12 ? ' AM' : ' PM') + ', the CRM sends the emails that are due from your own Gmail and emails you the texts to send.\n\n' +
    'Next: add a person on the Contacts tab, click their row, and use the menu: Copy the AI prompt for the selected person.' +
    (gmailWarned ? '\n\nOne more thing: reply checking could not start. Ask your RISEhigHER coach.' : ''));
}

function turnOffSending() {
  removeTriggers_();
  setSetting_(SpreadsheetApp.getActive(), 'sending', 'Off');
  alert_('Daily sending is off. Nothing will send until you turn it back on. Your contacts and messages are all still here.');
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers().slice().forEach((t) => { if (t.getHandlerFunction() === 'runNurture') ScriptApp.deleteTrigger(t); });
}

function sendDueNow() {
  const r = runNurture({ manual: true });
  if (r.busy) { alert_('The CRM is already sending. Try again in a minute.'); return; }
  if (r.notSent) { alert_(r.notSent); return; }
  const parts = [r.sent.length + ' sent'];
  if (r.replied.length) parts.push(r.replied.length + ' replied: ' + r.replied.join(', '));
  if (r.stopped.length) parts.push(r.stopped.length + ' asked to stop');
  if (r.fixed.length) parts.push(r.fixed.length + ' need a fixed email: ' + r.fixed.join(', '));
  if (r.needs.length) parts.push(r.needs.length + ' need messages: ' + r.needs.join(', '));
  if (r.capped) parts.push(r.capped + ' waiting until tomorrow because of your daily limit');
  if (r.texts.length) parts.push(r.texts.length + ' texts due. They are in your morning email, and on the Messages tab.');
  r.problems.forEach((x) => parts.push(x));
  if (gmailWarned) parts.push('Reply checking is not working yet. Turn on daily sending from the menu to finish allowing the CRM.');
  alert_('Done.\n\n' + parts.join('\n'));
}

function sendTestToMe() {
  const pick = selectedContact_();
  if (!pick) { alert_('Click on a person\'s row on the Contacts tab first.'); return; }
  const ss = SpreadsheetApp.getActive();
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  const ms = readMessages_(ss);
  const mine = messagesFor_(ms, pick.row[C.email]).map((i) => ms.data[i]).filter((r) => r[M.status] === 'Waiting' || r[M.status] === 'Held')
    .sort((a, b) => Number(a[M.n]) - Number(b[M.n]));
  if (!mine.length) { alert_('This person has no emails waiting. Paste their messages first.'); return; }
  const me = Session.getEffectiveUser().getEmail();
  const tz = tz_(ss);
  mine.forEach((r) => {
    const when = asDate_(r[M.date]) ? Utilities.formatDate(asDate_(r[M.date]), tz, 'MMM d') : '';
    let body = String(r[M.body]);
    if (String(r[M.text]).trim()) body += '\n\n(Your text for that day: ' + String(r[M.text]).trim() + ')';
    send_(me, 'TEST ' + r[M.n] + (when ? ' for ' + when : '') + ': ' + String(r[M.subject]).trim(), body, st);
  });
  alert_('Your ' + mine.length + ' test emails are on the way to ' + me + '. Read them like ' + (String(pick.row[C.first] || '').trim() || 'they') + ' would. Edit anything on the Messages tab.');
}

function alert_(text) {
  try { SpreadsheetApp.getUi().alert(APP, text, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(text); }
}
