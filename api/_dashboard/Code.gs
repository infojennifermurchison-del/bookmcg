/**
 * MCG Client Dashboards
 * Murchison Consulting Group
 *
 * The storage behind bookmcg.com/dashboard. It lives in one Google Sheet, the
 * client list, and keeps one more Google Sheet per client. bookmcg.com is the
 * only caller: every request must carry the connection key made by setup.
 * Clients never open these sheets. Jennifer and Claude can read and edit them.
 *
 * Editing by hand is fine. Leave the gray ID column alone, and leave it blank
 * on a row you add: the dashboard fills it in the next time it opens.
 */

const LIST_TAB = 'Clients';
const LIST_HEADERS = ['Name', 'Business', 'Status', 'Client sheet', 'Last entry', 'Client ID', 'Sheet ID', 'Code check', 'Code good until', 'Signs in with', 'Password check', 'Wrong tries', 'Locked until'];
const L = { name: 0, biz: 1, status: 2, link: 3, last: 4, id: 5, sheet: 6, code: 7, until: 8, email: 9, pass: 10, tries: 11, lock: 12 };
const CODE_DAYS = 14, TRIES = 5, LOCK_MINUTES = 15, TRIES_PER_PLACE = 30;
const NAVY = '#0D3B66', TINT = '#F6F8FA', MUTED = '#586573';

// key, heading, type: t text, n number, d date, b yes or no
const TABS = {
  person: { tab: 'People and sales', cols: [['name', 'Name', 't'], ['type', 'Who they are', 't'], ['source', 'Where they found me', 't'], ['first', 'First talked', 'd'], ['offered', 'Heard my offer', 'd'], ['bought', 'Bought', 'd'], ['item', 'What they bought', 't'], ['qty', 'How many', 'n'], ['amount', 'Total paid', 'n'], ['repeat', 'Bought before', 'b'], ['closed', 'Not right now', 'b'], ['note', 'Notes', 't']] },
  expense: { tab: 'Expenses', cols: [['what', 'What', 't'], ['amount', 'Amount', 'n'], ['date', 'Date', 'd'], ['cat', 'Kind', 't']] },
  todo: { tab: 'Promises', cols: [['text', 'What they agreed to do', 't'], ['met', 'Meeting date', 'd'], ['due', 'Due', 'd'], ['doing', 'What they did about it', 't'], ['done', 'Done', 'b'], ['doneOn', 'Done on', 'd']] },
  check: { tab: 'Checks', cols: [['date', 'Date', 'd'], ['did', 'Times they did the work', 'n'], ['heard', 'Heard the offer', 'n'], ['came', 'Showed up', 'n'], ['choice', 'Now what', 't'], ['note', 'What they learned', 't']] },
  // Leadership clients only, people who lead others and do not run a business
  walk: { tab: 'Classroom walks', cols: [['date', 'Date sent', 'd'], ['meet', 'For the meeting on', 'd'], ['walked', 'Science classrooms visited', 'n'], ['claim', 'Students made a claim', 'n'], ['evid', 'Students supported it with evidence', 'n'], ['model', 'Students created a model', 'n'], ['act', 'One thing they will do with teachers', 't']] },
  training: { tab: 'Teacher trainings', cols: [['date', 'Date', 'd'], ['change', 'What they want to see in classrooms after it', 't']] },
  meet: { tab: 'Meetings', cols: [['date', 'Meeting date', 'd']] },
};
const BUSINESS = ['person', 'expense', 'todo', 'check'], LEADER = ['walk', 'todo', 'training', 'meet'];
const PLAN_TAB = 'Plan';
const WANTS = 8;

/* ---------------- Setup, run once ---------------- */

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MCG Dashboards').addItem('Set up, or show my connection key', 'setup').addToUi();
}

function setup() {
  const ss = SpreadsheetApp.getActive();
  listSheet_(ss);
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('KEY')) p.setProperty('KEY', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''));
  SpreadsheetApp.getUi().alert('Connection key', 'Copy this into Vercel as DASHBOARD_SECRET. Treat it like a password and never paste it in a chat or an email.\n\n' + p.getProperty('KEY'), SpreadsheetApp.getUi().ButtonSet.OK);
}

function listSheet_(ss) {
  let sh = ss.getSheetByName(LIST_TAB);
  if (sh) { upgrade_(sh); return sh; }
  sh = ss.insertSheet(LIST_TAB, 0);
  head_(sh, LIST_HEADERS, 3);
  return sh;
}

// The list made before clients had their own passwords is five columns short.
function upgrade_(sh) {
  if (String(sh.getRange(1, LIST_HEADERS.length).getValues()[0][0]) === LIST_HEADERS[LIST_HEADERS.length - 1]) return;
  head_(sh, LIST_HEADERS, 3);
  const n = sh.getLastRow() - 1;
  if (n > 0) sh.getRange(2, L.until + 1, n, 1).setValues(Array.from({ length: n }, () => [until_()]));
}

function until_() { return new Date(Date.now() + CODE_DAYS * 864e5); }
function time_(v) { return v instanceof Date ? v.getTime() : Number(v) || 0; }

function head_(sh, headers, plain) {
  sh.getRange(1, 1, 1, headers.length).setValues([headers]).setBackground(NAVY).setFontColor('#FFFFFF').setFontWeight('bold');
  if (plain < headers.length) sh.getRange(1, plain + 1, 1, headers.length - plain).setBackground(MUTED);
  sh.setFrozenRows(1);
}

/* ---------------- The only door in ---------------- */

function doGet() { return out_({ ok: false, error: 'Nothing to see here.' }); }

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad request' }); }
  const key = PropertiesService.getScriptProperties().getProperty('KEY');
  if (!key || !same_(String(b.key || ''), key)) return out_({ ok: false, error: 'not allowed' });
  const writes = ['save', 'remove', 'plan', 'add', 'code', 'status', 'load', 'signin', 'who', 'signed', 'password'].indexOf(b.action) >= 0;
  const lock = LockService.getScriptLock();
  try {
    if (writes) lock.waitLock(25000);
    return out_(Object.assign({ ok: true }, handle_(b)));
  } catch (err) {
    if (!err || !err.say) console.error(err);
    return out_({ ok: false, error: String(err && err.say || 'The dashboard could not save or load that.'), gone: !!(err && err.gone) });
  } finally {
    if (writes) { SpreadsheetApp.flush(); lock.releaseLock(); }
  }
}

function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function same_(a, b) { let d = a.length ^ b.length; for (let i = 0; i < b.length; i++) d |= a.charCodeAt(i % (a.length || 1)) ^ b.charCodeAt(i); return d === 0; }
function fail_(say, gone) { const e = new Error(say); e.say = say; e.gone = !!gone; throw e; }

function handle_(b) {
  const ss = SpreadsheetApp.getActive(), sh = listSheet_(ss);
  const last = sh.getLastRow();
  const rows = last < 2 ? [] : sh.getRange(2, 1, last - 1, LIST_HEADERS.length).getValues();
  const active = (r) => String(r[L.status]) === 'Active';

  const set = (i, col, v) => sh.getRange(i + 2, col + 1).setValue(v);

  // Signing in. Tries are counted before the answer goes back, so many at once still count.
  if (b.action === 'signin' || b.action === 'who') {
    const cache = CacheService.getScriptCache(), k = 'place' + String(b.place || ''), n = Number(cache.get(k)) || 0;
    if (n >= TRIES_PER_PLACE) return { slow: true };
    cache.put(k, String(n + 1), LOCK_MINUTES * 60);
  }
  if (b.action === 'signin') {
    const r = rows.find((x) => active(x) && x[L.code] && !x[L.pass] && same_(String(b.code || ''), String(x[L.code])));
    if (r && time_(r[L.until]) < Date.now()) return { old: true };
    return { client: r ? String(r[L.id]) : null };
  }
  if (b.action === 'who') {
    const i = rows.findIndex((x) => active(x) && x[L.pass] && b.email && String(x[L.email]) === String(b.email));
    if (i < 0) return { client: null };
    const r = rows[i];
    if (time_(r[L.lock]) > Date.now()) return { slow: true };
    const tries = (Number(r[L.tries]) || 0) + 1;
    if (tries >= TRIES) { set(i, L.tries, 0); set(i, L.lock, new Date(Date.now() + LOCK_MINUTES * 60000)); } else set(i, L.tries, tries);
    return { client: String(r[L.id]), pass: String(r[L.pass]), code: String(r[L.code]) };
  }
  if (b.action === 'list') return { clients: rows.filter((r) => r[L.id]).map((r) => ({ id: String(r[L.id]), name: String(r[L.name]), biz: String(r[L.biz]), active: active(r), own: !!r[L.pass], until: time_(r[L.until]) || null })) };
  if (b.action === 'add') {
    const doc = SpreadsheetApp.create('Dashboard: ' + String(b.name));
    build_(doc, !!b.leader);
    sh.getRange(last + 1, 1, 1, LIST_HEADERS.length).setValues([[txt_(b.name), txt_(b.biz), 'Active', doc.getUrl(), '', txt_(b.client), txt_(doc.getId()), txt_(b.code), until_(), '', '', '', '']]);
    return { client: b.client };
  }

  // Everything below belongs to one client.
  const i = rows.findIndex((r) => r[L.id] && String(r[L.id]) === String(b.client));
  if (i < 0) fail_('That client is not on the list.', true);
  const row = rows[i];
  // A client's own request also carries the stamp they signed in with, so a new code, a new password or a closed client shuts the old one out at once.
  if (b.role !== 'coach' && !(active(row) && same_(String(b.code || ''), String(row[L.code])))) fail_('Please sign in again.', true);
  if (b.action === 'signed') { set(i, L.tries, ''); set(i, L.lock, ''); return {}; }
  if (b.action === 'password') {
    if (b.role !== 'setup' || row[L.pass] || time_(row[L.until]) < Date.now()) fail_('Please sign in again.', true);
    if (rows.some((x, j) => j !== i && String(x[L.email]) === String(b.email))) return { taken: true };
    sh.getRange(i + 2, L.code + 1, 1, 6).setValues([[txt_(b.stamp), '', txt_(b.email), txt_(b.pass), '', '']]);
    return {};
  }
  // A code from Jennifer only opens the page where the client picks a password.
  if (b.role !== 'coach' && !row[L.pass]) fail_('Please sign in again.', true);

  if (b.action === 'code') { sh.getRange(i + 2, L.code + 1, 1, 6).setValues([[txt_(b.newCode), until_(), '', '', '', '']]); return {}; }
  if (b.action === 'status') { sh.getRange(i + 2, L.status + 1).setValue(b.active ? 'Active' : 'Closed'); return {}; }

  const doc = SpreadsheetApp.openById(String(row[L.sheet]));
  if (b.action === 'load') return { client: { id: String(row[L.id]), name: String(row[L.name]), biz: String(row[L.biz]), leader: leader_(doc), plan: readPlan_(doc) }, entries: readAll_(doc) };
  if (b.action === 'plan' && leader_(doc)) fail_('This dashboard has no plan page.');
  if (b.action === 'plan') writePlan_(doc, b.plan || {});
  else if (b.action === 'save') saveEntry_(doc, b.entry);
  else if (b.action === 'remove') removeEntry_(doc, b.id);
  else fail_('Unknown request.');
  sh.getRange(i + 2, L.last + 1).setValue(new Date()).setNumberFormat('mmm d, yyyy h:mm am/pm');
  return {};
}

/* ---------------- One client's sheet ---------------- */

// A leadership client's sheet is the one with a tab for classroom walks. Each kind of sheet only ever gets its own tabs.
function leader_(doc) { return !!doc.getSheetByName(TABS.walk.tab); }
function kinds_(doc) { return leader_(doc) ? LEADER : BUSINESS; }

function build_(doc, leader) {
  const first = doc.getSheets()[0];
  if (leader) {
    LEADER.forEach((k) => tab_(doc, k));
    doc.deleteSheet(first);
    return;
  }
  first.setName(PLAN_TAB);
  writePlan_(doc, {});
  BUSINESS.forEach((k) => tab_(doc, k));
}

function tab_(doc, kind) {
  const t = TABS[kind];
  let sh = doc.getSheetByName(t.tab);
  if (sh) return sh;
  sh = doc.insertSheet(t.tab);
  head_(sh, t.cols.map((c) => c[1]).concat(['ID']), t.cols.length);
  t.cols.forEach((c, i) => { if (c[2] === 'd') sh.getRange(2, i + 1, 1000, 1).setNumberFormat('mmm d, yyyy'); if (c[0] === 'amount') sh.getRange(2, i + 1, 1000, 1).setNumberFormat('$#,##0.00'); });
  sh.getRange(2, t.cols.length + 1, 1000, 1).setFontColor(MUTED).setBackground(TINT);
  return sh;
}

/* What people type is always stored as plain text, so nothing typed on the
   dashboard can ever run as a formula in this account. */
function txt_(v) { const s = String(v == null ? '' : v); return s === '' ? '' : "'" + s; }

function cell_(v, type, tz) {
  if (type === 'n') return v == null || v === '' || !isFinite(Number(v)) ? '' : Number(v);
  if (type === 'b') return v ? 'Yes' : '';
  if (type === 'd') return /^\d{4}-\d\d-\d\d$/.test(String(v || '')) ? Utilities.parseDate(v + ' 12:00', tz, 'yyyy-MM-dd HH:mm') : '';
  return txt_(v);
}

function value_(v, type, tz) {
  if (type === 'n') return v === '' || !isFinite(Number(v)) ? null : Number(v);
  if (type === 'b') return v === true || /^(yes|true|x)$/i.test(String(v).trim());
  if (type === 'd') {
    if (v instanceof Date && !isNaN(v)) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    // a date added by another tool can arrive as the sheet's bare day number
    if (typeof v === 'number' && v > 36526 && v < 73051) return new Date(Math.floor(v - 25569) * 864e5).toISOString().slice(0, 10);
    const m = String(v).match(/^\d{4}-\d\d-\d\d/); return m ? m[0] : null;
  }
  return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : v === '' ? null : String(v);
}

function readAll_(doc) {
  const tz = doc.getSpreadsheetTimeZone(), all = [];
  kinds_(doc).forEach((kind) => {
    const sh = tab_(doc, kind), cols = TABS[kind].cols, n = sh.getLastRow() - 1;
    if (n < 1) return;
    sh.getRange(2, 1, n, cols.length + 1).getValues().forEach((r, i) => {
      if (!cols.some((c, j) => r[j] !== '')) return;
      let id = String(r[cols.length] || '');
      if (!id) { id = Utilities.getUuid().replace(/-/g, '').slice(0, 16); sh.getRange(i + 2, cols.length + 1).setValue(txt_(id)); }
      const e = { id, kind };
      cols.forEach((c, j) => { e[c[0]] = value_(r[j], c[2], tz); });
      all.push(e);
    });
  });
  return all;
}

function findRow_(sh, width, id) {
  const n = sh.getLastRow() - 1;
  if (n < 1) return -1;
  const i = sh.getRange(2, width, n, 1).getValues().findIndex((r) => String(r[0]) === String(id));
  return i < 0 ? -1 : i + 2;
}

function saveEntry_(doc, e) {
  const t = TABS[e && e.kind];
  if (!t || !e.id || kinds_(doc).indexOf(e.kind) < 0) fail_('Unknown entry.');
  const sh = tab_(doc, e.kind), tz = doc.getSpreadsheetTimeZone(), w = t.cols.length + 1;
  const at = findRow_(sh, w, e.id);
  sh.getRange(at > 0 ? at : Math.max(1, sh.getLastRow()) + 1, 1, 1, w).setValues([t.cols.map((c) => cell_(e[c[0]], c[2], tz)).concat([txt_(e.id)])]);
}

function removeEntry_(doc, id) {
  kinds_(doc).forEach((k) => {
    const sh = tab_(doc, k), at = findRow_(sh, TABS[k].cols.length + 1, id);
    if (at > 0) sh.getRange(at, 1, 1, TABS[k].cols.length + 1).clearContent();
  });
}

/* ---------------- The plan, one question per row ---------------- */

const N4 = [0, 1, 2, 3], N3 = [0, 1, 2];
function planRows_(p) {
  const w = p.work || {}, rows = [], add = (label, v, num) => rows.push([label, num ? (v == null || v === '' ? '' : Number(v)) : txt_(v)]);
  add('My goal for the year', p.goal); add('Revenue goal', p.money, 1);
  N3.forEach((i) => { const o = (p.offers || [])[i] || {}, l = 'Offer ' + (i + 1) + ': '; add(l + 'unit', o.unit); add(l + 'price', o.price, 1); add(l + 'money from it this year', o.goal, 1); add(l + 'yes rate, percent', o.yes, 1); add(l + 'yes rate is a guess (Yes or No)', o.unit ? (o.guess ? 'Yes' : 'No') : ''); });
  N4.forEach((i) => add('Quarter ' + (i + 1) + ': percent of the year', (p.shares || [25, 25, 25, 25])[i], 1));
  N4.forEach((i) => add('Quarter ' + (i + 1) + ': done by the end', (w.miles || [])[i]));
  for (let i = 0; i < WANTS; i++) { const x = (w.wants || [])[i] || {}, l = 'Want ' + (i + 1) + ': '; add(l + 'what', x.what); add(l + 'how it helps', x.how); add(l + 'when', x.when); }
  add('Before I start something new', w.gate);
  N3.forEach((i) => { const f = (w.focus || [])[i] || {}, l = 'Focus ' + (i + 1) + ': '; add(l + 'what', f.what); add(l + 'why', f.why); add(l + 'how I know I did it', f.did); add(l + 'how I know it is working', f.worked); });
  add('The problem this work fixes', w.problem); add('How often', w.often); add('Times this quarter', w.times, 1); add('People who need to hear my offer', w.hear, 1); add('People who need to show up', w.come, 1); add('Day I check my numbers', w.day);
  N3.forEach((i) => add('Date we measure together ' + (i + 1), (w.review || [])[i]));
  return rows;
}

function writePlan_(doc, p) {
  const sh = doc.getSheetByName(PLAN_TAB) || doc.insertSheet(PLAN_TAB, 0), rows = planRows_(p);
  head_(sh, ['Question', 'Answer'], 2);
  sh.getRange(2, 1, rows.length, 2).setValues(rows).setWrap(true).setVerticalAlignment('top');
  sh.setColumnWidth(1, 300); sh.setColumnWidth(2, 560);
}

function readPlan_(doc) {
  const sh = doc.getSheetByName(PLAN_TAB), n = sh ? sh.getLastRow() - 1 : 0, tz = doc.getSpreadsheetTimeZone(), m = {};
  if (n > 0) sh.getRange(2, 1, n, 2).getValues().forEach((r) => { m[String(r[0])] = r[1]; });
  const t = (k) => value_(m[k] == null ? '' : m[k], 't', tz) || '', d = (k) => value_(m[k] == null ? '' : m[k], 'd', tz), num = (k) => Number(m[k]) || 0;
  const offers = N3.map((i) => { const l = 'Offer ' + (i + 1) + ': '; return { unit: t(l + 'unit'), price: num(l + 'price'), goal: num(l + 'money from it this year'), yes: num(l + 'yes rate, percent'), guess: !/^no$/i.test(t(l + 'yes rate is a guess (Yes or No)')) }; }).filter((o) => o.unit);
  if (!offers.length && !num('Revenue goal') && !t('My goal for the year')) return {};
  const wants = []; for (let i = 0; i < WANTS; i++) { const l = 'Want ' + (i + 1) + ': '; if (t(l + 'what')) wants.push({ what: t(l + 'what'), how: t(l + 'how it helps'), when: t(l + 'when') }); }
  return {
    goal: t('My goal for the year'), money: num('Revenue goal'), offers, shares: N4.map((i) => num('Quarter ' + (i + 1) + ': percent of the year')),
    work: {
      wants, gate: t('Before I start something new'), miles: N4.map((i) => t('Quarter ' + (i + 1) + ': done by the end')),
      focus: N3.map((i) => { const l = 'Focus ' + (i + 1) + ': '; return { what: t(l + 'what'), why: t(l + 'why'), did: t(l + 'how I know I did it'), worked: t(l + 'how I know it is working') }; }).filter((f) => f.what),
      problem: t('The problem this work fixes'), often: t('How often'), times: num('Times this quarter'), hear: num('People who need to hear my offer'), come: num('People who need to show up'), day: t('Day I check my numbers'),
      review: N3.map((i) => d('Date we measure together ' + (i + 1))).filter(Boolean),
    },
  };
}
