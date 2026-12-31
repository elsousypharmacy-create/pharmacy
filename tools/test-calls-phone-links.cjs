/* One customer, several phones (2026-12-31): visits merge under the phone the customer used last.
   Run: node tools/test-calls-phone-links.cjs */
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const fin = fs.readFileSync(__dirname + '/../server/src/61_finance.js', 'utf8');
const ex = fs.readFileSync(__dirname + '/../server/src/64b_calls_extras.js', 'utf8');
const sql = "CREATE TABLE `salesinvoices` (\n  `id` int,\n  `invoicetype` varchar(9),\n  `time` datetime,\n  `customerid` int,\n  `customerphone` varchar(20)\n) ENGINE=InnoDB;\n" +
  "INSERT INTO `salesinvoices` VALUES (1,'sale','2026-12-29 20:44:16',900,'01100000099'),(2,'sale','2026-12-26 20:01:01',900,'01100000099')," +
  "(3,'sale','2026-12-20 10:00:00',901,'01100000050'),(4,'sale','2026-12-21 10:00:00',902,'01100000050'),(5,'sale','2026-12-22 10:00:00',902,'01100000051')," +
  "(6,'sale','2026-12-23 10:00:00',0,'01100000060');\n" +
  "CREATE TABLE `salesinvoicesarchive` (\n  `id` int,\n  `invoicetype` varchar(9),\n  `time` datetime,\n  `customerid` int,\n  `customerphone` varchar(20)\n) ENGINE=InnoDB;\n" +
  "INSERT INTO `salesinvoicesarchive` VALUES (7,'sale','2026-09-30 18:00:00',900,'01200000011'),(8,'sale','2026-08-01 18:00:00',900,'+201200000011');\n" +
  "CREATE TABLE `customers` (\n  `id` int,\n  `name` varchar(60),\n  `phone` varchar(20)\n) ENGINE=InnoDB;\n" +
  "INSERT INTO `customers` VALUES (950,'اسم تجربة','01200000040'),(951,'اسم  تجربه','01100000041'),(952,'كريم','01100000077'),(953,'سارة على','01100000078'),(954,'ساره علي','01100000079');\n";
const store = {};
const ctx = { CacheService: { getScriptCache: () => ({ get: k => store[k] || null, put: (k, v) => { store[k] = v; } }) },
  DriveApp: { searchFiles: () => { let d = 0; return { hasNext: () => !d, next: () => { d = 1; return { getName: () => 'pharmaclick_backup_9882.zip', getLastUpdated: () => new Date(5), getId: () => 'f', getBlob: () => ({ setContentType() {} }) }; } }; } },
  Utilities: { unzip: () => [{ getName: () => 'db.sql', getDataAsString: () => sql }] } };
vm.createContext(ctx);
vm.runInContext(fin.slice(fin.indexOf('function sqlTuples_'), fin.indexOf('function backupProbe')), ctx);
vm.runInContext(ex.slice(ex.indexOf('function callsxNorm_'), ex.indexOf('function callsxLivePay_')), ctx);
vm.runInContext(ex.slice(ex.indexOf('function callsxPhoneLinks_')), ctx);
vm.runInContext('function dayNum_(iso) { var a = iso.split("-"); return Math.round(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 86400000); }', ctx);
const L = vm.runInContext('callsxPhoneLinks_()', ctx);
assert.strictEqual(L.links['1200000011'], '1100000099', 'old phone points to the phone used last');
assert.strictEqual(L.links['1100000099'], '1100000099');
assert.ok(!('1100000050' in L.links), 'a phone shared by two customer accounts is never merged into anyone');
assert.ok(!('1100000060' in L.links), 'walk-in sales (customerid 0) are ignored');
assert.strictEqual(vm.runInContext('JSON.stringify(callsxLinksCached_())', ctx), JSON.stringify(L.links), 'cached for the calls page');
// merge visits: the old phone (last visit Sep 30, 36 visits) and the new phone (Dec 29) become one customer
ctx.C = { '01200000011': { v: 36, n: 80, s: 13662, l: '2026-09-30' }, '01100000099': { v: 3, n: 9, s: 925, l: '2026-12-29' }, '01155555555': { v: 2, n: 2, s: 50, l: '2026-12-01' } };
const M = vm.runInContext('callsxMergeVisits_(C, callsxLinksCached_())', ctx);
const c = M.customers;
assert.ok(!c['01200000011'], 'old phone row is gone');
assert.strictEqual(c['01100000099'].l, '2026-12-29', 'last visit is the newest of both');
assert.strictEqual(c['01100000099'].v, 39); assert.strictEqual(c['01100000099'].s, 14587);
assert.strictEqual(JSON.stringify(c['01100000099'].from), JSON.stringify(['1200000011']), 'keeps the old phone for the name');
assert.strictEqual(c['01155555555'].v, 2, 'others untouched');
assert.strictEqual(M.merged, 1);
const M2 = vm.runInContext('callsxMergeVisits_(C, null)', ctx);
assert.strictEqual(M2.customers, ctx.C, 'no links yet: nothing changes');
// same person, two POS accounts on two phones: the old phone is not shown as lapsed while the new one buys
const PN = vm.runInContext('callsxPosNamesCached_()', ctx);
assert.strictEqual(PN['1200000040'], PN['1100000041'], 'names normalized the same');
assert.ok(!('1100000077' in PN), 'one-word names are not used');
ctx.V = { '01200000040': { v: 36, s: 13662, l: '2026-09-30' }, '01100000041': { v: 3, s: 925, l: '2026-12-29' },
          '01100000078': { v: 5, s: 300, l: '2026-08-01' }, '01100000079': { v: 4, s: 200, l: '2026-07-01' } };
ctx.ROWS = [{ p: '01200000040', t: 2 }, { p: '01100000078', t: 2 }, { p: '01100000079', t: 2 }, { p: '01200000040', t: 1 }];
const today = vm.runInContext('dayNum_("2026-12-31")', ctx);
const S = vm.runInContext('callsxSameNameActive_(ROWS, V, function (k) { return PN_[k] || ""; }, 30, ' + today + ')', Object.assign(ctx, { PN_: PN }));
assert.strictEqual(S.hidden, 1, 'only the old phone of the active same-name customer is hidden');
assert.ok(!S.rows.some(r => r.p === '01200000040' && r.t === 2));
assert.ok(S.rows.some(r => r.p === '01200000040' && r.t === 1), 'chronic follow-ups are never hidden');
assert.ok(S.rows.some(r => r.p === '01100000078') && S.rows.some(r => r.p === '01100000079'), 'two lapsed phones with the same name both stay');
console.log('calls phone links: all tests passed');
