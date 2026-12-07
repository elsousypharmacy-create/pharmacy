/* مرضى المزمن حسب نوع الدوا — node tools/test-calls-chronic-meds.cjs */
const assert = require('assert'), vm = require('vm'), fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../server/src/64_call_results.js'), 'utf8');
const H = 3600000, tz = d => new Date(d.getTime() + 2 * H).toISOString().slice(0, 10);
const ago = n => tz(new Date(Date.now() - n * 86400000));
const ctx = { Utilities: { formatDate: d => tz(d) } };
vm.createContext(ctx); vm.runInContext(src, ctx);

assert.ok(ctx.isChronicMed_('كونكور 5 بلس 30حبة'));
assert.ok(ctx.isChronicMed_('أماريل ام 2/500مج 30 حبوب'), 'أ/ا spelling');
assert.ok(ctx.isChronicMed_('سرنجه انسولين 100وحدة'));
assert.ok(!ctx.isChronicMed_('بانادول اكسترا 24 قرص'));

const stored = {};
const buy = (d, ph, it) => { (stored[d] || (stored[d] = {}))[ph] || (stored[d][ph] = []); stored[d][ph].push(it); };
buy(ago(80), '1000000001', 'كونكور 5 بلس 30حبة'); buy(ago(45), '1000000001', 'كونكور 5 30حبة');   /* غيّر الماركة، آخر شراء من 45 يوم */
buy(ago(45), '1000000002', 'دياميكرون ام 60ار 30حبة');                                                 /* مرة واحدة بس */
buy(ago(80), '1000000003', 'بانادول اكسترا 24 قرص'); buy(ago(45), '1000000003', 'بانادول اكسترا 24 قرص'); /* مش مزمن */
buy(ago(60), '1000000004', 'جلوكوفاج 1000مج'); buy(ago(20), '1000000004', 'جلوكوفاج 1000مج');         /* لسه في الشهر */
buy(ago(95), '1000000005', 'صنف شهري'); buy(ago(65), '1000000005', 'صنف شهري'); buy(ago(35), '1000000005', 'صنف شهري'); /* القاعدة القديمة */
buy(ago(200), '1000000006', 'كونكور 5 30حبة'); buy(ago(160), '1000000006', 'كونكور 5 30حبة');         /* أقدم من maxSince */

const out = JSON.parse(JSON.stringify(ctx.callsComputeChronic_(stored)));
assert.ok(out['1000000001'], 'chronic by medicine type even with a brand change');
assert.deepStrictEqual(out['1000000001'].m, [['كونكور 5 30حبة', 15]]);
assert.ok(!out['1000000002'], 'one purchase is not enough');
assert.ok(!out['1000000003'], 'non-chronic medicine');
assert.ok(!out['1000000004'], 'not overdue yet');
assert.ok(out['1000000005'], 'old same-item rule still works');
assert.ok(!out['1000000006'], 'too old');
console.log('chronic by medicine: brand change, single purchase, non-chronic, not overdue, old rule, too old passed');
