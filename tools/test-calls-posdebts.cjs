/* Debts on the calls page follow PharmaClick's own debits table (2026-12-28).
   Run: node tools/test-calls-posdebts.cjs */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const fin = fs.readFileSync(__dirname + '/../server/src/61_finance.js', 'utf8');
const ex = fs.readFileSync(__dirname + '/../server/src/64b_calls_extras.js', 'utf8');
function ctxWith(sql) {
  const store = {};
  const ctx = { CacheService: { getScriptCache: () => ({ get: k => store[k] || null, put: (k, v) => { store[k] = v; } }) },
    DriveApp: { searchFiles: () => { let d = 0; return { hasNext: () => !d, next: () => { d = 1; return { getName: () => 'pharmaclick_backup_9882.zip', getLastUpdated: () => new Date(5), getId: () => 'f', getBlob: () => ({ setContentType() {} }) }; } }; } },
    Utilities: { unzip: () => [{ getName: () => 'db.sql', getDataAsString: () => sql }] } };
  vm.createContext(ctx);
  vm.runInContext(fin.slice(fin.indexOf('function sqlTuples_'), fin.indexOf('function backupProbe')), ctx);
  const a = ex.indexOf('function callsxPhone_'), b = ex.indexOf('function callsxStock_');
  vm.runInContext(ex.slice(a, b), ctx);
  return ctx;
}
const head = "CREATE TABLE `debits` (\n  `id` int,\n  `customerid` int,\n  `customerphone` varchar(20),\n  `time` datetime,\n  `debit` decimal(10,2),\n  `ispaid` int,\n  `paid` decimal(10,2),\n  `lastedit` datetime\n) ENGINE=InnoDB;\n";
const rows = [], debtors = [];
for (let i = 0; i < 10; i++) {                       // ten customers that agree with the files
  const ph = '0100000000' + i;
  rows.push(`(${i},${i},'${ph}','2026-12-01 10:00:00',100.00,0,40.00,'2026-12-01 10:00:00')`);
  rows.push(`(${i + 100},${i},'${ph}','2026-11-01 10:00:00',30.00,1,30.00,'2026-11-01 10:00:00')`);
  debtors.push({ name: 'c' + i, phone: ph, net: 60, lastActivity: '2026-12-01 10:00:00' });
}
rows.push("(200,50,'01200000000','2026-12-20 10:00:00',50.00,0,30.00,'2026-12-20 10:00:00')"); // POS 20, file 50
debtors.push({ name: 'changed', phone: '01200000000', net: 50, lastActivity: '2026-12-02 10:00:00' });
debtors.push({ name: 'returned', phone: '01140000000', net: 99, lastActivity: '2026-04-02 18:56:42' });   // no POS rows
debtors.push({ name: 'newer', phone: '01300000000', net: 77, lastActivity: '2026-12-28 15:00:00' });      // after the backup
debtors.push({ name: 'id', phone: '7', net: 10, lastActivity: '2026-01-01 00:00:00' });                    // internal id, no phone
const sql = head + 'INSERT INTO `debits` VALUES ' + rows.join(',') + ';\n';

const ctx = ctxWith(sql);
const pos = vm.runInContext('callsxPosDebts_()', ctx);
assert.strictEqual(pos.owed['01000000003'], 60, 'unpaid rest is debit minus paid; paid rows count 0');
assert.strictEqual(pos.owed['01200000000'], 20);
assert.strictEqual(pos.asOf, '2026-12-20 10:00:00');
ctx.D = debtors; ctx.P = pos;
const res = vm.runInContext('callsxPosApply_(D, P)', ctx);
const by = n => res.debtors.find(d => d.name === n);
assert.ok(res.check.applied, 'applied when most customers agree');
assert.strictEqual(by('changed').net, 20, 'POS balance wins');
assert.strictEqual(by('returned').net, 0, 'cleared in the POS (no rows left) goes to 0');
assert.strictEqual(by('newer').net, 77, 'activity after the backup keeps the file value');
assert.strictEqual(by('id').net, 10, 'rows without a phone stay as they are');
assert.strictEqual(by('c3').net, 60);
assert.strictEqual(res.check.changed, 2); assert.strictEqual(res.check.gone, 1);
assert.strictEqual(res.check.before, 149); assert.strictEqual(res.check.after, 20);
assert.strictEqual(debtors.find(d => d.name === 'changed').net, 50, 'input not mutated');

// safety: when most customers disagree, nothing changes
const bad = debtors.map(d => Object.assign({}, d, { net: d.net + 13 }));
ctx.B = bad;
const res2 = vm.runInContext('callsxPosApply_(B, P)', ctx);
assert.ok(!res2.check.applied); assert.strictEqual(res2.debtors, bad);

// the page then drops zero balances (callsxDebts_ keeps net > 0.5)
const all = fs.readFileSync(__dirname + '/../server/src/64b_calls_extras.js', 'utf8');
vm.runInContext(all.slice(all.indexOf('function callsxRound_'), all.indexOf('\n}\n', all.indexOf('function callsxRound_')) + 3), ctx);
vm.runInContext(all.slice(all.indexOf('function callsxDebts_'), all.indexOf('function callsxPhone_')), ctx);
ctx.R = res.debtors;
const view = vm.runInContext('callsxDebts_({ ok: true, debtors: R })', ctx);
assert.ok(!view.list.some(x => x.n === 'returned'), 'the cleared customer leaves the list');
console.log('calls POS debts: all tests passed');
