const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), crypto = require('node:crypto');
const TOK = 'm'.repeat(48);
function make(props) {
  const P = Object.assign({}, props), sets = [], mutations = [];
  const sb = { console, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => k in P ? P[k] : null,
      setProperty: (k, v) => { sets.push(k); P[k] = String(v); }, deleteProperty: k => { delete P[k]; }, getProperties: () => Object.assign({}, P) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ContentService: { createTextOutput: t => ({ setMimeType() { return { getContent: () => t }; }, getContent: () => t }), MimeType: { JSON: 'json' } },
    Utilities: { DigestAlgorithm: { SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' }, formatDate: () => '', sleep() {},
      computeDigest: (a, s) => Array.from(crypto.createHash('sha256').update(s, 'utf8').digest()).map(b => b > 127 ? b - 256 : b) } };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync('server/Code.js', 'utf8'), sb);
  // Synthetic data only — no real customer names/numbers.
  sb.getBotChats = () => ({ ok: true, chats: [
    { id: 'wa_201000000123', name: 'Synthetic', phone: '201000000123', count: 3, last: '2026-12-11 10:00',
      lastText: 'كلمني على 01000000123', lastRole: 'user', pending: '2026-12-11 10:00', hold: false },
    { id: 'tg_999', name: 'Telegram', phone: '', count: 1, last: '', lastText: 'x', lastRole: 'user', pending: '', hold: false } ] });
  sb.getBotChat = id => ({ ok: true, id, name: 'Synthetic', phone: '201000000123', hold: false, pending: 'x',
    msgs: [{ t: '2026-12-11 10:00', role: 'user', text: 'رقمي 01000000123 وعايز الدوا', f: 'PHOTOID1' },
           { t: '2026-12-11 10:01', role: 'bot', text: 'تمام', f: '' }] });
  sb.getWhatsAppKpis = () => ({ ok: true, source: 'chat-log-v1', tz: 'Africa/Cairo', preset: 'today',
    from: '2026-12-11', to: '2026-12-11', label: 'النهارده', chats: 5, msgs: 20, inMsgs: 9, botMsgs: 8, staffMsgs: 3,
    firstResponse: { n: 2, avg: 60000, median: 60000 }, waitingOpen: 1,
    waiting: [{ c: 'wa_201000000123', name: 'Synthetic', t: 1, d: 2, open: true }],
    customers: { total: 5, newC: 1, returning: 4 }, media: { image: 1 }, mediaTotal: 1,
    hours: [], trend: [], today: { chats: 5 }, yesterday: { chats: 4 } });
  for (const fn of ['botReply', 'botHold', 'botDone', 'waSendMedia_', 'botAutoReplySet_'])
    sb[fn] = () => { mutations.push(fn); return { ok: true }; };
  const call = d => JSON.parse(sb.doPost({ postData: { contents: JSON.stringify(d) } }).getContent());
  return { sb, P, sets, mutations, call };
}
const A = 'museWhatsAppBridge';
// Inactive until token configured; wrong/missing/short token rejected.
let t = make({});
assert.deepEqual(t.call({ action: A, bridgeToken: TOK, operation: 'list' }), { ok: false, error: 'unauthorized' });
t = make({ MUSE_WA_BRIDGE_TOKEN: 'short' });
assert.deepEqual(t.call({ action: A, bridgeToken: 'short', operation: 'list' }), { ok: false, error: 'unauthorized' });
t = make({ MUSE_WA_BRIDGE_TOKEN: TOK });
for (const body of [{ operation: 'list' }, { bridgeToken: 'x'.repeat(48), operation: 'list' },
                    { bridgeToken: 123, operation: 'kpis' }])
  assert.deepEqual(t.call(Object.assign({ action: A }, body)), { ok: false, error: 'unauthorized' });
// list: read-only, opaque ref, masked phone, no name/raw id, WhatsApp chats only.
let r = t.call({ action: A, bridgeToken: TOK, operation: 'list' });
assert.equal(r.ok, true); assert.equal(r.readOnly, true); assert.equal(r.chats.length, 1);
assert.match(r.chats[0].ref, /^[0-9a-f]{64}$/);
assert.equal(r.chats[0].phoneMasked, '…123'); assert.equal(r.chats[0].pending, true);
assert.ok(!JSON.stringify(r).includes('201000000123') && !JSON.stringify(r).includes('01000000123'));
assert.ok(!JSON.stringify(r).includes('Synthetic') && !JSON.stringify(r).includes(TOK));
// get by ref: content returned, identifiers minimized, photo id dropped.
r = t.call({ action: A, bridgeToken: TOK, operation: 'get', ref: r.chats[0].ref });
assert.equal(r.ok, true); assert.equal(r.msgs.length, 2); assert.equal(r.msgs[0].hasPhoto, true);
assert.ok(!JSON.stringify(r).includes('201000000123') && !JSON.stringify(r).includes('01000000123'));
assert.ok(!JSON.stringify(r).includes('Synthetic') && !JSON.stringify(r).includes('PHOTOID1'));
assert.deepEqual(t.call({ action: A, bridgeToken: TOK, operation: 'get', ref: 'wa_201000000123' }),
  { ok: false, error: 'invalid ref' });
assert.deepEqual(t.call({ action: A, bridgeToken: TOK, operation: 'get', ref: 'a'.repeat(64) }),
  { ok: false, error: 'chat not found' });
// kpis: aggregates only, waiting list stripped.
r = t.call({ action: A, bridgeToken: TOK, operation: 'kpis', preset: 'today' });
assert.equal(r.ok, true); assert.equal(r.waitingCount, 1); assert.equal(r.waiting, undefined);
assert.ok(!JSON.stringify(r).includes('201000000123') && !JSON.stringify(r).includes('Synthetic'));
// Every mutation op rejected, and no mutation function ever called.
for (const op of ['reply', 'sendMedia', 'hold', 'autoReplySet', 'autoReplyGet', 'done', 'send', 'setToken'])
  assert.deepEqual(t.call({ action: A, bridgeToken: TOK, operation: op, chatId: 'wa_201000000123', text: 'hi', hold: true, enabled: true }),
    { ok: false, error: 'read-only bridge: operation not allowed' }, op);
assert.deepEqual(t.call({ action: A, bridgeToken: TOK, operation: 'nope' }),
  { ok: false, error: 'unsupported operation' });
assert.deepEqual(t.mutations, []);
// Token set: admin PIN required, >=32 chars, write-only.
t = make({ ADMIN_PIN: 'pin-ok' });
assert.equal(t.call({ action: 'setMuseWaBridgeToken', token: TOK, pin: 'wrong' }).pinError, true);
assert.deepEqual(t.sets, ['ADMIN_PIN_BAD']); // wrong-PIN counter only, token not written
assert.equal(t.call({ action: 'setMuseWaBridgeToken', token: 'short', pin: 'pin-ok' }).ok, false);
r = t.call({ action: 'setMuseWaBridgeToken', token: TOK, pin: 'pin-ok' });
assert.deepEqual(r, { ok: true, tokenSet: true });
assert.deepEqual(t.sets, ['ADMIN_PIN_BAD', 'MUSE_WA_BRIDGE_TOKEN']);
assert.ok(!JSON.stringify(r).includes(TOK));
assert.equal(t.call({ action: A, bridgeToken: TOK, operation: 'list' }).ok, true);
console.log('PASS muse wa bridge (read-only)');
