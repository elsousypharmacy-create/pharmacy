/* صفحة المتابعة في jsdom بسيرفر وهمي: الأقسام الجديدة (الديون · المخزون · أدائي) ورا كود الموظفين.
   محتاج jsdom: npm i jsdom@26 في أي فولدر، وبعدين: NODE_PATH=<الفولدر>/node_modules node tools/test-calls-extras-dom.cjs */
const {JSDOM} = require('jsdom'); const fs = require('fs'); const assert = require('assert'); const {webcrypto} = require('crypto');
const R = process.argv[2] || require('path').join(__dirname, '..');
let html = fs.readFileSync(R + '/calls.html', 'utf8');
html = html.replace('<script src="calls-flow.js?v=1"></script>', () => '<script>' + fs.readFileSync(R + '/calls-flow.js', 'utf8') + '</script>')
           .replace('<script src="calls-extras.js?v=1"></script>', () => '<script>' + fs.readFileSync(R + '/calls-extras.js', 'utf8') + '</script>')
           .replace("tryUnlock('x4EU-H3G5-GQhz');", "document.getElementById('app').hidden = false; start();");   /* jsdom: فك القايمة المحفوظة مش مدعوم، والقايمة بتيجي من السيرفر الوهمي */
const now = Date.now(), iso = d => new Date(now - d * 86400000).toISOString().slice(0, 10);
const list = [{n: 'أم محمد', p: '01011112222', t: 2, l: iso(40), d: 40, v: 6, s: 2400, m: [], o: ['Panadol Extra'], c: 2, b: 0}, {n: 'سيد عبده', p: '01033334444', t: 2, l: iso(50), d: 50, v: 4, s: 900, m: [], o: [], c: 2, b: 0}];
const extras = {ok: true, at: now,
  debts: {ok: true, total: 1650, count: 3, list: [{n: 'حساب داخلي قديم', p: '', net: 1100, paid: '', last: iso(140), d: 140}, {n: 'أم محمد', p: '01011112222', net: 350, paid: iso(45), last: iso(20), d: 20}, {n: 'كريم السيد', p: '01055556666', net: 200, paid: iso(3), last: iso(3), d: 3}]},
  stock: {ok: true, at: iso(0), unit: 300, days: 45, watch: {total: 3300, count: 2, list: [{name: 'Lantus SoloStar pen', stock: 3, unit: 800, cost: 2400, days: 130}, {name: 'Nexium 40mg', stock: 2, unit: 450, cost: 900, days: 50}]},
    neg: {count: 2, list: [{name: 'Augmentin 1gm', stock: -5, days: 2, price: 120}, {name: 'Panadol Extra', stock: -2, days: null, price: 40}]},
    slow: {total: 1600, count: 1, list: [{name: 'Vichy Normaderm', stock: 4, unit: 400, cost: 1600, days: 210, exp: '2027-05-01'}]}},
  mine: {name: 'حماده', target: 30, rank: 2, staffToday: 3, d30: {done: 12, back: 5, outs: {back: 6, order: 3, upset: 1, noneed: 1, none: 1}, wa: 2}}};
let extrasCalls = 0; const workerHits = [];
const json = o => ({ok: true, json: async () => o});
const fetchMock = async (url) => {
  const u = new URL(url), a = u.searchParams.get('action');
  if (u.host.includes('workers.dev')) { workerHits.push(a); if (a === 'callsExtras') return {ok: true, json: async () => { throw new Error('not json'); }}; }
  if (a === 'callsList') return json({ok: true, at: now, list});
  if (a === 'callsGet') return json({ok: true, calls: {}, holds: {}, target: 30});
  if (a === 'callsExtras') { extrasCalls++; return json(u.searchParams.get('code') === 'good-code' ? extras : {ok: false, codeError: true, error: 'الكود غلط'}); }
  return json({ok: true});
};
const errors = []; const {VirtualConsole} = require("jsdom"); const vc = new VirtualConsole(); vc.on("jsdomError", e => errors.push("JSDOM " + (e.stack||e.message).slice(0,400))); vc.on("error", e => errors.push("console " + e));
const dom = new JSDOM(html, {url: 'https://elsousypharmacy-create.github.io/pharmacy/calls.html', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(w) {
    Object.defineProperty(w, 'crypto', {value: webcrypto}); w.TextEncoder = require('util').TextEncoder;
    w.fetch = fetchMock; w.scrollTo = () => {}; w.confirm = () => true;
    w.localStorage.setItem('calls-staff', 'حماده');
    w.addEventListener('error', e => errors.push(String(e.error || e.message)));
  }});
const w = dom.window, d = w.document, $ = s => d.querySelector(s), $$ = s => [...d.querySelectorAll(s)];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, msg) => { for (let i = 0; i < 100; i++) { try { if (fn()) return; } catch (e) {} await sleep(50); } throw new Error('timeout: ' + msg); };
const secBtn = t => $$('#secs .vbtn').find(b => b.textContent.includes(t));
const submit = () => $('#xmain form').dispatchEvent(new w.Event('submit', {cancelable: true}));
(async () => {
  await until(() => $$('#secs .vbtn').length === 4, 'sections');
  await until(() => $$('.slide .name').some(e => e.textContent === 'أم محمد'), 'card');
  assert.equal($$('.debt').length, 0);
  assert.match(secBtn('الديون').textContent, /🔒/);
  secBtn('الديون').click();
  await until(() => $('#xcode'), 'gate');
  assert.ok($('#bar').hidden); assert.ok($('#main').hidden); assert.ok($('#goal').hidden);
  { const box = $('#xcode'); box.value = 'typing'; await sleep(10600); assert.strictEqual($('#xcode'), box, 'تحديث النتايج كل 10 ثواني ما بيعيدش رسم خانة الكود'); assert.equal(box.value, 'typing'); }
  $('#xcode').value = 'nope'; submit();
  await until(() => $('.xerr') && $('.xerr').textContent === 'الكود غلط', 'wrong code err');
  assert.equal(w.localStorage.getItem('calls-code'), null);
  $('#xcode').value = 'good-code'; submit();
  await until(() => $('#xmain .big') && $('#xmain .big').textContent === '1,650 ج', 'debts total');
  assert.equal($$('#xmain .xrow').length, 3);
  assert.match($$('#xmain .xrow')[0].textContent, /حساب داخلي قديم.*مفيش سداد في آخر سنة/);
  assert.ok($$('#xmain .xrow')[0].querySelector('.amt.bad'), 'no payment = red');
  assert.equal($$('#xmain .xrow')[0].querySelector('a.call'), null, 'internal id has no call button');
  assert.equal($$('#xmain .xrow')[1].querySelector('a.call').getAttribute('href'), 'tel:01011112222');
  assert.match(secBtn('الديون').textContent, /3 عميل/);
  $$('#xmain .vbtn').find(b => b.textContent.includes('الأقدم')).click();
  assert.match($$('#xmain .xrow')[1].textContent, /أم محمد/);
  const s = $('#xsearch'); s.value = 'كريم'; s.dispatchEvent(new w.Event('input')); await sleep(300);
  assert.equal($$('#xmain .xrow').length, 1);
  secBtn('المخزون').click();
  await until(() => $('#xmain .big') && $('#xmain .big').textContent === '3,300 ج', 'watch total');
  assert.equal($('#xmain #xsearch').value, '', 'search cleared between sections');
  assert.match($$('#xmain .xrow')[0].textContent, /Lantus.*العلبة 800 ج.*متباعش من 130 يوم/);
  assert.ok($$('#xmain .xrow')[0].querySelector('.tone-bad'));
  assert.ok(secBtn('المخزون').querySelector('.dot'), 'negative dot');
  $$('#xmain .vbtn').find(b => b.textContent.includes('سالب')).click();
  assert.match($$('#xmain .xrow')[0].textContent, /Augmentin.*آخر بيع من 2 يوم.*-5/);
  assert.match($$('#xmain .xrow')[1].textContent, /مفيش تاريخ آخر بيع/);
  $$('#xmain .vbtn').find(b => b.textContent.includes('رواكد')).click();
  assert.match($$('#xmain .xrow')[0].textContent, /Vichy.*210.*05\/2027/);
  secBtn('أدائي').click();
  await until(() => $('#xmain').textContent.includes('آخر 30 يوم'), 'mine');
  assert.match($('#xmain').textContent, /ترتيبك النهارده 2 من 3 موظف/); assert.match($('#xmain').textContent, /42%/);
  secBtn('المكالمات').click();
  await until(() => $('.slide .debt'), 'debt on card');
  assert.match($('.slide .debt').textContent, /عليه 350 ج.*آخر سداد/);
  assert.ok($('.slide .debt').classList.contains('warn'), '45 days = warn');
  assert.ok(!$('#bar').hidden);
  $$('#views .vbtn').find(b => b.textContent.includes('الكل')).click();
  assert.ok($$('.row').some(r => /دين 350/.test(r.textContent)), 'debt chip in list');
  secBtn('الديون').click(); await sleep(50);
  const open = $$('#xmain button.xl').find(b => b.textContent.includes('أم محمد'));
  assert.ok(open, 'customer in calls list is a button'); open.click();
  await until(() => !$('#main').hidden && $$('.slide .name').some(e => e.textContent === 'أم محمد'), 'opened in calls');
  assert.equal(secBtn('المكالمات').getAttribute('aria-pressed'), 'true');
  secBtn('المخزون').click(); await sleep(50);
  $$('#xmain .lnk').find(b => b.textContent === 'تغيير الكود').click();
  assert.equal(w.localStorage.getItem('calls-code'), null); assert.ok($('#xcode'));
  assert.ok(!workerHits.includes('callsExtras'), 'extras goes straight to Apps Script, not the cache worker');
  assert.deepEqual(errors, []);
  console.log('jsdom calls extras: all checks passed', {extrasCalls});
  process.exit(0);
})().catch(e => { console.error('FAIL', e); console.error(errors); process.exit(1); });
