/* Worker feed X: cron pulls one more screen per minute; reads come from Cloudflare with the PIN print;
   calls page extras checked by the staff-code print; wrong code / old data go to Google — node tools/test-worker-feedx.mjs */
import assert from 'assert';
import { createHmac, createHash } from 'crypto';
const TOKEN = 'T'.repeat(40), PIN = '1234', CODE = 'sousi-2026';
const mac = p => createHmac('sha256', TOKEN).update(p).digest('hex');
const codeHash = createHash('sha256').update('callscode|' + CODE).digest('hex');
let sheetToken = '', calls = [], failWhich = '';
globalThis.fetch = async (url, opt) => {
  if (opt && opt.method === 'POST') {
    const d = JSON.parse(opt.body); calls.push(d.action + (d.which ? ':' + d.which : ''));
    if (d.action === 'workerFeedSetToken') { sheetToken = d.token; return new Response(JSON.stringify({ ok: true })); }
    if (d.action === 'workerFeed') return new Response(JSON.stringify({ ok: true, pinMac: mac(PIN), data: { getHomeBundle: { ok: true, v: 'feed-home' } } }));
    if (d.action === 'workerFeedX') {
      if (d.token !== sheetToken) return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }));
      if (d.which === failWhich) return new Response(JSON.stringify({ ok: false, error: 'boom' }));
      if (d.which === 'callsExtras') return new Response(JSON.stringify({ ok: true, data: { codeHash, target: 30, at: 111, debts: { ok: true, total: 5 }, stock: { ok: true }, mineBy: { 'حماده': { name: 'حماده', d30: { done: 3, back: 1 } } } } }));
      return new Response(JSON.stringify({ ok: true, body: JSON.stringify({ ok: true, v: 'feedx-' + d.which }) }));
    }
  }
  const u = new URL(url), a = u.searchParams.get('action'); calls.push(a);
  if (a === 'dashboardAuth') return new Response(JSON.stringify(u.searchParams.get('pin') === PIN ? { ok: true } : { ok: false, lockError: true }));
  if (a === 'callsExtras') return new Response(JSON.stringify(u.searchParams.get('code') === CODE ? { ok: true, v: 'google-extras' } : { ok: false, codeError: true }));
  return new Response(JSON.stringify({ ok: true, v: 'google-' + a }));
};
/* D1 in memory: the statements the worker uses */
const rows = new Map();
const DB = { prepare(sql) { let args = []; const st = {
  bind(...a) { args = a; return st; },
  async first() { if (/WHERE k = 'feed:v1'/.test(sql)) return rows.get('feed:v1') || null; return rows.get(args[0]) || null; },
  async all() {
    const keys = /LIKE 'feedx%'/.test(sql) ? [...rows.keys()].filter(k => k === 'feed:seen' || k.startsWith('feedx')) : ['feed:v1', 'feed:seen'].filter(k => rows.has(k));
    return { results: keys.map(k => ({ k, at: rows.get(k).at })) };
  },
  async run() {
    if (/'feed:seen'/.test(sql)) rows.set('feed:seen', { body: '', at: args[0] });
    else if (/'feed:v1'/.test(sql)) rows.set('feed:v1', { body: args[0], at: args[1] });
    else if (/VALUES \(\?, '', \?/.test(sql)) rows.set(args[0], { body: '', at: args[1] });
    else if (/^INSERT/.test(sql)) rows.set(args[0], { body: args[1], at: args[2] });
    return { meta: { changes: 1 } };
  } }; return st; } };
const env = { DB, FEED_TOKEN: TOKEN };
const pending = [];
const ctx = { waitUntil: p => { if (p && p.catch) pending.push(p.catch(() => {})); } };
const settle = async () => { while (pending.length) await pending.shift(); };
const w = (await import('../worker/worker.js?feedx')).default;
const get = async q => (await w.fetch(new Request('https://x/?' + q), env, ctx)).json();
const realNow = Date.now; let t0 = realNow(); Date.now = () => t0;
const tick = async ms => { t0 += ms; await w.scheduled({}, env, ctx); await settle(); };

/* 0) a confirmed PIN registers the feed token (same as the home feed) */
await get('action=getHomeBundle&pin=' + PIN); await settle();
assert.strictEqual(sheetToken, TOKEN);
/* 1) cron: one screen per minute, oldest first; a failing screen doesn't block the others */
failWhich = 'getCustomers';
for (let i = 0; i < 11; i++) await tick(60000);
const pulled = calls.filter(c => c.startsWith('workerFeedX:'));
assert.ok(pulled.length >= 10 && pulled.length <= 11, 'one screen per cron run: ' + pulled.length);
for (const a of ['getDebtsData', 'getInventoryAging', 'callsReport', 'getSystemDailyTotals', 'getBalanceSheet', 'getNewCustomersDetail', 'getCustomerVisits', 'getSMSLogFast', 'callsExtras'])
  assert.ok(rows.has('feedx:' + a), 'stored ' + a);
assert.ok(!rows.has('feedx:getCustomers') && rows.has('feedxtry:getCustomers'), 'failed screen only marks the try');
failWhich = '';
/* 2) reads from the feed: no Google call */
calls = [];
let r = await get('action=getDebtsData&pin=' + PIN + '&_ts=9'); assert.strictEqual(r.v, 'feedx-getDebtsData');
r = await get('action=getCustomerVisits&days=90&pin=' + PIN); assert.strictEqual(r.v, 'feedx-getCustomerVisits');
r = await get('action=getNewCustomersDetail&range=month&pin=' + PIN); assert.strictEqual(r.v, 'feedx-getNewCustomersDetail');
assert.deepStrictEqual(calls, [], 'no Google call');
/* 3) other params / unknown screens / wrong PIN never get feed data */
r = await get('action=getCustomerVisits&days=30&pin=' + PIN); assert.notStrictEqual(r.v, 'feedx-getCustomerVisits');
r = await get('action=getNewCustomersDetail&range=all&pin=' + PIN); assert.notStrictEqual(r.v, 'feedx-getNewCustomersDetail');
r = await get('action=getDebtsData&pin=9999'); assert.strictEqual(r.lockError, true);
r = await get('action=getDebtsData'); assert.strictEqual(r.lockError, true);
/* 4) calls page: right code from Cloudflare (with that staff's numbers), wrong code goes to Google */
calls = [];
r = await get('action=callsExtras&code=' + encodeURIComponent(' ' + CODE + ' ') + '&by=' + encodeURIComponent('حماده'));
assert.strictEqual(r.fast, 1); assert.strictEqual(r.debts.total, 5); assert.strictEqual(r.mine.d30.back, 1); assert.strictEqual(r.mine.target, 30);
r = await get('action=callsExtras&code=' + CODE + '&by=' + encodeURIComponent('سارة'));
assert.strictEqual(r.fast, 1); assert.strictEqual(r.mine.d30.done, 0, 'unknown staff gets empty numbers');
assert.deepStrictEqual(calls, []);
r = await get('action=callsExtras&code=wrong'); assert.strictEqual(r.codeError, true); assert.deepStrictEqual(calls, ['callsExtras'], 'wrong code decided by Google');
assert.ok(!JSON.stringify(r).includes(codeHash));
/* 5) data older than 30 min is not used */
t0 += 31 * 60000; calls = [];
r = await get('action=getBalanceSheet&pin=' + PIN); assert.notStrictEqual(r.v, 'feedx-getBalanceSheet');
r = await get('action=callsExtras&code=' + CODE); assert.strictEqual(r.v, 'google-extras');
Date.now = realNow;
console.log('worker feed X: one screen per minute, PIN print, staff-code print, wrong code and old data go to Google — all passed');
