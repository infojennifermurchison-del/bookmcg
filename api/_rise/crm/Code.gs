/**
 * RISEhigHER CRM and Nurture Engine
 * Murchison Consulting Group
 *
 * A Google Sheet that works as a simple CRM, plus a nurture email series
 * that sends from the member's own Gmail. Every morning the AI (through
 * bookmcg.com) writes each email that is due, and a short text when the
 * person has a phone number. Nothing sends until the member approves it.
 * Texts are never sent by the CRM: the member taps "Text her" and sends
 * from her own phone, one person to one person.
 *
 * What goes to the AI: the person's first name, stage, where they came from,
 * topic, and next step, plus the member's name, business, voice, and the
 * email plan. Never the person's last name, email, or phone number.
 *
 * Tabs: Start Here, Contacts, Drafts, Nurture Emails, Settings, Send Log.
 * Menu: RISEhigHER CRM.
 */

const APP = 'RISEhigHER CRM';
const TAB = {
  start: 'Start Here',
  contacts: 'Contacts',
  drafts: 'Drafts',
  emails: 'Nurture Emails',
  settings: 'Settings',
  log: 'Send Log',
};

const C = {
  first: 0, last: 1, email: 2, phone: 3, stage: 4, from: 5, topic: 6, nextStep: 7,
  followUp: 8, nurture: 9, nextEmail: 10, nextDate: 11, lastEmail: 12, lastSent: 13,
  watchSince: 14, added: 15,
};
const CONTACT_HEADERS = [
  'First Name', 'Last Name', 'Email', 'Phone', 'Stage', 'Came From', 'Topic', 'Next Step',
  'Follow Up Date', 'Nurture', 'Next Email', 'Next Send Date', 'Last Email Sent', 'Last Sent On',
  'Watching Replies Since', 'Date Added',
];
const MEMBER_COLS = 10;          // A to J are the member's to edit
const STAGES = ['New lead', 'Talking', 'Booked a call', 'Client', 'Not right now'];
const NURTURE = ['Start', 'Sending', 'Paused', 'Resume', 'Replied', 'Unsubscribed', 'Finished', 'Fix email'];

const EMAIL_HEADERS = ['Email #', 'Wait Days', 'Subject', 'Message', 'Turned On'];
const DRAFT_HEADERS = ['Created', 'Name', 'Email', 'Phone', 'Email #', 'Subject', 'Message', 'Text Message',
  'Status', 'Written By', 'Sent On', 'Texted On', 'ID'];
const D = { created: 0, name: 1, email: 2, phone: 3, n: 4, subject: 5, body: 6, text: 7, status: 8, by: 9, sentOn: 10, textedOn: 11, id: 12 };
const DRAFT_STATUS = ['Waiting', 'Approved', 'Sent', 'Skipped', 'Cancelled'];
const LOG_HEADERS = ['When', 'Name', 'Email', 'Email #', 'Subject', 'Result'];

const SETTINGS = [
  ['my_name', 'Your name', '', 'How you sign your emails, and the sender name people see.'],
  ['business', 'Business name', '', 'Shows at the bottom of every email.'],
  ['booking_link', 'Booking link', '', 'Your calendar link. Use {{booking_link}} in an email to drop it in.'],
  ['address', 'Mailing address', '', 'Required by law at the bottom of marketing email. A PO box is fine.'],
  ['reply_to', 'Reply to email (optional)', '', 'Leave blank to get replies at the Gmail you send from.'],
  ['send_hour', 'Send hour', '9 AM', 'About when your drafts are ready each morning. Approved emails go out within the hour.'],
  ['max_per_day', 'Most emails per day', 40, 'The most new drafts each day. A free Gmail account can send to about 100 people a day from a script. Keep this well under that.'],
  ['stop_on_reply', 'Stop when someone replies', 'Yes', 'When a person replies, their emails stop so you can answer them yourself.'],
  ['summary', 'Email me a daily summary', 'Yes', 'Your morning email always comes when drafts are waiting. Choose No to skip it on days with nothing to approve.'],
  ['sending', 'Daily sending', 'Off', 'Use the RISEhigHER CRM menu to turn this on or off.'],
  ['member_code', 'RISEhigHER member code', '', 'From your coach. It lets the AI write your drafts. Leave it blank and your drafts come from the Nurture Emails tab as written.'],
  ['my_voice', 'How you sound', '', 'A few words, like "warm, a little funny, faith filled, short sentences." The AI writes the way you talk.'],
  ['texts', 'Write a text too', 'Yes', 'When a person has a phone number, the AI also writes a short text. You send it yourself from your phone.'],
  ['approve_link', 'Approve button link', '', 'Fills in by itself after step 3 on Start Here. If it stays blank, paste your web app link here.'],
];
const YELLOW_SETTINGS = ['my_name', 'business', 'booking_link', 'address', 'reply_to', 'member_code', 'my_voice'];

const DRAFT_API = 'https://www.bookmcg.com/api/crm-draft';
const TEXT_PAGE = 'https://www.bookmcg.com/text';
const DRAFT_BATCH = 8;            // drafts written at the same time
const DRAFT_TIME_MS = 4 * 60000;  // stop writing drafts after 4 minutes; the rest wait a day
const HOURS = ['6 AM', '7 AM', '8 AM', '9 AM', '10 AM', '11 AM', '12 PM', '1 PM', '2 PM', '3 PM', '4 PM', '5 PM', '6 PM', '7 PM', '8 PM'];

const FALLBACK = { first_name: 'friend', topic: 'what we talked about', next_step: 'your next step' };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const NAVY = '#0D3B66', TEAL = '#00A0A8', LEMON = '#FFD83D', TINT = '#F6F8FA', LINE = '#E4E9EE', SKY_TINT = '#E6F6F7';

const DEFAULT_EMAILS = [
  [1, 0, 'So good to connect, {{first_name}}',
    'Hi {{first_name}},\n\nThank you for making time to talk with me. I have been thinking about {{topic}}, and I am glad you are not carrying it alone.\n\nYour next step: {{next_step}}. No pressure and no rush. Just one step.\n\nIf a question comes up before then, hit reply. A real person reads every one, and that person is me.\n\nWith you,\n{{my_name}}'],
  [2, 3, 'One idea for {{topic}}',
    'Hi {{first_name}},\n\nHere is one simple idea I share with almost everyone working on {{topic}}: pick the smallest piece you can finish this week, and finish it. Progress you can see beats a perfect plan you cannot start.\n\nWhat would that smallest piece be for you? Reply and tell me. I would love to hear it.\n\n{{my_name}}'],
  [3, 4, 'A little encouragement for your week',
    'Hi {{first_name}},\n\nJust a reminder that slow progress is still progress. Most of the people I work with did not get unstuck in one big leap. They got there one honest step at a time, with someone in their corner.\n\nI am still in your corner.\n\n{{my_name}}'],
  [4, 5, 'Want to talk it through?',
    'Hi {{first_name}},\n\nIf you would like help with {{topic}}, I have a few openings for a conversation. We will look at where you are, where you want to be, and the next right move.\n\nPick a time that works for you here: {{booking_link}}\n\nIf now is not the right time, that is completely fine. Just reply and let me know.\n\n{{my_name}}'],
  [5, 7, 'The door is open, {{first_name}}',
    'Hi {{first_name}},\n\nThis is my last note in this little series, so I will keep it short. Whenever you are ready to take the next step with {{topic}}, I am here. Reply anytime, even months from now.\n\nRooting for you,\n{{my_name}}'],
];

/* ---------------- Menu ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu(APP)
    .addItem('1. Set up my CRM (first time only)', 'setupCrm')
    .addItem('2. Send me a test of every email', 'sendTestToMe')
    .addItem('3. Turn on approve buttons', 'turnOnApproveButtons')
    .addItem('4. Turn on daily drafts', 'turnOnSending')
    .addSeparator()
    .addItem('Preview the next email for the selected person', 'previewSelected')
    .addItem('Write drafts that are due right now', 'sendDueNow')
    .addItem('Send drafts I marked Approved', 'sendApprovedNow')
    .addItem('Turn off daily drafts', 'turnOffSending')
    .addToUi();
}

/* ---------------- Setup ---------------- */

function setupCrm() {
  const ss = SpreadsheetApp.getActive();
  buildStartHere_(ss);
  buildContacts_(ss);
  buildDrafts_(ss);
  buildEmails_(ss);
  buildSettings_(ss);
  buildLog_(ss);
  ss.setActiveSheet(ss.getSheetByName(TAB.settings));
  rememberSheet_(ss);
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
  'Your contacts, your nurture emails, and your texts, in one sheet. The AI writes a draft for each person. You approve it, and it sends from your own Gmail.',
  '',
  'First time only',
  '1. Settings tab: fill in the yellow boxes. Your mailing address is required by law at the bottom of marketing email. A PO box is fine. Your member code comes from your coach.',
  '2. Menu RISEhigHER CRM, then "Send me a test of every email." Google will ask you to allow the CRM. Choose your account, click Advanced, then Go to RISEhigHER CRM, then Allow.',
  '3. Menu RISEhigHER CRM, then "Turn on approve buttons," and follow the four clicks it shows you. This makes the buttons in your morning email work.',
  '4. Menu RISEhigHER CRM, then "Turn on daily drafts."',
  '',
  'Every morning',
  'You get one email from your CRM. Each person who is due has a card with the email the AI wrote for them.',
  'Tap Approve to read it one more time and send it. Tap Edit first to change it on the Drafts tab, then come back and tap Approve. Tap Skip to skip that email.',
  'If the person has a phone number, the card also has a text. Tap Text her. Your text is copied and Google Voice opens. Paste it and send it yourself.',
  'Nothing sends until you approve it. Drafts you do not get to today wait for you tomorrow.',
  '',
  'Every week',
  'Add a person on the Contacts tab: name, email, phone if they gave it, stage, topic, and next step. Set Nurture to Start.',
  'When someone replies, their emails stop and Nurture changes to Replied. Answer them yourself. That is the whole point.',
  'To continue their emails after that, set Nurture to Resume. To pause, set it to Paused. Gray columns are filled in by the CRM.',
  '',
  'Protect people\'s trust',
  'Write only the topic and the next step. Never write down what someone shared with you in confidence. The AI only sees first name, stage, topic, and next step.',
  'Only email people who said yes to hearing from you. Only text people who gave you their number.',
  'If someone replies STOP, the CRM marks them Unsubscribed and never emails them again. Do not change that back.',
  '',
  'Your Nurture Emails tab is the plan. The AI follows each email\'s purpose and rewrites it for each person in your voice. Tags you can use: {{first_name}}, {{topic}}, {{next_step}}, {{my_name}}, {{business}}, {{booking_link}}.',
];
const START_HEADS = [4, 10, 16, 21];
const START_TRUST_ROW = 22;

function buildStartHere_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.start, 0);
  if (!isNew) return;
  const lines = START_LINES.map((l) => [l]);
  sh.getRange(1, 1, lines.length, 1).setValues(lines).setWrap(true).setFontFamily('Source Sans 3').setFontSize(11).setVerticalAlignment('top');
  sh.setColumnWidth(1, 760);
  sh.getRange('A1').setFontFamily('Poppins').setFontSize(20).setFontWeight('bold').setFontColor(NAVY);
  sh.getRange('A2').setFontColor('#586573');
  START_HEADS.forEach((r) => sh.getRange(r, 1).setFontFamily('Poppins').setFontWeight('bold').setFontColor(TEAL).setFontSize(12));
  sh.getRange(START_TRUST_ROW, 1).setBackground(LEMON);
  sh.setHiddenGridlines(true);
}

function buildContacts_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.contacts, 1);
  if (!isNew) return;
  sh.getRange(1, 1, 1, CONTACT_HEADERS.length).setValues([CONTACT_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, MEMBER_COLS));
  styleHeader_(sh.getRange(1, MEMBER_COLS + 1, 1, CONTACT_HEADERS.length - MEMBER_COLS), '#586573');
  sh.setFrozenRows(1);
  sh.setFrozenColumns(2);
  sh.setRowHeight(1, 36);
  const widths = [110, 120, 220, 120, 130, 130, 180, 200, 120, 110, 90, 120, 110, 150, 170, 110];
  widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const rows = 1000;
  const v = (list) => SpreadsheetApp.newDataValidation().requireValueInList(list, true).setAllowInvalid(false).build();
  sh.getRange(2, C.stage + 1, rows, 1).setDataValidation(v(STAGES));
  sh.getRange(2, C.nurture + 1, rows, 1).setDataValidation(v(NURTURE));
  sh.getRange(2, C.followUp + 1, rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireDate().setAllowInvalid(false).build()).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, C.nextDate + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, C.lastSent + 1, rows, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
  sh.getRange(2, C.watchSince + 1, rows, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
  sh.getRange(2, C.added + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, MEMBER_COLS + 1, rows, CONTACT_HEADERS.length - MEMBER_COLS).setBackground(TINT).setFontColor('#586573');
  sh.getRange(1, C.topic + 1).setNote('One or two words, like "pricing" or "grief group". Never what they shared with you.');
  sh.getRange(1, C.nextStep + 1).setNote('What they agreed to do next, like "book a call" or "read the guide".');
  sh.getRange(1, C.nurture + 1).setNote('Start begins the emails. Paused stops them. Resume continues after a reply. The CRM sets the rest.');
  sh.getRange(1, C.followUp + 1).setNote('Your own reminder to reach out personally. It turns yellow when the day comes.');
  const fu = sh.getRange(2, C.followUp + 1, rows, 1);
  const nu = sh.getRange(2, C.nurture + 1, rows, 1);
  const rules = [
    SpreadsheetApp.newConditionalFormatRule().whenFormulaSatisfied('=AND($I2<>"",$I2<=TODAY())').setBackground(LEMON).setRanges([fu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Replied').setBackground(SKY_TINT).setFontColor(NAVY).setBold(true).setRanges([nu]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Fix email').setBackground(LEMON).setBold(true).setRanges([nu]).build(),
  ];
  sh.setConditionalFormatRules(rules);
}

function buildDrafts_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.drafts, 2);
  if (!isNew) return;
  sh.getRange(1, 1, 1, DRAFT_HEADERS.length).setValues([DRAFT_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, DRAFT_HEADERS.length));
  styleHeader_(sh.getRange(1, D.sentOn + 1, 1, 3), '#586573');
  sh.setFrozenRows(1);
  sh.setRowHeight(1, 36);
  [120, 140, 200, 120, 70, 240, 460, 300, 110, 100, 140, 140, 90].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  const rows = 2000;
  sh.getRange(2, D.created + 1, rows, 1).setNumberFormat('mmm d, yyyy');
  sh.getRange(2, D.sentOn + 1, rows, 2).setNumberFormat('mmm d, yyyy h:mm am/pm');
  sh.getRange(2, D.body + 1, rows, 2).setWrap(true);
  sh.getRange(2, 1, rows, DRAFT_HEADERS.length).setVerticalAlignment('top');
  sh.getRange(2, D.status + 1, rows, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(DRAFT_STATUS, true).setAllowInvalid(false).build());
  sh.getRange(2, D.sentOn + 1, rows, 3).setBackground(TINT).setFontColor('#586573');
  sh.getRange(1, D.subject + 1).setNote('Change anything you like before you approve it.');
  sh.getRange(1, D.text + 1).setNote('You send this yourself from your phone. Tap Text her in your morning email.');
  sh.getRange(1, D.status + 1).setNote('Waiting means it needs you. Set Approved and it sends within the hour, or tap Approve in your morning email.');
  const st = sh.getRange(2, D.status + 1, rows, 1);
  sh.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Waiting').setBackground('#FFF6C7').setBold(true).setRanges([st]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Sent').setBackground(SKY_TINT).setFontColor(NAVY).setRanges([st]).build(),
  ]);
}

function buildEmails_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.emails, 3);
  if (!isNew) return;
  sh.getRange(1, 1, 1, EMAIL_HEADERS.length).setValues([EMAIL_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, EMAIL_HEADERS.length));
  const rows = DEFAULT_EMAILS.map((e) => e.concat(['Yes']));
  sh.getRange(2, 1, rows.length, EMAIL_HEADERS.length).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(2, 5, 50, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
  sh.setFrozenRows(1);
  [70, 80, 260, 620, 90].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(1, 2).setNote('Days after the email before it. Email 1 with 0 goes out the first send hour after you set Start.');
  sh.getRange(1, 4).setNote('This is the plan for each email. The AI keeps its purpose and rewrites it for each person in your voice. With no member code, it sends as written. Tags: {{first_name}} {{topic}} {{next_step}} {{my_name}} {{business}} {{booking_link}}. Your business name, mailing address, and a STOP line are added at the bottom for you.');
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
  sh.getRange(2, 3, rows.length, 1).setFontColor('#586573');
  const list = (vals) => SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(false).build();
  sh.getRange(rowOf('send_hour'), 2).setDataValidation(list(HOURS));
  sh.getRange(rowOf('stop_on_reply'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('summary'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('texts'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('max_per_day'), 2).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, 90).setAllowInvalid(false).build());
  sh.getRange(rowOf('sending'), 2).setBackground(TINT).setFontWeight('bold');
  sh.setFrozenRows(1);
  [210, 320, 460].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildLog_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.log, 5);
  if (!isNew) return;
  sh.getRange(1, 1, 1, LOG_HEADERS.length).setValues([LOG_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, LOG_HEADERS.length));
  sh.setFrozenRows(1);
  [150, 160, 220, 70, 280, 260].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(2, 1, 2000, 1).setNumberFormat('mmm d, yyyy h:mm am/pm');
}

/* ---------------- Settings and helpers ---------------- */

function readSettings_(ss) {
  const sh = ss.getSheetByName(TAB.settings);
  if (!sh) throw new Error('The Settings tab is missing. Use the menu: Set up my CRM.');
  const vals = sh.getRange(2, 1, SETTINGS.length, 2).getValues();
  const byLabel = {};
  vals.forEach((r) => { byLabel[String(r[0]).trim()] = r[1]; });
  const out = {};
  SETTINGS.forEach((s) => { const v = byLabel[s[1]]; out[s[0]] = (v === '' || v == null) ? s[2] : v; });
  out.max_per_day = Math.max(1, Math.min(90, Number(out.max_per_day) || 40));
  out.stop_on_reply = String(out.stop_on_reply) !== 'No';
  out.summary = String(out.summary) !== 'No';
  out.texts = String(out.texts) !== 'No';
  out.member_code = String(out.member_code || '').trim();
  out.my_voice = String(out.my_voice || '').trim().slice(0, 400);
  return out;
}

function setSetting_(ss, key, value) {
  const sh = ss.getSheetByName(TAB.settings);
  const i = SETTINGS.findIndex((s) => s[0] === key);
  if (sh && i >= 0) sh.getRange(2 + i, 2).setValue(value);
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
function asDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  if (v === '' || v == null) return null;
  const d = new Date(v);
  return isNaN(d) ? null : d;
}

function readEmails_(ss) {
  const sh = ss.getSheetByName(TAB.emails);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, EMAIL_HEADERS.length).getValues()
    .map((r) => ({ n: Number(r[0]), wait: Math.max(0, Number(r[1]) || 0), subject: String(r[2] || '').trim(), body: String(r[3] || ''), on: String(r[4]) !== 'No' }))
    .filter((e) => e.n > 0 && e.on && e.subject && e.body.trim())
    .sort((a, b) => a.n - b.n);
}

function nextStep_(emails, afterN) { return emails.find((e) => e.n > afterN) || null; }

function fill_(text, row, st) {
  const vals = {
    first_name: String(row[C.first] || '').trim() || FALLBACK.first_name,
    topic: String(row[C.topic] || '').trim() || FALLBACK.topic,
    next_step: String(row[C.nextStep] || '').trim() || FALLBACK.next_step,
    my_name: String(st.my_name || '').trim(),
    business: String(st.business || '').trim(),
    booking_link: String(st.booking_link || '').trim(),
  };
  return String(text).replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (m, k) => (k.toLowerCase() in vals ? vals[k.toLowerCase()] : m));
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

function compose_(step, row, st) {
  const subject = fill_(step.subject, row, st);
  const body = fill_(step.body, row, st);
  const foot = footer_(st);
  return { subject, bodyOnly: body, text: body + foot, html: toHtml_(body, foot) };
}

function send_(to, msg, st) {
  const opts = { to, subject: msg.subject, body: msg.text, htmlBody: msg.html, name: String(st.my_name || '').trim() };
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
   back to Start by mistake can never email them again. Script properties
   work from the sheet and from the approve buttons alike. */
function unsubList_() {
  const sp = PropertiesService.getScriptProperties();
  let list = [];
  try { list = JSON.parse(sp.getProperty('unsubscribed') || '[]'); } catch (e) { list = []; }
  try {
    const old = JSON.parse(PropertiesService.getDocumentProperties().getProperty('unsubscribed') || '[]');
    old.forEach((e) => { if (list.indexOf(e) === -1) list.push(e); });
  } catch (e) { /* no document here, which is fine */ }
  return list;
}
function addUnsub_(email) {
  const list = unsubList_();
  const e = String(email).trim().toLowerCase();
  if (list.indexOf(e) === -1) list.push(e);
  PropertiesService.getScriptProperties().setProperty('unsubscribed', JSON.stringify(list));
}

/* The approve buttons run outside the sheet, so the sheet remembers its own id. */
function rememberSheet_(ss) {
  try { PropertiesService.getScriptProperties().setProperty('sheet_id', ss.getId()); } catch (e) { /* ignore */ }
}
function sheet_() {
  let ss = null;
  try { ss = SpreadsheetApp.getActive(); } catch (e) { ss = null; }
  if (ss) { rememberSheet_(ss); return ss; }
  const id = PropertiesService.getScriptProperties().getProperty('sheet_id');
  if (!id) throw new Error('Open your CRM sheet once, then try again.');
  return SpreadsheetApp.openById(id);
}

function approveLink_(st) {
  const typed = String(st.approve_link || '').trim();
  if (/^https:\/\/script\.google\.com\/.+\/exec$/.test(typed)) return typed;
  try {
    const url = ScriptApp.getService().getUrl();
    if (url && /\/exec$/.test(url)) return url;
  } catch (e) { /* not deployed yet */ }
  return '';
}

/* ---------------- Contacts and drafts ---------------- */

function contactRows_(ss) {
  const sh = ss.getSheetByName(TAB.contacts);
  const last = sh.getLastRow();
  const data = last < 2 ? [] : sh.getRange(2, 1, last - 1, CONTACT_HEADERS.length).getValues();
  return { sh, data };
}
function findContact_(data, email) {
  const e = String(email).trim().toLowerCase();
  for (let i = 0; i < data.length; i++) if (String(data[i][C.email]).trim().toLowerCase() === e) return i;
  return -1;
}
function readDrafts_(ss) {
  const sh = ss.getSheetByName(TAB.drafts);
  if (!sh) throw new Error('The Drafts tab is missing. Use the menu: Set up my CRM.');
  const last = sh.getLastRow();
  const data = last < 2 ? [] : sh.getRange(2, 1, last - 1, DRAFT_HEADERS.length).getValues();
  return { sh, data };
}
function openDraftFor_(drafts, email, n) {
  const e = String(email).trim().toLowerCase();
  return drafts.findIndex((d) => String(d[D.email]).trim().toLowerCase() === e && Number(d[D.n]) === Number(n) &&
    (d[D.status] === 'Waiting' || d[D.status] === 'Approved'));
}
function sentSubjects_(drafts, email) {
  const e = String(email).trim().toLowerCase();
  return drafts.filter((d) => String(d[D.email]).trim().toLowerCase() === e && d[D.status] === 'Sent').map((d) => String(d[D.subject])).slice(-5);
}
function phoneOf_(v) {
  let d = String(v || '').replace(/[^\d+]/g, '');
  if (/^\d{10}$/.test(d)) d = '+1' + d;
  else if (/^1\d{10}$/.test(d)) d = '+' + d;
  return /^\+\d{8,15}$/.test(d) ? d : '';
}

/* Moves a contact past an email (sent or skipped). */
function advance_(row, emails, n, today, tz, result, name) {
  const nx = nextStep_(emails, n);
  if (nx) { row[C.nextEmail] = nx.n; row[C.nextDate] = dateFromKey_(addDays_(today, nx.wait, tz), tz); }
  else { row[C.nurture] = 'Finished'; row[C.nextEmail] = ''; row[C.nextDate] = ''; if (result) result.finished.push(name); }
}

/* ---------------- The AI writer (bookmcg.com) ---------------- */

function draftRequest_(job, st, emails) {
  const row = job.row;
  return {
    url: DRAFT_API,
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify({
      code: st.member_code,
      member: { name: String(st.my_name).trim(), business: String(st.business).trim(), voice: st.my_voice, booking_link: String(st.booking_link || '').trim() },
      person: {
        first_name: String(row[C.first] || '').trim(),
        stage: String(row[C.stage] || '').trim(),
        came_from: String(row[C.from] || '').trim(),
        topic: String(row[C.topic] || '').trim(),
        next_step: String(row[C.nextStep] || '').trim(),
      },
      email: { number: job.step.n, total: emails.length, plan_subject: job.plan.subject, plan_message: job.plan.body },
      sent_before: job.before,
      want_text: job.wantText,
    }),
  };
}

/* Writes every draft in jobs. Uses the AI when there is a member code, and the
   Nurture Emails tab as written when there is not or the AI cannot answer. */
let aiWarned = '';
function writeDrafts_(jobs, st, emails, started) {
  const out = [];
  const useAi = !!st.member_code;
  for (let i = 0; i < jobs.length; i += DRAFT_BATCH) {
    const batch = jobs.slice(i, i + DRAFT_BATCH);
    let replies = [];
    if (useAi && Date.now() - started < DRAFT_TIME_MS) {
      try { replies = UrlFetchApp.fetchAll(batch.map((j) => draftRequest_(j, st, emails))); }
      catch (err) { aiWarned = 'The AI could not be reached, so today\'s drafts came from your Nurture Emails tab.'; replies = []; }
    } else if (useAi) {
      break; // out of time: the rest are written tomorrow
    }
    batch.forEach((j, k) => {
      let d = null;
      const r = replies[k];
      if (r) {
        const code = r.getResponseCode();
        let body = {};
        try { body = JSON.parse(r.getContentText()); } catch (e) { body = {}; }
        if (code === 200 && body.ok && body.draft && body.draft.subject && body.draft.message) {
          d = { subject: String(body.draft.subject), body: String(body.draft.message), text: j.wantText ? String(body.draft.text || '') : '', by: 'AI' };
        } else if (code === 401 || code === 403) {
          aiWarned = 'Your member code did not work, so today\'s drafts came from your Nurture Emails tab. Check it on the Settings tab or ask your coach.';
        } else if (!aiWarned) {
          aiWarned = String(body.error || 'The AI was busy') + ' Some drafts came from your Nurture Emails tab.';
        }
      }
      if (!d) d = { subject: j.plan.subject, body: j.plan.body, text: j.wantText ? j.plan.text : '', by: 'Template' };
      out.push({ job: j, draft: d });
    });
  }
  return out;
}

/* ---------------- The daily run ---------------- */

function runNurture(opts) {
  opts = opts || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { busy: true };
  try {
    return runNurtureLocked_(opts);
  } finally {
    lock.releaseLock();
  }
}

function newResult_() {
  return { sent: [], drafted: [], waiting: [], replied: [], stopped: [], fixed: [], followUps: [], finished: [], notSent: '', capped: 0, later: 0, problems: [] };
}

function runNurtureLocked_(opts) {
  const started = Date.now();
  const ss = sheet_();
  const tz = tz_(ss);
  const st = readSettings_(ss);
  const now = new Date();
  const today = dayKey_(now, tz);
  const result = newResult_();

  if (!opts.manual && String(st.sending) !== 'On') return result;
  const miss = missingSettings_(st);
  if (miss.length) {
    result.notSent = 'Add these on the Settings tab first: ' + miss.join(', ') + '.';
    log_(ss, [[now, '', '', '', '', 'Nothing written. ' + result.notSent]]);
    return result;
  }

  const emails = readEmails_(ss);
  const { sh, data } = contactRows_(ss);
  const dr = readDrafts_(ss);
  const origDrafts = dr.data.length;
  const first = emails[0] || null;
  const unsub = unsubList_();
  const logRows = [];
  const jobs = [];
  const cancel = (email) => {
    const e = String(email).trim().toLowerCase();
    dr.data.forEach((d) => { if (String(d[D.email]).trim().toLowerCase() === e && (d[D.status] === 'Waiting' || d[D.status] === 'Approved')) d[D.status] = 'Cancelled'; });
  };
  let room = st.max_per_day;

  data.forEach((row, i) => {
    const name = [row[C.first], row[C.last]].filter(Boolean).join(' ').trim();
    const email = String(row[C.email] || '').trim();
    let status = String(row[C.nurture] || '').trim();

    if (!row[C.added] && (name || email)) row[C.added] = dateFromKey_(today, tz);

    const fu = asDate_(row[C.followUp]);
    if (fu && dayKey_(fu, tz) <= today && status !== 'Unsubscribed') result.followUps.push(name || email);

    if (!status) return;
    if (status !== 'Unsubscribed' && unsub.indexOf(email.toLowerCase()) !== -1) {
      row[C.nurture] = 'Unsubscribed'; row[C.nextEmail] = ''; row[C.nextDate] = ''; cancel(email); return;
    }
    if ((status === 'Start' || status === 'Resume' || status === 'Sending') && !EMAIL_RE.test(email)) {
      row[C.nurture] = 'Fix email'; result.fixed.push(name || email || 'Row ' + (i + 2)); return;
    }
    if (status === 'Fix email' && EMAIL_RE.test(email)) { status = 'Start'; }

    if (status === 'Start') {
      if (!first) return;
      cancel(email);
      row[C.nurture] = 'Sending'; status = 'Sending';
      row[C.nextEmail] = first.n;
      row[C.nextDate] = dateFromKey_(addDays_(today, first.wait, tz), tz);
      row[C.lastEmail] = ''; row[C.lastSent] = '';
      row[C.watchSince] = now;
    } else if (status === 'Resume') {
      row[C.nurture] = 'Sending'; status = 'Sending';
      row[C.watchSince] = now;
      const nx = emails.find((e) => e.n === Number(row[C.nextEmail])) || nextStep_(emails, Number(row[C.lastEmail]) || 0);
      if (!nx) { row[C.nurture] = 'Finished'; row[C.nextEmail] = ''; row[C.nextDate] = ''; result.finished.push(name || email); return; }
      row[C.nextEmail] = nx.n;
      const nd = asDate_(row[C.nextDate]);
      if (!nd || dayKey_(nd, tz) < today) row[C.nextDate] = dateFromKey_(today, tz);
    }
    if (status !== 'Sending') { cancel(email); return; }

    if (st.stop_on_reply) {
      const r = checkReply_(email, asDate_(row[C.watchSince]));
      if (r === 'stop') { addUnsub_(email); row[C.nurture] = 'Unsubscribed'; row[C.nextEmail] = ''; row[C.nextDate] = ''; cancel(email); result.stopped.push(name || email); return; }
      if (r === 'reply') { row[C.nurture] = 'Replied'; cancel(email); result.replied.push(name || email); return; }
    }

    const due = asDate_(row[C.nextDate]);
    if (!due || dayKey_(due, tz) > today) return;
    const step = emails.find((e) => e.n === Number(row[C.nextEmail])) || nextStep_(emails, Number(row[C.lastEmail]) || 0);
    if (!step) { row[C.nurture] = 'Finished'; row[C.nextEmail] = ''; row[C.nextDate] = ''; result.finished.push(name || email); return; }
    if (openDraftFor_(dr.data, email, step.n) !== -1) return; // already waiting for you
    if (room <= 0) { result.capped++; return; }
    room--;
    const phone = phoneOf_(row[C.phone]);
    const plan = compose_(step, row, st);
    jobs.push({
      row, name: name || email, email, phone, step,
      plan: { subject: plan.subject, body: plan.bodyOnly, text: '' },
      before: sentSubjects_(dr.data, email),
      wantText: !!(phone && st.texts),
    });
  });

  const written = writeDrafts_(jobs, st, emails, started);
  result.later = jobs.length - written.length;
  written.forEach((w) => {
    const id = Utilities.getUuid().replace(/-/g, '');
    if (!w.draft.text && w.job.wantText) w.draft.text = defaultText_(w.job.row, st);
    dr.data.push([dateFromKey_(today, tz), w.job.name, w.job.email, w.job.phone, w.job.step.n, w.draft.subject, w.draft.body, w.draft.text, 'Waiting', w.draft.by, '', '', id]);
    result.drafted.push(w.job.name + ', email ' + w.job.step.n);
  });
  if (aiWarned) result.problems.push(aiWarned);

  writeManaged_(sh, data);
  if (origDrafts) dr.sh.getRange(2, D.status + 1, origDrafts, 1).setValues(dr.data.slice(0, origDrafts).map((d) => [d[D.status]]));
  if (dr.data.length > origDrafts) dr.sh.getRange(2 + origDrafts, 1, dr.data.length - origDrafts, DRAFT_HEADERS.length).setValues(dr.data.slice(origDrafts));

  // Anything marked Approved on the Drafts tab goes out now too.
  sendApprovedLocked_(ss, st, result);

  if (result.capped) logRows.push([new Date(), '', '', '', '', result.capped + ' people wait until tomorrow because of your daily limit.']);
  if (result.later) logRows.push([new Date(), '', '', '', '', result.later + ' drafts wait until tomorrow because writing took too long.']);
  log_(ss, logRows);
  if (!opts.manual) sendSummary_(ss, st, result);
  return result;
}

function defaultText_(row, st) {
  const first = String(row[C.first] || '').trim() || 'there';
  return 'Hi ' + first + ', it is ' + String(st.my_name).trim() + '. I just sent you an email and wanted to make sure it found you. No pressure, just glad we connected.';
}

/* Sends one approved draft. Returns '' when sent, or the reason it was not. */
function sendDraft_(ss, st, d, contacts, emails, today, tz, result) {
  const email = String(d[D.email]).trim();
  if (unsubList_().indexOf(email.toLowerCase()) !== -1) { d[D.status] = 'Cancelled'; return 'they asked to stop getting emails'; }
  const i = findContact_(contacts, email);
  if (i === -1) { d[D.status] = 'Cancelled'; return 'they are no longer on your Contacts tab'; }
  const row = contacts[i];
  if (String(row[C.nurture]).trim() !== 'Sending') { d[D.status] = 'Cancelled'; return 'their Nurture is set to ' + (row[C.nurture] || 'blank'); }
  if (st.stop_on_reply) {
    const r = checkReply_(email, asDate_(row[C.watchSince]));
    if (r === 'stop') { addUnsub_(email); row[C.nurture] = 'Unsubscribed'; row[C.nextEmail] = ''; row[C.nextDate] = ''; d[D.status] = 'Cancelled'; result.stopped.push(d[D.name]); return 'they asked to stop getting emails'; }
    if (r === 'reply') { row[C.nurture] = 'Replied'; d[D.status] = 'Cancelled'; result.replied.push(d[D.name]); return 'they replied to you, so answer them yourself'; }
  }
  if (MailApp.getRemainingDailyQuota() < 2) return 'Gmail\'s daily limit is used up. It will go out tomorrow';
  const body = String(d[D.body]);
  const foot = footer_(st);
  const msg = { subject: String(d[D.subject]).trim(), text: body + foot, html: toHtml_(body, foot) };
  try { send_(email, msg, st); } catch (err) { return 'Gmail would not send it: ' + String(err && err.message || err).slice(0, 160); }
  const n = Number(d[D.n]);
  d[D.status] = 'Sent'; d[D.sentOn] = new Date();
  row[C.lastEmail] = n; row[C.lastSent] = new Date();
  advance_(row, emails, n, today, tz, result, d[D.name]);
  result.sent.push(d[D.name] + ', email ' + n);
  log_(ss, [[new Date(), d[D.name], email, n, msg.subject, 'Sent']]);
  return '';
}

function sendApprovedLocked_(ss, st, result) {
  const tz = tz_(ss);
  const today = dayKey_(new Date(), tz);
  const emails = readEmails_(ss);
  const { sh, data } = contactRows_(ss);
  const dr = readDrafts_(ss);
  let changed = false;
  dr.data.forEach((d, i) => {
    if (d[D.status] !== 'Approved') return;
    changed = true;
    const why = sendDraft_(ss, st, d, data, emails, today, tz, result);
    if (why) result.problems.push(d[D.name] + ': not sent because ' + why + '.');
    dr.sh.getRange(2 + i, D.status + 1, 1, 3).setValues([[d[D.status], d[D.by], d[D.sentOn]]]);
  });
  if (changed) writeManaged_(sh, data);
}

/* Writes back only the gray columns (and Nurture), so edits you make while
   the CRM is working are never overwritten. */
function writeManaged_(sh, data) {
  if (!data.length) return;
  sh.getRange(2, C.nurture + 1, data.length, CONTACT_HEADERS.length - C.nurture).setValues(data.map((r) => r.slice(C.nurture, CONTACT_HEADERS.length)));
}

/* Runs every hour: sends drafts the member marked Approved on the Drafts tab. */
function sendApproved() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { busy: true };
  try {
    const ss = sheet_();
    const st = readSettings_(ss);
    const result = newResult_();
    if (missingSettings_(st).length) return result;
    sendApprovedLocked_(ss, st, result);
    return result;
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- The morning email ---------------- */

function btn_(href, label, bg) {
  return '<a href="' + esc_(href) + '" style="display:inline-block;margin:4px 8px 4px 0;padding:10px 16px;border-radius:8px;background:' + bg +
    ';color:#FFFFFF;font-weight:bold;text-decoration:none;font-family:Arial,Helvetica,sans-serif;font-size:14px">' + label + '</a>';
}

function textLink_(phone, text, first, doneUrl) {
  return TEXT_PAGE + '#to=' + encodeURIComponent(phone) + '&n=' + encodeURIComponent(first) + '&m=' + encodeURIComponent(text) +
    (doneUrl ? '&done=' + encodeURIComponent(doneUrl) : '');
}

function card_(ss, d, rowNum, link, gid) {
  const first = String(d[D.name]).split(' ')[0];
  const edit = ss.getUrl() + '#gid=' + gid + '&range=A' + rowNum;
  let h = '<div style="border:1px solid #E4E9EE;border-top:4px solid #FFD83D;border-radius:10px;padding:16px 18px;margin:0 0 18px;background:#FFFFFF">' +
    '<div style="font-size:12px;color:#586573;text-transform:uppercase;letter-spacing:.04em">Email ' + esc_(d[D.n]) + ' to ' + esc_(d[D.name]) +
    (d[D.by] === 'Template' ? ' &middot; from your template' : '') + '</div>' +
    '<div style="font-family:Arial,Helvetica,sans-serif;font-size:17px;font-weight:bold;color:#0D3B66;margin:6px 0 8px">' + esc_(d[D.subject]) + '</div>' +
    '<div style="font-size:15px;line-height:1.5;color:#22303C;white-space:pre-wrap">' + esc_(d[D.body]) + '</div><div style="margin-top:12px">';
  if (link) {
    h += btn_(link + '?a=approve&id=' + d[D.id], 'Approve', '#FF8A3D') + btn_(edit, 'Edit first', '#0D3B66') +
      '<a href="' + esc_(link + '?a=skip&id=' + d[D.id]) + '" style="color:#586573;font-size:13px;margin-left:4px">Skip this one</a>';
  } else {
    h += btn_(edit, 'Open to approve', '#0D3B66') + '<div style="font-size:12px;color:#586573;margin-top:6px">Set Status to Approved. It sends within the hour. Finish step 3 on Start Here to get one tap Approve buttons.</div>';
  }
  h += '</div>';
  const phone = String(d[D.phone] || '');
  if (phone && String(d[D.text]).trim()) {
    const done = link ? link + '?a=texted&id=' + d[D.id] : '';
    h += '<div style="margin-top:14px;padding:12px 14px;background:#F6F8FA;border-radius:8px">' +
      '<div style="font-size:12px;color:#586573;text-transform:uppercase;letter-spacing:.04em">Text for ' + esc_(first) + (d[D.textedOn] ? ' &middot; texted' : '') + '</div>' +
      '<div style="font-size:15px;line-height:1.45;color:#22303C;margin:6px 0 8px">' + esc_(d[D.text]) + '</div>' +
      btn_(textLink_(phone, String(d[D.text]), first, done), 'Text ' + esc_(first), '#00A0A8') + '</div>';
  }
  return h + '</div>';
}

function sendSummary_(ss, st, r) {
  const dr = readDrafts_(ss);
  const waiting = [];
  dr.data.forEach((d, i) => { if (d[D.status] === 'Waiting') waiting.push({ d, rowNum: i + 2 }); });
  const quiet = !r.sent.length && !r.replied.length && !r.followUps.length && !r.stopped.length && !r.fixed.length && !r.problems.length;
  if (!waiting.length && (quiet || !st.summary)) return;
  const me = Session.getEffectiveUser().getEmail();
  if (!me) return;
  const link = approveLink_(st);
  const gid = dr.sh.getSheetId();
  const sec = (title, list) => list.length ? '<p style="margin:16px 0 4px;font-weight:bold;color:#0D3B66">' + title + '</p><ul style="margin:0;padding-left:20px">' +
    list.map((x) => '<li>' + esc_(x) + '</li>').join('') + '</ul>' : '';
  let html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#22303C;max-width:640px">' +
    '<div style="background:#0D3B66;color:#FFFFFF;padding:18px 20px;border-radius:10px 10px 0 0"><div style="font-size:20px;font-weight:bold">Good morning!</div>' +
    '<div style="color:#55C4E0;margin-top:4px">' + (waiting.length ? waiting.length + (waiting.length === 1 ? ' draft is' : ' drafts are') + ' ready for you.' : 'Here is your CRM for today.') + '</div></div>' +
    '<div style="height:4px;background:#FFD83D;margin-bottom:18px"></div>';
  if (waiting.length) {
    html += '<p style="color:#586573;margin:0 0 16px">Nothing sends until you approve it. Read each one like the person will.</p>';
    waiting.slice(0, 40).forEach((w) => { html += card_(ss, w.d, w.rowNum, link, gid); });
    if (waiting.length > 40) html += '<p>' + (waiting.length - 40) + ' more are waiting on your Drafts tab.</p>';
  }
  html += sec('Replied. Their emails stopped, so answer them yourself:', r.replied) +
    sec('Follow up with today:', r.followUps) +
    sec('Sent since yesterday:', r.sent) +
    sec('Asked to stop. They will not get any more emails:', r.stopped) +
    sec('Check these email addresses:', r.fixed) +
    sec('Please look at these:', r.problems);
  if (r.capped) html += '<p>' + r.capped + ' more people are due. Their drafts come tomorrow because of your daily limit.</p>';
  html += '<p style="margin-top:22px"><a href="' + esc_(ss.getUrl()) + '" style="color:#1D64A6">Open your CRM</a></p></div>';
  const subject = waiting.length ? 'Your CRM: ' + waiting.length + (waiting.length === 1 ? ' draft' : ' drafts') + ' to approve' :
    'Your CRM today: ' + r.replied.length + ' replied, ' + r.followUps.length + ' to follow up';
  MailApp.sendEmail({ to: me, subject, htmlBody: html, body: 'Open this email in Gmail to see your drafts, or open your CRM: ' + ss.getUrl(), name: APP });
}

/* ---------------- Approve buttons (web app) ---------------- */

function page_(title, inner) {
  const html = '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<style>body{font-family:Arial,Helvetica,sans-serif;color:#22303C;margin:0;background:#F6F8FA}.top{background:#0D3B66;color:#fff;padding:16px 20px;font-weight:bold;font-size:18px}' +
    '.bar{height:4px;background:#FFD83D}.wrap{max-width:640px;margin:0 auto;padding:18px}.card{background:#fff;border:1px solid #E4E9EE;border-radius:10px;padding:16px 18px}' +
    '.sub{font-size:18px;font-weight:bold;color:#0D3B66;margin:0 0 10px}.body{white-space:pre-wrap;line-height:1.5;font-size:15px}.muted{color:#586573;font-size:13px}' +
    'button{font-size:16px;font-weight:bold;border:0;border-radius:8px;padding:12px 18px;margin:14px 8px 0 0;cursor:pointer}.go{background:#FF8A3D;color:#fff}.go:hover{background:#F0731F}.alt{background:#E4E9EE;color:#0D3B66}' +
    '</style></head><body><div class="top">' + esc_(title) + '</div><div class="bar"></div><div class="wrap">' + inner + '</div></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function findDraft_(ss, id) {
  const dr = readDrafts_(ss);
  const i = dr.data.findIndex((d) => String(d[D.id]) === String(id));
  return { dr, i };
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const id = String(p.id || '').replace(/[^a-f0-9]/gi, '');
  if (p.a === 'texted') {
    if (id) { try { markTexted_(id); } catch (err) { /* ignore */ } }
    return ContentService.createTextOutput('ok');
  }
  let ss;
  try { ss = sheet_(); } catch (err) { return page_(APP, '<div class="card">' + esc_(err.message) + '</div>'); }
  const { dr, i } = findDraft_(ss, id);
  if (!id || i === -1) return page_(APP, '<div class="card">This draft is not on your Drafts tab anymore.</div>');
  const d = dr.data[i];
  if (d[D.status] !== 'Waiting' && d[D.status] !== 'Approved') {
    return page_(APP, '<div class="card"><p class="sub">Already done</p><p>This draft is marked <b>' + esc_(d[D.status]) + '</b>. Nothing else to do.</p></div>');
  }
  const action = p.a === 'skip' ? 'skip' : 'approve';
  const preview = '<p class="muted">Email ' + esc_(d[D.n]) + ' to ' + esc_(d[D.name]) + '</p><p class="sub">' + esc_(d[D.subject]) + '</p><div class="body">' + esc_(d[D.body]) + '</div>';
  const script = '<script>function go(kind){var b=document.querySelectorAll("button");for(var i=0;i<b.length;i++)b[i].disabled=true;' +
    'document.getElementById("msg").textContent="Working on it...";' +
    'google.script.run.withSuccessHandler(function(t){document.getElementById("msg").textContent=t;document.getElementById("btns").style.display="none";})' +
    '.withFailureHandler(function(er){document.getElementById("msg").textContent="That did not work: "+er.message;for(var i=0;i<b.length;i++)b[i].disabled=false;})' +
    '[kind==="skip"?"skipFromWeb":"approveFromWeb"]("' + id + '");}</script>';
  const btns = action === 'skip'
    ? '<button class="alt" onclick="go(\'skip\')">Yes, skip this email</button><button class="go" onclick="go(\'approve\')">Send it instead</button>'
    : '<button class="go" onclick="go(\'approve\')">Send it</button><button class="alt" onclick="go(\'skip\')">Skip this one</button>';
  return page_(action === 'skip' ? 'Skip this email?' : 'Ready to send?', '<div class="card">' + preview +
    '<div id="btns">' + btns + '</div><p id="msg" style="font-weight:bold;color:#0D3B66;margin-top:14px"></p>' +
    '<p class="muted">Want to change it first? Edit it on the Drafts tab of your CRM, then tap Approve again.</p></div>' + script);
}

function approveFromWeb(id) { return actOnDraft_(id, 'approve'); }
function skipFromWeb(id) { return actOnDraft_(id, 'skip'); }

function actOnDraft_(id, kind) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return 'Your CRM is busy for a moment. Try again in a minute.';
  try {
    const ss = sheet_();
    const st = readSettings_(ss);
    const tz = tz_(ss);
    const today = dayKey_(new Date(), tz);
    const { dr, i } = findDraft_(ss, String(id).replace(/[^a-f0-9]/gi, ''));
    if (i === -1) return 'This draft is not on your Drafts tab anymore.';
    const d = dr.data[i];
    if (d[D.status] !== 'Waiting' && d[D.status] !== 'Approved') return 'This draft is already marked ' + d[D.status] + '.';
    const emails = readEmails_(ss);
    const { sh, data } = contactRows_(ss);
    const result = newResult_();
    let msg;
    if (kind === 'skip') {
      d[D.status] = 'Skipped';
      const c = findContact_(data, d[D.email]);
      if (c !== -1 && String(data[c][C.nurture]).trim() === 'Sending') advance_(data[c], emails, Number(d[D.n]), today, tz, null, d[D.name]);
      log_(ss, [[new Date(), d[D.name], d[D.email], d[D.n], d[D.subject], 'Skipped']]);
      msg = 'Skipped. ' + String(d[D.name]).split(' ')[0] + ' moves on to the next email in the series.';
    } else {
      const miss = missingSettings_(st);
      if (miss.length) return 'Add these on the Settings tab first: ' + miss.join(', ') + '.';
      const why = sendDraft_(ss, st, d, data, emails, today, tz, result);
      msg = why ? 'Not sent, because ' + why + '.' : 'Sent to ' + d[D.name] + '. Well done.';
    }
    writeManaged_(sh, data);
    dr.sh.getRange(2 + i, D.status + 1, 1, 3).setValues([[d[D.status], d[D.by], d[D.sentOn]]]);
    return msg;
  } finally {
    lock.releaseLock();
  }
}

function markTexted_(id) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return;
  try {
    const ss = sheet_();
    const { dr, i } = findDraft_(ss, id);
    if (i === -1) return;
    dr.sh.getRange(2 + i, D.textedOn + 1).setValue(new Date());
  } finally {
    lock.releaseLock();
  }
}

/* ---------------- Menu actions ---------------- */

function turnOnApproveButtons() {
  const ss = SpreadsheetApp.getActive();
  rememberSheet_(ss);
  const st = readSettings_(ss);
  const link = approveLink_(st);
  if (link) {
    setSetting_(ss, 'approve_link', link);
    alert_('Your approve buttons are on. You are all set for step 4: Turn on daily drafts.');
    return;
  }
  alert_('Four clicks and you are done:\n\n1. Menu Extensions, then Apps Script.\n2. Top right, click Deploy, then New deployment.\n3. Click the gear next to "Select type" and choose Web app. Leave "Execute as" on Me and "Who has access" on Anyone, then click Deploy and allow the CRM if Google asks.\n4. Click Copy under Web app URL, then paste it into "Approve button link" on the Settings tab.\n\nThe buttons in your morning email only send drafts you tap. No one can see your sheet.');
}

function turnOnSending() {
  const ss = SpreadsheetApp.getActive();
  rememberSheet_(ss);
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Almost there. Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  if (!readEmails_(ss).length) { alert_('Turn on at least one email on the Nurture Emails tab first.'); return; }
  removeTriggers_();
  const h = hourOf_(st.send_hour);
  ScriptApp.newTrigger('runNurture').timeBased().everyDays(1).atHour(Math.max(0, h - 1)).create();
  ScriptApp.newTrigger('sendApproved').timeBased().everyHours(1).create();
  setSetting_(ss, 'sending', 'On');
  const label = ((h % 12) || 12) + (h < 12 ? ' AM' : ' PM');
  const more = approveLink_(st) ? '' : '\n\nOne more thing: finish step 3 on Start Here so your morning email has one tap Approve buttons.';
  const ai = st.member_code ? '' : '\n\nYou have no member code yet, so drafts come from your Nurture Emails tab as written.';
  alert_('Daily drafts are on. By about ' + label + ' each day, your drafts land in your Gmail. Nothing sends until you approve it.\n\nTo start someone, set their Nurture to Start on the Contacts tab.' + ai + more);
}

function turnOffSending() {
  removeTriggers_();
  setSetting_(SpreadsheetApp.getActive(), 'sending', 'Off');
  alert_('Daily drafts are off. Nothing new will be written or sent until you turn them back on. Your contacts, drafts, and emails are all still here.');
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers().slice().forEach((t) => {
    const f = t.getHandlerFunction();
    if (f === 'runNurture' || f === 'sendApproved') ScriptApp.deleteTrigger(t);
  });
}

function sendDueNow() {
  const r = runNurture({ manual: true });
  if (r.busy) { alert_('The CRM is already working. Try again in a minute.'); return; }
  if (r.notSent) { alert_(r.notSent); return; }
  const parts = [r.drafted.length + ' new drafts are waiting for you on the Drafts tab'];
  if (r.sent.length) parts.push(r.sent.length + ' approved drafts sent');
  if (r.replied.length) parts.push(r.replied.length + ' replied: ' + r.replied.join(', '));
  if (r.stopped.length) parts.push(r.stopped.length + ' asked to stop');
  if (r.fixed.length) parts.push(r.fixed.length + ' need a fixed email: ' + r.fixed.join(', '));
  if (r.capped) parts.push(r.capped + ' waiting until tomorrow because of your daily limit');
  r.problems.forEach((x) => parts.push(x));
  if (gmailWarned) parts.push('Reply checking is not working yet. Run Send me a test of every email to finish allowing the CRM.');
  alert_('Done.\n\n' + parts.join('\n'));
}

function sendApprovedNow() {
  const r = sendApproved();
  if (r.busy) { alert_('The CRM is already working. Try again in a minute.'); return; }
  const parts = [r.sent.length + ' sent'];
  r.problems.forEach((x) => parts.push(x));
  alert_('Done.\n\n' + parts.join('\n'));
}

function sendTestToMe() {
  const ss = SpreadsheetApp.getActive();
  rememberSheet_(ss);
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  const me = Session.getEffectiveUser().getEmail();
  const emails = readEmails_(ss);
  const sample = []; sample[C.first] = 'Sample'; sample[C.topic] = 'growing my business'; sample[C.nextStep] = 'book a call'; sample[C.stage] = 'New lead';
  const jobs = emails.map((e) => {
    const plan = compose_(e, sample, st);
    return { row: sample, name: 'Sample', email: me, phone: '', step: e, plan: { subject: plan.subject, body: plan.bodyOnly, text: '' }, before: [], wantText: false };
  });
  const written = writeDrafts_(jobs, st, emails, Date.now());
  written.forEach((w) => {
    const body = w.draft.body, foot = footer_(st);
    send_(me, { subject: 'TEST email ' + w.job.step.n + (w.draft.by === 'AI' ? ' (AI draft)' : '') + ': ' + w.draft.subject, text: body + foot, html: toHtml_(body, foot) }, st);
  });
  const ai = !st.member_code ? '\n\nThese came from your Nurture Emails tab. Add your member code on the Settings tab to get AI drafts.' : (aiWarned ? '\n\n' + aiWarned : '\n\nThese are AI drafts for a sample person. Real drafts are written for each person.');
  try { Gmail.Users.Messages.list('me', { q: 'from:' + me, maxResults: 1 }); } catch (err) {
    alert_('Your ' + written.length + ' test emails are on the way to ' + me + '.\n\nOne more thing: reply checking could not start. Ask your RISEhigHER coach.' + ai);
    return;
  }
  alert_('Your ' + written.length + ' test emails are on the way to ' + me + '. Read them like a stranger would.' + ai + '\n\nNext: Start Here, step 3.');
}

function previewSelected() {
  const ss = SpreadsheetApp.getActive();
  const sh = ss.getActiveSheet();
  if (sh.getName() !== TAB.contacts || sh.getActiveRange().getRow() < 2) { alert_('Click on a person\'s row on the Contacts tab first.'); return; }
  const row = sh.getRange(sh.getActiveRange().getRow(), 1, 1, CONTACT_HEADERS.length).getValues()[0];
  const st = readSettings_(ss);
  const emails = readEmails_(ss);
  const step = emails.find((e) => e.n === Number(row[C.nextEmail])) || nextStep_(emails, Number(row[C.lastEmail]) || 0);
  if (!step) { alert_('This person has no more emails in the series.'); return; }
  const msg = compose_(step, row, st);
  const note = st.member_code ? 'This is the plan for email ' + step.n + '. The AI rewrites it for ' + esc_(row[C.first] || 'this person') + ' on the morning it is due, and you approve it before it sends.' : 'Email ' + step.n + ' to ' + esc_(row[C.email]);
  const html = HtmlService.createHtmlOutput('<div style="font-family:Arial;font-size:13px;color:#586573">' + note +
    '</div><h3 style="font-family:Arial;color:#0D3B66">' + esc_(msg.subject) + '</h3>' + msg.html).setWidth(640).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'Next email preview');
}

function alert_(text) {
  try { SpreadsheetApp.getUi().alert(APP, text, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(text); }
}
