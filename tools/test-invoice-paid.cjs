// Regression test: PharmaClick netpaid already equals paid1 + paid2.
// A split-payment invoice (200 cash + 115 credit, netpaid 315) must count 315
// once everywhere — never netpaid + paid2 = 430 (the 2026-12-10 dashboard bug:
// صافي المبيعات showed 4,894 instead of 4,779).
const fs = require('fs'), vm = require('vm'), path = require('path');
const assert = require('assert');

function fmt(d, tz, f) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).forEach(x => p[x.type] = x.value);
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day)
    .replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second);
}
function iter(a) { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; }

// One POS line: 95 quoted fields, only the indexes the parsers read are set.
function line(o) {
  const v = new Array(95).fill('');
  v[0] = o.id || '1'; v[1] = String(o.inv); v[2] = o.type || 'sale';
  v[5] = v[6] = 'صنف تجربة'; v[7] = '1'; v[8] = '10';
  v[22] = '2026-12-10 12:00:00'; v[26] = '1'; v[27] = String(o.discount || 0);
  v[35] = String(o.netpaid); v[36] = o.w1 || '1'; v[37] = String(o.paid1 || 0);
  v[38] = o.w2 || ''; v[39] = String(o.paid2 || 0); v[40] = String(o.grand != null ? o.grand : o.netpaid);
  v[44] = 'عميل تجربة'; v[45] = o.phone || ''; v[54] = String(o.ben || 0);
  return '(' + v.map(x => '"' + x + '"').join(',') + ')';
}
const sales = 'INSERT INTO `salesinvoices` VALUES\n' + [
  // split payment, two item lines: 200 cash + 115 credit, netpaid 315
  line({ id: 1, inv: 19758, netpaid: 315, paid1: 200, w2: '2', paid2: 115, ben: 40, phone: '01000000000' }),
  line({ id: 2, inv: 19758, netpaid: 315, paid1: 200, w2: '2', paid2: 115, ben: 10, phone: '01000000000' }),
  // plain cash invoice, no phone
  line({ id: 3, inv: 19759, netpaid: 100, paid1: 100, ben: 25 }),
].join(',\n') + ';\n';
const returns = 'INSERT INTO `salesinvoices` VALUES\n' +
  line({ id: 4, inv: 19760, type: 'return', netpaid: 50, paid1: 30, w2: '3', paid2: 20, ben: 5 }) + ';\n';
const files = { 'sales2026-12-10.txt': sales, 'Returnsales2026-12-10.txt': returns, 'debits2026-12-10.txt': '' };

const props = {};
const ctx = {
  console, JSON, Math, Date, Intl, String, Number, Object, Array, RegExp, Error, Set, Map,
  parseInt, parseFloat, isFinite, encodeURIComponent, decodeURIComponent,
  Logger: { log() {} },
  Utilities: { formatDate: fmt, unzip: () => [], sleep() {}, getUuid: () => 'uuid-test' },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => props[k] ?? null,
    setProperty: (k, v) => { props[k] = String(v); },
    deleteProperty: k => delete props[k], getProperties: () => props }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, getAll: () => ({}) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  ScriptApp: { getProjectTriggers: () => [] },
  DriveApp: { getFolderById: () => ({
    getFilesByName: n => iter(files[n] != null ? [{
      getBlob: () => ({ getDataAsString: () => files[n] }),
      getId: () => 'f_' + n, getName: () => n, getSize: () => files[n].length,
      getLastUpdated: () => new Date('2026-12-10T22:00:00Z'), isTrashed: () => false }] : []),
    getId: () => 'folder', getName: () => 'logs' }) },
  SpreadsheetApp: { openById: () => { throw new Error('no sheet in test'); }, create: () => { throw new Error('no sheet in test'); } },
  UrlFetchApp: { fetch: () => { throw new Error('no net'); } },
  MailApp: {}, Session: { getScriptTimeZone: () => 'Africa/Cairo' },
  ContentService: {}, HtmlService: {},
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'server', 'Code.js'), 'utf8'), ctx);
const run = expr => vm.runInContext(expr, ctx);

// helper semantics
assert.strictEqual(run('invoicePaid_(315, 200, 115)'), 315, 'split payment counts once');
assert.strictEqual(run('invoicePaid_(100, 100, 0)'), 100);
assert.strictEqual(run('invoicePaid_(0, 0, 0)'), 0);
assert.strictEqual(run('invoicePaid_("", 200, 115)'), 315, 'missing netpaid falls back to paid1+paid2');

// dashboard raw day: gross 315+100, ret 50, net 365 (buggy code gave gross 530, net 480)
const raw = run("rawDay_('2026-12-10')");
assert.strictEqual(raw.invoices, 2);
assert.strictEqual(raw.gross, 415, 'rawDay gross must not double-count paid2, got ' + raw.gross);
assert.strictEqual(raw.ret, 50, 'split return counted once');
assert.strictEqual(raw.net, 365);
assert.strictEqual(raw.profit, 70);
assert.strictEqual(raw.visits, 2);

// staff stats
const stats = run('parseStaffStats(' + JSON.stringify(sales + returns) + ", '2026-12-10')");
const emp = Object.values(stats)[0];
assert.strictEqual(emp.sales, 415, 'staff sales must not double-count paid2, got ' + emp.sales);
assert.strictEqual(emp.returns_value, 50);

// SMS / points invoice amount
const sms = run("getUniqueSaleInvoices('2026-12-10')");
assert.strictEqual(sms['19758'].realPaid, 315, 'SMS amount must be 315, got ' + sms['19758'].realPaid);

// closing: payment split already correct; return must not double-count either
const close = run("closingDay_('2026-12-10')");
assert.strictEqual(close.cash, 300); assert.strictEqual(close.credit, 115);
assert.strictEqual(close.gross, 415); assert.strictEqual(close.ret, 50);
assert.strictEqual(close.net, 365);

// customer visits spend
const visits = run("visitDay_(DriveApp.getFolderById('x'), '2026-12-10')");
assert.deepStrictEqual(JSON.parse(JSON.stringify(visits)), { '01000000000': [1, 315] });

console.log('invoice paid: all tests passed (split 200+115 counts 315 once)');
