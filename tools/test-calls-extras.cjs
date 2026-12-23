/* صفحة المتابعة — الديون والمخزون وأداء الموظف ورا كود الموظفين: node tools/test-calls-extras.cjs */
const assert = require('assert');
const vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '../server/src/64b_calls_extras.js'), 'utf8');

const props = {}, cache = {}, fx = {};
let debtsCalls = 0, invCalls = 0;
const ctx = {
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  CacheService: { getScriptCache: () => ({ get: k => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = String(v); }, remove: k => { delete cache[k]; } }) },
  Utilities: { DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 },
    computeDigest: (a, s) => [...crypto.createHash('sha256').update(s).digest()].map(b => (b > 127 ? b - 256 : b)),
    formatDate: d => new Date(d.getTime() + 2 * 3600000).toISOString().slice(0, 10) },
  fxCacheGet_: k => (fx[k] ? JSON.parse(fx[k]) : null), fxCachePut_: (k, v) => { fx[k] = JSON.stringify(v); },
  getDebtsSnap: () => { debtsCalls++; return { ok: true, debtors: [
    { name: 'أم محمد', phone: '01011112222', net: 350.5, lastPaid: '2026-11-20', lastActivity: '2026-12-01 10:00:00', daysSincePaid: 22 },
    { name: 'حساب داخلي', phone: '483', net: 1200, lastPaid: '', lastActivity: '2026-08-01 00:00:00', daysSincePaid: 144 },
    { name: 'مسدد تقريبا', phone: '01000000000', net: 0.3, lastPaid: '', lastActivity: '2026-12-01', daysSincePaid: 1 }] }; },
  getInventorySnap: () => { invCalls++; return { ok: true, generated_date: '2026-12-23',
    aging_items: {
      b0_30: [{ name: 'Cheap new', stock: 2, cost: 2000, days: 10, category: 'الأدوية' }],
      b31_60: [{ name: 'Expensive 50d', stock: 2, cost: 900, days: 50, category: 'الأدوية' },      /* العلبة 450 → خلي بالك */
               { name: 'Cheap 50d', stock: 10, cost: 500, days: 50, category: 'الأدوية' },          /* العلبة 50 → لأ */
               { name: 'Expensive 35d', stock: 1, cost: 800, days: 35, category: 'الأدوية' }],      /* لسه بدري → لأ */
      b61_90: [{ name: 'Insulin pen', stock: 3, cost: 2400, days: 75, category: 'الأدوية' }],
      b91_180: [], b181_365: [{ name: 'Old cream', stock: 4, cost: 1600, days: 200, category: 'تجميل' }], never: [{ name: 'New arrival', stock: 1, cost: 5000, days: null }] },
    negative_list: [{ name: 'Panadol', stock: -2, days: 1, price: 40, category: 'الأدوية' }, { name: 'Augmentin', stock: -5, days: null, price: 120, category: 'الأدوية' }],
    slow_dead_list: [{ name: 'Old cream', stock: 4, cost: 1600, days: 200, expire: '2027-05-01', category: 'تجميل' }] }; },
  callsReport_: () => ({ ok: true, staff: [{ name: 'سارة', n: 9 }, { name: 'حماده', n: 5 }], staff30: [{ name: 'حماده', done: 3, back: 2 }] }),
  callsGet_: () => ({ calls: {
    a: { status: 'done', out: 'back', at: Date.now() - 3600000, by: 'حماده' },
    b: { status: 'noanswer', at: Date.now() - 600000, by: 'حماده', wa: Date.now() - 600000 },
    c: { status: 'done', at: Date.now() - 5 * 86400000, by: 'حماده' },
    d: { status: 'done', out: 'order', at: Date.now() - 3600000, by: 'سارة' },
    e: { status: 'done', out: 'order', at: Date.now() - 40 * 86400000, by: 'حماده' } } }),
  callsTarget_: () => 30,
  cairoDay_: () => new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10)
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const J = x => JSON.parse(JSON.stringify(x));

/* 1) من غير كود متسجل: مفيش بيانات */
let r = ctx.callsExtras_({ code: 'anything', by: 'حماده' });
assert.strictEqual(r.ok, false); assert.strictEqual(r.codeMissing, true);
assert.strictEqual(debtsCalls + invCalls, 0, 'مفيش قراية داتا قبل الكود');

/* 2) أحمد بيحدد الكود والحدود من الإعدادات — بيتخزن كبصمة بس */
assert.strictEqual(ctx.setCallsCode_({ code: '12' }).ok, false, 'كود قصير مرفوض');
let st = J(ctx.setCallsCode_({ code: 'sousi-2026', unit: '300', days: '45' }));
assert.deepStrictEqual(st, { ok: true, codeSet: true, unit: 300, days: 45 });
assert.ok(!Object.values(props).some(v => v.includes('sousi')), 'الكود نفسه مش متخزن');
assert.strictEqual(ctx.setCallsCode_({ days: '3' }).ok, false, 'أيام أقل من 7 مرفوضة');

/* 3) كود غلط */
r = ctx.callsExtras_({ code: 'wrong', by: 'حماده' });
assert.strictEqual(r.codeError, true); assert.strictEqual(debtsCalls + invCalls, 0);

/* 4) كود صح */
r = J(ctx.callsExtras_({ code: ' sousi-2026 ', by: 'حماده' }));
assert.strictEqual(r.ok, true);
assert.strictEqual(r.debts.count, 2, 'المسدد (أقل من نص جنيه) مش في القايمة');
assert.deepStrictEqual(r.debts.list[0], { n: 'حساب داخلي', p: '', net: 1200, paid: '', last: '2026-08-01', d: 144 }, 'المعرّف الداخلي من غير رقم، والأكبر فوق');
assert.strictEqual(r.debts.list[1].p, '01011112222'); assert.strictEqual(r.debts.total, 1551);
assert.deepStrictEqual(r.stock.watch.list.map(x => x.name), ['Insulin pen', 'Expensive 50d'], 'الغالي اللي عدّى 45 يوم بس، مترتب بالفلوس المحبوسة');
assert.strictEqual(r.stock.watch.list[0].unit, 800); assert.strictEqual(r.stock.watch.total, 3300);
assert.deepStrictEqual(r.stock.neg.list.map(x => x.name), ['Augmentin', 'Panadol'], 'الأكتر سالب فوق');
assert.strictEqual(r.stock.slow.count, 1); assert.strictEqual(r.stock.slow.list[0].unit, 400);
assert.strictEqual(r.mine.today.n, 2); assert.strictEqual(r.mine.today.done, 1); assert.strictEqual(r.mine.today.noanswer, 1);
assert.strictEqual(r.mine.d30.done, 2, 'آخر 30 يوم بس'); assert.strictEqual(r.mine.d30.back, 2); assert.strictEqual(r.mine.d30.outs.back, 1); assert.strictEqual(r.mine.d30.outs.none, 1);
assert.strictEqual(r.mine.rank, 2); assert.strictEqual(r.mine.target, 30);

/* 5) الكاش: الطلب التاني مش بيقرا الديون والمخزون تاني، وتغيير الحد بيعيد الحساب */
const before = debtsCalls; ctx.callsExtras_({ code: 'sousi-2026', by: 'حماده' }); assert.strictEqual(debtsCalls, before);
ctx.setCallsCode_({ unit: '1000' });
r = J(ctx.callsExtras_({ code: 'sousi-2026', by: 'حماده' }));
assert.deepStrictEqual(r.stock.watch.list.map(x => x.name), [], 'حد 1000 ج: مفيش غالي');

/* 6) حد المحاولات الغلط */
for (let i = 0; i < 15; i++) ctx.callsExtras_({ code: 'guess' + i });
r = ctx.callsExtras_({ code: 'sousi-2026' });
assert.strictEqual(r.wait, true, 'بعد 15 غلط حتى الكود الصح بيستنى');
ctx.setCallsCode_({});   /* حفظ من الإعدادات بيفك القفل */
assert.strictEqual(ctx.callsExtras_({ code: 'sousi-2026' }).ok, true);
/* 7) نسخة الـ Worker: نفس الداتا + «أدائي» لكل موظف سجّل في آخر 30 يوم + بصمة الكود (مش الكود) */
const fd = J(ctx.callsxFeed_());
assert.strictEqual(fd.codeHash, crypto.createHash('sha256').update('callscode|sousi-2026').digest('hex'));
assert.deepStrictEqual(Object.keys(fd.mineBy).sort(), ['حماده', 'سارة'].sort());
assert.strictEqual(fd.mineBy['حماده'].d30.back, 2); assert.strictEqual(fd.mineBy['حماده'].target, 30);
assert.strictEqual(fd.debts.count, 2); assert.ok(!JSON.stringify(fd).includes('sousi-2026'));
console.log('calls extras: all tests passed');
