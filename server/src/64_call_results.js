// ==== MODULE 64_call_results: نتايج مكالمات المتابعة (calls.html) بتتشارك بين الموظفين ====
// الشيت بيخزن مفتاح مشفّر للعميل (مش رقمه) + النتيجة + الملاحظة. من غير كلمة سر بقرار د. أحمد.
var CALLS_SHEET = 'نتايج المتابعة';
var CALL_STATUSES_ = { done: 1, noanswer: 1, later: 1, wrong: 1, blocked: 1 };
/* نتيجة المكالمة بعد «اتكلمنا» */
var CALL_OUTCOMES_ = { back: 1, order: 1, upset: 1, noneed: 1 };
var CALLS_COLS_ = ['المفتاح', 'الحالة', 'ملاحظة', 'الوقت', 'الموظف', 'محاولات', 'الميعاد', 'نتيجة المكالمة', 'واتساب'];
var CALLS_HOLD_MS_ = 5 * 60000;
/* هدف المكالمات اليومي لكل موظف (Script Property CALLS_DAILY_TARGET، الافتراضي 30) */
function callsTarget_() {
  var t = 30;
  try { t = Number(PropertiesService.getScriptProperties().getProperty('CALLS_DAILY_TARGET')) || 30; } catch (e) {}
  return Math.max(1, Math.min(200, Math.round(t)));
}   /* العميل محجوز للموظف اللي فاتحه 5 دقايق */

function callsSheet_() {
  var sh = getOrCreateSheet_(CALLS_SHEET, CALLS_COLS_);
  if (sh.getLastColumn() < CALLS_COLS_.length) {
    callsBackupOnce_(sh);
    sh.getRange(1, 1, 1, CALLS_COLS_.length).setValues([CALLS_COLS_]);
  }
  return sh;
}

/* نسخة احتياطية مرة واحدة قبل إضافة الأعمدة الجديدة (القديم مابيتعدّلش) */
function callsBackupOnce_(sh) {
  try {
    var props = PropertiesService.getScriptProperties();
    if (props.getProperty('CALLS_BACKUP_V2')) return;
    var name = CALLS_SHEET + ' — نسخة قبل التحديث';
    var ss = sh.getParent();
    if (!ss.getSheetByName(name)) sh.copyTo(ss).setName(name);
    props.setProperty('CALLS_BACKUP_V2', String(Date.now()));
  } catch (e) {}
}

function callsHolds_() {
  var out = {}, now = Date.now();
  try {
    var h = JSON.parse(CacheService.getScriptCache().get('calls_holds') || '{}');
    Object.keys(h).forEach(function (k) { if (h[k] && h[k].until > now) out[k] = h[k]; });
  } catch (e) {}
  return out;
}

function callsGet_() {
  var sh = callsSheet_(), n = sh.getLastRow(), out = {};
  if (n >= 2) {
    sh.getRange(2, 1, n - 1, CALLS_COLS_.length).getValues().forEach(function (r) {
      if (!r[0] || !r[1]) return;
      var v = { status: String(r[1]), note: String(r[2] || ''), at: Number(r[3]) || 0, by: String(r[4] || '') };
      if (Number(r[5])) v.n = Number(r[5]);
      if (Number(r[6])) v.due = Number(r[6]);
      if (r[7]) v.out = String(r[7]);
      if (Number(r[8])) v.wa = Number(r[8]);
      out[String(r[0])] = v;
    });
  }
  return { ok: true, calls: out, holds: callsHolds_(), target: callsTarget_() };
}

/* بيانات النتيجة بعد التنضيف: نفس الشكل في السيرفر والـ Worker والصفحة */
function callsClean_(p) {
  var status = String(p.status || '');
  var n = Math.floor(Number(p.n) || 0), due = Math.floor(Number(p.due) || 0), out = String(p.out || '');
  if (status !== 'noanswer' || n < 1 || n > 20) n = '';
  if (status !== 'later' || due < Date.now() - 86400000 || due > Date.now() + 90 * 86400000) due = '';
  if (status !== 'done' || !CALL_OUTCOMES_[out]) out = '';
  var wa = Math.floor(Number(p.wa) || 0);
  if (status !== 'noanswer' || wa < Date.now() - 90 * 86400000 || wa > Date.now() + 86400000) wa = '';
  return { status: status, note: String(p.note || '').slice(0, 500), by: String(p.by || '').trim().slice(0, 40), n: n, due: due, out: out, wa: wa };
}

function callsSet_(p) {
  var key = String(p.key || '');
  if (!/^[0-9a-f]{16,64}$/.test(key)) return { ok: false, error: 'مفتاح غلط' };
  var c = callsClean_(p);
  if (c.status && !CALL_STATUSES_[c.status]) return { ok: false, error: 'حالة غلط' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = callsSheet_(), n = sh.getLastRow(), row = 0;
    if (n >= 2) {
      var keys = sh.getRange(2, 1, n - 1, 1).getValues();
      for (var i = 0; i < keys.length; i++) if (String(keys[i][0]) === key) { row = i + 2; break; }
    }
    callsHoldSet_(key, '');   /* النتيجة اتسجلت: الحجز خلص */
    if (!c.status) { if (row) sh.deleteRow(row); return { ok: true }; }
    var vals = [[key, c.status, c.note, Date.now(), c.by, c.n, c.due, c.out, c.wa]];
    if (row) sh.getRange(row, 1, 1, CALLS_COLS_.length).setValues(vals); else sh.appendRow(vals[0]);
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* حجز عميل لموظف (by فاضي = فك الحجز). بيتخزن في الكاش بس، مش في الشيت */
function callsHoldSet_(key, by) {
  var cache = CacheService.getScriptCache(), h = {};
  try { h = JSON.parse(cache.get('calls_holds') || '{}'); } catch (e) {}
  var now = Date.now();
  Object.keys(h).forEach(function (k) { if (!h[k] || h[k].until <= now) delete h[k]; });
  if (by) h[key] = { by: by, until: now + CALLS_HOLD_MS_ }; else if (h[key]) delete h[key]; else return;
  cache.put('calls_holds', JSON.stringify(h), 21600);
}
function callsHold_(p) {
  var key = String(p.key || ''), by = String(p.by || '').trim().slice(0, 40);
  if (!/^[0-9a-f]{16,64}$/.test(key)) return { ok: false, error: 'مفتاح غلط' };
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, error: 'مشغول' };
  try { callsHoldSet_(key, by); return { ok: true, holds: callsHolds_() }; } finally { lock.releaseLock(); }
}

/* ═══ قايمة المتابعة الحية: العملاء بيدخلوا ويخرجوا لوحدهم من المبيعات ═══
   الشرايح 2/3/4 من "زيارات يومية" (كل 5 دقايق). المزمن (1) من أصناف آخر 120 يوم، بيتحسب بالليل. */
var CALLS_CFG_ = {
  lapsed: { minDays: 30, minVisits: 2, vipSpend: 5000 },          /* باقي الغايبين: غاب 30 يوم+ وزار مرتين+ ، و VIP لو صرف 5000+ */
  chronic: { windowDays: 120, minBuys: 3, gapMin: 24, gapMax: 36, overdueMin: 5, maxSince: 150 }
};
/* مريض مزمن حسب نوع الدوا: اشترى دوا من القايمة دي في يومين مختلفين على الأقل.
   القاعدة القديمة (نفس الصنف 3 مرات بفرق 24-36 يوم) كانت بتفوّت اللي بيشتري كل
   شهرين أو بيغيّر الماركة أو بياخد شريط، فكانوا بيظهروا «غايبين». */
var CHRONIC_MED_WORDS_ = [
  /* سكر */ 'جلوكوفاج', 'سيدوفاج', 'ميتفورمين', 'اماريل', 'دياميكرون', 'جانوفيا', 'جانوميت', 'جالفس', 'فيلداجلوس',
  'جارديانس', 'فورسيجا', 'سوجارلو', 'ترايجارد', 'توجيو', 'ديابنور', 'انسولين', 'لانتوس', 'نوفوميكس', 'ميكستارد',
  'هيومالوج', 'انسولتارد', 'نوفورابيد', 'ليفمير', 'هيوميولين',
  /* ضغط وقلب ودهون */ 'كونكور', 'نورفاسك', 'اموديب', 'تريتاس', 'كابوتين', 'ديوفان', 'اتاكاند', 'بيسوكارد', 'سيلوكين',
  'نيبيلت', 'ادالات', 'ايزوبتين', 'اكسفورج', 'كونفيتور', 'ليبتور', 'اتور', 'كريستور', 'روزوفاستاتين', 'اسبرين بروتيكت',
  'اسبوسيد', 'بلافيكس', 'ريفاروسبير', 'اكسارتيلو', 'زاريلتو', 'لازيكس', 'الدكتون', 'ديجوكسين', 'كاردورا', 'تينورمين',
  'لوسارتان', 'كوزار', 'بلوبريس', 'مايكارديس', 'تويتا',
  /* غدة وأعصاب ونقرس */ 'التروكسين', 'يوثيروكس', 'ثيروكسين', 'كاربيمازول', 'ديباكوت', 'ديباكين', 'تيجريتول', 'كيبرا',
  'لاميكتال', 'الوبيرينول', 'زيلوريك', 'كولشيسين'
];
var CHRONIC_MED_CYCLE_ = 30;   /* العلبة الشهرية: متأخر لو عدّى 30 يوم + overdueMin من آخر شراء */
function chronicNorm_(s) {
  return String(s || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
}
var CHRONIC_MED_NORM_ = CHRONIC_MED_WORDS_.map(chronicNorm_);
function isChronicMed_(name) {
  var n = chronicNorm_(name);
  for (var i = 0; i < CHRONIC_MED_NORM_.length; i++) if (n.indexOf(CHRONIC_MED_NORM_[i]) !== -1) return true;
  return false;
}
var ITEMS_SHEET = 'أصناف يومية';
var CHRONIC_SHEET = 'مزمن متأخر';

function last10_(p) { var s = String(p || '').replace(/\D/g, ''); return s.slice(-10); }
function cairoDay_(offset) { return Utilities.formatDate(new Date(Date.now() - offset * 86400000), 'Africa/Cairo', 'yyyy-MM-dd'); }
function dayNum_(iso) { var a = iso.split('-'); return Math.round(Date.UTC(+a[0], +a[1] - 1, +a[2]) / 86400000); }

/* أصناف يوم واحد: { رقم: [أصناف] } لفواتير البيع اللي عليها رقم */
function itemsDay_(folder, dateStr) {
  var files = folder.getFilesByName('sales' + dateStr + '.txt');
  if (!files.hasNext()) return {};
  var content = files.next().getBlob().getDataAsString('UTF-8');
  if (!content) return {};
  var out = {}, rx = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
  while ((m = rx.exec(content)) !== null) {
    var tuples = extractTuples('(' + m[1] + ')');
    for (var t = 0; t < tuples.length; t++) {
      try {
        var v = parseValues(tuples[t]);
        if (!v || v.length < 50) continue;
        if ((v[2] ? v[2].trim() : '') !== 'sale') continue;
        var ph = canonicalEgyptPhone_(v[45]);
        if (!ph || ph.length < 10) continue;
        var nm = String(v[6] ? v[6].trim() : (v[5] ? v[5].trim() : '')).toUpperCase().replace(/\s+/g, ' ');
        if (!nm) continue;
        var k = last10_(ph);
        if (!out[k]) out[k] = [];
        if (out[k].indexOf(nm) === -1) out[k].push(nm);
      } catch (e) { continue; }
    }
  }
  return out;
}

function capJson_(map) {
  var s = JSON.stringify(map);
  if (s.length <= 48000) return s;
  var ks = Object.keys(map), o = {};
  for (var i = 0; i < ks.length; i++) { o[ks[i]] = map[ks[i]]; if (JSON.stringify(o).length > 47000) { delete o[ks[i]]; break; } }
  return JSON.stringify(o);
}

/* بيتشغّل بتريجر كل 30 دقيقة: يكمّل الأيام الناقصة، وبعدين يحسب المزمن مرة في اليوم */
function callsChronicRefresh() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    var t0 = Date.now(), cfg = CALLS_CFG_.chronic;
    var folder = DriveApp.getFolderById(SALES_FOLDER);
    var sh = getOrCreateSheet_(ITEMS_SHEET, ['التاريخ', 'أصناف']);
    sh.getRange('A:A').setNumberFormat('@');
    var stored = {};
    if (sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
        var d = String(r[0]).substring(0, 10);
        try { stored[d] = JSON.parse(r[1] || '{}'); } catch (e) { stored[d] = null; }
      });
    }
    var add = [], missing = 0;
    for (var i = cfg.windowDays; i >= 1; i--) {
      var d = cairoDay_(i);
      if (stored[d]) continue;
      if (Date.now() - t0 > 270000) { missing++; continue; }
      var map = {};
      try { map = itemsDay_(folder, d); } catch (e2) { missing++; continue; }
      add.push([d, capJson_(map)]); stored[d] = map;
    }
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 2).setValues(add);
    if (missing) return;
    var out = getOrCreateSheet_(CHRONIC_SHEET, ['التاريخ', 'JSON']);
    var today = cairoDay_(0);
    if (out.getLastRow() >= 2 && String(out.getRange(2, 1).getDisplayValue()).substring(0, 10) === today) return;
    var res = callsComputeChronic_(stored);
    out.getRange(2, 1, 1, 2).setNumberFormat('@').setValues([[today, capJson_(res)]]);
  } finally { lock.releaseLock(); }
}

function callsComputeChronic_(stored) {
  var cfg = CALLS_CFG_.chronic, todayN = dayNum_(cairoDay_(0)), per = {};
  Object.keys(stored).forEach(function (d) {
    var map = stored[d]; if (!map) return;
    var n = dayNum_(d);
    Object.keys(map).forEach(function (ph) {
      var pm = per[ph] || (per[ph] = {});
      map[ph].forEach(function (it) { (pm[it] || (pm[it] = [])).push(n); });
    });
  });
  var out = {};
  Object.keys(per).forEach(function (ph) {
    var meds = [], lastAny = 0;
    Object.keys(per[ph]).forEach(function (it) {
      var ds = per[ph][it].sort(function (a, b) { return a - b; });
      if (ds.length < cfg.minBuys) return;
      var gaps = [];
      for (var i = 1; i < ds.length; i++) gaps.push(ds[i] - ds[i - 1]);
      var sg = gaps.slice().sort(function (a, b) { return a - b; }), med = sg[Math.floor(sg.length / 2)];
      var good = gaps.filter(function (g) { return g >= 20 && g <= 40; }).length;
      if (med < cfg.gapMin || med > cfg.gapMax || good < Math.max(2, Math.ceil(gaps.length * 0.6))) return;
      var last = ds[ds.length - 1], since = todayN - last, over = since - med;
      if (over < cfg.overdueMin || since > cfg.maxSince) return;
      meds.push([it, over]); if (last > lastAny) lastAny = last;
    });
    if (!meds.length) {
      /* حسب نوع الدوا: أدوية مزمنة في يومين مختلفين على الأقل، وآخر شراء ليها عدّى عليه الشهر */
      var cDays = {}, cLast = {};
      Object.keys(per[ph]).forEach(function (it) {
        if (!isChronicMed_(it)) return;
        per[ph][it].forEach(function (n) { cDays[n] = 1; if (!cLast[it] || n > cLast[it]) cLast[it] = n; });
      });
      if (Object.keys(cDays).length >= 2) {
        var lastC = Math.max.apply(null, Object.keys(cDays).map(Number)), sinceC = todayN - lastC, overC = sinceC - CHRONIC_MED_CYCLE_;
        if (overC >= cfg.overdueMin && sinceC <= cfg.maxSince) {
          Object.keys(cLast).forEach(function (it) { if (cLast[it] === lastC) meds.push([it, overC]); });
          lastAny = lastC;
        }
      }
    }
    if (meds.length) {
      meds.sort(function (a, b) { return b[1] - a[1]; });
      out[ph] = { m: meds.slice(0, 3), x: lastAny };   /* x = رقم يوم آخر شراء */
    }
  });
  return out;
}

function callsChronic_() {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(CHRONIC_SHEET);
    if (!sh || sh.getLastRow() < 2) return {};
    return JSON.parse(sh.getRange(2, 2).getValue() || '{}');
  } catch (e) { return {}; }
}

/* ═══ مواعيد المزمن (chronic.html): كل عملاء الدوا المزمن وميعاد صرفهم الجاي، مش المتأخرين بس ═══
   نفس قواعد «مزمن متأخر» بالظبط، من غير شرط التأخير:
   أ) صنف اتشرى 3 مرات+ في آخر 120 يوم وفرق الشراء المعتاد (الوسيط) 24–36 يوم → الجاي = آخر شراء + الوسيط.
   ب) غير كده: دوا من قايمة الأدوية المزمنة اتشرى في يومين مختلفين+ → الجاي = آخر شراء دوا مزمن + 30 يوم.
   ميعاد العميل = أقرب ميعاد من أدويته. بيرجع { ok, today, list:[{n,p,l,due,k,m:[[صنف, آخر شراء, ميعاده]]}] } */
function dayIso_(n) { return new Date(n * 86400000).toISOString().substring(0, 10); }
function chronicDueCompute_(stored, todayN) {
  var cfg = CALLS_CFG_.chronic, per = {};
  Object.keys(stored).forEach(function (d) {
    var map = stored[d]; if (!map) return;
    var n = dayNum_(d);
    Object.keys(map).forEach(function (ph) {
      var pm = per[ph] || (per[ph] = {});
      (map[ph] || []).forEach(function (it) { var a = pm[it] || (pm[it] = []); if (a.indexOf(n) === -1) a.push(n); });
    });
  });
  var out = {};
  Object.keys(per).forEach(function (ph) {
    var meds = [];
    Object.keys(per[ph]).forEach(function (it) {
      var ds = per[ph][it].sort(function (a, b) { return a - b; });
      if (ds.length < cfg.minBuys) return;
      var gaps = [];
      for (var i = 1; i < ds.length; i++) gaps.push(ds[i] - ds[i - 1]);
      var sg = gaps.slice().sort(function (a, b) { return a - b; }), med = sg[Math.floor(sg.length / 2)];
      var good = gaps.filter(function (g) { return g >= 20 && g <= 40; }).length;
      if (med < cfg.gapMin || med > cfg.gapMax || good < Math.max(2, Math.ceil(gaps.length * 0.6))) return;
      var last = ds[ds.length - 1];
      if (todayN - last > cfg.maxSince) return;
      meds.push([it, last, last + med]);
    });
    var rule = 'a';
    if (!meds.length) {
      rule = 'b';
      var cDays = {}, cLast = {};
      Object.keys(per[ph]).forEach(function (it) {
        if (!isChronicMed_(it)) return;
        per[ph][it].forEach(function (n) { cDays[n] = 1; if (!cLast[it] || n > cLast[it]) cLast[it] = n; });
      });
      if (Object.keys(cDays).length >= 2) {
        var lastC = Math.max.apply(null, Object.keys(cDays).map(Number));
        if (todayN - lastC <= cfg.maxSince) {
          Object.keys(cLast).forEach(function (it) { meds.push([it, cLast[it], lastC + CHRONIC_MED_CYCLE_]); });
        }
      }
    }
    if (!meds.length) return;
    meds.sort(function (a, b) { return b[1] - a[1] || a[2] - b[2]; });   /* الأحدث شراءً الأول */
    var due = rule === 'a' ? Math.min.apply(null, meds.map(function (m) { return m[2]; })) : meds[0][2];
    var last = Math.max.apply(null, meds.map(function (m) { return m[1]; }));
    out[ph] = { l: last, due: due, k: rule, m: meds.slice(0, 4) };
  });
  return out;
}
function chronicDue_() {
  var hit = fxCacheGet_('fx_chrdue'); if (hit) return hit;
  var stored = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(ITEMS_SHEET);
    if (!sh || sh.getLastRow() < 2) return { ok: false, error: 'بيانات الأصناف لسه بتتجمع' };
    var from = cairoDay_(CALLS_CFG_.chronic.windowDays);
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
      var d = String(r[0]).substring(0, 10);
      if (d < from || stored[d]) return;
      try { stored[d] = JSON.parse(r[1] || '{}'); } catch (e) {}
    });
  } catch (e) { return { ok: false, error: 'تعذر قراءة الأصناف' }; }
  var todayIso = cairoDay_(0), todayN = dayNum_(todayIso);
  /* النهارده لسه مش في الشيت: نضيف مبيعات النهارده عشان اللي صرف النهارده يتحدّث على طول */
  try { if (!stored[todayIso]) stored[todayIso] = itemsDay_(DriveApp.getFolderById(SALES_FOLDER), todayIso); } catch (e) {}
  var names = {}, blocked = {};
  try {
    getCustomers().forEach(function (c) {
      var k = last10_(c.phone); names[k] = c.name || '';
      if (c.is_blocked) blocked[k] = 1;
    });
  } catch (e) {}
  var res = chronicDueCompute_(stored, todayN), list = [];
  Object.keys(res).forEach(function (k) {
    if (k.length !== 10 || blocked[k]) return;
    var r = res[k];
    list.push({ n: names[k] || '', p: '0' + k, l: dayIso_(r.l), due: dayIso_(r.due), k: r.k,
                m: r.m.map(function (m) { return [m[0], dayIso_(m[1]), dayIso_(m[2])]; }) });
  });
  list.sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
  var out = { ok: true, at: Date.now(), today: todayIso, days: Object.keys(stored).length, list: list };
  fxCachePut_('fx_chrdue', out, 900);
  return out;
}

/* القايمة كلها (متخزنة 5 دقايق) */
function callsList_() {
  var hit = fxCacheGet_('fx_calllist'); if (hit) return hit;
  var vis = callsVisits_();   /* الأيام اللي فاتت محسوبة مرة في اليوم + مبيعات النهاردة بس */
  if (!vis || !vis.ok) return { ok: false, error: (vis && vis.error) || 'تعذر قراءة الزيارات' };
  var names = {}, blocked = {};
  try {
    getCustomers().forEach(function (c) {
      var k = last10_(c.phone); names[k] = c.name || '';
      if (c.is_blocked) blocked[k] = 1;
    });
  } catch (e) {}
  var top = callsTopItems_();
  var chronic = callsChronic_(), C = CALLS_CFG_, todayN = dayNum_(cairoDay_(0)), rows = [], rest = [], evMap = {};
  eventRows_().forEach(function (r) {
    var k = last10_(r[2]); if (k.length !== 10) return;
    var reg = String(r[0]).substring(0, 10);
    evMap[k] = { n: r[1], p: '0' + k, t: 3, l: reg, reg: reg, d: todayN - dayNum_(reg), v: 0, s: 0, m: [], o: [], c: 2, b: 0,
                 g: String(r[3] || ''), x: String(r[4] || '') };
  });
  Object.keys(vis.customers).forEach(function (ph) {
    var a = vis.customers[ph], k = last10_(ph);
    if (k.length < 10 || blocked[k] || !a.l) return;
    var d = todayN - dayNum_(a.l);
    var row = { n: names[k] || '', p: '0' + k, l: a.l, d: d, v: a.v, s: a.s, m: [], o: top[k] || [], c: 2, b: 0, vip: a.s >= C.lapsed.vipSpend ? 1 : 0 };
    var ch = chronic[k];
    if (ch && dayNum_(a.l) <= ch.x) {                       /* لسه ماشتراش بعد آخر مرة */
      row.t = 1; row.c = 1; row.m = ch.m; rows.push(row); delete evMap[k]; return;
    }
    if (evMap[k]) { evMap[k].v = a.v; evMap[k].s = a.s; evMap[k].vip = row.vip; if (a.l > evMap[k].reg) evMap[k].bought = 1; return; }
    if (d >= C.lapsed.minDays && a.v >= C.lapsed.minVisits) { row.t = 2; rest.push(row); }
  });
  Object.keys(evMap).forEach(function (k) { if (top[k] && !evMap[k].o.length) evMap[k].o = top[k]; });
  var evList = [];
  Object.keys(evMap).forEach(function (k) { var e = evMap[k]; if (!e.bought && !blocked[k]) { delete e.bought; delete e.reg; evList.push(e); } });
  evList.sort(function (x, y) { return y.d - x.d; });
  rest.sort(function (x, y) { return y.s - x.s; });
  rows.sort(function (x, y) { return y.m[0][1] - x.m[0][1]; });
  rows = rows.concat(evList, rest);
  var out = { ok: true, at: Date.now(), partial: !!vis.missingDays, list: rows };
  fxCachePut_('fx_calllist', out, 300);
  return out;
}

/* زيارات آخر 365 يوم للمتابعة: الأيام اللي فاتت بتتجمع مرة واحدة في اليوم (كاش 6 ساعات)،
   وكل 5 دقايق بنقرا ملف مبيعات النهاردة بس بدل ما نعيد حساب سنة كاملة */
function callsVisits_() {
  var today = cairoDay_(0), pk = 'fx_cvpast_' + today, past = fxCacheGet_(pk);
  if (!past) {
    var full = getCustomerVisits(365);          /* بيكمّل الأيام الناقصة في شيت الزيارات */
    if (!full || !full.ok || full.missingDays) return full;
    var from = cairoDay_(364), days = {}, agg = {};
    var sh = getOrCreateSheet_(VISITS_SHEET, ['التاريخ', 'زيارات']);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
      var d = String(r[0]).substring(0, 10);
      if (d < from || d >= today) return;
      try { days[d] = JSON.parse(r[1] || '{}'); } catch (e) {}
    });
    Object.keys(days).forEach(function (d) {
      var map = days[d];
      Object.keys(map).forEach(function (ph) {
        var a = agg[ph] || (agg[ph] = { v: 0, n: 0, s: 0, l: '' });
        a.v++; a.n += map[ph][0]; a.s += map[ph][1];
        if (d > a.l) a.l = d;
      });
    });
    past = agg;
    fxCachePut_(pk, past, 21600);
  }
  var cur = {}, tmap = {};
  Object.keys(past).forEach(function (ph) { cur[ph] = past[ph]; });
  try { tmap = visitDay_(DriveApp.getFolderById(SALES_FOLDER), today); } catch (e) {}
  Object.keys(tmap).forEach(function (ph) {
    var a = past[ph] || { v: 0, n: 0, s: 0, l: '' };
    cur[ph] = { v: a.v + 1, n: a.n + tmap[ph][0], s: a.s + tmap[ph][1], l: today };
  });
  Object.keys(cur).forEach(function (ph) { if (cur[ph].s % 1) cur[ph] = { v: cur[ph].v, n: cur[ph].n, s: Math.round(cur[ph].s), l: cur[ph].l }; });
  return { ok: true, customers: cur, missingDays: 0 };
}

/* أكتر 3 أصناف اشتراها كل عميل في آخر 120 يوم (من شيت «أصناف يومية»). بيتحسب مرة في اليوم */
function callsTopItems_() {
  var today = cairoDay_(0), ck = 'fx_calltop_' + today, hit = fxCacheGet_(ck);
  if (hit) return hit;
  var cnt = {}, out = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(ITEMS_SHEET);
    if (!sh || sh.getLastRow() < 2) return {};
    var seen = {};
    sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
      var d = String(r[0]).substring(0, 10);
      if (seen[d]) return; seen[d] = 1;
      var map; try { map = JSON.parse(r[1] || '{}'); } catch (e) { return; }
      Object.keys(map).forEach(function (ph) {
        var c = cnt[ph] || (cnt[ph] = {});
        (map[ph] || []).forEach(function (it) { c[it] = (c[it] || 0) + 1; });
      });
    });
  } catch (e) { return {}; }
  Object.keys(cnt).forEach(function (ph) {
    out[ph] = Object.keys(cnt[ph]).sort(function (a, b) { return cnt[ph][b] - cnt[ph][a]; }).slice(0, 3);
  });
  fxCachePut_(ck, out, 21600);
  return out;
}

/* مفتاح كل رقم في الزيارات (عشان نعرف مين رجع اشترى بعد المكالمة). متخزن 6 ساعات */
function callsKeyMap_(phones) {
  var cached = fxCacheGet_('fx_callkeys') || {}, changed = false, out = {};
  phones.forEach(function (ph) {
    var k = last10_(ph); if (k.length !== 10) return;
    var h = cached[k];
    if (!h) { h = cached[k] = callsKey_(k); changed = true; }
    out[h] = k;
  });
  if (changed) fxCachePut_('fx_callkeys', cached, 21600);
  return out;
}

/* مفتاح العميل في شيت النتايج = أول 16 بايت هيكس (32 حرف) من SHA-256 (آخر 10 أرقام) — نفس حساب الصفحة */
function callsKey_(p) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'calls|' + last10_(p), Utilities.Charset.UTF_8), h = '';
  for (var i = 0; i < 16; i++) h += ('0' + ((b[i] + 256) % 256).toString(16)).slice(-2);
  return h;
}

/* تقرير المتابعة للداشبورد */
var CALL_OUT_LABEL_ = { back: 'هيرجع يشتري', order: 'طلب أوردر', upset: 'زعلان من حاجة', noneed: 'مش محتاج دلوقتي' };
function callsReport_() {
  var L = callsList_();
  if (!L || !L.ok) return { ok: false, error: (L && L.error) || 'تعذر قراءة القايمة' };
  var byKey = {}, tiers = { 1: 0, 2: 0, 3: 0 };
  L.list.forEach(function (r) { byKey[callsKey_(r.p)] = r; tiers[r.t] = (tiers[r.t] || 0) + 1; });
  /* آخر زيارة لكل عميل (حتى اللي رجع وخرج من القايمة) */
  var vis = callsVisits_(), lastBy = {}, keyPh = {};
  if (vis && vis.ok) {
    var phs = Object.keys(vis.customers);
    keyPh = callsKeyMap_(phs);
    phs.forEach(function (ph) { lastBy[last10_(ph)] = vis.customers[ph].l; });
  }
  var res = callsGet_().calls, today = cairoDay_(0), from30 = Date.now() - 30 * 86400000,
      Z = function () { return { done: 0, noanswer: 0, later: 0, wrong: 0, blocked: 0 }; },
      cnt = Z(), td = Z(), recent = [], open = 0, staff = {}, outs = { back: 0, order: 0, upset: 0, noneed: 0, none: 0 },
      conv = { done: 0, back: 0 }, staff30 = {}, wa = 0;
  Object.keys(res).forEach(function (k) {
    var v = res[k], r = byKey[k];
    if (cnt[v.status] === undefined) return;
    cnt[v.status]++;
    var day = v.at ? Utilities.formatDate(new Date(v.at), 'Africa/Cairo', 'yyyy-MM-dd') : '';
    var who = v.by || 'بدون اسم';
    if (day === today) {
      td[v.status]++;
      staff[who] = staff[who] || { name: who, n: 0, done: 0, noanswer: 0 };
      staff[who].n++; if (v.status === 'done') staff[who].done++; if (v.status === 'noanswer') staff[who].noanswer++;
    }
    if (v.wa && v.wa >= from30) wa++;
    var ph = keyPh[k] || (r ? last10_(r.p) : ''), back = 0;
    if (v.status === 'done' && v.at >= from30) {
      outs[CALL_OUT_LABEL_[v.out] ? v.out : 'none']++;
      back = ph && lastBy[ph] && lastBy[ph] > day ? 1 : 0;   /* اشترى في يوم بعد يوم المكالمة */
      conv.done++; conv.back += back;
      var s30 = staff30[who] || (staff30[who] = { name: who, done: 0, back: 0 });
      s30.done++; s30.back += back;
    }
    recent.push({ n: r ? r.n : '', p: r ? r.p : (ph ? '0' + ph : ''), t: r ? r.t : 0, status: v.status, note: v.note, at: v.at, by: v.by,
                  out: r ? 0 : 1, res: v.out || '', tries: v.n || 0, back: back });
  });
  recent.sort(function (a, b) { return b.at - a.at; });
  L.list.forEach(function (r) { if (!res[callsKey_(r.p)]) open++; });
  var staffList = Object.keys(staff).map(function (k) { return staff[k]; }).sort(function (a, b) { return b.n - a.n; });
  var staff30List = Object.keys(staff30).map(function (k) { return staff30[k]; }).sort(function (a, b) { return b.done - a.done; });
  return { ok: true, total: L.list.length, tiers: tiers, left: open, all: cnt, today: td, staff: staffList, recent: recent.slice(0, 40),
           target: callsTarget_(), outcomes30: outs, conv30: conv, staff30: staff30List, wa30: wa, visitsOk: !!(vis && vis.ok) };
}

/* 📨 ملخص المكالمات اليومي على تليجرام (تريجر الساعة 10 بالليل) */
function callsDailySummary() {
  var r = callsReport_();
  if (!r || !r.ok) return;
  var t = r.today, all = t.done + t.noanswer + t.later + t.wrong + t.blocked;
  var today = cairoDay_(0);
  var lines = ['📞 ملخص مكالمات المتابعة — ' + today,
    'اتعمل النهاردة: ' + all + ' مكالمة',
    '✅ اتكلمنا ' + t.done + ' · 📵 مردش ' + t.noanswer + ' · 🕒 موعد تاني ' + t.later + ' · ❌ رقم غلط ' + t.wrong + (t.blocked ? ' · 🚫 حظر ' + t.blocked : ''),
    'لسه محتاجين مكالمة: ' + r.left + ' من ' + r.total];
  if (r.staff.length) lines.push('', '👩‍⚕️ حسب الموظفة (الهدف ' + r.target + '):', r.staff.map(function (s) { return '• ' + s.name + ': ' + s.n + ' (اتكلمنا ' + s.done + ')'; }).join('\n'));
  var c = r.conv30, o = r.outcomes30;
  if (c && c.done) lines.push('', '📈 آخر 30 يوم: اتكلمنا مع ' + c.done + ' عميل، رجع اشترى بعد المكالمة ' + c.back + ' (' + Math.round(c.back / c.done * 100) + '%)',
    'هيرجع ' + o.back + ' · طلب أوردر ' + o.order + ' · زعلان ' + o.upset + ' · مش محتاج ' + o.noneed + (o.none ? ' · من غير نتيجة ' + o.none : ''));
  var notes = r.recent.filter(function (x) {
    return x.note && x.at && Utilities.formatDate(new Date(x.at), 'Africa/Cairo', 'yyyy-MM-dd') === today;
  }).slice(0, 10);
  if (notes.length) lines.push('', '📝 ملاحظات النهاردة:', notes.map(function (x) { return '• ' + (x.n || x.p || 'عميل') + ': ' + x.note; }).join('\n'));
  if (!all) lines.push('', '⚠️ محدش عمل أي مكالمة النهاردة.');
  sendTelegramStaff(lines.join('\n'), PERSONAL_CHAT);
}

/* ═══ ايفنت المعاشات: الممرض بيسجل الاسم والرقم + اختيار سريع، وبيدخلوا قايمة المكالمات كشريحة 3 ═══ */
var EVENT_SHEET = 'ايفنت المعاشات';
var EVENT_TAGS_ = { 'ضغط': 1, 'سكر': 1, 'القراية عالية': 1, 'طبيعي': 1, 'عايز توصيل': 1 };
function eventSheet_() {
  var sh = getOrCreateSheet_(EVENT_SHEET, ['الوقت', 'الاسم', 'الرقم', 'اختيارات', 'ملاحظة']);
  sh.getRange('C:C').setNumberFormat('@');
  return sh;
}
function eventAdd_(p) {
  var name = String(p.name || '').trim().slice(0, 80);
  var k = last10_(p.phone);
  if (!name) return { ok: false, error: 'اكتب الاسم' };
  if (k.length !== 10 || k.charAt(0) !== '1') return { ok: false, error: 'الرقم غلط — لازم 11 رقم يبدأ بـ 01' };
  var tags = String(p.tags || '').split(',').map(function (s) { return s.trim(); })
    .filter(function (s) { return EVENT_TAGS_[s]; }).join('، ');
  var note = String(p.note || '').trim().slice(0, 300);
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = eventSheet_(), n = sh.getLastRow(), row = 0, now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
    if (n >= 2) {
      var ph = sh.getRange(2, 3, n - 1, 1).getDisplayValues();
      for (var i = 0; i < ph.length; i++) if (last10_(ph[i][0]) === k) { row = i + 2; break; }
    }
    var vals = [now, name, '0' + k, tags, note];
    if (row) sh.getRange(row, 1, 1, 5).setValues([vals]); else sh.appendRow(vals);
    fxClearCache_('fx_calllist');
    return { ok: true, updated: !!row, total: row ? n - 1 : n };
  } finally { lock.releaseLock(); }
}
function eventRows_() {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(EVENT_SHEET);
    if (!sh || sh.getLastRow() < 2) return [];
    return sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues();
  } catch (e) { return []; }
}
