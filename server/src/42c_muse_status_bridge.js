/* Muse status bridge — READ-ONLY today aggregates for the البومة Space widget
   (Ahmed approved direct-from-dashboard refresh, 2026-12-13).
   Same dedicated Muse token as the WhatsApp bridge (MUSE_WA_BRIDGE_TOKEN,
   >=32 chars, set by Ahmed in dashboard Settings + Muse Secure Vault);
   header auth terminates at the Cloudflare Worker, which injects the token
   into the body. Aggregates only: no customer names/phones ever leave here.
   Definitions: netpaid = paid1+paid2 (never add paid2 again, via
   invoicePaid_ inside rawDay_/closingDay_); profit = sum totbenefit sales
   minus returns (rawDay_); sales day Africa/Cairo; display Asia/Riyadh. */
function museStatusToday_() {
  var now = new Date();
  var today = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
  var raw = rawDay_(today);
  var close = closingDay_(today);
  var net = Math.round((close.net || 0) * 100) / 100;
  var profit = Math.round((raw.profit || 0) * 100) / 100;
  var target = 7500;
  var waiting = null;
  try {
    var k = museWaKpis_({ preset: 'today' });
    if (k && k.ok) waiting = k.waitingCount;
  } catch (e) {}
  var present = [];
  try {
    var att = getAttendanceLiveV2();
    if (att && att.ok) present = (att.live || []).map(function (p) {
      return { name: p.name, sinceRiyadh: Utilities.formatDate(new Date(p.checkInTimestamp * 1000), 'Asia/Riyadh', 'HH:mm') };
    });
  } catch (e2) {}
  var credit = Math.round((close.credit || 0) * 100) / 100;
  var alert = null;
  if (net > 0 && credit / net > 0.15)
    alert = 'الآجل الجديد عالي النهاردة: ' + Math.round(credit) + ' جنيه (' + Math.round(credit / net * 100) + '% من المبيعات)';
  else if (waiting != null && waiting >= 40)
    alert = 'واتساب: ' + waiting + ' محادثة منتظرة فرز';
  return {
    ok: true, readOnly: true, source: 'dashboard-backend',
    date: today, tz: 'Africa/Cairo', displayTz: 'Asia/Riyadh',
    updatedAtRiyadh: Utilities.formatDate(now, 'Asia/Riyadh', 'yyyy-MM-dd HH:mm'),
    target: target,
    netSales: net, grossSales: Math.round((close.gross || 0) * 100) / 100,
    targetPct: target ? Math.round(net / target * 1000) / 10 : null,
    profit: profit,
    marginPct: net > 0 ? Math.round(profit / net * 1000) / 10 : null,
    invoices: close.invoices || 0,
    returns: close.returns_n || 0,
    returnsValue: Math.round((close.ret || 0) * 100) / 100,
    newCredit: credit,
    collections: Math.round((close.raw_collections || 0) * 100) / 100,
    cashNet: Math.round((close.cash_net || 0) * 100) / 100,
    card: Math.round((close.card || 0) * 100) / 100,
    visits: raw.visits || 0,
    present: present,
    whatsappWaiting: waiting,
    alert: alert,
    hasData: !!(close.has || raw.has)
  };
}
function museStatusBridge_(d) {
  d = d || {};
  if (!museWaAuthorized_(d.bridgeToken)) return { ok: false, error: 'unauthorized' };
  var op = String(d.operation || '');
  if (op === 'today') return museStatusToday_();
  return { ok: false, error: 'read-only bridge: operation not allowed' };
}
