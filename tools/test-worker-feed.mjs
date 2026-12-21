/* Worker feed: cron pulls home numbers with FEED_TOKEN; PIN checked by HMAC print; wrong PIN still refused — node tools/test-worker-feed.mjs */
import assert from 'assert';
import { createHmac } from 'crypto';
const TOKEN = 'T'.repeat(40), PIN = '1234';
let gasPin = PIN, sheetToken = '', calls = [];
const mac = (p) => createHmac('sha256', TOKEN).update(p).digest('hex');
globalThis.fetch = async (url, opt) => {
  if (opt && opt.method === 'POST') {
    const d = JSON.parse(opt.body); calls.push(d.action);
    if (d.action === 'workerFeedSetToken') { if (d.pin !== gasPin) return new Response(JSON.stringify({ ok: false, pinError: true })); sheetToken = d.token; return new Response(JSON.stringify({ ok: true })); }
    if (d.action === 'workerFeed') {
      if (d.token !== sheetToken) return new Response(JSON.stringify({ ok: false, error: 'unauthorized' }));
      return new Response(JSON.stringify({ ok: true, pinMac: mac(gasPin), data: { getHomeBundle: { ok: true, v: 'feed-home' }, getStaffKPI: { ok: true, v: 'feed-kpi' }, getMonthTotalsRaw: { ok: true, v: 'feed-mtr' } } }));
    }
  }
  const u = new URL(url), a = u.searchParams.get('action'); calls.push(a);
  if (a === 'dashboardAuth') return new Response(JSON.stringify(u.searchParams.get('pin') === gasPin ? { ok: true } : { ok: false, lockError: true }));
  return new Response(JSON.stringify({ ok: true, v: 'google-' + a }));
};
/* D1 in memory: only the statements the worker uses */
const rows = new Map();
const DB = { prepare(sql) { let args = []; const st = {
  bind(...a) { args = a; return st; },
  async first() { if (/WHERE k = 'feed:v1'/.test(sql)) return rows.get('feed:v1') || null; return rows.get(args[0]) || null; },
  async all() { return { results: ['feed:v1', 'feed:seen'].filter(k => rows.has(k)).map(k => ({ k, at: rows.get(k).at })) }; },
  async run() {
    if (/'feed:seen'/.test(sql)) rows.set('feed:seen', { body: '', at: args[0] });
    else if (/'feed:v1'/.test(sql)) rows.set('feed:v1', { body: args[0], at: args[1] });
    else if (/^INSERT/.test(sql)) rows.set(args[0], { body: args[1], at: args[2] });
    return { meta: { changes: 1 } };
  } }; return st; } };
const env = { DB, FEED_TOKEN: TOKEN };
const pending = [];
const ctx = { waitUntil: p => { if (p && p.catch) pending.push(p.catch(() => {})); } };
const settle = async () => { while (pending.length) await pending.shift(); };
const w = (await import('../worker/worker.js?feed')).default;
const get = async q => (await w.fetch(new Request('https://x/?' + q), env, ctx)).json();

/* 1) before any registration: old path, and a confirmed PIN registers the token + first pull */
let r = await get('action=getHomeBundle&pin=1234&_ts=1');
assert.strictEqual(r.v, 'google-getHomeBundle');
await settle();
assert.strictEqual(sheetToken, TOKEN, 'token registered only with the right PIN');
assert.ok(rows.has('feed:v1'), 'first pull stored');
/* 2) now home reads come from the feed, with no Google call */
calls = [];
r = await get('action=getHomeBundle&pin=1234&_ts=2'); assert.strictEqual(r.v, 'feed-home');
r = await get('action=getStaffKPI&range=today&pin=1234'); assert.strictEqual(r.v, 'feed-kpi');
r = await get('action=getMonthTotalsRaw&range=today&pin=1234'); assert.strictEqual(r.v, 'feed-mtr');
assert.deepStrictEqual(calls, [], 'no Google call while the feed is fresh');
/* 3) other ranges are not served from the feed */
r = await get('action=getStaffKPI&range=month&pin=1234'); assert.notStrictEqual(r.v, 'feed-kpi');
/* 4) wrong PIN / no PIN: refused, never feed data */
r = await get('action=getHomeBundle&pin=9999'); assert.strictEqual(r.lockError, true);
r = await get('action=getHomeBundle'); assert.strictEqual(r.lockError, true);
/* 5) PIN changed in Google: next pull carries the new print, old PIN falls back to Google and is refused */
gasPin = '5555';
await w.scheduled({}, env, ctx); await settle();   /* skipped: pulled less than 45 s ago */
const realNow = Date.now; Date.now = () => realNow() + 60000;
await w.scheduled({}, env, ctx); await settle();
Date.now = () => realNow() + 85000;   /* past the 20 s in-memory reload */
r = await get('action=getHomeBundle&pin=1234'); assert.strictEqual(r.lockError, true, 'old PIN refused after PIN change');
r = await get('action=getHomeBundle&pin=5555'); assert.strictEqual(r.v, 'feed-home', 'new PIN works from the feed');
/* 6) older feed is labelled with its age; after 15 min it is not trusted any more */
Date.now = () => realNow() + 60000 + 200000;
r = await get('action=getHomeBundle&pin=5555'); assert.strictEqual(r._stale, 1); assert.ok(r._age >= 199);
Date.now = () => realNow() + 60000 + 16 * 60000;
calls = [];
r = await get('action=getHomeBundle&pin=5555'); assert.ok(calls.includes('dashboardAuth') || r.v !== 'feed-home', 'old feed not used for auth');
Date.now = realNow;
console.log('worker feed: pull with token, HMAC PIN check, wrong/old PIN refused, age label, 15-min trust window — all passed');
