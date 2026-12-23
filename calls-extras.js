/* صفحة المتابعة: حسابات أقسام الديون والمخزون و«أدائي» (من غير DOM عشان تتختبر في Node).
   الداتا نفسها بتيجي من السيرفر (callsExtras) ورا كود الموظفين. */
(function (root) {
  var DAY = 86400000;
  function l10(p) { return String(p || '').replace(/\D/g, '').slice(-10); }
  function dayNum(iso) { var a = String(iso || '').split('-'); return a.length === 3 ? Math.round(Date.UTC(+a[0], +a[1] - 1, +a[2]) / DAY) : null; }
  function todayNum(now) { var d = new Date(now); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY); }

  /* رقم الموبايل (آخر 10 أرقام) → الدين، عشان كارت العميل في المكالمات */
  function debtIndex(debts) {
    var out = {};
    if (!debts || !debts.ok) return out;
    (debts.list || []).forEach(function (d) { var k = l10(d.p); if (k.length === 10 && (!out[k] || out[k].net < d.net)) out[k] = d; });
    return out;
  }
  /* كام يوم من آخر سداد (null = مفيش سداد في آخر سنة) */
  function paidDays(d, now) { var p = dayNum(d && d.paid); return p === null ? null : Math.max(0, todayNum(now) - p); }
  /* لون الدين: أحمر لو مفيش سداد من أكتر من 60 يوم (أو مفيش خالص)، برتقاني بعد 30 */
  function debtTone(d, now) { var n = paidDays(d, now); if (n === null) return 'bad'; return n > 60 ? 'bad' : n > 30 ? 'warn' : ''; }
  function norm(s) { return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim(); }
  function matches(item, q, fields) {
    q = String(q || '').trim(); if (!q) return true;
    var nq = norm(q), dq = q.replace(/\D/g, '');
    for (var i = 0; i < fields.length; i++) {
      var v = item[fields[i]];
      if (fields[i] === 'p') { if (dq.length >= 3 && String(v || '').indexOf(dq) >= 0) return true; }
      else if (norm(v).indexOf(nq) >= 0) return true;
    }
    return false;
  }
  /* الديون: بحث + ترتيب (الأكبر، أو الأقدم سداد: اللي مدفعش خالص فوق) */
  function debtsView(list, q, sort, now) {
    var out = (list || []).filter(function (d) { return matches(d, q, ['n', 'p']); });
    if (sort === 'old') out.sort(function (a, b) {
      var x = paidDays(a, now), y = paidDays(b, now);
      x = x === null ? 1e9 : x; y = y === null ? 1e9 : y;
      return (y - x) || (b.net - a.net);
    });
    else out.sort(function (a, b) { return b.net - a.net; });
    return out;
  }
  function overdueCount(list, now, days) { return (list || []).filter(function (d) { var n = paidDays(d, now); return n === null || n > days; }).length; }
  function stockView(list, q) { return (list || []).filter(function (it) { return matches(it, q, ['name']); }); }
  /* لون «متباعش من كام يوم» في «خلي بالك»: قرب ال 180 = أحمر */
  function ageTone(days) { return days >= 120 ? 'bad' : days >= 75 ? 'warn' : ''; }

  /* نتايج الموظف النهارده من الجهاز (لحظي): آخر نتيجة لكل عميل اتسجلت باسمه النهارده */
  function mineToday(recs, me, now) {
    var d = new Date(now); d.setHours(0, 0, 0, 0);
    var from = +d, o = { n: 0, done: 0, noanswer: 0, later: 0, wrong: 0 };
    Object.keys(recs || {}).forEach(function (k) {
      var v = recs[k];
      if (!v || v.by !== me || (v.at || 0) < from || o[v.status] === undefined) return;
      o.n++; o[v.status]++;
    });
    return o;
  }
  function pct(a, b) { return b > 0 ? Math.round(a / b * 100) : 0; }

  var api = { l10: l10, debtIndex: debtIndex, paidDays: paidDays, debtTone: debtTone, debtsView: debtsView, overdueCount: overdueCount,
              stockView: stockView, ageTone: ageTone, mineToday: mineToday, pct: pct, norm: norm };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CallsX = api;
})(this);
