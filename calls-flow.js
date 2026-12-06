/* منطق دور المكالمات في calls.html (من غير DOM عشان يتختبر في Node).
   الترتيب: مواعيد جه وقتها ← عملاء لسه محدش كلمهم ← اللي مردش (بعد 3 ساعات، لحد 3 محاولات). */
(function (root) {
  var RETRY_MS = 3 * 3600000;   /* مردش: نرجع نكلمه بعد 3 ساعات */
  var MAX_TRIES = 3;            /* بعد 3 محاولات بيخرج من الدور */

  function tries(rec) { return rec && rec.status === 'noanswer' ? (Number(rec.n) || 1) : 0; }

  /* 0 = ميعاد جه وقته (أو موعد قديم من غير وقت) · 1 = جديد · 2 = إعادة محاولة
     3 = مردش 3 مرات ولسه مااتبعتلوش واتساب · null = مش في الدور */
  function bucket(rec, now) {
    if (!rec || !rec.status) return 1;
    if (rec.status === 'later') return (!rec.due || rec.due <= now) ? 0 : null;
    if (rec.status === 'noanswer') {
      if (tries(rec) >= MAX_TRIES) return rec.wa ? null : 3;
      return now - (rec.at || 0) >= RETRY_MS ? 2 : null;
    }
    return null;
  }
  /* كام عميل الموظف ده سجّل له نتيجة النهارده (آخر نتيجة لكل عميل) */
  function todayCount(recs, me, now) {
    var d = new Date(now); d.setHours(0, 0, 0, 0);
    var from = +d, n = 0;
    Object.keys(recs).forEach(function (k) { var v = recs[k]; if (v && v.by === me && (v.at || 0) >= from && v.status !== 'blocked') n++; });
    return n;
  }
  /* رسالة واتساب للي مردش (من غير أي كلام طبي) */
  function waText(r) {
    var hi = 'السلام عليكم' + (r.n ? ' أستاذ/مدام ' + String(r.n).split(' ')[0] : '') + '،\nمع حضرتك صيدلية د. أحمد السوسي في محلة كيل.\n';
    var body = r.t === 1
      ? 'حاولنا نكلم حضرتك نفكرك بميعاد علاجك الشهري. تحب نجهزهولك ونبعته البيت؟ التوصيل مجاني.'
      : 'حاولنا نكلم حضرتك نطمن عليك، وحشتنا. لو محتاج أي حاجة ابعتلنا هنا أو كلمنا، والتوصيل مجاني.';
    return hi + body;
  }
  function waLink(r) { return 'https://wa.me/20' + String(r.p).replace(/\D/g, '').slice(-10) + '?text=' + encodeURIComponent(waText(r)); }

  /* فلتر المدة بيأثر على «باقي الغايبين» بس (المزمن والإيفنت دايماً ظاهرين).
     period: '30-90' | '90-' | 'all' */
  var PERIODS = { '30-90': [30, 90], '90-': [91, 100000], all: null };
  function inPeriod(r, period) {
    var b = PERIODS[period || 'all'];
    if (!b || r.t !== 2) return true;
    return r.d >= b[0] && r.d <= b[1];
  }

  /* opt: { now, tier, period, heldByOther(phone) } — بيرجع صفوف العملاء بالترتيب */
  function queue(data, recOf, opt) {
    var now = opt.now, items = [];
    data.forEach(function (r, i) {
      if (opt.tier && r.t !== opt.tier) return;
      if (!inPeriod(r, opt.period)) return;
      var rec = recOf(r.p), b = bucket(rec, now);
      if (b === null) return;
      if (opt.heldByOther && opt.heldByOther(r.p)) return;
      items.push({ r: r, b: b, i: i, rec: rec || {} });
    });
    items.sort(function (x, y) {
      if (x.b !== y.b) return x.b - y.b;
      if (x.b === 0) return (x.rec.due || 0) - (y.rec.due || 0) || x.i - y.i;
      if (x.b >= 2) return tries(x.rec) - tries(y.rec) || (x.rec.at || 0) - (y.rec.at || 0);
      return x.i - y.i;
    });
    return items.map(function (x) { return x.r; });
  }

  /* عدد محاولات «مردش» الجديدة: القديم من غير عدد بيتحسب محاولة 1 */
  function nextTries(prev) { return prev && prev.status === 'noanswer' ? Math.min(tries(prev) + 1, 20) : 1; }

  /* أوقات «موعد تاني» الجاهزة (بتوقيت الموبايل) */
  function laterPresets(now) {
    var d = new Date(now), am = new Date(now), pm = new Date(now);
    am.setDate(am.getDate() + 1); am.setHours(11, 0, 0, 0);
    var tonight = d.getHours() < 17;
    if (!tonight) pm.setDate(pm.getDate() + 1);
    pm.setHours(19, 0, 0, 0);
    return [
      { k: '2h', t: 'بعد ساعتين', at: now + 2 * 3600000 },
      { k: 'pm', t: tonight ? 'النهارده 7 بالليل' : 'بكرة 7 بالليل', at: +pm },
      { k: 'am', t: 'بكرة 11 الصبح', at: +am }
    ];
  }

  function counts(data, recOf, now) {
    var c = { total: 0, done: 0, wrong: 0, blocked: 0, later: 0, laterDue: 0, noanswer: 0, gaveUp: 0, fresh: 0, base: 0 };
    data.forEach(function (r) {
      var rec = recOf(r.p), s = rec && rec.status;
      if (s === 'blocked') { c.blocked++; return; }
      c.total++;
      if (!s) c.fresh++;
      else if (s === 'done') c.done++;
      else if (s === 'wrong') c.wrong++;
      else if (s === 'later') { c.later++; if (!rec.due || rec.due <= now) c.laterDue++; }
      else if (s === 'noanswer') { c.noanswer++; if (tries(rec) >= MAX_TRIES) c.gaveUp++; }
    });
    c.base = c.total - c.wrong;   /* الرقم الغلط مش إنجاز: بيخرج من الحساب */
    return c;
  }

  var api = { PERIODS: PERIODS, inPeriod: inPeriod, RETRY_MS: RETRY_MS, MAX_TRIES: MAX_TRIES, tries: tries, bucket: bucket, todayCount: todayCount, waText: waText, waLink: waLink, queue: queue, nextTries: nextTries, laterPresets: laterPresets, counts: counts };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.CallsFlow = api;
})(this);
