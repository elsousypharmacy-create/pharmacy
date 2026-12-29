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
function callsxPosApply_(debtors, pos) {
  var owed = pos.owed || {}, asOf = String(pos.asOf || ''), diff = [], same = [], clean = 0, match = 0, changed = 0, before = 0, after = 0, out = [];
  debtors.forEach(function (c) {
    var ph = callsxPhone_(c && c.phone), last = String((c && c.lastActivity) || '').slice(0, 19);
    if (!c || !ph || !(ph in owed) || !asOf || last > asOf) { out.push(c); return; }
    var pv = Math.round(owed[ph] * 100) / 100, fv = Number(c.net) || 0;
    clean++;
    if (Math.abs(pv - fv) <= 1) { match++; if (same.length < 12) same.push({ p: ph, v: fv, run: (pos.run && pos.run[ph]) || null }); out.push(c); return; }
    changed++; before += fv; after += pv;
    diff.push({ p: ph, file: fv, pos: pv, run: (pos.run && pos.run[ph]) || null, last: last.slice(0, 10) });
    var n = {}; Object.keys(c).forEach(function (k) { n[k] = c[k]; }); n.net = pv; n.posFixed = true; out.push(n);
  });
  /* عميل في ملفات الديون ومالوش أي سطر في جدول البرنامج = البرنامج مش شايل عليه حاجة */
  var gone = 0;
  out = out.map(function (c) {
    var ph = callsxPhone_(c && c.phone), last = String((c && c.lastActivity) || '').slice(0, 19);
    if (!c || c.posFixed || !ph || (ph in owed) || !pos.complete || !asOf || last > asOf || !(Number(c.net) > 0.5)) return c;
    gone++; changed++; before += Number(c.net) || 0;
    diff.push({ p: ph, file: Number(c.net) || 0, pos: 0, run: null, last: last.slice(0, 10), gone: 1 });
    var n = {}; Object.keys(c).forEach(function (k) { n[k] = c[k]; }); n.net = 0; n.posFixed = true; return n;
  });
  var ok = clean >= 10 && match / clean >= 0.7;
  var inFile = {}; debtors.forEach(function (c) { var ph = callsxPhone_(c && c.phone); if (ph) inFile[ph] = 1; });
  var posOnlyL = Object.keys(owed).filter(function (k) { return owed[k] > 0.5 && !inFile[k]; }).map(function (k) { return { p: k, pos: owed[k], run: (pos.run && pos.run[k]) || null }; });
  var posOnly = posOnlyL.length;
  return { debtors: ok ? out : debtors,
           check: { applied: ok, asOf: asOf, clean: clean, match: match, changed: changed, gone: gone,
                    before: Math.round(before), after: Math.round(after), posOnly: posOnly,
                    diff: diff.slice(0, 40), posOnlyList: posOnlyL.slice(0, 20), same: same } };
}
function callsxPosDebts_() {
  var cache = CacheService.getScriptCache(), it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), newest = null;
  while (it.hasNext()) { var f = it.next(); if (/_temp\.zip$/i.test(f.getName())) continue; if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
  if (!newest) return { error: 'no backup' };
  var sig = newest.getId() + '|' + newest.getLastUpdated().getTime();
  try { var hit = JSON.parse(cache.get('callsx_posdebts5') || 'null'); if (hit && hit.sig === sig) return hit; } catch (e0) {}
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
  var unpaid = {}, last = {}, asOf = '', nRows = 0, bad = '', run = {}, cidPh = {};
  function seen_(ph, t, after, kind) { var cur = last[ph]; if (!cur || t > cur.t || (t === cur.t && kind === 'pay')) last[ph] = { t: t, b: after, k: kind }; }
  tabs.forEach(function (tab) {
  var cols = sqlColumns_(sql, tab), r = sqlTableRows_(sql, tab);
  var ix = {}; cols.forEach(function (c, i) { ix[c] = i; });
  if (!('debit' in ix) || !('customerphone' in ix) || !('paid' in ix) || !('ispaid' in ix) || !('previousbalance' in ix)) { if (tab === 'debits') bad = 'debits table changed'; return; }
  nRows += r.rows.length;
  r.rows.forEach(function (x) {
    var v = sqlVals_(x), ph = callsxPhone_(v[ix.customerphone]);
    var t = String(v[ix.time] || ''); if (t > asOf) asOf = t;
    var le = 'lastedit' in ix ? String(v[ix.lastedit] || '') : ''; if (le > asOf) asOf = le;
    if (!ph) return;
    var debit = parseFloat(v[ix.debit]) || 0;
    unpaid[ph] = (unpaid[ph] || 0) + (String(v[ix.ispaid]) === '1' ? 0 : debit - (parseFloat(v[ix.paid]) || 0));
    if ('customerid' in ix && v[ix.customerid]) cidPh[String(v[ix.customerid])] = ph;
    seen_(ph, t, (parseFloat(v[ix.previousbalance]) || 0) + debit, 'debit');
  });
  });
  if (bad) return { error: bad };
  var ec = sqlColumns_(sql, 'expenses'), er = sqlTableRows_(sql, 'expenses'), ex = {};
  ec.forEach(function (c, i) { ex[c] = i; });
  if (!('customerid' in ex) || !('value' in ex) || !('type' in ex) || !('time' in ex) || !('previousbalance' in ex)) return { error: 'expenses table changed' };
  /* سطور السداد الواحد: نفس العميل ونفس previousbalance وفي خلال دقيقتين */
  var groups = {};
  er.rows.forEach(function (x) {
    var v = sqlVals_(x); if (String(v[ex.type]) !== 'debits' || ('deleted' in ex && String(v[ex.deleted]) === '1')) return;
    var ph = cidPh[String(v[ex.customerid])]; if (!ph) return;
    var t = String(v[ex.time] || ''); if (t > asOf) asOf = t;
    var prev = parseFloat(v[ex.previousbalance]) || 0, key = ph + '|' + prev.toFixed(2);
    var list = groups[key] || (groups[key] = []), g = null;
    list.forEach(function (q) { if (!g && Math.abs(callsxSec_(q.t1) - callsxSec_(t)) <= 120) g = q; });
    if (!g) { g = { ph: ph, prev: prev, t1: t, t: t, sum: 0, total: null }; list.push(g); }
    if (t > g.t) g.t = t;
    g.sum += parseFloat(v[ex.value]) || 0;
    var m = 'details' in ex ? /المدفوع\s*\(\s*(-?[\d.]+)\s*\)/.exec(String(v[ex.details] || '')) : null;
    if (m && g.total === null) g.total = parseFloat(m[1]);
  });
  Object.keys(groups).forEach(function (k) { groups[k].forEach(function (g) {
    var paidAmt = (g.total !== null && g.total >= g.sum - 0.01) ? g.total : g.sum;
    seen_(g.ph, g.t, g.prev - paidAmt, 'pay');
  }); });
  sql = null;
  var owed = {};
  Object.keys(last).forEach(function (ph) {
    owed[ph] = Math.max(0, Math.round(last[ph].b * 100) / 100);
    run[ph] = { lt: last[ph].t, k: last[ph].k, b: Math.round(last[ph].b * 100) / 100, u: Math.max(0, Math.round((unpaid[ph] || 0) * 100) / 100) };
  });
  var out = { sig: sig, asOf: asOf.slice(0, 19), rows: nRows, tables: tabs, complete: nRows > 0, owed: owed, run: run, how: 'last-event' };
  try { cache.put('callsx_posdebts5', JSON.stringify(out), 21600); } catch (e1) {}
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

