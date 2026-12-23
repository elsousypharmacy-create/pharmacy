/* Apps Script side of feed X: token required, fixed list only, same answer as doGet with the saved PIN — node tools/test-worker-feedx-server.cjs */
const vm = require('vm'), fs = require('fs'), path = require('path'), assert = require('assert');
const src = fs.readFileSync(path.join(__dirname, '../server/src/84_worker_feed.js'), 'utf8');
const TOKEN = 'T'.repeat(40), props = { WORKER_FEED_TOKEN: TOKEN, ADMIN_PIN: '1234' };
let got = null;
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
  Utilities: { computeHmacSha256Signature: () => [1, 2] },
  doGet: e => { got = e.parameter; return { getContent: () => JSON.stringify({ ok: true, a: e.parameter.action }) }; },
  callsxFeed_: () => ({ codeHash: 'h' })
};
vm.createContext(ctx); vm.runInContext(src, ctx);
let r = ctx.workerFeedX_({ token: 'x', which: 'getDebtsData' }); assert.strictEqual(r.error, 'unauthorized');
r = ctx.workerFeedX_({ token: TOKEN, which: 'getBotSettings' }); assert.strictEqual(r.error, 'not allowed', 'settings are not fed');
r = ctx.workerFeedX_({ token: TOKEN, which: 'setCallsCode' }); assert.strictEqual(r.error, 'not allowed', 'no writes');
r = ctx.workerFeedX_({ token: TOKEN, which: 'getCustomerVisits', days: '9999' });
assert.strictEqual(JSON.parse(r.body).a, 'getCustomerVisits'); assert.strictEqual(got.days, '90', 'fixed params only'); assert.strictEqual(got.pin, '1234');
r = ctx.workerFeedX_({ token: TOKEN, which: 'callsExtras' }); assert.strictEqual(r.data.codeHash, 'h');
console.log('feed X server: token, fixed list, fixed params — all passed');
