// ==== MODULE 64b_calls_extras: صفحة المتابعة — الديون والمخزون وأداء الموظف (ورا كود الموظفين) ====

/* طلب من حماده (المتابعة) وافق عليه د. أحمد 2026-12-23:
     • الديون على كارت العميل + قايمة كل المديونين
     • «خلي بالك»: الأصناف الغالية (العلبة فوق حد معين) اللي متباعتش من فترة، قبل ما تبقى رواكد
     • الأصناف اللي رصيدها سالب
     • الرواكد القديمة (أكتر من 180 يوم)
     • أداء الموظف نفسه
   صفحة calls.html عامة، فالبيانات دي كلها ورا «كود الموظفين»: د. أحمد بيكتبه من الإعدادات (بالرقم السري)،
   والسيرفر بيخزن البصمة بتاعته بس (SHA-256) في Script Property — عمر الكود ما بيتكتب في الريبو. */
var CALLSX_CODE_PROP_ = 'CALLS_STAFF_CODE_H';
var CALLSX_UNIT_PROP_ = 'CALLS_WATCH_UNIT';      /* تكلفة العلبة اللي بعدها الصنف يبقى «غالي» (جنيه) */
var CALLSX_DAYS_PROP_ = 'CALLS_WATCH_DAYS';      /* كام يوم من غير بيع يدخّل الصنف الغالي «خلي بالك» */
var CALLSX_DEF_UNIT_ = 300, CALLSX_DEF_DAYS_ = 45, CALLSX_SLOW_DAYS_ = 180;
var CALLSX_MAX_FAILS_ = 15, CALLSX_FAIL_WIN_S_ = 900;

function callsxHash_(code) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'callscode|' + String(code || '').trim(), Utilities.Charset.UTF_8), h = '';
  for (var i = 0; i < b.length; i++) h += ('0' + ((b[i] + 256) % 256).toString(16)).slice(-2);
  return h;
}
function callsxCfg_() {
  var P = PropertiesService.getScriptProperties();
  var u = parseFloat(P.getProperty(CALLSX_UNIT_PROP_)), d = parseInt(P.getProperty(CALLSX_DAYS_PROP_), 10);
  return { unit: u > 0 ? u : CALLSX_DEF_UNIT_, days: d > 0 ? d : CALLSX_DEF_DAYS_, codeSet: !!P.getProperty(CALLSX_CODE_PROP_) };
}

/* للإعدادات (بالرقم السري) */
function callsCodeStatus_() { var c = callsxCfg_(); return { ok: true, codeSet: c.codeSet, unit: c.unit, days: c.days }; }
function setCallsCode_(p) {
  var P = PropertiesService.getScriptProperties(), code = String(p.code || '').trim();
  if (code) {
    if (code.length < 4 || code.length > 40) return { ok: false, error: 'الكود لازم يكون من 4 لـ 40 حرف أو رقم' };
    P.setProperty(CALLSX_CODE_PROP_, callsxHash_(code));
  }
  if (String(p.clear || '') === '1') P.deleteProperty(CALLSX_CODE_PROP_);
  if (p.unit !== undefined && String(p.unit).trim() !== '') {
    var u = parseFloat(p.unit); if (!(u >= 1 && u <= 100000)) return { ok: false, error: 'حد السعر لازم يبقى رقم من 1 لـ 100000' };
    P.setProperty(CALLSX_UNIT_PROP_, String(u));
  }
  if (p.days !== undefined && String(p.days).trim() !== '') {
    var d = parseInt(p.days, 10); if (!(d >= 7 && d <= 365)) return { ok: false, error: 'عدد الأيام لازم يبقى من 7 لـ 365' };
    P.setProperty(CALLSX_DAYS_PROP_, String(d));
  }
  try { CacheService.getScriptCache().remove('callsx_fail'); } catch (e) {}
  try { fxCachePut_('fx_callsx', null, 1); } catch (e2) {}
  return callsCodeStatus_();
}

/* التحقق من الكود + حد للمحاولات الغلط (15 كل ربع ساعة) عشان محدش يجرب أكواد */
function callsxCheck_(code) {
  var P = PropertiesService.getScriptProperties(), saved = P.getProperty(CALLSX_CODE_PROP_);
  if (!saved) return { ok: false, codeMissing: true, error: 'د. أحمد لسه ما حددش كود الموظفين من الإعدادات' };
  var cache = CacheService.getScriptCache(), fails = parseInt(cache.get('callsx_fail') || '0', 10) || 0;
  if (fails >= CALLSX_MAX_FAILS_) return { ok: false, codeError: true, wait: true, error: 'محاولات غلط كتير. جرّب تاني بعد ربع ساعة.' };
  if (!String(code || '').trim() || callsxHash_(code) !== saved) {
    cache.put('callsx_fail', String(fails + 1), CALLSX_FAIL_WIN_S_);
    return { ok: false, codeError: true, error: 'الكود غلط' };
  }
  return null;
}

/* ═══ الحساب نفسه (pure: بياخد الداتا وبيرجّع اللي الصفحة محتاجاه) — tools/test-calls-extras.cjs ═══ */
function callsxRound_(n) { return Math.round((parseFloat(n) || 0) * 100) / 100; }
function callsxDebts_(debts) {
  if (!debts || !debts.ok) return { ok: false, error: (debts && debts.error) || 'الديون مش متاحة دلوقتي' };
  var list = (debts.debtors || []).filter(function (c) { return c && c.net > 0.5; }).map(function (c) {
    var ph = String(c.phone || '').replace(/\D/g, '');
    return {
      n: String(c.name || 'عميل'),
      p: ph.length >= 10 ? '0' + ph.slice(-10) : '',            /* معرّف داخلي (مش موبايل) = من غير رقم */
      net: callsxRound_(c.net),
      paid: String(c.lastPaid || '').slice(0, 10),               /* آخر سداد فعلي (فاضي = مفيش سداد في سنة) */
      last: String(c.lastActivity || '').slice(0, 10),           /* آخر حركة (شراء آجل أو سداد) */
      d: (c.daysSincePaid === null || c.daysSincePaid === undefined) ? null : Number(c.daysSincePaid)
    };
  });
  list.sort(function (a, b) { return b.net - a.net; });
  var total = 0; list.forEach(function (x) { total += x.net; });
  return { ok: true, total: Math.round(total), count: list.length, list: list };
}
/* 💳 رصيد البرنامج نفسه (2026-12-28، اتعدّل 12-29): ملفات الديون اليومية مش بتسجل كل حاجة،
   فعميل ممكن يفضل ظاهر عليه دين والبرنامج بيقول صفر (حماده لقى واحد عليه 99 ج كده).
   Pharmaclick بيشيل الدين في جدول debits (فواتير الآجل) والسداد في expenses بنوع debits، وكل سطر
   متختوم بالرصيد قبله. الرصيد = رصيد العميل بعد آخر حركة (التفاصيل في callsxPosDebts_).
   النسخة الاحتياطية بتتعمل كل كام ساعة، فلو للعميل حركة في ملفات الديون بعد آخر سطر في النسخة
   بنسيب رقم الملفات (هو الأحدث). وفيه فحص أمان: لو أغلب العملاء اللي مفيش عليهم حركة جديدة
   مش بيطابقوا، منغيّرش حاجة (يبقى شكل الجدول اتغير). */
function callsxSec_(t) { var d = Date.parse(String(t || '').replace(' ', 'T') + 'Z'); return isNaN(d) ? 0 : d / 1000; }
function callsxPhone_(v) { var d = String(v || '').replace(/\D/g, ''); return d.length >= 10 ? '0' + d.slice(-10) : ''; }
function callsxPosApply_(debtors, pos, now) {
  var owed = pos.owed || {}, asOf = String(pos.asOf || ''), cidPh = pos.cidPh || {}, phCid = pos.phCid || {}, names = pos.names || {};
  var diff = [], same = [], clean = 0, match = 0, changed = 0, before = 0, after = 0, out = [], used = {};
  /* مفتاح العميل في البرنامج: رقمه هناك (cid) لو ملفات الديون جايباه، وإلا عن طريق الموبايل */
  function keyOf(c) {
    var cid = String((c && c.cid) || '').trim(), ph = callsxPhone_(c && c.phone);
    if (cid && cid !== '0' && ('c' + cid) in owed) return 'c' + cid;
    if (ph && phCid[ph] && ('c' + phCid[ph]) in owed) return 'c' + phCid[ph];
    if (ph && ('p' + ph) in owed) return 'p' + ph;
    var raw = String((c && c.phone) || '').trim();      // رقم داخلي زي 178 = نفس customerid غالبًا مش مضمون، فبنسيبه
    return '';
  }
  function copy(c) { var n = {}; Object.keys(c).forEach(function (k) { n[k] = c[k]; }); return n; }
  debtors.forEach(function (c) {
    if (!c) return;
    var k = keyOf(c), last = String(c.lastActivity || '').slice(0, 19);
    if (k) used[k] = 1;
    if (!k || !asOf || last > asOf) { out.push(c); return; }
    var pv = Math.round(owed[k] * 100) / 100, fv = Number(c.net) || 0;
    clean++;
    if (Math.abs(pv - fv) <= 1) { match++; if (same.length < 12) same.push({ p: k, v: fv, run: (pos.run && pos.run[k]) || null }); out.push(c); return; }
    changed++; before += fv; after += pv;
    diff.push({ p: k, file: fv, pos: pv, run: (pos.run && pos.run[k]) || null, last: last.slice(0, 10) });
    var n = copy(c); n.net = pv; n.posFixed = true; out.push(n);
  });
  /* عميل في ملفات الديون ومالوش أي حركة في البرنامج = البرنامج مش شايل عليه حاجة */
  var gone = 0;
  out = out.map(function (c) {
    if (!c || c.posFixed || keyOf(c)) return c;
    var ph = callsxPhone_(c.phone), last = String(c.lastActivity || '').slice(0, 19);
    if (!ph || !pos.complete || !asOf || last > asOf || !(Number(c.net) > 0.5)) return c;
    gone++; changed++; before += Number(c.net) || 0;
    diff.push({ p: 'p' + ph, file: Number(c.net) || 0, pos: 0, run: null, last: last.slice(0, 10), gone: 1 });
    var n = copy(c); n.net = 0; n.posFixed = true; return n;
  });
  /* عملاء عليهم دين في البرنامج ومش في ملفات الديون خالص */
  var nowMs = now || Date.now(), added = [];
  Object.keys(owed).forEach(function (k) {
    if (used[k] || !(owed[k] > 0.5)) return;
    var r = (pos.run && pos.run[k]) || {}, id = k.charAt(0) === 'c' ? k.slice(1) : '';
    var ph = id ? (cidPh[id] || '') : k.slice(1), lt = String(r.lt || '');
    var days = lt ? Math.floor((nowMs - Date.parse(lt.replace(' ', 'T') + '+02:00')) / 86400000) : null;
    added.push({ name: (id && names[id]) || 'عميل', phone: ph, cid: id, net: Math.round(owed[k] * 100) / 100,
                 lastActivity: lt, lastPaid: String(r.pay || '').slice(0, 10), seller: '',
                 daysSincePaid: (days === null || isNaN(days)) ? null : days, status: 'دين غير مسدد', posFixed: true, posAdded: true });
  });
  var ok = clean >= 10 && match / clean >= 0.7;
  var addedSum = 0; added.forEach(function (a) { addedSum += a.net; });
  var editedN = 0; Object.keys(used).forEach(function (k) { if (pos.run && pos.run[k] && pos.run[k].ed && owed[k] > 0.5) editedN++; });
  /* للمقارنة بإجمالي البرنامج: مجموع الأرصدة الموجبة والسالبة وقت النسخة، واللي فضل بأرقام الملفات لأنه أحدث */
  var posPlus = 0, posMinus = 0, posN = 0, newerN = 0, newerSum = 0;
  Object.keys(pos.run || {}).forEach(function (k) { var b = pos.run[k].b; if (b > 0.5) { posPlus += b; posN++; } else if (b < -0.5) posMinus += -b; });
  debtors.forEach(function (c) { if (c && String(c.lastActivity || '').slice(0, 19) > asOf) { newerN++; newerSum += Number(c.net) || 0; } });
  return { debtors: ok ? out.concat(added) : debtors,
           check: { applied: ok, asOf: asOf, clean: clean, match: match, changed: changed, gone: gone,
                    before: Math.round(before), after: Math.round(after),
                    posOnly: added.length, posOnlySum: Math.round(addedSum), edited: editedN,
                    posTotal: Math.round(posPlus), posCredit: Math.round(posMinus), posCount: posN, newer: newerN, newerSum: Math.round(newerSum),
                    diff: diff.slice(0, 40), posOnlyList: added.slice(0, 20).map(function (a) { return { p: a.phone, pos: a.net, named: a.name !== 'عميل' }; }), same: same } };
}
/* 💵 سداد النهارده (2026-12-29، red team): النسخة الاحتياطية بتتعمل بالليل، وملف الديون اليومي بيسجل
   فواتير الآجل أول بأول بس السداد بيتأخر. فعميل يدفع الصبح يفضل ظاهر عليه الدين طول اليوم
   (النهارده اتدفع 984 ج ومكانوش باينين). ملف المصروفات الحي فيه كل سداد بسطر «<الاسم> تسديد مديونية».
   بنخصمه من العميل اللي اسمه مطابق بالظبط ومفيش غيره بنفس الاسم، لو السداد أحدث من آخر حركة عنده. */
function callsxNorm_(s) { return String(s || '').replace(/[ًٌٍَُِّْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
function callsxLivePay_(list, rows, asOf) {
  var groups = {}, order = [];
  (rows || []).forEach(function (r) {
    var m = /^(.*?)\s*تسديد مديوني/.exec(String(r.name || '')); if (!m || !m[1]) return;
    var ts = String(r.date || '') + ' ' + String(r.time || '00:00') + ':00';
    if (!(ts.slice(0, 16) > String(asOf || '').slice(0, 16))) return;
    var tot = /المدفوع\s*\(\s*(-?[\d.]+)\s*\)/.exec(String(r.detail || ''));
    var key = callsxNorm_(m[1]) + '|' + ts.slice(0, 16) + '|' + (tot ? tot[1] : String(r.detail || ''));
    var g = groups[key]; if (!g) { g = groups[key] = { name: callsxNorm_(m[1]), ts: ts, sum: 0, total: tot ? parseFloat(tot[1]) : null }; order.push(key); }
    g.sum += Number(r.amount) || 0;
  });
  var byName = {}; list.forEach(function (c, i) { var n = callsxNorm_(c.name); (byName[n] = byName[n] || []).push(i); });
  var out = list.slice(), st = { payments: order.length, applied: 0, sum: 0, unmatched: 0, already: 0 };
  order.sort(function (a, b) { return groups[a].ts < groups[b].ts ? -1 : 1; }).forEach(function (k) {
    var g = groups[k], idx = byName[g.name];
    if (!idx || idx.length !== 1) { st.unmatched++; return; }
    var c = out[idx[0]];
    if (String(c.lastActivity || '').slice(0, 16) >= g.ts.slice(0, 16)) { st.already++; return; }   // الملفات شافته خلاص
    var amt = (g.total !== null && g.total >= g.sum - 0.01) ? g.total : g.sum;
    var n = {}; Object.keys(c).forEach(function (f) { n[f] = c[f]; });
    n.net = Math.max(0, Math.round(((Number(c.net) || 0) - amt) * 100) / 100);
    n.lastPaid = g.ts.slice(0, 10); n.lastActivity = g.ts; n.daysSincePaid = 0; n.livePaid = true;
    out[idx[0]] = n; st.applied++; st.sum += amt;
  });
  st.sum = Math.round(st.sum);
  return { debtors: out, stats: st };
}
function callsxPosDebts_() {
  var cache = CacheService.getScriptCache(), it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), newest = null;
  while (it.hasNext()) { var f = it.next(); if (/_temp\.zip$/i.test(f.getName())) continue; if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
  if (!newest) return { error: 'no backup' };
  var sig = newest.getId() + '|' + newest.getLastUpdated().getTime();
  try { var hit = JSON.parse(cache.get('callsx_posdebts6') || 'null'); if (hit && hit.sig === sig) return hit; } catch (e0) {}
  var blob = newest.getBlob(); blob.setContentType('application/zip');
  var sql = '';
  Utilities.unzip(blob).forEach(function (e) { if (!sql && /\.sql$/i.test(e.getName())) sql = e.getDataAsString('UTF-8'); });
  if (!sql) return { error: 'no sql' };
  /* debits وأي جدول أرشيف ليه (لو البرنامج بيأرشف القديم) */
  var rx = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?[`"]?(\w+)[`"]?/gi, m, tabs = [];
  while ((m = rx.exec(sql))) if (/^debits/i.test(m[1])) tabs.push(m[1]);
  if (tabs.indexOf('debits') === -1) return { error: 'no debits table' };
  /* 🔧 2026-12-29: الرصيد = رصيد البرنامج بعد آخر حركة للعميل، مش مجموع (debit − paid).
     عميل كان مجموع فواتيره اللي لسه مش متعلّمة مدفوعة 968.74، والبرنامج بيقول 622، لأن البرنامج
     بيوزّع السداد على الفواتير ومش دايمًا بيعلّمها. كل حركة في البرنامج متختومة بالرصيد قبلها
     (previousbalance)، فالرصيد بعد آخر حركة = اللي على شاشة «عرض المديونيات»:
       فاتورة آجل (debits): previousbalance + debit
       سداد (expenses بنوع debits، ممكن يتقسم على كذا سطر بنفس previousbalance):
         previousbalance − المبلغ المدفوع (من «اجمالى المبلغ المدفوع (…)» في details، أو مجموع سطوره)
     مجموع الفواتير بيفضل للمراجعة بس (u). */
  /* 🔑 2026-12-29: كل عميل بيتعرف برقمه في البرنامج (customerid)، مش بالموبايل بس:
     الموبايل ممكن يتغيّر، وفيه عملاء متسجلين برقم داخلي زي 178 من غير موبايل. */
  var unpaid = {}, last = {}, asOf = '', nRows = 0, bad = '', run = {}, cidPh = {}, phCid = {}, edited = {}, lastPay = {};
  function key_(cid, ph) { cid = String(cid || '').trim(); return (cid && cid !== '0') ? 'c' + cid : (ph ? 'p' + ph : ''); }
  function seen_(k, t, after, kind) { var cur = last[k]; if (!cur || t > cur.t || (t === cur.t && kind === 'pay')) last[k] = { t: t, b: after, k: kind }; }
  var rowsSeen = [];
  tabs.forEach(function (tab) {
  var cols = sqlColumns_(sql, tab), r = sqlTableRows_(sql, tab);
  var ix = {}; cols.forEach(function (c, i) { ix[c] = i; });
  if (!('debit' in ix) || !('customerphone' in ix) || !('paid' in ix) || !('ispaid' in ix) || !('previousbalance' in ix)) { if (tab === 'debits') bad = 'debits table changed'; return; }
  nRows += r.rows.length;
  r.rows.forEach(function (x) {
    var v = sqlVals_(x), raw = String(v[ix.customerphone] || '').trim(), ph = callsxPhone_(raw);
    var cid = 'customerid' in ix ? String(v[ix.customerid] || '').trim() : '';
    var t = String(v[ix.time] || ''); if (t > asOf) asOf = t;
    var le = 'lastedit' in ix ? String(v[ix.lastedit] || '') : ''; if (le > asOf) asOf = le;
    var k = key_(cid, ph); if (!k) return;
    if (cid && cid !== '0') { cidPh[cid] = ph || raw; if (ph) phCid[ph] = cid; }
    var debit = parseFloat(v[ix.debit]) || 0;
    unpaid[k] = (unpaid[k] || 0) + (String(v[ix.ispaid]) === '1' ? 0 : debit - (parseFloat(v[ix.paid]) || 0));
    seen_(k, t, (parseFloat(v[ix.previousbalance]) || 0) + debit, 'debit');
    if (le && le.slice(0, 16) > t.slice(0, 16)) rowsSeen.push({ k: k, le: le });   // سطر اتعدّل بعد ما اتعمل
  });
  });
  if (bad) return { error: bad };
  var ec = sqlColumns_(sql, 'expenses'), er = sqlTableRows_(sql, 'expenses'), ex = {};
  ec.forEach(function (c, i) { ex[c] = i; });
  if (!('customerid' in ex) || !('value' in ex) || !('type' in ex) || !('time' in ex) || !('previousbalance' in ex)) return { error: 'expenses table changed' };
  /* سطور السداد الواحد: نفس العميل ونفس previousbalance وفي خلال دقيقتين */
  var groups = {}, titles = {};
  er.rows.forEach(function (x) {
    var v = sqlVals_(x); if (String(v[ex.type]) !== 'debits' || ('deleted' in ex && String(v[ex.deleted]) === '1')) return;
    var cid = String(v[ex.customerid] || '').trim(); if (!cid || cid === '0') return;
    var k = 'c' + cid;
    var t = String(v[ex.time] || ''); if (t > asOf) asOf = t;
    if ('title' in ex) { var tm = /^(.*?)\s*تسديد مديونية/.exec(String(v[ex.title] || '')); if (tm && tm[1]) titles[cid] = tm[1].trim(); }
    var prev = parseFloat(v[ex.previousbalance]) || 0, gk = k + '|' + prev.toFixed(2);
    var list = groups[gk] || (groups[gk] = []), g = null;
    list.forEach(function (q) { if (!g && Math.abs(callsxSec_(q.t1) - callsxSec_(t)) <= 120) g = q; });
    if (!g) { g = { k: k, prev: prev, t1: t, t: t, sum: 0, total: null }; list.push(g); }
    if (t > g.t) g.t = t;
    g.sum += parseFloat(v[ex.value]) || 0;
    var m = 'details' in ex ? /المدفوع\s*\(\s*(-?[\d.]+)\s*\)/.exec(String(v[ex.details] || '')) : null;
    if (m && g.total === null) g.total = parseFloat(m[1]);
  });
  Object.keys(groups).forEach(function (gk) { groups[gk].forEach(function (g) {
    var paidAmt = (g.total !== null && g.total >= g.sum - 0.01) ? g.total : g.sum;
    seen_(g.k, g.t, g.prev - paidAmt, 'pay');
    if (!lastPay[g.k] || g.t > lastPay[g.k]) lastPay[g.k] = g.t;
  }); });
  /* سطر فاتورة اتعدّل بعد آخر حركة متختومة = الرصيد ممكن يكون اتغيّر من غير ختم (مرتجع/تعديل يدوي) */
  rowsSeen.forEach(function (e) { if (last[e.k] && e.le > last[e.k].t) edited[e.k] = 1; });
  /* أسماء العملاء اللي عليهم دين (عشان اللي مش في ملفات الديون) */
  var owed = {}, names = {}, need = {};
  Object.keys(last).forEach(function (k) {
    var b = Math.round(last[k].b * 100) / 100;
    owed[k] = Math.max(0, b);
    run[k] = { lt: last[k].t, k: last[k].k, b: b, u: Math.max(0, Math.round((unpaid[k] || 0) * 100) / 100), pay: lastPay[k] || '', ed: edited[k] ? 1 : 0 };
    if (owed[k] > 0.5 && k.charAt(0) === 'c') need[k.slice(1)] = 1;
  });
  try {
    var rx2 = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?[`"]?(\w+)[`"]?/gi, m2;
    while ((m2 = rx2.exec(sql))) {
      if (!/cust|client/i.test(m2[1])) continue;
      var cc = sqlColumns_(sql, m2[1]), ni = -1, ii = cc.indexOf('id');
      cc.forEach(function (c, i) { if (ni === -1 && /^(name|customername|clientname|cname|fullname|arname)$/i.test(c)) ni = i; });
      if (ni === -1 || ii === -1) continue;
      sqlTableRows_(sql, m2[1]).rows.forEach(function (x) { var v = sqlVals_(x), id = String(v[ii]); if (need[id] && v[ni] && !names[id]) names[id] = String(v[ni]).trim(); });
    }
  } catch (eN) {}
  Object.keys(need).forEach(function (id) { if (!names[id] && titles[id]) names[id] = titles[id]; });
  sql = null;
  var out = { sig: sig, asOf: asOf.slice(0, 19), rows: nRows, tables: tabs, complete: nRows > 0, owed: owed, run: run, how: 'last-event-cid',
              cidPh: cidPh, phCid: phCid, names: names };
  try { cache.put('callsx_posdebts6', JSON.stringify(out), 21600); } catch (e1) {}
  return out;
}
function callsxStock_(inv, cfg) {
  if (!inv || !inv.ok) return { ok: false, error: (inv && inv.error) || 'المخزون مش متاح دلوقتي' };
  var ai = inv.aging_items || {}, watch = [], seen = {};
  /* «خلي بالك»: اتباع قبل كده، وعدّى عليه من cfg.days لحد 180 يوم من غير بيع، والعلبة غالية.
     اللي عدّى 180 يوم بيظهر في «رواكد». اللي عمره ما اتباع مش هنا (ممكن يكون بضاعة لسه واصلة). */
  ['b0_30', 'b31_60', 'b61_90', 'b91_180'].forEach(function (k) {
    (ai[k] || []).forEach(function (it) {
      if (!it || it.days === null || it.days < cfg.days || it.days > CALLSX_SLOW_DAYS_ || !(it.stock > 0)) return;
      var unit = it.cost / it.stock;
      if (!(unit >= cfg.unit)) return;
      var id = it.name + '|' + it.days; if (seen[id]) return; seen[id] = 1;
      watch.push({ name: it.name, stock: it.stock, unit: Math.round(unit), cost: Math.round(it.cost), days: it.days, cat: it.category || '' });
    });
  });
  watch.sort(function (a, b) { return b.cost - a.cost; });
  var wTotal = 0; watch.forEach(function (x) { wTotal += x.cost; });

  var neg = (inv.negative_list || []).map(function (it) {
    return { name: it.name, stock: it.stock, days: (it.days === undefined) ? null : it.days, price: it.price || 0, cat: it.category || '' };
  });
  neg.sort(function (a, b) { return a.stock - b.stock; });

  var slow = (inv.slow_dead_list || []).map(function (it) {
    return { name: it.name, stock: it.stock, unit: it.stock > 0 ? Math.round(it.cost / it.stock) : 0, cost: Math.round(it.cost), days: it.days,
             exp: it.expire || '', cat: it.category || '' };
  });
  slow.sort(function (a, b) { return b.cost - a.cost; });
  var sTotal = 0; slow.forEach(function (x) { sTotal += x.cost; });

  return { ok: true, at: inv.generated_date || '', unit: cfg.unit, days: cfg.days,
           watch: { total: Math.round(wTotal), count: watch.length, list: watch.slice(0, 200) },
           neg: { count: neg.length, list: neg.slice(0, 300) },
           slow: { total: Math.round(sTotal), count: slow.length, list: slow.slice(0, 150) } };
}
/* أداء موظف واحد: النهارده + آخر 30 يوم، من نفس تقرير المتابعة اللي في الداشبورد */
function callsxMine_(name, calls, rep, now, todayStr, fmtDay) {
  name = String(name || '').trim();
  var Z = function () { return { n: 0, done: 0, noanswer: 0, later: 0, wrong: 0 }; };
  var out = { name: name, today: Z(), d30: { done: 0, back: 0, outs: { back: 0, order: 0, upset: 0, noneed: 0, none: 0 }, wa: 0 }, rank: null, staffToday: 0 };
  if (!name) return out;
  var from30 = now - 30 * 86400000;
  Object.keys(calls || {}).forEach(function (k) {
    var v = calls[k]; if (!v || v.by !== name || !v.at) return;
    if (fmtDay(v.at) === todayStr && out.today[v.status] !== undefined) { out.today.n++; out.today[v.status]++; }
    if (v.at >= from30) {
      if (v.status === 'done') { var o = out.d30.outs[v.out] !== undefined ? v.out : 'none'; out.d30.outs[o]++; out.d30.done++; }
      if (v.wa && v.wa >= from30) out.d30.wa++;
    }
  });
  if (rep && rep.ok) {
    (rep.staff30 || []).forEach(function (s) { if (s.name === name) out.d30.back = s.back; });
    var st = rep.staff || []; out.staffToday = st.length;
    for (var i = 0; i < st.length; i++) if (st[i].name === name) { out.rank = i + 1; break; }
  }
  return out;
}

/* الديون والمخزون (كاش 5 دقايق) — نفس الداتا للصفحة وللـ Worker */
function callsxData_(cfg) {
  var data = fxCacheGet_('fx_callsx');
  if (!data || data.unit !== cfg.unit || data.days !== cfg.days) {
    var debts = null, inv = null;
    try { debts = getDebtsSnap(); } catch (e1) { debts = { ok: false, error: e1.message }; }
    try { inv = getInventorySnap(); } catch (e2) { inv = { ok: false, error: e2.message }; }
    var pos = null, fixed = null;
    /* من نسخة الحساب 4، getDebtsData نفسها بتاخد رصيد البرنامج — منطبّقش مرتين */
    if (debts && debts.ok && debts.pos_check) fixed = { check: debts.pos_check };
    else { try { pos = callsxPosDebts_(); } catch (e4) { pos = { error: String(e4.message || e4) }; } }
    if (!fixed && debts && debts.ok && pos && pos.owed) {
      fixed = callsxPosApply_(debts.debtors || [], pos);
      fixed.check.rows = pos.rows; fixed.check.tables = pos.tables;
      if (fixed.check.applied) debts = { ok: true, debtors: fixed.debtors };
    }
    data = { unit: cfg.unit, days: cfg.days, at: Date.now(), debts: callsxDebts_(debts), stock: callsxStock_(inv, cfg) };
    if (data.debts.ok) data.debts.pos = fixed ? fixed.check : { applied: false, error: (pos && pos.error) || 'no backup' };
    if (data.debts.ok || data.stock.ok) fxCachePut_('fx_callsx', data, 300);
  }
  return data;
}
function callsxReport_() {
  var rep = fxCacheGet_('fx_callsrep');
  if (!rep) { rep = callsReport_(); if (rep && rep.ok) fxCachePut_('fx_callsrep', rep, 180); }
  return rep;
}
function callsxDayFmt_(t) { return Utilities.formatDate(new Date(t), 'Africa/Cairo', 'yyyy-MM-dd'); }

/* ═══ الأكشن: callsExtras&code=…&by=… ═══ */
function callsExtras_(p) {
  var bad = callsxCheck_(p.code); if (bad) return bad;
  var data = callsxData_(callsxCfg_()), mine = null;
  try {
    mine = callsxMine_(p.by, callsGet_().calls, callsxReport_(), Date.now(), cairoDay_(0), callsxDayFmt_);
    mine.target = callsTarget_();
  } catch (e3) { mine = { error: e3.message }; }
  return { ok: true, at: data.at, debts: data.debts, stock: data.stock, mine: mine };
}

/* ⚡ نسخة للـ Worker (Cloudflare): نفس الداتا + «أدائي» لكل موظف سجّل مكالمات في آخر 30 يوم + بصمة الكود.
   الـ Worker بيحسب بصمة الكود اللي جاي من الصفحة ويقارنها، ولو مش مطابقة بيسأل هنا (وهنا حد المحاولات الغلط). */
function callsxFeed_() {
  var cfg = callsxCfg_(), data = callsxData_(cfg), now = Date.now(), today = cairoDay_(0);
  var calls = callsGet_().calls, rep = callsxReport_(), target = callsTarget_(), names = {}, mineBy = {};
  Object.keys(calls).forEach(function (k) { var v = calls[k]; if (v && v.by && v.at >= now - 30 * 86400000) names[v.by] = 1; });
  Object.keys(names).slice(0, 40).forEach(function (n) {
    var m = callsxMine_(n, calls, rep, now, today, callsxDayFmt_); m.target = target; mineBy[n] = m;
  });
  return { codeHash: PropertiesService.getScriptProperties().getProperty(CALLSX_CODE_PROP_) || '', target: target,
           at: data.at, debts: data.debts, stock: data.stock, mineBy: mineBy };
}

/* 🔗 أرقام العميل الواحد (2026-12-31): البرنامج ممكن يغيّر موبايل العميل (عميلة رقمها القديم
   آخر زيارة عليه 30 سبتمبر، وبتشتري برقمها الجديد كل كام يوم)، وصفحة المتابعة بتعد زيارات كل رقم
   لوحده، فالعميل يبان إنه «بطّل ييجي». من فواتير البرنامج (salesinvoices + الأرشيف) بنعرف كل رقم
   اتباع عليه لنفس customerid، والرقم الأساسي = آخر رقم اشترى بيه. بيتحسب مرة لكل نسخة احتياطية
   (من buildSnapshot) وبيتحفظ في الكاش؛ صفحة المتابعة بتقرا الكاش بس. */
function callsxPhoneLinks_() {
  var cache = CacheService.getScriptCache(), it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), newest = null;
  while (it.hasNext()) { var f = it.next(); if (/_temp\.zip$/i.test(f.getName())) continue; if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
  if (!newest) return { error: 'no backup' };
  var sig = newest.getId() + '|' + newest.getLastUpdated().getTime();
  try { var hit = JSON.parse(cache.get('callsx_links2') || 'null'); if (hit && hit.sig === sig) return hit; } catch (e0) {}
  var blob = newest.getBlob(); blob.setContentType('application/zip');
  var sql = '';
  Utilities.unzip(blob).forEach(function (e) { if (!sql && /\.sql$/i.test(e.getName())) sql = e.getDataAsString('UTF-8'); });
  if (!sql) return { error: 'no sql' };
  var by = {}, rows = 0;
  ['salesinvoices', 'salesinvoicesarchive'].forEach(function (tab) {
    var cols = sqlColumns_(sql, tab), ci = cols.indexOf('customerid'), pi = cols.indexOf('customerphone'), ti = cols.indexOf('time');
    if (ci === -1 || pi === -1) return;
    sqlTableRows_(sql, tab).rows.forEach(function (x) {
      var v = sqlVals_(x), cid = String(v[ci] || '').trim(); if (!cid || cid === '0') return;
      var ph = String(v[pi] || '').replace(/\D/g, ''); if (ph.length < 10) return; ph = ph.slice(-10);
      var t = ti === -1 ? '' : String(v[ti] || ''); rows++;
      var g = by[cid] || (by[cid] = {}); if (!g[ph] || t > g[ph]) g[ph] = t;
    });
  });
  /* أسماء العملاء من البرنامج نفسه (رقم ← اسم): عشان نعرف لو نفس الشخص اتسجل بحسابين برقمين */
  var pnames = {};
  try {
    var rxT = /CREATE TABLE\s+(?:IF NOT EXISTS\s+)?[`"]?(\w+)[`"]?/gi, mT;
    while ((mT = rxT.exec(sql))) {
      if (!/cust|client/i.test(mT[1])) continue;
      var cc = sqlColumns_(sql, mT[1]), ni = -1, pi2 = -1;
      cc.forEach(function (c, i) { if (ni === -1 && /^(name|customername|clientname|cname|fullname|arname)$/i.test(c)) ni = i; if (pi2 === -1 && /phone|mobile|tel/i.test(c)) pi2 = i; });
      if (ni === -1 || pi2 === -1) continue;
      sqlTableRows_(sql, mT[1]).rows.forEach(function (x) {
        var v = sqlVals_(x), ph = String(v[pi2] || '').replace(/\D/g, ''); if (ph.length < 10) return;
        var nm = callsxNorm_(v[ni]); if (nm.split(' ').length >= 2) pnames[ph.slice(-10)] = nm;
      });
    }
  } catch (eN) {}
  sql = null;
  try { var pj = JSON.stringify({ sig: sig, names: pnames }); if (pj.length < 99000) cache.put('callsx_pnames', pj, 21600); } catch (eP) {}
  var links = {}, groups = 0;
  Object.keys(by).forEach(function (cid) {
    var phs = Object.keys(by[cid]); if (phs.length < 2) return;
    phs.sort(function (a, b) { return by[cid][a] < by[cid][b] ? 1 : -1; });
    groups++;
    phs.forEach(function (ph) { links[ph] = phs[0]; });
  });
  /* رقم واحد على أكتر من customerid (عيلة على موبايل واحد) = منربطش بيه حاجة */
  var owners = {};
  Object.keys(by).forEach(function (cid) { Object.keys(by[cid]).forEach(function (ph) { (owners[ph] = owners[ph] || {})[cid] = 1; }); });
  Object.keys(links).forEach(function (ph) { if (Object.keys(owners[ph]).length > 1 || Object.keys(owners[links[ph]] || {}).length > 1) delete links[ph]; });
  var out = { sig: sig, rows: rows, groups: groups, links: links, names: Object.keys(pnames).length };
  try { cache.put('callsx_links2', JSON.stringify(out), 21600); } catch (e1) {}
  return out;
}
function callsxLinksCached_() { try { var h = JSON.parse(CacheService.getScriptCache().get('callsx_links2') || 'null'); return (h && h.links) || null; } catch (e) { return null; } }
/* بيدمج زيارات الأرقام اللي بتاعة نفس العميل تحت آخر رقم اشترى بيه */
function callsxMergeVisits_(cur, links) {
  if (!links) return { customers: cur, merged: 0 };
  var out = {}, merged = 0;
  Object.keys(cur).forEach(function (ph) {
    var k = String(ph).replace(/\D/g, '').slice(-10), main = links[k] || k, a = cur[ph];
    var key = main === k ? ph : ('0' + main);
    var o = out[key];
    if (!o) { out[key] = { v: a.v, n: a.n, s: a.s, l: a.l }; if (main !== k) out[key].from = [k]; return; }
    merged++;
    o.v += a.v; o.n += a.n; o.s += a.s; if (a.l > o.l) o.l = a.l;
    if (main !== k) (o.from = o.from || []).push(k);
  });
  /* لو الرقم الأساسي اتكتب بصيغة تانية في مكان تاني، نجمعهم */
  var byK = {};
  Object.keys(out).forEach(function (ph) { var k = String(ph).replace(/\D/g, '').slice(-10); if (byK[k] && byK[k] !== ph) { var a = out[ph], o = out[byK[k]]; o.v += a.v; o.n += a.n; o.s += a.s; if (a.l > o.l) o.l = a.l; delete out[ph]; merged++; } else byK[k] = ph; });
  return { customers: out, merged: merged };
}

function callsxPosNamesCached_() { try { var h = JSON.parse(CacheService.getScriptCache().get('callsx_pnames') || 'null'); return (h && h.names) || {}; } catch (e) { return {}; } }
/* 👯 نفس الشخص بحسابين (2026-12-31): عميلة اتسجلت في البرنامج بحساب جديد برقم جديد، فرقمها القديم ظهر
   في «بطّلوا ييجوا» وهي بتشتري كل كام يوم. لو الاسم (كلمتين على الأقل، بعد توحيد الحروف) مطابق لرقم تاني
   اشترى من أقل من minDays يوم، منعرضش القديم كغايب. */
function callsxSameNameActive_(rows, visits, nameOf, minDays, todayN) {
  var active = {};
  Object.keys(visits).forEach(function (ph) {
    var k = String(ph).replace(/\D/g, '').slice(-10), a = visits[ph], nm = nameOf(k);
    if (!nm || !a.l || todayN - dayNum_(a.l) >= minDays) return;
    (active[nm] = active[nm] || []).push(k);
  });
  var hidden = 0, out = rows.filter(function (r) {
    if (r.t !== 2) return true;
    var k = String(r.p).replace(/\D/g, '').slice(-10), nm = nameOf(k);
    if (!nm || !active[nm] || active[nm].indexOf(k) !== -1) return true;
    hidden++; return false;
  });
  return { rows: out, hidden: hidden };
}
