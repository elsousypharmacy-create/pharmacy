/* Muse status bridge: aggregates only, read-only — node tools/test-muse-status-bridge.cjs */
const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto');
const TOK = 's'.repeat(48);
const sb = { console, Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'MUSE_WA_BRIDGE_TOKEN' ? TOK : null,
    setProperty() {}, deleteProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  ContentService: { createTextOutput: t => ({ setMimeType() { return { getContent: () => t }; }, getContent: () => t }), MimeType: { JSON: 'json' } },
  Utilities: { DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' },
    formatDate: (d, tz, fmt) => fmt === 'yyyy-MM-dd' ? '2026-12-12' : '2026-12-12 23:30', sleep() {},
    computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => b > 127 ? b - 256 : b) } };
vm.createContext(sb);
vm.runInContext(fs.readFileSync('server/Code.js', 'utf8'), sb);
/* Synthetic aggregates matching 2026-12-12 close: net 4615.38, profit 987.8 */
sb.rawDay_ = () => ({ date: '2026-12-12', gross: 5175, ret: 560, net: 4615, profit: 987.8, invoices: 41, returns: 5, visits: 39, has: true });
sb.closingDay_ = () => ({ date: '2026-12-12', has: true, invoices: 41, returns_n: 5, cash: 3548.2, credit: 1079.83,
  card: 547.33, gross: 5175.36, ret: 559.98, net: 4615.38, cash_net: 2988.22, raw_collections: 121 });
sb.getWhatsAppKpis = () => ({ ok: true, waiting: new Array(40).fill({}), waitingOpen: 0 });
sb.getAttendanceLiveV2 = () => ({ ok: true, live: [{ name: 'Hamada', checkInTimestamp: 1797100000 }], count: 1 });
const call = d => JSON.parse(sb.doPost({ postData: { contents: JSON.stringify(d) } }).getContent());
const A = 'museStatusBridge';
assert.deepEqual(call({ action: A, operation: 'today' }), { ok: false, error: 'unauthorized' });
assert.deepEqual(call({ action: A, bridgeToken: 'x'.repeat(48), operation: 'today' }), { ok: false, error: 'unauthorized' });
const r = call({ action: A, bridgeToken: TOK, operation: 'today' });
assert.equal(r.ok, true); assert.equal(r.readOnly, true);
assert.equal(r.netSales, 4615.38); assert.equal(r.profit, 987.8);
assert.equal(r.marginPct, 21.4); assert.equal(r.targetPct, 61.5); assert.equal(r.target, 7500);
assert.equal(r.invoices, 41); assert.equal(r.returns, 5); assert.equal(r.newCredit, 1079.83);
assert.equal(r.collections, 121); assert.equal(r.whatsappWaiting, 40);
assert.equal(r.present[0].name, 'Hamada');
assert.ok(r.alert && r.alert.includes('الآجل'), 'credit alert fires above 15%');
assert.ok(!JSON.stringify(r).includes(TOK));
for (const op of ['reply', 'send', 'setToken', 'list', 'kpis', ''])
  assert.equal(call({ action: A, bridgeToken: TOK, operation: op }).ok, false, 'op rejected: ' + op);
console.log('test-muse-status-bridge: OK');
