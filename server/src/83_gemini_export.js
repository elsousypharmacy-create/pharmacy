// ==== MODULE 83_gemini_export: نسخة مقروءة من الداشبورد وفارما كليك لمساعد Gemini ====
/* ═══════════════════════════════════════════════════════════════════
   🤖 ملفات المساعد (Gemini)
   Gemini بيقرا جوجل درايف بس، ومش بيعرف يدخل الداشبورد (PIN + جافاسكربت).
   فالسيرفر بيكتب كل حاجة في شيتات عادية مقروءة جوه فولدر واحد:
     • «الداشبورد لـ Gemini»: كل أقسام الداشبورد + فواتير النهارده + التاريخ يومي/شهري
     • «فواتير الصيدلية — yyyy-MM»: ملف لكل شهر فيه كل فاتورة وكل صنف،
       المرتجعات، المشتريات، الديون/التحصيل، المصروفات، وملخص الأصناف والموظفين.
   التريجر كل ساعة. الأيام القديمة بتتملي على دفعات (وقت محدود في كل تشغيلة
   عشان حصة جوجل اليومية للتريجرز). الملفات خاصة بحساب الصيدلية — مش متشاركة.
   ═══════════════════════════════════════════════════════════════════ */

var GEM_FOLDER_NAME = 'مساعد الصيدلية — Gemini';
var GEM_MAIN_NAME = 'الداشبورد لـ Gemini';
var GEM_MONTH_PREFIX = 'فواتير الصيدلية — ';
var GEM_BACKFILL_SEC = 100;          // أقصى وقت لملي الأيام القديمة في التشغيلة الواحدة
var GEM_RUN_SEC = 240;               // أقصى وقت للتشغيلة كلها
var GEM_MAX_BACK_DAYS = 800;         // أبعد يوم نرجعله (سنتين وشوية)
var GEM_PAY_ = { '1': 'كاش', '2': 'آجل', '3': 'فيزا' };
var GEM_CELL_MAX = 45000;
var GEM_VER = '2';                    // لو اتغيّر: الأيام المتسجّلة بتتمسح وتتملي من الأول (تصليح بيانات قديمة)

var GEM_HEAD_INV = ['التاريخ', 'الوقت', 'رقم الفاتورة', 'العميل', 'التليفون', 'الموظف', 'عدد الأصناف',
  'إجمالي قبل الخصم', 'الخصم', 'المدفوع', 'الدفع 1', 'مبلغ 1', 'الدفع 2', 'مبلغ 2', 'الباقي (آجل)',
  'التكلفة', 'الربح', 'توصيل', 'الطيار', 'رسوم التوصيل', 'ملاحظة'];
var GEM_HEAD_LINE = ['التاريخ', 'الوقت', 'رقم الفاتورة', 'العميل', 'التليفون', 'الموظف', 'الصنف', 'الاسم الإنجليزي',
  'الباركود', 'الكمية', 'سعر الوحدة', 'السعر قبل العرض', 'إجمالي الصنف', 'التكلفة', 'الربح', 'الصلاحية'];
var GEM_HEAD_RET = ['التاريخ', 'الوقت', 'رقم المرتجع', 'فاتورة البيع الأصلية', 'العميل', 'التليفون', 'الموظف',
  'الصنف', 'الكمية', 'سعر الوحدة', 'إجمالي الصنف', 'المبلغ المرتجع للفاتورة', 'الربح المخصوم'];
var GEM_HEAD_PUR = ['التاريخ', 'الوقت', 'فاتورة الشراء', 'رقم فاتورة المورد', 'المورد', 'الصنف', 'الاسم الإنجليزي',
  'الكمية المستلمة', 'بونص', 'المرتجع', 'سعر الجمهور', 'سعر الشراء', 'الخصم %', 'إجمالي الصنف (شراء)',
  'الصلاحية', 'ميعاد الدفع', 'اتدفعت؟', 'محفوظة؟', 'الموظف', 'ملاحظة'];
var GEM_HEAD_DEBT = ['التاريخ', 'الوقت', 'العميل', 'التليفون', 'النوع', 'المبلغ', 'الرصيد قبل', 'الرصيد بعد', 'الموظف'];
var GEM_HEAD_EXP = ['التاريخ', 'الوقت', 'النوع', 'المصروف', 'التفاصيل', 'القيمة', 'الشركة', 'الموظف', 'إيراد؟'];
var GEM_HEAD_DAY = ['التاريخ', 'عدد الفواتير', 'المبيعات', 'المرتجعات', 'الصافي', 'الربح', 'الخصومات',
  'كاش', 'آجل', 'فيزا', 'تحصيل ديون', 'دين جديد', 'المشتريات', 'المصروفات', 'عدد المرتجعات', 'عملاء بأرقام', 'أصناف مباعة'];

/* ───────── أدوات عامة ───────── */
function gemNow_() { return Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'); }
function gemDay_(offset) { return Utilities.formatDate(new Date(Date.now() - (offset || 0) * 86400000), 'Africa/Cairo', 'yyyy-MM-dd'); }
function gemNum_(x) { var n = parseFloat(String(x == null ? '' : x).replace(/,/g, '')); return isFinite(n) ? Math.round(n * 100) / 100 : 0; }
function gemTxt_(x) {
  var s = String(x == null ? '' : x).replace(/&#(\d+);/g, function (m, c) { return String.fromCharCode(+c); }).trim();
  if (s.charAt(0) === '=') s = ' ' + s;                         // الشيت ميفهمهاش معادلة
  return s.length > GEM_CELL_MAX ? s.slice(0, GEM_CELL_MAX) : s;
}
function gemEmp_(uid) { var u = String(uid || '').trim(); if (!u) return ''; try { return resolveEmpName(normalizeEmpId(u)); } catch (e) { return u; } }
function gemPay_(w) { var k = String(w || '').trim() || '1'; return GEM_PAY_[k] || ('طريقة ' + k); }

/* قراءة جمل INSERT بأسماء الأعمدة اللي في الملف نفسه (أدق من أرقام الأعمدة) */
function gemSqlRows_(content) {
  var out = [];
  if (!content || content.length < 20) return out;
  var rx = /INSERT\s+(?:IGNORE\s+)?INTO\s+`?(\w+)`?\s*\(([^)]*)\)\s*VALUES\s*/gi, m;
  while ((m = rx.exec(content)) !== null) {
    var table = m[1], cols = m[2].split(',').map(function (c) { return c.replace(/[`\s]/g, ''); });
    var start = rx.lastIndex, next = content.indexOf('INSERT ', start);
    var block = content.substring(start, next === -1 ? content.length : next);
    var semi = block.lastIndexOf(');'); if (semi !== -1) block = block.substring(0, semi + 1);
    var tuples = extractTuples(block);
    for (var t = 0; t < tuples.length; t++) {
      var v; try { v = parseValues(tuples[t]); } catch (e) { continue; }
      if (!v || v.length < 3) continue;
      var o = { _t: table, _v: v };
      for (var i = 0; i < cols.length && i < v.length; i++) o[cols[i]] = v[i];
      out.push(o);
    }
  }
  return out;
}

function gemReadDay_(folder, name) {
  try {
    var it = folder.getFilesByName(name);
    if (!it.hasNext()) return '';
    return it.next().getBlob().getDataAsString('UTF-8') || '';
  } catch (e) { return ''; }
}

/* أسماء الموردين من النسخة الاحتياطية — مرة في اليوم بالكتير */
function gemCompanies_() {
  var P = PropertiesService.getScriptProperties();
  var raw = P.getProperty('GEM_COMPANIES'), at = parseInt(P.getProperty('GEM_COMPANIES_AT') || '0', 10);
  var map = {}; try { map = JSON.parse(raw || '{}'); } catch (e) { map = {}; }
  if (raw && Date.now() - at < 24 * 3600000) return map;
  P.setProperty('GEM_COMPANIES_AT', String(Date.now()));       // حتى لو فشلت منحاولش تاني قبل يوم
  try {
    var it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), newest = null;
    while (it.hasNext()) { var f = it.next(); if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
    if (!newest) return map;
    var blob = newest.getBlob(); blob.setContentType('application/zip');
    var sql = '';
    Utilities.unzip(blob).forEach(function (e) { if (!sql && /\.sql$/i.test(e.getName())) sql = e.getDataAsString('UTF-8'); });
    if (!sql) return map;
    var cols = sqlColumns_(sql, 'companies'), rows = sqlTableRows_(sql, 'companies').rows, fresh = {};
    sql = null;
    rows.forEach(function (x) {
      var v = sqlVals_(x), o = {}; cols.forEach(function (c, i) { o[c] = v[i]; });
      if (o.id) fresh[o.id] = String(o.namear || o.name || o.nameen || '').trim();
    });
    if (Object.keys(fresh).length) {
      var s = JSON.stringify(fresh);
      if (s.length < 8500) { P.setProperty('GEM_COMPANIES', s); map = fresh; }
      else { try { CacheService.getScriptCache().put('gem_companies', s, 21600); } catch (e2) {} map = fresh; }
    }
  } catch (e3) { Logger.log('gemCompanies_: ' + e3.message); }
  return map;
}
function gemCompaniesCached_() {
  var c = null; try { c = CacheService.getScriptCache().get('gem_companies'); } catch (e) {}
  if (c) { try { return JSON.parse(c); } catch (e2) {} }
  return gemCompanies_();
}

/* ───────── تحليل يوم كامل من ملفات فارما كليك ───────── */
function gemParseDay_(folder, dateStr, companies) {
  var R = { date: dateStr, inv: [], lines: [], ret: [], pur: [], debt: [], has: false };

  /* المبيعات + المرتجعات (نفس الجدول salesinvoices) */
  var salesRows = gemSqlRows_(gemReadDay_(folder, 'sales' + dateStr + '.txt'))
    .concat(gemSqlRows_(gemReadDay_(folder, 'Returnsales' + dateStr + '.txt')));
  var seenLine = {}, invs = {}, invOrder = [], retInv = {};
  salesRows.forEach(function (o) {
    if (o._t !== 'salesinvoices') return;
    var type = String(o.invoicetype || '').trim();
    if (type !== 'sale' && type !== 'return') return;
    var lk = type + '_' + (o.id || (o.salesinvid + '_' + o.drugid + '_' + o.qty));
    if (seenLine[lk]) return; seenLine[lk] = 1;
    var ts = String(o.time || ''), d = ts.slice(0, 10) || dateStr, tm = ts.slice(11, 16);
    var emp = gemEmp_(o.userid), name = gemTxt_(o.namear || o.nameen), en = gemTxt_(o.nameen);
    var cust = gemTxt_(o.customername), ph = gemTxt_(o.customerphone);
    var qty = gemNum_(o.qty), price = gemNum_(o.price), tot = gemNum_(o.totprice) || Math.round(qty * price * 100) / 100;
    var cost = gemNum_(o.totnetcoast), ben = gemNum_(o.totbenefit);
    var paidInv = invoicePaid_(o.netpaid, o.paid1, o.paid2);
    if (type === 'sale') {
      R.lines.push([d, tm, gemTxt_(o.salesinvid), cust, ph, emp, name, en, gemTxt_(o.code), qty, price,
        gemNum_(o.beforeofferprice), tot, cost, ben, gemTxt_(o.expire)]);
      var k = String(o.salesinvid);
      if (!invs[k]) {
        invs[k] = { d: d, tm: tm, id: k, cust: cust, ph: ph, emp: emp, n: 0, gross: 0, disc: gemNum_(o.discount),
          paid: paidInv, w1: gemPay_(o.cashway1), p1: gemNum_(o.paid1), w2: gemNum_(o.paid2) ? gemPay_(o.cashway2) : '',
          p2: gemNum_(o.paid2), remain: gemNum_(o.remain), cost: 0, ben: 0,
          del: String(o.isdelivery) === '1' ? 'نعم' : '', pilot: gemTxt_(o.pilotname), dch: gemNum_(o.deliverycharge),
          note: gemTxt_(o.comment) };
        invOrder.push(k);
      }
      var I = invs[k]; I.n++; I.gross += tot; I.cost += cost; I.ben += ben;
    } else {
      var rk = String(o.salesinvid);
      R.ret.push([d, tm, rk, gemTxt_(o.returnsaledid), cust, ph, emp, name, qty, price, tot,
        retInv[rk] ? '' : paidInv, ben]);
      retInv[rk] = 1;
    }
  });
  invOrder.forEach(function (k) {
    var I = invs[k];
    R.inv.push([I.d, I.tm, I.id, I.cust, I.ph, I.emp, I.n, Math.round(I.gross * 100) / 100, I.disc, I.paid,
      I.w1, I.p1, I.w2, I.p2, I.remain, Math.round(I.cost * 100) / 100, Math.round(I.ben * 100) / 100,
      I.del, I.pilot, I.dch, I.note]);
  });

  /* المشتريات */
  var purRows = gemSqlRows_(gemReadDay_(folder, 'purchasing' + dateStr + '.txt')), seenP = {}, purList = [];
  purRows.forEach(function (o) { if (o._t === 'purchasing') { if (!seenP[o.id]) purList.push(o.id); seenP[o.id] = o; } });
  purList.forEach(function (id) {
    var o = seenP[id];
    var ts = String(o.recievedtime || o.time || o.pushtime || ''), d = ts.slice(0, 10) || dateStr;
    var qty = gemNum_(o.recievedqty || o.requestqty), cost = gemNum_(o.finalnetprice);
    R.pur.push([d, ts.slice(11, 16), gemTxt_(o.invoiceid), gemTxt_(o.hardinvoiceno), companies[o.companyid] || ('مورد ' + o.companyid),
      gemTxt_(o.namear || o.nameen), gemTxt_(o.nameen), qty, gemNum_(o.bonus), gemNum_(o.returnedqty), gemNum_(o.price), cost,
      gemNum_(o.finaldiscount || o.discount), Math.round(qty * cost * 100) / 100, gemTxt_(o.recievedexpire),
      gemTxt_(o.timetopaymanual), String(o.ispayed) === '1' ? 'نعم' : 'لا', String(o.issaved) === '1' ? 'نعم' : 'لا',
      gemEmp_(o.userid), gemTxt_(o.comment)]);
  });

  /* الديون: سطور دين جديد (جدول) + نقاط «قبل/بعد» (تحصيل) */
  var dc = gemReadDay_(folder, 'debits' + dateStr + '.txt');
  if (dc) {
    gemSqlRows_(dc).forEach(function (o) {
      var v = o._v; if (!v || v.length < 9) return;
      var ts = String(v[5] || ''), amt = gemNum_(v[8]), prev = v.length > 15 ? gemNum_(v[15]) : '';
      R.debt.push([ts.slice(0, 10) || dateStr, ts.slice(11, 16), gemTxt_(v[3]), gemTxt_(v[4]), 'دين جديد', amt,
        prev, prev === '' ? '' : Math.round((prev + amt) * 100) / 100, gemEmp_(v[7])]);
    });
    var cp = /([^\n(]{2,40})\s*\(([0-9+]{5,})\)\s*[\r\n]+\s*إجمالى الديون قبل\s*(-?[\d.]+)\s*[\r\n]+\s*إجمالى الديون بعد\s*(-?[\d.]+)/g, m;
    while ((m = cp.exec(dc)) !== null) {
      var before = gemNum_(m[3]), after = gemNum_(m[4]), diff = Math.round((before - after) * 100) / 100;
      R.debt.push([dateStr, '', gemTxt_(m[1]), gemTxt_(m[2]), diff > 0 ? 'تحصيل' : (diff < 0 ? 'زيادة دين' : 'بدون تغيير'),
        Math.abs(diff), before, after, '']);
    }
  }
  R.has = !!(R.inv.length || R.ret.length || R.pur.length || R.debt.length);
  return R;
}

/* ملخص يوم (صف في تاب «يومي») */
function gemDaySummary_(R, expRows) {
  var s = { n: R.inv.length, gross: 0, ret: 0, ben: 0, disc: 0, cash: 0, credit: 0, card: 0, coll: 0, newDebt: 0, pur: 0, exp: 0, phones: {}, items: 0 };
  R.inv.forEach(function (r) {
    s.gross += r[9]; s.disc += r[8]; s.ben += r[16];
    [[r[10], r[11]], [r[12], r[13]]].forEach(function (p) {
      if (!p[1]) return;
      if (p[0] === 'كاش') s.cash += p[1]; else if (p[0] === 'آجل') s.credit += p[1]; else if (p[0] === 'فيزا') s.card += p[1];
    });
    if (String(r[4]).length > 5) s.phones[r[4]] = 1;
  });
  R.lines.forEach(function (r) { s.items += r[9]; });
  R.ret.forEach(function (r) { if (r[11] !== '') s.ret += r[11]; s.ben -= r[12]; });
  R.debt.forEach(function (r) { if (r[4] === 'تحصيل') s.coll += r[5]; else if (r[4] === 'دين جديد') s.newDebt += r[5]; });
  R.pur.forEach(function (r) { if (r[17] === 'نعم') s.pur += r[13]; });
  (expRows || []).forEach(function (r) { if (r[8] !== 'نعم') s.exp += r[5]; });
  var rd = function (x) { return Math.round(x); };
  return [R.date, s.n, rd(s.gross), rd(s.ret), rd(s.gross - s.ret), rd(s.ben), rd(s.disc), rd(s.cash), rd(s.credit), rd(s.card),
    rd(s.coll), rd(s.newDebt), rd(s.pur), rd(s.exp), R.ret.length ? Object.keys(R.ret.reduce(function (a, r) { a[r[2]] = 1; return a; }, {})).length : 0,
    Object.keys(s.phones).length, Math.round(s.items)];
}

/* مصروفات يوم من «أرشيف المصروفات» (اللي السيرفر بيملاه أصلاً) */
function gemExpensesByDay_() {
  var by = {};
  try {
    var all = allExpenses_();                                        // بيرجّع { ok, items: [...] }
    ((all && all.items) || (Array.isArray(all) ? all : [])).forEach(function (e) {
      if (!e || !e.date) return;
      (by[e.date] = by[e.date] || []).push([e.date, gemTxt_(e.time), gemTxt_(e.category), gemTxt_(e.name), gemTxt_(e.detail),
        gemNum_(e.amount), gemTxt_(e.company), gemTxt_(e.staff), e.isIncome ? 'نعم' : '']);
    });
  } catch (err) { Logger.log('gemExpensesByDay_: ' + err.message); }
  return by;
}

/* ───────── الملفات والفولدر ───────── */
/* فولدر «excel files» هو اللي متشارك مع إيميل Gemini — ملفات المساعد بتتحط جواه فتاخد نفس المشاركة.
   لو اتغيّر: Script Property اسمها GEM_PARENT فيها ID الفولدر. */
var GEM_PARENT_ID = '1Ifr6p_Zz1i94vzK19HdtpbPQpQSM1VrH';   // excel_files على حساب الصيدلية (فيه logs وملفات النظام)
var GEM_PARENT_NAMES = ['excel_files', 'excel files', 'Excel files', 'Excel Files', 'EXCEL FILES', 'excel file', 'Excel file'];
function gemParent_() {
  var P = PropertiesService.getScriptProperties(), pid = P.getProperty('GEM_PARENT') || GEM_PARENT_ID;
  if (pid) { try { var p = DriveApp.getFolderById(pid); if (!p.isTrashed()) return p; } catch (e) {} }
  for (var i = 0; i < GEM_PARENT_NAMES.length; i++) {
    var it = DriveApp.getFoldersByName(GEM_PARENT_NAMES[i]);
    while (it.hasNext()) {
      var f = it.next();
      if (!f.isTrashed()) { P.setProperty('GEM_PARENT', f.getId()); return f; }
    }
  }
  return null;
}
function gemFolder_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('GEM_FOLDER'), parent = gemParent_(), fo = null;
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) fo = f; } catch (e) {} }
  if (!fo) { fo = parent ? parent.createFolder(GEM_FOLDER_NAME) : DriveApp.createFolder(GEM_FOLDER_NAME); P.setProperty('GEM_FOLDER', fo.getId()); }
  /* لو الفولدر اتعمل قبل كده بره «excel files» ننقله جواه */
  if (parent) {
    try { var ps = fo.getParents(), inside = false; while (ps.hasNext()) if (ps.next().getId() === parent.getId()) inside = true;
      if (!inside) fo.moveTo(parent); } catch (e2) { Logger.log('gem parent move: ' + e2.message); }
  }
  return fo;
}
function gemFiles_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('GEM_FILES') || '{}'); } catch (e) { return {}; } }
function gemSpreadsheet_(key, title) {
  var P = PropertiesService.getScriptProperties(), files = gemFiles_();
  if (files[key]) {
    try { var f = DriveApp.getFileById(files[key]); if (!f.isTrashed()) return SpreadsheetApp.openById(files[key]); } catch (e) {}
  }
  var ss = SpreadsheetApp.create(title);
  try { DriveApp.getFileById(ss.getId()).moveTo(gemFolder_()); } catch (e2) { Logger.log('gem move: ' + e2.message); }
  try { ss.setSpreadsheetLocale('ar_EG'); ss.setSpreadsheetTimeZone('Africa/Cairo'); } catch (e3) {}
  files = gemFiles_(); files[key] = ss.getId();
  P.setProperty('GEM_FILES', JSON.stringify(files));
  return ss;
}
function gemTab_(ss, name, headers) {
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    if (headers) { sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold'); sh.setFrozenRows(1); }
    sh.setRightToLeft(true);
    var def = ss.getSheetByName('Sheet1') || ss.getSheetByName('ورقة1');
    if (def && ss.getSheets().length > 1) { try { ss.deleteSheet(def); } catch (e) {} }
  }
  return sh;
}
function gemAppend_(sh, rows) {
  if (!rows || !rows.length) return;
  var w = rows[0].length, start = sh.getLastRow() + 1;
  if (sh.getMaxRows() < start + rows.length - 1) sh.insertRowsAfter(sh.getMaxRows(), start + rows.length - 1 - sh.getMaxRows() + 100);
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  sh.getRange(start, 1, rows.length, w).setNumberFormat('@').setValues(rows.map(function (r) {
    return r.map(function (c) { return typeof c === 'number' ? String(c) : c; });
  }));
}
/* تاب بيتكتب من الأول كل مرة */
function gemWriteTab_(ss, name, rows, note) {
  var sh = gemTab_(ss, name, null);
  sh.clearContents();
  var all = [];
  all.push(['آخر تحديث: ' + gemNow_() + (note ? ' — ' + note : '')]);
  (rows || []).forEach(function (r) { all.push(r); });
  var w = all.reduce(function (m, r) { return Math.max(m, r.length); }, 1);
  all = all.map(function (r) {
    var o = r.map(function (c) { return c == null ? '' : (typeof c === 'string' ? gemTxt_(c) : String(c)); });
    while (o.length < w) o.push('');
    return o;
  });
  if (sh.getMaxRows() < all.length) sh.insertRowsAfter(sh.getMaxRows(), all.length - sh.getMaxRows() + 50);
  if (sh.getMaxColumns() < w) sh.insertColumnsAfter(sh.getMaxColumns(), w - sh.getMaxColumns());
  sh.getRange(1, 1, all.length, w).setNumberFormat('@').setValues(all);   // نص: التليفونات متفقدش الصفر
  sh.getRange(1, 1).setFontWeight('bold');
}

/* أي نتيجة JSON من الداشبورد → جداول مقروءة (عنوان + أعمدة) */
function gemFlatten_(obj) {
  var rows = [], scal = [];
  function isScalar(x) { return x == null || typeof x !== 'object'; }
  function cell(x) {
    if (isScalar(x)) return x == null ? '' : x;
    var s = JSON.stringify(x); return s.length > 2000 ? s.slice(0, 2000) + '…' : s;
  }
  function walk(o, path, depth) {
    if (Array.isArray(o)) {
      if (!o.length) { scal.push([path, '(فاضي)']); return; }
      if (o.every(isScalar)) { scal.push([path, o.join('، ')]); return; }
      var keys = [], seen = {};
      o.forEach(function (it) {
        if (it && typeof it === 'object' && !Array.isArray(it)) Object.keys(it).forEach(function (k) { if (!seen[k]) { seen[k] = 1; keys.push(k); } });
      });
      rows.push([]); rows.push(['▼ ' + path + ' (' + o.length + ')']);
      if (!keys.length) { o.forEach(function (it) { rows.push([].concat(it).map(cell)); }); return; }
      rows.push(keys);
      o.forEach(function (it) { rows.push(keys.map(function (k) { return cell(it ? it[k] : ''); })); });
      return;
    }
    if (o && typeof o === 'object') {
      var ks = Object.keys(o);
      /* أوبجكت كل قيمه أوبجكتات صغيرة (زي موظف → أرقامه) = جدول */
      if (depth > 0 && ks.length > 1 && ks.every(function (k) { return o[k] && typeof o[k] === 'object' && !Array.isArray(o[k]); })) {
        var arr = ks.map(function (k) { var x = { 'المفتاح': k }; Object.keys(o[k]).forEach(function (kk) { x[kk] = o[k][kk]; }); return x; });
        walk(arr, path, depth + 1); return;
      }
      ks.forEach(function (k) { walk(o[k], path ? path + ' › ' + k : k, depth + 1); });
      return;
    }
    scal.push([path, cell(o)]);
  }
  walk(obj, '', 0);
  return (scal.length ? [['البند', 'القيمة']].concat(scal) : []).concat(rows);
}

/* ───────── أقسام الداشبورد ───────── */
function gemSections_() {
  var month = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM');
  return [
    { tab: 'النهارده (لحظي)', every: 1, fn: function () { return getSystemDailyTotals(); } },
    { tab: 'الديون', every: 1, fn: function () { return getDebtsSnap(); } },
    { tab: 'المخزون والراكد', every: 1, fn: function () { return getInventorySnap(); } },
    { tab: 'الصلاحيات', every: 1, fn: function () { return getExpiryByMonthSnap(); } },
    { tab: 'المندوبين', every: 1, fn: function () { return getAgentsSnap(); } },
    { tab: 'الموظفين (الشهر)', every: 3, fn: function () { return getStaffKPIData({ range: 'month' }); } },
    { tab: 'الموظفين (الشهر اللي فات)', every: 24, fn: function () { return getStaffKPIData({ range: 'lastMonth' }); } },
    { tab: 'الحضور والانصراف', every: 3, fn: function () { return getAttendanceHistoryV2({ range: 'month' }); } },
    { tab: 'المصروفات (الشهر)', every: 3, fn: function () { return getExpensesData({ range: 'month' }); } },
    { tab: 'الأرباح والخسائر', every: 3, fn: function () { return getProfitLossData({ month: month }); } },
    { tab: 'الميزانية', every: 3, fn: function () { return getBalanceSheet(); } },
    { tab: 'صافي الثروة', every: 6, fn: function () { return getNetWorthData(); } },
    { tab: 'التقفيل (آخر 14 يوم)', every: 6, fn: function () { return getClosingDays({ from: gemDay_(13), to: gemDay_(0) }); } },
    { tab: 'المتابعة والمكالمات', every: 3, fn: function () { return callsReport_(); } },
    { tab: 'العملاء (الشهر)', every: 6, fn: function () { return getDashboard({ from: month + '-01', to: gemDay_(0) }); } }
  ];
}

function gemRefreshSections_(ss, deadline) {
  var P = PropertiesService.getScriptProperties(), last = {};
  try { last = JSON.parse(P.getProperty('GEM_SEC_AT') || '{}'); } catch (e) { last = {}; }
  var done = [], failed = [];
  gemSections_().forEach(function (s) {
    if (Date.now() > deadline) return;
    if (last[s.tab] && Date.now() - last[s.tab] < s.every * 3600000 - 300000) return;
    try {
      var r = s.fn();
      gemWriteTab_(ss, s.tab, gemFlatten_(r), r && r.ok === false ? ('خطأ: ' + (r.error || '')) : '');
      last[s.tab] = Date.now(); done.push(s.tab);
    } catch (e2) { failed.push(s.tab + ': ' + String(e2.message).slice(0, 80)); }
  });
  P.setProperty('GEM_SEC_AT', JSON.stringify(last));
  return { done: done, failed: failed };
}

/* المخزون الكامل من شيت STOCK (كل صنف برصيده وسعره) — كل 3 ساعات */
function gemStockTab_(ss) {
  var P = PropertiesService.getScriptProperties(), at = parseInt(P.getProperty('GEM_STOCK_AT') || '0', 10);
  if (Date.now() - at < 3 * 3600000 - 300000) return;
  var sheet = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
  if (!sheet || sheet.getLastRow() < 2) return;
  var data = sheet.getDataRange().getDisplayValues(), head = data[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var want = [['code', 'الكود'], ['namear', 'الاسم'], ['nameen', 'الاسم الإنجليزي'], ['stock', 'الرصيد'], ['price', 'سعر الجمهور'],
    ['minstock', 'حد الطلب'], ['defaultstock', 'الرصيد المثالي'], ['lastselleddate', 'آخر بيع'], ['gtin', 'الباركود']];
  var idx = want.map(function (w) { return head.indexOf(w[0]); });
  var rows = [want.filter(function (w, i) { return idx[i] !== -1; }).map(function (w) { return w[1]; })];
  for (var r = 1; r < data.length; r++) {
    rows.push(idx.filter(function (i) { return i !== -1; }).map(function (i) { return data[r][i]; }));
  }
  gemWriteTab_(ss, 'المخزون الكامل', rows, rows.length - 1 + ' صنف');
  P.setProperty('GEM_STOCK_AT', String(Date.now()));
}

/* فواتير النهارده (بتتكتب من الأول كل ساعة) */
function gemTodayTabs_(ss, folder, companies, expBy) {
  var today = gemDay_(0), R = gemParseDay_(folder, today, companies);
  gemWriteTab_(ss, 'فواتير النهارده', [GEM_HEAD_INV].concat(R.inv), R.inv.length + ' فاتورة');
  gemWriteTab_(ss, 'أصناف النهارده', [GEM_HEAD_LINE].concat(R.lines), R.lines.length + ' سطر');
  gemWriteTab_(ss, 'مرتجعات ومشتريات وديون النهارده',
    [['▼ المرتجعات'], GEM_HEAD_RET].concat(R.ret, [[], ['▼ المشتريات'], GEM_HEAD_PUR], R.pur, [[], ['▼ الديون والتحصيل'], GEM_HEAD_DEBT], R.debt));
  return gemDaySummary_(R, expBy[today]);
}

/* ───────── ملي الأيام (من امبارح لورا) ───────── */
function gemMonthSS_(month) {
  var ss = gemSpreadsheet_('m_' + month, GEM_MONTH_PREFIX + month);
  gemTab_(ss, 'الفواتير', GEM_HEAD_INV);
  gemTab_(ss, 'أصناف الفواتير', GEM_HEAD_LINE);
  gemTab_(ss, 'المرتجعات', GEM_HEAD_RET);
  gemTab_(ss, 'المشتريات', GEM_HEAD_PUR);
  gemTab_(ss, 'الديون والتحصيل', GEM_HEAD_DEBT);
  gemTab_(ss, 'المصروفات', GEM_HEAD_EXP);
  return ss;
}

/* تصليح: نسخة الحساب اتغيّرت → نفضّي الأيام المتسجّلة ونبدأ ملي من جديد */
function gemResetIfNeeded_(main) {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('GEM_VER') === GEM_VER) return false;
  var files = gemFiles_();
  Object.keys(files).filter(function (k) { return /^m_/.test(k); }).forEach(function (k) {
    try {
      var ss = SpreadsheetApp.openById(files[k]);
      ss.getSheets().forEach(function (sh) { if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(1, sh.getLastColumn())).clearContent(); });
    } catch (e) {}
  });
  var d = main.getSheetByName('يومي');
  if (d && d.getLastRow() > 1) d.getRange(2, 1, d.getLastRow() - 1, GEM_HEAD_DAY.length).clearContent();
  P.deleteProperty('GEM_DAYS'); P.deleteProperty('GEM_STOP_AT');
  P.setProperty('GEM_VER', GEM_VER);
  return true;
}

function gemBackfill_(main, folder, companies, expBy, deadline) {
  var P = PropertiesService.getScriptProperties();
  var doneDays = {}; try { doneDays = JSON.parse(P.getProperty('GEM_DAYS') || '{}'); } catch (e) { doneDays = {}; }
  var stopAt = P.getProperty('GEM_STOP_AT') || '';        // أول يوم مفيهوش أي ملفات بعد سلسلة فاضية
  var daySh = gemTab_(main, 'يومي', GEM_HEAD_DAY);
  var touched = {}, added = 0, emptyRun = 0;
  for (var i = 1; i <= GEM_MAX_BACK_DAYS; i++) {
    if (Date.now() > deadline) break;
    var d = gemDay_(i);
    if (stopAt && d <= stopAt) break;
    if (i === 1 && +Utilities.formatDate(new Date(), 'Africa/Cairo', 'H') < 4) continue;   // امبارح: نستنى آخر رفع لملفاته
    var mk = d.slice(0, 7);
    if (doneDays[mk] && doneDays[mk].indexOf(d.slice(8)) !== -1) continue;
    var R = gemParseDay_(folder, d, companies), exp = expBy[d] || [];
    if (!R.has && !exp.length) {
      (doneDays[mk] = doneDays[mk] || []).push(d.slice(8));             // يوم مفيهوش ملفات (أجازة مثلاً)
      P.setProperty('GEM_DAYS', JSON.stringify(doneDays));
      emptyRun++;
      if (emptyRun >= 45) { P.setProperty('GEM_STOP_AT', d); break; }   // 45 يوم فاضيين ورا بعض = أول البيانات
      continue;
    }
    emptyRun = 0;
    var ss = gemMonthSS_(mk);
    gemAppend_(ss.getSheetByName('الفواتير'), R.inv);
    gemAppend_(ss.getSheetByName('أصناف الفواتير'), R.lines);
    gemAppend_(ss.getSheetByName('المرتجعات'), R.ret);
    gemAppend_(ss.getSheetByName('المشتريات'), R.pur);
    gemAppend_(ss.getSheetByName('الديون والتحصيل'), R.debt);
    gemAppend_(ss.getSheetByName('المصروفات'), exp);
    gemAppend_(daySh, [gemDaySummary_(R, exp)]);
    (doneDays[mk] = doneDays[mk] || []).push(d.slice(8));
    P.setProperty('GEM_DAYS', JSON.stringify(doneDays));      // بعد كل يوم، عشان لو التشغيلة وقفت منكررش
    touched[mk] = 1; added++;
  }
  Object.keys(touched).forEach(function (mk) { try { gemMonthSummaries_(mk); } catch (e2) { Logger.log('gem summary ' + mk + ': ' + e2.message); } });
  return { added: added, touched: Object.keys(touched) };
}

/* ملخص الأصناف والموظفين للشهر (من تاب أصناف الفواتير والفواتير) */
function gemMonthSummaries_(mk) {
  var ss = gemMonthSS_(mk);
  var lines = ss.getSheetByName('أصناف الفواتير'), invs = ss.getSheetByName('الفواتير');
  var items = {}, emps = {};
  if (lines.getLastRow() > 1) {
    lines.getRange(2, 1, lines.getLastRow() - 1, GEM_HEAD_LINE.length).getValues().forEach(function (r) {
      var k = r[6]; if (!k) return;
      var it = items[k] || (items[k] = { q: 0, s: 0, b: 0, inv: {} });
      it.q += gemNum_(r[9]); it.s += gemNum_(r[12]); it.b += gemNum_(r[14]); it.inv[r[2]] = 1;
    });
  }
  if (invs.getLastRow() > 1) {
    invs.getRange(2, 1, invs.getLastRow() - 1, GEM_HEAD_INV.length).getValues().forEach(function (r) {
      var e = emps[r[5] || 'غير معروف'] || (emps[r[5] || 'غير معروف'] = { n: 0, s: 0, b: 0, d: 0, c: 0 });
      e.n++; e.s += gemNum_(r[9]); e.b += gemNum_(r[16]); e.d += gemNum_(r[8]); e.c += gemNum_(r[14]);
    });
  }
  var ir = Object.keys(items).map(function (k) { var it = items[k]; return [k, Math.round(it.q * 100) / 100, Math.round(it.s), Math.round(it.b), Object.keys(it.inv).length]; })
    .sort(function (a, b) { return b[2] - a[2]; });
  var er = Object.keys(emps).map(function (k) { var e = emps[k]; return [k, e.n, Math.round(e.s), Math.round(e.b), Math.round(e.d), Math.round(e.c)]; })
    .sort(function (a, b) { return b[2] - a[2]; });
  gemWriteTab_(ss, 'ملخص الأصناف', [['الصنف', 'الكمية', 'المبيعات', 'الربح', 'عدد الفواتير']].concat(ir), ir.length + ' صنف');
  gemWriteTab_(ss, 'ملخص الموظفين', [['الموظف', 'عدد الفواتير', 'المبيعات', 'الربح', 'الخصومات', 'آجل']].concat(er));
}

/* «شهري» + «أكتر الأصناف» في الملف الرئيسي */
function gemMonthlyTab_(main) {
  var sh = main.getSheetByName('يومي'); if (!sh || sh.getLastRow() < 2) return;
  var rows = sh.getRange(2, 1, sh.getLastRow() - 1, GEM_HEAD_DAY.length).getValues(), by = {};
  rows.forEach(function (r) {
    var d = String(r[0]).slice(0, 10); if (!/^\d{4}-\d{2}/.test(d)) return;
    var mk = d.slice(0, 7), m = by[mk] || (by[mk] = { days: 0, v: [] });
    m.days++;
    for (var i = 1; i < GEM_HEAD_DAY.length; i++) m.v[i] = (m.v[i] || 0) + gemNum_(r[i]);
  });
  var out = [['الشهر', 'أيام فيها بيانات'].concat(GEM_HEAD_DAY.slice(1))];
  Object.keys(by).sort().reverse().forEach(function (mk) {
    var m = by[mk], r = [mk, m.days];
    for (var i = 1; i < GEM_HEAD_DAY.length; i++) r.push(Math.round(m.v[i] || 0));
    out.push(r);
  });
  gemWriteTab_(main, 'شهري', out, 'من الأيام اللي خلصت (النهارده في «النهارده»)');
}

function gemTopItemsTab_(main) {
  var files = gemFiles_(), out = [['الشهر', 'الترتيب', 'الصنف', 'الكمية', 'المبيعات', 'الربح', 'عدد الفواتير']];
  Object.keys(files).filter(function (k) { return /^m_\d{4}-\d{2}$/.test(k); }).sort().reverse().forEach(function (k) {
    try {
      var sh = SpreadsheetApp.openById(files[k]).getSheetByName('ملخص الأصناف');
      if (!sh || sh.getLastRow() < 3) return;
      sh.getRange(3, 1, Math.min(100, sh.getLastRow() - 2), 5).getValues().forEach(function (r, i) { out.push([k.slice(2), i + 1].concat(r)); });
    } catch (e) {}
  });
  gemWriteTab_(main, 'أكتر 100 صنف كل شهر', out);
}

/* تاب «اقرأني»: شرح لـ Gemini + لينكات ملفات الشهور */
function gemReadme_(main, status) {
  var files = gemFiles_(), months = Object.keys(files).filter(function (k) { return /^m_/.test(k); }).sort().reverse();
  var rows = [
    ['ده ملف المساعد بتاع صيدلية د. أحمد السوسي (محلة كيل، مصر). البيانات من نظام البيع «فارما كليك» ومن داشبورد الإدارة.'],
    ['العملة: جنيه مصري. التوقيت: القاهرة. كل الأرقام من السيستم مباشرة.'],
    [''],
    ['التاب', 'فيه إيه', 'بيتحدّث'],
    ['النهارده (لحظي)', 'مبيعات وربح وديون النهارده من إحصائيات نظام البيع', 'كل ساعة'],
    ['فواتير النهارده / أصناف النهارده', 'كل فاتورة النهارده وكل صنف فيها', 'كل ساعة'],
    ['مرتجعات ومشتريات وديون النهارده', 'مرتجعات ومشتريات وتحصيل النهارده', 'كل ساعة'],
    ['يومي', 'صف لكل يوم خلص: المبيعات والربح والكاش/الآجل/الفيزا والتحصيل والمشتريات والمصروفات', 'كل يوم'],
    ['شهري', 'نفس الأرقام مجمّعة لكل شهر (للمقارنة)', 'كل يوم'],
    ['أكتر 100 صنف كل شهر', 'أعلى الأصناف مبيعًا في كل شهر', 'كل يوم'],
    ['الديون', 'كل عميل عليه فلوس: المبلغ، عمر الدين، آخر دفعة، الموظف', 'كل ساعة'],
    ['المخزون والراكد / المخزون الكامل', 'رصيد كل صنف وسعره، الراكد، والنواقص', 'كل 1–3 ساعات'],
    ['الصلاحيات', 'الأصناف اللي صلاحيتها قربت أو خلصت، بالشهر', 'كل ساعة'],
    ['المندوبين', 'عمولات وإحالات المندوبين', 'كل ساعة'],
    ['الموظفين / الحضور والانصراف', 'أداء كل موظف ومبيعاته، والشيفتات من Connecteam', 'كل 3 ساعات'],
    ['المصروفات / الأرباح والخسائر / الميزانية / صافي الثروة', 'الأرقام المالية للشهر', 'كل 3–6 ساعات'],
    ['التقفيل (آخر 14 يوم)', 'تقفيل كل يوم وكل وردية: كاش/آجل/فيزا، والعجز والزيادة', 'كل 6 ساعات'],
    ['المتابعة والمكالمات', 'مكالمات متابعة العملاء ونتايجها', 'كل 3 ساعات'],
    ['العملاء (الشهر)', 'إحصائيات العملاء الجداد والمتكررين', 'كل 6 ساعات'],
    [''],
    ['«المشتريات» في يومي/شهري = تكلفة الأصناف المستلمة في فواتير الشراء (الكمية × سعر الشراء). ممكن تختلف شوية عن «مشتروات الشركات» في إحصائيات نظام البيع.'],
    ['أكواد الدفع: 1 = كاش، 2 = آجل (دين على العميل)، 3 = فيزا. «الباقي (آجل)» = الجزء اللي اتسجّل دين في الفاتورة.'],
    ['تفاصيل كل فاتورة وكل صنف للأيام اللي فاتت موجودة في ملف منفصل لكل شهر (اللينكات تحت). كل ملف فيه: الفواتير، أصناف الفواتير، المرتجعات، المشتريات، الديون والتحصيل، المصروفات، ملخص الأصناف، ملخص الموظفين.'],
    ['لو اتسألت عن فاتورة أو عميل أو صنف في شهر معيّن: افتح ملف الشهر ده.'],
    [''],
    ['حالة التحديث', status || '']
  ];
  rows.push([]); rows.push(['▼ ملفات الشهور', 'اللينك']);
  months.forEach(function (k) { rows.push([GEM_MONTH_PREFIX + k.slice(2), 'https://docs.google.com/spreadsheets/d/' + files[k]]); });
  gemWriteTab_(main, 'اقرأني', rows);
  try { main.setActiveSheet(main.getSheetByName('اقرأني')); main.moveActiveSheet(1); } catch (e) {}
}

/* ───────── التشغيلة (التريجر كل ساعة) ───────── */
function gemExportHourly() {
  /* مش بنمسك قفل السكربت العام 4 دقايق (هيوقف باقي التريجرز) — عقد صغير في الخصائص بداله */
  var P = PropertiesService.getScriptProperties(), lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return;
  var lease = parseInt(P.getProperty('GEM_LEASE') || '0', 10);
  if (lease && Date.now() - lease < 7 * 60000) { lock.releaseLock(); return; }
  P.setProperty('GEM_LEASE', String(Date.now()));
  lock.releaseLock();
  var t0 = Date.now(), notes = [];
  try {
    try { gemFolder_(); } catch (eF) { notes.push('الفولدر: ' + eF.message); }
    var main = gemSpreadsheet_('main', GEM_MAIN_NAME);
    var folder = DriveApp.getFolderById(SALES_FOLDER);
    var companies = gemCompaniesCached_();
    var expBy = gemExpensesByDay_();

    try { gemTodayTabs_(main, folder, companies, expBy); } catch (e1) { notes.push('النهارده: ' + e1.message); }
    var sec = gemRefreshSections_(main, t0 + 120000);
    if (sec.failed.length) notes.push('أقسام: ' + sec.failed.join(' | '));
    try { gemStockTab_(main); } catch (e2) { notes.push('المخزون الكامل: ' + e2.message); }

    try { if (gemResetIfNeeded_(main)) notes.push('اتمسحت الأيام القديمة واتملت من جديد (تصليح)'); } catch (eR) { notes.push('تصليح: ' + eR.message); }
    var bf = gemBackfill_(main, folder, companies, expBy, Math.min(t0 + GEM_RUN_SEC * 1000, Date.now() + GEM_BACKFILL_SEC * 1000));
    if (bf.added) {
      try { gemMonthlyTab_(main); } catch (e3) { notes.push('شهري: ' + e3.message); }
      try { gemTopItemsTab_(main); } catch (e4) { notes.push('الأصناف: ' + e4.message); }
    }
    var doneDays = {}; try { doneDays = JSON.parse(P.getProperty('GEM_DAYS') || '{}'); } catch (e5) {}
    var nDays = Object.keys(doneDays).reduce(function (s, k) { return s + doneDays[k].length; }, 0);
    var status = gemNow_() + ' — ' + nDays + ' يوم متسجّل' + (P.getProperty('GEM_STOP_AT') ? ' (التاريخ كامل)' : ' (لسه بيملا الأيام القديمة)') +
      (notes.length ? ' — ملاحظات: ' + notes.join(' | ') : '');
    gemReadme_(main, status);
    P.setProperty('GEM_LAST', JSON.stringify({ at: gemNow_(), secs: Math.round((Date.now() - t0) / 1000), days: nDays, added: bf.added,
      complete: !!P.getProperty('GEM_STOP_AT'), notes: notes.slice(0, 5), url: main.getUrl() }));
  } catch (e) {
    P.setProperty('GEM_LAST', JSON.stringify({ at: gemNow_(), error: String(e.message).slice(0, 300) }));
    Logger.log('gemExportHourly: ' + e.message);
  } finally { P.deleteProperty('GEM_LEASE'); }
}

/* للداشبورد: الحالة + لينك الفولدر */
function gemStatus_() {
  var P = PropertiesService.getScriptProperties(), last = {};
  try { last = JSON.parse(P.getProperty('GEM_LAST') || '{}'); } catch (e) {}
  var fid = P.getProperty('GEM_FOLDER');
  last.ok = true;
  last.folder = fid ? 'https://drive.google.com/drive/folders/' + fid : '';
  var par = null; try { par = gemParent_(); } catch (e3) {}
  last.parent = par ? par.getName() : '';
  last.triggerOn = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'gemExportHourly'; });
  return last;
}
