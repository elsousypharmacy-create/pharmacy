// يتأكد إن عمود "عملاء جدد" مبيرجعش صفر لما التريجر يعيد تحليل اليوم كل دقيقة،
// وإن صف الموظف بيتحدّث بدل ما يتكرر لما الشيت يخزن رقم الموظف كرقم.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../server/src/10_staff_stats.js'), 'utf8');
const props = {};
const ctx = {
  Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => (k in props ? props[k] : null),
    setProperty: (k, v) => { props[k] = String(v); },
    deleteProperty: k => { delete props[k]; } }) },
  Utilities: { formatDate: d => d.toISOString().slice(0, 10) },
};
vm.createContext(ctx);
vm.runInContext(src.replace(/^const /gm, 'var '), ctx);

function tuple(inv, user, phone) {
  const v = Array(56).fill('0');
  v[1] = String(inv); v[2] = 'sale'; v[26] = user; v[44] = 'عميل'; v[45] = phone; v[35] = '100'; v[40] = '100';
  return '(' + v.map(x => '"' + x + '"').join(',') + ')';
}
const day = 'INSERT INTO t VALUES ' + [tuple(1, '4', '01000000001'), tuple(2, '4', '01000000002')].join(',') + ';';

props.knownCustomers = JSON.stringify({ '01000000002': '2026-11-01' });
let st = ctx.parseStaffStats(day, '2026-12-07');
assert.deepStrictEqual([...st['4'].new_customers], ['01000000001']);
assert.deepStrictEqual([...st['4'].repeat_customers], ['01000000002']);
// الدقيقة اللي بعدها: نفس الملف، لازم العميل الجديد يفضل جديد
st = ctx.parseStaffStats(day, '2026-12-07');
assert.strictEqual(st['4'].new_customers.size, 1, 'new customer must stay new for the whole day');
// اليوم اللي بعده: يبقى متكرر
st = ctx.parseStaffStats(day, '2026-12-08');
assert.strictEqual(st['4'].new_customers.size, 0);
assert.strictEqual(st['4'].repeat_customers.size, 2);
// قيمة قديمة مش تاريخ (true) تتحسب عميل معروف
props.knownCustomers = JSON.stringify({ '01000000001': true });
st = ctx.parseStaffStats(day, '2026-12-07');
assert.ok(st['4'].repeat_customers.has('01000000001'));

// saveStaffStats: الشيت بيرجع رقم الموظف 4 كرقم، والمفتاح '4' نص
const rows = [['التاريخ', 'الموظف'], [vm.runInContext("new Date('2026-12-07T10:00:00Z')", ctx), 4, 1, 100, 0, 0, 100, 0, 1, 0, 100, 1, 0, 100, 0]];
let appended = 0, updated = 0;
const sheet = {
  getRange: () => ({ getValue: () => 'الربح الصافي', setValues: () => { updated++; }, setValue() {} }),
  getDataRange: () => ({ getValues: () => rows }),
  appendRow: () => { appended++; },
};
ctx.STAFF_SHEET_ID = 'x';
ctx.SpreadsheetApp = { openById: () => ({ getSheetByName: () => sheet }) };
props.knownCustomers = '{}';
ctx.saveStaffStats(ctx.parseStaffStats(day, '2026-12-07'), '2026-12-07');
assert.strictEqual(appended, 0, 'must update the existing row, not append a duplicate');
assert.strictEqual(updated, 1);
console.log('staff new customers: stays new all day, repeat next day, legacy values, numeric employee id row update passed');
