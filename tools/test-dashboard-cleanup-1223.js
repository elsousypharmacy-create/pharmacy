// 2026-12-23 dashboard review fixes:
// 1) POS daily «متنوعة» includes salaries, so Dec 10 salaries (28,500) were counted again as «فرق غير مفصّل».
// 2) «سجل العملاء الجدد» re-added the same customer every minute (0101… vs stored number 101…, and dates read
//    in another time zone): Dec 2026 had 14,556 rows for ~76 customers. Writes must dedupe, reads must count
//    each phone once (its first day), and the one-time cleanup keeps one row per day+phone after a checked backup.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const root = path.join(__dirname, '..');
const load = (ctx, files) => { vm.createContext(ctx); files.forEach(f => vm.runInContext(fs.readFileSync(path.join(root, 'server/src', f), 'utf8'), ctx)); return ctx; };
const fmt = (d, tz) => { const off = tz === 'Asia/Riyadh' ? 3 : 2; return new Date(d.getTime() + off * 3600000).toISOString().slice(0, 10); };
let props = {};
const Props = { getScriptProperties: () => ({ getProperty: k => props[k] == null ? null : props[k], setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) };

/* ── 1) ledger vs itemized expenses ── */
const e = load({ console, Date, Math, JSON, String, parseFloat, Utilities: { formatDate: fmt }, PropertiesService: Props }, ['63_expenses.js']);
const items = [
  { date: '2026-12-10', category: 'مصروفات مرتبات', amount: 6000 }, { date: '2026-12-10', category: 'مصروفات مرتبات', amount: 5000 },
  { date: '2026-12-10', category: 'مصروفات مرتبات', amount: 5000 }, { date: '2026-12-10', category: 'مصروفات مرتبات', amount: 12500 },
  { date: '2026-12-10', category: 'مصروفات متنوعة', amount: 420 },
  { date: '2026-12-10', category: 'مصروفات مشتروات شركات', amount: 9000 },
  { date: '2026-12-10', category: 'ايراد خدمات', amount: 50, isIncome: true },
  { date: '2026-12-22', category: 'مصروفات متنوعة', amount: 4000 }];
const out = e.applyLedger_(items, [{ day: '2026-12-10', misc: 28920, purch: 9102 }, { day: '2026-12-22', misc: 4480, purch: 9102 }]);
const extra = out.filter(x => x.fromLedger);
assert.equal(extra.filter(x => x.date === '2026-12-10').length, 0, 'salaries must not come back as «فرق غير مفصّل»');
assert.deepEqual(extra.map(x => [x.date, x.amount]), [['2026-12-22', 480]], 'a real gap is still filled');

/* ── 2) new-customer log ── */
const SHEET = 'سجل العملاء الجدد';
function makeSheet(rows, tz) {
  // rows: [value, display] for date, plus emp, name, phone(number like Sheets stores it)
  let data = rows.map(r => r.slice());
  const fmts = {};
  const sh = {
    getParent: () => ({ getSpreadsheetTimeZone: () => tz }),
    getLastRow: () => data.length + 1,
    getRange: (r, c, nr, nc) => ({
      getValues: () => data.slice(r - 2, r - 2 + nr).map(x => [x[0].v, x[1], x[2], x[3]].slice(c - 1, c - 1 + nc)),
      getDisplayValues: () => data.slice(r - 2, r - 2 + nr).map(x => [x[0].d, String(x[1]), String(x[2]), String(x[3])].slice(c - 1, c - 1 + nc)),
      setNumberFormat: f => { fmts[r + ':' + c] = f; },
      clearContent: () => { data = data.slice(0, r - 2); },
      setValues: vals => { vals.forEach((v, i) => { const isText = fmts[r + ':1'] === '@' || typeof v[0] !== 'string';
        const cell = typeof v[0] === 'string' ? (isText ? { v: v[0], d: v[0] } : { v: new Date(v[0] + 'T00:00:00+03:00'), d: v[0] }) : v[0];
        data[r - 2 + i] = [cell, v[1], v[2], typeof v[3] === 'string' && /^0\d+$/.test(v[3]) ? Number(v[3]) : v[3]]; }); }
    })
  };
  sh._data = () => data;
  return sh;
}
// Stored like Sheets did it: date became a Date at midnight Riyadh (shows 2026-12-19, Cairo reads 2026-12-18), phone lost its 0.
const day = d => ({ v: new Date(d + 'T00:00:00+03:00'), d });
const base = [];
for (let i = 0; i < 300; i++) base.push([day('2026-12-19'), '3', 'عميل', 1012345678]);
base.push([day('2026-12-19'), '3', 'عميل ب', 1098765432], [day('2026-12-01'), '2', 'قديم', 1112223334], [day('2026-12-20'), '2', 'قديم', 1112223334]);
let sheet = makeSheet(base, 'Asia/Riyadh');
let copies = 0, copySheet = null;
const ctx = load({ console, Date, Math, JSON, String, Set, Object, Number, parseFloat, parseInt,
  Utilities: { formatDate: (d, tz, f) => f === 'H' ? String(props.__hour || 3) : fmt(d, tz) },
  PropertiesService: Props, Logger: { log: () => {} },
  SpreadsheetApp: { openById: id => ({ getSheetByName: () => id === 'COPY' ? copySheet : sheet, getSpreadsheetTimeZone: () => 'Asia/Riyadh' }) },
  DriveApp: { getFileById: () => ({ makeCopy: () => { copies++; copySheet = makeSheet(sheet._data(), 'Asia/Riyadh'); return { getId: () => 'COPY' }; } }) },
  STAFF_SHEET_ID: 'S', resolveEmpName: x => 'موظف ' + x,
  resolveRange_: p => p.range === 'all' ? { from: '2000-01-01', to: '2099-12-31' } : { from: '2026-12-01', to: '2026-12-31' } },
  ['10_staff_stats.js', '61_finance.js']);
// a minute run on 2026-12-19 sees the same customer again (POS gives 010…)
const stats = { '3': { new_customers: new Set(['01012345678', '01098765432']), phoneNames: {} } };
const before = sheet._data().length;
ctx.logNewCustomers(stats, '2026-12-19');
assert.equal(sheet._data().length, before, 'same customer on the same day must not be added again');
ctx.logNewCustomers({ '3': { new_customers: new Set(['01055555555']), phoneNames: {} } }, '2026-12-19');
assert.equal(sheet._data().length, before + 1, 'a really new customer is still logged');

let d = ctx.getNewCustomersDetail({ range: 'month' });
assert.deepEqual(d.customers.map(x => x.date + ' ' + x.phone).sort(), ['2026-12-01 1112223334', '2026-12-19 1012345678', '2026-12-19 1055555555', '2026-12-19 1098765432'],
  'each customer counted once, on the day the sheet shows');
assert.equal(d.customers.find(x => x.phone === '1112223334').date, '2026-12-01', 'first day wins');

// cleanup: not during opening hours
props.__hour = 11; assert.equal(ctx.newCustLogCleanupOnce_(), null); assert.equal(copies, 0);
props.__hour = 3;
const res = ctx.newCustLogCleanupOnce_();
assert.equal(copies, 1, 'full backup copy first');
assert.equal(res.before, before + 1);
assert.equal(res.after, 5, 'one row per day+phone (2 on 12-19 + new one + two days of the old customer)');
assert.equal(copySheet._data().length, before + 1, 'backup keeps every original row');
assert.equal(ctx.newCustLogCleanupOnce_(), null, 'runs only once'); assert.equal(copies, 1);
d = ctx.getNewCustomersDetail({ range: 'all' });
assert.equal(d.customers.length, 4); assert.equal(d.cleanup.after, 5);
// backup check failure → nothing is cleared
props = {}; props.__hour = 3; const big = sheet._data().length;
sheet = makeSheet(base, 'Asia/Riyadh');
const ctx2Drive = ctx.DriveApp; ctx.DriveApp = { getFileById: () => ({ makeCopy: () => { copySheet = makeSheet([], 'Asia/Riyadh'); return { getId: () => 'COPY' }; } }) };
assert.throws(() => ctx.newCustLogCleanupOnce_(), /backup check failed/);
assert.equal(sheet._data().length, base.length, 'a failed backup leaves the log untouched');
ctx.DriveApp = ctx2Drive;
console.log('PASS dashboard cleanup 12-23: no salary double count; new-customer log dedupes, counts once, cleans after a checked backup');
