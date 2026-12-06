/* اختبار منطق دور المكالمات (calls-flow.js): node tools/test-calls-flow.cjs */
const assert = require('assert');
const F = require('../calls-flow.js');
const H = 3600000, now = Date.UTC(2026, 11, 6, 12);
const data = ['a','b','c','d','e','f','g','h'].map((p, i) => ({ p, t: i < 2 ? 1 : 2 }));
const recs = {
  a: null,                                                  // جديد
  b: { status: 'noanswer', at: now - 4 * H },               // قديم من غير عدد = محاولة 1، عدّى 3 ساعات
  c: { status: 'noanswer', n: 2, at: now - 1 * H },         // لسه بدري
  d: { status: 'noanswer', n: 3, at: now - 9 * H },         // 3 محاولات: بره الدور
  e: { status: 'later' },                                   // موعد قديم من غير وقت: الأول
  f: { status: 'later', due: now + H },                     // لسه ميعاده مجاش
  g: { status: 'done', at: now - H },
  h: { status: 'wrong', at: now - H }
};
const rec = p => recs[p];
const q = F.queue(data, rec, { now }).map(r => r.p);
assert.deepStrictEqual(q, ['e', 'a', 'b', 'd'], 'ترتيب الدور (اللي مردش 3 مرات في الآخر عشان الواتساب)');
recs.d.wa = now - H;
assert.deepStrictEqual(F.queue(data, rec, { now }).map(r => r.p), ['e', 'a', 'b'], 'بعد الواتساب بيخرج من الدور');
assert.deepStrictEqual(F.queue(data, rec, { now, tier: 1 }).map(r => r.p), ['a', 'b'], 'فلتر الشريحة');
assert.deepStrictEqual(F.queue(data, rec, { now, heldByOther: p => p === 'a' }).map(r => r.p), ['e', 'b'], 'المحجوز لموظف تاني بيتشال');
assert.deepStrictEqual(F.queue(data, rec, { now: now + H }).map(r => r.p), ['e', 'f', 'a', 'b'], 'الميعاد بيرجع لما وقته ييجي');
assert.strictEqual(F.todayCount({x:{by:'م',at:now,status:'done'},y:{by:'م',at:now-30*H,status:'done'},z:{by:'س',at:now,status:'done'},w:{by:'م',at:now,status:'blocked'}}, 'م', now), 1, 'عدّاد النهارده');
assert.ok(F.waLink({p:'01012345678',n:'أحمد علي',t:2}).startsWith('https://wa.me/201012345678?text='), 'رابط واتساب');
assert.ok(!/جرعة|دوا [A-Z]/.test(F.waText({t:1,p:'0'})), 'مفيش كلام طبي');
assert.strictEqual(F.nextTries(null), 1);
assert.strictEqual(F.nextTries({ status: 'noanswer' }), 2, 'القديم من غير عدد = 1');
assert.strictEqual(F.nextTries({ status: 'noanswer', n: 2 }), 3);
assert.strictEqual(F.nextTries({ status: 'later' }), 1);
const c = F.counts(data.concat([{ p: 'z', t: 2 }]), p => p === 'z' ? { status: 'blocked' } : rec(p), now);
assert.deepStrictEqual([c.total, c.done, c.wrong, c.blocked, c.base, c.gaveUp, c.laterDue, c.fresh], [8, 1, 1, 1, 7, 1, 1, 1], 'العدّادات (الرقم الغلط مش إنجاز)');
const ps = F.laterPresets(now);
assert.strictEqual(ps.length, 3); ps.forEach(x => assert.ok(x.at > now, x.k + ' في المستقبل'));
const pd = [{p:'x',t:2,d:45},{p:'y',t:2,d:120},{p:'z',t:1,d:200},{p:'w',t:2,d:20}];
assert.deepStrictEqual(F.queue(pd, () => null, { now, period: '30-90' }).map(r => r.p), ['x', 'z'], 'فلتر 30–90 يوم (المزمن دايماً ظاهر)');
assert.deepStrictEqual(F.queue(pd, () => null, { now, period: '90-' }).map(r => r.p), ['y', 'z'], 'فلتر أكتر من 90');
assert.deepStrictEqual(F.queue(pd, () => null, { now, period: 'all' }).map(r => r.p), ['x', 'y', 'z', 'w'], 'كل المدد');
console.log('calls-flow: all tests passed');
