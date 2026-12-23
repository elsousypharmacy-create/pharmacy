// ==== MODULE 84_worker_feed — أرقام الرئيسية للـ Worker السريع ====
/* ⚡ الـ Worker (Cloudflare) بيسحب أرقام الرئيسية من هنا كل دقيقة وهو مفتوح (وكل 10 دقايق غير كده)،
   ويحفظها عنده، فالداشبورد بيفتح منه في ثانية بدل ما يستنى Google.
   - المفتاح WORKER_FEED_TOKEN في Script Properties هنا وفي سر الـ Worker (FEED_TOKEN) بس — مش في الكود ولا GitHub.
   - الـ Worker هو اللي بيسجّل المفتاح هنا، ومع طلب معاه الرقم السري الصح بس (adminPinOk_).
   - مع الأرقام بنبعت بصمة HMAC للرقم السري (بالمفتاح ده)، مش الرقم نفسه، فالـ Worker بيتأكد
     من الرقم السري بنفسه، ولو الرقم اتغيّر هنا البصمة بتتغيّر مع السحبة الجاية. */
function workerFeedToken_() {
  return String(PropertiesService.getScriptProperties().getProperty('WORKER_FEED_TOKEN') || '');
}
function workerFeedSame_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function workerFeedHex_(bytes) {
  return bytes.map(function (b) { var h = ((b + 256) % 256).toString(16); return h.length < 2 ? '0' + h : h; }).join('');
}
/* التسجيل: الرقم السري بيتشيّك في doPost قبل ما نوصل هنا */
function workerFeedSetToken_(d) {
  var tok = String((d && d.token) || '');
  if (!/^[A-Za-z0-9_-]{32,256}$/.test(tok)) return { ok: false, error: 'bad token' };
  PropertiesService.getScriptProperties().setProperty('WORKER_FEED_TOKEN', tok);
  return { ok: true, tokenSet: true };
}
function workerFeed_(d) {
  var tok = workerFeedToken_();
  if (tok.length < 32 || !workerFeedSame_(d && d.token, tok)) return { ok: false, error: 'unauthorized' };
  var pin = String(PropertiesService.getScriptProperties().getProperty('ADMIN_PIN') || '');
  var out = { ok: true, at: Date.now(), pinMac: pin ? workerFeedHex_(Utilities.computeHmacSha256Signature(pin, tok)) : '', data: {} };
  var today = function () { return { range: 'today' }; };
  /* نفس اللي doGet بيرجّعه بالظبط للتلات طلبات بتوع الرئيسية */
  try { out.data.getHomeBundle = getHomeBundleFast(); } catch (e) { out.data.getHomeBundle = { ok: false, error: String(e.message || e) }; }
  try {
    out.data.getStaffKPI = cachedCall_('kpi', today(), function () { var r = getStaffKPIData(today()); r.ok = true; return r; }, cacheTTL_(today()));
  } catch (e) { out.data.getStaffKPI = { ok: false, error: String(e.message || e) }; }
  try {
    out.data.getMonthTotalsRaw = cachedCall_('mtr_v2', today(), function () { return getMonthTotalsFromRaw(today()); }, cacheTTL_(today()));
  } catch (e) { out.data.getMonthTotalsRaw = { ok: false, error: String(e.message || e) }; }
  return out;
}

/* ⚡ تغذية باقي الشاشات (FEED X): الـ Worker بيسحب شاشة واحدة كل دقيقة (الأقدم الأول) ويحفظها عنده،
   فالشاشات دي بتفتح من Cloudflare على طول. نفس اللي doGet بيرجّعه بالظبط (بالرقم السري المتسجل هنا).
   القايمة مقفولة: قراية بس، ومن غير أي باراميتر غير اللي هنا. الإعدادات مش منها عن قصد (لازم تبقى طازة). */
var WORKER_FEEDX_ = {
  getDebtsData: {}, getInventoryAging: {}, callsReport: {}, getCustomers: {}, getSystemDailyTotals: {}, getBalanceSheet: {},
  getNewCustomersDetail: { range: 'month' }, getCustomerVisits: { days: '90' }, getSMSLogFast: { days: '30' }
};
function workerFeedX_(d) {
  var tok = workerFeedToken_();
  if (tok.length < 32 || !workerFeedSame_(d && d.token, tok)) return { ok: false, error: 'unauthorized' };
  var which = String((d && d.which) || '');
  if (which === 'callsExtras') {
    try { return { ok: true, at: Date.now(), which: which, data: callsxFeed_() }; }
    catch (e) { return { ok: false, error: String(e.message || e) }; }
  }
  var params = WORKER_FEEDX_[which];
  if (!params) return { ok: false, error: 'not allowed' };
  var pin = String(PropertiesService.getScriptProperties().getProperty('ADMIN_PIN') || '');
  if (!pin) return { ok: false, error: 'no pin' };
  var p = { action: which, pin: pin };
  Object.keys(params).forEach(function (k) { p[k] = params[k]; });
  try { return { ok: true, at: Date.now(), which: which, body: doGet({ parameter: p }).getContent() }; }
  catch (e2) { return { ok: false, error: String(e2.message || e2) }; }
}
