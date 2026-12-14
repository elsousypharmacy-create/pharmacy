/* مواعيد المزمن (chronic.html) — node tools/test-chronic-due.cjs */
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../server/src/64_call_results.js'), 'utf8');
const H = 3600000, tz = d => new Date(d.getTime() + 2 * H).toISOString().slice(0, 10);
const ctx = { Utilities: { formatDate: d => tz(d) } };
vm.createContext(ctx); vm.runInContext(src, ctx);
const todayN = ctx.dayNum_(ctx.cairoDay_(0)), ago = n => ctx.dayIso_(todayN - n);

const stored = {};
const buy = (n, ph, it) => { const d = ago(n); (stored[d] || (stored[d] = {}))[ph] || (stored[d][ph] = []); stored[d][ph].push(it); };
buy(80, '1000000001', 'كونكور 5 بلس 30حبة'); buy(45, '1000000001', 'كونكور 5 30حبة');          /* متأخر 15 يوم (قاعدة ب) */
buy(45, '1000000002', 'دياميكرون ام 60ار 30حبة');                                               /* مرة واحدة: مش مزمن */
buy(80, '1000000003', 'بانادول اكسترا 24 قرص'); buy(45, '1000000003', 'بانادول اكسترا 24 قرص'); /* مش دوا مزمن */
buy(60, '1000000004', 'جلوكوفاج 1000مج'); buy(20, '1000000004', 'جلوكوفاج 1000مج');            /* لسه فاضله 10 أيام: كان بيختفي من «مزمن متأخر» */
buy(95, '1000000005', 'صنف شهري'); buy(65, '1000000005', 'صنف شهري'); buy(35, '1000000005', 'صنف شهري'); /* قاعدة أ: كل 30 يوم */
buy(58, '1000000006', 'نورفاسك 5'); buy(28, '1000000006', 'نورفاسك 5'); buy(28, '1000000006', 'ليبتور 20'); /* ميعاده بعد يومين، ودواين */

const out = JSON.parse(JSON.stringify(ctx.chronicDueCompute_(stored, todayN)));
assert.ok(out['1000000001'] && out['1000000001'].k === 'b');
assert.strictEqual(out['1000000001'].due, todayN - 15, 'last chronic buy + 30');
assert.strictEqual(out['1000000001'].l, todayN - 45);
assert.ok(!out['1000000002'], 'one purchase is not enough');
assert.ok(!out['1000000003'], 'non-chronic medicine');
assert.ok(out['1000000004'], 'not-yet-due customers are listed too');
assert.strictEqual(out['1000000004'].due, todayN + 10);
assert.ok(out['1000000005'] && out['1000000005'].k === 'a');
assert.strictEqual(out['1000000005'].due, todayN - 5, 'median gap 30 after last buy');
assert.strictEqual(out['1000000006'].due, todayN + 2);
assert.deepStrictEqual(out['1000000006'].m.map(m => m[0]).sort(), ['ليبتور 20', 'نورفاسك 5']);
/* قاعدة أ بصنفين: الميعاد وآخر صرف بتوع الصنف اللي ميعاده الأقرب */
buy(100, '1000000007', 'صنف أ'); buy(70, '1000000007', 'صنف أ'); buy(40, '1000000007', 'صنف أ');
buy(64, '1000000007', 'صنف ب'); buy(34, '1000000007', 'صنف ب'); buy(4, '1000000007', 'صنف ب');
const o7 = ctx.chronicDueCompute_(stored, todayN)['1000000007'];
assert.strictEqual(o7.due, todayN - 10); assert.strictEqual(o7.l, todayN - 40); assert.strictEqual(o7.m[0][0], 'صنف أ');

/* نفس الصنف مرتين في نفس اليوم ميتحسبش شرايتين */
const s2 = {}; [90, 60, 60].forEach(n => { const d = ago(n); (s2[d] || (s2[d] = {}))['1000000009'] = (s2[d] && s2[d]['1000000009'] || []).concat(['صنف شهري']); });
assert.ok(!ctx.chronicDueCompute_(s2, todayN)['1000000009']);

/* الصفحة: تصنيف الحالة */
const page = fs.readFileSync(path.join(__dirname, '../chronic.html'), 'utf8');
const m = page.match(/\/\*STATE\*\/([\s\S]*?)\/\*\/STATE\*\//);
assert.ok(m, 'state helper in chronic.html');
const pc = {}; vm.createContext(pc); vm.runInContext(m[1] + ';this.st=stateOf;this.dl=daysLeft;', pc);
assert.strictEqual(pc.st('2026-12-10', '2026-12-14'), 'late');
assert.strictEqual(pc.st('2026-12-14', '2026-12-14'), 'soon', 'due today = this week');
assert.strictEqual(pc.st('2026-12-21', '2026-12-14'), 'soon');
assert.strictEqual(pc.st('2026-12-22', '2026-12-14'), 'ok');
assert.strictEqual(pc.dl('2026-12-10', '2026-12-14'), -4);
console.log('chronic due: rules a/b, not-yet-due listed, dedupe same day, page states passed');
