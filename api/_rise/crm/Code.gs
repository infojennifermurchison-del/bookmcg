/**
 * RISEhigHER CRM and Nurture Engine
 * Murchison Consulting Group
 *
 * A Google Sheet that works as a simple CRM, plus a daily nurture email
 * sequence that sends from the member's own Gmail. No server, no cost,
 * no stored passwords. Each member makes a copy of the template sheet,
 * fills in Settings, and turns on daily sending once.
 *
 * Tabs: Start Here, Contacts, Nurture Emails, Settings, Send Log.
 * Menu: RISEhigHER CRM.
 */

const APP = 'RISEhigHER CRM';
const TAB = {
  start: 'Start Here',
  contacts: 'Contacts',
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
const LOG_HEADERS = ['When', 'Name', 'Email', 'Email #', 'Subject', 'Result'];

const SETTINGS = [
  ['my_name', 'Your name', '', 'How you sign your emails, and the sender name people see.'],
  ['business', 'Business name', '', 'Shows at the bottom of every email.'],
  ['booking_link', 'Booking link', '', 'Your calendar link. Use {{booking_link}} in an email to drop it in.'],
  ['address', 'Mailing address', '', 'Required by law at the bottom of marketing email. A PO box is fine.'],
  ['reply_to', 'Reply to email (optional)', '', 'Leave blank to get replies at the Gmail you send from.'],
  ['send_hour', 'Send hour', '9 AM', 'About when each day the emails go out.'],
  ['max_per_day', 'Most emails per day', 40, 'A free Gmail account can send to about 100 people a day from a script. Keep this well under that.'],
  ['stop_on_reply', 'Stop when someone replies', 'Yes', 'When a person replies, their emails stop so you can answer them yourself.'],
  ['summary', 'Email me a daily summary', 'Yes', 'A short morning note: who replied, who to follow up with, and what was sent.'],
  ['sending', 'Daily sending', 'Off', 'Use the RISEhigHER CRM menu to turn this on or off.'],
];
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
    .addItem('3. Turn on daily sending', 'turnOnSending')
    .addSeparator()
    .addItem('Preview the next email for the selected person', 'previewSelected')
    .addItem('Send emails that are due right now', 'sendDueNow')
    .addItem('Turn off daily sending', 'turnOffSending')
    .addToUi();
}

/* ---------------- Setup ---------------- */

function setupCrm() {
  const ss = SpreadsheetApp.getActive();
  buildStartHere_(ss);
  buildContacts_(ss);
  buildEmails_(ss);
  buildSettings_(ss);
  buildLog_(ss);
  ss.setActiveSheet(ss.getSheetByName(TAB.settings));
  alert_('Your CRM is ready.\n\nNext: fill in the yellow boxes on the Settings tab (your name, business name, booking link, and mailing address).\n\nThen use the RISEhigHER CRM menu: send yourself a test of every email, and turn on daily sending.');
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

function buildStartHere_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.start, 0);
  if (!isNew) return;
  const lines = [
    ['RISEhigHER CRM'],
    ['Your contacts and your nurture emails, in one sheet. The emails send from your own Gmail.'],
    [''],
    ['First time only'],
    ['1. Settings tab: fill in the yellow boxes. Your mailing address is required by law at the bottom of marketing email. A PO box is fine.'],
    ['2. Menu RISEhigHER CRM, then "Send me a test of every email." Google will ask you to allow the CRM. Choose your account, click Advanced, then Go to RISEhigHER CRM, then Allow.'],
    ['3. Menu RISEhigHER CRM, then "Turn on daily sending."'],
    [''],
    ['Every week'],
    ['Add a person on the Contacts tab: name, email, stage, topic, and next step.'],
    ['To start their emails, set Nurture to Start. The CRM sends email 1 at your send hour, then the rest on schedule.'],
    ['When someone replies, their emails stop and Nurture changes to Replied. Answer them yourself. That is the whole point.'],
    ['To continue their emails after that, set Nurture to Resume. To pause, set it to Paused.'],
    ['Gray columns are filled in by the CRM. You do not need to touch them.'],
    [''],
    ['Protect people\'s trust'],
    ['Write only the topic and the next step. Never write down what someone shared with you in confidence.'],
    ['Only add people who gave you their email and said yes to hearing from you.'],
    ['If someone replies STOP, the CRM marks them Unsubscribed and never emails them again. Do not change that back.'],
    [''],
    ['Edit your emails on the Nurture Emails tab. Wait Days is how many days after the last email. These tags fill in for you: {{first_name}}, {{topic}}, {{next_step}}, {{my_name}}, {{business}}, {{booking_link}}.'],
  ];
  sh.getRange(1, 1, lines.length, 1).setValues(lines).setWrap(true).setFontFamily('Source Sans 3').setFontSize(11).setVerticalAlignment('top');
  sh.setColumnWidth(1, 760);
  sh.getRange('A1').setFontFamily('Poppins').setFontSize(20).setFontWeight('bold').setFontColor(NAVY);
  sh.getRange('A2').setFontColor('#586573');
  ['A4', 'A9', 'A16'].forEach((a) => sh.getRange(a).setFontFamily('Poppins').setFontWeight('bold').setFontColor(TEAL).setFontSize(12));
  sh.getRange('A17').setBackground(LEMON);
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

function buildEmails_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.emails, 2);
  if (!isNew) return;
  sh.getRange(1, 1, 1, EMAIL_HEADERS.length).setValues([EMAIL_HEADERS]);
  styleHeader_(sh.getRange(1, 1, 1, EMAIL_HEADERS.length));
  const rows = DEFAULT_EMAILS.map((e) => e.concat(['Yes']));
  sh.getRange(2, 1, rows.length, EMAIL_HEADERS.length).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.getRange(2, 5, 50, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).build());
  sh.setFrozenRows(1);
  [70, 80, 260, 620, 90].forEach((w, i) => sh.setColumnWidth(i + 1, w));
  sh.getRange(1, 2).setNote('Days after the email before it. Email 1 with 0 goes out the first send hour after you set Start.');
  sh.getRange(1, 4).setNote('Tags: {{first_name}} {{topic}} {{next_step}} {{my_name}} {{business}} {{booking_link}}. Your business name, mailing address, and a STOP line are added at the bottom for you.');
}

function buildSettings_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.settings, 3);
  if (!isNew) return;
  sh.getRange(1, 1, 1, 3).setValues([['Setting', 'Your answer', 'What it is for']]);
  styleHeader_(sh.getRange(1, 1, 1, 3));
  const rows = SETTINGS.map((s) => [s[1], s[2], s[3]]);
  sh.getRange(2, 1, rows.length, 3).setValues(rows).setWrap(true).setVerticalAlignment('middle');
  sh.getRange(2, 1, rows.length, 1).setFontWeight('bold').setFontColor(NAVY);
  sh.getRange(2, 2, 5, 1).setBackground('#FFF6C7');
  sh.getRange(2, 3, rows.length, 1).setFontColor('#586573');
  const rowOf = (key) => 2 + SETTINGS.findIndex((s) => s[0] === key);
  const list = (vals) => SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(false).build();
  sh.getRange(rowOf('send_hour'), 2).setDataValidation(list(HOURS));
  sh.getRange(rowOf('stop_on_reply'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('summary'), 2).setDataValidation(list(['Yes', 'No']));
  sh.getRange(rowOf('max_per_day'), 2).setDataValidation(SpreadsheetApp.newDataValidation().requireNumberBetween(1, 90).setAllowInvalid(false).build());
  sh.getRange(rowOf('sending'), 2).setBackground(TINT).setFontWeight('bold');
  sh.setFrozenRows(1);
  [210, 320, 460].forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function buildLog_(ss) {
  const { sh, isNew } = getOrMake_(ss, TAB.log, 4);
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
  return { subject, text: body + foot, html: toHtml_(body, foot) };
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
   back to Start by mistake can never email them again. */
function unsubList_() {
  try { return JSON.parse(PropertiesService.getDocumentProperties().getProperty('unsubscribed') || '[]'); } catch (e) { return []; }
}
function addUnsub_(email) {
  const list = unsubList_();
  const e = String(email).trim().toLowerCase();
  if (list.indexOf(e) === -1) { list.push(e); PropertiesService.getDocumentProperties().setProperty('unsubscribed', JSON.stringify(list)); }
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
  const result = { sent: [], replied: [], stopped: [], fixed: [], followUps: [], finished: [], notSent: '', capped: 0 };

  if (!opts.manual && String(st.sending) !== 'On') return result;
  const miss = missingSettings_(st);
  if (miss.length) {
    result.notSent = 'Add these on the Settings tab first: ' + miss.join(', ') + '.';
    log_(ss, [[now, '', '', '', '', 'Nothing sent. ' + result.notSent]]);
    return result;
  }

  const emails = readEmails_(ss);
  const sh = ss.getSheetByName(TAB.contacts);
  const last = sh.getLastRow();
  if (last < 2) return result;
  const data = sh.getRange(2, 1, last - 1, CONTACT_HEADERS.length).getValues();
  const managed = data.map((r) => r.slice(C.nurture));       // J to P, written back in one go
  const quota = Math.min(st.max_per_day - (st.summary ? 1 : 0), MailApp.getRemainingDailyQuota() - (st.summary ? 1 : 0));
  let left = Math.max(0, quota);
  const logRows = [];
  const first = emails[0] || null;
  const unsub = unsubList_();

  data.forEach((row, i) => {
    const m = managed[i];
    const set = (col, v) => { m[col - C.nurture] = v; row[col] = v; };
    const name = [row[C.first], row[C.last]].filter(Boolean).join(' ').trim();
    const email = String(row[C.email] || '').trim();
    let status = String(row[C.nurture] || '').trim();

    if (!row[C.added] && (name || email)) set(C.added, dateFromKey_(today, tz));

    const fu = asDate_(row[C.followUp]);
    if (fu && dayKey_(fu, tz) <= today && status !== 'Unsubscribed') result.followUps.push(name || email);

    if (!status) return;
    if (status !== 'Unsubscribed' && unsub.indexOf(email.toLowerCase()) !== -1) {
      set(C.nurture, 'Unsubscribed'); set(C.nextEmail, ''); set(C.nextDate, ''); return;
    }
    if ((status === 'Start' || status === 'Resume' || status === 'Sending') && !EMAIL_RE.test(email)) {
      set(C.nurture, 'Fix email'); result.fixed.push(name || email || 'Row ' + (i + 2)); return;
    }
    if (status === 'Fix email' && EMAIL_RE.test(email)) { status = 'Start'; }

    if (status === 'Start') {
      if (!first) return;
      set(C.nurture, 'Sending'); status = 'Sending';
      set(C.nextEmail, first.n);
      set(C.nextDate, dateFromKey_(addDays_(today, first.wait, tz), tz));
      set(C.lastEmail, ''); set(C.lastSent, '');
      set(C.watchSince, now);
    } else if (status === 'Resume') {
      set(C.nurture, 'Sending'); status = 'Sending';
      set(C.watchSince, now);
      let nx = emails.find((e) => e.n === Number(row[C.nextEmail])) || nextStep_(emails, Number(row[C.lastEmail]) || 0);
      if (!nx) { set(C.nurture, 'Finished'); set(C.nextEmail, ''); set(C.nextDate, ''); result.finished.push(name || email); return; }
      set(C.nextEmail, nx.n);
      const nd = asDate_(row[C.nextDate]);
      if (!nd || dayKey_(nd, tz) < today) set(C.nextDate, dateFromKey_(today, tz));
    }
    if (status !== 'Sending') return;

    if (st.stop_on_reply) {
      const r = checkReply_(email, asDate_(row[C.watchSince]));
      if (r === 'stop') { addUnsub_(email); set(C.nurture, 'Unsubscribed'); set(C.nextEmail, ''); set(C.nextDate, ''); result.stopped.push(name || email); return; }
      if (r === 'reply') { set(C.nurture, 'Replied'); result.replied.push(name || email); return; }
    }

    const due = asDate_(row[C.nextDate]);
    if (!due || dayKey_(due, tz) > today) return;
    const step = emails.find((e) => e.n === Number(row[C.nextEmail])) || nextStep_(emails, Number(row[C.lastEmail]) || 0);
    if (!step) { set(C.nurture, 'Finished'); set(C.nextEmail, ''); set(C.nextDate, ''); result.finished.push(name || email); return; }
    if (left <= 0) { result.capped++; return; }

    const msg = compose_(step, row, st);
    try {
      send_(email, msg, st);
      left--;
      result.sent.push((name || email) + ', email ' + step.n);
      logRows.push([new Date(), name, email, step.n, msg.subject, 'Sent']);
      set(C.lastEmail, step.n); set(C.lastSent, new Date());
      const nx = nextStep_(emails, step.n);
      if (nx) { set(C.nextEmail, nx.n); set(C.nextDate, dateFromKey_(addDays_(today, nx.wait, tz), tz)); }
      else { set(C.nurture, 'Finished'); set(C.nextEmail, ''); set(C.nextDate, ''); result.finished.push(name || email); }
    } catch (err) {
      logRows.push([new Date(), name, email, step.n, msg.subject, 'Not sent: ' + String(err && err.message || err).slice(0, 200)]);
    }
  });

  sh.getRange(2, C.nurture + 1, managed.length, managed[0].length).setValues(managed);
  if (result.capped) logRows.push([new Date(), '', '', '', '', result.capped + ' emails waited until tomorrow because of your daily limit.']);
  log_(ss, logRows);
  if (st.summary && !opts.manual) sendSummary_(ss, st, result);
  return result;
}

function sendSummary_(ss, st, r) {
  if (!r.sent.length && !r.replied.length && !r.followUps.length && !r.stopped.length && !r.fixed.length) return;
  const me = Session.getEffectiveUser().getEmail();
  if (!me) return;
  const lines = ['Good morning! Here is your RISEhigHER CRM for today.', ''];
  const sec = (title, list) => { if (list.length) { lines.push(title); list.forEach((x) => lines.push('  ' + x)); lines.push(''); } };
  sec('Replied. Their emails stopped, so answer them yourself:', r.replied);
  sec('Follow up with today:', r.followUps);
  sec('Sent this morning:', r.sent);
  sec('Asked to stop. They will not get any more emails:', r.stopped);
  sec('Check these email addresses:', r.fixed);
  if (r.capped) lines.push(r.capped + ' emails will go out tomorrow because of your daily limit.', '');
  lines.push('Open your CRM: ' + ss.getUrl());
  MailApp.sendEmail({ to: me, subject: 'Your CRM today: ' + r.replied.length + ' replied, ' + r.followUps.length + ' to follow up', body: lines.join('\n'), name: APP });
}

/* ---------------- Menu actions ---------------- */

function turnOnSending() {
  const ss = SpreadsheetApp.getActive();
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Almost there. Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  if (!readEmails_(ss).length) { alert_('Turn on at least one email on the Nurture Emails tab first.'); return; }
  removeTriggers_();
  ScriptApp.newTrigger('runNurture').timeBased().everyDays(1).atHour(hourOf_(st.send_hour)).create();
  setSetting_(ss, 'sending', 'On');
  const h = hourOf_(st.send_hour);
  alert_('Daily sending is on. Every day around ' + ((h % 12) || 12) + (h < 12 ? ' AM' : ' PM') + ', the CRM sends any emails that are due, from your own Gmail.\n\nTo start someone, set their Nurture to Start on the Contacts tab.');
}

function turnOffSending() {
  removeTriggers_();
  setSetting_(SpreadsheetApp.getActive(), 'sending', 'Off');
  alert_('Daily sending is off. Nothing will send until you turn it back on. Your contacts and emails are all still here.');
}

function removeTriggers_() {
  ScriptApp.getProjectTriggers().forEach((t) => { if (t.getHandlerFunction() === 'runNurture') ScriptApp.deleteTrigger(t); });
}

function sendDueNow() {
  const r = runNurture({ manual: true });
  if (r.busy) { alert_('The CRM is already sending. Try again in a minute.'); return; }
  if (r.notSent) { alert_(r.notSent); return; }
  const parts = [r.sent.length + ' sent'];
  if (r.replied.length) parts.push(r.replied.length + ' replied: ' + r.replied.join(', '));
  if (r.stopped.length) parts.push(r.stopped.length + ' asked to stop');
  if (r.fixed.length) parts.push(r.fixed.length + ' need a fixed email: ' + r.fixed.join(', '));
  if (r.capped) parts.push(r.capped + ' waiting until tomorrow because of your daily limit');
  if (gmailWarned) parts.push('Reply checking is not working yet. Run Send me a test of every email to finish allowing the CRM.');
  alert_('Done.\n\n' + parts.join('\n'));
}

function sendTestToMe() {
  const ss = SpreadsheetApp.getActive();
  const st = readSettings_(ss);
  const miss = missingSettings_(st);
  if (miss.length) { alert_('Fill these in on the Settings tab first:\n\n' + miss.join('\n')); return; }
  const me = Session.getEffectiveUser().getEmail();
  const emails = readEmails_(ss);
  const sample = []; sample[C.first] = 'Sample'; sample[C.topic] = 'growing my business'; sample[C.nextStep] = 'book a call';
  emails.forEach((e) => {
    const msg = compose_(e, sample, st);
    msg.subject = 'TEST email ' + e.n + ': ' + msg.subject;
    send_(me, msg, st);
  });
  try { Gmail.Users.Messages.list('me', { q: 'from:' + me, maxResults: 1 }); } catch (err) {
    alert_('Your ' + emails.length + ' test emails are on the way to ' + me + '.\n\nOne more thing: reply checking could not start. Ask your RISEhigHER coach.');
    return;
  }
  alert_('Your ' + emails.length + ' test emails are on the way to ' + me + '. Read them like a stranger would, and edit anything on the Nurture Emails tab.\n\nWhen they look right, use the menu: Turn on daily sending.');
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
  const html = HtmlService.createHtmlOutput('<div style="font-family:Arial;font-size:13px;color:#586573">Email ' + step.n + ' to ' + esc_(row[C.email]) +
    '</div><h3 style="font-family:Arial;color:#0D3B66">' + esc_(msg.subject) + '</h3>' + msg.html).setWidth(640).setHeight(560);
  SpreadsheetApp.getUi().showModalDialog(html, 'Next email preview');
}

function alert_(text) {
  try { SpreadsheetApp.getUi().alert(APP, text, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { console.log(text); }
}
