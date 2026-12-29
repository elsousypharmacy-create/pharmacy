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
  const a = ex.indexOf('function callsxSec_'), b = ex.indexOf('function callsxStock_');
  vm.runInContext(ex.slice(a, b), ctx);
  return ctx;
}
const head = "CREATE TABLE `debits` (\n  `id` int,\n  `customerid` int,\n  `customerphone` varchar(20),\n  `time` datetime,\n  `debit` decimal(10,2),\n  `ispaid` int,\n  `paid` decimal(10,2),\n  `lastedit` datetime,\n  `previousbalance` decimal(10,2)\n) ENGINE=InnoDB;\n";
const exHead = "CREATE TABLE `expenses` (\n  `id` int,\n  `type` varchar(20),\n  `value` decimal(10,2),\n  `deleted` int,\n  `time` datetime,\n  `customerid` int,\n  `previousbalance` decimal(10,2),\n  `details` varchar(200)\n) ENGINE=InnoDB;\n";
const rows = [], pays = [], debtors = [];
for (let i = 0; i < 10; i++) {                       // ten customers that agree with the files
  const ph = '0100000000' + i;
  rows.push(`(${i + 100},${i},'${ph}','2026-11-01 10:00:00',30.00,1,30.00,'2026-11-01 10:00:00',0)`);
  pays.push(`(${i + 100},'debits',30.00,0,'2026-11-05 10:00:00',${i},30,'')`);
  rows.push(`(${i},${i},'${ph}','2026-12-01 10:00:00',60.00,0,0.00,'2026-12-01 10:00:00',0)`);
  debtors.push({ name: 'c' + i, phone: ph, net: 60, lastActivity: '2026-12-01 10:00:00' });
}
// file 50, POS: debit 50 then 30 paid after it → 20
rows.push("(200,50,'01200000000','2026-12-20 10:00:00',50.00,0,0.00,'2026-12-20 10:00:00',0)");
pays.push("(201,'debits',30.00,0,'2026-12-21 09:00:00',50,50,'')");
pays.push("(202,'debits',99.00,1,'2026-12-21 09:30:00',50,20,'')");      // deleted payment is ignored
debtors.push({ name: 'changed', phone: '01200000000', net: 50, lastActivity: '2026-12-02 10:00:00' });
// over-count case: unpaid rows add up to 822, but the running balance (and the POS screen) is 622
rows.push("(300,60,'01055500000','2026-12-01 10:00:00',500.00,0,0.00,'2026-12-01 10:00:00',0)");
pays.push("(301,'debits',200.00,0,'2026-12-10 10:00:00',60,500,'')");
rows.push("(302,60,'01055500000','2026-12-15 10:00:00',322.00,0,0.00,'2026-12-15 10:00:00',300)");
debtors.push({ name: 'overcount', phone: '01055500000', net: 622, lastActivity: '2026-12-15 10:00:00' });
// paid off after the last debit, file never saw the payment
rows.push("(400,70,'01140000000','2026-04-02 18:56:42',99.00,0,0.00,'2026-04-02 18:56:42',0)");
pays.push("(401,'debits',99.00,0,'2026-04-02 20:38:57',70,99,'')");
debtors.push({ name: 'returned', phone: '01140000000', net: 99, lastActivity: '2026-04-02 18:56:42' });
// balance went up with no debit row we can see; the latest payment's stamp is what the POS shows (310.57)
rows.push("(500,80,'01100000006','2026-12-09 16:15:33',149.64,0,0.00,'2026-12-09 16:15:33',0)");
pays.push("(501,'debits',152.24,0,'2026-12-20 11:50:26',80,462.81,'')");
debtors.push({ name: 'stamp', phone: '01100000006', net: 313.17, lastActivity: '2026-12-02 10:00:00' });
// one payment of 300 split over rows a couple of seconds apart, total in details
rows.push("(600,90,'01100000007','2026-11-20 10:00:00',300.00,0,0.00,'2026-11-20 10:00:00',0)");
pays.push("(601,'debits',69.23,0,'2026-11-25 10:00:00',90,300,'اجمالى المبلغ المدفوع (300) رقم الإيصال 7')");
pays.push("(602,'debits',230.77,0,'2026-11-25 10:00:02',90,300,'اجمالى المبلغ المدفوع (300) رقم الإيصال 7')");
debtors.push({ name: 'split', phone: '01100000007', net: 300, lastActivity: '2026-11-20 10:00:00' });
// ── red team (2026-12-29) ──
// phone changed in the POS: same customerid, new phone; the debts files still have the old phone
rows.push("(700,71,'01100000071','2026-12-05 10:00:00',80.00,0,0.00,'2026-12-05 10:00:00',0)");
debtors.push({ name: 'newphone', phone: '01199999971', cid: '71', net: 45, lastActivity: '2026-12-01 10:00:00' });
// customer kept under an internal id (no mobile) in both places
rows.push("(710,178,'178','2026-12-03 10:00:00',783.00,0,0.00,'2026-12-03 10:00:00',0)");
debtors.push({ name: 'internal', phone: '178', cid: '178', net: 783, lastActivity: '2026-12-03 10:00:00' });
// owes in the POS but never reached the debts files; name from the customers table
rows.push("(720,72,'01100000072','2026-12-10 10:00:00',563.07,0,0.00,'2026-12-10 10:00:00',0)");
// two POS accounts on one phone: the file has one line (cid 73), the other account (74) is added on its own
rows.push("(730,73,'01100000073','2026-12-06 10:00:00',100.00,0,0.00,'2026-12-06 10:00:00',0)");
rows.push("(731,74,'01100000073','2026-12-07 10:00:00',40.00,0,0.00,'2026-12-07 10:00:00',0)");
debtors.push({ name: 'shared', phone: '01100000073', cid: '73', net: 100, lastActivity: '2026-12-06 10:00:00' });
// overpaid: balance below zero is not a debt and is not added
rows.push("(740,75,'01100000075','2026-12-08 10:00:00',50.00,0,0.00,'2026-12-08 10:00:00',0)");
pays.push("(741,'debits',80.00,0,'2026-12-09 10:00:00',75,50,'')");
// paid at the same second as the sale: the payment wins the tie
rows.push("(750,76,'01100000076','2026-12-11 10:00:00',90.00,0,0.00,'2026-12-11 10:00:00',0)");
pays.push("(751,'debits',90.00,0,'2026-12-11 10:00:00',76,90,'')");
debtors.push({ name: 'sametime', phone: '01100000076', cid: '76', net: 90, lastActivity: '2026-12-11 10:00:00' });
// invoice edited after the last stamp (manual edit / return): counted so it can be checked
rows.push("(760,77,'01100000077','2026-12-01 10:00:00',60.00,0,0.00,'2026-12-12 10:00:00',0)");
debtors.push({ name: 'edited', phone: '01100000077', cid: '77', net: 60, lastActivity: '2026-12-01 10:00:00' });
debtors.push({ name: 'nothing', phone: '01150000000', net: 40, lastActivity: '2026-05-02 18:56:42' });   // no POS rows at all
debtors.push({ name: 'newer', phone: '01300000000', net: 77, lastActivity: '2026-12-28 15:00:00' });      // after the backup
debtors.push({ name: 'id', phone: '7', net: 10, lastActivity: '2026-01-01 00:00:00' });                    // internal id, no phone
const custHead = "CREATE TABLE `customers` (\n  `id` int,\n  `name` varchar(60),\n  `phone` varchar(20)\n) ENGINE=InnoDB;\nINSERT INTO `customers` VALUES (72,'Added Name','01100000072'),(74,'Second Account','01100000073');\n";
const sql = custHead + head + 'INSERT INTO `debits` VALUES ' + rows.join(',') + ';\n' + exHead + 'INSERT INTO `expenses` VALUES ' + pays.join(',') + ';\n';

const ctx = ctxWith(sql);
const pos = vm.runInContext('callsxPosDebts_()', ctx);
const K = ph => (pos.phCid[ph] ? 'c' + pos.phCid[ph] : 'p' + ph);
const O = ph => pos.owed[K(ph)], R = ph => pos.run[K(ph)];
assert.strictEqual(O('01000000003'), 60, 'last debit row: previousbalance + debit');
assert.strictEqual(O('01200000000'), 20, 'payments after the last debit are taken off; deleted ones ignored');
assert.strictEqual(O('01055500000'), 622, 'running balance, not the sum of unpaid rows (822)');
assert.strictEqual(R('01055500000').u, 822);
assert.strictEqual(O('01140000000'), 0);
assert.strictEqual(O('01100000006'), 310.57, 'the latest payment stamp wins over the older debit row');
assert.strictEqual(O('01100000007'), 0, 'a split payment counts once, as its full amount');
assert.strictEqual(pos.asOf, '2026-12-21 09:00:00', 'newest debit or payment row; a deleted payment does not count');
ctx.D = debtors; ctx.P = pos;
const res = vm.runInContext('callsxPosApply_(D, P, Date.parse("2026-12-29T12:00:00Z"))', ctx);
const by = n => res.debtors.find(d => d.name === n);
assert.ok(res.check.applied, 'applied when most customers agree');
assert.strictEqual(by('changed').net, 20, 'POS balance wins');
assert.strictEqual(by('overcount').net, 622, 'stays at the POS figure');
assert.strictEqual(by('returned').net, 0, 'paid off in the POS goes to 0');
assert.strictEqual(by('nothing').net, 0, 'no rows left in the POS goes to 0');
assert.strictEqual(by('newer').net, 77, 'activity after the backup keeps the file value');
assert.strictEqual(by('id').net, 10, 'rows without a phone stay as they are');
assert.strictEqual(by('c3').net, 60);
assert.strictEqual(by('stamp').net, 310.57); assert.strictEqual(by('split').net, 0);
assert.strictEqual(by('newphone').net, 80, 'matched by customerid after a phone change');
assert.strictEqual(by('internal').net, 783, 'internal id customers match by customerid');
assert.strictEqual(by('shared').net, 100, 'shared phone: each POS account keeps its own balance');
assert.strictEqual(by('sametime').net, 0, 'payment at the same second as the sale wins');
const added = res.debtors.filter(d => d.posAdded);
assert.strictEqual(JSON.stringify(added.map(a => [a.name, a.net]).sort()), JSON.stringify([['Added Name', 563.07], ['Second Account', 40]]), 'POS-only debtors are added once, with their names; overpaid ones are not');
assert.ok(added.every(a => a.daysSincePaid !== null && a.lastActivity), 'added rows carry dates for the page');
assert.strictEqual(res.check.posOnly, 2); assert.strictEqual(res.check.posOnlySum, 603);
assert.strictEqual(res.check.edited, 1, 'an invoice edited after the last stamp is counted');
assert.strictEqual(res.check.changed, 7); assert.strictEqual(res.check.gone, 1);
assert.strictEqual(res.check.before, 937); assert.strictEqual(res.check.after, 411);
assert.strictEqual(new Set(res.debtors.map(d => d.cid || d.phone + d.name)).size, res.debtors.length, 'no customer twice');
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

// getDebtsData itself (dashboard, snapshot, calls page) uses the POS balance
(function () {
  const ss = fs.readFileSync(__dirname + '/../server/src/10_staff_stats.js', 'utf8');
  const ag = fs.readFileSync(__dirname + '/../server/src/71_agents.js', 'utf8');
  const fnOf = (src, name) => { const a = src.indexOf('function ' + name + '('); let i = src.indexOf('{', a), d = 0; for (; i < src.length; i++) { if (src[i] === '{') d++; else if (src[i] === '}' && --d === 0) break; } return src.slice(a, i + 1); };
  const g = ctxWith(sql);
  ['parseValues', 'extractTuples'].forEach(n => vm.runInContext(fnOf(ss, n), g));
  vm.runInContext(fnOf(ag, 'normalizeAgentDigits_'), g); vm.runInContext(fnOf(ag, 'canonicalEgyptPhone_'), g);
  vm.runInContext(fin.slice(0, fin.indexOf('function getNewCustomersDetail')), g);
  g.resolveEmpName = x => x; g.normalizeEmpId = x => x; g.getSystemDailyTotals = () => ({ ok: false });
  const day = new Date(Date.now() - 86400000 * 3); const ds = day.toISOString().slice(0, 10);
  // one debts-file line per customer: (id, salesinvid, customerid, name, phone, time, ?, userid, debit, ..., previousbalance at [15])
  const line = (cid, name, ph, debit, prev) => `(1,2,${cid},'${name}','${ph}','2026-04-02 18:56:42',0,1,${debit},0,0,'',0,0,0,${prev})`;
  const tuples = [line(70, 'returned', '01140000000', 99, 0)];
  for (let i = 0; i < 10; i++) tuples.push(line(i, 'c' + i, '0100000000' + i, 0, 60));
  const content = 'INSERT INTO debits VALUES ' + tuples.join(',') + ';\n';
  g.Utilities.formatDate = (d, tz, f) => new Date(d.getTime() + 2 * 3600000).toISOString().slice(0, 10);
  g.DriveApp.getFolderById = () => ({ searchFiles: () => { let k = 0; return { hasNext: () => !k, next: () => { k = 1; return { getName: () => 'debits' + ds + '.txt', getBlob: () => ({ getDataAsString: () => content }) }; } }; } });
  g.SALES_FOLDER = 'x';
  const d = vm.runInContext('getDebtsData()', g);
  assert.ok(d.ok, d.error);
  assert.ok(d.pos_check && d.pos_check.applied, 'pos check applied');
  assert.ok(!d.debtors.some(c => c.name === 'returned'), 'the 99 customer is gone from the dashboard list');
  assert.strictEqual(d.debtors.filter(c => !c.posAdded).length, 10, 'the ten file customers stay');
  assert.ok(d.debtors.filter(c => !c.posAdded).every(c => c.net === 60 && c.cid !== undefined));
  assert.strictEqual(d.debtors.filter(c => c.posAdded).length, 9, 'everyone the POS says owes and the files never saw is added');
  assert.strictEqual(d.total_net, 3179);
  assert.strictEqual(d.pos_check.posOnly, 9);
  console.log('getDebtsData follows the POS: passed');
})();

// today's payments from the live expenses file (POS backup is nightly, the debts file is late with payments)
(function () {
  const L = [
    { name: 'هالة ام عبده', phone: '01100000001', net: 461.23, lastActivity: '2026-12-20 10:00:00' },
    { name: 'محمد على', phone: '01100000002', net: 100, lastActivity: '2026-12-20 10:00:00' },
    { name: 'محمد علي', phone: '01100000003', net: 50, lastActivity: '2026-12-20 10:00:00' },   // same name after normalizing → ambiguous
    { name: 'سارة', phone: '01100000004', net: 80, lastActivity: '2026-12-29 12:00:00' },       // file already saw a newer move
    { name: 'كريم', phone: '01100000005', net: 30, lastActivity: '2026-12-20 10:00:00' }
  ];
  const R = [
    { name: 'هاله ام عبده تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (300) رقم 1', amount: 69.23, date: '2026-12-29', time: '11:50' },
    { name: 'هاله ام عبده تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (300) رقم 1', amount: 230.77, date: '2026-12-29', time: '11:50' },
    { name: 'محمد علي تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (40) رقم 2', amount: 40, date: '2026-12-29', time: '12:00' },
    { name: 'سارة تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (80) رقم 3', amount: 80, date: '2026-12-29', time: '11:00' },
    { name: 'كريم تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (50) رقم 4', amount: 50, date: '2026-12-29', time: '13:00' },
    { name: 'هاله ام عبده تسديد مديونية', detail: 'اجمالى المبلغ المدفوع (99) رقم 0', amount: 99, date: '2026-12-28', time: '20:00' },   // before the backup
    { name: 'كهربا', detail: '', amount: 500, date: '2026-12-29', time: '09:00' }                  // not a debt payment
  ];
  const g = ctxWith('');
  g.L = L; g.R = R;
  const lp = vm.runInContext("callsxLivePay_(L, R, '2026-12-28 23:52:05')", g);
  const by = n => lp.debtors.find(d => d.phone === n);
  assert.strictEqual(by('01100000001').net, 161.23, 'a split payment is taken once, as its full amount, across spelling variants');
  assert.strictEqual(by('01100000001').lastPaid, '2026-12-29');
  assert.strictEqual(by('01100000002').net, 100); assert.strictEqual(by('01100000003').net, 50, 'two customers with the same name: nobody is touched');
  assert.strictEqual(by('01100000004').net, 80, 'a payment older than the file\'s latest move is not taken twice');
  assert.strictEqual(by('01100000005').net, 0, 'never below zero');
  assert.strictEqual(lp.stats.payments, 4); assert.strictEqual(lp.stats.applied, 2); assert.strictEqual(lp.stats.unmatched, 1); assert.strictEqual(lp.stats.already, 1);
  assert.strictEqual(L[0].net, 461.23, 'input not mutated');
  console.log('today\'s payments from the live expenses file: passed');
})();
