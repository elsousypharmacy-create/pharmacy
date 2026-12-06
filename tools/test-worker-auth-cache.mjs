/* Worker: الرقم السري الصح بيتفتكر 10 دقايق، الغلط لأ، والنسخة القديمة بيتكتب عمرها — node tools/test-worker-auth-cache.mjs */
import assert from 'assert';
const calls = [];
globalThis.fetch = async (url) => {
  const u = new URL(url), a = u.searchParams.get('action'), pin = u.searchParams.get('pin');
  calls.push(a);
  if (a === 'dashboardAuth') return new Response(JSON.stringify(pin === '1234' ? { ok: true } : { ok: false, lockError: true }));
  return new Response(JSON.stringify({ ok: true, v: calls.length }));
};
const w = (await import('../worker/worker.js')).default;
const ctx = { waitUntil: p => p && p.catch && p.catch(() => {}) };
const get = async q => (await w.fetch(new Request('https://x/?' + q), {}, ctx)).json();
let r = await get('action=getHomeBundle&pin=1234');
assert.ok(r.ok);
await get('action=getStaffKPI&range=today&pin=1234');
assert.strictEqual(calls.filter(c => c === 'dashboardAuth').length, 1, 'الرقم الصح اتسأل عنه مرة واحدة');
r = await get('action=getHomeBundle&pin=9999');
assert.strictEqual(r.lockError, true, 'رقم غلط مرفوض');
r = await get('action=getHomeBundle&pin=9999');
assert.strictEqual(r.lockError, true);
assert.strictEqual(calls.filter(c => c === 'dashboardAuth').length, 3, 'الرقم الغلط مابيتفتكرش');
r = await get('action=getHomeBundle');
assert.strictEqual(r.lockError, true, 'من غير رقم مرفوض');
r = await get('action=getHomeBundle&pin=1234');
assert.ok(r.ok && !r._stale, 'من الكاش');
const n = calls.length;
const realNow = Date.now; Date.now = () => realNow() + 120000;   /* بعد دقيقتين: النسخة قديمة */
r = await get('action=getHomeBundle&pin=1234');
assert.strictEqual(r._stale, 1); assert.ok(r._age >= 119, 'عمر النسخة القديمة');
assert.strictEqual(calls.slice(n).filter(c => c === 'dashboardAuth').length, 1, 'بعد 30 ثانية الرقم بيتأكد في الخلفية');
await new Promise(r => setTimeout(r, 20));
Date.now = () => realNow() + 125000;
await get('action=getHomeBundle&pin=1234');
assert.strictEqual(calls.slice(n).filter(c => c === 'dashboardAuth').length, 1, 'مش بيعيد السؤال تاني على طول');
Date.now = realNow;
console.log('worker auth cache: all tests passed');
