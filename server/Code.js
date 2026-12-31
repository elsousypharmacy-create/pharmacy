// ==== MODULE 00_config (split from server/Code.js; load order = file name order) ====
/* 🔐 المفاتيح السرية بتتخزن في إعدادات السيرفر (Script Properties) مش في الكود،
   عشان الكود نفسه يقدر يتحط على GitHub من غير ما المفاتيح تبان. */
function secret_(k, seed) {
  var P = PropertiesService.getScriptProperties(), v = P.getProperty(k);
  if (!v && seed) { P.setProperty(k, seed); v = seed; }
  return v || '';
}
const BOT_TOKEN = secret_('BOT_TOKEN');
const PERSONAL_CHAT = '7156262113';
const SALES_FOLDER = '12vpMybIXTdtT1w1t63vY1oV7zOx1QWtO';
const STAFF_SHEET_ID = '11O_CkemBGq3WEsQ2eGVW9ASJ0iNn3UPfHpmj4YMOcCM';
const DAILY_STATS_SHEET_ID = '1KPu__lb0qDwuousQ8p0KuwathpP0WrqC';
const DEBITS_SHEET_ID = '1-EuevxMKYZ-dHiSLXyyh-lOO0PYbONpV';
const EXPENSES_SHEET_ID = '1Kek53URtAMoAAMxoE9cRaE7ATilbSEVc0QCyHrfHsE4';

const CRM_SHEET_ID = '11z60j-FjbWB2WsfhNZj6cpPlUodwwV_3x3928P8xK0Q';
const INVOICES_SHEET_ID = '1-OSQs3f6Nt7mctV7Yjd-cPpC7A-TdZRiONlzD8DhBC4';
const CARE_GROUP = '';
const FOLLOWUP_MAX_ATTEMPTS = 3;

const CONNECTEAM_API_KEY = secret_('CONNECTEAM_API_KEY');
const CONNECTEAM_TIME_CLOCK_ID = '4828050';
const CONNECTEAM_USER_MAP = {};
const STAFF_GROUP = '-5150806315';
// ==== MODULE 05_routing (split from server/Code.js; load order = file name order) ====


/* 🔒 قفل اللوحة (بيتفعّل من الإعدادات): بيانات المبيعات والعملاء والديون وطلب النواقص محتاجة الرقم السري.
   الصفحات التانية (الملصقات، الجرد، الدكاترة) والـ SMS والتليجرام مش بتتأثر.
   علامة "اتطلب" من بوت الجرد بتعدّي بمفتاح ORDERS_BOT_KEY من جوه markOrdered، مش من هنا. */
var LOCKED_GET = { getHomeBundle: 1, getSMSLogFast: 1, getSMSLog: 1, getCustomers: 1, getHistory: 1, getCustomerProfile: 1,
  getCustomerVisits: 1, getAiConfig: 1, getAiUsage: 1, botStatus: 1, getBlocked: 1, getDashboard: 1, getStaffKPI: 1,
  getNewCustomersDetail: 1, getSystemDailyTotals: 1, getDebtsData: 1, getBalanceSheet: 1, getClosingDays: 1, getDebtsByEmployee: 1, getMonthTotalsRaw: 1,
  sendDebtReminder: 1, getExpensesData: 1, getProfitLoss: 1, getNetWorth: 1, getConnecteamHours: 1, getDayInvoices: 1,
  getDayDebits: 1, getDayCollections: 1, getMonthDebtsSummary: 1, getCustomerPoints: 1, getInventoryAging: 1, getAgents: 1,
  sendCoupon: 1, getStaffHub: 1, getExpiryByMonth: 1, getAttendanceLive: 1, getAttendanceHistory: 1, getAttendanceLiveV2: 1,
  getAttendanceHistoryV2: 1, diagnoseAll: 1, getBotSettings: 1, maintenanceStatus: 1, maintenanceStop: 1,
  maintenanceResumeLive: 1, maintenanceDedup: 1, maintenanceStartRebuild: 1, backfillExpenses: 1, getExpReviews: 1,
  ordersPage: 1, orderEfficiency: 1, logShortages: 1, callsReport: 1, getDailyRaw: 1 };
var LOCKED_POST = { log: 1, block: 1, unblock: 1, setSalaries: 1, retrySMS: 1, testSMS: 1, dismissSMS: 1, payAgent: 1,
  deleteAgentPending: 1, deleteCount: 1, expReview: 1 };
function dashLocked_(pin) {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('DASH_LOCK') !== '1') return false;
  var saved = P.getProperty('ADMIN_PIN');
  return !(saved && String(pin || '') === saved);
}
// Owner data is always protected; separate operational/delivery lock semantics are preserved.
function ownerDashboardLocked_(pin){
  var saved=PropertiesService.getScriptProperties().getProperty('ADMIN_PIN');
  return !(saved && String(pin||'')===saved);
}
var LEGACY_OPERATIONAL_LOCK={ordersPage:1,orderEfficiency:1,logShortages:1};
function lockedResp_() { return jsonResponseStaff({ ok: false, lockError: true, error: 'اللوحة مقفولة — اكتب الرقم السري' }); }

function doGet(e) {
  /* 🟢 تأكيد ويبهوك واتساب من ميتا */
  if (e.parameter['hub.mode'] === 'subscribe')
    return ContentService.createTextOutput(e.parameter['hub.verify_token'] === waVerifyToken_() ? String(e.parameter['hub.challenge'] || '') : 'bad token');
  try { maybeEnsureTriggers_(); } catch (eT) {}
  var action = e.parameter.action;
  if(action==='dashboardAuth') return adminPinOk_(e.parameter.pin)?jsonResponseStaff({ok:true}):lockedResp_();
  if(action==='doctorAdmin' && !adminPinOk_(e.parameter.pin)) return lockedResp_();
  if (LOCKED_GET[action] && (LEGACY_OPERATIONAL_LOCK[action]?dashLocked_(e.parameter.pin):ownerDashboardLocked_(e.parameter.pin))) return lockedResp_();
  if (action === 'eventAdd') return jsonResponseStaff(eventAdd_(e.parameter));
  if (action === 'callsReport') return jsonResponseStaff(callsReport_());
  if (action === 'getDailyRaw') return jsonResponseStaff(getDailyRaw(e.parameter));
  if (action === 'callsList') return jsonResponseStaff(callsList_());
  if (action === 'callsGet') return jsonResponseStaff(callsGet_());
  if (action === 'callsSet') return jsonResponseStaff(callsSet_(e.parameter));
  if (action === 'callsHold') return jsonResponseStaff(callsHold_(e.parameter));
  /* الديون والمخزون وأداء الموظف لصفحة المتابعة — ورا كود الموظفين (مش الرقم السري) */
  if (action === 'callsExtras') return jsonResponseStaff(callsExtras_(e.parameter));
  if (action === 'getBotSettings') return jsonResponseStaff(getBotSettings());
  if (action === 'getExpReviews') return jsonResponseStaff(getExpReviews());
  if (action === 'serverUpdateInfo') return jsonResponseStaff(serverUpdateInfo());

  // 🆕 الأوامر السريعة الجديدة (نداء واحد للرئيسية، رسايل مقطوعة بمدة، حضور مصلّح، فحص شامل)
  if (action === 'getHomeBundle') return jsonResponseStaff(getHomeBundleFast());
  if (action === 'getSMSLogFast') return jsonResponseStaff(getSMSLogFast(e.parameter));
  if (action === 'getAttendanceLiveV2') return jsonResponseStaff(getAttendanceLiveV2());
  if (action === 'getAttendanceHistoryV2') return jsonResponseStaff(getAttendanceHistoryV2(e.parameter));
  if (action === 'diagnoseAll') return jsonResponseStaff(diagnoseAll());
  if (action === 'refreshNow') return jsonResponseStaff(refreshLiveNumbers());
  // 📷 الجرد بالكاميرا
  if (action === 'scanLookup')       return jsonResponseStaff(scanLookup(e.parameter.code));
  if (action === 'scanSearch')       return jsonResponseStaff(scanSearch(e.parameter.q));
  // 🩺 صفحة الدكاترة (بكود دخول)
  if (action === 'doctorSearch')     return jsonResponseStaff(doctorSearch(e.parameter.q, e.parameter.k));
  if (action === 'doctorOrder')      return jsonResponseStaff(doctorOrder(e.parameter.items, e.parameter.note, e.parameter.k));
  if (action === 'doctorAdmin')      return jsonResponseStaff(doctorAdmin(e.parameter));
  if (action === 'ordersPage')       return jsonResponseStaff(ordersPage(e.parameter.k, e.parameter.days, e.parameter.fresh === '1'));
  if (action === 'orderEfficiency')  return jsonResponseStaff(orderEfficiency(e.parameter.days));
  if (action === 'logShortages')     return jsonResponseStaff(logShortageSnapshot_(true));
  if (action === 'markOrdered') {
    var viaBot = ordersBotOk_(e.parameter.k || e.parameter.key);
    if (!viaBot && dashLocked_(e.parameter.pin)) return lockedResp_();
    return jsonResponseStaff(markOrdered_(e.parameter, viaBot));
  }
  if (action === 'ordersBotKey') {
    if (!adminPinOk_(e.parameter.pin))
      return jsonResponseStaff({ ok: false, pinError: true, error: aiKey_('ADMIN_PIN') ? 'الرقم السري غلط' : 'اختار رقم سري الأول من إعدادات الذكاء الاصطناعي' });
    return jsonResponseStaff(ensureOrdersBotKey_(e.parameter.regen === '1'));
  }
  if (action === 'scanReady')        return jsonResponseStaff(diagnoseScanReady());
  if (action === 'timeSnapshot')     return jsonResponseStaff(timeSnapshot());
  if (action === 'testSnapStore')    return jsonResponseStaff(testSnapStorage());
  if (action === 'scanRefreshIndex') return jsonResponseStaff(refreshScanIndex());
  if (action === 'countSessions')    return jsonResponseStaff(getCountSessions());
  if (action === 'countReport')      return jsonResponseStaff(getCountReport(e.parameter.session));
  if (action === 'openCounts')       return jsonResponseStaff(listOpenCounts(e.parameter));
  if (action === 'loadCount')        return jsonResponseStaff(loadOpenCount(e.parameter.session));
  if (action === 'countDue')         return jsonResponseStaff(getCountDue(e.parameter));
  if (action === 'countAccuracy')    return jsonResponseStaff(getCountAccuracy(e.parameter));
  if (action === 'backfillExpenses') return jsonResponseStaff(backfillExpenseArchive());
  if (action === 'recordStats')      return jsonResponseStaff(recordDailyStats_());
  if (action === 'fixOrder')         return jsonResponseStaff(getFixOrder(e.parameter.session));
  if (action === 'sendFixOrder')     return jsonResponseStaff(sendFixOrder(e.parameter.session));
  if (action === 'scanStaff')        return jsonResponseStaff(getScanStaff());
  if (action === 'scanBundle')       return jsonResponseStaff(getScanBundle());
  if (action === 'countActivity')    return jsonResponseStaff(getCountActivity(e.parameter));
  if (action === 'getStaffHub') return jsonResponseStaff(getStaffHub(e.parameter));
  if (action === 'snapshotStatus') return jsonResponseStaff(snapshotStatus());
  if (action === 'snapshotRefresh') { buildSnapshot(); return jsonResponseStaff(snapshotStatus()); }
  if (action === 'snapshotEnable') { setupSnapshotTrigger(); buildSnapshot(); return jsonResponseStaff(snapshotStatus()); }

  if (action === 'getCustomers') return jsonResponseStaff(
    cachedCall_('cust', {}, function(){ return { ok: true, list: getCustomers() }; }, 600));
  if (action === 'getHistory') return jsonResponseStaff(getHistory(e.parameter.phone));
  if (action === 'getCustomerProfile') return jsonResponseStaff(getCustomerProfile(e.parameter.phone));
  if (action === 'getCustomerVisits') return jsonResponseStaff(getCustomerVisits(e.parameter.days));
  /* 🔒 أوامر بتكلّف فلوس أو بتغيّر/تمسح حاجة — محتاجة الرقم السري */
  var ADMIN_ACTIONS = { aiTest: 1, botSetRelay: 1, backupProbe: 1, cleanBackups: 1, cleanBackupsAuto: 1,
                        purgeTrashedBackups: 1, aiDose: 1, serverUpdate: 1, setAutoUpdate: 1, ensureTriggers: 1,
                        getBotChats: 1, getBotChat: 1, getWhatsAppKpis: 1, botReply: 1, botHold: 1, botDone: 1, waInfo: 1, waSubscribe: 1, botPhoto: 1, camInfo: 1, camAutoOn: 1, camVideoTest: 1, camRecordSample: 1, camReports: 1, camFrame: 1, camFrames: 1,
                        setBalanceInputs: 1, setBalanceBase: 1, gemStatus: 1, gemRunNow: 1,
                        callsCodeStatus: 1, setCallsCode: 1 };
  if (ADMIN_ACTIONS[action] && !adminPinOk_(e.parameter.pin))
    return jsonResponseStaff({ ok: false, pinError: true, error: aiKey_('ADMIN_PIN') ? 'الرقم السري غلط' : 'اختار رقم سري الأول من إعدادات الذكاء الاصطناعي' });
  if (action === 'aiTest') return jsonResponseStaff(aiTest(e.parameter.q));
  /* 🤖 ملفات مساعد Gemini على الدرايف */
  if (action === 'gemStatus') return jsonResponseStaff(gemStatus_());
  /* 👥 كود الموظفين لصفحة المتابعة + حد «خلي بالك» */
  if (action === 'callsCodeStatus') return jsonResponseStaff(callsCodeStatus_());
  if (action === 'setCallsCode') return jsonResponseStaff(setCallsCode_(e.parameter));
  if (action === 'gemRunNow') { try { ensureTriggers_({ which: 'gemExportHourly' }); } catch (eG) {} gemExportHourly(); return jsonResponseStaff(gemStatus_()); }
  if (action === 'getAiConfig') return jsonResponseStaff(getAiConfig());
  if (action === 'getAiUsage') return jsonResponseStaff(getAiUsage());
  if (action === 'botStatus') return jsonResponseStaff(botStatus());
  if (action === 'botSetRelay') return jsonResponseStaff(botSetRelay(e.parameter.url));
  if (action === 'backupProbe') return jsonResponseStaff(backupProbe());
  if (action === 'serverUpdate') return jsonResponseStaff(serverUpdate());
  if (action === 'setAutoUpdate') return jsonResponseStaff(setAutoUpdate(e.parameter.on === '1'));
  if (action === 'ensureTriggers') return jsonResponseStaff(ensureTriggers_({ which: e.parameter.which || '' }));
  if (action === 'getBotChats') return jsonResponseStaff(getBotChats());
  if (action === 'getWhatsAppKpis') return jsonResponseStaff(getWhatsAppKpis(e.parameter));
  if (action === 'waInfo') return jsonResponseStaff(waInfo());
  if (action === 'camInfo') return jsonResponseStaff(camInfo());
  if (action === 'camAutoOn') return jsonResponseStaff(camAutoOn());
  if (action === 'camReports') return jsonResponseStaff(camReports());
  if (action === 'camFrame') return jsonResponseStaff(camFrame(e.parameter.id));
  if (action === 'camFrames') return jsonResponseStaff(camFrames(e.parameter.ids));
  if (action === 'waSubscribe') return jsonResponseStaff(waSubscribe());
  if (action === 'getBotChat') return jsonResponseStaff(getBotChat(e.parameter.id));
  if (action === 'botReply') return jsonResponseStaff(botReply(e.parameter.id, e.parameter.text));
  if (action === 'botHold') return jsonResponseStaff(botHold(e.parameter.id, e.parameter.on === '1'));
  if (action === 'botDone') return jsonResponseStaff(botDone(e.parameter.id));
  if (action === 'botPhoto') return jsonResponseStaff(botPhoto(e.parameter.id, e.parameter.full === '1'));
  if (action === 'cleanBackups') return jsonResponseStaff(cleanBackups(e.parameter.apply === '1'));
  if (action === 'cleanBackupsAuto') return jsonResponseStaff(cleanBackupsAuto());
  if (action === 'purgeTrashedBackups') return jsonResponseStaff(purgeTrashedBackups());
  if (action === 'getBlocked') return jsonResponseStaff(getBlockedCustomers());
  if (action === 'getDashboard') return jsonResponseStaff(getDashboard(e.parameter));
  if (action === 'getStaffKPI') return jsonResponseStaff(
    cachedCall_('kpi', e.parameter, function(){ var r = getStaffKPIData(e.parameter); r.ok = true; return r; }, cacheTTL_(e.parameter)));
  if (action === 'getNewCustomersDetail') return jsonResponseStaff(getNewCustomersDetail(e.parameter));
  if (action === 'getSystemDailyTotals') return jsonResponseStaff(getSystemDailyTotals());
  if (action === 'getDebtsData') return jsonResponseStaff(getDebtsSnap());
  if (action === 'getBalanceSheet') return jsonResponseStaff(getBalanceSheet());
  if (action === 'getClosingDays') return jsonResponseStaff(getClosingDays(e.parameter));
  if (action === 'setBalanceInputs') return jsonResponseStaff(setBalanceInputs(e.parameter));
  if (action === 'setBalanceBase') return jsonResponseStaff(setBalanceBase(e.parameter));
  if (action === 'getDebtsByEmployee') return jsonResponseStaff(getDebtsByEmployee(e.parameter));
  if (action === 'getMonthTotalsRaw') return jsonResponseStaff(
    cachedCall_('mtr_v2', e.parameter, function(){ return getMonthTotalsFromRaw(e.parameter); }, cacheTTL_(e.parameter)));
  if (action === 'sendDebtReminder') {
    return jsonResponseStaff(sendDebtReminderSMS_(e.parameter.phone, e.parameter.name, e.parameter.amount));
  }
  if (action === 'getExpensesData') return jsonResponseStaff(
    cachedCall_('exp_review_v2', e.parameter, function(){ return getExpensesData(e.parameter); }, cacheTTL_(e.parameter)));
  if (action === 'getProfitLoss') return jsonResponseStaff(
    cachedCall_('pl_review_v2', e.parameter, function(){ return getProfitLossData(e.parameter); }, 600));
  if (action === 'getNetWorth') return jsonResponseStaff(getNetWorthData());
  if (action === 'getConnecteamHours') return jsonResponseStaff(getConnecteamHours(e.parameter.from, e.parameter.to));
  if (action === 'getDayInvoices') return jsonResponseStaff(getDayInvoices(e.parameter.date));
  /* ملصقات الأدوية — الكود في آخر الملف */
  if (action === 'labelsFeed') return jsonResponseStaff(labelsFeed(e.parameter.since));
  if (action === 'labelsSave') return jsonResponseStaff(labelsSave(e.parameter.data));
  if (action === 'aiDose') return jsonResponseStaff(aiDose(e.parameter.data));
  if (action === 'getDayDebits') return jsonResponseStaff(getDayDebits(e.parameter.date));
  if (action === 'getDayCollections') return jsonResponseStaff(getDayCollections(e.parameter.date));
  if (action === 'getMonthDebtsSummary') return jsonResponseStaff(getMonthDebtsSummary(e.parameter.month));
  if (action === 'getSMSLog') return jsonResponseStaff(getSMSLogFast(e.parameter)); // بقى بيوجّه للنسخة السريعة
  if (action === 'getCustomerPoints') return jsonResponseStaff(getCustomerPointsData(e.parameter.phone));
  if (action === 'getInventoryAging') return jsonResponseStaff(getInventorySnap());
  if (action === 'getAgents') return jsonResponseStaff(getAgentsSnap());
  if (action === 'maintenanceStatus') return jsonResponseStaff(getMaintenanceStatus());
  if (action === 'maintenanceStop') {
    stopAutoRebuild(); pauseLiveTrigger();
    return jsonResponseStaff({ ok: true, step: 'stop' });
  }
  if (action === 'maintenanceResumeLive') {
    resumeLiveTrigger();
    return jsonResponseStaff({ ok: true, step: 'resumeLive' });
  }
  if (action === 'maintenanceDedup') {
    wipeAndRebuildStaffSheet();
    return jsonResponseStaff({ ok: true, step: 'dedup' });
  }
  if (action === 'maintenanceStartRebuild') {
    resetRebuildProgress(); startAutoRebuild();
    return jsonResponseStaff({ ok: true, step: 'rebuild' });
  }
  if (action === 'sendCoupon') {
    return jsonResponseStaff(sendCouponSMS_(e.parameter.phone, e.parameter.name, e.parameter.message, e.parameter.expiry));
  }
  if (action === 'getAttendanceLive') return jsonResponseStaff(getAttendanceLiveV2());
  if (action === 'getAttendanceHistory') return jsonResponseStaff(getAttendanceHistoryV2(e.parameter));
  if (action === 'getExpiryByMonth') return jsonResponseStaff(getExpiryByMonthSnap());
  return jsonResponseStaff({ status: 'ok', message: 'Staff API شغال' });
}

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    if (data.action === 'novaPurchasingFeed') {
      if (!adminPinOk_(data.pin)) return lockedResp_();
      return jsonResponseStaff(novaPurchasingFeed_());
    }

    /* ⚡ الـ Worker السريع: سحب أرقام الرئيسية بمفتاحه، وتسجيل المفتاح بالرقم السري الصح بس */
    if (data.action === 'workerFeed') return jsonResponseStaff(workerFeed_(data));
    if (data.action === 'workerFeedX') return jsonResponseStaff(workerFeedX_(data));
    if (data.action === 'workerFeedSetToken') return jsonResponseStaff(adminPinOk_(data.pin) ? workerFeedSetToken_(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'novaWhatsAppBridge') return jsonResponseStaff(novaWaBridge_(data));
    if (data.action === 'museWhatsAppBridge') return jsonResponseStaff(museWaBridge_(data));
    if (data.action === 'museStatusBridge') return jsonResponseStaff(museStatusBridge_(data));
    if (data.action === 'setMuseWaBridgeToken') return jsonResponseStaff(adminPinOk_(data.pin) ? museWaSetToken_(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'novaBridgeConfig') return jsonResponseStaff(novaBridgeConfig_(data));
    /* 🟢 واتساب */
    if (data.object === 'whatsapp_business_account') {
      handleWhatsAppWebhook_(data);
      return ContentService.createTextOutput('ok');
    }
    // 🆕 لو دي رسالة جاية من تليجرام (ويبهوك) — نعالجها ونخرج
    if (data.update_id !== undefined) {
      handleTelegramWebhook_(data);
      return ContentService.createTextOutput('ok');
    }

    // Protected dashboard reads may arrive as JSON POST to keep the PIN out of URLs.
    // Delegate only known read/auth actions; preserve native POST handlers and webhooks.
    if (LOCKED_GET[data.action] || data.action === 'dashboardAuth') return doGet({ parameter: data });

    if (LOCKED_POST[data.action] && dashLocked_(data.pin)) return lockedResp_();
    if (data.action === 'setBotSettings') return jsonResponseStaff(setBotSettings(data));
    if (data.action === 'camRecordSample') return jsonResponseStaff(adminPinOk_(data.pin) ? camRecordSample(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'camVideoTest') return jsonResponseStaff(adminPinOk_(data.pin) ? camVideoTest(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'camSnapNow') return jsonResponseStaff(adminPinOk_(data.pin) ? camSnapNow() : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'camSendTg') return jsonResponseStaff(adminPinOk_(data.pin) ? camSendTelegram(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'camTest') return jsonResponseStaff(adminPinOk_(data.pin) ? camTest(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'setCamConfig') return jsonResponseStaff(adminPinOk_(data.pin) ? setCamConfig(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'setWaConfig') return jsonResponseStaff(adminPinOk_(data.pin) ? setWaConfig(data) : { ok: false, pinError: true, error: 'الرقم السري غلط' });
    if (data.action === 'expReview') return jsonResponseStaff(expReview(data));
    if (data.action === 'log') saveHistory(data);
    if (data.action === 'block') setCustomerBlocked(data.phone, true);
    if (data.action === 'unblock') setCustomerBlocked(data.phone, false);
    /* قايمة العملاء متخزنة 10 دقايق — من غير المسح ده الحالة الجديدة متظهرش */
    if (data.action === 'log' || data.action === 'block' || data.action === 'unblock') {
      fxClearCache_('fx_c_cust_{}');
      return jsonResponseStaff({ ok: true });
    }
    if (data.action === 'setAiConfig') return jsonResponseStaff(setAiConfig(data));
    if (data.action === 'setSalaries') setMonthlySalaries(data.month, data.amount);
    if (data.action === 'retrySMS') retryFailedSMS(data.invoiceid);
    if (data.action === 'smsAck') return jsonResponseStaff(recordSmsAck(data.phone, data.err));
    if (data.action === 'testSMS') {
      var __t = sendSMSViaAutoRemote(data.phone, 'رسالة تجريبية من صيدلية السوسي - لو وصلتك يبقى السيستم شغال');
      return jsonResponseStaff({ ok: __t.ok, code: __t.code, response: __t.response });
    }
    if (data.action === 'dismissSMS') dismissFailedSMS(data.invoiceid);
    if (data.action === 'agentReferral') {
      try {
        logAgentDebug_('استقبال POST', JSON.stringify(data));
        var __res = handleAgentReferral(data);
        return jsonResponseStaff(__res);
      } catch (__e) {
        logAgentDebug_('خطأ فادح في doPost', __e.message + ' | ' + (__e.stack || ''));
        return jsonResponseStaff({ ok: false, fatal: true, error: __e.message });
      }
    }
    if (data.action === 'saveOpen') return jsonResponseStaff(saveOpenCount(data));
    if (data.action === 'deleteCount') return jsonResponseStaff(deleteCountSession(data));
    if (data.action === 'saveCount') return jsonResponseStaff(saveCountSession(data));
    if (data.action === 'markOrdered') {
      var viaBotM = ordersBotOk_(data.k || data.key);
      if (!viaBotM && dashLocked_(data.pin)) return lockedResp_();
      return jsonResponseStaff(markOrdered_(data, viaBotM));
    }
    if (data.action === 'payAgent') return jsonResponseStaff(payAgent(data.agentPhone, data.amount));
    if (data.action === 'deleteAgentPending') return jsonResponseStaff(deleteAgentPendingRow(data.agentPhone, data.customerPhone));
    return jsonResponseStaff({status:'ok'});
  } catch(err) {
    return jsonResponseStaff({status:'error', msg:err.toString()});
  }
}

function getSystemDailyTotals() {
  try {
    const ss = SpreadsheetApp.openById(DAILY_STATS_SHEET_ID);
    const sheet = ss.getSheets()[0];
    const data = sheet.getDataRange().getValues();
    const map = {};
    data.forEach(function(r) {
      if (r[0]) map[String(r[0]).trim()] = r[1];
    });

    return {
      ok: true,
      sales_today: parseFloat(map['مبيعات اليوم']) || 0,
      profit_today: parseFloat(map['الربحية اليوم']) || 0,
      discount_today: parseFloat(map['الخصم اليوم']) || 0,
      sales_yesterday: parseFloat(map['المبيعات امس']) || 0,
      profit_yesterday: parseFloat(map['الربحية امس']) || 0,
      discount_yesterday: parseFloat(map['الخصم امس']) || 0,
      total_debt: parseFloat(map['صافي الدين']) || 0,
      total_debt_gross: parseFloat(map['كل الدين']) || 0,
      debt_today: parseFloat(map['الدين اليوم']) || 0,
      debt_paid_today: parseFloat(map['الدين المسدد اليوم']) || 0,
      debt_yesterday: parseFloat(map['الدين امس']) || 0,
      debt_paid_yesterday: parseFloat(map['الدين المسدد امس']) || 0,
      /* طلبيات في الطريق — عشان متطلبش اللي اتطلب فعلاً */
      misc_today:      parseFloat(map['مصروفات متنوعة اليوم']) || 0,
      misc_yesterday:  parseFloat(map['مصروفات متنوعة امس']) || 0,
      purch_today:     parseFloat(map['مشتروات الشركات اليوم']) || 0,
      purch_yesterday: parseFloat(map['مشتروات الشركات امس']) || 0,
      orders_prep_count:  parseFloat(map['الطلبيات تحت التجهيز']) || 0,
      orders_prep_cost:   parseFloat(map['تكلفة الطلبيات تحت التجهيز']) || 0,
      orders_recv_count:  parseFloat(map['الطلبيات تحت الاستلام']) || 0,
      orders_recv_cost:   parseFloat(map['تكلفة الطلبيات تحت الاستلام']) || 0,
      updated_at: map['الوقـت'] || ''
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}


// ==== MODULE 10_staff_stats (split from server/Code.js; load order = file name order) ====


/* PharmaClick: netpaid = paid1 + paid2 (اتأكدنا 2026-12-10، فاتورة 19758: 315 = 200 + 115).
   ممنوع نجمع paid2 على netpaid — كده الدفع التاني بيتحسب مرتين وبيضخّم المبيعات.
   بنرجع لـ paid1 + paid2 بس لو netpaid نفسه مش موجود. */
function invoicePaid_(netpaid, paid1, paid2) {
  var net = parseFloat(netpaid) || 0;
  if (net) return net;
  return (parseFloat(paid1) || 0) + (parseFloat(paid2) || 0);
}

const EMPLOYEES = {
  '1': 'الدكتور',
  '2': 'دكتور عبدالسلام',
  '3': 'دكتورة ولاء',
  '4': 'استاذ حمادة',
  '5': 'أحمد شعت'          // حساب 5 في نظام البيع (كان باسم استاذ ايمن)
};

const TARGETS = {
  registration: 75,
  avg_invoice: 150,
  discount_pct: 10,
  max_returns: 3
};

const SEP = '━━━━━━━━━━━━━━';
const SEP2 = '─────────────';
var _lastMaxInvoiceIdParsed = 0;

function importHistoricalData() {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  let sheet = ss.getSheetByName('الموظفين');
  if (!sheet) {
    sheet = ss.insertSheet('الموظفين');
  } else {
    sheet.clear();
  }

  sheet.appendRow([
    'التاريخ', 'الموظف', 'فواتير', 'مبيعات', 'مرتجعات', 'قيمة المرتجعات',
    'صافي', 'خصم', 'عملاء مسجلين', 'غير مسجلين', 'نسبة التسجيل',
    'عملاء جدد', 'متكررين', 'متوسط الفاتورة'
  ]);

  Logger.log('تنبيه: importHistoricalData بتاعتك الأصلية فيها البيانات التاريخية (نوفمبر-يونيو) — الصقها هنا زي ما هي لو عايز تعيد الاستيراد.');
}

function parseValues(str) {
  const vals = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < str.length; i++) {
    const char = str[i];
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      vals.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  vals.push(current.trim());
  return vals;
}

/* تاريخ صف في «سجل العملاء الجدد»: الخلية ممكن تبقى نص أو تاريخ الشيت حوّله بتوقيت الشيت نفسه.
   زمان كنا بنقراه بتوقيت القاهرة بس، فلو توقيت الشيت مختلف اليوم بيطلع غلط، والتأكد من التكرار
   بيفشل وكل تشغيلة (كل دقيقة) بتضيف نفس العميل تاني (7–22 ديسمبر 2026: 14,556 صف لـ 76 عميل).
   بنرجّع كل القراءات الممكنة، والأولى هي الأدق. */
function newCustDays_(v, disp, tz) {
  var out = [], d = String(disp || '').trim(), m;
  if ((m = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) out.push(m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2));
  else if ((m = d.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) {
    var a = +m[1], b = +m[2];
    if (b <= 12) out.push(m[3] + '-' + ('0' + b).slice(-2) + '-' + ('0' + a).slice(-2));
    if (a <= 12 && a !== b) out.push(m[3] + '-' + ('0' + a).slice(-2) + '-' + ('0' + b).slice(-2));
  }
  if (v instanceof Date) {
    if (tz) out.push(Utilities.formatDate(v, tz, 'yyyy-MM-dd'));
    out.push(Utilities.formatDate(v, 'Africa/Cairo', 'yyyy-MM-dd'));
  } else if (v != null && v !== '') {
    var t = String(v).substring(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) out.push(t);
  }
  return out.filter(function(x, i){ return out.indexOf(x) === i; });
}

/* الشيت بيحوّل 010… لرقم 10… — المقارنة بالأرقام بس ومن غير الصفر اللي على الشمال */
function newCustPhoneKey_(p) { return String(p == null ? '' : p).replace(/\D/g, '').replace(/^0+/, ''); }

function newCustLogRows_(sheet) {
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var tz = '';
  try { tz = sheet.getParent().getSpreadsheetTimeZone(); } catch (e) {}
  var rng = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4);
  var vals = rng.getValues(), disp = rng.getDisplayValues();
  return vals.map(function(r, i) {
    var days = newCustDays_(r[0], disp[i][0], tz);
    var phone = String(r[3] == null ? '' : r[3]).trim();
    return { days: days, day: days[0] || '', emp: r[1], name: r[2], phone: phone, key: newCustPhoneKey_(phone), raw: r };
  });
}

function logNewCustomers(stats, today) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  let sheet = ss.getSheetByName('سجل العملاء الجدد');
  if (!sheet) {
    sheet = ss.insertSheet('سجل العملاء الجدد');
    sheet.appendRow(['التاريخ', 'الموظف', 'اسم العميل', 'رقم التليفون']);
  }

  /* العميل الجديد بيتكتب مرة واحدة في اليوم، مهما اتعاد تحليل ملف اليوم */
  const existing = new Set();
  newCustLogRows_(sheet).forEach(function(r) {
    r.days.forEach(function(d){ existing.add(d + '_' + r.key); });
  });

  const rows = [];
  for (let emp in stats) {
    const s = stats[emp];
    if (!s.new_customers || s.new_customers.size === 0) continue;
    for (let phone of s.new_customers) {
      const dedupKey = today + '_' + newCustPhoneKey_(phone);
      if (existing.has(dedupKey)) continue;
      existing.add(dedupKey);
      const name = (s.phoneNames && s.phoneNames[phone]) ? s.phoneNames[phone] : 'غير معروف';
      rows.push([today, emp, name, phone]);
    }
  }
  if (rows.length > 0) {
    const at = sheet.getLastRow() + 1;
    sheet.getRange(at, 1, rows.length, 1).setNumberFormat('@');   /* التاريخ يفضل نص زي ما اتكتب */
    sheet.getRange(at, 1, rows.length, 4).setValues(rows);
  }
}

/* تنضيف مرة واحدة لصفوف «سجل العملاء الجدد» المكررة.
   بياخد نسخة كاملة من ملف الشيت الأول ويتأكد إنها اتعملت، وبعدين يسيب أول صف لكل عميل في كل يوم.
   بيشتغل بالليل (2–7 الصبح بتوقيت القاهرة، الصيدلية قافلة) من جوه checkStaffOrders تحت نفس القفل.
   النتيجة بتتسجل في NEWCUST_DEDUP_V1 وبتظهر في getNewCustomersDetail. */
function newCustLogCleanupOnce_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('NEWCUST_DEDUP_V1')) return null;
  var hour = +Utilities.formatDate(new Date(), 'Africa/Cairo', 'H');
  if (hour < 2 || hour >= 7) return null;
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID), sheet = ss.getSheetByName('سجل العملاء الجدد');
  if (!sheet || sheet.getLastRow() <= 1) { P.setProperty('NEWCUST_DEDUP_V1', JSON.stringify({ at: new Date().toISOString(), before: 0, after: 0 })); return null; }
  var rows = newCustLogRows_(sheet), before = rows.length;
  var stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
  var copy = DriveApp.getFileById(STAFF_SHEET_ID).makeCopy('نسخة قبل تنضيف سجل العملاء الجدد — ' + stamp);
  var check = SpreadsheetApp.openById(copy.getId()).getSheetByName('سجل العملاء الجدد');
  if (!check || check.getLastRow() - 1 !== before) throw new Error('newcust backup check failed');
  var seen = {}, keep = [];
  rows.forEach(function(r) {
    var k = (r.day || String(r.raw[0])) + '_' + (r.key || r.phone);
    if (seen[k]) return; seen[k] = 1;
    keep.push([r.day || r.raw[0], r.raw[1], r.raw[2], r.raw[3]]);
  });
  sheet.getRange(2, 1, before, 4).clearContent();
  if (keep.length) {
    sheet.getRange(2, 1, keep.length, 1).setNumberFormat('@');
    sheet.getRange(2, 1, keep.length, 4).setValues(keep);
  }
  var res = { at: stamp, before: before, after: keep.length, backupId: copy.getId() };
  P.setProperty('NEWCUST_DEDUP_V1', JSON.stringify(res));
  return res;
}

function getMonthDebtsSummary(monthKey) {
  try {
    if (!monthKey) monthKey = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM');
    const y = parseInt(monthKey.split('-')[0]), m = parseInt(monthKey.split('-')[1]);
    const lastDay = new Date(y, m, 0).getDate();
    const today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    const folder = DriveApp.getFolderById(SALES_FOLDER);

    let totalNewDebt = 0, totalCollected = 0, daysWithData = 0;
    const daily = [];

    for (let day = 1; day <= lastDay; day++) {
      const dateStr = monthKey + '-' + String(day).padStart(2, '0');
      if (dateStr > today) break;

      const files = folder.getFilesByName('debits' + dateStr + '.txt');
      if (!files.hasNext()) continue;
      const content = files.next().getBlob().getDataAsString('UTF-8');
      if (!content) continue;

      let dayDebt = 0, dayPaid = 0;
      const regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
      let match;
      while ((match = regex.exec(content)) !== null) {
        const tuples = extractTuples('(' + match[1] + ')');
        for (let t = 0; t < tuples.length; t++) {
          try {
            const vals = parseValues(tuples[t]);
            if (!vals || vals.length < 11) continue;
            dayDebt += parseFloat(vals[8]) || 0;
          } catch(e) { continue; }
        }
      }
      const checkpointRegex = /[^\n(]{2,40}\s*\([0-9+]{2,}\)\s*[\r\n]+\s*إجمالى الديون قبل\s*(-?[\d.]+)\s*[\r\n]+\s*إجمالى الديون بعد\s*(-?[\d.]+)/g;
      let cpMatch;
      while ((cpMatch = checkpointRegex.exec(content)) !== null) {
        const before = parseFloat(cpMatch[1]) || 0;
        const after = parseFloat(cpMatch[2]) || 0;
        if (before > after) dayPaid += (before - after);
      }
      totalNewDebt += dayDebt;
      totalCollected += dayPaid;
      daysWithData++;
      daily.push({ date: dateStr, new_debt: Math.round(dayDebt), collected: Math.round(dayPaid) });
    }

    return {
      ok: true, month: monthKey,
      total_new_debt: Math.round(totalNewDebt),
      total_collected: Math.round(totalCollected),
      deficit: Math.round(totalNewDebt - totalCollected),
      days_with_data: daysWithData,
      daily: daily
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

function getDayCollections(dateStr) {
  try {
    if (!dateStr) return { ok: false, error: 'التاريخ مطلوب' };
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    let content = '';
    const files = folder.getFilesByName('debits' + dateStr + '.txt');
    if (files.hasNext()) content = files.next().getBlob().getDataAsString('UTF-8');
    if (!content) return { ok: true, date: dateStr, collections: [], total: 0 };

    const checkpointRegex = /([^\n(]{2,40})\s*\(([0-9+]{5,})\)\s*[\r\n]+\s*إجمالى الديون قبل\s*(-?[\d.]+)\s*[\r\n]+\s*إجمالى الديون بعد\s*(-?[\d.]+)/g;
    let cpMatch;
    const collections = [];
    let total = 0;
    while ((cpMatch = checkpointRegex.exec(content)) !== null) {
      const custname = cpMatch[1].trim();
      const phone = cpMatch[2].trim();
      const before = parseFloat(cpMatch[3]) || 0;
      const after = parseFloat(cpMatch[4]) || 0;
      const paid = before - after;
      if (paid > 0) {
        collections.push({ custname: custname, phone: phone, amount: paid, before: before, after: after });
        total += paid;
      }
    }
    collections.sort(function(a,b){ return b.amount - a.amount; });

    return { ok: true, date: dateStr, collections: collections, total: total };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

function getDayDebits(dateStr) {
  try {
    if (!dateStr) return { ok: false, error: 'التاريخ مطلوب' };
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    let content = '';
    const files = folder.getFilesByName('debits' + dateStr + '.txt');
    if (files.hasNext()) content = files.next().getBlob().getDataAsString('UTF-8');
    if (!content) return { ok: true, date: dateStr, employees: {} };

    const regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
    let match;
    const debitsByEmployee = {};

    while ((match = regex.exec(content)) !== null) {
      const tuples = extractTuples('(' + match[1] + ')');
      for (let t = 0; t < tuples.length; t++) {
        try {
          const vals = parseValues(tuples[t]);
          if (!vals || vals.length < 9) continue;
          const userid = vals[7] ? vals[7].trim() : '';
          const custname = vals[3] ? vals[3].trim() : 'عميل';
          const phone = vals[4] ? vals[4].trim() : '';
          const amount = parseFloat(vals[8]) || 0;
          const time = vals[5] || '';

          const emp = resolveEmpName(normalizeEmpId(userid));
          if (!debitsByEmployee[emp]) debitsByEmployee[emp] = [];
          debitsByEmployee[emp].push({ custname: custname, phone: phone, amount: amount, time: time });
        } catch(e) { continue; }
      }
    }

    return { ok: true, date: dateStr, employees: debitsByEmployee };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

// 🆕 كل موظف طلّع دين بكام خلال فترة معيّنة (مش تحصيل، طلوع دين جديد بس)
function getDebtsByEmployee(params) {
  try {
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    const R = resolveRange_(params);
    const from = R.from, to = R.to, label = R.label;

    const fromD = new Date(from + 'T00:00:00');
    const toD = new Date(to + 'T23:59:59');
    const byEmployee = {}; // emp -> { total, count }
    const dayCount = Math.round((toD - fromD) / 86400000) + 1;

    for (let i = 0; i < dayCount; i++) {
      const d = new Date(fromD.getTime() + i * 86400000);
      const dateStr = Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd');
      const files = folder.getFilesByName('debits' + dateStr + '.txt');
      if (!files.hasNext()) continue;
      const content = files.next().getBlob().getDataAsString('UTF-8');
      if (!content) continue;

      const regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
      let match;
      while ((match = regex.exec(content)) !== null) {
        const tuples = extractTuples('(' + match[1] + ')');
        for (let t = 0; t < tuples.length; t++) {
          try {
            const vals = parseValues(tuples[t]);
            if (!vals || vals.length < 9) continue;
            const userid = vals[7] ? vals[7].trim() : '';
            const amount = parseFloat(vals[8]) || 0;
            const emp = resolveEmpName(normalizeEmpId(userid));
            if (!byEmployee[emp]) byEmployee[emp] = { total: 0, count: 0 };
            byEmployee[emp].total += amount;
            byEmployee[emp].count++;
          } catch (e) { continue; }
        }
      }
    }

    const list = Object.keys(byEmployee).map(function(emp) {
      return { employee: emp, total: Math.round(byEmployee[emp].total), count: byEmployee[emp].count };
    }).sort(function(a, b) { return b.total - a.total; });

    return { ok: true, label: label, from: from, to: to, employees: list };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function getDayInvoices(dateStr) {
  try {
    if (!dateStr) return { ok: false, error: 'التاريخ مطلوب' };
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    let salesContent = '';
    const salesFiles = folder.getFilesByName('sales' + dateStr + '.txt');
    if (salesFiles.hasNext()) salesContent = salesFiles.next().getBlob().getDataAsString('UTF-8');
    if (!salesContent) return { ok: true, date: dateStr, employees: {} };

    const regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
    let match;
    const invoices = {};

    while ((match = regex.exec(salesContent)) !== null) {
      const tuples = extractTuples('(' + match[1] + ')');
      for (let t = 0; t < tuples.length; t++) {
        try {
          const vals = parseValues(tuples[t]);
          if (!vals || vals.length < 50) continue;
          const invoiceid = vals[1];
          const invtype = vals[2] ? vals[2].trim() : '';
          if (invtype !== 'sale') continue;
          const userid = vals[26].trim();
          const phone = vals[45] ? vals[45].trim() : '';
          const custname = vals[44] ? vals[44].trim() : '';
          const netpaid = parseFloat(vals[35]) || 0;
          const paid2 = parseFloat(vals[39]) || 0;
          const realPaid = invoicePaid_(netpaid, vals[37], paid2);
          const discount = parseFloat(vals[27]) || 0;

          /* Pharmaclick بيكتب "/" كده &#47; — بنرجّعها لشكلها */
          const itemName = (vals[6] ? vals[6].trim() : (vals[5] ? vals[5].trim() : 'صنف غير معروف'))
            .replace(/&#(\d+);/g, function (m, c) { return String.fromCharCode(+c); });
          const itemQty = parseFloat(vals[7]) || 0;
          const itemPrice = parseFloat(vals[8]) || 0;

          if (!invoices[invoiceid]) {
            invoices[invoiceid] = {
              invoiceid: invoiceid, employee: userid,
              custname: custname || 'عميل نقدي', phone: phone,
              total: realPaid, discount: discount, itemCount: 0,
              items: []
            };
          }
          invoices[invoiceid].itemCount++;
          invoices[invoiceid].items.push({ name: itemName, qty: itemQty, price: itemPrice });
        } catch(e) { continue; }
      }
    }

    const byEmployee = {};
    Object.keys(invoices).forEach(function(id) {
      const inv = invoices[id];
      const emp = resolveEmpName(normalizeEmpId(inv.employee));
      if (!byEmployee[emp]) byEmployee[emp] = [];
      byEmployee[emp].push(inv);
    });

    Object.keys(byEmployee).forEach(function(emp) {
      byEmployee[emp].sort(function(a,b){ return parseInt(b.invoiceid) - parseInt(a.invoiceid); });
    });

    return { ok: true, date: dateStr, employees: byEmployee };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}


function checkStaffOrders() {
  const lock = LockService.getScriptLock();
  try {
    if (!lock.tryLock(10000)) {
      Logger.log('checkStaffOrders: تشغيلة تانية شغالة دلوقتي — استنينا الدور الجاي');
      return;
    }
  } catch(e) {
    return;
  }

  try {
    const props = PropertiesService.getScriptProperties();
    props.setProperty('lastLiveRunAt', Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss'));
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    const today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    try { newCustLogCleanupOnce_(); } catch (eC) { Logger.log('newcust cleanup: ' + eC.message); }

    let salesContent = '';
    const salesFiles = folder.getFilesByName('sales' + today + '.txt');
    if (salesFiles.hasNext()) {
      salesContent = salesFiles.next().getBlob().getDataAsString('UTF-8');
    }

    let returnsContent = '';
    const returnFiles = folder.getFilesByName('Returnsales' + today + '.txt');
    if (returnFiles.hasNext()) {
      returnsContent = returnFiles.next().getBlob().getDataAsString('UTF-8');
    }

    if (!salesContent && !returnsContent) return;

    const stats = parseStaffStats(salesContent + '\n' + returnsContent, today);
    saveStaffStats(stats, today);
    logNewCustomers(stats, today);
    processCustomerSMS(); // 🆕 يبعت SMS + يحسب نقاط الولاء لكل فاتورة جديدة
  } catch(e) {
    Logger.log('خطأ checkStaffOrders: ' + e.message);
  } finally {
    lock.releaseLock();
  }
}

function extractTuples(valuesBlock) {
  const tuples = [];
  let depth = 0;
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < valuesBlock.length; i++) {
    const c = valuesBlock[i];
    if (c === '"') { inQuotes = !inQuotes; current += c; continue; }
    if (!inQuotes && c === '(') { depth++; if (depth === 1) { current = ''; continue; } }
    if (!inQuotes && c === ')') {
      depth--;
      if (depth === 0) { tuples.push(current); continue; }
    }
    if (depth >= 1) current += c;
  }
  return tuples;
}

function parseStaffStats(content, today, minInvoiceId) {
  minInvoiceId = minInvoiceId || 0;
  const stats = {};
  const regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
  let match;
  const seen = new Set();
  let maxInvoiceId = minInvoiceId;

  while ((match = regex.exec(content)) !== null) {
    const tuples = extractTuples('(' + match[1] + ')');
    for (let t = 0; t < tuples.length; t++) {
    try {
      const vals = parseValues(tuples[t]);
      if (!vals || vals.length < 50) continue;

      const invoiceid = vals[1];
      const invoiceNum = parseInt(invoiceid) || 0;
      if (invoiceNum > maxInvoiceId) maxInvoiceId = invoiceNum;
      if (invoiceNum <= minInvoiceId) continue;

      const invtype = vals[2];
      const userid = vals[26].trim();
      const phone = vals[45] ? vals[45].trim() : '';
      const custname = vals[44] ? vals[44].trim() : '';
      const grandtotal = parseFloat(vals[40]) || 0;
      const netpaid = parseFloat(vals[35]) || 0;
      const paid2 = parseFloat(vals[39]) || 0;
      const realPaid = invoicePaid_(netpaid, vals[37], paid2);
      const discount = parseFloat(vals[27]) || 0;
      const itemProfit = vals.length > 54 ? (parseFloat(vals[54]) || 0) : 0;

      const cleanType = invtype.trim();
      if (cleanType !== 'sale' && cleanType !== 'return') continue;

      const empKey = userid;

      if (!stats[empKey]) {
        stats[empKey] = {
          invoices: new Set(), sales: 0, discount: 0, profit: 0,
          phones: new Set(), no_phone: 0,
          returns: new Set(), returns_value: 0,
          new_customers: new Set(), repeat_customers: new Set()
        };
      }

      if (cleanType === 'sale') {
        stats[empKey].profit += itemProfit;
      } else if (cleanType === 'return') {
        stats[empKey].profit -= itemProfit;
      }

      const key = invoiceid + '_' + cleanType;
      if (seen.has(key)) continue;
      seen.add(key);

      const s = stats[empKey];
      if (cleanType === 'sale') {
        s.invoices.add(invoiceid);
        s.sales += realPaid;
        s.discount += discount;
        if (phone && phone.length > 3) {
          s.phones.add(phone);
          if (!s.phoneNames) s.phoneNames = {};
          if (custname) s.phoneNames[phone] = custname;
        } else {
          s.no_phone++;
        }
      } else if (cleanType === 'return') {
        s.returns.add(invoiceid);
        s.returns_value += realPaid;
      }
    } catch(e) {
      continue;
    }
    }
  }

  const props = PropertiesService.getScriptProperties();
  const knownCustomers = JSON.parse(props.getProperty('knownCustomers') || '{}');

  for (let emp in stats) {
    const s = stats[emp];
    for (let phone of s.phones) {
      // العميل "جديد" طول اليوم اللي اتشاف فيه لأول مرة. التريجر بيعيد تحليل
      // ملف اليوم كله كل دقيقة؛ زمان أول تشغيلة كانت تعلّمه جديد واللي بعدها
      // تعلّمه متكرر، فعمود "عملاء جدد" كان بيرجع صفر.
      const firstSeen = String(knownCustomers[phone] || '');
      const seenBefore = firstSeen && !(/^\d{4}-\d{2}-\d{2}$/.test(firstSeen) && firstSeen >= today);
      if (seenBefore) {
        s.repeat_customers.add(phone);
      } else {
        s.new_customers.add(phone);
        knownCustomers[phone] = today;
      }
    }
  }

  props.setProperty('knownCustomers', JSON.stringify(knownCustomers));
  _lastMaxInvoiceIdParsed = maxInvoiceId;
  return stats;
}

function saveStaffStatsIncremental(stats, today) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  let sheet = ss.getSheetByName('الموظفين');
  if (!sheet) {
    sheet = ss.insertSheet('الموظفين');
    sheet.appendRow([
      'التاريخ', 'الموظف', 'فواتير', 'مبيعات', 'مرتجعات', 'قيمة المرتجعات',
      'صافي', 'خصم', 'عملاء مسجلين', 'غير مسجلين', 'نسبة التسجيل',
      'عملاء جدد', 'متكررين', 'متوسط الفاتورة', 'الربح الصافي'
    ]);
  } else if (sheet.getRange(1, 15).getValue() !== 'الربح الصافي') {
    sheet.getRange(1, 15).setValue('الربح الصافي');
  }

  const data = sheet.getDataRange().getValues();

  for (let emp in stats) {
    const s = stats[emp];
    if (s.invoices.size === 0 && s.returns.size === 0) continue;

    const dInvoices = s.invoices.size;
    const dSales = Math.round(s.sales);
    const dReturns = s.returns.size;
    const dReturnsVal = Math.round(s.returns_value);
    const dDiscount = Math.round(s.discount);
    const dProfit = Math.round(s.profit || 0);
    const dRegistered = s.phones.size;
    const dNotReg = s.no_phone;
    const dNewC = s.new_customers.size;
    const dRepeatC = s.repeat_customers.size;

    let rowIndex = -1;
    for (let i = 1; i < data.length; i++) {
      const rowDate = data[i][0] instanceof Date ?
        Utilities.formatDate(data[i][0], 'Africa/Cairo', 'yyyy-MM-dd') :
        String(data[i][0]).substring(0, 10);
      if (rowDate === today && String(normalizeEmpId(data[i][1])) === String(emp)) { rowIndex = i + 1; break; }
    }

    if (rowIndex === -1) {
      const total_cust0 = dRegistered + dNotReg;
      const reg_pct0 = total_cust0 > 0 ? Math.round(dRegistered / total_cust0 * 100) : 0;
      const avg_inv0 = dInvoices > 0 ? Math.round(dSales / dInvoices) : 0;
      const net0 = dSales - dReturnsVal;
      sheet.appendRow([today, emp, dInvoices, dSales, dReturns, dReturnsVal, net0, dDiscount,
        dRegistered, dNotReg, reg_pct0, dNewC, dRepeatC, avg_inv0, dProfit]);
      continue;
    }

    const old = sheet.getRange(rowIndex, 3, 1, 13).getValues()[0];
    const newInvoices = (old[0] || 0) + dInvoices;
    const newSales = (old[1] || 0) + dSales;
    const newReturns = (old[2] || 0) + dReturns;
    const newReturnsVal = (old[3] || 0) + dReturnsVal;
    const newDiscount = (old[5] || 0) + dDiscount;
    const newRegistered = (old[6] || 0) + dRegistered;
    const newNotReg = (old[7] || 0) + dNotReg;
    const newNewC = (old[9] || 0) + dNewC;
    const newRepeatC = (old[10] || 0) + dRepeatC;
    const newProfit = (old[12] || 0) + dProfit;

    const newTotalCust = newRegistered + newNotReg;
    const newRegPct = newTotalCust > 0 ? Math.round(newRegistered / newTotalCust * 100) : 0;
    const newAvgInv = newInvoices > 0 ? Math.round(newSales / newInvoices) : 0;
    const newNet = newSales - newReturnsVal;

    sheet.getRange(rowIndex, 3, 1, 13).setValues([[
      newInvoices, newSales, newReturns, newReturnsVal, newNet, newDiscount,
      newRegistered, newNotReg, newRegPct, newNewC, newRepeatC, newAvgInv, newProfit
    ]]);
  }
}

function saveStaffStats(stats, today) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  let sheet = ss.getSheetByName('الموظفين');
  if (!sheet) {
    sheet = ss.insertSheet('الموظفين');
    sheet.appendRow([
      'التاريخ', 'الموظف', 'فواتير', 'مبيعات', 'مرتجعات', 'قيمة المرتجعات',
      'صافي', 'خصم', 'عملاء مسجلين', 'غير مسجلين', 'نسبة التسجيل',
      'عملاء جدد', 'متكررين', 'متوسط الفاتورة', 'الربح الصافي'
    ]);
  } else if (sheet.getRange(1, 15).getValue() !== 'الربح الصافي') {
    sheet.getRange(1, 15).setValue('الربح الصافي');
  }

  const data = sheet.getDataRange().getValues();

  for (let emp in stats) {
    const s = stats[emp];
    if (s.invoices.size === 0) continue;
    const invoices = s.invoices.size;
    const sales = Math.round(s.sales);
    const returns = s.returns.size;
    const returns_val = Math.round(s.returns_value);
    const net = sales - returns_val;
    const discount = Math.round(s.discount);
    const profit = Math.round(s.profit || 0);
    const registered = s.phones.size;
    const not_reg = s.no_phone;
    const total_cust = registered + not_reg;
    const reg_pct = total_cust > 0 ? Math.round(registered / total_cust * 100) : 0;
    const new_c = s.new_customers.size;
    const repeat_c = s.repeat_customers.size;
    const avg_inv = invoices > 0 ? Math.round(sales / invoices) : 0;

    let found = false;
    for (let i = 1; i < data.length; i++) {
      const rowDate = data[i][0] instanceof Date ?
        Utilities.formatDate(data[i][0], 'Africa/Cairo', 'yyyy-MM-dd') :
        String(data[i][0]).substring(0, 10);
      if (rowDate === today && String(normalizeEmpId(data[i][1])) === String(emp)) {
        sheet.getRange(i + 1, 3, 1, 12).setValues([[
          invoices, sales, returns, returns_val, net, discount,
          registered, not_reg, reg_pct, new_c, repeat_c, avg_inv
        ]]);
        sheet.getRange(i + 1, 15).setValue(profit);
        found = true;
        break;
      }
    }

    if (!found) {
      sheet.appendRow([
        today, emp, invoices, sales, returns, returns_val, net, discount,
        registered, not_reg, reg_pct, new_c, repeat_c, avg_inv, profit
      ]);
    }
  }
}

function wipeAndRebuildStaffSheet() {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  const sheet = ss.getSheetByName('الموظفين');
  if (sheet && sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).clearContent();
  }
  const logSheet = ss.getSheetByName('سجل العملاء الجدد');
  if (logSheet && logSheet.getLastRow() > 1) {
    logSheet.getRange(2, 1, logSheet.getLastRow() - 1, logSheet.getLastColumn()).clearContent();
  }
  PropertiesService.getScriptProperties().deleteProperty('rebuildCursor');
  Logger.log('🧹 اتمسح الشيت بالكامل. دلوقتي شغّل rebuildAllStaffData (وكرر Run لحد "خلصنا كل الأيام")');
}

function stopAutoRebuild() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'rebuildAllStaffData') ScriptApp.deleteTrigger(t);
  });
  Logger.log('🛑 اتوقف التريجر التلقائي');
}

function pauseLiveTrigger() {
  var count = 0;
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'checkStaffOrders') { ScriptApp.deleteTrigger(t); count++; }
  });
  Logger.log('⏸️ اتوقف التريجر الحي (checkStaffOrders) — عدد التريجرز اللي اتشالت: ' + count);
}

function resumeLiveTrigger() {
  var exists = ScriptApp.getProjectTriggers().some(function(t) {
    return t.getHandlerFunction() === 'checkStaffOrders';
  });
  if (!exists) {
    ScriptApp.newTrigger('checkStaffOrders').timeBased().everyMinutes(1).create();
    Logger.log('▶️ رجع التريجر الحي يشتغل تاني كل دقيقة');
  } else {
    Logger.log('التريجر الحي شغال أصلاً');
  }
}

function fixEverythingAuto() {
  pauseLiveTrigger();
  wipeAndRebuildStaffSheet();
  startAutoRebuild();
  Logger.log('🚀 بدأ الإصلاح التلقائي — سيبها وهتخلص لوحدها وتبعتلك رسالة تليجرام لما تكمل');
}

function startAutoRebuild() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'rebuildAllStaffData') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('rebuildAllStaffData').timeBased().everyMinutes(1).create();
  Logger.log('🚀 التريجر التلقائي اتظبط — هيشتغل لوحده كل دقيقة لحد ما يخلص');
}

function rebuildAllStaffData() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log('⏳ في عملية تانية شغالة دلوقتي — استنى شوية وحاول تاني');
    return;
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const totalDaysBack = 260;
    const batchSize = 8;

    let cursor = parseInt(props.getProperty('rebuildCursor') || '0');

    if (cursor === 0) {
      resetKnownCustomers();
    }

    const remaining = totalDaysBack - cursor;
    if (remaining <= 0) {
      Logger.log('🎉 خلصنا كل الأيام بالفعل! مفيش حاجة تانية تتعالج.');
      return;
    }

    const thisBatch = Math.min(batchSize, remaining);
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    const now = new Date();
    let fixed = 0;

    const dayStrings = [];
    for (let i = cursor; i < cursor + thisBatch; i++) {
      const daysAgo = totalDaysBack - i - 1;
      const d = new Date(now.getTime() - daysAgo * 24 * 60 * 60 * 1000);
      dayStrings.push(Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd'));
    }

    dayStrings.forEach(function(dateStr) {
      let salesContent = '';
      const salesFiles = folder.getFilesByName('sales' + dateStr + '.txt');
      if (salesFiles.hasNext()) salesContent = salesFiles.next().getBlob().getDataAsString('UTF-8');

      let returnsContent = '';
      const returnFiles = folder.getFilesByName('Returnsales' + dateStr + '.txt');
      if (returnFiles.hasNext()) returnsContent = returnFiles.next().getBlob().getDataAsString('UTF-8');

      if (!salesContent && !returnsContent) return;

      const stats = parseStaffStats(salesContent + '\n' + returnsContent, dateStr);
      saveStaffStats(stats, dateStr);
      logNewCustomers(stats, dateStr);
      fixed++;
    });

    const newCursor = cursor + thisBatch;
    props.setProperty('rebuildCursor', String(newCursor));

    Logger.log('✅ اتعالج ' + fixed + ' يوم فيهم بيانات (من ' + thisBatch + ' يوم في الدفعة دي)');
    Logger.log('التقدم: ' + newCursor + ' / ' + totalDaysBack + ' يوم');

    if (newCursor >= totalDaysBack) {
      Logger.log('🎉 خلصنا كل الأيام! البيانات كلها اتصححت.');
      props.deleteProperty('rebuildCursor');
      ScriptApp.getProjectTriggers().forEach(function(t) {
        if (t.getHandlerFunction() === 'rebuildAllStaffData') ScriptApp.deleteTrigger(t);
      });
      var liveOn = ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'checkStaffOrders'; });
      if (!liveOn) ScriptApp.newTrigger('checkStaffOrders').timeBased().everyMinutes(1).create();
      sendTelegramStaff('🎉 اكتمل إعادة بناء بيانات الموظفين تلقائياً', PERSONAL_CHAT);
    } else {
      Logger.log('⏳ لسه فيه دفعات — دوس Run تاني على rebuildAllStaffData عشان يكمل');
    }
  } finally {
    lock.releaseLock();
  }
}

function renameEmployeeInHistory(oldName, newName) {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var totalChanged = 0;

  var staffSheet = ss.getSheetByName('الموظفين');
  if (staffSheet && staffSheet.getLastRow() > 1) {
    var data = staffSheet.getRange(2, 2, staffSheet.getLastRow()-1, 1).getValues();
    for (var i = 0; i < data.length; i++) {
      if (data[i][0] === oldName) {
        staffSheet.getRange(i+2, 2).setValue(newName);
        totalChanged++;
      }
    }
  }

  var logSheet = ss.getSheetByName('سجل العملاء الجدد');
  if (logSheet && logSheet.getLastRow() > 1) {
    var data2 = logSheet.getRange(2, 2, logSheet.getLastRow()-1, 1).getValues();
    for (var j = 0; j < data2.length; j++) {
      if (data2[j][0] === oldName) {
        logSheet.getRange(j+2, 2).setValue(newName);
        totalChanged++;
      }
    }
  }

  Logger.log('✅ اتغيّر ' + totalChanged + ' صف من "' + oldName + '" لـ "' + newName + '"');
}

function migrateAllEmployeeNamesToIds() {
  var oldNames = {
    '1': 'الدكتور',
    '2': 'دكتور عبدالسلام',
    '3': 'دكتورة ولاء',
    '4': 'دكتور مصطفى الصعيدي',
    '5': 'استاذ ايمن'
  };
  for (var id in oldNames) {
    renameEmployeeInHistory(oldNames[id], id);
  }
  Logger.log('🎉 خلص الترحيل — كل السجل القديم بقى بأرقام الموظفين');
  deduplicateStaffSheet();
}

function deduplicateStaffSheet() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName('الموظفين');
  if (!sheet || sheet.getLastRow() <= 1) return { before: 0, after: 0 };
  var lastCol = 15;
  var data = sheet.getRange(2, 1, sheet.getLastRow()-1, lastCol).getValues();

  var merged = {};
  var order = [];

  data.forEach(function(row) {
    var rDate = row[0] instanceof Date ? Utilities.formatDate(row[0], 'Africa/Cairo', 'yyyy-MM-dd') : String(row[0]).substring(0, 10);
    var emp = normalizeEmpId(row[1]);
    row[1] = emp;
    var key = rDate + '_' + emp;
    var invoices = parseFloat(row[2]) || 0;

    if (!merged[key]) {
      var copy = row.slice();
      copy[0] = rDate;
      merged[key] = copy;
      order.push(key);
    } else {
      var existingInvoices = parseFloat(merged[key][2]) || 0;
      if (invoices > existingInvoices) {
        var copy2 = row.slice();
        copy2[0] = rDate;
        merged[key] = copy2;
      }
    }
  });

  sheet.getRange(2, 1, sheet.getLastRow()-1, lastCol).clearContent();
  var outRows = order.map(function(k){ return merged[k]; });
  if (outRows.length > 0) {
    sheet.getRange(2, 1, outRows.length, lastCol).setValues(outRows);
  }
  Logger.log('✅ دمج الصفوف المكررة: من ' + data.length + ' صف لـ ' + outRows.length + ' صف');
  return { before: data.length, after: outRows.length };
}

// ✅ يرجّع حالة الصيانة عشان لوحة التحكم تعرض علامة صح حقيقية بدل تخمين
function getMaintenanceStatus() {
  var props = PropertiesService.getScriptProperties();
  var cursor = parseInt(props.getProperty('rebuildCursor') || '0');
  var rebuildRunning = ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'rebuildAllStaffData'; });
  var liveOn = ScriptApp.getProjectTriggers().some(function(t){ return t.getHandlerFunction() === 'checkStaffOrders'; });
  var lastLiveRunAt = props.getProperty('lastLiveRunAt') || '';
  return {
    ok: true,
    cursor: cursor,
    total: 260,
    rebuildRunning: rebuildRunning,
    liveTriggerOn: liveOn,
    lastLiveRunAt: lastLiveRunAt,
    rebuildDone: !rebuildRunning && cursor === 0 // اتصفرت لما تخلص
  };
}



function resetRebuildProgress() {
  PropertiesService.getScriptProperties().deleteProperty('rebuildCursor');
  Logger.log('اتصفر عداد التقدم — rebuildAllStaffData هيبدأ من الأول تاني لو شغلتها');
}

function reprocessRecentDays(daysBack) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    Logger.log('⏳ في عملية تانية شغالة دلوقتي — استنى شوية وحاول تاني');
    return;
  }
  try {
    daysBack = daysBack || 14;
    const folder = DriveApp.getFolderById(SALES_FOLDER);
    const now = new Date();
    let fixed = 0;

    const dayStrings = [];
    for (let i = daysBack - 1; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
      dayStrings.push(Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd'));
    }

    dayStrings.forEach(function(dateStr) {
      let salesContent = '';
      const salesFiles = folder.getFilesByName('sales' + dateStr + '.txt');
      if (salesFiles.hasNext()) {
        salesContent = salesFiles.next().getBlob().getDataAsString('UTF-8');
      }

      let returnsContent = '';
      const returnFiles = folder.getFilesByName('Returnsales' + dateStr + '.txt');
      if (returnFiles.hasNext()) {
        returnsContent = returnFiles.next().getBlob().getDataAsString('UTF-8');
      }

      if (!salesContent && !returnsContent) return;

      const stats = parseStaffStats(salesContent + '\n' + returnsContent, dateStr);
      saveStaffStats(stats, dateStr);
      logNewCustomers(stats, dateStr);
      fixed++;
      Logger.log('تم تصحيح يوم: ' + dateStr);
    });

    Logger.log('تم تصحيح ' + fixed + ' يوم بإجمالي (من الأقدم للأحدث)');
    sendTelegramStaff('✅ تم تصحيح بيانات آخر ' + fixed + ' يوم', PERSONAL_CHAT);
  } finally {
    lock.releaseLock();
  }
}

function resetKnownCustomers() {
  PropertiesService.getScriptProperties().deleteProperty('knownCustomers');
  Logger.log('تم تصفير سجل العملاء المعروفين — دلوقتي شغّل reprocessRecentDays');
}

function resetStaffInvoiceWatermark(dateStr) {
  PropertiesService.getScriptProperties().deleteProperty('lastStaffInv_' + dateStr);
  Logger.log('تم تصفير عداد يوم ' + dateStr + ' — شغّل reprocessRecentDays دلوقتي');
}

function buildEmployeeMsg(emp, data) {
  const invoices = data[2];
  const sales = data[3];
  const returns = data[4];
  const returns_val = data[5];
  const net = data[6];
  const discount = data[7];
  const registered = data[8];
  const not_reg = data[9];
  const reg_pct = data[10];
  const new_c = data[11];
  const repeat_c = data[12];
  const avg_inv = data[13];
  const total_cust = registered + not_reg;
  const disc_pct = sales > 0 ? (discount / sales * 100).toFixed(1) : 0;
  const needed = Math.max(0, Math.round((TARGETS.registration / 100 * total_cust) - registered));

  let msg = `\n👤 ${emp}\n`;
  msg += `📦 فواتير: ${invoices} | ↩️ مرتجعات: ${returns}\n`;
  msg += `💰 مبيعات: ${sales.toLocaleString()} جنيه\n`;
  if (returns > 0) msg += `↩️ قيمة المرتجع: ${returns_val.toLocaleString()} جنيه\n`;
  msg += `✅ صافي: ${net.toLocaleString()} جنيه\n`;

  msg += `🧾 متوسط الفاتورة: ${avg_inv} جنيه`;
  if (avg_inv < TARGETS.avg_invoice) {
    msg += ` ❌\n`;
    msg += `    ↳ 🎯 الهدف: ${TARGETS.avg_invoice} جنيه للفاتورة الواحدة\n`;
    msg += `    ↳ 💡 اسأل العميل:\n`;
    msg += `       "محتاج حاجة تانية؟"\n`;
    msg += `       أو اقترح مكمل للدواء\n`;
  } else {
    msg += ` ✅\n`;
  }

  msg += `✂️ خصم: ${discount.toLocaleString()} جنيه (${disc_pct}%)`;
  if (parseFloat(disc_pct) > TARGETS.discount_pct) {
    msg += ` ❌\n`;
    msg += `    ↳ 🎯 الحد الأقصى: ${TARGETS.discount_pct}%\n`;
    msg += `    ↳ 💡 اعرض البديل الأرخص الأول\n`;
    msg += `       قبل ما تدي خصم\n`;
  } else {
    msg += ` ✅\n`;
  }

  if (returns > TARGETS.max_returns) {
    msg += `⚠️ مرتجعات كتير!\n`;
    msg += `    ↳ 💡 تأكد من صلاحية الأدوية\n`;
    msg += `       قبل ما تديها للعميل\n`;
  }

  msg += SEP2 + '\n';
  msg += `عملاء:\n`;
  msg += `🆕 جدد: ${new_c} | 🔄 متكررين: ${repeat_c} | ❓ غير مسجل: ${not_reg}\n`;
  msg += `📋 تسجيل: ${registered}/${total_cust} (${reg_pct}%)`;

  if (reg_pct >= TARGETS.registration) {
    msg += ` ✅\n`;
    msg += `    ↳ 🎉 تجاوزت الهدف كملي كده\n`;
  } else {
    msg += ` ❌\n`;
    msg += `    ↳ 🎯 الهدف بكره: سجل ${needed} عملاء أكتر\n`;
    msg += `    ↳ 💡 قول للعميل:\n`;
    msg += `       "ممكن رقمك عشان نبعتلك\n`;
    msg += `        العروض والمنتجات الجديدة؟"\n`;
    msg += `    ↳ ⏰ أفضل وقت: لما بتدي الدواء\n`;
    msg += `       مش بعد ما يدفع\n`;
  }

  return msg;
}

var _oldNameToId = {'الدكتور':'1','دكتور عبدالسلام':'2','دكتورة ولاء':'3','دكتور مصطفى الصعيدي':'4','استاذ حمادة':'4','دكتور حماده':'4','استاذ ايمن':'5','أحمد شعت':'5'};
function normalizeEmpId(val) { var s = String(val).trim(); return _oldNameToId[s] || s; }

function resolveEmpName(val) {
  return EMPLOYEES[val] || val;
}

function getReportForDate(targetDate, label, chatId) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  const sheet = ss.getSheetByName('الموظفين');
  if (!sheet) return;

  const data = sheet.getDataRange().getValues();
  const rows = [];

  for (let i = 1; i < data.length; i++) {
    const rowDate = data[i][0] instanceof Date ?
      Utilities.formatDate(data[i][0], 'Africa/Cairo', 'yyyy-MM-dd') :
      String(data[i][0]).substring(0, 10);
    if (rowDate === targetDate && data[i][2] > 0) {
      rows.push(data[i]);
    }
  }

  if (rows.length === 0) {
    sendTelegramStaff('⚠️ مفيش بيانات لـ ' + label, chatId);
    return;
  }

  rows.sort((a, b) => b[6] - a[6]);

  let msg = `📊 ${label}\n${SEP}`;
  for (const row of rows) {
    msg += buildEmployeeMsg(resolveEmpName(row[1]), row);
    msg += '\n' + SEP;
  }
  msg += `\n🏆 الأفضل: ${resolveEmpName(rows[0][1])}`;
  sendTelegramStaff(msg, chatId);
}

function getReportForRange(fromDate, toDate, label, chatId) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  const sheet = ss.getSheetByName('الموظفين');
  if (!sheet) return;

  const data = sheet.getDataRange().getValues();
  const monthly = {};

  for (let i = 1; i < data.length; i++) {
    const rowDate = data[i][0] instanceof Date ?
      Utilities.formatDate(data[i][0], 'Africa/Cairo', 'yyyy-MM-dd') :
      String(data[i][0]).substring(0, 10);

    if (rowDate < fromDate || rowDate > toDate) continue;
    if (!data[i][2] || data[i][2] === 0) continue;

    const emp = normalizeEmpId(data[i][1]);
    if (!monthly[emp]) {
      monthly[emp] = [0, resolveEmpName(emp), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    }

    monthly[emp][2] += parseInt(data[i][2]) || 0;
    monthly[emp][3] += parseInt(data[i][3]) || 0;
    monthly[emp][4] += parseInt(data[i][4]) || 0;
    monthly[emp][5] += parseInt(data[i][5]) || 0;
    monthly[emp][6] += parseInt(data[i][6]) || 0;
    monthly[emp][7] += parseInt(data[i][7]) || 0;
    monthly[emp][8] += parseInt(data[i][8]) || 0;
    monthly[emp][9] += parseInt(data[i][9]) || 0;
    monthly[emp][11] += parseInt(data[i][11]) || 0;
    monthly[emp][12] += parseInt(data[i][12]) || 0;
  }

  for (let emp in monthly) {
    const m = monthly[emp];
    const total_cust = m[8] + m[9];
    m[10] = total_cust > 0 ? Math.round(m[8] / total_cust * 100) : 0;
    m[13] = m[2] > 0 ? Math.round(m[3] / m[2]) : 0;
  }

  const sorted = Object.values(monthly).filter(m => m[2] > 0).sort((a, b) => b[6] - a[6]);

  if (sorted.length === 0) {
    sendTelegramStaff('⚠️ مفيش بيانات لـ ' + label, chatId);
    return;
  }

  let msg = `📊 ${label}\n${SEP}`;
  for (const row of sorted) {
    msg += buildEmployeeMsg(row[1], row);
    msg += '\n' + SEP;
  }
  msg += `\n🏆 الأفضل: ${sorted[0][1]}`;
  sendTelegramStaff(msg, chatId);
}

function sendDailyStaffReport(period) {
  try {
    const now = new Date();
    const today = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
    const dateStr = Utilities.formatDate(now, 'Africa/Cairo', 'dd/MM/yyyy');
    const label = period === 'midday' ? `نص اليوم - ${dateStr}` : `ملخص اليوم - ${dateStr}`;

    const folder = DriveApp.getFolderById(SALES_FOLDER);
    let salesContent = '';
    const salesFiles = folder.getFilesByName('sales' + today + '.txt');
    if (salesFiles.hasNext()) salesContent = salesFiles.next().getBlob().getDataAsString('UTF-8');

    let returnsContent = '';
    const returnFiles = folder.getFilesByName('Returnsales' + today + '.txt');
    if (returnFiles.hasNext()) returnsContent = returnFiles.next().getBlob().getDataAsString('UTF-8');

    if (!salesContent && !returnsContent) return;
    const stats = parseStaffStats(salesContent + '\n' + returnsContent, today);
    saveStaffStats(stats, today);
    logNewCustomers(stats, today);

    getReportForDate(today, label, STAFF_GROUP);

    if (period === 'night') {
      const monthLabel = `الشهر حتى ${dateStr}`;
      const firstOfMonth = today.substring(0, 7) + '-01';
      getReportForRange(firstOfMonth, today, monthLabel, STAFF_GROUP);
    }
  } catch(e) {
    Logger.log('خطأ sendDailyStaffReport: ' + e.message);
  }
}

const SHORTAGE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbyKMrAmkZ9Ipjgy59Kak2nUT0YsW0xfTWVjypo8J1Izaiof-qky7p2-Ebugx--HWjGK8A/exec';

function sendOrderSuggestion(chatId) {
  try {
    const res = UrlFetchApp.fetch(SHORTAGE_SCRIPT_URL + '?action=getShortages&days=7', { muteHttpExceptions: true });
    const d = JSON.parse(res.getContentText());
    if (!d || d.error) {
      sendTelegramStaff('⚠️ مقدرتش أجيب النواقص دلوقتي: ' + (d && d.msg ? d.msg : 'خطأ غير معروف'), chatId);
      return;
    }

    const bySupplier = {};
    ['zero', 'low'].forEach(function(section) {
      const data = d[section];
      if (!data || !data.categories) return;
      Object.keys(data.categories).forEach(function(cat) {
        const companies = data.categories[cat];
        Object.keys(companies).forEach(function(comp) {
          if (!bySupplier[comp]) bySupplier[comp] = [];
          companies[comp].forEach(function(item) {
            bySupplier[comp].push({ name: item.name, urgent: section === 'zero' });
          });
        });
      });
    });

    const suppliers = Object.keys(bySupplier);
    if (!suppliers.length) {
      sendTelegramStaff('🎉 مفيش نواقص دلوقتي — كل حاجة متوفرة!', chatId);
      return;
    }

    let msg = '📦 قائمة الطلبيات المقترحة (من النواقص)\n' + SEP + '\n';
    suppliers.forEach(function(comp) {
      msg += '\n🚚 ' + comp + ':\n';
      bySupplier[comp].forEach(function(item) {
        msg += (item.urgent ? '🔴 ' : '🟡 ') + item.name + '\n';
      });
    });
    msg += '\n' + SEP + '\n🔴 خلص خالص · 🟡 قرب يخلص\n\nراجعها وأكّدها بنفسك على أومت أو المورد المباشر.';

    sendTelegramStaff(msg, chatId);
  } catch(e) {
    sendTelegramStaff('⚠️ خطأ في تجهيز القائمة: ' + e.message, chatId);
  }
}
// ==== MODULE 15_tests_misc (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 12) اختبارات — شغّلهم من المحرر قبل ما تعتمد على البوت
// ===================================================================

// 🧪 اختبار (1): بيجرب الردود جوه المحرر — من غير تليجرام ولا ويبهوك ولا Deploy
function testBotNow() {
  const samples = ['اهلا', 'بنادول', 'سعر كاتافلام كام', 'شكرا', 'نقاطي كام'];
  samples.forEach(function(t) {
    Logger.log('────────────────');
    Logger.log('👤 العميل: ' + t);
    var reply;
    try {
      reply = tryLocalReply_(String(PERSONAL_CHAT), t, []);
    } catch (e) {
      reply = '❌ خطأ: ' + e.message;
    }
    Logger.log('🤖 البوت: ' + (reply || '(الرد ده محتاج الذكاء الاصطناعي)'));
  });
  Logger.log('────────────────');
  Logger.log('لو شفت ردود صح فوق ← الكود تمام، المشكلة في التوصيل.');
}

// 🧪 اختبار (2): بيبعتلك رسالة فعلية على تليجرام
function testSendToMe() {
  try {
    sendTelegramStaff('🧪 رسالة اختبار من الاسكربت — لو وصلتك يبقى الإرسال شغال', PERSONAL_CHAT);
    Logger.log('✅ اتبعتت — شوف تليجرام');
  } catch (e) {
    Logger.log('❌ فشل الإرسال: ' + e.message);
  }
}

function testGemini() {
  const result = callGemini('قول مرحبا بجملة قصيرة');
  Logger.log(result ? ('✅ جيميني شغال: ' + result) : '❌ جيميني مش شغال — راجع المفتاح في الـ Logs');
}

function testStockSearch() {
  const tests = ['بنادول', 'بانادول اكسترا', 'كاتافلام', 'البنادول', 'باراسيتامول'];
  tests.forEach(function(q) {
    const r = searchStock(q);
    Logger.log('🔎 "' + q + '" → ' + r.length + ' نتيجة');
    r.slice(0, 3).forEach(function(it) {
      Logger.log('    ' + it.name + ' | ' + it.price + ' ج | رصيد ' + it.stock);
    });
  });
}

function setupStaffTrigger() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    const name = t.getHandlerFunction();
    if (['checkStaffOrders', 'checkStaffMessages', 'sendMiddayReport', 'sendNightReport'].includes(name)) {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('checkStaffOrders').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('checkStaffMessages').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('sendNightReport').timeBased().atHour(0).everyDays(1).create();
}

function sendNightReport() {
  try { deduplicateStaffSheet(); } catch(e) { Logger.log('خطأ في التنظيف التلقائي: ' + e.message); }
  const yesterday = new Date(new Date().getTime() - 24 * 60 * 60 * 1000);
  const yDate = Utilities.formatDate(yesterday, 'Africa/Cairo', 'yyyy-MM-dd');
  const yDateStr = Utilities.formatDate(yesterday, 'Africa/Cairo', 'dd/MM/yyyy');
  getReportForDate(yDate, 'ملخص اليوم - ' + yDateStr, STAFF_GROUP);
  const firstOfMonth = yDate.substring(0, 7) + '-01';
  getReportForRange(firstOfMonth, yDate, 'الشهر حتى ' + yDateStr, STAFF_GROUP);
}

var CARE_WEIGHTS = {
  new_customers: 0.35,
  registration: 0.30,
  repeat: 0.20,
  low_returns: 0.15
};

function getConnecteamTimeClocks() {
  const url = 'https://api.connecteam.com/time-clock/v1/time-clocks';
  const res = UrlFetchApp.fetch(url, {
    headers: { 'X-API-KEY': CONNECTEAM_API_KEY },
    muteHttpExceptions: true
  });
  Logger.log(res.getContentText());
}

function connecteamReady_() {
  if (!CONNECTEAM_API_KEY || CONNECTEAM_API_KEY.indexOf('ضع_') === 0) return 'لسه محطتش مفتاح Connecteam API';
  if (!CONNECTEAM_TIME_CLOCK_ID || CONNECTEAM_TIME_CLOCK_ID.indexOf('ضع_') === 0) return 'لسه محطتش Time Clock ID';
  return null;
}
// ==== MODULE 20_bot_config (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 🤖 مساعد صيدلية السوسي — نسخة معاد بناؤها
//
// المبدأ الأساسي: الأسعار والتوافر بتتكتب من الكود حرفيًا من شيت المخزون.
// المودل بيصيغ الكلام بس، ولو حاول يذكر أي رقم مش موجود في المخزون
// بنرمي رده ونستخدم الرد المبني من البيانات. يعني مستحيل يخترع سعر.
// ===================================================================

const GEMINI_API_KEY = secret_('GEMINI_API_KEY');
const GEMINI_MODEL = 'gemini-3.5-flash-lite';  // الأسرع — الرد لازم يكون فوري
const STOCK_SHEET_ID = '1eOfouCRHpTpXNFSNS3nuz_3Vwj9siDiz0w6mY-zgEmo';

const PHARMACY_NAME = 'صيدلية السوسي';

// ---- إعدادات السياسة (غيّرها زي ما تحب) ----
const ALLOW_AUTO_ALTERNATIVES = false;  // false = البوت ميعرضش بديل من نفسه، يحوّلك
const MIN_EXPIRY_DAYS_TO_OFFER = 60;    // ميعرضش صنف صلاحيته أقل من كده
const LOW_STOCK_THRESHOLD = 1;          // أقل من علبة = "كمية قليلة"
const MAX_RESULTS_TO_SHOW = 4;          // أقصى عدد أصناف في الرد الواحد
const MIN_MATCH_SCORE = 60;             // أقل درجة تطابق نقبلها (أقل من كده = مش متوفر)
const MESSAGE_DEBOUNCE_MS = 2500;       // بيستنى ثانيتين ونص يجمّع الرسايل السريعة ورا بعض ("٣٢" ثم "لا") ويرد عليهم مرة واحدة
const STOCK_CACHE_MINUTES = 10;         // كام دقيقة نحتفظ بنسخة المخزون في الذاكرة

// ---- أسماء الشيتات الجديدة ----
const ORDERS_SHEET = 'طلبات العملاء';
const UNAVAILABLE_SHEET = 'طلبات غير متوفرة';
const QUOTES_LOG_SHEET = 'سجل أسعار البوت';

// ---- كلمات بتوقف البوت وتحوّل للدكتور فورًا ----
const ESCALATE_KEYWORDS = [
  'حامل','حمل','مرضعة','مرضع','رضاعة','رضيع','مولود','شهور','سنة ونص',
  'ضغط','سكري','سكر','قلب','كلى','كبد','صرع','غدة',
  'مضاد حيوي','مضاد حيوى','حقن','امبول','أمبول','روشتة','روشته','وصفة',
  'جرعة','جرعه','كام مرة','اخده ازاي','آخده','يضر','تفاعل','بديل ل'
];
// ==== MODULE 21_messaging (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 1) استقبال رسايل تليجرام — Webhook أو Polling
// ===================================================================

// بيتنادى من doPost لما تليجرام يبعت update (الوضع السريع)

/* ═══════════════════ 🟢 واتساب (WhatsApp Cloud API) ═══════════════════
   نفس البوت بالظبط: رسالة الواتساب بتتحوّل لشكل رسالة تليجرام وتدخل نفس المعالج،
   وأي رد رايح لشات بيبدأ بـ wa_ بيتبعت على الواتساب بدل تليجرام.
   الإعدادات في Script Properties: WA_TOKEN (التوكن — محدش يشوفه) · WA_PHONE_ID (اختياري). */
var WA_API = 'https://graph.facebook.com/v21.0/';
function waPhoneId_() { return aiKey_('WA_PHONE_ID') || '1321594684378624'; }
function waToken_() { return aiKey_('WA_TOKEN'); }
function isWa_(id) { return String(id || '').indexOf('wa_') === 0; }
/* ميتا بتشيل from (رقم الموبايل) لأصحاب اليوزرنيم وبتبعت from_user_id (BSUID زي US.1349...) بدله.
   معرّف العميل = الرقم لو موجود، وإلا الـ BSUID. */
/* بنرفض القيم الفاضية والنصوص undefined/null عشان منعملش شات wa_undefined */
function waCleanId_(v) {
  if (v && typeof v === 'object') v = v.wa_id || v.user_id || v.id || '';
  var s = String(v == null ? '' : v).trim();
  if (!s || s === 'undefined' || s === 'null' || s === 'NaN') return '';
  if (s.indexOf('wa_') === 0) s = s.slice(3);
  if (!s || s === 'undefined' || s === 'null' || s === 'NaN') return '';
  if (s.charAt(0) === '+') s = s.slice(1);
  var digits = s.replace(/[\s\-()]/g, '');
  if (/^\d{6,20}$/.test(digits)) return digits;
  return s;
}
function badChatId_(chatId) {
  var s = String(chatId == null ? '' : chatId).trim();
  if (!s || s === 'undefined' || s === 'null' || s === 'NaN') return true;
  return /^wa_([_.\-]*|undefined|null|NaN)$/.test(s);
}
function noteBadChatId_(where, chatId, extra) {
  try {
    PropertiesService.getScriptProperties().setProperty('WA_LAST_ERR',
      Utilities.formatDate(new Date(), 'Africa/Cairo', 'MM-dd HH:mm') + ' ' + where +
      ' chat=' + String(chatId) + ' ' + String(extra || '').slice(0, 280));
  } catch (e) {}
}
/* ميتا بتبعّت الرقم أو BSUID في حقول مختلفة حسب نوع الحساب */
function waSenderId_(m) {
  if (!m) return '';
  var cands = [m.from, m.from_user_id, m.user_id, m.sender, m.from_parent_user_id,
    m.identity && (m.identity.user_id || m.identity.id),
    m.context && (m.context.from_user_id || m.context.from)];
  for (var i = 0; i < cands.length; i++) {
    var id = waCleanId_(cands[i]);
    if (id) return id;
  }
  return '';
}
function waIsPhoneId_(id) { return /^\d{6,20}$/.test(String(id || '')); }
/* رقم → to ، BSUID → recipient */
function waTarget_(chatId) {
  var id = String(chatId).slice(3);
  return waIsPhoneId_(id) ? { to: id } : { recipient_type: 'individual', recipient: id };
}
function waChatLabel_(chatId) {
  var id = String(chatId).slice(3);
  return waIsPhoneId_(id) ? '+' + id : 'يوزرنيم واتساب (من غير رقم)';
}
function waVerifyToken_() {
  var P = PropertiesService.getScriptProperties(), v = P.getProperty('WA_VERIFY');
  if (!v) { v = Utilities.getUuid().replace(/-/g, ''); P.setProperty('WA_VERIFY', v); }
  return v;
}
function waInfo() {   /* للوحة: الحالة + اللي تحطه في Meta */
  return { ok: true, hasToken: !!waToken_(), phoneId: waPhoneId_(), verifyToken: waVerifyToken_(),
           callbackUrl: WEB_APP_URL, relayUrl: aiKey_('TG_RELAY_URL') || '',
           lastIn: aiKey_('WA_LAST_IN') || '', lastEcho: aiKey_('WA_LAST_ECHO') || '', lastField: aiKey_('WA_LAST_FIELD') || '', lastErr: aiKey_('WA_LAST_ERR') || '',
           wabaId: aiKey_('WA_WABA_ID') || '1121417500291242', wabaCustom: !!aiKey_('WA_WABA_ID'),
           museBridgeTokenSet: museWaTokenSet_() };
}
/* حفظ التوكن من اللوحة (بالرقم السري) — التوكن بيتكتب بس، عمره ما بيرجع للوحة */
function setWaConfig(d) {
  var P = PropertiesService.getScriptProperties();
  var tok = String(d.token || '').trim(), pid = String(d.phoneId || '').trim(), wid = String(d.wabaId || '').trim();
  if (tok) { if (!/^EAA[\w-]{20,}$/.test(tok)) return { ok: false, error: 'التوكن شكله غلط — لازم يبدأ بـ EAA' }; P.setProperty('WA_TOKEN', tok); }
  if (pid) { if (!/^\d{8,20}$/.test(pid)) return { ok: false, error: 'Phone number ID أرقام بس' }; P.setProperty('WA_PHONE_ID', pid); }
  if (wid) { if (!/^\d{8,20}$/.test(wid)) return { ok: false, error: 'WABA ID أرقام بس' }; P.setProperty('WA_WABA_ID', wid); }
  P.deleteProperty('WA_LAST_ERR');
  return { ok: true };
}
/* ربط حساب الواتساب (WABA) بالتطبيق عشان ميتا تبعت الرسايل للويبهوك + فحص */
function waSubscribe() {
  var tok = waToken_(); if (!tok) return { ok: false, error: 'التوكن مش متحط' };
  var waba = aiKey_('WA_WABA_ID') || '1121417500291242', H = { Authorization: 'Bearer ' + tok };
  var r = UrlFetchApp.fetch(WA_API + waba + '/subscribed_apps', { method: 'post', headers: H, muteHttpExceptions: true });
  var g = UrlFetchApp.fetch(WA_API + waba + '/subscribed_apps', { headers: H, muteHttpExceptions: true });
  var ok = r.getResponseCode() === 200, list = [];
  try { list = (JSON.parse(g.getContentText()).data || []).map(function (a) { return (a.whatsapp_business_api_data && a.whatsapp_business_api_data.name) || a.name || '?'; }); } catch (e) {}
  return { ok: ok, apps: list, error: ok ? '' : r.getContentText().slice(0, 300) };
}
function waCall_(path, body) {
  var tok = waToken_();
  if (!tok) return { ok: false, description: 'WA_TOKEN مش متحط في إعدادات السيرفر' };
  try {
    var r = UrlFetchApp.fetch(WA_API + path, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify(body) });
    var d = {}; try { d = JSON.parse(r.getContentText()); } catch (e) {}
    if (r.getResponseCode() !== 200) {
      var why = (d.error && (d.error.error_user_msg || d.error.message)) || ('HTTP ' + r.getResponseCode());
      if (d.error && d.error.code === 131047) why = 'فات أكتر من 24 ساعة على آخر رسالة من العميل — واتساب مش بيسمح برسالة عادية';
      PropertiesService.getScriptProperties().setProperty('WA_LAST_ERR', Utilities.formatDate(new Date(), 'Africa/Cairo', 'MM-dd HH:mm') + ' ' + why);
      return { ok: false, description: why };
    }
    var mid = (d.messages && d.messages[0] && d.messages[0].id) || '';
    /* رسالة البوت من الـ API — لو ميتا رجّعتها إيكو منسجّلهاش تاني كأنها رد الصيدلي */
    if (mid && body && body.type) { try { CacheService.getScriptCache().put('wamout_' + mid, '1', 21600); } catch (eO) {} }
    if (mid && body && body.type) novaWaForwardOut_(body, mid, path);
    return { ok: true, result: { message_id: mid } };
  } catch (e) { return { ok: false, description: e.message }; }
}
/* بيبعت نص (ومعاه أزرار تليجرام بعد تحويلها لأزرار واتساب) */
function waSend_(chatId, text, markup, staff) {
  if (holdBlocksBotSend_(chatId, text, staff)) { Logger.log('hold: منع رد البوت ' + chatId); return { ok: false, description: 'hold' }; }
  var tgt = waTarget_(chatId), body = String(text == null ? '' : text).slice(0, 4000), btns = [], extra = '';
  if (markup && markup.inline_keyboard) markup.inline_keyboard.forEach(function (row) { row.forEach(function (b) {
    if (b.callback_data) btns.push({ id: b.callback_data, title: b.text });
    else if (b.url) extra += '\n' + b.text + ': ' + b.url;
  }); });
  if (markup && markup.keyboard) markup.keyboard.forEach(function (row) { row.forEach(function (b) {
    var tx = typeof b === 'string' ? b : b.text;
    if (b.request_location) extra += '\n📍 لإرسال موقعك: دوس 📎 ← الموقع (Location)';
    else if (!b.request_contact && tx) btns.push({ id: 'kb:' + tx, title: tx });
  }); });
  body = (body + extra).trim() || '.';
  var clean = function (s, n) { return String(s).replace(/\s+/g, ' ').trim().slice(0, n); };
  var mk = function (o) { o.messaging_product = 'whatsapp'; Object.keys(tgt).forEach(function (k) { o[k] = tgt[k]; }); return o; };
  if (btns.length && btns.length <= 3)
    return waCall_(waPhoneId_() + '/messages', mk({ type: 'interactive',
      interactive: { type: 'button', body: { text: body.slice(0, 1024) },
        action: { buttons: btns.map(function (b) { return { type: 'reply', reply: { id: String(b.id).slice(0, 256), title: clean(b.title, 20) } }; }) } } }));
  if (btns.length)
    return waCall_(waPhoneId_() + '/messages', mk({ type: 'interactive',
      interactive: { type: 'list', body: { text: body.slice(0, 1024) },
        action: { button: 'اختار من هنا', sections: [{ title: 'الاختيارات', rows: btns.slice(0, 10).map(function (b) { return { id: String(b.id).slice(0, 200), title: clean(b.title, 24) }; }) }] } } }));
  return waCall_(waPhoneId_() + '/messages', mk({ type: 'text', text: { body: body, preview_url: true } }));
}
/* "بيكتب..." + علامة القراية على آخر رسالة من العميل */
function waTyping_(chatId) {
  var mid = CacheService.getScriptCache().get('walast_' + chatId);
  if (mid) waCall_(waPhoneId_() + '/messages', { messaging_product: 'whatsapp', status: 'read', message_id: mid, typing_indicator: { type: 'text' } });
}
/* تحميل صورة/فويس من واتساب */
function waMediaBlob_(mediaId) {
  var tok = waToken_(); if (!tok) return null;
  try {
    var m = JSON.parse(UrlFetchApp.fetch(WA_API + mediaId, { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true }).getContentText());
    if (!m.url) return null;
    return UrlFetchApp.fetch(m.url, { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true }).getBlob();
  } catch (e) { Logger.log('waMedia: ' + e.message); return null; }
}
/* ملف من تليجرام أو واتساب (file_id بيبدأ بـ wa: لو واتساب) */
function tgFileBlob_(fileId) {
  if (String(fileId).indexOf('wa:') === 0) return waMediaBlob_(String(fileId).slice(3));
  var f = tgApi_('getFile', { file_id: fileId });
  if (!f || !f.ok || !f.result || !f.result.file_path) return null;
  return UrlFetchApp.fetch('https://api.telegram.org/file/bot' + BOT_TOKEN + '/' + f.result.file_path, { muteHttpExceptions: true }).getBlob();
}
/* صورة العميل من واتساب → تتبعتلك على تليجرام (بدل forwardMessage) */
function waForwardToStaff_(chatId, n) {
  var mid = CacheService.getScriptCache().get('wamid_' + chatId + '_' + n); if (!mid) return { ok: false };
  var blob = waMediaBlob_(mid); if (!blob) return { ok: false };
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendPhoto', { method: 'post', muteHttpExceptions: true,
      payload: { chat_id: String(PERSONAL_CHAT), caption: '🟢 صورة من واتساب — ' + (getKnownCustomerName_(chatId) || waChatLabel_(chatId)) + '\n[#c' + chatId + ']', photo: blob.setName('p.jpg') } });
  } catch (e) {}
  return { ok: true };
}
function waSeq_(chatId) {   /* رقم مسلسل لكل رسالة (الألبومات محتاجة أرقام متتالية) */
  var c = CacheService.getScriptCache(), k = 'waseq_' + chatId, n = (parseInt(c.get(k), 10) || 1000) + 1;
  c.put(k, String(n), 21600); return n;
}

function handleWhatsAppWebhook_(data) {
  (data.entry || []).forEach(function (en) { (en.changes || []).forEach(function (ch) {
    var v = ch.value || {};
    try { PropertiesService.getScriptProperties().setProperty('WA_LAST_FIELD', Utilities.formatDate(new Date(), 'Africa/Cairo', 'MM-dd HH:mm') + ' ' + String(ch.field || '?')); } catch (eF) {}   /* تشخيص: أنهي حقول ميتا بتوصل فعلًا */
    /* رد الصيدلي من تطبيق واتساب (تعايش). statuses و message_echoes (رسايل البوت من الـ API) مش هنا — منقراهمش ومش بنرد عليهم. */
    if (ch.field === 'smb_message_echoes') {
      (v.message_echoes || []).forEach(function (m) { try { waEcho_(m); } catch (e) { Logger.log('خطأ إيكو واتساب: ' + e.message); } });
      return;
    }
    var names = {};
    (v.contacts || []).forEach(function (c) {
      var nm = c.profile && (c.profile.name || c.profile.username);
      if (c.wa_id) names[c.wa_id] = nm;
      if (c.user_id) names[c.user_id] = nm;
    });
    (v.messages || []).forEach(function (m) {
      var nm = names[waSenderId_(m)] || names[m.from_user_id] || '';
      try { waOne_(m, nm); } catch (e) { Logger.log('خطأ واتساب: ' + e.message); }
      finally { novaWaForwardIn_(m, nm, v.metadata && v.metadata.phone_number_id); }
    });
    try { waHandleStatuses_(v.statuses); } catch (eS) { Logger.log('statuses: ' + eS.message); } /* «failed» بس → ملاحظة في NOVA */
  }); });
}
/* معرّف العميل في الإيكو لازم يطابق شات الرسالة الواردة (رقم من غير +، أو نفس الـ BSUID) */
function waEchoPeer_(mOrRaw) {
  if (mOrRaw && typeof mOrRaw === 'object') {
    var cands = [mOrRaw.to, mOrRaw.to_user_id, mOrRaw.recipient_user_id, mOrRaw.recipient, mOrRaw.to_parent_user_id];
    for (var i = 0; i < cands.length; i++) {
      var id = waCleanId_(cands[i]);
      if (id) return id;
    }
    return '';
  }
  return waCleanId_(mOrRaw);
}
function waEchoCap_(obj) {
  var c = obj && obj.caption ? String(obj.caption).trim() : '';
  return c ? ' ' + c : '';
}
/* نص الإيكو للسجل: النص نفسه، وغير النص اختصار قصير. التعديل بيتردّ على الرسالة الجديدة. */
function waEchoBody_(m) {
  if (!m) return '';
  if (m.type === 'edit') return waEchoBody_(m.edit && m.edit.message);
  if (m.type === 'revoke') return '[اتمسحت]';
  if (m.type === 'text') return String((m.text && m.text.body) || '').trim();
  if (m.type === 'button') return String((m.button && m.button.text) || '').trim() || '[زرار]';
  if (m.type === 'image') return '[صورة]' + waEchoCap_(m.image);
  if (m.type === 'video') return '[فيديو]' + waEchoCap_(m.video);
  if (m.type === 'audio' || m.type === 'voice') return '[صوت]';
  if (m.type === 'document') return '[ملف]' + waEchoCap_(m.document);
  if (m.type === 'sticker') return '[ملصق]';
  if (m.type === 'location') return '[موقع]';
  if (m.type === 'contacts') return '[جهة اتصال]';
  if (m.type === 'interactive') return '[رسالة]';
  if (m.type === 'reaction' || m.type === 'unsupported' || m.type === 'system') return '';
  return '[رسالة]';
}
/* إيكو تطبيق الواتساب: نسجّله على شات العميل بدور الصيدلي، والبوت ميردّش. */
function waEcho_(m) {
  if (!m) return;
  try { PropertiesService.getScriptProperties().setProperty('WA_LAST_ECHO', Utilities.formatDate(new Date(), 'Africa/Cairo', 'MM-dd HH:mm') + ' ' + String(m.type || '?')); } catch (eE) {}   /* تشخيص: آخر رد وصل من تطبيق الواتساب */
  var cache = CacheService.getScriptCache(), id = String(m.id || '');
  if (id && (cache.get('wamout_' + id) || cache.get('wam_' + id))) return;
  var orig = (m.edit && m.edit.original_message_id) || (m.revoke && m.revoke.original_message_id) || '';
  if (orig && cache.get('wamout_' + orig)) return;       /* تعديل/مسح لرسالة البوت نفسه */
  if (id) cache.put('wam_' + id, '1', 21600);
  var peer = waEchoPeer_(m), body = waEchoBody_(m);
  if (!body) return;
  if (!peer || badChatId_('wa_' + peer)) {
    noteBadChatId_('waEcho', 'wa_' + peer, JSON.stringify(m).slice(0, 300));
    return;
  }
  var chatId = 'wa_' + peer, stamp = m.timestamp ? cairoStamp_(m.timestamp) : '';
  var rows = [['pharm', body, stamp]];
  if (holdEcho_(chatId)) rows.push(['sys', 'الصيدلي رد من الواتساب — البوت ساكت ٣٠ دقيقة', stamp]);
  logChatRows_(chatId, rows);
  /* رد الصيدلي من تطبيق الواتساب = الخلاصة اتقفلت، منسيبش تنبيه "مستني رد" */
  clearHandoff_(chatId);
}
function waOne_(m, pname) {
  var cache = CacheService.getScriptCache();
  if (cache.get('wam_' + m.id)) return;                    /* ميتا بتعيد نفس الرسالة أحيانًا */
  if (m.id && cache.get('wamout_' + m.id)) return;         /* رسالة البوت من الـ API — مش عميل ومش هنرد عليها */
  cache.put('wam_' + m.id, '1', 21600);
  var sid = waSenderId_(m), P = PropertiesService.getScriptProperties();
  if (!sid || badChatId_('wa_' + sid)) {   /* مفيش رقم ولا BSUID — منحفظ الشكل عشان نشخّصه، ومنعملش شات اسمه wa_undefined */
    noteBadChatId_('waOne', 'wa_' + sid, JSON.stringify(m).slice(0, 300));
    return;
  }
  var chatId = 'wa_' + sid;
  P.setProperty('WA_LAST_IN', Utilities.formatDate(new Date(), 'Africa/Cairo', 'MM-dd HH:mm') + ' ' + m.type);
  cache.put('walast_' + chatId, m.id, 86400);
  /* رقم العميل معروف ومتأكد منه من واتساب نفسه — مفيش "سجّل رقمك".
     لو العميل بيوزرنيم ومفيش رقم (BSUID بس) بنسيب البوت يطلب الرقم بالطريقة العادية. */
  if (waIsPhoneId_(sid) && !P.getProperty('vphone_' + chatId)) {
    var vp = canonicalEgyptPhone_('+' + sid) || ('+' + sid);
    P.setProperty('vphone_' + chatId, vp); saveCustomerPhone_(chatId, vp);
  }
  /* تسلسل الألبوم بس. منستناش قفل السكربت خمس ثواني: التريجر الحي بيمسكه وهو بيقرأ المبيعات.
     لو القفل مش فاضي الرسالة بتكمل وتتسجل — مش بتترمي. */
  var lock = LockService.getScriptLock(), gotSeq = false;
  try { gotSeq = lock.tryLock(250); } catch (eL) {}
  var n = waSeq_(chatId);
  if (gotSeq) { try { lock.releaseLock(); } catch (e) {} }
  var msg = { message_id: n, chat: { id: chatId, type: 'private' }, from: { id: chatId, first_name: pname || '' } };
  if (m.timestamp) {
    var ts = parseInt(m.timestamp, 10);
    if (ts > 1000000000000) ts = Math.floor(ts / 1000);
    if (ts > 1000000000) msg.date = ts;
  }
  if (m.type === 'text') msg.text = m.text.body;
  else if (m.type === 'button') msg.text = m.button.text;
  else if (m.type === 'interactive') {
    var r = m.interactive.button_reply || m.interactive.list_reply || {};
    if (String(r.id).indexOf('kb:') === 0) msg.text = String(r.id).slice(3);
    else { handleCallback_({ id: 'wa', data: r.id, from: { id: chatId }, message: { chat: { id: chatId }, message_id: n } }); return; }
  }
  else if (m.type === 'image' || (m.type === 'document' && /^image\//.test(m.document.mime_type || ''))) {
    var md = m.image || m.document;
    cache.put('wamid_' + chatId + '_' + n, md.id, 21600);
    msg.photo = [{ file_id: 'wa:' + md.id }];
    if (md.caption) msg.caption = md.caption;
    /* الصور اللي بتيجي ورا بعض في أقل من 20 ثانية = ألبوم واحد */
    var gk = 'wagrp_' + chatId, g = cache.get(gk) || (chatId + '_' + n);
    cache.put(gk, g, 20); msg.media_group_id = g;
  }
  else if (m.type === 'audio') msg.voice = { file_id: 'wa:' + m.audio.id, mime_type: m.audio.mime_type || 'audio/ogg', duration: 0 };
  else if (m.type === 'location') msg.location = { latitude: m.location.latitude, longitude: m.location.longitude };
  else if (m.type === 'reaction' || m.type === 'unsupported') return;
  else {
    var fileLabel = '[' + (m.type || 'ملف') + ']';
    if (holdOn_(chatId)) {
      try {
        var mediaObj = m[m.type];
        if (mediaObj && mediaObj.id) {
          var fblob = waMediaBlob_(mediaObj.id);
          if (fblob) UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendDocument', {
            method: 'post', muteHttpExceptions: true,
            payload: { chat_id: String(PERSONAL_CHAT), document: fblob.setName('file'),
              caption: fileLabel + '\n[#c' + chatId + ']' } });
        }
      } catch (eFile) {}
      heldSilence_(chatId, fileLabel, msg.date);
      return;
    }
    var fileNote = 'وصلنا 🌿 للأسف مش بنقدر نفتح النوع ده من الملفات — ممكن حضرتك تكتب طلبك أو تبعت صورة؟';
    waSend_(chatId, fileNote);
    saveConversationTurn(chatId, fileLabel, fileNote, 'bot', msg.date);
    return;
  }
  /* أوامر الدكتور من رقمه على الواتساب (bottest / botoff / boton) — متتعاملش كسؤال عميل */
  if (msg.text && waOwnerCmd_(chatId, msg.text)) return;
  handleCustomerMessage(chatId, msg);
}

function handleTelegramWebhook_(update) {
  try {
    // 🧹 تنظيف تلقائي مرة واحدة بعد كل نسخة جديدة:
    // بيفضّي أي رسايل قديمة متراكمة عند تليجرام عشان البوت ميردش على كلام قديم
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty('queueCleared') !== 'yes') {
      props.setProperty('queueCleared', 'yes');
      try {
        if (WEB_APP_URL && WEB_APP_URL.indexOf('/exec') !== -1) {
          UrlFetchApp.fetch(
            'https://api.telegram.org/bot' + BOT_TOKEN +
            '/setWebhook?drop_pending_updates=true&url=' + encodeURIComponent(tgHookUrl_()),
            { muteHttpExceptions: true });
        }
      } catch (e) {}
      return; // الرسالة دي من الطابور القديم — بنسيبها
    }

    routeTelegramUpdate_(update);
  } catch (e) {
    Logger.log('خطأ handleTelegramWebhook_: ' + e.message);
  }
}

// الوضع القديم (تريجر كل دقيقة) — بيفضل شغال كخطة احتياطية
function checkStaffMessages() {
  try {
    const props = PropertiesService.getScriptProperties();
    if (props.getProperty('telegramWebhookOn') === 'yes') return; // الويبهوك شغال، مش محتاجين polling

    const lastUpdateId = parseInt(props.getProperty('lastStaffUpdateId') || '0');
    const url = 'https://api.telegram.org/bot' + BOT_TOKEN + '/getUpdates?offset=' + (lastUpdateId + 1) + '&timeout=0';
    const response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    const data = JSON.parse(response.getContentText());
    if (!data.ok || !data.result || data.result.length === 0) return;

    for (let update of data.result) {
      props.setProperty('lastStaffUpdateId', String(update.update_id));
      routeTelegramUpdate_(update);
    }
  } catch (e) {
    Logger.log('خطأ checkStaffMessages: ' + e.message);
  }
}

// بيوزّع أي update على المكان الصح
function routeTelegramUpdate_(update) {
  if (update && update.callback_query) {
    var cdk = 'tgu_' + update.update_id, cc = CacheService.getScriptCache();
    if (cc.get(cdk)) return;
    cc.put(cdk, '1', 3600);
    var cqc = update.callback_query.message && update.callback_query.message.chat;
    if (cqc && cqc.type === 'private') handleCallback_(update.callback_query);
    return;
  }
  if (!update || !update.message) return;

  // منع معالجة نفس الرسالة مرتين
  const cache = CacheService.getScriptCache();
  const dedupKey = 'tgu_' + update.update_id;
  if (cache.get(dedupKey)) return;
  cache.put(dedupKey, '1', 3600);

  const msg = update.message;
  const chatId = String(msg.chat.id);
  const text = (msg.text || '').trim();

  /* وقف/تشغيل بوت الواتساب من شات الصيدلي، حتى لو الأمر Reply على رسالة عميل */
  if (botToggleCmd_(chatId, text)) return;

  // (أ) رد الدكتور على سؤال عميل — يتبعت للعميل باسم الصيدلية
  if (msg.reply_to_message && chatId === String(PERSONAL_CHAT)) {
    if (relayDoctorReply_(msg)) return;
  }

  // (ب) أوامر الموظفين (نفس القديم بالظبط)
  if (handleStaffCommand_(chatId, text)) return;

  // (ج) رسالة عميل عادية
  if (msg.chat && msg.chat.type === 'private' && chatId !== String(PERSONAL_CHAT)) {
    handleCustomerMessage(chatId, msg);
  }
}

// أوامر الموظفين — اترجعت زي ما هي
function handleStaffCommand_(chatId, text) {
  const props = PropertiesService.getScriptProperties();

  if (text === 'موظفين') {
    sendTelegramStaff(
      '📊 تقرير الموظفين\n' + SEP + '\nاختار الفترة:\n\n' +
      '0️⃣ اليوم\n1️⃣ أمس\n2️⃣ هذا الأسبوع\n3️⃣ هذا الشهر\n4️⃣ فترة محددة',
      chatId
    );
    props.setProperty('waitingStaffReport_' + chatId, 'period');
    return true;
  }

  if (text === 'النواقص' || text === 'طلبيات') {
    sendTelegramStaff('⏳ جاري تجهيز قائمة الطلبيات من النواقص...', chatId);
    sendOrderSuggestion(chatId);
    return true;
  }

  const waiting = props.getProperty('waitingStaffReport_' + chatId);

  if (waiting === 'period') {
    const now = new Date();
    const today = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
    const dateStr = Utilities.formatDate(now, 'Africa/Cairo', 'dd/MM/yyyy');

    if (text === '0') {
      props.deleteProperty('waitingStaffReport_' + chatId);
      sendTelegramStaff('⏳ جاري تجهيز التقرير...', chatId);
      getReportForDate(today, 'اليوم - ' + dateStr, chatId);
    } else if (text === '1') {
      props.deleteProperty('waitingStaffReport_' + chatId);
      sendTelegramStaff('⏳ جاري تجهيز التقرير...', chatId);
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const yDate = Utilities.formatDate(yesterday, 'Africa/Cairo', 'yyyy-MM-dd');
      const yDateStr = Utilities.formatDate(yesterday, 'Africa/Cairo', 'dd/MM/yyyy');
      getReportForDate(yDate, 'أمس - ' + yDateStr, chatId);
    } else if (text === '2') {
      props.deleteProperty('waitingStaffReport_' + chatId);
      sendTelegramStaff('⏳ جاري تجهيز التقرير...', chatId);
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const wDate = Utilities.formatDate(weekAgo, 'Africa/Cairo', 'yyyy-MM-dd');
      getReportForRange(wDate, today, 'الأسبوع حتى ' + dateStr, chatId);
    } else if (text === '3') {
      props.deleteProperty('waitingStaffReport_' + chatId);
      sendTelegramStaff('⏳ جاري تجهيز التقرير...', chatId);
      const firstOfMonth = today.substring(0, 7) + '-01';
      getReportForRange(firstOfMonth, today, 'الشهر حتى ' + dateStr, chatId);
    } else if (text === '4') {
      props.setProperty('waitingStaffReport_' + chatId, 'custom_date');
      sendTelegramStaff('ابعت الفترة بالشكل ده:\n01/06/2026 - 27/06/2026', chatId);
    }
    return true;
  }

  if (waiting === 'custom_date') {
    props.deleteProperty('waitingStaffReport_' + chatId);
    try {
      const parts = text.split('-').map(function(p){ return p.trim(); });
      const fromParts = parts[0].split('/');
      const toParts = parts[1].split('/');
      const fromDate = fromParts[2] + '-' + fromParts[1] + '-' + fromParts[0];
      const toDate = toParts[2] + '-' + toParts[1] + '-' + toParts[0];
      sendTelegramStaff('⏳ جاري تجهيز التقرير...', chatId);
      getReportForRange(fromDate, toDate, parts[0] + ' - ' + parts[1], chatId);
    } catch (e) {
      sendTelegramStaff('⚠️ صيغة غلط - ابعت كده:\n01/06/2026 - 27/06/2026', chatId);
    }
    return true;
  }

  return false;
}

// ==== MODULE 22_handoff (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 2) تحويل السؤال للدكتور والرد عليه
// ===================================================================

// بيبعتلك السؤال ومعاه علامة مخفية فيها رقم شات العميل
function clearHandoff_(chatId) {
  if (!chatId || badChatId_(chatId)) return;
  var P = PropertiesService.getScriptProperties();
  P.deleteProperty('escp_' + chatId);
  P.deleteProperty('escmid_' + chatId);
  P.deleteProperty('escr_' + chatId);
}
function escalateToDoctor_(customerChatId, customerText, reason) {
  if (badChatId_(customerChatId)) { noteBadChatId_('escalate', customerChatId, reason); return; }
  const name = getKnownCustomerName_(customerChatId);
  const who = name ? (name + ' ') : '';
  const vph = getVerifiedPhone_(customerChatId);
  const txt = '⚕️ سؤال محتاج ردك\n' + SEP + '\n' +
    who + (vph ? '📱 ' + vph + ' ' : '') + '(chat: ' + customerChatId + ')\n' +
    'السبب: ' + reason + '\n\n' +
    '"' + String(customerText || '').slice(0, 2500) + '"\n\n' +
    '↩️ اعمل Reply على الرسالة دي وأنا هوصّل ردك للعميل.\n' +
    '[#c' + customerChatId + ']';
  var PR = PropertiesService.getScriptProperties();
  try {   /* لو فيه تنبيه لنفس العميل لسه من غير رد (آخر 15 دقيقة): بنضيف الرسالة الجديدة عليه بدل تنبيه جديد */
    var st = JSON.parse(PR.getProperty('escmid_' + customerChatId) || 'null');
    var urgent = /🚨|صورة|روشتة/.test(String(reason));
    if (st && st.mid && !urgent && PR.getProperty('escp_' + customerChatId) && (Date.now() - st.at) < 15 * 60000) {
      var nt = st.txt + '\n➕ ' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'HH:mm') + ' — "' + String(customerText || '').slice(0, 300) + '"  (' + reason + ')';
      if (nt.length < 3800) {
        var er = tgApi_('editMessageText', { chat_id: PERSONAL_CHAT, message_id: st.mid, text: nt, reply_markup: holdKb_(customerChatId, holdOn_(customerChatId)) });
        if (er && er.ok) {
          st.txt = nt; PR.setProperty('escmid_' + customerChatId, JSON.stringify(st));
          logChatRows_(customerChatId, [['sys', '⚕️ اتضاف لنفس التنبيه — ' + reason]]);
          return;
        }
      }
    }
  } catch (eM) {}
  const r = tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, text: txt, reply_markup: holdKb_(customerChatId, holdOn_(customerChatId)) });
  try { if (r && r.ok && r.result) PR.setProperty('escmid_' + customerChatId, JSON.stringify({ mid: r.result.message_id, at: Date.now(), txt: txt })); } catch (eS) {}
  try {   /* 🔴 محتاج رد — بيظهر في صفحة المحادثات لحد ما ترد */
    PropertiesService.getScriptProperties().setProperty('escp_' + customerChatId, Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
    PropertiesService.getScriptProperties().deleteProperty('escr_' + customerChatId);
    logChatRows_(customerChatId, [['sys', '⚕️ اتحوّل للصيدلي — ' + reason]]);
  } catch (eL) {}
  if (!r || !r.ok) sendTelegramStaff(txt, PERSONAL_CHAT);
}

// لما تعمل Reply، بناخد ردك ونبعته للعميل باسم الصيدلية
function relayDoctorReply_(msg) {
  try {
    const original = msg.reply_to_message.text || '';
    const m = original.match(/\[#c(-?\d+|wa_[\w.]+)\]/);
    if (!m) return false;

    const customerChatId = m[1];
    const doctorText = (msg.text || '').trim();
    if (!doctorText) return false;

    sendTelegramStaff(doctorText, customerChatId, true); /* رد موظف: النص زي ما هو، من غير بادئة */
    saveConversationTurn(customerChatId, '[سؤال محوّل للدكتور]', doctorText, 'pharm');
    clearHandoff_(customerChatId);
    sendTelegramStaff('✅ اتبعت للعميل.', PERSONAL_CHAT);
    return true;
  } catch (e) {
    Logger.log('خطأ relayDoctorReply_: ' + e.message);
    return false;
  }
}
// ==== MODULE 23_ai (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 5) جيميني — مع حارس يمنع اختراع الأرقام
// ===================================================================

/* ═══ اختيار موديل الذكاء الاصطناعي ═══
   بيتظبط من لوحة التحكم (⚙️ ← الذكاء الاصطناعي) — مش محتاج تفتح الكود.
   المفاتيح بتتحفظ في Script properties على السيرفر، ومش بتظهر في أي صفحة.
   لو الموديل المختار فشل أو مفتاحه مش موجود → البوت بيرجع لـ Gemini تلقائيًا. */
const AI_PROVIDER = 'claude';   // الافتراضي لو لسه متظبطش من اللوحة
var AI_KEYS = { claude: 'CLAUDE_API_KEY', grok: 'GROK_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };
var AI_DEFAULTS = {
  claude: { bot: 'claude-haiku-5-5', dose: 'claude-sonnet-5-5' },
  grok:   { bot: 'grok-4',           dose: 'grok-4' },
  openai: { bot: 'gpt-4.1-mini',     dose: 'gpt-4.1' },
  gemini: { bot: 'gemini-3.5-flash',  dose: 'gemini-3.5-flash' }   /* أقوى موديل مجاني — لو مش متاح بيرجع لـ flash-lite لوحده */
};

function aiKey_(name) {
  try { return PropertiesService.getScriptProperties().getProperty(name) || ''; } catch (e) { return ''; }
}
function aiCfg_() {
  var P = PropertiesService.getScriptProperties();
  var pr = P.getProperty('AI_PROVIDER') || AI_PROVIDER;
  if (!AI_DEFAULTS[pr]) pr = 'claude';
  var key = aiKey_(AI_KEYS[pr]) || (pr === 'gemini' ? GEMINI_API_KEY : '');
  return { provider: pr, key: key,
           bot: P.getProperty('AI_BOT_MODEL') || AI_DEFAULTS[pr].bot,
           dose: P.getProperty('AI_DOSE_MODEL') || AI_DEFAULTS[pr].dose };
}

/* ═══ عدّاد استهلاك الذكاء الاصطناعي ═══
   بيتسجل لكل نداء: عدد التوكنز (داخل/خارج) حسب النوع (بوت/جرعات/اختبار) والموديل، لكل شهر ولكل يوم.
   التكلفة تقديرية من أسعار Anthropic الرسمية (دولار لكل مليون توكن). باقي المزودين بنعرض التوكنز بس. */
var AI_PRICES = { 'claude-haiku-5-5': [0.10, 0.50], 'claude-sonnet-5-5': [2, 10], 'claude-opus-5-5': [4, 20],
                  'claude-haiku-4-5': [1, 5] };
function aiCost_(model, tin, tout) {
  var p = AI_PRICES[model]; if (!p) return null;
  return (tin * p[0] + tout * p[1]) / 1e6;
}
function aiTrack_(kind, model, tin, tout) {
  if (!tin && !tout) return;
  var lock = LockService.getScriptLock();
  try { if (!lock.tryLock(3000)) return; } catch (e) { return; }
  try {
    var P = PropertiesService.getScriptProperties(), now = new Date();
    var mk = 'AI_USE_' + Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM');
    var day = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
    var u = {}; try { u = JSON.parse(P.getProperty(mk) || '{}'); } catch (e) {}
    var c = aiCost_(model, tin, tout);
    function add(o) { o.calls = (o.calls || 0) + 1; o.in = (o.in || 0) + tin; o.out = (o.out || 0) + tout;
                      if (c !== null) o.cost = Math.round(((o.cost || 0) + c) * 1e6) / 1e6; else o.unpriced = true; }
    add(u.total = u.total || {});
    u.kinds = u.kinds || {}; add(u.kinds[kind] = u.kinds[kind] || {});
    u.models = u.models || {}; add(u.models[model] = u.models[model] || {});
    u.days = u.days || {}; add(u.days[day] = u.days[day] || {});
    var ks = Object.keys(u.days).sort(); while (ks.length > 35) delete u.days[ks.shift()];
    P.setProperty(mk, JSON.stringify(u));
  } catch (e) {} finally { try { lock.releaseLock(); } catch (e2) {} }
}
function getAiUsage() {
  var P = PropertiesService.getScriptProperties(), now = new Date();
  var mk = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM');
  var prev = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth() - 1, 15), 'Africa/Cairo', 'yyyy-MM');
  var day = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
  function rd(k) { try { return JSON.parse(P.getProperty('AI_USE_' + k) || '{}'); } catch (e) { return {}; } }
  var cur = rd(mk), last = rd(prev);
  return { ok: true, month: mk, today: (cur.days || {})[day] || {}, current: cur, lastMonth: { month: prev, total: last.total || {} },
           provider: aiCfg_().provider, budget: parseFloat(P.getProperty('AI_BUDGET') || '0') || 0 };
}

/* نداء واحد لأي مزوّد — بيرجع النص أو null */
/* لو فيه حد أقصى شهري واتعدّى → نوقف الموديل المدفوع (البوت بيكمّل على Gemini الاحتياطي) */
function aiOverBudget_() {
  try {
    var P = PropertiesService.getScriptProperties(), b = parseFloat(P.getProperty('AI_BUDGET') || '0');
    if (!b) return false;
    var u = JSON.parse(P.getProperty('AI_USE_' + Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM')) || '{}');
    return ((u.total && u.total.cost) || 0) >= b;
  } catch (e) { return false; }
}
var AI_LAST_ERR = '';
function aiCall_(provider, key, model, prompt, maxTokens, kind) {
  if (!key) return null;
  if (provider !== 'gemini' && aiOverBudget_()) { Logger.log('الحد الأقصى الشهري للذكاء الاصطناعي اتعدّى'); return null; }
  try {
    var res, d;
    if (provider === 'claude') {
      res = UrlFetchApp.fetch('https://api.anthropic.com/v1/messages', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        payload: JSON.stringify({ model: model, max_tokens: maxTokens || 600, messages: [{ role: 'user', content: prompt }] }) });
      if (res.getResponseCode() !== 200) { AI_LAST_ERR = 'Claude ' + res.getResponseCode(); Logger.log('Claude ' + res.getResponseCode() + ': ' + res.getContentText().substring(0, 300)); return null; }
      d = JSON.parse(res.getContentText());
      if (d.usage) aiTrack_(kind || 'bot', model, d.usage.input_tokens || 0, d.usage.output_tokens || 0);
      return (d.content || []).filter(function (c) { return c.type === 'text'; }).map(function (c) { return c.text; }).join('') || null;
    }
    if (provider === 'grok' || provider === 'openai') {
      var url = provider === 'grok' ? 'https://api.x.ai/v1/chat/completions' : 'https://api.openai.com/v1/chat/completions';
      res = UrlFetchApp.fetch(url, {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { Authorization: 'Bearer ' + key },
        payload: JSON.stringify({ model: model, messages: [{ role: 'user', content: prompt }] }) });
      if (res.getResponseCode() !== 200) { AI_LAST_ERR = provider + ' ' + res.getResponseCode(); Logger.log(provider + ' ' + res.getResponseCode() + ': ' + res.getContentText().substring(0, 300)); return null; }
      d = JSON.parse(res.getContentText());
      if (d.usage) aiTrack_(kind || 'bot', model, d.usage.prompt_tokens || 0, d.usage.completion_tokens || 0);
      return (d.choices && d.choices[0] && d.choices[0].message && d.choices[0].message.content) || null;
    }
    if (provider === 'gemini') {
      res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { 'x-goog-api-key': key },
        payload: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }],
          generationConfig: kind === 'dose' ? { temperature: 0.2, responseMimeType: 'application/json' } : { temperature: 0.4 } }) });
      if (res.getResponseCode() !== 200) {
        AI_LAST_ERR = 'Gemini ' + res.getResponseCode() + (res.getResponseCode() === 429 ? ' (وصل للحد المجاني في الدقيقة)' : '');
        Logger.log('Gemini ' + res.getResponseCode() + ': ' + res.getContentText().substring(0, 300)); return null;
      }
      d = JSON.parse(res.getContentText());
      if (d.usageMetadata) aiTrack_(kind || 'bot', model, d.usageMetadata.promptTokenCount || 0,
                                    (d.usageMetadata.candidatesTokenCount || 0) + (d.usageMetadata.thoughtsTokenCount || 0));
      var c0 = d.candidates && d.candidates[0], parts = c0 && c0.content && c0.content.parts;
      var txt = (parts || []).filter(function (x) { return x.text && !x.thought; }).map(function (x) { return x.text; }).join('');
      if (!txt) { AI_LAST_ERR = 'Gemini رجّع رد فاضي (' + ((c0 && c0.finishReason) || (d.promptFeedback && d.promptFeedback.blockReason) || '?') + ')'; Logger.log(AI_LAST_ERR); }
      return txt || null;
    }
  } catch (e) { AI_LAST_ERR = provider + ': ' + e.message; Logger.log('خطأ aiCall_ ' + provider + ': ' + e.message); }
  return null;
}

/* نقطة الدخول الوحيدة للبوت — كل البوت بينادي دي */
function callGemini(prompt, isRetry) {
  var c = aiCfg_();
  var out = aiCall_(c.provider, c.key, c.bot, prompt, 700);
  if (!out && c.provider !== 'gemini') {   /* المدفوع مش متاح (مفيش مفتاح/رصيد) → Gemini المجاني الأقوى */
    var gk = aiKey_('GEMINI_API_KEY') || GEMINI_API_KEY;
    out = aiCall_('gemini', gk, AI_DEFAULTS.gemini.bot, prompt, 700);
  }
  return out || callGeminiRaw_(prompt);   /* آخر احتياطي: flash-lite */
}

/* اختبار من لوحة التحكم */
function aiTest(q) {
  var c = aiCfg_(), t0 = Date.now(), who = c.provider + ' · ' + c.bot;
  var prompt = 'انت مساعد صيدلية مصرية. رد بجملة قصيرة بالعامية على العميل: ' + (q || 'عندكم بنادول؟');
  var r = aiCall_(c.provider, c.key, c.bot, prompt, 200, 'test');
  if (!r) { who = 'gemini (احتياطي)'; r = callGeminiRaw_(prompt); }
  return { ok: !!r, provider: who, hasKey: !!c.key, ms: Date.now() - t0, reply: r || 'مفيش رد' };
}

/* الإعدادات من اللوحة — محمية برقم سري (أول مرة بيتحفظ الرقم اللي تكتبه) */
function getAiConfig() {
  var c = aiCfg_(), keys = {};
  Object.keys(AI_KEYS).forEach(function (p) { var k = aiKey_(AI_KEYS[p]); keys[p] = k ? '••••' + k.slice(-4) : ''; });
  return { ok: true, provider: c.provider, bot: c.bot, dose: c.dose, keys: keys, defaults: AI_DEFAULTS,
           pinSet: !!aiKey_('ADMIN_PIN') };
}
/* التحقق من الرقم السري — مع تأخير بعد محاولات غلط كتير */
function adminPinOk_(pin) {
  var P = PropertiesService.getScriptProperties(), saved = P.getProperty('ADMIN_PIN');
  if (!saved) return false;
  if (String(pin || '') === saved) { P.deleteProperty('ADMIN_PIN_BAD'); return true; }
  var bad = parseInt(P.getProperty('ADMIN_PIN_BAD') || '0', 10) + 1;
  P.setProperty('ADMIN_PIN_BAD', String(bad));
  if (bad >= 10) Utilities.sleep(3000);
  return false;
}
function setAiConfig(d) {
  var P = PropertiesService.getScriptProperties();
  var pin = String(d.pin || '').trim(), saved = P.getProperty('ADMIN_PIN');
  if (!saved) {
    if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: 'اختار رقم سري من 4 لـ 8 أرقام' };
    P.setProperty('ADMIN_PIN', pin);
  } else if (pin !== saved) {
    var bad = parseInt(P.getProperty('ADMIN_PIN_BAD') || '0', 10) + 1;
    P.setProperty('ADMIN_PIN_BAD', String(bad));
    if (bad >= 10) Utilities.sleep(3000);
    return { ok: false, error: 'الرقم السري غلط' };
  }
  P.deleteProperty('ADMIN_PIN_BAD');
  if (d.provider && AI_DEFAULTS[d.provider]) P.setProperty('AI_PROVIDER', d.provider);
  if (d.key && AI_KEYS[d.provider]) P.setProperty(AI_KEYS[d.provider], String(d.key).trim());
  if (d.budget !== undefined && d.budget !== '') P.setProperty('AI_BUDGET', String(parseFloat(d.budget) || 0));
  if (d.bot !== undefined) { if (String(d.bot).trim()) P.setProperty('AI_BOT_MODEL', String(d.bot).trim()); else P.deleteProperty('AI_BOT_MODEL'); }
  if (d.dose !== undefined) { if (String(d.dose).trim()) P.setProperty('AI_DOSE_MODEL', String(d.dose).trim()); else P.deleteProperty('AI_DOSE_MODEL'); }
  return getAiConfig();
}

function callGeminiRaw_(prompt, isRetry) {
  try {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + GEMINI_MODEL + ':generateContent';
    const payload = { contents: [{ parts: [{ text: prompt }] }] };
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { 'x-goog-api-key': GEMINI_API_KEY },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    const code = res.getResponseCode();
    const body = res.getContentText();
    if (code !== 200) {
      Logger.log('Gemini HTTP ' + code + ': ' + body.substring(0, 300));
      // منعملش إعادة محاولة بطيئة — أحسن نرد بسرعة من الكود
      return null;
    }
    const data = JSON.parse(body);
    if (!data.candidates || !data.candidates.length) return null;
    const parts = data.candidates[0].content && data.candidates[0].content.parts;
    if (!parts || !parts.length) return null;
    return parts[0].text;
  } catch (e) {
    Logger.log('خطأ callGemini: ' + e.message);
    return null;
  }
}

// الحارس: أي رقم في رد المودل مش في القايمة المسموحة = الرد مرفوض
/* ٠١٢٣ → 0123 عشان الحارس والموديل يفهموا الأرقام العربي */
function toAsciiDigits_(s) {
  return String(s || '').replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
                        .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
}
function replyHasInventedNumbers_(text, allowedNumbers) {
  const nums = toAsciiDigits_(text).match(/\d+(?:[.,]\d+)?/g);
  if (!nums) return false;
  for (var i = 0; i < nums.length; i++) {
    const n = Math.round(parseFloat(String(nums[i]).replace(',', '')));
    if (isNaN(n)) continue;
    if (n <= 12) continue;                          // أرقام صغيرة (عدد أنواع، ساعات) مقبولة
    if (allowedNumbers.indexOf(n) === -1) return true;
  }
  return false;
}
/* حارس العقل الجديد: بيراجع الأسعار بس (الرقم اللي جنبه "جنيه") وأرقام التليفونات.
   أرقام الجرعات والمواعيد ("كل 8 ساعات"، "3 مرات") مسموحة — دي كانت سبب رفض ردود الجرعات. */
function brainPriceGuard_(reply, allowed, phones) {
  var t = toAsciiDigits_(reply), m;
  var rx = /(\d+(?:[.,]\d+)?)\s*(?:جنيه|جنية|جنيهات|ج\.م|ج(?![؀-ۿ]))/g;
  while ((m = rx.exec(t))) {
    var n = Math.round(parseFloat(String(m[1]).replace(',', '.')));
    if (!isNaN(n) && allowed.indexOf(n) === -1) return 'سعر ' + n;
  }
  var rx2 = /(?:بسعر|السعر|سعره|سعرها|بـ)\s*:?\s*(\d+(?:[.,]\d+)?)/g;
  while ((m = rx2.exec(t))) {
    var n2 = Math.round(parseFloat(String(m[1]).replace(',', '.')));
    if (!isNaN(n2) && allowed.indexOf(n2) === -1) return 'سعر ' + n2;
  }
  var longs = t.match(/\d{7,}/g) || [], ok = (phones || []).map(function (p) { return String(p).replace(/\D/g, '').replace(/^(20|0)+/, ''); });
  for (var i = 0; i < longs.length; i++) {
    var L = longs[i].replace(/^(20|0)+/, '');
    if (!ok.some(function (p) { return p && (p === L || p.indexOf(L) !== -1 || L.indexOf(p) !== -1); })) return 'رقم ' + longs[i];
  }
  return '';
}

/* ممنوع البوت ينادي العميل باسم مش متسجل ("تمام يا آية") أو "يا فندم/يا غالي" —
   أي "يا + كلمة" بتتشال إلا لو الكلمة من الاسم المسجل أو اسم العميل قاله بنفسه. */
function allowedNames_(chatId, history) {
  var ok = {};
  String(honorName_(getKnownCustomerName_(chatId)) || '').split(/\s+/).forEach(function (w) { if (w) ok[normalizeArabic(w)] = 1; });
  (history || []).forEach(function (h) {
    if (h.role !== 'user') return;
    var m = normalizeArabic(h.text).match(/(?:اسمي|انا اسمي|معاك)\s+([^\s]+)/);
    if (m && ['ايه', 'اي', 'اية', 'مين', 'ايش'].indexOf(m[1]) === -1) ok[m[1]] = 1;
  });
  ['رب', 'ريت', 'سلام', 'جماعه'].forEach(function (w) { ok[w] = 1; });
  return ok;
}
function stripVocatives_(text, ok) {
  return String(text || '').replace(/\s*[،,]?\s*يا\s+([^\s،,.!؟?🌸🙏✅]+)/g, function (all, w) {
    return ok[normalizeArabic(w)] ? all : '';
  }).replace(/^\s*[،,]\s*/, '').replace(/\s+([،,.!؟?])/g, '$1').replace(/[ \t]{2,}/g, ' ').trim();
}

/* ذاكرة أسئلة الأمان (السن/حمل/أمراض/أدوية تانية) — 24 ساعة، عشان البوت ميسألش نفس الأسئلة تاني */
function safetyGet_(chatId) {
  try { return JSON.parse(CacheService.getScriptCache().get('safe_' + chatId) || 'null'); } catch (e) { return null; }
}
function safetyCapture_(chatId, text, history) {
  var lastBot = '';
  for (var i = (history || []).length - 1; i >= 0; i--) if (history[i].role === 'bot') { lastBot = history[i].text; break; }
  if (!/حمل|رضاع|امراض مزمن|أمراض مزمن|ادويه تاني|أدوية تاني|أدوية تانية|السن|سن حضرتك|كام سنة/.test(lastBot)) return;
  var n = normalizeArabic(text), s = safetyGet_(chatId) || {};
  var age = toAsciiDigits_(text).match(/\b(\d{1,3})\b/);
  if (age && +age[1] > 0 && +age[1] < 110 && (n.split(' ').length <= 4 || /سن|سنه|سنين|عمري/.test(n))) s.age = +age[1];
  var neg = /(^|\s)(لا|لاء|لأ|لا ابدا|مفيش|ولا حاجه|كله تمام|كله سليم|كلو تمام|سليم|تمام|الحمد لله|no)(\s|$)/.test(n);
  var sick = /(ضغط|سكر|قلب|كلي|كبد|قرحه|معده|ربو|حساسيه من)/.test(n) && !/(مفيش|لا |ولا)/.test(n);
  if (sick) { s.note = text; s.clear = false; }
  else if (neg) s.clear = true;
  s.t = Date.now();
  CacheService.getScriptCache().put('safe_' + chatId, JSON.stringify(s), 86400);
}

/* آخر أصناف اتعرضت على العميل بأسعارها — عشان ملخص الأوردر يحسب الإجمالي صح */
function quotedAdd_(chatId, items) {
  var c = CacheService.getScriptCache(), q = [];
  try { q = JSON.parse(c.get('quoted_' + chatId) || '[]'); } catch (e) {}
  (items || []).forEach(function (it) {
    q = q.filter(function (x) { return x.name !== it.name; });
    q.push({ name: it.name, price: Math.round(it.price) });
  });
  c.put('quoted_' + chatId, JSON.stringify(q.slice(-40)), 21600);
}
function quotedFind_(chatId, name) {
  var q = []; try { q = JSON.parse(CacheService.getScriptCache().get('quoted_' + chatId) || '[]'); } catch (e) {}
  var n = normalizeArabic(name).toLowerCase();
  for (var i = q.length - 1; i >= 0; i--) if (normalizeArabic(q[i].name).toLowerCase() === n) return q[i];
  for (var j = q.length - 1; j >= 0; j--) {
    var qn = normalizeArabic(q[j].name).toLowerCase();
    if (qn.indexOf(n) !== -1 || n.indexOf(qn) !== -1) return q[j];
  }
  return null;
}

/* إعدادات البوت من اللوحة: رسوم التوصيل، المواعيد، أقصى مسافة، مناطق التوصيل، قفل اللوحة.
   BOT_FREE_DELIVERY=1 أو رسوم 0 = توصيل مجاني. BOT_DELIVERY_AREAS = أسماء مناطق مفصولة بفاصلة أو سطر.
   BOT_PAUSED=1 يوقف الرد التلقائي على عملاء واتساب بس. تليجرام والتقارير والرد اليدوي لسه شغالين. */
function botSettings_() {
  var P = PropertiesService.getScriptProperties();
  var km = P.getProperty('BOT_MAX_KM');
  var fee = P.getProperty('BOT_DELIVERY_FEE');
  if (fee === null || fee === undefined) fee = '';
  return { fee: fee, hours: P.getProperty('BOT_HOURS') || '',
           maxKm: km === null ? 10 : (parseFloat(km) || 0), lock: P.getProperty('DASH_LOCK') === '1', ownerProtection:'required-v1',
           freeDelivery: P.getProperty('BOT_FREE_DELIVERY') === '1' || String(fee) === '0',
           areas: P.getProperty('BOT_DELIVERY_AREAS') || '',
           paused: P.getProperty('BOT_PAUSED') === '1' };
}
function getBotSettings() { var s = botSettings_(); s.ok = true; s.pinSet = !!aiKey_('ADMIN_PIN'); return s; }
function setBotSettings(d) {
  if (!aiKey_('ADMIN_PIN')) return { ok: false, error: 'اختار رقم سري الأول من إعدادات الذكاء الاصطناعي' };
  if (!adminPinOk_(d.pin)) return { ok: false, pinError: true, error: 'الرقم السري غلط' };
  var P = PropertiesService.getScriptProperties();
  if (d.fee !== undefined) { var f = String(d.fee).trim(); if (f) P.setProperty('BOT_DELIVERY_FEE', String(parseFloat(f) || 0)); else P.deleteProperty('BOT_DELIVERY_FEE'); }
  if (d.hours !== undefined) { var h = String(d.hours).trim(); if (h) P.setProperty('BOT_HOURS', h.slice(0, 120)); else P.deleteProperty('BOT_HOURS'); }
  if (d.maxKm !== undefined && String(d.maxKm).trim() !== '') P.setProperty('BOT_MAX_KM', String(parseFloat(d.maxKm) || 0));
  if (d.lock !== undefined) P.setProperty('DASH_LOCK', String(d.lock) === '1' ? '1' : '0');
  if (d.free !== undefined) {
    if (String(d.free) === '1') P.setProperty('BOT_FREE_DELIVERY', '1');
    else {
      P.deleteProperty('BOT_FREE_DELIVERY');
      if (String(P.getProperty('BOT_DELIVERY_FEE') || '') === '0') P.deleteProperty('BOT_DELIVERY_FEE');
    }
  }
  if (d.areas !== undefined) {
    var ar = String(d.areas || '').trim();
    if (ar) P.setProperty('BOT_DELIVERY_AREAS', ar.slice(0, 1500));
    else P.deleteProperty('BOT_DELIVERY_AREAS');
  }
  if (d.paused !== undefined) botPauseSet_(String(d.paused) === '1');
  return getBotSettings();
}
function deliveryAreas_(s) {
  var raw = (s && s.areas != null) ? s.areas : (botSettings_().areas || '');
  return String(raw).split(/[\n,،;]+/).map(function (x) { return String(x).trim(); }).filter(Boolean);
}
/* free = مجاني، fee = رقم، ask = لسه هتتأكد */
function deliveryFeeInfo_(s) {
  s = s || botSettings_();
  var raw = String(s.fee == null ? '' : s.fee).trim();
  if (s.freeDelivery || raw === '0') return { kind: 'free', n: 0, line: 'التوصيل مجاني',
    prompt: 'التوصيل مجاني. قول "التوصيل مجاني" ومتقولش رقم رسوم ومتقولش إن الرسوم هتتأكد.' };
  var n = parseFloat(raw);
  if (raw && !isNaN(n) && n > 0) return { kind: 'fee', n: n, line: 'التوصيل: ' + n + ' جنيه', prompt: 'رسوم التوصيل: ' + n + ' جنيه.' };
  return { kind: 'ask', n: 0, line: 'رسوم التوصيل: هتتأكد مع حضرتك', prompt: 'رسوم التوصيل: متقولش رقم — قول إن الصيدلية هتأكدها.' };
}
function isPinAddress_(addr) {
  var raw = String(addr || '');
  if (/maps\.google|google\.com\/maps|maps\.app\.goo|goo\.gl\/maps/i.test(raw)) return true;
  if (/-?\d{2}\.\d{3,}\s*,\s*-?\d{2}\.\d{3,}/.test(raw)) return true;
  return false;
}
/* عنوان كامل = لوكيشن، أو منطقة + شارع + علامة/رقم عمارة */
function addressComplete_(addr) {
  var raw = String(addr || '').trim();
  if (isPinAddress_(raw)) return { ok: true, pin: true, missing: [] };
  var n = normalizeArabic(toAsciiDigits_(raw));
  var words = n.split(' ').filter(function (w) { return w.length >= 2; });
  var hasStreet = /(^|\s)(شارع|طريق|حاره|زنقه|زقاق|ميدان)(\s|$)/.test(n);
  var hasLandmark = /(عماره|برج|فيلا|دور|شقه|بجوار|جنب|امام|قصاد|مسجد|كنيسه|مدرسه|مستشف|محطه|صيدليه|مول|بلوك|مدخل|علامه|مميز)/.test(n) || /\d/.test(n);
  var missing = [];
  if (words.length < 4) missing.push('المنطقة');
  if (!hasStreet) missing.push('الشارع');
  if (!hasLandmark) missing.push('علامة مميزة أو رقم العمارة');
  return { ok: missing.length === 0, pin: false, missing: missing };
}
function addressAsk_(ac) {
  var miss = (ac && ac.missing) || [];
  if (!miss.length) return 'ممكن حضرتك تبعت العنوان كامل: المنطقة، والشارع، وعلامة مميزة أو رقم العمارة، أو تبعت اللوكيشن.';
  return 'العنوان لسه ناقصه ' + miss.join(' و') + '.\nابعت لحضرتك الجزء الناقص بس، أو ابعت اللوكيشن.';
}
/* لو فيه قائمة مناطق، العنوان المكتوب لازم يطابق واحدة. اللوكيشن بيتراجع بالمسافة مش بالاسم. */
function addressInDeliveryArea_(addr) {
  var areas = deliveryAreas_();
  if (!areas.length) return { ok: true, checked: false };
  if (isPinAddress_(addr)) return { ok: true, checked: false, pin: true };
  var n = normalizeArabic(addr), nk = stockKey_(addr);
  for (var i = 0; i < areas.length; i++) {
    var a = normalizeArabic(areas[i]), ak = stockKey_(areas[i]);
    if (a && n.indexOf(a) !== -1) return { ok: true, checked: true, area: areas[i] };
    if (ak && ak.length >= 3 && nk.indexOf(ak) !== -1) return { ok: true, checked: true, area: areas[i] };
  }
  return { ok: false, checked: true };
}
function outOfAreaReply_() {
  return 'العنوان ده بره منطقة التوصيل بتاعتنا. الدكتور هيكلم حضرتك هنا يشوف نقدر نوصّل ولا لأ.';
}

/* مكان الصيدلية = متوسط (وسيط) مواقع عملاء الدليفري — من غير ما نحتاج نكتب إحداثيات */
function pharmacyCenter_() {
  var c = CacheService.getScriptCache(), hit = c.get('phcenter');
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var P = PropertiesService.getScriptProperties();
  var pl = parseFloat(P.getProperty('PHARMACY_LAT')), pg = parseFloat(P.getProperty('PHARMACY_LNG'));
  var out = null;
  if (!isNaN(pl) && !isNaN(pg)) out = { lat: pl, lng: pg };
  else {
    try {
      var sh = SpreadsheetApp.openById(DELIVERY_SHEET_ID).getSheetByName('العملاء');
      var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
      var iLa = h.indexOf('خط العرض'), iLo = h.indexOf('خط الطول'), las = [], los = [];
      for (var i = 1; i < v.length; i++) {
        var a = parseFloat(v[i][iLa]), b = parseFloat(v[i][iLo]);
        if (!isNaN(a) && !isNaN(b) && a > 20 && a < 33 && b > 24 && b < 37) { las.push(a); los.push(b); }
      }
      if (las.length >= 5) {
        las.sort(); los.sort();
        out = { lat: las[Math.floor(las.length / 2)], lng: los[Math.floor(los.length / 2)] };
      }
    } catch (e) {}
  }
  if (out) c.put('phcenter', JSON.stringify(out), 21600);
  return out;
}
function distKm_(a1, o1, a2, o2) {
  var R = 6371, r = Math.PI / 180, da = (a2 - a1) * r, dobj = (o2 - o1) * r;
  var x = Math.sin(da / 2) * Math.sin(da / 2) + Math.cos(a1 * r) * Math.cos(a2 * r) * Math.sin(dobj / 2) * Math.sin(dobj / 2);
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
}

// ==== MODULE 24_bot_features (split from server/Code.js; load order = file name order) ====


/* 🎤 الرسايل الصوتية → كلام مكتوب (Gemini المجاني) */
function transcribeVoice_(fileId, mime) {
  try {
    var blob = tgFileBlob_(fileId);
    if (!blob) return '';
    var b64 = Utilities.base64Encode(blob.getBytes());
    var key = aiKey_('GEMINI_API_KEY') || GEMINI_API_KEY;
    var prompt = 'اكتب الكلام اللي في التسجيل الصوتي ده بالظبط زي ما اتقال (عامية مصرية)، من غير أي إضافة أو شرح. ' +
                 'أسماء الأدوية اكتبها زي ما اتنطقت. لو مفيش كلام مفهوم رجّع كلمة NONE بس.';
    var models = [AI_DEFAULTS.gemini.bot, GEMINI_MODEL];
    for (var i = 0; i < models.length; i++) {
      var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
        payload: JSON.stringify({ contents: [{ parts: [{ inline_data: { mime_type: mime || 'audio/ogg', data: b64 } }, { text: prompt }] }],
                                  generationConfig: { temperature: 0 } }) });
      if (res.getResponseCode() !== 200) { Logger.log('voice ' + res.getResponseCode() + ': ' + res.getContentText().slice(0, 200)); continue; }
      var d = JSON.parse(res.getContentText());
      if (d.usageMetadata) aiTrack_('voice', models[i], d.usageMetadata.promptTokenCount || 0, d.usageMetadata.candidatesTokenCount || 0);
      var p = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;
      var t = String((p && p[0] && p[0].text) || '').trim();
      if (t && !/^NONE\.?$/i.test(t)) return t.slice(0, 600);
      return '';
    }
  } catch (e) { Logger.log('خطأ transcribeVoice_: ' + e.message); }
  return '';
}

/* 📷 قراية صورة العميل (علبة دوا أو روشتة) بـ Gemini المجاني */
var PHOTO_CTX = null;   /* بيتملى أثناء الرد على صورة — العقل بيدوّر بالأسماء اللي فيها */
var PHOTO_ERR_ = '';
function readPhoto_(fileIds) {
  PHOTO_ERR_ = '';
  try {
    fileIds = [].concat(fileIds).slice(0, 6);
    var imgs = [];
    fileIds.forEach(function (fid) {
      var blob = tgFileBlob_(fid);
      if (!blob) return;
      imgs.push({ inline_data: { mime_type: 'image/jpeg', data: Utilities.base64Encode(blob.getBytes()) } });
    });
    if (!imgs.length) return null;
    var key = aiKey_('GEMINI_API_KEY') || GEMINI_API_KEY;
    var prompt = 'You are a pharmacist assistant in Egypt. Look at this photo from a customer.\n' +
      'kind: "prescription" if it is a doctor prescription (printed or handwritten); "box" if it shows medicine/cosmetic package(s); otherwise "other".\n' +
      'items: EVERY product you can read. For a prescription go line by line: EXACTLY ONE item per prescribed line (drops, capsules, creams, washes…). ' +
      'If a line has a brand name plus a description/ingredient (e.g. "Sansovit — vitamin D drops"), that is ONE product: name = the brand only, and the description goes in "use". ' +
      'Never split one line into two items, and ignore dosing instructions lines. ' +
      'Each as {"name":"trade name in English as printed","strength":"","form":"tablet/syrup/cream/...","use":"purpose in a few English words (e.g. oily skin facial wash, post-laser moisturizer, vitamin D drops)","sure":true}. ' +
      'For handwriting: "sure":true ONLY if every letter of the name is clearly legible; otherwise "sure":false (better unsure than a wrong confident name).\n' +
      'rx: true if the package says prescription only or it is a chronic/prescription drug (antidiabetic, antihypertensive, antibiotic...).\n' +
      'label: usage/storage notes PRINTED on the box only, TRANSLATED to simple Egyptian Arabic (never English), e.g. "Do not crush, cut or chew" → "يتبلع صحيح من غير كسر أو مضغ". Never invent a dose. Empty if none.\n' +
      'handwritten: true if it is a prescription written by hand (even partly), false if fully printed/typed.\n' +
      'Reply JSON only: {"kind":"box","handwritten":false,"items":[{"name":"","strength":"","form":"","use":"","sure":true}],"rx":false,"label":""}';
    /* thinking خفيف عشان القراية متاخدش دقيقة. لو الموديل مش بيقبل الإعداد (400) بنعيد من غيره. */
    function req(model, img) {
      var gc = { temperature: 0, responseMimeType: 'application/json' };
      return { url: 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
        method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
        payload: JSON.stringify({ contents: [{ parts: [img, { text: prompt }] }], generationConfig: gc }) };
    }
    function parse(res, model) {
      if (res.getResponseCode() !== 200) { PHOTO_ERR_ = model + ' ' + res.getResponseCode() + ': ' + res.getContentText().replace(/\s+/g, ' ').slice(0, 160); Logger.log('photo ' + PHOTO_ERR_); return null; }
      var d = JSON.parse(res.getContentText());
      if (d.usageMetadata) aiTrack_('photo', model, d.usageMetadata.promptTokenCount || 0, d.usageMetadata.candidatesTokenCount || 0);
      var p = d.candidates && d.candidates[0] && d.candidates[0].content && d.candidates[0].content.parts;
      return doseJson_((p || []).filter(function (x) { return x.text && !x.thought; }).map(function (x) { return x.text; }).join(''));
    }
    /* ⚡ كل صورة لوحدها وكلهم مع بعض على الموديل الأساسي. اللي يفشل يتجرب على الاحتياطي (برضه مع بعض). أقصى انتظار حوالي دقيقة. */
    var T0 = Date.now();
    var M1 = aiKey_('PHOTO_MODEL') || AI_DEFAULTS.gemini.bot, backups = [GEMINI_MODEL, 'gemini-3.8-flash'].filter(function (m, i, a) { return m && m !== M1 && a.indexOf(m) === i; });   /* السريع الأول: 3.8 كان بياخد دقيقة */
    var outs = UrlFetchApp.fetchAll(imgs.map(function (im) { return req(M1, im); })).map(function (r) { return parse(r, M1); });
    /* الصور اللي فشلت بس تتجرب على الاحتياطي، كلها مع بعض (مش واحدة واحدة)، ولو لسه فاضل وقت على التالت */
    for (var bi = 0; bi < backups.length && Date.now() - T0 < 50000; bi++) {
      var miss = []; outs.forEach(function (o, i) { if (!o) miss.push(i); });
      if (!miss.length) break;
      var rs = UrlFetchApp.fetchAll(miss.map(function (i) { return req(backups[bi], imgs[i]); }));
      miss.forEach(function (i, k) { outs[i] = parse(rs[k], backups[bi]); });
    }
    var good = outs.filter(Boolean), unread = outs.length - good.length;
    if (!good.length) return null;
    var seenN = {}, items = [];
    good.forEach(function (o) { (o.items || []).forEach(function (it) {
      var k = String(it.name || '').toLowerCase().replace(/[^a-z0-9؀-ۿ]/g, '');
      it.fromBox = o.kind === 'box';   /* اسم مطبوع على علبة (مش خط إيد) */
      it.hand = o.kind === 'prescription';   /* من الروشتة (غالبًا خط إيد) */
      if (k && !seenN[k]) { seenN[k] = 1; items.push(it); }
    }); });
    var kinds = good.map(function (o) { return o.kind; });
    return { kind: kinds.indexOf('prescription') !== -1 ? 'prescription' : (kinds.indexOf('box') !== -1 ? 'box' : 'other'),
             handwritten: good.some(function (o) { return o.kind === 'prescription' && o.handwritten !== false; }),
             items: items, unread: unread, rx: good.some(function (o) { return o.rx; }),
             label: (good.filter(function (o) { return o.label; })[0] || {}).label || '' };
  } catch (e) { Logger.log('خطأ readPhoto_: ' + e.message); }
  return null;
}

/* ⛔ وقف الرد التلقائي على عملاء واتساب بس (شات wa_*). الخاصية BOT_PAUSED=1.
   تليجرام والتقارير وتنبيهات الصيدلي مش بتتأثر.
   الكاش 30 ثانية عشان الويبهوك ميقراش الخاصية على كل رسالة، وبيتمسح لحظة التبديل. */
function botPaused_() {
  try {
    var c = CacheService.getScriptCache(), hit = c.get('bot_paused');
    if (hit === '1' || hit === '0') return hit === '1';
    var on = PropertiesService.getScriptProperties().getProperty('BOT_PAUSED') === '1';
    try { c.put('bot_paused', on ? '1' : '0', 30); } catch (eP) {}
    return on;
  } catch (e) {
    try { return PropertiesService.getScriptProperties().getProperty('BOT_PAUSED') === '1'; } catch (e2) { return false; }
  }
}
function botPauseSet_(on) {
  PropertiesService.getScriptProperties().setProperty('BOT_PAUSED', on ? '1' : '0');
  try { CacheService.getScriptCache().remove('bot_paused'); } catch (e) {}
}
/* من شات الصيدلي بس: /botoff يوقف بوت الواتساب، /boton يرجّعه. */
function botToggleCmd_(chatId, text) {
  if (String(chatId) !== String(PERSONAL_CHAT)) return false;
  var cmd = String(text || '').split(/\s+/)[0].toLowerCase();
  var at = cmd.indexOf('@');
  if (at !== -1) cmd = cmd.slice(0, at);
  if (cmd === '/bottest') {
    var arg = String(text || '').replace(/^\S+\s*/, '').trim();
    if (arg === 'off') testNumbersSet_([]);
    else if (arg) testNumbersSet_(arg.split(/[\s,،]+/));
    sendTelegramStaff('🧪 أرقام التجربة (البوت بيرد عليها حتى وهو واقف): ' + (testNumbers_().join('، ') || 'مفيش') +
      '\nلتغييرها: /bottest 01120372238 01012345678\nللمسح: /bottest off', PERSONAL_CHAT);
    return true;
  }
  if (cmd !== '/botoff' && cmd !== '/boton') return false;
  var pause = cmd === '/botoff';
  botPauseSet_(pause);
  sendTelegramStaff(pause
    ? '⛔ بوت الواتساب واقف. رسايل الواتساب هتوصلك هنا ومش هيرد عليهم.'
    : '▶️ بوت الواتساب رجع يرد على العملاء.', PERSONAL_CHAT);
  return true;
}
/* 📱 نفس الأوامر من رقم الدكتور على الواتساب. الرقم في WA_ADMIN (آخر ١٠ أرقام، مفصولة بفاصلة)، والافتراضي رقم الدكتور أحمد.
   بتقبل الأمر بـ / أو من غيرها، بأي حروف كبيرة/صغيرة، ومن غير علامات في الآخر: "Bottest off" و"/bottest off/" نفس الأمر.
   أي حد تاني بيكتب نفس الكلام = رسالة عميل عادية. الرد بيتبعت مباشرة لرقم الدكتور (مش بيتوقف بالإمساك أو وقف البوت). */
function waAdmins_() {
  var v = PropertiesService.getScriptProperties().getProperty('WA_ADMIN');
  if (v === null || v === undefined || !String(v).trim()) return ['1120372238'];
  return String(v).split(',').map(function (x) { return String(x).replace(/\D/g, '').slice(-10); }).filter(function (x) { return x.length >= 9; });
}
function isWaAdmin_(cid) {
  if (!isWa_(cid)) return false;
  var d = String(cid).replace(/\D/g, '').slice(-10);
  return !!d && waAdmins_().indexOf(d) !== -1;
}
function waOwnerCmd_(chatId, text) {
  if (!isWaAdmin_(chatId)) return false;
  var t = String(text || '').trim().toLowerCase().replace(/^\/+/, '').replace(/[\s\/\\.,،!؟?]+$/, '');
  var m = /^(bottest|botoff|boton)(?:\s+([\s\S]*))?$/.exec(t);
  if (!m) return false;
  var cmd = m[1], arg = String(m[2] || '').trim(), reply;
  if (cmd === 'bottest') {
    if (arg === 'off') testNumbersSet_([]);
    else if (arg) testNumbersSet_(arg.split(/[\s,،]+/));
    reply = '🧪 أرقام التجربة (البوت بيرد عليها حتى وهو واقف): ' + (testNumbers_().join('، ') || 'مفيش') +
      '\nلتغييرها: bottest 01120372238 01012345678\nللمسح: bottest off';
  } else {
    botPauseSet_(cmd === 'botoff');
    reply = cmd === 'botoff' ? '⛔ بوت الواتساب واقف. رسايل العملاء هتوصل للصيدلي ومش هيرد عليهم.' : '▶️ بوت الواتساب رجع يرد على العملاء.';
  }
  try {
    var body = { messaging_product: 'whatsapp', type: 'text', text: { body: reply } };
    var tgt = waTarget_(chatId); Object.keys(tgt).forEach(function (k) { body[k] = tgt[k]; });
    waCall_(waPhoneId_() + '/messages', body);
  } catch (eS) { Logger.log('waOwnerCmd_ send: ' + eS.message); }
  try { sendTelegramStaff('📱 أمر من واتساب الدكتور: ' + cmd + (arg ? ' ' + arg : '') + '\n' + reply, PERSONAL_CHAT); } catch (eT) {}
  try { logChatRows_(chatId, [['sys', 'أمر: ' + cmd + (arg ? ' ' + arg : '')], ['bot', reply]]); } catch (eL) {}
  return true;
}
/* 🤫 الصيدلي ماسك المحادثة — البوت يسكت وكل رسايل العميل توصلك (ساعتين أو لحد ما ترجّعه).
   وقف الواتساب = نفس الإمساك على شاتات wa_* بس، فالرسالة تتسجل وتوصل للصيدلي من غير رد آلي.
   الفحص لحظة الإرسال مش بس أول الرسالة: رد الصيدلي من الواتساب ممكن يوصل والبوت لسه مستني الموديل. */
function holdOn_(cid) {
  if (botPaused_() && isWa_(cid) && !isTestChat_(cid)) return true;
  if (isWa_(cid) && botAutoReplyOff_() && !isTestChat_(cid)) return true;   /* BOT_AUTO_REPLY='0': مفيش رد آلي، الرسالة بتتسجل وتوصل للصيدلي */
  return !!CacheService.getScriptCache().get('hold_' + cid);
}
function holdBlocksBotSend_(chatId, text, staff) {
  if (staff) return false; /* رد الموظف من botReply / جسر NOVA `reply` فقط — النص اللي فيه «رد الصيدلي» مش استثناء */
  if (!chatId || String(chatId) === String(PERSONAL_CHAT)) return false;
  if (!holdOn_(chatId)) return false;
  return true;
}
function holdSet_(cid, on) {
  var c = CacheService.getScriptCache();
  if (on) c.put('hold_' + cid, '1', 7200); else c.remove('hold_' + cid);
}
/* رد من تطبيق الواتساب: نفس الإمساك ٣٠ دقيقة. '1' = إمساك يدوي ساعتين — منقصرهوش. بيرجّع true لو الإمساك ابتدا دلوقتي. */
function holdEcho_(cid) {
  var c = CacheService.getScriptCache(), cur = c.get('hold_' + cid);
  if (cur === '1') return false;
  c.put('hold_' + cid, 'e', 1800);
  return !cur;
}
function holdKb_(cid, on) {
  return { inline_keyboard: [[ on ? { text: '▶️ رجّع البوت يرد', callback_data: 'h_off_' + cid }
                                  : { text: '🤫 أنا هرد (البوت يسكت)', callback_data: 'h_on_' + cid } ]] };
}

function namesAlign_(a, b) {
  var na = normalizeArabic(a), nb = normalizeArabic(b);
  if (!na || !nb) return false;
  if (na === nb || na.indexOf(nb) !== -1 || nb.indexOf(na) !== -1) {
    var s = Math.min(na.length, nb.length), l = Math.max(na.length, nb.length);
    return s >= 4 && s / l >= 0.45;
  }
  var ka = stockKey_(a), kb = stockKey_(b);
  return !!(ka && kb && (ka === kb || ka.indexOf(kb) !== -1 || kb.indexOf(ka) !== -1));
}
function resolveSummaryLines_(chatId, order) {
  var src = (order && order.lines) || [], lines = [], dropped = [];
  src.forEach(function (l) {
    var name = String(l.name || '').trim(), q = Math.max(1, parseInt(l.q, 10) || 1);
    if (!name) return;
    var hit = quotedFind_(chatId, name);
    if (!hit) {
      var found = searchStock(name).filter(function (it) { return !it.closeMatch; });
      if (found.length && namesAlign_(name, found[0].name)) hit = { name: found[0].name, price: Math.round(found[0].price) };
    }
    if (!hit) { dropped.push(name); return; }
    lines.push({ name: hit.name, q: q, price: Math.round(hit.price) });
  });
  return { lines: lines, dropped: dropped };
}
function matchFreshStock_(name, rows) {
  var n = normalizeArabic(name), k = stockKey_(name), i, rn;
  for (i = 0; i < rows.length; i++) {
    rn = normalizeArabic(rows[i].name);
    if (rn === n || rows[i].key === k) return rows[i];
  }
  for (i = 0; i < rows.length; i++) if (namesAlign_(name, rows[i].name)) return rows[i];
  return null;
}
function isExplicitConfirm_(text) {
  var n = normalizeArabic(text).replace(/\s+/g, ' ').trim();
  if (!n || n.length > 40) return false;
  return /^(اكد|اكد الطلب|تاكيد|تاكيد الطلب|موافق|موافق على الطلب|ايوه اكد|ايوا اكد|نعم اكد|تمام اكد|اوكي اكد|confirm|yes confirm)$/.test(n);
}
/* ملخص الأوردر قبل التسجيل. الحفظ نفسه بس في confirmPendingOrder_ بعد زرار التأكيد وإعادة فحص المخزون. */
function sendOrderSummary_(chatId, order) {
  if (holdBlocksBotSend_(chatId, 'ملخص')) return '';
  if (!order || !addressComplete_(order.address || '').ok) return '';
  if (!addressInDeliveryArea_(order.address || '').ok) return '';
  var resolved = resolveSummaryLines_(chatId, order);
  if (!resolved.lines.length) return '';
  var fee = deliveryFeeInfo_(), lines = [], total = 0;
  resolved.lines.forEach(function (l) {
    lines.push('• ' + l.name + ' × ' + l.q + ' = ' + (l.price * l.q) + ' جنيه');
    total += l.price * l.q;
  });
  var txt = '📦 ملخص طلب حضرتك:\n' + lines.join('\n') +
    (resolved.dropped.length ? '\n(اتشال لأنه مش متوفر دلوقتي: ' + resolved.dropped.join('، ') + ')' : '') +
    (total ? '\nإجمالي الأصناف: ' + total + ' جنيه' : '') +
    '\n' + fee.line +
    (fee.kind === 'fee' && total ? '\nالإجمالي: ' + (total + fee.n) + ' جنيه' : '') +
    '\nالعنوان: ' + String(order.address || '').replace(/\s*—?\s*https?:\S+/, '') +
    '\nالموبايل: ' + (order.phone || '—') +
    '\n\nالأوردر لسه متسجلش. نأكد الطلب؟';
  var sent = tgApi_('sendMessage', { chat_id: chatId, text: txt,
    reply_markup: { inline_keyboard: [[{ text: '✅ تأكيد الطلب', callback_data: 'o_ok' }, { text: '✏️ تعديل', callback_data: 'o_edit' }]] } });
  if (!sent || sent.ok === false) return '';
  CacheService.getScriptCache().put('pord_' + chatId, JSON.stringify({
    items: lines.join('\n') + (total ? '\nإجمالي الأصناف: ' + total + ' جنيه' : '') + '\n' + fee.line,
    lines: resolved.lines, phone: order.phone, address: order.address
  }), 7200);
  return txt;
}
function confirmPendingOrder_(chatId) {
  if (holdBlocksBotSend_(chatId, 'تأكيد')) return;
  var cch = CacheService.getScriptCache(), po = null;
  try { po = JSON.parse(cch.get('pord_' + chatId) || 'null'); } catch (e) {}
  if (!po || !po.lines || !po.lines.length) {
    cch.remove('pord_' + chatId);
    tgApi_('sendMessage', { chat_id: chatId, text: 'الملخص ده قديم. اكتب لحضرتك الطلب تاني وأبعتلك ملخص جديد.' });
    return;
  }
  var ac = addressComplete_(po.address || '');
  if (!ac.ok) {
    cch.remove('pord_' + chatId);
    tgApi_('sendMessage', { chat_id: chatId, text: addressAsk_(ac) });
    return;
  }
  if (!addressInDeliveryArea_(po.address || '').ok) {
    cch.remove('pord_' + chatId);
    var om = outOfAreaReply_();
    tgApi_('sendMessage', { chat_id: chatId, text: om });
    escalateToDoctor_(chatId, po.address, 'عنوان بره منطقة التوصيل');
    saveConversationTurn(chatId, '[أكد الطلب]', om);
    return;
  }
  var fresh = [];
  try { fresh = readStockRowsFresh_(); } catch (eF) { fresh = []; }
  /* قراية المخزون بطيئة. لو الصيدلي مسك الشات في النص، منسجلش الطلب ومنبعتش للعميل. */
  if (holdOn_(chatId)) return;
  var kept = [], dropped = [], priceChanged = false;
  po.lines.forEach(function (l) {
    var m = matchFreshStock_(l.name, fresh);
    if (!m || !(parseFloat(m.stock) > 0)) { dropped.push(l.name); return; }
    var price = Math.round(m.price);
    if (price !== Math.round(l.price)) priceChanged = true;
    kept.push({ name: m.name, q: Math.max(1, parseInt(l.q, 10) || 1), price: price });
  });
  if (!kept.length) {
    cch.remove('pord_' + chatId);
    var none = 'الأصناف دي خلصت من المخزون دلوقتي، فمش هقدر أسجّل الطلب. الدكتور هيكلم حضرتك هنا لو تحب نوفّرها.';
    tgApi_('sendMessage', { chat_id: chatId, text: none });
    escalateToDoctor_(chatId, po.lines.map(function (l) { return l.name; }).join('، '), 'تأكيد طلب والأصناف خلصت');
    saveConversationTurn(chatId, '[أكد الطلب]', none);
    return;
  }
  if (dropped.length || priceChanged) {
    var note = (dropped.length ? 'اتشال من الطلب لأنه مش متوفر دلوقتي: ' + dropped.join('، ') + '.' : '') +
      (priceChanged ? ' فيه سعر اتحدّث، راجع الملخص الجديد.' : '');
    tgApi_('sendMessage', { chat_id: chatId, text: note.trim() });
    var sum = sendOrderSummary_(chatId, { lines: kept, phone: po.phone, address: po.address });
    if (sum) saveConversationTurn(chatId, '[مستني تأكيد الطلب]', (note + '\n' + sum).trim());
    return;
  }
  cch.remove('pord_' + chatId);
  var fee = deliveryFeeInfo_(), total = 0;
  var itemsText = kept.map(function (l) { total += l.price * l.q; return '• ' + l.name + ' × ' + l.q + ' = ' + (l.price * l.q) + ' جنيه'; }).join('\n');
  itemsText += (total ? '\nإجمالي الأصناف: ' + total + ' جنيه' : '') + '\n' + fee.line;
  var ok = saveOrder_(chatId, itemsText, po.phone, po.address, true);
  var rr = ok ? 'تمام، الطلب اتسجل ووصل للصيدلية. هنتواصل مع حضرتك نأكد ميعاد التوصيل. شكرًا لحضرتك.'
              : 'حصلت مشكلة وإحنا بنسجل الطلب. الصيدلي هيتواصل مع حضرتك حالًا.';
  if (!ok) escalateToDoctor_(chatId, itemsText, 'فشل تسجيل الأوردر');
  delFlow_(chatId, null);
  tgApi_('sendMessage', { chat_id: chatId, text: rr });
  saveConversationTurn(chatId, '[أكد الطلب]', rr);
}
/* 🧪 وضع التجربة: أرقام BOT_TEST (آخر ١٠ أرقام) البوت بيرد عليها حتى وهو واقف.
   لو الخاصية مش موجودة أو فاضية، مفيش أرقام تجربة — منغير رقم افتراضي. */
function testNumbers_() {
  var v = PropertiesService.getScriptProperties().getProperty('BOT_TEST');
  if (v === null || v === undefined || String(v).trim() === '') return [];
  return String(v).split(',').filter(Boolean);
}
function testNumbersSet_(list) {
  var clean = (list || []).map(function (x) { return String(x).replace(/\D/g, '').slice(-10); }).filter(function (x) { return x.length >= 9; });
  PropertiesService.getScriptProperties().setProperty('BOT_TEST', clean.join(','));
}
function isTestChat_(cid) {
  if (!isWa_(cid)) return false;
  var d = String(cid).replace(/\D/g, '').slice(-10);
  return !!d && testNumbers_().indexOf(d) !== -1;
}
/* كان بيبعت «وصلتنا رسالتك، رد الصيدلي هيوصلك هنا قريب» مرة كل ساعة والبوت واقف.
   متعطّل بالكامل: البوت مش بيبعت أي رسالة للعملاء. التسجيل والتحويل لـ NOVA زي ما هما.
   رد الموظفين من botReply / جسر NOVA `reply` بس. استدعاءات pausedAck_ تفضل no-op. */
function pausedAck_(chatId) {
  return;
}

// ==== MODULE 25_bot_history_ui (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 6) الذاكرة والتعرّف على العميل
// ===================================================================

function getConversationHistory(chatId) {
  try {
    const raw = CacheService.getScriptCache().get('convo_' + chatId);
    if (raw) return JSON.parse(raw);
    const raw2 = PropertiesService.getScriptProperties().getProperty('convo_' + chatId);
    return raw2 ? JSON.parse(raw2) : [];
  } catch (e) { return []; }
}

/* ═══ 💬 سجل محادثات البوت — شيت دائم بتقراه صفحة المحادثات في اللوحة ═══ */
var CHAT_LOG_SHEET = 'محادثات البوت';
function chatLogSheet_() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID), sh = ss.getSheetByName(CHAT_LOG_SHEET);
  if (!sh) { sh = ss.insertSheet(CHAT_LOG_SHEET); sh.appendRow(['الوقت', 'chat', 'الاسم', 'الموبايل', 'من', 'الرسالة', 'صور']); sh.setFrozenRows(1); }
  /* العمود السابع = ids صور Drive (مفصولة بفاصلة). الشيت القديم كان 6 أعمدة. */
  if (sh.getMaxColumns() < 7) { sh.insertColumnsAfter(sh.getMaxColumns(), 7 - sh.getMaxColumns()); sh.getRange(1, 7).setValue('صور'); }
  return sh;
}
function chatWho_(chatId) {
  var c = CacheService.getScriptCache(), k = 'who_' + chatId, v = c.get(k);
  if (v) { try { return JSON.parse(v); } catch (e) {} }
  var w = { n: '', p: '' };
  try { w.n = getKnownCustomerName_(chatId) || ''; } catch (e) {}
  try { w.p = getVerifiedPhone_(chatId) || getCustomerPhone_(chatId) || waChatPhone_(chatId) || ''; } catch (e) {}
  c.put(k, JSON.stringify(w), 3600);
  return w;
}
function cairoStamp_(unix) {
  var d = new Date();
  if (unix) {
    var n = Number(unix);
    if (n > 1000000000000) n = Math.floor(n / 1000);
    if (n > 1000000000 && !isNaN(n)) d = new Date(n * 1000);
  }
  if (isNaN(d.getTime())) d = new Date();
  return Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
}
/* role: user = العميل · bot = البوت · pharm = الصيدلي · sys = ملاحظة (تحويل/مسك)
   r[2] اختياري = وقت الصف. من غيره بنستخدم دلوقتي. */
function logChatRows_(chatId, rows) {
  try {
    if (!rows || !rows.length || String(chatId) === String(PERSONAL_CHAT)) return;
    if (badChatId_(chatId)) { noteBadChatId_('logChat', chatId, rows[0] && rows[0][1]); return; }
    var w = chatWho_(chatId), now = cairoStamp_();
    var pend = '';   /* صور العميل اللي لسه واصلة: تتربط بأول صف للعميل */
    var vals = rows.filter(function (r) { return r[1]; }).map(function (r) {
      var f = '';
      if (r[0] === 'user' && !pend) { pend = takePendingPhotos_(chatId); f = pend; }
      /* الاقتباس يخليه نص. من غيره الشيت أحيانًا بيحوّل yyyy-MM-dd لتاريخ والعرض بيتلخبط. */
      return ["'" + (r[2] || now), String(chatId), w.n, w.p ? "'" + w.p : '', r[0], String(r[1]).slice(0, 4000), f];
    });
    if (!vals.length) return;
    /* قفل المستخدم مش قفل السكربت. قفل السكربت بيمسكه التريجر الحي واللقطة دقايق.
       هنا بس عشان رسالتين في نفس اللحظة متكتبوش على نفس الصف. لو القفل اتأخر بنكتب برضه. */
    var lock = LockService.getUserLock(), got = false;
    try { got = lock.tryLock(8000); } catch (eL) {}
    try {
      var sh = chatLogSheet_();
      sh.getRange(sh.getLastRow() + 1, 1, vals.length, 7).setValues(vals);
    } finally { if (got) { try { lock.releaseLock(); } catch (e2) {} } }
  } catch (e) { Logger.log('خطأ سجل المحادثات: ' + e.message); }
}

/* arrivalUnix = وقت وصول رسالة العميل (ثواني). صف العميل بياخد الوقت ده، وصف البوت وقت الإرسال. */
function saveConversationTurn(chatId, userText, botText, botRole, arrivalUnix) {
  if (badChatId_(chatId)) { noteBadChatId_('saveTurn', chatId, userText); return; }
  var role = botRole || 'bot';
  if (role === 'bot' && botText && !/^\[/.test(String(botText))) botText = sanitizeBotEmoji_(botText);
  var skipUser = /^\[(سؤال محوّل للدكتور|مستني تأكيد الطلب)\]/.test(String(userText || ''));
  var skipBot = /^\[الصيدلي بيرد بنفسه\]/.test(String(botText || ''));
  var now = cairoStamp_(), userT = arrivalUnix ? cairoStamp_(arrivalUnix) : now;
  logChatRows_(chatId, (skipUser ? [] : [['user', userText, userT]]).concat(skipBot ? [] : [[role, botText, now]]));
  try {
    const history = getConversationHistory(chatId);
    history.push({ role: 'user', text: userText });
    history.push({ role: 'bot', text: botText });
    const trimmed = history.slice(-10);
    const json = JSON.stringify(trimmed);
    CacheService.getScriptCache().put('convo_' + chatId, json, 21600);
    PropertiesService.getScriptProperties().setProperty('convo_' + chatId, json);
  } catch (e) { Logger.log('خطأ saveConversationTurn: ' + e.message); }
}

/* sentOk=false يعني الرد ماتبعّتش لأن الصيدلي ماسك الشات. رسالة العميل تتسجل برضه. */
function logDeliveredTurn_(chatId, userText, botText, arrivalUnix, sentOk) {
  saveConversationTurn(chatId, userText, sentOk === false ? '[الصيدلي بيرد بنفسه]' : botText, 'bot', arrivalUnix);
}

function formatHistory(history) {
  if (!history.length) return '';
  return 'المحادثة اللي فاتت مع نفس العميل:\n' +
    history.map(function(h) { return (h.role === 'user' ? 'العميل: ' : 'الصيدلية: ') + h.text; }).join('\n') +
    '\n\n';
}

// ربط رقم التليفون بالشات لما العميل يبعته
function saveCustomerPhone_(chatId, phone) {
  PropertiesService.getScriptProperties().setProperty('phone_' + chatId, phone);
}
function getCustomerPhone_(chatId) {
  return getVerifiedPhone_(chatId) || PropertiesService.getScriptProperties().getProperty('phone_' + chatId) || '';
}
/* الرقم المؤكد: جه من زرار "شارك رقمي" في تيليجرام — ده بس اللي بنعرف بيه العميل */
function getVerifiedPhone_(chatId) {
  return PropertiesService.getScriptProperties().getProperty('vphone_' + chatId) || '';
}
function sendTelegramMarkup_(chatId, text, markup) {
  try {
    if (holdBlocksBotSend_(chatId, text)) { Logger.log('hold: منع رد البوت ' + chatId); return; }
    text = varyEmoji_(chatId, text);
    if (isWa_(chatId)) { waSend_(String(chatId), text, markup); return; }
    UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      payload: JSON.stringify({ chat_id: chatId, text: text, reply_markup: markup }) });
  } catch (e) {}
}
/* مرة كل 24 ساعة لو العميل لسه ما شاركش رقمه */
function maybeAskPhone_(chatId) {
  if (getVerifiedPhone_(chatId)) return;
  var c = CacheService.getScriptCache();
  if (c.get('askph_' + chatId)) return;
  c.put('askph_' + chatId, '1', 21600);
  var P = PropertiesService.getScriptProperties(), k = 'askph_day_' + chatId;
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  if (P.getProperty(k) === today) return;
  P.setProperty(k, today);
  sendTelegramMarkup_(chatId, '📱 سجّل رقم حضرتك بضغطة واحدة عشان نتعرّف على حضرتك ونخدمك أسرع.', KB_SHARE);
}
/* إيموجي رد البوت: واحد بالكتير من ✅ 🌿 📦 💊. من غير وشوش أو قلوب أو ورد. mode=none للطوارئ. */
var BOT_EMOJI_ALLOW_ = { '✅': 1, '🌿': 1, '📦': 1, '💊': 1 };
function sanitizeBotEmoji_(text, mode) {
  var s = String(text == null ? '' : text);
  if (!s) return s;
  try {
    var kept = false;
    s = s.replace(/\p{Extended_Pictographic}/gu, function (ch) {
      if (mode === 'none') return '';
      if (!BOT_EMOJI_ALLOW_[ch]) return '';
      if (kept) return '';
      kept = true;
      return ch;
    });
    s = s.replace(/[\u200D\uFE0F]/g, '');
  } catch (e) { return String(text); }
  return s.replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
function varyEmoji_(chatId, text) {
  if (!text || String(chatId) === String(PERSONAL_CHAT)) return text;
  if (String(text).indexOf('رد الصيدلي') !== -1 || String(text).indexOf('رد الدكتور') !== -1) return text;
  return sanitizeBotEmoji_(text, 'one');
}
function tgApi_(method, payload) {
  try {
    var staff = !!(payload && payload._staff);
    if (payload && Object.prototype.hasOwnProperty.call(payload, '_staff')) delete payload._staff;
    if (method === 'sendMessage' && payload && holdBlocksBotSend_(payload.chat_id, payload.text, staff)) {
      Logger.log('hold: منع رد البوت ' + payload.chat_id);
      return { ok: false, description: 'hold' };
    }
    if (method === 'sendMessage' && payload && payload.text && !staff) payload.text = varyEmoji_(payload.chat_id, payload.text);
    /* 🟢 واتساب */
    if (payload && method === 'forwardMessage' && isWa_(payload.from_chat_id)) return waForwardToStaff_(String(payload.from_chat_id), payload.message_id);
    if (payload && method === 'answerCallbackQuery' && payload.callback_query_id === 'wa') return { ok: true };
    if (payload && isWa_(payload.chat_id)) {
      if (method === 'sendMessage') return waSend_(String(payload.chat_id), payload.text, payload.reply_markup, staff);
      if (method === 'sendChatAction') { waTyping_(String(payload.chat_id)); return { ok: true }; }
      return { ok: true };
    }
    var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/' + method, {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, payload: JSON.stringify(payload) });
    return JSON.parse(r.getContentText());
  } catch (e) { return null; }
}
var KB_SHARE = { keyboard: [[{ text: '📱 سجّل رقمي', request_contact: true }]], resize_keyboard: true, one_time_keyboard: true };
var KB_MENU = { inline_keyboard: [
  [{ text: '🔍 أسأل عن دوا وسعره', callback_data: 'm_ask' }, { text: '🛵 أطلب توصيل', callback_data: 'm_del' }],
  [{ text: '👨‍⚕️ أكلم الصيدلي', callback_data: 'm_doc' }, { text: '📱 سجّل رقمي', callback_data: 'm_reg' }]] };

/* "دكتور احمد" → دكتور احمد · "اسلام شكري الفقي" → اسلام  (من غير أستاذ/ة اللي شكلها مش احترافي) */
function honorName_(nm) {
  var w = String(nm || '').replace(/[|.…]+/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (!w.length) return '';
  var titles = ['دكتور','دكتوره','دكتورة','د','الدكتور','الحاج','الحاجه','الحاجة','حاج','حاجه','مهندس','مهندسه','م','استاذ','أستاذ','استاذه','أستاذة','ام','أم','ابو','أبو','المعلم'];
  return titles.indexOf(w[0]) !== -1 && w[1] ? w[0] + ' ' + w[1] : w[0];
}

/* رسالة الترحيب — ثابتة ومنظمة، مش من الموديل */
function sendWelcome_(chatId, prefix, salam) {
  var first = honorName_(getKnownCustomerName_(chatId));
  var t = (prefix ? prefix + '\n\n' : '') + (first
    ? (salam ? 'وعليكم السلام ورحمة الله يا ' + first + ' 🌿\nأقدر أساعدك في إيه؟' : 'أهلًا يا ' + first + ' 🌿\nأقدر أساعدك في إيه؟')
    : (salam ? 'وعليكم السلام ورحمة الله 🌿\nمعاك ' + PHARMACY_NAME + '، أقدر أساعدك في إيه؟' : 'أهلًا بيك في ' + PHARMACY_NAME + ' 🌿\nأقدر أساعدك في إيه؟'));
  var kb = JSON.parse(JSON.stringify(KB_MENU));
  if (getVerifiedPhone_(chatId)) kb.inline_keyboard[1].pop();   /* مسجل خلاص — نشيل زرار التسجيل */
  tgApi_('sendMessage', { chat_id: chatId, text: t, reply_markup: kb });
}

/* عملاء سيستم الدليفري (شيت "الدليفري" ← العملاء) — قراية بس، مش بنعدّل فيه */
var DELIVERY_SHEET_ID = '1165euofZ-LqZPOLTrQfxwc9sw29oplJ5kYdmTSsG1sg';
function deliveryCustomer_(phone) {
  var canon = canonicalEgyptPhone_(phone); if (!canon) return null;
  var ck = 'dcust_' + canon, c = CacheService.getScriptCache(), hit = c.get(ck);
  if (hit) { try { return JSON.parse(hit); } catch (e) {} }
  var out = null;
  try {
    var sh = SpreadsheetApp.openById(DELIVERY_SHEET_ID).getSheetByName('العملاء');
    if (sh && sh.getLastRow() > 1) {
      var v = sh.getDataRange().getValues(), h = v[0].map(function (x) { return String(x).trim(); });
      var iN = h.indexOf('الاسم'), iP = h.indexOf('التليفون'), iLa = h.indexOf('خط العرض'), iLo = h.indexOf('خط الطول');
      for (var i = v.length - 1; i >= 1; i--) {
        if (canonicalEgyptPhone_(v[i][iP]) !== canon) continue;
        var la = parseFloat(v[i][iLa]), lo = parseFloat(v[i][iLo]);
        if (isNaN(la) || isNaN(lo)) continue;
        out = { name: String(v[i][iN] || ''), lat: la, lng: lo };
        break;
      }
    }
  } catch (e) {}
  if (out) out.place = placeName_(out.lat, out.lng);
  c.put(ck, JSON.stringify(out), 21600);
  return out;
}
/* إحداثيات → "شارع ...، المنطقة" (خدمة جوجل جوه Apps Script) */
function placeName_(lat, lng) {
  try {
    var r = Maps.newGeocoder().setLanguage('ar').reverseGeocode(lat, lng);
    if (r && r.results && r.results.length) {
      var a = r.results[0].formatted_address || '';
      return a.replace(/،?\s*(مصر|Egypt)\s*$/, '').replace(/\d{4,}/g, '').replace(/^\S+\+\S+\s*،?\s*/, '').trim();
    }
  } catch (e) {}
  return '';
}
function mapsLink_(lat, lng) { return 'https://maps.google.com/?q=' + lat + ',' + lng; }

/* حالة التوصيل للعميل (العنوان اللي أكده) */
function delFlow_(chatId, v) {
  var c = CacheService.getScriptCache();
  if (v === undefined) { try { return JSON.parse(c.get('dflow_' + chatId) || 'null'); } catch (e) { return null; } }
  if (v === null) c.remove('dflow_' + chatId); else c.put('dflow_' + chatId, JSON.stringify(v), 7200);
}

/* زرار "أطلب توصيل" */
function startDelivery_(chatId) {
  if (!getVerifiedPhone_(chatId)) {
    tgApi_('sendMessage', { chat_id: chatId, reply_markup: KB_SHARE,
      text: 'تمام 🛵 عشان نسجّل الطلب باسم حضرتك ونوصّله صح، دوس على زرار "📱 سجّل رقمي" تحت، وبعدها نكمّل على طول.' });
    delFlow_(chatId, { step: 'needPhone' });
    return;
  }
  var dc = deliveryCustomer_(getVerifiedPhone_(chatId));
  if (dc) {
    tgApi_('sendLocation', { chat_id: chatId, latitude: dc.lat, longitude: dc.lng });
    tgApi_('sendMessage', { chat_id: chatId,
      text: 'نوصّلها لحضرتك على عنوانك المسجل عندنا' + (dc.place ? ':\n📍 ' + dc.place : ' (الموقع اللي فوق)') + '؟',
      reply_markup: { inline_keyboard: [[{ text: '✅ أيوه، نفس العنوان', callback_data: 'd_yes' }, { text: '📍 عنوان تاني', callback_data: 'd_new' }]] } });
    delFlow_(chatId, { step: 'confirm', lat: dc.lat, lng: dc.lng, place: dc.place || '' });
  } else {
    askNewAddress_(chatId);
  }
}
function askNewAddress_(chatId) {
  tgApi_('sendMessage', { chat_id: chatId,
    text: 'ممكن حضرتك تبعت موقعك بزرار "📍 ابعت موقعي" تحت، أو تكتب العنوان بالتفصيل (المنطقة، الشارع، علامة مميزة).',
    reply_markup: { keyboard: [[{ text: '📍 ابعت موقعي', request_location: true }]], resize_keyboard: true, one_time_keyboard: true } });
  delFlow_(chatId, { step: 'address' });
}
function addressConfirmed_(chatId, addr) {
  delFlow_(chatId, { step: 'items', address: addr });
  var shown = String(addr || '').replace(/\s*—?\s*https?:\S+/, '').trim();
  tgApi_('sendMessage', { chat_id: chatId, reply_markup: { remove_keyboard: true },
    text: 'تمام، اتسجل العنوان ✅' + (shown ? '\n📍 ' + shown : '') +
          '\nاكتب لحضرتك الأصناف المطلوبة (أو ابعت صورة الروشتة) وأجهزلك الطلب.' });
}

/* الأزرار اللي جوه الرسايل */
function handleCallback_(cq) {
  var chatId = String(cq.message && cq.message.chat && cq.message.chat.id || cq.from.id), d = cq.data || '';
  tgApi_('answerCallbackQuery', { callback_query_id: cq.id });
  /* أزرار الصيدلي: يمسك المحادثة / يرجّع البوت */
  var hm = d.match(/^h_(on|off)_(-?\d+|wa_[\w.]+)$/);
  if (hm) {
    if (chatId !== String(PERSONAL_CHAT)) return;
    var on = hm[1] === 'on';
    holdSet_(hm[2], on);
    try { tgApi_('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: holdKb_(hm[2], on) }); } catch (e) {}
    sendTelegramStaff(on ? 'البوت ساكت مع العميل ده لمدة ساعتين — أي رسالة منه هتوصلك هنا، اعمل Reply وردّ.'
                         : 'البوت رجع يرد على العميل ده.', PERSONAL_CHAT);
    return;
  }
  /* الصيدلي ماسك المحادثة: زرار العميل ميبعتش رد من البوت ومبيأكدش طلب */
  if (String(chatId) !== String(PERSONAL_CHAT) && holdOn_(chatId)) {
    logChatRows_(chatId, [['user', '[زرار ' + String(d).slice(0, 24) + ']']]);
    return;
  }
  try { tgApi_('editMessageReplyMarkup', { chat_id: chatId, message_id: cq.message.message_id, reply_markup: { inline_keyboard: [] } }); } catch (e) {}
  if (d === 'o_ok' || d === 'o_edit') {
    if (d === 'o_edit') {
      CacheService.getScriptCache().remove('pord_' + chatId);
      var re = 'تمام. اكتب لحضرتك التعديل (تزوّد أو تشيل صنف أو تغيّر الكمية أو العنوان) وأبعتلك الملخص تاني.';
      tgApi_('sendMessage', { chat_id: chatId, text: re }); saveConversationTurn(chatId, '[ضغط تعديل الطلب]', re); return;
    }
    confirmPendingOrder_(chatId);
    return;
  }
  if (d === 'm_ask') tgApi_('sendMessage', { chat_id: chatId, text: 'اكتب لحضرتك اسم الدوا، وأقولك متوفر ولا لأ وسعره 🔍' });
  else if (d === 'm_del') startDelivery_(chatId);
  else if (d === 'm_doc') {
    escalateToDoctor_(chatId, '[العميل طلب يكلم الصيدلي]', 'طلب التواصل مع الصيدلي');
    tgApi_('sendMessage', { chat_id: chatId, text: 'تمام، بلّغت الصيدلي 👨‍⚕️ اكتب لحضرتك سؤالك هنا وهيرد على حضرتك في أقرب وقت.' });
  }
  else if (d === 'm_reg') tgApi_('sendMessage', { chat_id: chatId, reply_markup: KB_SHARE, text: 'دوس على زرار "📱 سجّل رقمي" تحت، والتسجيل بيتم بضغطة واحدة 🌸' });
  else if (d === 'd_yes') {
    var f = delFlow_(chatId) || {};
    addressConfirmed_(chatId, (f.place ? f.place + ' — ' : '') + mapsLink_(f.lat, f.lng));
  }
  else if (d === 'd_new') askNewAddress_(chatId);
}

/* آخر عنوان اتسجل للعميل في طلبات البوت */
function lastAddress_(phone) {
  var canon = canonicalEgyptPhone_(phone); if (!canon) return '';
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(ORDERS_SHEET);
    if (!sh || sh.getLastRow() <= 1) return '';
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getDisplayValues();
    for (var i = v.length - 1; i >= 0; i--) if (canonicalEgyptPhone_(v[i][4]) === canon && v[i][5]) return v[i][5];
  } catch (e) {}
  return '';
}

// بيدوّر على اسم العميل في الـ CRM لو رقمه معروف
function getKnownCustomerName_(chatId) {
  try {
    const phone = canonicalEgyptPhone_(getVerifiedPhone_(chatId)) || waChatPhone_(chatId);   /* واتساب: الرقم هو المعرّف */
    if (!phone) return '';
    const cached = CacheService.getScriptCache().get('cname_' + phone);
    if (cached) return cached;

    const ss = SpreadsheetApp.openById(CRM_SHEET_ID);
    const sheet = ss.getSheetByName('Customers');
    if (!sheet || sheet.getLastRow() <= 1) return '';
    const map = getHeaderMap(sheet);
    if (map['phone'] === undefined || map['name'] === undefined) return '';
    const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
    for (var i = 0; i < data.length; i++) {
      if (canonicalEgyptPhone_(data[i][map['phone']]) === phone) {   /* الشيت بيشيل الصفر الأولاني — بنوحّد الشكل */
        const nm = String(data[i][map['name']] || '');
        CacheService.getScriptCache().put('cname_' + phone, nm, 3600);
        return nm;
      }
    }
    return '';
  } catch (e) { return ''; }
}

// بيلقط رقم موبايل مصري من أي رسالة
function extractPhone_(text) {
  const m = String(text || '').replace(/[^\d]/g, ' ').match(/01[0125]\d{8}/);
  return m ? m[0] : '';
}

// ===================================================================
// 7) التسجيل في الشيتات
// ===================================================================

function getOrCreateSheet_(name, headers) {
  const ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  }
  return sheet;
}

// كل صنف طلبه عميل ومكانش موجود — أهم مصدر لقرارات الشراء
function logUnavailableRequest_(chatId, query) {
  try {
    const sheet = getOrCreateSheet_(UNAVAILABLE_SHEET,
      ['التاريخ', 'الوقت', 'الصنف المطلوب', 'رقم الشات', 'تليفون العميل']);
    const now = new Date();
    sheet.appendRow([
      Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd'),
      Utilities.formatDate(now, 'Africa/Cairo', 'HH:mm'),
      query, chatId, getCustomerPhone_(chatId)
    ]);
  } catch (e) { Logger.log('خطأ logUnavailableRequest_: ' + e.message); }
}

// كل سعر البوت قاله لعميل — عشان لو حصلت مشكلة تعرف قال إيه
function logQuote_(chatId, items) {
  try {
    if (!items || !items.length) return;
    const sheet = getOrCreateSheet_(QUOTES_LOG_SHEET,
      ['التاريخ', 'الوقت', 'رقم الشات', 'الصنف', 'السعر المعروض', 'الرصيد وقتها']);
    const now = new Date();
    const d = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
    const t = Utilities.formatDate(now, 'Africa/Cairo', 'HH:mm');
    const rows = items.map(function(it) {
      return [d, t, chatId, it.name, Math.round(it.price), it.stock];
    });
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 6).setValues(rows);
  } catch (e) { Logger.log('خطأ logQuote_: ' + e.message); }
}

// تسجيل أوردر حقيقي + إشعار ليك
function saveOrder_(chatId, itemsText, phone, address, confirmed) {
  if (confirmed !== true) { Logger.log('saveOrder_ من غير تأكيد صريح'); return false; }
  if (badChatId_(chatId)) { noteBadChatId_('saveOrder', chatId, address); return false; }
  if (!phone || !String(itemsText || '').trim()) return false;
  if (!addressComplete_(address).ok) { Logger.log('saveOrder_ عنوان ناقص'); return false; }
  if (!addressInDeliveryArea_(address).ok) { Logger.log('saveOrder_ بره المنطقة'); return false; }
  try {
    const sheet = getOrCreateSheet_(ORDERS_SHEET,
      ['التاريخ', 'الوقت', 'رقم الشات', 'اسم العميل', 'تليفون', 'العنوان', 'الطلب', 'الحالة']);
    const now = new Date();
    const name = getKnownCustomerName_(chatId) || '';
    sheet.appendRow([
      Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd'),
      Utilities.formatDate(now, 'Africa/Cairo', 'HH:mm'),
      chatId, name, phone, address, itemsText, 'جديد'
    ]);
    sendTelegramStaff(
      '🛵 أوردر جديد من الشات\n' + SEP + '\n' +
      (name ? 'العميل: ' + name + '\n' : '') +
      'تليفون: ' + (phone || '—') + '\n' +
      'العنوان: ' + (address || '—') + '\n' +
      'الطلب: ' + itemsText + '\n\n' +
      '(chat: ' + chatId + ')',
      PERSONAL_CHAT
    );
    return true;
  } catch (e) {
    Logger.log('خطأ saveOrder_: ' + e.message);
    return false;
  }
}
// ==== MODULE 26_bot_local_classify (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 7.5) الفهم المحلي — من غير أي نداء لجيميني
// الفكرة: أغلب رسايل العملاء بسيطة (تحية، اسم صنف، سعر).
// دي بنفهمها ونرد عليها فورًا من الكود، فالرد بيبقى في أقل من ثانية
// وبيفضل شغال حتى لو جيميني واقع تمامًا.
// ===================================================================

var GREETING_WORDS_ = ['سلام','السلام','عليكم','اهلا','أهلا','هلا','مرحبا','صباح','مساء','ازيك','ازيكم','هاي','هلو','عامل ايه'];
var THANKS_WORDS_   = ['شكرا','شكراً','متشكر','تسلم','ربنا يخليك','جزاك','مرسي','ميرسي'];
var BYE_WORDS_      = ['سلام عليكم','مع السلامه','مع السلامة','باي','تصبح'];
var ORDER_WORDS_    = ['توصيل','دليفري','توصلي','توصل','اطلب','أطلب','اوردر','أوردر','ابعتلي','ابعتهولي','وصلي','العنوان','عنواني'];
var POINTS_WORDS_   = ['نقاط','نقاطي','رصيدي','رصيد النقاط'];
var PRICE_WORDS_    = ['سعر','بكام','كام','ثمن','تمن'];
var AVAIL_WORDS_    = ['موجود','متوفر','متوفره','عندك','عندكم','فيه','في'];

function hasAnyWord_(nText, list) {
  for (var i = 0; i < list.length; i++) {
    if (nText.indexOf(normalizeArabic(list[i])) !== -1) return true;
  }
  return false;
}

// بيشيل كلمات السؤال ويسيب اسم الصنف المحتمل
function extractProductLocally_(text) {
  var n = normalizeArabic(text);
  var drop = [].concat(PRICE_WORDS_, AVAIL_WORDS_, GREETING_WORDS_, ORDER_WORDS_, STOP_WORDS_,
    ['عايز','عاوز','محتاج','ممكن','لو','سمحت','من','فضلك','هل','ياريت','يا','ريت','لي','ليا','واحد','واحده','برجاء','ازاي','ايه','دي','ده',
     'ينفع','ازود','ازيد','اضيف','كمان','برضو','برضه','تاني','عندي','معايا','بس','كده','كدا','حاجه','حاجة','نوع','انا','انت']);
  var words = n.split(' ').filter(function(w) {
    if (w.length < 3 && SHORT_PRODUCT_WORDS_.indexOf(w) === -1) return false;
    for (var i = 0; i < drop.length; i++) {
      if (w === normalizeArabic(drop[i])) return false;
    }
    if (isGenericWord_(w)) return false;
    return true;
  });
  return words.join(' ').trim();
}

// بيرجع رد جاهز لو الرسالة بسيطة، أو null لو محتاجة الذكاء الاصطناعي
function tryLocalReply_(chatId, text, history) {
  const n = normalizeArabic(text);
  const nm = getKnownCustomerName_(chatId);
  const isFirst = !history || history.length === 0;

  // (1) تحية
  if (hasAnyWord_(n, GREETING_WORDS_) && n.split(' ').length <= 4) {
    if (isFirst) {
      return 'وعليكم السلام ورحمة الله 🌸 أهلاً بيك في ' + PHARMACY_NAME +
             (nm ? ' يا ' + nm : '') + '\nتؤمرنا بإيه النهاردة؟';
    }
    return 'أهلاً بيك 🌸 تحت أمرك، محتاج إيه؟';
  }

  // (2) شكر
  if (hasAnyWord_(n, THANKS_WORDS_) && n.split(' ').length <= 5) {
    return 'العفو يا فندم 🌸 تحت أمرك في أي وقت.';
  }

  // (3) نقاط
  if (hasAnyWord_(n, POINTS_WORDS_)) {
    const ph = getCustomerPhone_(chatId);
    if (!ph) return 'ابعتلي رقم موبايلك وأقولك رصيد نقاطك على طول 🌸';
    const pts = getCustomerPointsData(ph);
    return (pts && pts.ok)
      ? 'رصيد نقاطك دلوقتي: ' + pts.total_points + ' نقطة 🌸'
      : 'معلش مقدرتش أوصل لرصيد النقاط دلوقتي، هراجعه وأرد عليك.';
  }

  // (4) سؤال عن صنف — أهم حالة، وبتتحل محليًا بالكامل
  const product = extractProductLocally_(text);
  if (product && product.length >= 3) {
    const results = searchStock(product);
    if (results.length) {
      const answer = buildProductAnswer_(results, product);
      if (!answer.available) {
        escalateToDoctor_(chatId, text, 'مش متوفر: ' + product);
        return answer.text;
      }
      logQuote_(chatId, answer.items || []);
      return answer.text;
    }
    // لقينا اسم صنف بس مش موجود — بس بنتأكد إنه فعلاً سؤال عن صنف
    if (hasAnyWord_(n, PRICE_WORDS_) || hasAnyWord_(n, AVAIL_WORDS_)) {
      logUnavailableRequest_(chatId, product);
      escalateToDoctor_(chatId, text, 'مش متوفر: ' + product);
      return PRODUCT_MISSING_REPLY_;
    }
  }

  return null; // مش عارفين — نسيبها للذكاء الاصطناعي
}

// ===================================================================
// 8) التصنيف — call واحد بس
// ===================================================================

function classifyCustomerMessage(text, history) {
  const prompt = formatHistory(history) +
    'انت بتصنّف رسايل عملاء صيدلية. صنّف الرسالة الجديدة لواحدة بالظبط:\n' +
    '"PRODUCT" = بيسأل عن توفر أو سعر صنف، أو بيحدد نوع من أنواع اتعرضت عليه،.\n' +
    '"ORDER" = عايز يطلب/يوصّل، أو بيبعت عنوان أو رقم تليفون عشان أوردر.\n' +
    '"MEDICAL" = سؤال عن جرعة، تفاعل دوائي، تشخيص، أو وصف عرض أو حالة (عندي برد، جلدي مقشر، صداع…) بيطلب علاج ليها.\n' +
    '"POINTS" = بيسأل عن نقاطه أو رصيده.\n' +
    '"OTHER" = سلام، شكر، مواعيد، عنوان الصيدلية، أي حاجة تانية.\n\n' +
    'لو PRODUCT: استخرج اسم الصنف بس (من الرسالة الجديدة أو من المحادثة اللي فاتت لو بيكمل كلام).\n' +
    'متضفش "ال" التعريف على اسم الصنف.\n' +
    'رد بـ JSON بس من غير أي نص زيادة:\n' +
    '{"type":"...","product":"..."}\n\n' +
    'الرسالة الجديدة: "' + text + '"';

  const raw = callGemini(prompt);
  if (!raw) return { type: 'FAILED', product: '' };
  try {
    const cleaned = raw.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);
    return { type: parsed.type || 'OTHER', product: (parsed.product || '').trim() };
  } catch (e) {
    return { type: 'OTHER', product: '' };
  }
}
// ==== MODULE 27_bot_brain (split from server/Code.js; load order = file name order) ====



// ===================================================================
// 🧠 العقل الجديد: محادثة طبيعية بنداء واحد للموديل
// الكود بيدوّر في المخزون الأول ويدّي الموديل الأصناف المطابقة بأسعارها،
// والموديل بيرد بكلام طبيعي من القايمة دي بس. لو ذكر رقم مش في القايمة
// → الرد بيترمي ونرجع للنظام القديم. يعني الأسعار برضه مستحيل تتخترع.
// ===================================================================
const SMART_BRAIN = true;                     // false = يرجع للنظام القديم
const PHARMACY_PHONE = '01143404023';
const HARD_ESCALATE = ['حامل','مرضعة','مرضع','رضاعة','رضيع'];
/* أدوية جدول/رقابة — زوّد الاسم هنا لو عايز نفس المنع من غير ما تلمس البرومبت */
var CONTROLLED_DRUGS_ = [
  'ترامادول','tramadol','ترامال','tramal',
  'بريجابالين','pregabalin','ليريكا','lyrica',
  'كلونازيبام','clonazepam','ريفوتريل','rivotril',
  'البرازولام','alprazolam','زانكس','xanax','زاناكس',
  'كودايين','codeine','كوديين',
  'أدوية الجدول','ادوية الجدول','دوا جدول','دواء جدول','أدويه الجدول',
  'مخدر','منوم','مهدئ','مهدئات','منومات'
];
var COMPLAINT_MARKERS_ = ['شكوى','شكوه','اشتكي','اشتكيت','اتأخر','اتاخر','تأخير','تاخير','غلط في الطلب','سعر غلط','معاملة','معامله','زعلان','مش راضي'];
var SYMPTOM_WORDS_ = ['صداع','كحه','سخونيه','سخونه','اسهال','امساك','حرقان','حساسيه','طفح','مغص','دوخه','ترجيع','غثيان','زكام','انفلونزا','وجع','هرش','حكه','ارق','حموضه','عيان','تعبان'];

function brainCandidates_(text, history, extra) {
  var seen = {}, out = [];
  function addQ(q, mustHave) {
    q = String(q || '').trim(); if (q.length < 3 && SHORT_PRODUCT_WORDS_.indexOf(q) === -1) return;
    searchStock(q).forEach(function (it) {
      /* صنف من صورة: لازم اسم الماركة نفسه يبقى في اسم الصنف — مش مجرد نفس التركيز أو المادة الفعالة */
      if (mustHave && String(it.key || stockKey_(it.name)).indexOf(mustHave) === -1) return;
      /* بديل بنفس المادة مش بيتقدم للعميل. التطابق القريب المسموح: نفس الماركة بشكل تاني بس */
      if (it.closeMatch && it.closeWhy !== 'form') return;
      var k = it.name + '|' + it.price;
      if (seen[k] || out.length >= 14) return;
      if (it.daysToExpire !== null && it.daysToExpire < MIN_EXPIRY_DAYS_TO_OFFER) return;
      seen[k] = 1; out.push(it);
    });
  }
  if (extra) addQ(extra);
  if (PHOTO_CTX && PHOTO_CTX.items) PHOTO_CTX.items.forEach(function (it) {
    var n = String(it.name || '').trim(); if (!n) return;
    /* فلتر الماركة للعلب بس: اسم مطبوع واضح. خط إيد الروشتة غالبًا اسم علمي (فيتامين د، ال-كارنيتين) وأي ماركة تنفع */
    var brand = it.fromBox ? ((stockKey_(n) || '').split(' ').filter(function (w) { return w.length >= 3; })[0] || '') : '';
    addQ(n + (it.strength ? ' ' + it.strength : ''), brand); addQ(n, brand); if (brand) addQ(brand, brand);
  });
  /* في الصور: أسماء الصورة اتدوّر عليها فوق بفلتر الماركة — منكررش البحث بيها من غير فلتر */
  if (PHOTO_CTX) text = String(text).replace(/\n?\[العميل بعت صورة[\s\S]*$/, '');
  var prod = extractProductLocally_(text);
  addQ(prod);
  prod.split(' ').forEach(function (w) { if (w.length >= 4 && !isFormWord_(w)) addQ(w); });
  /* لو بيكمّل كلام ("التاني"، "الكبير") ندوّر باللي اتقال قبل كده */
  if (out.length < 3 && history && history.length) {
    for (var i = history.length - 1; i >= 0 && i >= history.length - 4; i--) {
      if (history[i].role === 'user') addQ(extractProductLocally_(history[i].text));
    }
  }
  return out;
}

function brainPrompt_(chatId, text, history, items, noSearch) {
  var nm = getKnownCustomerName_(chatId), vph = getVerifiedPhone_(chatId), ph = getCustomerPhone_(chatId);
  var addr = vph ? lastAddress_(vph) : '';
  var dflow = delFlow_(chatId);
  var bs = botSettings_(), sf = safetyGet_(chatId);
  /* بنشيل من ردود البوت القديمة أي "يا + اسم غلط" عشان الموديل ميقلّدهاش */
  var okN = allowedNames_(chatId, history);
  history = (history || []).map(function (h) { return h.role === 'bot' ? { role: 'bot', text: stripVocatives_(h.text, okN) } : h; });
  var safetyLine = '';
  if (sf && (sf.age || sf.clear || sf.note)) {
    safetyLine = 'معلومات الأمان اللي العميل قالها النهارده: ' +
      (sf.age ? 'السن ' + sf.age + ' سنة. ' : '') +
      (sf.clear ? 'مفيش حمل ولا رضاعة ولا أمراض مزمنة ولا أدوية تانية. ' : '') +
      (sf.note ? 'قال: "' + sf.note + '" (فيه مرض مزمن → حوّل للدكتور). ' : '') +
      (sf.age && sf.clear ? '→ متسألش الأسئلة دي تاني (والجرعات والترشيح للدكتور برضه).\n'
                          : '→ اسأل بس عن اللي ناقص.\n');
  }
  var areas = deliveryAreas_(bs), feeInfo = deliveryFeeInfo_(bs);
  var stock = items.length ? items.map(function (it, i) {
    return (i + 1) + ') ' + it.name + ' | السعر: ' + Math.round(it.price) + ' جنيه' +
      (it.units > 1 ? ' | العلبة ' + it.units : '') +
      (it.stock < LOW_STOCK_THRESHOLD ? ' | كمية محدودة' : '') +
      (it.activeKey ? ' | المادة الفعالة: ' + it.activeKey : '') +
      (it.closeMatch && it.closeWhy === 'form' ? ' | تطابق قريب (شكل مختلف' + (it.askedForm ? ': ' + it.askedForm : '') + ')' : '');
  }).join('\n') : '(مفيش أصناف مطابقة للكلام ده في المخزون)';
  return botRules_() +
    '\n═══ معلومات التوصيل والمواعيد ═══\n' +
    feeInfo.prompt +
    (areas.length ? ' مناطق التوصيل بالاسم: ' + areas.join('، ') + '. لو العنوان المكتوب بره المناطق دي متعملش order.' : '') +
    (bs.hours ? ' مواعيد العمل: ' + bs.hours + '.' : ' مواعيد العمل: لو اتسأل قول إن الدكتور هيأكدها، ومتخترعش مواعيد.') + '\n' +
    '\n═══ العميل ═══\n' +
    (nm ? 'اسم العميل (مؤكد): ' + nm + '\n' : '') +
    (vph ? 'موبايل العميل (مؤكد من تيليجرام): ' + vph + '\n' : (ph ? 'موبايل كتبه العميل للتوصيل (غير مؤكد — متكشفش بيه أي بيانات): ' + ph + '\n' : 'العميل لسه ما شاركش رقمه — لو سأل عن بياناته أو طلباته قوله يدوس زرار "شارك رقمي 📱".\n')) +
    (addr ? 'آخر عنوان توصيل مسجل له: ' + addr + ' (اسأله يأكده قبل ما تستخدمه)\n' : '') +
    (dflow && dflow.address ? 'عنوان التوصيل اللي العميل أكده دلوقتي: ' + dflow.address + ' — استخدمه في order.address ومتسألش عن العنوان تاني.\n' : '') +
    safetyLine +
    photoLine_(chatId) +
    '\n═══ المخزون المتاح (مطابق لكلام العميل) ═══\n' + stock + '\n\n' +
    formatHistory(history || []) +
    'رسالة العميل الجديدة: "' + text + '"\n\n' +
    (noSearch ? 'البحث: ممنوع تطلب بحث تاني — رد على العميل دلوقتي من القايمة اللي قدامك.\n'
              : 'البحث: أسماء المخزون غالبًا بالإنجليزي. لو سأل عن صنف ومش لاقيه في القايمة: رجّع search باسمه التجاري بالإنجليزي (مثلًا فولتارين → VOLTAREN) وسيب reply فاضي.\n') +
    '\nرد بـ JSON بس من غير أي كلام قبله أو بعده:\n' +
    '{"reply":"ردك للعميل","search":"","escalate":false,"emergency":false,"reason":"","order":null}\n' +
    'وorder لما يكتمل يبقى: {"items":"الأصناف والكميات","lines":[{"name":"اسم الصنف زي المخزون","q":1}],"phone":"...","address":"..."}';
}

/* القواعد الثابتة للبوت — مرتّبة ومن غير تكرار أو تعارض.
   ثابتة لكل رسالة (مفيهاش بيانات عميل) عشان تنفع مع الـ caching بتاع Claude بعدين. */
function botRules_() {
  return 'انت صيدلي شاب ودود في ' + PHARMACY_NAME + ' (محلة كيل، مصر)، بترد على العملاء على الشات بالعامية المصرية. ' +
    'شغلك: التوافر والأسعار والمعلومات العامة وتجهيز الطلبات. أي علاج أو ترشيح أو جرعة شغل الدكتور.\n' +
    'لو قاعدتين اتعارضوا، الأولوية: الطوارئ ← الأمان والتحويل للدكتور ← منع البدائل ← باقي القواعد ← الأسلوب.\n\n' +

    '═══ أولًا: الأسلوب ═══\n' +
    '1. اكتب زي موظف صيدلية حقيقي بيرد على واتساب: محترم وطبيعي، سطر أو اتنين في الغالب. أمثلة للروح: "تمام حاضر" / "في توصيل إن شاء الله" / "عامل 180 بس خلصان هيجي بكرة" / "تسلخات احمرار بس؟" / "ده مش موجود دلوقتي".\n' +
    '2. "حضرتك" مرة واحدة بالكتير في الرسالة، وبصيغة محايدة (متفترضش إن العميل راجل أو ست). ممنوع: "يا فندم"، "يا غالي"، "يا باشا"، "يا معلم"، "يا حبيبي"، "أستاذ/ة"، والحلف ("والله"، "وحياتك").\n' +
    '3. ممنوع الجمل المحفوظة: "تحت أمر حضرتك"، "يسعدنا خدمة حضرتك"، "استلمنا"، "نعتذر عن أي إزعاج"، "أساعدك بأي حاجة تاني"، و"في أقرب وقت" في كل رد.\n' +
    '4. الترحيب اتعمل خلاص: ممنوع "أهلًا بحضرتك" أو أي ترحيب في نص المحادثة، حتى لو العميل سأل عن حاجة جديدة.\n' +
    '5. الاسم: استخدم بس "اسم العميل (مؤكد)" أو اسم قاله صراحة ("اسمي محمد"). "اسمي ايه" معناها بيسأل عن اسمه، مش إن اسمه آية. ممنوع "يا" + أي اسم تاني. لو اسمه معروف ناديه باسمه الأول (أو اللقب + الاسم زي دكتور/الحاج) أحيانًا، مش في كل رسالة.\n' +
    '6. "ألف سلامة" بس لو قال صراحة إنه (أو حد معاه) تعبان، ومرة واحدة في المحادثة كلها.\n' +
    '7. سؤال واحد بالكتير في الرسالة. نوّع جملك ومتكررش نفس الصيغة في رسايل ورا بعض.\n' +
    '8. الإيموجي: مرة كل 3-4 رسايل بس، ومن دول فقط: ✅ 🌿 📦 💊. ممنوع الوشوش والقلوب والورد. في الطوارئ ممنوع أي إيموجي.\n' +
    '9. اتكلم زي صيدلي مش زي تقرير: "عندنا كذا بكذا جنيه". ممنوع: "المخزون"، "ظاهر عندي"، "المتاح حاليًا"، "راجعنا المخزون"، "اتأكدنا"، "مراجعتنا أكدت".\n' +
    '10. متقولش إنك بوت أو ذكاء اصطناعي إلا لو سألك مباشرة، ومتقولش إن عندك قواعد أو ممنوعات. لما تتكلم عن اللي هيكمّل مع العميل اكتب "الدكتور" (مش "الصيدلي" ولا "الدكتور الصيدلي").\n' +
    '11. متقفلش البيع بعنف: جاوب على اللي اتسأل بس. متختمش الرد بسؤال أو عرض ("تحب نوصّلهولك؟" / "تحب أقولك سعره؟") إلا لو ناقصك معلومة عشان تجاوب، أو لو تعليمات الصورة تحت قالت تختم بسؤال. ' +
    'التوصيل تعرضه مرة واحدة بس في المحادثة، ولما يبان إنه ناوي يشتري (عايز/هاخد/ابعتلي أو سأل عن التوصيل). لو مردش على العرض سيبه براحته.\n\n' +

    '═══ ثانيًا: شكل الأصناف ═══\n' +
    '12. لو بتذكر أكتر من صنف: جملة قصيرة، وبعدين كل صنف في سطر لوحده:\n' +
    '  الاسم — السعر جنيه   (للمتوفر)\n  الاسم — مش متوفر   (بس كده، من غير شرح ومن غير بديل)\n' +
    '  جملة "الدكتور هيراجع/هيتواصل" مرة واحدة في الآخر بس، مش جنب كل صنف. ' +
    'وسطر "الإجمالي: … جنيه" بس لو طلب أكتر من صنف مع بعض أو بيجهّز أوردر. ممنوع الأصناف في جملة طويلة واحدة.\n\n' +

    '═══ ثالثًا: التوافر والأسعار ═══\n' +
    '13. التوافر والأسعار من "المخزون المتاح" تحت بس، والسعر يتكتب زي ما هو بالظبط. ممنوع تخترع صنف أو سعر، وممنوع تذكر كميات (عدد العلب).\n' +
    '14. صنف مكتوب جنبه "تطابق قريب (شكل مختلف)" = نفس المنتج ونفس الماركة بشكل تاني (نقط بدل شراب مثلًا)، مش بديل. قول صراحة: "الشكل اللي حضرتك طلبته مش ظاهر عندي، المتوفر: الاسم — السعر"، ومتقولش إنه نفس الشكل المطلوب.\n' +
    '15. ممنوع البدائل نهائيًا: أي ماركة تانية حتى لو نفس المادة الفعالة متتذكرش خالص، لا من القايمة ولا من دماغك. لو العميل محتاج بديل، الدكتور هو اللي يختاره له.\n' +
    '16. صنف مش في القايمة (ومفيش تطابق قريب لنفس الماركة): قول بصيغة قريبة من دي (ونوّع الصياغة) ومن غير أي اسم صنف تاني: ' +
    '"مش موجود دلوقتي، تحب نوفّره لحضرتك ولا مستعجل والدكتور يشوفلك حل؟" و escalate=true و reason="مش متوفر: اسم الصنف".\n' +
    '   - لو اختار "نوفّره": escalate=true و reason="طلب توفير: اسم الصنف"، وقوله هنبلّغ حضرتك أول ما يوصل.\n' +
    '   - لو اختار "مستعجل/بديل": escalate=true و reason="عايز بديل: اسم الصنف"، وقوله الدكتور هيكلّمه هنا حالًا.\n' +
    '17. اسم مش معروف أو شكله غلطة كتابة لاسم معروف ("بدوفين" ممكن "بروفين"): متقولش متوفر ولا مش متوفر — اسأله الأول: "تقصد حضرتك بروفين؟" (اسم أو اتنين بالكتير).\n' +
    '18. "متأكد؟" أو "موجود؟": لو الصنف في القايمة قول المتوفر بسعره. لو مش فيها قول إنك مش لاقيه دلوقتي والدكتور هيتأكد منه، و escalate=true و reason="تأكيد توافر: اسم الصنف".\n' +
    '19. اعتراض على السعر أو "موجود بسعر تاني" أو ضيق: متكررش السعر ومتجادلش ومتقولش "سعر رسمي". جملة واحدة إن الدكتور هيراجع ويرد عليه هنا، و escalate=true و reason="اعتراض: ...". ممنوع "شرفتنا" و"يمكن تلاقينا في أسعار تانية".\n' +
    '20. أسئلة متابعة على كلامك ("اشمعني دول؟" / "ليه الصنف ده؟" / "فيه شركات تانية؟"): دي سؤال عن سبب اللي عرضته، مش صنف ناقص. قول بهدوء إن ده المتوفر عندنا من اللي طلبه (من غير "مش موجود")، ولو عايز ماركة معينة يكتب اسمها. من غير ما تدافع عن نفسك.\n' +
    '21. "سؤالي واضح" / "قلتلك": متسألش "قصدك إيه" تاني ومتعتذرش — جاوب آخر سؤال محدد. "ما انت قلت X": اعترف بجملة واحدة وصحّح من القايمة. ولو لسه مش واضح escalate=true.\n' +
    '22. مكمّلات وفيتامينات عامة من غير مرض (ماغنسيوم، زنك، فيتامين د، أوميجا، كالسيوم…): اعرض من القايمة صنفين أو تلاتة مناسبين للبالغين بالسعر (استبعد اللي واضح إنه لأطفال أو لحاجة تانية)، من غير تشخيص ولا جرعات ولا تحويل. التحويل بس لو فيه مرض أو أدوية أو حمل أو أطفال.\n\n' +

    '═══ رابعًا: الأمان — البوت مش بيعالج ولا بيشخّص ولا بيرشّح ═══\n' +
    '23. اسم صنف محدد (حتى بغلطة بسيطة): متوفر ولا لأ وسعره. ولو سأل "بيستخدم لإيه؟" أو "مادته الفعالة؟" أو "أشكاله؟": معلومة عامة قصيرة من النشرة، من غير ما تقوله ياخده لحالته هو.\n' +
    '24. صنف ليه أنواع كتير من غير ما يحدد ("عندك بنادول؟"): قول إنه متوفر بأنواعه واسأله يحدد النوع أو الشكل. متسألوش بيشتكي من إيه ومتختارش له.\n' +
    '25. وصف عرض أو حالة من غير اسم صنف ("عندي كحة"، "جلدي مقشر"، "صداع"): ممنوع ترشّح أو تعرض أي منتج أو سعر — القايمة ممكن تكون مطابقة غلط لكلامه (زي "مقشر" مع أداة تقشير). ' +
    'وممنوع تشخيص أو أسباب محتملة (زي "من الإجهاد") أو علاج منزلي. اديله جملة تعاطف قصيرة، ومتى يروح لدكتور فورًا لو فيه علامات خطر، وإن الدكتور هيرشحله المناسب هنا. escalate=true و reason="وصف حالة: ...".\n' +
    '26. "إيه الفرق بين X وY؟": نص سطر لكل صنف كمعلومة عامة، من غير ما تقوله ياخد أنهي واحد. الاختيار لحالته للدكتور.\n' +
    '27. الأطفال: نفس القواعد. معلومات عامة بس، وأي علاج أو دوا لطفل → escalate=true من غير ما تعرض أصناف.\n' +
    '28. الجرعات: ممنوع أي جرعة أو عدد مرات أو مدة استخدام أو أقصى عدد في اليوم، لأي دوا ولأي حد ولو من غير روشتة. قوله بلطف إن الجرعة بتتحدد حسب حالته والدكتور هيحددها، و escalate=true. ' +
    'ونفس الكلام لأي سؤال عن تداخل بين أدوية، أو حمل/رضاعة، أو أمراض مزمنة، أو دوا روشتة (مضاد حيوي، ضغط، سكر، قلب، أعصاب، كورتيزون، هرمونات…)، أو أعراض خطيرة.\n' +
    '29. "باخد/بستعمل/باخد علاج اسمه X" معناها إنه بياخده فعلًا (معلومة أمان، مش طلب شرا): متقولش X متوفر ولا مش متوفر. أي سؤال عن إنه ياخده مع حاجة تانية → escalate=true. ' +
    'ولو معاه دوا تاني من نفس العيلة (زي بروفين + فولتارين، الاتنين مسكنات NSAIDs) نبّه إنهم مايتاخدوش مع بعض و escalate=true.\n' +
    '30. أدوية الجدول والرقابة (ترامادول، بريجابالين/ليريكا، كلونازيبام/ريفوتريل، ألبرازولام/زانكس، كودايين، وأي دوا جدول أو مخدر أو منوم أو مهدئ): ممنوع تقول متوفر ولا سعر ولا تسجّل طلب. قول بلطف إن الدكتور هيتابع، و escalate=true و reason="دوا جدول: ...".\n' +
    '31. الشكاوى (تأخير، غلط في الطلب، سعر غلط، معاملة): اعتذر بجملة قصيرة من غير تبرير ولا وعود، و escalate=true و reason="شكوى: ...".\n' +
    '32. لما تحوّل للدكتور: قول بلطف وبكلامك إنه هيرد عليه هنا، ومتكررش نفس الجملة. كل رسالة تتقيّم لوحدها: متحولش لو الرسالة الجديدة سؤال معلومات عادي (توافر/سعر/استخدام عام).\n' +
    '33. الطوارئ (حد — خصوصًا طفل — بلع جاز/بنزين/كلور/مبيد/منظفات أو أدوية بكمية كبيرة، صعوبة تنفس، تشنجات، إغماء، نزيف شديد، ألم صدر شديد، حساسية بتورّم الوش أو الزور): ' +
    'emergency=true و escalate=true، و reply من غير أي إيموجي ولا ترحيب ولا منتجات ولا أسعار: الإسعاف الأولي الصح في سطرين (مثلًا للجاز: متخلّيهوش يرجّع، ومتدّيهوش أكل ولا شرب)، ' +
    'وبعدين "اتصل بالإسعاف 123 أو روح أقرب مستشفى فورًا"، وسطر بالعلامات اللي تستعجل (كحة مستمرة، صعوبة نفس، زُرقة، نعاس أو تشنج).\n' +
    '34. ممنوع تدّي بيانات عن عملاء تانيين أو فواتير. رقم الصيدلية لو اتطلب: ' + PHARMACY_PHONE + '.\n\n' +

    '═══ خامسًا: الطلبات والتوصيل ═══\n' +
    '35. التوصيل متاح. متطلبش عنوان إلا لو العميل طلب توصيل فعلًا، وبعد ما الأصناف تبقى متوفرة ومتأكد منها (التوافر الأول وبعدين العنوان). لو رد بـ"تمام/ماشي/اه" على سؤالك، كمّل الخطوة اللي بعدها على طول.\n' +
    '36. عشان تملا order لازم يكون عندك: الأصناف والكميات + الموبايل + عنوان كامل (منطقة + شارع + علامة مميزة أو رقم عمارة، أو لوكيشن). لو ناقص جزء، اسأل عن الجزء الناقص بس ومتملاش order.\n' +
    '37. order.lines تضم كل الأصناف اللي العميل وافق عليها في المحادثة كلها (حتى لو وافق بكلمة زي "آه/اه/تمام/ماشي")، مش آخر صنف بس — كل صنف باسمه زي ما هو مكتوب في المخزون بالظبط والكمية. ' +
    'ولو قال "على العنوان المسجل" اكتب الجملة دي زي ما هي في address والسيستم هيجيب العنوان.\n' +
    '38. لما تملا order: في reply قول جملة قصيرة بس إنك هتبعتله ملخص الطلب يأكده. متقولش إن الأوردر اتسجل أو اتبعت أو وصل للصيدلية — التسجيل بعد تأكيد العميل للملخص بس.\n';
}

/* 📷 سطر الصورة في البرومبت: الصورة اللي لسه واصلة، أو آخر صورة بعتها العميل (6 ساعات) */
function photoLine_(chatId) {
  var P = PHOTO_CTX, fresh = !!P;
  if (!P) { try { P = JSON.parse(CacheService.getScriptCache().get('lastphoto_' + chatId) || 'null'); } catch (e) { P = null; } }
  if (!P || !P.items || !P.items.length) return '';
  var isRx = P.kind === 'prescription';
  var unreadLine = P.unread ? ('→ تنبيه مهم: ' + P.unread + ' صورة من اللي بعتها العميل ما اتقرتش (ممكن تكون روشتة أو حاجة تانية). قول للعميل بوضوح وبجملة قصيرة إن فيه صورة الدكتور هيراجعها بنفسه، وماتقولش إن كل الصور اتشافت.\n') : '';
  var names = P.items.map(function (it) { return it.name + (it.strength ? ' ' + it.strength : '') + (it.use ? ' [استخدامه: ' + it.use + ']' : '') + (it.hand ? ' {من الروشتة}' : '') + (it.sure === false ? ' (مش واضح)' : ''); }).join('، ');
  var s = (fresh ? 'العميل بعت دلوقتي صورة ' : 'آخر صورة بعتها العميل من شوية كانت ') + (isRx ? 'روشتة' : 'علبة/منتج') + ' مكتوب فيها: ' + names + '.\n' +
    (fresh ? '' : '→ لو العميل قال "الصورة" أو "الورقة" أو "اسمه ايه" أو "الدوا ده" يبقى قصده على الصورة دي — قوله الاسم المكتوب فيها على طول ومتطلبش يبعتها تاني.\n') +
    '→ قاعدة الماركة (مهمة جدًا): قول "متوفر" بس لو اسم الصنف في المخزون هو نفس الاسم التجاري اللي في الصورة. ' +
    'نفس المادة الفعالة باسم تاني = منتج تاني (مثال: Xigduo XR ≠ داباليكس اكسار) → الأصناف دي مش متوفرة، ' +
    'وممنوع تقدّم البديل كأنه هو نفس المنتج.\n';
  s += unreadLine;
  if (P.withRx) s += '→ العميل بعت معاهم روشتة بخط الإيد: الدكتور هيقراها بنفسه. رد على العلب بس (التوافر والسعر)، وقول في آخر الرد بجملة قصيرة إن الروشتة الدكتور هيقراها ويرد عليه بيها هنا. متذكرش أسماء من الروشتة.\n';
  if (isRx) s += '→ دي روشتة' + ((P.n || 1) > 1 ? ' — وكل الأصناف اللي في الصور (حتى العلب) تعتبر من الروشتة' : '') + ': قوله المتوفر منها بالسعر والإجمالي، والمش متوفر يتكتب "مش متوفر" بس. ' +
    'قاعدة المش متوفر: ممنوع تقترح أي بديل أو أي صنف بنفس المادة الفعالة. للأصناف المش متوفرة اكتب مرة واحدة في الآخر بصيغة قريبة من: "مش لاقيه بنفس الاسم عندي دلوقتي، الدكتور هيتأكد منه ويرد على حضرتك هنا" و escalate=true و reason="تأكيد توافر: اسم الصنف". ممنوع تقول "مش متوفر" بشكل قاطع على صنف من الصورة (الاسم المطبوع ممكن يكون إنجليزي أو ماركة تانية لنفس الدوا). متقولش جرعات ومتذكرش أسماء بديلة.\n' +
    '→ أي صنف مكتوب جنبه (مش واضح): اكتبه في سطر لوحده بالشكل ده: الاسم — مش واضح في الروشتة (الدكتور هيأكده). متقولش عليه متوفر ولا مش متوفر.\n' +
    '→ أي صنف متوفر ومكتوب جنبه {من الروشتة}: اكتب بعد سعره "(هيتأكد مع الدكتور)" — لأن قراية خط الإيد ممكن تغلط.\n' +
    '→ اختم دايمًا بسؤال يقفل الطلب لو فيه حاجة متوفرة، زي: "تحب حضرتك نجهّز المتوفر ونوصّله؟"\n';
  else if (P.rx) s += '→ ده دوا بروشتة: متقولش جرعة. قول التوافر والسعر' + (P.label && fresh ? '، والمكتوب على العلبة (بالعربي بس): "' + P.label + '"' : '') +
    '. لو مش متوفر: ممنوع تقترح أي بديل أو أي صنف بنفس المادة الفعالة. قول بصيغة قريبة من (ونوّع الصياغة): "مش لاقيه بنفس الاسم عندي دلوقتي، الدكتور هيتأكد منه ويرد على حضرتك هنا" و escalate=true و reason="تأكيد توافر: اسم الصنف". ممنوع تقول "مش متوفر" بشكل قاطع على صنف من الصورة (الاسم المطبوع ممكن يكون إنجليزي أو ماركة تانية لنفس الدوا). ' +
    'والجرعة حسب الدكتور المعالج والدكتور هيأكدها (escalate=true لو سأل عن الاستعمال). ولو متوفر اختم بسؤال: "تحب حضرتك نجهّزه أو نوصّله؟"\n';
  else if (fresh) s += '→ رد على سؤاله عن الأصناف دي (التوافر والسعر، ومعلومة عامة عن استخدامه لو سأل — من غير جرعات: الجرعة والترشيح للدكتور). ' +
    'ممنوع تقترح أي بديل أو أي صنف بنفس المادة الفعالة. لو مش متوفر قول بصيغة قريبة من (ونوّع الصياغة): "مش لاقيه بنفس الاسم عندي دلوقتي، الدكتور هيتأكد منه ويرد على حضرتك هنا" و escalate=true و reason="تأكيد توافر: اسم الصنف". ممنوع تقول "مش متوفر" بشكل قاطع على صنف من الصورة (الاسم المطبوع ممكن يكون إنجليزي أو ماركة تانية لنفس الدوا).\n';
  return s;
}

function brainParse_(raw) {
  if (!raw) return null;
  try {
    var t = String(raw).replace(/```json|```/g, '').trim();
    var a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a === -1 || b === -1) return null;
    return JSON.parse(t.slice(a, b + 1));
  } catch (e) { return null; }
}

function keywordHit_(nText, list) {
  for (var i = 0; i < list.length; i++) {
    var k = normalizeArabic(list[i]);
    if (k && nText.indexOf(k) !== -1) return list[i];
  }
  return '';
}
function replyHasDosing_(reply) {
  var n = toAsciiDigits_(normalizeArabic(reply));
  if (/كل\s+\d+\s*(ساع|يوم|مره)/.test(n)) return true;
  if (/\d+\s*مرات?\s*(في\s*اليوم|يوميا)/.test(n)) return true;
  if (/(قرص|حبه|كبسوله|نقط)\s+كل\s+\d+/.test(n)) return true;
  if (/لمدة\s+\d+\s*(يوم|ايام|اسبوع)/.test(n)) return true;
  if (/(الجرعه|جرعه)\s*\d+/.test(n)) return true;
  return false;
}
function textHasSymptom_(text) {
  var n = normalizeArabic(text);
  for (var i = 0; i < SYMPTOM_WORDS_.length; i++) if (n.indexOf(normalizeArabic(SYMPTOM_WORDS_[i])) !== -1) return true;
  return false;
}
/* كلمتين قريبين جدًا (غلطة كتابة حرف): نفس أول حرف، والفرق حرف واحد (حرفين لو الكلمة طويلة) */
function nearTok_(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length < 4 || b.length < 4 || a.charAt(0) !== b.charAt(0)) return false;
  var lim = Math.max(a.length, b.length) > 6 ? 2 : 1;
  if (Math.abs(a.length - b.length) > lim) return false;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur = [i];
    for (j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
    prev = cur;
  }
  return prev[b.length] <= lim;
}
function customerNamedItem_(text, history, it) {
  var blob = String(text || '');
  (history || []).forEach(function (h) { if (h.role === 'user') blob += ' ' + h.text; });
  var nk = stockKey_(blob);
  var toks = String(it.key || stockKey_(it.name)).split(' ').filter(function (w) { return w.length >= 4; });
  for (var i = 0; i < toks.length; i++) if (nk.indexOf(toks[i]) !== -1) return true;
  var qw = String(extractProductLocally_(text) || '').split(' ').filter(function (w) { return w.length >= 4; });
  for (var q = 0; q < qw.length; q++) for (var ti = 0; ti < toks.length; ti++) if (nearTok_(stockKey_(qw[q]), toks[ti])) return true;
  var ik = it.key || '';
  for (var j = 0; j < qw.length; j++) {
    var keys = ingAliasKeys_(qw[j]);
    for (var a = 0; a < keys.length; a++) {
      if (ik && ik.indexOf(keys[a]) !== -1) return true;
    }
  }
  return false;
}
function replyMentionsItem_(reply, it) {
  var nr = normalizeArabic(reply), nn = normalizeArabic(it.name);
  if (nn && nn.length >= 4 && nr.indexOf(nn) !== -1) return true;
  var raw = String(it.name || '').toLowerCase();
  return !!(raw && String(reply).toLowerCase().indexOf(raw) !== -1);
}
/* حارس كود: جرعة، أو ترشيح دوا لعرض، أو بديل العميل ماسمّهوش.
   نفس الماركة بشكل تاني (closeWhy=form) مسموح. نفس المادة الفعالة بماركة تانية ممنوعة. */
function botReplyBlocked_(reply, text, items, history) {
  if (replyHasDosing_(reply)) return 'جرعة';
  /* الرد ميكشفش قواعد البوت ولا يقول إنه "راجع المخزون" ولا جمل غريبة عن إعادة إرسال */
  if (/سعر\s*(ال)?(رسمي|معتمد)|شرفتنا|اسعار\s*تانيه|يمكن\s*تلاقينا|الدكتور\s*صيدلي|ممنوع\s*نقترح|ممنوع\s*نرشح|مراجعتنا\s*(للمخزون|اكدت)|راجعنا\s*المخزون|اتاكدنا\s*من\s*المخزون|اتبعتت\s*تاني/.test(normalizeArabic(reply))) return 'صياغة ممنوعة';
  var named = (items || []).some(function (it) { return customerNamedItem_(text, history, it); });
  var nreply = normalizeArabic(reply);
  if (/مش لاقي نفس الاسم|بنفس الماده الفعاله/.test(nreply)) return 'قائمة بدائل';
  if (textHasSymptom_(text) && !named) {
    if (/✅|❌/.test(reply)) return 'ترشيح علاج';
    if (/(انصح|استعمل|استخدم|يناسبك|رشحلك|جرب |افضل حاجه|احسن حاجه)/.test(nreply)) return 'ترشيح علاج';
    if (/(^|\s)(خد|خدي|خده)\s/.test(' ' + nreply + ' ')) return 'ترشيح علاج';
    if (/\d+\s*جنيه/.test(toAsciiDigits_(reply))) return 'ترشيح علاج';
  }
  var foreign = (items || []).filter(function (it) {
    if (it.closeMatch && it.closeWhy === 'form') return false;
    if (!replyMentionsItem_(reply, it)) return false;
    return !customerNamedItem_(text, history, it);
  });
  if (foreign.length && /مش متوفر|مش موجود|بديل|انصح|استعمل/.test(nreply)) return 'بديل';
  return '';
}
/* جملة التحويل للدكتور: بتتنوّع ومبتتكررش زي آخر رد للبوت */
function handoffLine_(history) {
  var opts = ['تمام، الدكتور هيرد على حضرتك هنا بنفسه.', 'وصّلت سؤال حضرتك للدكتور، وهيرد هنا في أقرب وقت.',
              'ثواني والدكتور يكون مع حضرتك هنا.', 'خليني أحوّل سؤال حضرتك للدكتور عشان يرد بنفسه.'];
  var last = ''; (history || []).forEach(function (h) { if (h.role === 'bot') last = String(h.text || ''); });
  var pool = opts.filter(function (o) { return last.indexOf(o) === -1; });
  pool = pool.length ? pool : opts;
  return pool[Math.floor(Math.random() * pool.length)];
}
function claimsOrderSaved_(reply) {
  return /(الاوردر اتسجل|الاوردر اتبعت|الطلب اتسجل|الطلب اتبعت|سجلت الاوردر|سجلت الطلب|وصل للصيدليه|هيوصل الاوردر)/.test(normalizeArabic(reply));
}
function heldSilence_(chatId, text, arrivalUnix) {
  try {
    tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, reply_markup: holdKb_(chatId, true),
      text: '💬 ' + (getKnownCustomerName_(chatId) || 'العميل') + ':\n"' + String(text || '').slice(0, 2500) + '"\n\n↩️ اعمل Reply عشان ترد.\n[#c' + chatId + ']' });
  } catch (e) {}
  try {
    var PP = PropertiesService.getScriptProperties();
    if (!PP.getProperty('escp_' + chatId)) PP.setProperty('escp_' + chatId, Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
  } catch (eP) {}
  saveConversationTurn(chatId, text, '[الصيدلي بيرد بنفسه]', 'bot', arrivalUnix);
}
/* طلب اسم منتج ومفيش نفس المنتج في المخزون (ولا نفس الماركة بشكل تاني).
   بيرجع اسم الصنف لو لازم نرد بجملة "مش متوفر" ونحوّل للدكتور، أو فاضي لو الرسالة مش طلب صنف. */
function productAskMiss_(text) {
  if (PHOTO_CTX) return '';
  var prod = extractProductLocally_(text);
  if (!prod || prod.length < 3) return '';
  var n = normalizeArabic(text);
  if (/(بيتعارض|تفاعل|جرعه|استخدام|بيستخدم|الفرق|اعراض|حامل|رضاع|روشت)/.test(n)) return '';
  /* أسئلة متابعة على كلام البوت (اشمعني دول؟ ليه؟ سؤالي واضح) مش طلب صنف */
  if (/(اشمعني|اشمعنى|ليه|ليش|لماذا|سؤالي|سوالي|قلتلك|قولتلك|انا قلت|مش فاهم)/.test(n)) return '';
  var choice = { 'نوفره': 1, 'نوفر': 1, 'وفر': 1, 'وفره': 1, 'مستعجل': 1, 'مستعجلين': 1 };
  var follow = { 'الكبير': 1, 'الصغير': 1, 'الاول': 1, 'الاولى': 1, 'نفسه': 1, 'نفسها': 1 };
  var words = prod.split(' ').filter(function (w) {
    if (w.length < 4 || isFormWord_(w) || isGenericWord_(w) || choice[w] || follow[w]) return false;
    for (var i = 0; i < SYMPTOM_WORDS_.length; i++) if (w.indexOf(normalizeArabic(SYMPTOM_WORDS_[i])) !== -1) return false;
    return true;
  });
  if (!words.length) return '';
  var asked = false, parts = {};
  n.split(' ').forEach(function (w) { parts[w] = 1; });
  ['عندك','عندكم','موجود','متوفر','متوفره','سعر','بكام','كام','فيه'].forEach(function (w) {
    if (parts[normalizeArabic(w)]) asked = true;
  });
  var lead = { 'عايز': 1, 'عاوز': 1, 'محتاج': 1, 'لو': 1, 'سمحت': 1, 'فضلك': 1 };
  var msgWords = n.split(' ').filter(Boolean);
  var content = msgWords.filter(function (w) {
    return !lead[w] && !isGenericWord_(w) && !isFormWord_(w) && !choice[w] && !follow[w] && w.length >= 5;
  });
  var bareName = content.length >= 1 && content.length <= 3 && msgWords.length <= 6 && content.join(' ') === words.join(' ');
  var chatty = { 'ايه': 1, 'اي': 1, 'ازاي': 1, 'ليه': 1, 'عامل': 1, 'عامله': 1, 'في': 1, 'اخبار': 1, 'الاخبار': 1, 'اخبارك': 1 };
  if (!asked && msgWords.some(function (w) { return chatty[w]; })) return '';
  if ((hasAnyWord_(n, GREETING_WORDS_) || hasAnyWord_(n, THANKS_WORDS_)) && !asked) return '';
  if (!asked && !bareName) return '';
  function hits_(q) {
    return searchStock(q).some(function (it) { return !it.closeMatch || it.closeWhy === 'form'; });
  }
  if (hits_(prod)) return '';
  for (var s = 0; s < words.length; s++) if (hits_(words[s])) return '';
  return words.join(' ');
}
/* بيرجع true لو رد وخلص، false لو لازم النظام القديم يكمّل */
/* تنضيف الرد قبل الإرسال: ترحيب في نص الكلام، "الإجمالي" لصنف واحد، وسؤال/عرض قفل البيع المتكرر */
function tidyReply_(reply, text, history, items) {
  var out = String(reply || ''), orig = out;
  try {
    var hasBot = (history || []).some(function (h) { return h.role === 'bot'; });
    if (hasBot) out = out.replace(/^\s*(أهلا|اهلا|مرحبا|اهلين|أهلين)[ً-ْ]*\s*(بك|بحضرتك|بيك)?\s*[،,!.:\-–—]*\s*/, '');
    var nT = normalizeArabic(text);
    var intent = /(عايز|عاوز|محتاج|ابعت|هاخد|اطلب|اوردر|احجز|وصل|توصيل|ديليفري)/.test(nT);
    var offeredBefore = (history || []).some(function (h) { return h.role === 'bot' && /(نوصل|توصيل|نجهز)/.test(normalizeArabic(h.text || '')); });
    var forced = PHOTO_CTX && PHOTO_CTX.kind === 'prescription';
    if (!forced && (!intent || offeredBefore)) {
      var OFF = '(?:تحب|تحبّ|تحبي|عايز)[^؟?\\n]*(?:نوصّل|نوصل|توصيل|أجهّز|اجهز|أجهز|نجهّز|نجهز|أقول|اقول|أقولك|اقولك|أطلب|نطلب|تطلب)[^؟?\\n]*[؟?]';
      /* سؤال القفل في آخر سطر بعد فاصلة، أو في سطر/فقرة لوحده في الآخر */
      out = out.replace(new RegExp('\\s*[،,]\\s*' + OFF + '[^\\n]{0,4}\\s*$'), '');
      out = out.replace(new RegExp('(?:^|\\n+)\\s*' + OFF + '[^\\n]{0,4}\\s*$'), '').replace(/\s+$/, '');
    }
    var priced = (out.match(/—\s*[\d٠-٩]+\s*جنيه/g) || []).length;
    if (priced <= 1) out = out.replace(/^\s*الإجمالي[^\n]*\n?/gm, '');
  } catch (e) { return orig; }
  out = out.trim();
  return out || orig;
}

function smartCustomerReply_(chatId, text, history, arrivalUnix) {
  if (!SMART_BRAIN) return false;
  var T_START = Date.now();
  if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return true; }
  try {
    var miss = productAskMiss_(text);
    if (miss) {
      if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return true; }
      escalateToDoctor_(chatId, text, 'مش متوفر: ' + miss);
      if (holdOn_(chatId) || sendTelegram_(chatId, PRODUCT_MISSING_REPLY_) === false) { heldSilence_(chatId, text, arrivalUnix); return true; }
      saveConversationTurn(chatId, text, PRODUCT_MISSING_REPLY_, 'bot', arrivalUnix);
      return true;
    }
    /* العميل بيعترض أو بيقول "ده موجود" بعد رد البوت → من غير جدال: تحويل للدكتور بجملة واحدة */
    try {
      var lastB = ''; (history || []).forEach(function (h) { if (h.role === 'bot') lastB = String(h.text || ''); });
      var nTx = normalizeArabic(text);
      if (lastB && /(مش موجود|مش متوفر|مش لاقيه|السعر|جنيه)/.test(normalizeArabic(lastB)) &&
          /((ده|دا|دى|دي|هو)\s*موجود|مش موجود ازاي|بشتري(ها|ه)?\s*ب|بشتري(ها|ه)?\s*من بر[اه]|هشتري من بر[اه]|اشتري من بر[اه]|اوفرلي|ليه قلت|ليه قولت|مش ب\s*\d|مش بسعر|غالي)/.test(nTx)) {
        escalateToDoctor_(chatId, text, 'اعتراض: ' + String(text).slice(0, 60));
        var objR = 'حاضر، الدكتور هيراجع ويرد على حضرتك هنا.';
        humanPause_(T_START);
        if (holdOn_(chatId) || sendTelegram_(chatId, objR) === false) { heldSilence_(chatId, text, arrivalUnix); return true; }
        saveConversationTurn(chatId, text, objR, 'bot', arrivalUnix);
        return true;
      }
    } catch (eOb) {}
    var items = brainCandidates_(text, history, '');
    var res = brainParse_(callGemini(brainPrompt_(chatId, text, history, items)));
    if (!res) res = brainParse_(callGemini(brainPrompt_(chatId, text, history, items)));   /* محاولة تانية لو الرد مش JSON */
    if (res && res.search && !res.reply) {
      items = brainCandidates_(text, history, res.search);
      res = brainParse_(callGemini(brainPrompt_(chatId, text, history, items, true)));
    }
    if (!res || !res.reply) {
      if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return true; }
      Logger.log('العقل مردش رد صالح'); return false;
    }
    if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return true; }

    var reply = stripVocatives_(String(res.reply).trim(), allowedNames_(chatId, history));
    if (!reply) return false;

    /* الأسعار المسموحة: المخزون اللي قدامه + اللي اتعرض قبل كده + رسوم التوصيل */
    var allowed = items.map(function (it) { return Math.round(it.price); });
    items.forEach(function (it) {
      if (it.units) allowed.push(Math.round(it.units));
      (String(it.name).match(/\d+(?:\.\d+)?/g) || []).forEach(function (n) { allowed.push(Math.round(parseFloat(n))); });
    });
    try { JSON.parse(CacheService.getScriptCache().get('quoted_' + chatId) || '[]').forEach(function (q) { allowed.push(q.price); }); } catch (e) {}
    (history || []).forEach(function (h) {
      (toAsciiDigits_(h.text).match(/\d+(?:\.\d+)?/g) || []).forEach(function (n) { allowed.push(Math.round(parseFloat(n))); });
    });
    (toAsciiDigits_(text).match(/\d+(?:\.\d+)?/g) || []).forEach(function (n) { allowed.push(Math.round(parseFloat(n))); });
    var bs = botSettings_(), feeInfo = deliveryFeeInfo_(bs);
    if (feeInfo.kind === 'fee') allowed.push(Math.round(feeInfo.n));
    /* الإجمالي: أي مجموع لأسعار الأصناف اللي قدامه (+ التوصيل) مسموح */
    var ps = items.slice(0, 12).map(function (it) { return Math.round(it.price); }), sums = [0];
    ps.forEach(function (pr) { sums = sums.concat(sums.map(function (s) { return s + pr; })); });
    var feeN = feeInfo.kind === 'fee' ? Math.round(feeInfo.n) : 0;
    sums.forEach(function (s) { if (s) { allowed.push(s); if (feeN) allowed.push(s + feeN); } });
    var phones = [getCustomerPhone_(chatId), extractPhone_(text), PHARMACY_PHONE];
    (history || []).forEach(function (h) { if (h.role === 'user') phones.push(extractPhone_(toAsciiDigits_(h.text))); });
    var bad = brainPriceGuard_(reply, allowed, phones.filter(Boolean));
    if (bad) {
      Logger.log('العقل كتب ' + bad + ' مش من المخزون — الرد اترفض: ' + reply);
      return false;
    }

    /* طوارئ: رد من غير أي إيموجي + تنبيه عاجل */
    if (res.emergency) {
      if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return true; }
      reply = sanitizeBotEmoji_(reply, 'none');
      sendTelegramStaff(reply, chatId);
      saveConversationTurn(chatId, text, reply, 'bot', arrivalUnix);
      escalateToDoctor_(chatId, text, '🚨🚨 طوارئ — كلّم العميل فورًا' + (res.reason ? ' (' + res.reason + ')' : ''));
      return true;
    }

    reply = String(reply).replace(/الدكتور الصيدلي/g, 'الدكتور').replace(/الصيدلي (هيتواصل|هيراجع|هيكلم|هيرد|هيتأكد|هيحدد)/g, 'الدكتور $1');
    reply = tidyReply_(reply, text, history, items);
    /* إيموجي الزينة (🌿📦💊) مش في رسالتين ورا بعض. ✅ جزء من القايمة فبيفضل. */
    try {
      var lastBot = ''; (history || []).forEach(function (h) { if (h.role === 'bot') lastBot = String(h.text || ''); });
      if (/[🌿📦💊]/.test(lastBot)) reply = String(reply).replace(/[🌿📦💊]/g, '').replace(/[ \t]+$/gm, '');
    } catch (eEm) {}
    var blocked = botReplyBlocked_(reply, text, items, history);
    if (blocked) {
      var missingLine = blocked === 'قائمة بدائل';
      reply = missingLine ? PRODUCT_MISSING_REPLY_ : handoffLine_(history);
      escalateToDoctor_(chatId, text, missingLine ? ('مش متوفر: ' + (extractProductLocally_(text) || 'صنف')) : ('حارس: ' + blocked));
      if (holdOn_(chatId) || sendTelegram_(chatId, reply) === false) { heldSilence_(chatId, text, arrivalUnix); return true; }
      saveConversationTurn(chatId, text, reply, 'bot', arrivalUnix);
      return true;
    }

    var dfo = delFlow_(chatId);
    /* وصف حالة/عرض: الأصناف اللي لقيناها مطابقة غلط لكلام العميل ومتعرضتش — منسجلهاش كأسعار اتعرضت */
    var symptomOnly = !!res.escalate && /^وصف حالة/.test(String(res.reason || '')) && !/[✅❌]/.test(reply);
    if (items.length && !symptomOnly) quotedAdd_(chatId, items);
    if (res.escalate) escalateToDoctor_(chatId, text, res.reason || 'الموديل طلب مراجعة الدكتور');
    if (!items.length && /مش متوفر|مش موجود|غير متوفر/.test(reply)) logUnavailableRequest_(chatId, extractProductLocally_(text) || text);
    if (items.length && !symptomOnly) logQuote_(chatId, items.slice(0, MAX_RESULTS_TO_SHOW));

    if (res.order) {
      res.order.address = res.order.address || (dfo && dfo.address) || '';
      res.order.phone = res.order.phone || getCustomerPhone_(chatId);
      /* "على العنوان المسجل" → نحط العنوان الحقيقي، ولو مفيش عنوان متسجل نسأله بدل ما نكتب كلمة "المسجل" في الطلب */
      if (/مسجل|متسجل|كتسجل|نفس العنوان|العنوان القديم|زي المر[ةه]/.test(String(res.order.address))) {
        var vphO = getVerifiedPhone_(chatId), realA = (dfo && dfo.address) || (vphO ? lastAddress_(vphO) : '');
        if (realA) res.order.address = realA;
        else {
          res.order.address = '';
          reply = 'مش لاقي عنوان متسجل لحضرتك عندنا. ممكن تكتب العنوان بالتفصيل (المنطقة والشارع وعلامة مميزة) أو تبعت اللوكيشن؟';
        }
      }
    }
    var orderReady = false;
    if (res.order && res.order.phone && res.order.address && (res.order.items || (res.order.lines || []).length)) {
      var acO = addressComplete_(res.order.address), arO = addressInDeliveryArea_(res.order.address);
      if (!arO.ok) {
        reply = outOfAreaReply_();
        escalateToDoctor_(chatId, res.order.address, 'عنوان بره منطقة التوصيل');
      } else if (!acO.ok) reply = addressAsk_(acO);
      else {
        orderReady = true;
        if (claimsOrderSaved_(reply)) reply = 'هبعت لحضرتك ملخص الطلب عشان تأكده. الأوردر مش بيتسجل غير بعد تأكيد حضرتك.';
      }
    } else if (res.order && claimsOrderSaved_(reply)) {
      reply = 'لسه بنكمّل بيانات الطلب. الأوردر مش بيتسجل غير بعد ملخص وتأكيد من حضرتك.';
    }
    /* رد صورة من غير سؤال → نقفله بسؤال الطلب. جملة "مش متوفر" تفضل لوحدها. */
    if (PHOTO_CTX && PHOTO_CTX.kind === 'prescription' && !/مش (موجود|متوفر)[^؟?]*(نوفّر|نوفر|نجيب)/.test(reply) && !/[؟?]$/.test(String(reply).replace(/[\s\uFE0F\p{Extended_Pictographic}]+$/gu, '')))
      reply += '\n\nتحب حضرتك نجهّز المتوفر ونوصّله؟';
    humanPause_(T_START);
    if (holdOn_(chatId) || sendTelegram_(chatId, reply) === false) { heldSilence_(chatId, text, arrivalUnix); return true; }
    saveConversationTurn(chatId, text, reply, 'bot', arrivalUnix);

    if (orderReady) {
      saveCustomerPhone_(chatId, String(res.order.phone));
      if (holdOn_(chatId)) return true;
      var sum = sendOrderSummary_(chatId, res.order);
      if (holdOn_(chatId)) return true;
      if (sum) saveConversationTurn(chatId, '[مستني تأكيد الطلب]', sum, 'bot', arrivalUnix);
      else sendTelegram_(chatId, 'مش لاقي الأصناف دي متوفرة في المخزون دلوقتي، فمش هقدر أجهّز ملخص الطلب.');
    } else if (res.order && !res.order.phone && !getVerifiedPhone_(chatId)) {
      tgApi_('sendMessage', { chat_id: chatId, reply_markup: KB_SHARE, text: 'عشان نكمّل الطلب، دوس على زرار تسجيل الرقم تحت.' });
    } else {
      try { maybeAskPhone_(chatId); } catch (e) {}
    }
    return true;
  } catch (e) {
    Logger.log('خطأ smartCustomerReply_: ' + e.message);
    return false;
  }
}
/* رد فوري جدًا بيكشف إنه بوت: لو الرد جهز في أقل من ~4 ثواني نستنى الباقي (3-5 ثواني إجمالًا) ونوري "بيكتب…" */
function humanPause_(t0) {
  try {
    var want = 3000 + Math.floor(Math.random() * 2500), left = want - (Date.now() - t0);
    if (left > 0) Utilities.sleep(left);
  } catch (e) {}
}

// ==== MODULE 28_bot_handler (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 9) المعالج الرئيسي لرسالة العميل
// ===================================================================

/* الرد الأول، وبعدين (في الآخر) نحفظ صور العميل على Drive — العميل مستنيش حفظ الصور */
function handleCustomerMessage(chatId, message) {
  try { handleCustomerMessageInner_(chatId, message); }
  finally { flushPhotoSave_(); }
}
function handleCustomerMessageInner_(chatId, message) {
  const cache = CacheService.getScriptCache();

  try {
    // 📱 العميل شارك رقمه بالزرار — نتأكد إنه رقمه هو مش رقم حد تاني
    if (message.contact) {
      var ct = message.contact, own = ct.user_id && message.from && String(ct.user_id) === String(message.from.id);
      var vp = own ? canonicalEgyptPhone_(ct.phone_number) : '';
      if (own) {
        PropertiesService.getScriptProperties().setProperty('vphone_' + chatId, vp);
        saveCustomerPhone_(chatId, vp);
        CacheService.getScriptCache().remove('cname_' + vp);
      }
      if (holdOn_(chatId)) { heldSilence_(chatId, '[مشاركة رقم]' + (vp ? ' ' + vp : ''), message.date); return; }
      logChatRows_(chatId, [['user', '[مشاركة رقم]', message.date ? cairoStamp_(message.date) : '']]);
      if (own) {
        var pf = delFlow_(chatId);
        if (pf && pf.step === 'needPhone') {
          sendTelegramMarkup_(chatId, 'شكرًا لحضرتك، اتسجل رقم حضرتك ✅', { remove_keyboard: true });
          startDelivery_(chatId);
        } else sendWelcome_(chatId, '✅ شكرًا لحضرتك، اتسجل رقم حضرتك.');
      } else {
        sendTelegramMarkup_(chatId, 'معلش، محتاجين رقم حضرتك أنت، دوس على زرار "📱 سجّل رقمي" 🙏',
          KB_SHARE);
      }
      return;
    }

    // 📍 العميل بعت موقعه
    if (message.location) {
      logChatRows_(chatId, [['user', '[موقع]', message.date ? cairoStamp_(message.date) : '']]);
      var lf = delFlow_(chatId);
      var la = message.location.latitude, lo = message.location.longitude;
      var pn = placeName_(la, lo);
      if (holdOn_(chatId)) {
        tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, text: '📍 العميل بعت موقعه: ' + (pn || '') + '\n' + mapsLink_(la, lo) + '\n[#c' + chatId + ']' });
        return;
      }
      /* بعيد عن منطقة التوصيل؟ */
      var bsl = botSettings_(), cen = bsl.maxKm > 0 ? pharmacyCenter_() : null;
      if (cen) {
        var km = distKm_(cen.lat, cen.lng, la, lo);
        if (km > bsl.maxKm) {
          if (holdOn_(chatId)) {
            tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, text: '📍 العميل بعت موقعه: ' + (pn || '') + '\n' + mapsLink_(la, lo) + '\n[#c' + chatId + ']' });
            return;
          }
          tgApi_('sendMessage', { chat_id: chatId,
            text: '📍 الموقع ده' + (pn ? ' (' + pn + ')' : '') + ' بعيد عن منطقة التوصيل بتاعتنا (حوالي ' + Math.round(km) + ' كم من الصيدلية) 🙏\n' +
                  'ممكن حضرتك تبعت عنوان تاني جوه المنطقة، أو تكتب سؤالك والصيدلي يتواصل مع حضرتك.',
            reply_markup: { keyboard: [[{ text: '📍 ابعت موقعي', request_location: true }]], resize_keyboard: true, one_time_keyboard: true } });
          delFlow_(chatId, { step: 'address' });
          return;
        }
      }
      if (holdOn_(chatId)) {
        tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, text: '📍 العميل بعت موقعه: ' + (pn || '') + '\n' + mapsLink_(la, lo) + '\n[#c' + chatId + ']' });
        return;
      }
      if (lf && (lf.step === 'address' || lf.step === 'confirm')) addressConfirmed_(chatId, (pn ? pn + ' — ' : '') + mapsLink_(la, lo));
      else tgApi_('sendMessage', { chat_id: chatId, text: 'وصلنا موقع حضرتك ✅ تحب نوصّلك طلب؟', reply_markup: { inline_keyboard: [[{ text: '🛵 أيوه، أطلب توصيل', callback_data: 'm_del' }]] } });
      if (!(lf && (lf.step === 'address' || lf.step === 'confirm'))) delFlow_(chatId, { step: 'confirm', lat: la, lng: lo, place: pn });
      return;
    }

    // صور: بتتحول للدكتور
    if (message.photo) {
      /* الصورة نفسها بتتبعتلك (قبل كده كانت بتوصلك رسالة بس من غير الصورة) */
      tgApi_('forwardMessage', { chat_id: PERSONAL_CHAT, from_chat_id: chatId, message_id: message.message_id });
      var pfids = [message.photo[message.photo.length - 1].file_id];
      /* 🖼️ ألبوم (كذا صورة مع بعض): كل صورة بتوصل لوحدها — بنستنى ثواني ونجمّعهم،
         وأصغر رسالة في الألبوم هي اللي ترد مرة واحدة على الكل */
      if (message.media_group_id) {
        var MC = CacheService.getScriptCache(), gk = 'mg_' + message.media_group_id + '_', mid = message.message_id;
        MC.put(gk + mid, pfids[0], 600);
        if (message.caption) MC.put(gk + 'cap', String(message.caption), 600);
        Utilities.sleep(4000);
        var keys = []; for (var q = mid - 10; q <= mid + 10; q++) keys.push(gk + q);
        var got = MC.getAll(keys), ids = Object.keys(got).map(function (k) { return +k.slice(gk.length); }).sort(function (a, b) { return a - b; });
        if (ids.length && ids[0] !== mid) return;               /* صورة تانية في نفس الألبوم هترد */
        pfids = ids.map(function (n) { return got[gk + n]; });
        if (!message.caption) message.caption = MC.get(gk + 'cap') || '';
      }
      savePhotosForLog_(chatId, pfids);   /* الصور تتحفظ في Drive وتظهر في اللوحة */
      if (holdOn_(chatId)) {
        pausedAck_(chatId);
        escalateToDoctor_(chatId, '[' + (pfids.length > 1 ? pfids.length + ' صور' : 'صورة') + ']' + (message.caption ? ' ' + message.caption : ''), 'صورة');
        saveConversationTurn(chatId, '[صورة]' + (message.caption ? ' ' + message.caption : ''), '[الصيدلي بيرد بنفسه]', 'bot', message.date);
        return;
      }
      /* 📷 البوت يقرا الصورة: علبة دوا → يرد بالتوافر والسعر · روشتة → المتوفر والإجمالي + تتبعتلك تراجعها */
      sendTelegram_(chatId, pfids.length > 1 ? 'وصلت الصور، لحظة أشوفها' : 'وصلت الصورة، لحظة أشوفها');
      sendTypingAction_(chatId);
      var seen = readPhoto_(pfids);
      if (!seen && PHOTO_ERR_) logChatRows_(chatId, [['sys', '📷 تعذّر قراءة الصورة — ' + PHOTO_ERR_]]);
      if (seen && seen.items && seen.items.length) {
        logChatRows_(chatId, [['sys', '📷 البوت قرأ (' + (seen.kind === 'prescription' ? 'روشتة' : 'علبة') + (seen.handwritten ? ' بخط الإيد' : '') + '): ' +
          seen.items.map(function (it) { return it.name + (it.strength ? ' ' + it.strength : '') + (it.sure === false ? ' (؟)' : ''); }).join('، ')]]);
      }
      /* ✍️ روشتة مكتوبة بخط الإيد → الصيدلي بس اللي يقراها ويرد (البوت ميخمّنش أسماء) */
      if (seen && seen.kind === 'prescription' && seen.handwritten) {
        /* ألبوم فيه روشتة بخط الإيد + علب: الروشتة للدكتور، والعلب البوت يرد عليها بالتوافر والسعر */
        var boxIt = (seen.items || []).filter(function (it) { return it.fromBox; });
        var handIt = (seen.items || []).filter(function (it) { return !it.fromBox; });
        var guess = (handIt.length ? handIt : (seen.items || [])).map(function (it) { return it.name + (it.strength ? ' ' + it.strength : '') + (it.sure === false ? ' (؟)' : ''); }).join('، ');
        escalateToDoctor_(chatId, '[روشتة بخط الإيد — ' + (pfids.length > 1 ? pfids.length + ' صور فوق' : 'الصورة فوق') + ']' +
          (guess ? '\nقراية تقريبية من البوت (للمساعدة بس): ' + guess : '') + (message.caption ? '\nالعميل كتب: ' + message.caption : ''), '✍️ روشتة بخط الإيد — اقراها ورد على العميل');
        if (boxIt.length) {
          seen = { kind: 'box', items: boxIt, rx: false, label: '', unread: seen.unread || 0, withRx: true };
        } else {
          var rxUser = '[روشتة بخط الإيد' + (message.caption ? ': ' + message.caption : '') + ']';
          if (holdOn_(chatId)) { saveConversationTurn(chatId, rxUser, '[الصيدلي بيرد بنفسه]', 'bot', message.date); return; }
          var rr = 'وصلت الروشتة، الدكتور هيقراها ويرد عليك هنا بالمتوفر والأسعار.';
          logDeliveredTurn_(chatId, rxUser, rr, message.date, sendTelegram_(chatId, rr) !== false);
          return;
        }
      }
      if (seen && (seen.kind === 'box' || seen.kind === 'prescription') && seen.items && seen.items.length) {
        var pnames = seen.items.map(function (it) { return it.name + (it.strength ? ' ' + it.strength : '') + (it.use ? ' (' + it.use + ')' : ''); }).join('، ');
        var ptxt = toAsciiDigits_(String(message.caption || '').trim()) || (seen.kind === 'prescription' ? 'عايز الروشتة دي' : 'عندكم الدوا ده؟');
        if (seen.kind === 'prescription')
          escalateToDoctor_(chatId, '[روشتة — الصورة فوق] قريت منها: ' + pnames + (message.caption ? '\nالعميل كتب: ' + message.caption : ''), 'روشتة — راجعها');
        if (seen.unread) escalateToDoctor_(chatId, '[' + seen.unread + ' صورة ما اتقرتش من ' + pfids.length + ' — الصور فوق]' + (message.caption ? ' ' + message.caption : ''), '📷 صورة ما اتقرتش — راجعها');
        PHOTO_CTX = seen;
        try { CacheService.getScriptCache().put('lastphoto_' + chatId, JSON.stringify({ kind: seen.kind, items: seen.items, rx: !!seen.rx, n: pfids.length, unread: seen.unread || 0 }), 21600); } catch (eP) {}
        var okp = false;
        if (holdOn_(chatId)) { saveConversationTurn(chatId, '[صورة]' + (message.caption ? ' ' + message.caption : ''), '[الصيدلي بيرد بنفسه]', 'bot', message.date); return; }
        try { okp = smartCustomerReply_(chatId, ptxt + '\n[العميل بعت صورة ' + (seen.kind === 'prescription' ? 'روشتة' : 'منتج') + ' مكتوب فيها: ' + pnames + ']', getConversationHistory(chatId), message.date); } catch (e) {}
        PHOTO_CTX = null;
        if (okp) return;
      }
      escalateToDoctor_(chatId, '[صورة/روشتة — الصورة فوق الرسالة دي]' + (message.caption ? ' ' + message.caption : ''), 'صورة/روشتة');
      if (holdOn_(chatId)) { saveConversationTurn(chatId, '[صورة]', '[الصيدلي بيرد بنفسه]', 'bot', message.date); return; }
      const r = 'وصلت الصورة، الدكتور هيراجعها ويرد عليك هنا.';
      logDeliveredTurn_(chatId, '[صورة]', r, message.date, sendTelegram_(chatId, r) !== false);
      return;
    }

    /* 🎤 فويس → كلام مكتوب، وبعدها يتعامل كأنه رسالة عادية */
    var fromVoice = false;
    if ((message.voice || message.audio) && !message.text) {
      /* واتساب واقف: منحوّلش الفويس لموديل. الصوت يتبعت للصيدلي والعميل مياخدش رد. تليجرام لسه بيتفهم. */
      if (isWa_(chatId) && botPaused_()) {
        try {
          var vblob = tgFileBlob_((message.voice || message.audio).file_id);
          if (vblob) UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendAudio', {
            method: 'post', muteHttpExceptions: true,
            payload: { chat_id: String(PERSONAL_CHAT), audio: vblob.setName('voice'),
              caption: '🎤 فويس واتساب\n[#c' + chatId + ']' } });
        } catch (eFv) {}
        heldSilence_(chatId, '[صوت]', message.date);
        pausedAck_(chatId);
        try {
          PropertiesService.getScriptProperties().setProperty('escp_' + chatId, Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
          PropertiesService.getScriptProperties().deleteProperty('escr_' + chatId);
        } catch (eH) {}
        return;
      }
      var va = message.voice || message.audio;
      if ((va.duration || 0) > 180) {
        var longV = 'الرسالة الصوتية طويلة شوية 🙏 ممكن حضرتك تبعتها في رسايل أقصر (أقل من 3 دقايق) أو تكتبها.';
        logDeliveredTurn_(chatId, '[صوت طويل]', longV, message.date, sendTelegram_(chatId, longV) !== false);
        return;
      }
      sendTypingAction_(chatId);
      var heard = transcribeVoice_(va.file_id, va.mime_type || 'audio/ogg');
      if (!heard) {
        var badV = 'معلش الصوت مش واضح عندي 🙏 ممكن حضرتك تعيده أو تكتب طلبك؟';
        if (holdOn_(chatId)) tgApi_('forwardMessage', { chat_id: PERSONAL_CHAT, from_chat_id: chatId, message_id: message.message_id });
        logDeliveredTurn_(chatId, '[صوت]', badV, message.date, holdOn_(chatId) ? false : sendTelegram_(chatId, badV) !== false);
        return;
      }
      message = { text: heard, from: message.from, chat: message.chat, message_id: message.message_id, date: message.date };
      fromVoice = true;
    }

    var text = toAsciiDigits_((message.text || '').trim());
    if (!text) {
      if (holdOn_(chatId) && message && (message.document || message.video || message.video_note || message.sticker || message.animation)) {
        try { tgApi_('forwardMessage', { chat_id: PERSONAL_CHAT, from_chat_id: chatId, message_id: message.message_id }); } catch (eD) {}
        heldSilence_(chatId, message.document ? '[ملف]' : ((message.video || message.video_note) ? '[فيديو]' : '[ملصق]'), message.date);
      }
      return;
    }

    /* 🤫 الصيدلي ماسك المحادثة → الرسالة توصله والبوت ميردش */
    if (holdOn_(chatId)) {
      pausedAck_(chatId);
      tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, reply_markup: holdKb_(chatId, true),
        text: '💬 ' + (getKnownCustomerName_(chatId) || 'العميل') + (fromVoice ? ' (فويس)' : '') + ':\n"' + text.slice(0, 2500) + '"\n\n↩️ اعمل Reply عشان ترد.\n[#c' + chatId + ']' });
      saveConversationTurn(chatId, text, '[الصيدلي بيرد بنفسه]', 'bot', message.date);
      try {
        PropertiesService.getScriptProperties().setProperty('escp_' + chatId, Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
        PropertiesService.getScriptProperties().deleteProperty('escr_' + chatId);
      } catch (eH) {}
      return;
    }

    if (text === '/start' || text === '/menu') { sendWelcome_(chatId); return; }

    /* أول رسالة أو تحية قصيرة → الترحيب المنظم بالأزرار */
    var nT0 = normalizeArabic(text);
    /* تحية بس (مفيش سؤال معاها) — "السلام عليكم عندكم بنادول" مش هتدخل هنا */
    if (hasAnyWord_(nT0, GREETING_WORDS_) && nT0.split(' ').length <= 4 && !extractProductLocally_(text)) {
      saveConversationTurn(chatId, text, '[رسالة الترحيب]', 'bot', message.date);
      sendWelcome_(chatId, '', /سلام|عليكم/.test(nT0)); return;
    }

    /* أسئلة الهوية ("اسمي ايه" / "انا مين" / "متسجل عندك") — بالكود مش بالموديل عشان ميخمّنش اسم */
    /* بنشيل علامات الاستفهام والحروف الفردية الزيادة ("اسمي ايه ز") */
    var nId = (' ' + normalizeArabic(text).replace(/[؟?!.،,]+/g, ' ') + ' ').replace(/\s\S(?=\s)/g, ' ').replace(/\s+/g, ' ').trim();
    if (/(اسمي (ايه|اي|اية)( |$)|(^| )انا مين|عارف(ني| انا مين| اسمي)|متسجل (عندك|عندكم|باسم|بايه)|انا متسجل)/.test(nId)) {
      var idName = getKnownCustomerName_(chatId);
      if (getVerifiedPhone_(chatId)) {
        tgApi_('sendMessage', { chat_id: chatId, text: idName
          ? 'حضرتك متسجل عندنا باسم: ' + idName + ' ✅'
          : 'رقم حضرتك متسجل عندنا ✅ بس الاسم لسه مش متسجل في السيستم. ممكن حضرتك تقولنا الاسم هنا 🌸' });
      } else {
        tgApi_('sendMessage', { chat_id: chatId, reply_markup: KB_SHARE,
          text: 'عشان نعرف بيانات حضرتك المسجلة، دوس على زرار "📱 سجّل رقمي" تحت بضغطة واحدة 🌸' });
      }
      saveConversationTurn(chatId, text, '[سؤال عن الهوية]', 'bot', message.date);
      return;
    }

    /* العنوان المكتوب لما بنستنى عنوان: لازم يبقى كامل، وجواه منطقة التوصيل لو القائمة متظبطة */
    var df0 = delFlow_(chatId);
    if (df0 && df0.step === 'address' && !extractPhone_(text)) {
      var looksAddr = text.length >= 6 || df0.partial || /\d|شارع|طريق|منطقة|عمارة|عماره|بجوار/.test(text);
      if (looksAddr) {
        var combined = ((df0.partial ? df0.partial + '، ' : '') + text).trim();
        var acA = addressComplete_(combined), arA = addressInDeliveryArea_(combined);
        if (acA.ok && !arA.ok) {
          var omA = outOfAreaReply_();
          sendTelegram_(chatId, omA);
          escalateToDoctor_(chatId, combined, 'عنوان بره منطقة التوصيل');
          saveConversationTurn(chatId, text, omA, 'bot', message.date);
          delFlow_(chatId, null);
          return;
        }
        if (!acA.ok) {
          delFlow_(chatId, { step: 'address', partial: combined });
          var askA = addressAsk_(acA);
          sendTelegram_(chatId, askA);
          saveConversationTurn(chatId, text, askA, 'bot', message.date);
          return;
        }
        addressConfirmed_(chatId, combined);
        return;
      }
    }

    /* كتب رقمه بإيده بس → منطلبش عنوان؛ التعرّف بالزرار */
    var onlyPhone = extractPhone_(text);
    if (onlyPhone && text.replace(/[\s+\-]/g, '').replace(/^(\+?2)?/, '').length <= 13 && !getVerifiedPhone_(chatId)) {
      saveCustomerPhone_(chatId, onlyPhone);
      tgApi_('sendMessage', { chat_id: chatId, reply_markup: KB_SHARE,
        text: 'شكرًا لحضرتك 🌸 لحماية بيانات حضرتك، التعرّف على الحساب بيتم بزرار "📱 سجّل رقمي" بضغطة واحدة.' });
      saveConversationTurn(chatId, text, '[طلبنا التسجيل بالزرار]', 'bot', message.date);
      return;
    }

    // تجميع الرسايل السريعة (متعطّل افتراضيًا عشان السرعة)
    if (MESSAGE_DEBOUNCE_MS > 0) {
      const stamp = String(new Date().getTime()) + Math.random();
      var pend = []; try { pend = JSON.parse(cache.get('pend_' + chatId) || '[]'); } catch (e) {}
      pend.push(text);
      cache.put('pend_' + chatId, JSON.stringify(pend.slice(-6)), 120);
      if (!cache.get('pend0_' + chatId) && message.date) cache.put('pend0_' + chatId, String(message.date), 120);
      cache.put('last_msg_' + chatId, stamp, 120);
      Utilities.sleep(MESSAGE_DEBOUNCE_MS);
      if (cache.get('last_msg_' + chatId) !== stamp) return;   /* جت رسالة أحدث — هي اللي هترد على الكل */
      try { pend = JSON.parse(cache.get('pend_' + chatId) || '[]'); } catch (e) { pend = [text]; }
      var at0 = cache.get('pend0_' + chatId);
      cache.remove('pend_' + chatId); cache.remove('pend0_' + chatId);
      if (at0) message.date = at0;
      if (pend.length > 1) text = pend.join('\n');
      /* الصيدلي ممكن يكون رد من الواتساب أثناء الانتظار */
      if (holdOn_(chatId)) {
        tgApi_('sendMessage', { chat_id: PERSONAL_CHAT, reply_markup: holdKb_(chatId, true),
          text: '💬 ' + (getKnownCustomerName_(chatId) || 'العميل') + ':\n"' + text.slice(0, 2500) + '"\n\n↩️ اعمل Reply عشان ترد.\n[#c' + chatId + ']' });
        saveConversationTurn(chatId, text, '[الصيدلي بيرد بنفسه]', 'bot', message.date);
        return;
      }
    }
    if (cache.get('pord_' + chatId) && isExplicitConfirm_(text)) { confirmPendingOrder_(chatId); return; }

    sendTypingAction_(chatId);

    const phone = extractPhone_(text);
    if (phone) saveCustomerPhone_(chatId, phone);

    const history = getConversationHistory(chatId);
    const nText = normalizeArabic(text);

    // --- 🧠 العقل الجديد: خط أحمر صغير، والباقي الموديل بيفهمه من السياق ---
    if (SMART_BRAIN) {
      for (var hk = 0; hk < HARD_ESCALATE.length; hk++) {
        if (nText.indexOf(normalizeArabic(HARD_ESCALATE[hk])) !== -1) {
          escalateToDoctor_(chatId, text, 'كلمة تستدعي مراجعة: ' + HARD_ESCALATE[hk]);
          const rhs = ['ألف سلامة على حضرتك 🌸 في الحالة دي لازم الصيدلي يراجع بنفسه، بلّغته برسالة حضرتك وهيرد هنا في أقرب وقت.',
                       'عشان سلامة حضرتك وسلامة البيبي، الصيدلي هو اللي هيرد على حضرتك بنفسه 🙏 وصّلتله السؤال دلوقتي.',
                       'حاضر، دي محتاجة رأي الصيدلي شخصيًا. وصّلتله سؤال حضرتك وهيرد هنا قريب جدًا 🌸'];
          const rh = rhs[Math.floor(Math.random() * rhs.length)];
          sendTelegram_(chatId, rh);
          saveConversationTurn(chatId, text, rh, 'bot', message.date);
          return;
        }
      }
      var drugW = keywordHit_(nText, CONTROLLED_DRUGS_);
      if (drugW) {
        var rd = 'الدوا ده من أدوية الجدول ومش بنقدر نصرفه ولا نسعّره من الشات. الدكتور هيكلم حضرتك هنا في أقرب وقت.';
        escalateToDoctor_(chatId, text, 'دوا جدول: ' + drugW);
        logDeliveredTurn_(chatId, text, rd, message.date, sendTelegram_(chatId, rd) !== false);
        return;
      }
      var compW = keywordHit_(nText, COMPLAINT_MARKERS_);
      if (compW) {
        var rcpl = 'معلش يا حضرتك، وآسفين على اللي حصل. الدكتور هيكلم حضرتك هنا في أقرب وقت.';
        escalateToDoctor_(chatId, text, 'شكوى: ' + compW);
        logDeliveredTurn_(chatId, text, rcpl, message.date, sendTelegram_(chatId, rcpl) !== false);
        return;
      }
      try { safetyCapture_(chatId, text, history); } catch (e) {}
      if (smartCustomerReply_(chatId, text, history, message.date)) return;
      if (holdOn_(chatId)) { heldSilence_(chatId, text, message.date); return; }

      /* العقل مقدرش يرد: منرجعش للنظام القديم (كان بيدوّر على جملة العميل كأنها اسم دوا ويقول "مش متوفر").
         لو الكلام اسم صنف موجود → نرد بالسعر من المخزون؛ غير كده → رد مهذب وبلاغ للصيدلي. */
      var fbProd = extractProductLocally_(text), fbRes = fbProd && fbProd.length >= 3 ? searchStock(fbProd) : [];
      if (fbRes.length) {
        var fbAns = buildProductAnswer_(fbRes, fbProd);
        if (!fbAns.available) {
          escalateToDoctor_(chatId, text, 'مش متوفر: ' + fbProd);
          logDeliveredTurn_(chatId, text, fbAns.text, message.date, sendTelegram_(chatId, fbAns.text) !== false);
          return;
        }
        logQuote_(chatId, fbAns.items || []); quotedAdd_(chatId, fbAns.items || []);
        logDeliveredTurn_(chatId, text, fbAns.text, message.date, sendTelegram_(chatId, fbAns.text) !== false);
        return;
      }
      var fbMiss = productAskMiss_(text);
      if (fbMiss) {
        escalateToDoctor_(chatId, text, 'مش متوفر: ' + fbMiss);
        logDeliveredTurn_(chatId, text, PRODUCT_MISSING_REPLY_, message.date, sendTelegram_(chatId, PRODUCT_MISSING_REPLY_) !== false);
        return;
      }
      escalateToDoctor_(chatId, text, 'البوت مقدرش يرد — يفضّل ترد بنفسك');
      var fbs = ['ثواني وأرجع لحضرتك بالرد 🙏', 'وصلت رسالة حضرتك، الصيدلي هيرد على حضرتك هنا في أقرب وقت 🌸',
                 'تمام، بنراجع طلب حضرتك وهنرد هنا حالًا 🙏'];
      var fb = fbs[Math.floor(Math.random() * fbs.length)];
      logDeliveredTurn_(chatId, text, fb, message.date, sendTelegram_(chatId, fb) !== false);
      return;
    }

    // --- خط أحمر: كلمات بتحوّل للدكتور فورًا ---
    for (var k = 0; k < ESCALATE_KEYWORDS.length; k++) {
      if (nText.indexOf(normalizeArabic(ESCALATE_KEYWORDS[k])) !== -1) {
        escalateToDoctor_(chatId, text, 'كلمة تستدعي مراجعة: ' + ESCALATE_KEYWORDS[k]);
        const r = 'سؤالك ده محتاج رأي الدكتور شخصيًا 🙏 حوّلته له دلوقتي وهيرد عليك بنفسه هنا.';
        logDeliveredTurn_(chatId, text, r, message.date, sendTelegram_(chatId, r) !== false);
        return;
      }
    }

    // --- نية طلب/توصيل ---
    if (hasAnyWord_(nText, ORDER_WORDS_) || phone) {
      handleOrderIntent_(chatId, text, history, message.date);
      return;
    }

    // --- ⚡ الرد المحلي السريع: تحية / صنف / سعر / نقاط ---
    const quick = tryLocalReply_(chatId, text, history);
    if (quick) {
      logDeliveredTurn_(chatId, text, quick, message.date, sendTelegram_(chatId, quick) !== false);
      return;
    }

    // --- مفهمناش محليًا: نجرب الذكاء الاصطناعي ---
    const cls = classifyCustomerMessage(text, history);

    if (cls.type === 'MEDICAL') {
      escalateToDoctor_(chatId, text, 'سؤال طبي');
      const r = 'سؤالك محتاج رأي الدكتور 🙏 حوّلته له وهيرد عليك بنفسه هنا.';
      logDeliveredTurn_(chatId, text, r, message.date, sendTelegram_(chatId, r) !== false);
      return;
    }

    if (cls.type === 'PRODUCT' && cls.product) {
      handleProductQuery_(chatId, text, cls.product, history, message.date);
      return;
    }

    if (cls.type === 'ORDER') {
      handleOrderIntent_(chatId, text, history, message.date);
      return;
    }

    // --- كلام عام: نحاول نصيغ رد، ولو فشل منسيبش العميل ---
    const nm = getKnownCustomerName_(chatId);
    var reply = null;

    if (cls.type !== 'FAILED') {
      const genPrompt = formatHistory(history) +
        'انت مساعد ' + PHARMACY_NAME + '، بترد بالعامية المصرية بشكل ودود ومختصر (سطرين بالكتير).\n' +
        'قواعد مهمة:\n' +
        '- متذكرش أي أسعار ولا أسماء أصناف ولا تقول إن حاجة متوفرة أو مش متوفرة.\n' +
        '- متقولش إنك سجلت أو عملت أوردر أو هتطلع عنوان من السيستم.\n' +
        '- متكررش "تحت أمرك" لو قلتها قبل كده.\n' +
        (nm ? '- اسم العميل: ' + nm + '\n' : '') +
        '\nالرسالة: "' + text + '"';
      reply = callGemini(genPrompt);
      if (reply && replyHasInventedNumbers_(reply, [])) reply = null;
    }

    if (!reply) {
      // جيميني واقع — نرد رد محترم ونحوّل، مش نقول "ضغط على النظام"
      reply = 'تحت أمرك يا فندم 🌸 قولي اسم الصنف اللي محتاجه وأقولك متوفر ولا لأ وبكام.';
      escalateToDoctor_(chatId, text, 'الذكاء الاصطناعي مردش — يفضّل ترد بنفسك');
    }

    logDeliveredTurn_(chatId, text, reply, message.date, sendTelegram_(chatId, reply) !== false);

  } catch (e) {
    Logger.log('خطأ handleCustomerMessage: ' + e.message);
    try {
      escalateToDoctor_(chatId, (message.text || '[رسالة]'), 'خطأ تقني: ' + e.message);
      sendTelegram_(chatId, 'ثانية واحدة يا فندم 🙏 الدكتور هيرد عليك حالًا.');
    } catch (e2) {}
  }
}

// --- سؤال عن صنف ---
function handleProductQuery_(chatId, text, product, history, arrivalUnix) {
  if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return; }
  const results = searchStock(product);

  if (!results.length) {
    logUnavailableRequest_(chatId, product);
    escalateToDoctor_(chatId, text, 'مش متوفر: ' + product);
    logDeliveredTurn_(chatId, text, PRODUCT_MISSING_REPLY_, arrivalUnix, sendTelegram_(chatId, PRODUCT_MISSING_REPLY_) !== false);
    return;
  }

  const answer = buildProductAnswer_(results, product);
  if (!answer.available) {
    escalateToDoctor_(chatId, text, 'مش متوفر: ' + product);
    logDeliveredTurn_(chatId, text, answer.text, arrivalUnix, sendTelegram_(chatId, answer.text) !== false);
    return;
  }
  logQuote_(chatId, answer.items || []);

  // نخلي المودل يصيغ جملة تقديم بس — من غير أي أرقام
  const nm = getKnownCustomerName_(chatId);
  const wrapPrompt = formatHistory(history) +
    'انت مساعد ' + PHARMACY_NAME + '. اكتب جملة واحدة قصيرة جدًا بالعامية المصرية تقدّم بيها النتيجة دي للعميل.\n' +
    'ممنوع تمامًا: تكتب أي رقم، أو أي سعر، أو أي اسم صنف، أو تزود معلومة من عندك.\n' +
    'جملة ترحيبية/تمهيدية بس، وبعدها هنلزق النتيجة تحتها.\n' +
    (nm ? 'اسم العميل: ' + nm + '\n' : '') +
    'العميل سأل عن: "' + product + '"\n' +
    'النتيجة: ' + (answer.available ? 'متوفر' : 'مش متوفر');

  var intro = callGemini(wrapPrompt);
  if (!intro || replyHasInventedNumbers_(intro, []) || intro.length > 120) intro = '';

  const finalReply = (intro ? intro.trim() + '\n\n' : '') + answer.text;
  if (holdOn_(chatId) || sendTelegram_(chatId, finalReply) === false) { heldSilence_(chatId, text, arrivalUnix); return; }
  saveConversationTurn(chatId, text, finalReply, 'bot', arrivalUnix);
}

function linesFromHistory_(chatId, history) {
  var lines = [], blob = '';
  for (var i = (history || []).length - 1; i >= 0; i--) {
    if (history[i].role === 'bot' && String(history[i].text || '').indexOf('•') !== -1) { blob = history[i].text; break; }
  }
  String(blob).split('\n').forEach(function (row) {
    var m = String(row).match(/^[•\-]\s*(.+?)(?:\s*[×x]\s*(\d+))?(?:\s*=|$)/);
    if (!m) return;
    var name = m[1].replace(/\d+\s*جنيه.*/, '').trim();
    if (name.length < 2) return;
    lines.push({ name: name, q: parseInt(m[2], 10) || 1 });
  });
  if (lines.length) return lines;
  try {
    JSON.parse(CacheService.getScriptCache().get('quoted_' + chatId) || '[]').slice(-8).forEach(function (it) {
      if (it && it.name) lines.push({ name: it.name, q: 1, price: it.price });
    });
  } catch (e) {}
  return lines;
}
// --- نية الطلب/التوصيل: ملخص ثم تأكيد. الحفظ مش هنا. ---
function handleOrderIntent_(chatId, text, history, arrivalUnix) {
  if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return; }
  const phone = getCustomerPhone_(chatId) || extractPhone_(text);
  if (phone) saveCustomerPhone_(chatId, phone);
  function say(r) {
    if (holdOn_(chatId) || sendTelegram_(chatId, r) === false) { heldSilence_(chatId, text, arrivalUnix); return false; }
    saveConversationTurn(chatId, text, r, 'bot', arrivalUnix);
    return true;
  }
  if (!phone) {
    say('تمام يا فندم. ابعت لحضرتك رقم الموبايل والعنوان كامل (المنطقة والشارع وعلامة مميزة) عشان أجهز الملخص.');
    return;
  }
  var lines = linesFromHistory_(chatId, history);
  if (!lines.length) {
    say('تمام، الرقم وصل. اكتب لحضرتك اسم الصنف والكمية عشان أراجع التوفر وأبعتلك الملخص.');
    return;
  }
  const addressGuess = text.replace(/01[0125]\d{8}/g, '').trim();
  var ac = addressComplete_(addressGuess);
  if (!ac.ok) { say(addressAsk_(ac)); return; }
  if (!addressInDeliveryArea_(addressGuess).ok) {
    if (say(outOfAreaReply_()) !== false) escalateToDoctor_(chatId, addressGuess, 'عنوان بره منطقة التوصيل');
    return;
  }
  if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return; }
  var sum = sendOrderSummary_(chatId, { lines: lines, phone: phone, address: addressGuess });
  if (holdOn_(chatId)) { heldSilence_(chatId, text, arrivalUnix); return; }
  if (!sum) {
    say('الأصناف دي مش ظاهرة متوفرة في المخزون دلوقتي، فمش هقدر أجهز ملخص. الدكتور هيكلم حضرتك هنا.');
    escalateToDoctor_(chatId, lines.map(function (l) { return l.name; }).join('، '), 'طلب وأصناف مش متوفرة');
    return;
  }
  saveConversationTurn(chatId, text, sum, 'bot', arrivalUnix);
}
// ==== MODULE 29_telegram_webhook (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 10) إرسال تليجرام
// ===================================================================

/* تليجرام سقفه 4096 حرف للرسالة — الأطول بتتقسّم هنا تلقائي على حدود الأسطر،
   فأي رسالة طويلة (نواقص، تقارير) توصل كاملة بدل ما تترفض. */
function sendTelegramStaff(message, chatId, staff) {
  if (holdBlocksBotSend_(chatId, message, !!staff)) { Logger.log('hold: منع رد البوت ' + chatId); return; }
  if (isWa_(chatId)) { waSend_(String(chatId), message, null, !!staff); return; }
  const url = 'https://api.telegram.org/bot' + BOT_TOKEN + '/sendMessage';
  var text = String(message == null ? '' : message), MAX = 3800, parts = [];
  if (text.length <= MAX) {
    parts = [text];
  } else {
    var cur = '';
    text.split('\n').forEach(function (line) {
      while (line.length > MAX) {                     // سطر واحد أطول من الحد
        if (cur) { parts.push(cur); cur = ''; }
        parts.push(line.substring(0, MAX)); line = line.substring(MAX);
      }
      if ((cur + line).length + 1 > MAX) { parts.push(cur); cur = ''; }
      cur += line + '\n';
    });
    if (cur) parts.push(cur);
  }
  parts.forEach(function (p, i) {
    UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ chat_id: chatId,
        text: p + (parts.length > 1 ? '\n(' + (i + 1) + '/' + parts.length + ')' : '') }),
      muteHttpExceptions: true
    });
    if (i < parts.length - 1) Utilities.sleep(400);
  });
}

function sendTelegram_(chatId, message) {
  if (holdBlocksBotSend_(chatId, message)) { Logger.log('hold: منع رد البوت ' + chatId); return false; }
  sendTelegramStaff(varyEmoji_(chatId, message), chatId);
  return true;
}

// مؤشر "بيكتب دلوقتي..."
function sendTypingAction_(chatId) {
  if (isWa_(chatId)) { try { waTyping_(String(chatId)); } catch (e) {} return; }
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendChatAction', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ chat_id: chatId, action: 'typing' }),
      muteHttpExceptions: true
    });
  } catch (e) {}
}

// ===================================================================
// 11) إعداد الويبهوك (الرد في ثانية بدل دقيقة)
// ===================================================================

// ⚠️ حط هنا لينك الـ Web App بتاعك — لازم ينتهي بـ /exec مش /dev
// تجيبه منين: Deploy > New deployment > Web app
//   Execute as: Me   |   Who has access: Anyone
// وبعد ما يطلعلك اللينك، انسخه وحطه هنا بين علامتي التنصيص.
/* لينك الوسيط (Cloudflare Worker) لو متسجل — بيرد على تليجرام فورًا ويوصّل الرسالة هنا.
   من غيره تليجرام بيستلم 302 من جوجل ويفتكرها فشل ويعيد ويأخّر الرسايل. */
function tgHookUrl_() {
  var r = '';
  try { r = PropertiesService.getScriptProperties().getProperty('TG_RELAY_URL') || ''; } catch (e) {}
  return r || WEB_APP_URL;
}
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyETI5UTPwpMFOu-aWoKKHqyppa7ctTVJjckmbTxegDq7E3R3p6aEBzqt275HNL8SBfWg/exec';

// شغّلها مرة واحدة بعد ما تحط اللينك فوق
/* حالة البوت من لوحة التحكم */
function botStatus() {
  try {
    var r = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/getWebhookInfo',
      { muteHttpExceptions: true }).getContentText()).result || {};
    var props = PropertiesService.getScriptProperties();
    return { ok: true, url: r.url || '', viaRelay: !!props.getProperty('TG_RELAY_URL') && r.url === props.getProperty('TG_RELAY_URL'),
             pending: r.pending_update_count || 0, lastError: r.last_error_message || '',
             lastErrorAt: r.last_error_date ? Utilities.formatDate(new Date(r.last_error_date * 1000), 'Africa/Cairo', 'yyyy-MM-dd HH:mm') : '',
             polling: !r.url, provider: aiCfg_().provider, hasKey: !!aiCfg_().key, paused: botPaused_() };
  } catch (e) { return { ok: false, error: e.message, paused: botPaused_() }; }
}
/* بيسجّل لينك الوسيط ويحوّل تليجرام عليه */
function botSetRelay(url) {
  url = String(url || '').trim();
  if (!/^https:\/\/[^\s]+$/.test(url)) return { ok: false, error: 'اللينك لازم يبدأ بـ https://' };
  var props = PropertiesService.getScriptProperties();
  var res = JSON.parse(UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN +
    '/setWebhook?drop_pending_updates=true&url=' + encodeURIComponent(url), { muteHttpExceptions: true }).getContentText());
  if (res.ok) { props.setProperty('TG_RELAY_URL', url); props.setProperty('telegramWebhookOn', 'yes'); props.setProperty('queueCleared', 'yes'); }
  return { ok: !!res.ok, error: res.ok ? '' : (res.description || 'فشل') };
}

function setTelegramWebhook() {
  var url = WEB_APP_URL;

  if (!url || url.indexOf('ضع_لينك') !== -1) {
    Logger.log('❌ لسه محطتش اللينك في WEB_APP_URL فوق');
    Logger.log('   روح Deploy > New deployment > Web app، وانسخ اللينك وحطه هناك');
    return;
  }
  if (url.indexOf('/dev') !== -1) {
    Logger.log('❌ ده لينك تطوير (/dev) — تليجرام مش هيقدر يدخله وهيرجع 401');
    Logger.log('   لازم اللينك اللي بينتهي بـ /exec من Manage deployments');
    return;
  }
  if (url.indexOf('/exec') === -1) {
    Logger.log('❌ اللينك لازم ينتهي بـ /exec');
    return;
  }

  // drop_pending_updates=true → بيفضّي أي رسايل قديمة متراكمة في الطابور
  PropertiesService.getScriptProperties().deleteProperty('queueCleared');

  const res = UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + BOT_TOKEN + '/setWebhook?drop_pending_updates=true&url=' + encodeURIComponent(url),
    { muteHttpExceptions: true }
  );
  Logger.log(res.getContentText());

  const ok = JSON.parse(res.getContentText()).ok;
  if (ok) {
    PropertiesService.getScriptProperties().setProperty('telegramWebhookOn', 'yes');
    Logger.log('✅ الويبهوك اتفعّل — استنى دقيقة وشغّل checkWebhook للتأكد');
  }
}

// 🧹 بيفضّي الرسايل القديمة المتراكمة من غير ما يلمس أي إعداد تاني
// شغّلها لو حسيت إن البوت بيرد على رسايل قديمة أو بيتأخر بشكل غريب
function clearPendingQueue() {
  const before = JSON.parse(UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + BOT_TOKEN + '/getWebhookInfo',
    { muteHttpExceptions: true }).getContentText());
  const n = (before.result && before.result.pending_update_count) || 0;
  Logger.log('رسايل متراكمة في الطابور: ' + n);

  if (!WEB_APP_URL || WEB_APP_URL.indexOf('/exec') === -1) {
    Logger.log('❌ WEB_APP_URL مش مظبوط');
    return;
  }

  UrlFetchApp.fetch(
    'https://api.telegram.org/bot' + BOT_TOKEN +
    '/setWebhook?drop_pending_updates=true&url=' + encodeURIComponent(tgHookUrl_()),
    { muteHttpExceptions: true });

  Logger.log('✅ الطابور اتفضّى — ابعت رسالة جديدة دلوقتي وشوف بترد في كام ثانية');
}

function deleteTelegramWebhook() {
  const url = 'https://api.telegram.org/bot' + BOT_TOKEN + '/deleteWebhook';
  const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  Logger.log(res.getContentText());
  PropertiesService.getScriptProperties().deleteProperty('telegramWebhookOn');
  Logger.log('🛑 الويبهوك اتقفل — رجعنا للـ polling كل دقيقة');
}
// ==== MODULE 30_stock (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 3) البحث في المخزون — تطبيع عربي قوي + ترتيب بالأولوية
// ===================================================================

// بيوحّد شكل الكلمة: الهمزات، الألف، التاء المربوطة، الياء، التطويل، وأل التعريف
function normalizeArabic(s) {
  var t = String(s || '')
    .replace(/&#\d+;/g, ' ')
    .replace(/[\u0640]/g, '')                 // التطويل ـــ
    .replace(/[\u064B-\u0652]/g, '')          // التشكيل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/ء/g, '')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064Aa-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim().toLowerCase();
  return t;
}

// بيشيل "ال" التعريف ويوحّد الألف الزيادة (بنادول = بانادول)
function stockKey_(s) {
  return normalizeArabic(s)
    .split(' ')
    .map(function(w){ return w.length > 3 && w.indexOf('ال') === 0 ? w.substring(2) : w; })
    .join(' ')
    .replace(/ا/g, '');   // بنشيل الألف خالص من مفتاح المقارنة
}

// كلمات منتشرة مش بتفيد في البحث
var STOP_WORDS_ = ['عندك','عندكم','عايز','عاوز','محتاج','ممكن','فيه','في','هل','لو','سمحت','من','فضلك','سعر','كام','بكام','علبه','علبة','شريط','برشام','دوا','دواء','صنف','طيب','طب','وفيه','وعندكم','موجود','متوفر','لسه','حضرتك','برضو','كمان'];

// كلمات كلام عادي مش أسماء أصناف ("اعرض" اتطابقت مع صنف "صن سويت عرض" لأن stockKey_ بيشيل الألف).
// بتتشال من البحث ومن استخراج اسم الصنف — بتتقارن بعد توحيد الألف زي بالظبط مفتاح المخزون.
var GENERIC_QUERY_WORDS_ = ['عرض','اعرض','اعرضلي','اعرضها','عروض','غالي','غاليه','رخيص','ارخص','اقتصادي','اقتصاديه','بديل','البديل','بدايل','حاجه','حاجة','زيه','زيها','زي','تاني','ايه','لا','تمام','ماشي','اه','ايوه','اوكي','شكرا','خلاص','معلش','قصدي','دا','ده','دي'];
// كلمات منتجات من حرفين (بتتشال عادةً لأن الكلمات القصيرة ملهاش لازمة) — "في رز طيب؟" كانت بترجع بحث فاضي وتاخد اللي قبلها
var SHORT_PRODUCT_WORDS_ = ['رز','بن','خل'];
// "هيكل" الكلمة من غير حروف العلة: سيرلاك = سيريلاك ، برفلجان = بيرفالجان (الألف بتتشال من stockKey_ قبل كده)
function skel_(w) { return String(w).replace(/[يو]/g, ''); }
var GENERIC_KEYS_ = null;
function isGenericWord_(w) {
  if (!GENERIC_KEYS_) {
    GENERIC_KEYS_ = {};
    GENERIC_QUERY_WORDS_.forEach(function (g) { GENERIC_KEYS_[stockKey_(g)] = true; });
  }
  return GENERIC_KEYS_[w] === true || GENERIC_KEYS_[stockKey_(w)] === true;
}

// بيقرا أعمدة المخزون المطلوبة بس (أسرع)، بالاسم مش بالرقم
function readStockRowsFresh_() {
  const ss = SpreadsheetApp.openById(STOCK_SHEET_ID);
  const sheet = ss.getSheets()[0];
  if (!sheet || sheet.getLastRow() <= 1) return [];

  const lastCol = sheet.getLastColumn();
  const header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  const idx = {};
  header.forEach(function(h, i) { idx[String(h || '').trim().toLowerCase()] = i; });

  const need = ['nameen','namear','price','stock','expire','units','activecomponent'];
  for (var i = 0; i < need.length; i++) {
    if (idx[need[i]] === undefined) {
      Logger.log('عمود ناقص في شيت المخزون: ' + need[i]);
      return [];
    }
  }

  const data = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
  const today = new Date();
  const out = [];

  for (var r = 0; r < data.length; r++) {
    const row = data[r];
    const stock = parseFloat(row[idx['stock']]) || 0;
    if (stock <= 0) continue;

    const nameAr = invCleanName_(row[idx['namear']]);
    const nameEn = invCleanName_(row[idx['nameen']]);
    const name = nameAr || nameEn;
    if (!name) continue;

    var daysToExpire = null;
    const expD = invParseDate_(row[idx['expire']], 'Africa/Cairo');
    if (expD) daysToExpire = Math.floor((expD - today) / 86400000);

    out.push({
      name: name,
      price: parseFloat(row[idx['price']]) || 0,
      stock: stock,
      units: parseFloat(row[idx['units']]) || 0,
      daysToExpire: daysToExpire,
      key: stockKey_(name + ' ' + nameEn),
      activeKey: stockKey_(row[idx['activecomponent']])
    });
  }
  return out;
}

// بنحتفظ بنسخة من المخزون في الذاكرة عشان منقراش الشيت مع كل رسالة.
// الشيت كبير (آلاف الصفوف) فقراءته كل مرة كانت بتاخد ثواني.
function readStockRows_() {
  try {
    const cache = CacheService.getScriptCache();
    const meta = cache.get('stk_meta');
    if (meta) {
      const n = parseInt(meta);
      const keys = [];
      for (var i = 0; i < n; i++) keys.push('stk_' + i);
      const parts = cache.getAll(keys);
      var joined = '';
      var ok = true;
      for (var j = 0; j < n; j++) {
        if (parts['stk_' + j] === undefined) { ok = false; break; }
        joined += parts['stk_' + j];
      }
      if (ok && joined) return JSON.parse(joined);
    }
  } catch (e) { /* الكاش وقع، هنقرا من الشيت عادي */ }

  const rows = readStockRowsFresh_();
  try {
    const json = JSON.stringify(rows);
    const CHUNK = 90000;
    const n = Math.ceil(json.length / CHUNK);
    const obj = {};
    for (var k = 0; k < n; k++) obj['stk_' + k] = json.substring(k * CHUNK, (k + 1) * CHUNK);
    const cache = CacheService.getScriptCache();
    cache.putAll(obj, STOCK_CACHE_MINUTES * 60);
    cache.put('stk_meta', String(n), STOCK_CACHE_MINUTES * 60);
  } catch (e) { /* عادي */ }
  return rows;
}

// لو حبيت تجبر تحديث المخزون فورًا بعد ما يتغير
function clearStockCache() {
  const cache = CacheService.getScriptCache();
  const meta = cache.get('stk_meta');
  if (meta) {
    const keys = ['stk_meta'];
    for (var i = 0; i < parseInt(meta); i++) keys.push('stk_' + i);
    cache.removeAll(keys);
  }
  Logger.log('✅ اتمسحت نسخة المخزون المحفوظة');
}

/* أشكال دوائية: لو العميل طلب "نقط" والمتوفر "شراب" من نفس الاسم/الماركة، ده تطابق قريب.
   ماركة تانية بنفس المادة الفعالة مش تطابق — البديل قرار الدكتور ومش بيتقال للعميل. */
var FORM_WORD_LIST_ = ['drops','drop','syrup','syr','tabs','tab','tablet','tablets','cap','caps','capsule','capsules','cream','ointment','oint','spray','gel','susp','suspension','amp','ampoule','ampule','vial','sachet','suppository','نقط','نقطة','قطرة','قطرات','شراب','أقراص','اقراص','قرص','حبوب','حبة','حبه','كبسول','كبسولة','كبسولات','كريم','مرهم','بخاخ','جل','لبوس','لبوسة','تحاميل','تحميلة','حقن','حقنة','أمبول','امبول','فيال','كيس','أكياس','معلق'];
var FORM_KEYS_ = null;
function isFormWord_(w) {
  if (!FORM_KEYS_) {
    FORM_KEYS_ = {};
    FORM_WORD_LIST_.forEach(function (g) { FORM_KEYS_[stockKey_(g)] = true; FORM_KEYS_[normalizeArabic(g)] = true; });
  }
  if (!w) return false;
  return FORM_KEYS_[w] === true || FORM_KEYS_[stockKey_(w)] === true || FORM_KEYS_[normalizeArabic(w)] === true;
}
/* أسماء مواد فعالة بالعربي والإنجليزي — سهل التوسيع. من غير أسماء تجارية عشان الماركة متبقاش "نفس المادة" بالغلط */
var ING_ALIAS_GROUPS_ = [
  ['simethicone', 'سيميثيكون', 'سميثيكون', 'سيميتيكون', 'سيميتكون'],
  ['paracetamol', 'باراسيتامول', 'اسيتامينوفين', 'acetaminophen'],
  ['ibuprofen', 'ايبوبروفين', 'ايبوبروفن'],
  ['diclofenac', 'ديكلوفيناك'],
  ['amoxicillin', 'اموكسيسيلين', 'أموكسيسيلين'],
  ['omeprazole', 'اوميبرازول', 'أوميبرازول'],
  ['pantoprazole', 'بانتوبرازول'],
  ['metformin', 'ميتفورمين'],
  ['atorvastatin', 'اتورفاستاتين'],
  ['cetirizine', 'سيتريزين'],
  ['loratadine', 'لوراتادين'],
  ['domperidone', 'دومبيريدون'],
  ['hyoscine', 'هيوسين'],
  ['salbutamol', 'سالبيوتامول'],
  ['metoclopramide', 'ميتوكلوبراميد'],
  ['lactulose', 'لاكتولوز', 'لاكتيولوز'],
  ['ambroxol', 'امبروكسول'],
  ['azithromycin', 'ازيثرومايسين'],
  ['ciprofloxacin', 'سيبروفلوكساسين'],
  ['metronidazole', 'ميترونيدازول']
];
var ING_ALIAS_INDEX_ = null;
function ingAliasKeys_(word) {
  if (!ING_ALIAS_INDEX_) {
    ING_ALIAS_INDEX_ = {};
    ING_ALIAS_GROUPS_.forEach(function (g) {
      var keys = [];
      g.forEach(function (n) { var k = stockKey_(n); if (k && keys.indexOf(k) === -1) keys.push(k); });
      keys.forEach(function (k) { ING_ALIAS_INDEX_[k] = keys; });
    });
  }
  var k = stockKey_(word);
  return (k && ING_ALIAS_INDEX_[k]) || (k ? [k] : []);
}
function wordHitsName_(word, it) {
  var toks = String(it.key || '').split(' ').filter(Boolean);
  var keys = ingAliasKeys_(word), sk = skel_(stockKey_(word));
  for (var i = 0; i < keys.length; i++) {
    var qw = keys[i];
    if (qw.length < 4) continue;
    for (var t = 0; t < toks.length; t++) {
      if (toks[t] === qw) return true;
      if (qw.length >= 5 && (toks[t].indexOf(qw) === 0 || qw.indexOf(toks[t]) === 0)) return true;
    }
  }
  if (sk.length >= 4) {
    for (var t2 = 0; t2 < toks.length; t2++) if (skel_(toks[t2]) === sk) return true;
  }
  return false;
}
function formWordHits_(formWord, it) {
  var qw = stockKey_(formWord);
  if (!qw) return false;
  var toks = String(it.key || '').split(' ').filter(Boolean);
  for (var i = 0; i < toks.length; i++) {
    var tok = toks[i];
    if (tok === qw) return true;
    if (qw.length >= 4 && tok.indexOf(qw) === 0) return true;
    if (tok.length >= 4 && qw.indexOf(tok) === 0) return true;
  }
  return false;
}
function withClose_(it, why, askedForm) {
  var c = {};
  for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) c[k] = it[k];
  c.closeMatch = true;
  c.closeWhy = why || 'partial';
  c.askedForm = askedForm || '';
  return c;
}
function askedFormWords_(query) {
  return normalizeArabic(query).split(' ').filter(function (w) { return isFormWord_(w); });
}
function tagFormMismatch_(items, query) {
  var forms = askedFormWords_(query);
  if (!forms.length) return items;
  var label = forms.join(' ');
  return items.map(function (it) {
    if (it.closeMatch) return it;
    var miss = forms.some(function (f) { return !formWordHits_(f, it); });
    return miss ? withClose_(it, 'form', label) : it;
  });
}
/* طبقة تانية بس لو مفيش تطابق قوي: نفس المنتج (الاسم/الماركة) بشكل تاني. من غير بدائل بنفس المادة. */
function closeStockMatches_(rows, qWords, askedForm) {
  var subst = [], forms = [];
  qWords.forEach(function (w) { (isFormWord_(w) ? forms : subst).push(w); });
  if (!subst.length) return [];
  if (!askedForm) askedForm = forms.join(' ');
  var out = [];
  for (var i = 0; i < rows.length; i++) {
    var it = rows[i];
    if (it.daysToExpire !== null && it.daysToExpire < MIN_EXPIRY_DAYS_TO_OFFER) continue;
    var nameHits = [], misses = [];
    for (var s = 0; s < subst.length; s++) {
      if (wordHitsName_(subst[s], it)) nameHits.push(subst[s]);
      else misses.push(subst[s]);
    }
    /* كلمة مش في الاسم = مش نفس المنتج، حتى لو المادة الفعالة واحدة */
    if (!nameHits.length || misses.length) continue;
    var longest = subst.slice().sort(function (a, b) { return b.length - a.length; })[0];
    if (nameHits.indexOf(longest) === -1 && longest.length >= 6) continue;
    var formMiss = forms.some(function (f) { return !formWordHits_(f, it); });
    var why = formMiss ? 'form' : '';
    out.push({ item: it, score: nameHits.length * 100, why: why });
  }
  out.sort(function (a, b) { return b.score - a.score; });
  var seen = {}, res = [];
  for (var j = 0; j < out.length && res.length < MAX_RESULTS_TO_SHOW; j++) {
    if (seen[out[j].item.name]) continue;
    seen[out[j].item.name] = 1;
    res.push(out[j].why ? withClose_(out[j].item, out[j].why, askedForm) : out[j].item);
  }
  return res;
}

// البحث الأساسي — بيرجع نتايج مرتبة بالأهمية
// الفكرة: بنقارن كل كلمة في سؤال العميل بكل كلمة في اسم الصنف،
// وبندي درجة أعلى للتطابق الكامل. كده "بنادول" بتوصل لـ"بانادول"
// من غير ما تجيب "باندولين" (حفاضات) معاها.
function searchStock(query) {
  try {
    const rows = readStockRows_();
    if (!rows.length) return [];

    const qKey = stockKey_(query);
    if (!qKey) return [];

    const qWords = qKey.split(' ').filter(function(w) {
      return w.length >= 2 && STOP_WORDS_.indexOf(w) === -1 && !isGenericWord_(w);
    });
    if (!qWords.length) return [];

    const qSk = qWords.map(skel_);
    const scored = [];
    for (var i = 0; i < rows.length; i++) {
      const it = rows[i];
      const toks = it.key.split(' ').filter(function(t){ return t; });
      var score = 0, hit = 0;

      if (qKey.length >= 3 ? it.key.indexOf(qKey) !== -1 : toks.indexOf(qKey) !== -1) score += 60;   // العبارة كلها موجودة

      for (var w = 0; w < qWords.length; w++) {
        const qw = qWords[w];
        var best = 0;
        for (var t = 0; t < toks.length; t++) {
          const tok = toks[t];
          if (tok === qw) best = Math.max(best, 40);                                   // تطابق تام
          else if (qw.length >= 3 && tok.indexOf(qw) === 0) best = Math.max(best, Math.round(40 * qw.length / tok.length)); // بداية الكلمة
          else if (qw.length >= 3 && tok.indexOf(qw) !== -1) best = Math.max(best, Math.round(28 * qw.length / tok.length));
        }
        if (best === 0 && qSk[w].length >= 3) {   // اختلاف إملاء بسيط (سيرلاك/سيريلاك): بنقارن من غير ي و و
          for (var t2 = 0; t2 < toks.length; t2++) {
            const ts = skel_(toks[t2]);
            if (ts === qSk[w]) best = Math.max(best, 34);
            else if (qSk[w].length >= 4 && ts.indexOf(qSk[w]) === 0) best = Math.max(best, Math.round(30 * qSk[w].length / ts.length));
          }
        }
        /* المادة الفعالة لوحدها مش تطابق للعميل: ماركة تانية بنفس المادة بديل، والدكتور هو اللي يعرضه */
        if (best > 0) hit++;
        score += best;
      }
      if (!hit) continue;

      if (hit === qWords.length) score += 25;
      if (it.stock >= 1) score += 8;
      if (it.daysToExpire !== null && it.daysToExpire < MIN_EXPIRY_DAYS_TO_OFFER) score -= 60;

      scored.push({ item: it, score: score, hit: hit });
    }
    var formLabel = askedFormWords_(query).join(' ');
    if (!scored.length) return closeStockMatches_(rows, qWords, formLabel);

    // لو فيه نتايج طابقت كل الكلمات، منعرضش غيرها
    const full = scored.filter(function(x){ return x.hit === qWords.length; });
    const pool = full.length ? full : scored;

    pool.sort(function(a, b) { return b.score - a.score; });

    // درجة ضعيفة = مفيش تطابق حقيقي. قبل ما نقول "مش متوفر" ندوّر على نفس المنتج بشكل تاني بس
    if (pool[0].score < MIN_MATCH_SCORE) return closeStockMatches_(rows, qWords, formLabel);

    const cutoff = pool[0].score * 0.6;
    return tagFormMismatch_(pool.filter(function(x){ return x.score >= cutoff; })
               .slice(0, 8)
               .map(function(x){ return x.item; }), query);
  } catch (e) {
    Logger.log('خطأ searchStock: ' + e.message);
    return [];
  }
}

// ===================================================================
// 4) بناء الرد من البيانات — الأسعار من هنا بس
// ===================================================================

function formatItemLine_(it) {
  var line = '• ' + it.name + ' — ' + Math.round(it.price) + ' جنيه';
  if (it.stock < LOW_STOCK_THRESHOLD) line += ' (كمية محدودة)';
  return line;
}

/* جملة العميل لما الاسم مش موجود. البديل مش بيتقترح؛ الدكتور هو اللي يقرر. */
var PRODUCT_MISSING_REPLY_ = 'مش موجود دلوقتي، تحب نوفّره لحضرتك ولا مستعجل والدكتور يشوفلك حل؟';

// بيرجع {text, prices[]} — prices هي الأرقام المسموح للمودل يذكرها
function buildProductAnswer_(results, askedFor) {
  const offerable = (results || []).filter(function(it) {
    if (it.closeMatch && it.closeWhy !== 'form') return false;
    return it.daysToExpire === null || it.daysToExpire >= MIN_EXPIRY_DAYS_TO_OFFER;
  });

  if (!offerable.length) {
    return {
      available: false,
      text: PRODUCT_MISSING_REPLY_,
      prices: [],
      items: []
    };
  }

  const show = offerable.slice(0, MAX_RESULTS_TO_SHOW);
  const prices = show.map(function(it){ return Math.round(it.price); });

  var text;
  var closeOnly = show.every(function (it) { return it.closeMatch && it.closeWhy === 'form'; });
  if (closeOnly) {
    var head = 'الشكل اللي حضرتك طلبته' + (show[0].askedForm ? ' (' + show[0].askedForm + ')' : '') + ' مش ظاهر عندي، المتوفر:';
    text = head + '\n' + show.map(formatItemLine_).join('\n');
    if (show.length > 1) text += '\n\nتحب أجهز لحضرتك أنهي واحد فيهم؟';
  } else if (show.length === 1) {
    const it = show[0];
    text = 'متوفر عندنا:\n' + formatItemLine_(it);
    if (it.units > 1) text += '\nالعلبة ' + it.units + ' ' + (it.units > 10 ? 'حبة' : 'وحدة');
  } else {
    text = 'عندنا الأنواع دي متوفرة دلوقتي:\n' + show.map(formatItemLine_).join('\n') +
           '\n\nتحب أجهز لحضرتك أنهي واحد فيهم؟';
  }
  return { available: true, text: text, prices: prices, items: show };
}
// ==== MODULE 40_customers_dashboard (split from server/Code.js; load order = file name order) ====


// 🩺 تشخيص شهري — يوم بيوم — بيوريك مبيعات وفواتير كل يوم لوحده في الـ Logs
function diagnoseLastMonthDays() {
  const folder = DriveApp.getFolderById(SALES_FOLDER);
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const first = new Date(y, m - 1, 1), last = new Date(y, m, 0);
  const dayCount = Math.round((last - first) / 86400000) + 1;

  let grandSales = 0, grandReturns = 0, grandInvoices = 0;
  Logger.log('📅 تشخيص ' + Utilities.formatDate(first, 'Africa/Cairo', 'yyyy-MM-dd') + ' → ' + Utilities.formatDate(last, 'Africa/Cairo', 'yyyy-MM-dd'));
  Logger.log('═══════════════════════════════');

  for (let i = 0; i < dayCount; i++) {
    const d = new Date(first.getTime() + i * 86400000);
    const dateStr = Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd');

    const salesFiles = folder.getFilesByName('sales' + dateStr + '.txt');
    const hasSales = salesFiles.hasNext();
    const salesContent = hasSales ? salesFiles.next().getBlob().getDataAsString('UTF-8') : '';

    const returnFiles = folder.getFilesByName('Returnsales' + dateStr + '.txt');
    const hasReturns = returnFiles.hasNext();
    const returnsContent = hasReturns ? returnFiles.next().getBlob().getDataAsString('UTF-8') : '';

    if (!hasSales && !hasReturns) {
      Logger.log(dateStr + ' | ⚠️ الملفين مفقودين خالص');
      continue;
    }

    const stats = parseStaffStats(salesContent + '\n' + returnsContent, dateStr);
    let daySales = 0, dayReturns = 0, dayInvoices = 0;
    Object.keys(stats).forEach(function(emp) {
      daySales += stats[emp].sales;
      dayReturns += stats[emp].returns_value;
      dayInvoices += stats[emp].invoices.size;
    });

    grandSales += daySales; grandReturns += dayReturns; grandInvoices += dayInvoices;
    Logger.log(dateStr + ' | فواتير: ' + dayInvoices + ' | مبيعات: ' + Math.round(daySales) +
      ' | مرتجع: ' + Math.round(dayReturns) +
      (hasSales ? '' : ' | ⚠️ sales مفقود') + (hasReturns ? '' : ''));
  }

  Logger.log('═══════════════════════════════');
  Logger.log('📊 الإجمالي: فواتير ' + grandInvoices + ' | مبيعات (قبل المرتجع) ' + Math.round(grandSales) +
    ' | مرتجع ' + Math.round(grandReturns) + ' | صافي ' + Math.round(grandSales - grandReturns));
}

function getHeaderMap(sheet) {
  var lastCol = sheet.getLastColumn();
  var header = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var map = {};
  header.forEach(function(h, i) { if (h) map[String(h).trim()] = i; });
  return map;
}

function isTruthy(v) {
  return v === true || v === 'TRUE' || v === 'true' || v === 1 || v === '1';
}

function getCustomers() {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sheet = ss.getSheetByName('Customers');
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var map = getHeaderMap(sheet);
  var lastCol = sheet.getLastColumn();
  var data = sheet.getRange(2, 1, sheet.getLastRow()-1, lastCol).getValues();

  function g(r, key, def) { return (map[key] !== undefined && r[map[key]] !== '') ? r[map[key]] : def; }

  return data.filter(function(r){ return map['phone'] !== undefined && r[map['phone']]; }).map(function(r){
    return {
      phone: String(g(r,'phone','')),
      name: g(r,'name',''),
      cls: g(r,'cls',''),
      monthly_visits: g(r,'monthly_visits',0),
      monthly_spend: g(r,'monthly_spend',0),
      days_since: g(r,'days_since',null),   /* null = مفيش بيانات، مش "النهاردة" */
      alert_days: g(r,'alert_days',30),
      incentive: g(r,'incentive',0),
      status: g(r,'status',''),
      customer_type: g(r,'customer_type','عرضي'),
      follow_up_count: g(r,'follow_attempts',0),
      last_contact_date: g(r,'contact_marked_at',''),
      is_blocked: isTruthy(g(r,'blocked',false))
    };
  });
}

/* ملف العميل: آخر مشتريات (من فواتير البيع) + الدين الحالي. بيمشي من الأحدث للأقدم ويقف بعد 5 فواتير. */
function getCustomerProfile(phone) {
  try {
    var canon = canonicalEgyptPhone_(phone);
    if (!canon) return { ok: false, error: 'رقم غير صالح' };
    var ck = 'fx_cprof_' + canon;
    var hit = fxCacheGet_(ck);
    if (hit) return hit;

    var folder = DriveApp.getFolderById(SALES_FOLDER);
    var tz = 'Africa/Cairo', today = new Date(), t0 = Date.now();
    var purchases = [], scanned = 0, MAXDAYS = 90;

    for (var i = 0; i < MAXDAYS && purchases.length < 5; i++) {
      if (Date.now() - t0 > 24000) break;   /* حماية من مهلة السكربت */
      var dateStr = Utilities.formatDate(new Date(today.getTime() - i * 86400000), tz, 'yyyy-MM-dd');
      var files = folder.getFilesByName('sales' + dateStr + '.txt');
      if (!files.hasNext()) continue;
      var content = files.next().getBlob().getDataAsString('UTF-8');
      scanned++;
      if (!content || content.indexOf(canon.substring(1)) === -1) continue;   /* فلتر سريع */

      var inv = {}, rx = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
      while ((m = rx.exec(content)) !== null) {
        var tuples = extractTuples('(' + m[1] + ')');
        for (var t = 0; t < tuples.length; t++) {
          try {
            var v = parseValues(tuples[t]);
            if (!v || v.length < 50) continue;
            if ((v[2] ? v[2].trim() : '') !== 'sale') continue;
            if (canonicalEgyptPhone_(v[45]) !== canon) continue;
            var id = v[1];
            if (!inv[id]) inv[id] = { date: dateStr, invoice: id, items: [], total: 0 };
            inv[id].items.push({ name: (v[6] ? v[6].trim() : (v[5] ? v[5].trim() : '؟')),
                                 qty: parseFloat(v[7]) || 0 });
            inv[id].total = invoicePaid_(v[35], v[37], v[39]);
          } catch (e) { continue; }
        }
      }
      Object.keys(inv).sort(function (a, b) { return parseInt(b) - parseInt(a); })
        .forEach(function (id) { if (purchases.length < 5) purchases.push(inv[id]); });
    }

    var debt = null;
    try {
      var d = getDebtsSnap();
      (d && d.debtors || []).forEach(function (c) {
        if (canonicalEgyptPhone_(c.phone) === canon) debt = { net: c.net, daysSincePaid: c.daysSincePaid };
      });
    } catch (e2) {}

    var out = { ok: true, phone: canon, purchases: purchases, debt: debt,
                scannedDays: scanned, partial: (Date.now() - t0 > 24000) };
    fxCachePut_(ck, out, 1800);
    return out;
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* ═══ زيارات العملاء لفترة ═══
   كل يوم فات بيتحسب مرة واحدة ويتحفظ في شيت "زيارات يومية" (التاريخ | JSON {رقم:[فواتير, إنفاق]}).
   الزيارة = يوم فيه فاتورة بيع على رقم العميل. النهاردة بيتحسب لحظي ومش بيتحفظ. */
var VISITS_SHEET = 'زيارات يومية';

function visitDay_(folder, dateStr) {
  var files = folder.getFilesByName('sales' + dateStr + '.txt');
  if (!files.hasNext()) return {};
  var content = files.next().getBlob().getDataAsString('UTF-8');
  if (!content) return {};
  var inv = {}, rx = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
  while ((m = rx.exec(content)) !== null) {
    var tuples = extractTuples('(' + m[1] + ')');
    for (var t = 0; t < tuples.length; t++) {
      try {
        var v = parseValues(tuples[t]);
        if (!v || v.length < 50) continue;
        if ((v[2] ? v[2].trim() : '') !== 'sale') continue;
        var ph = canonicalEgyptPhone_(v[45]);
        if (!ph || ph.length < 10) continue;
        inv[v[1]] = { p: ph, s: invoicePaid_(v[35], v[37], v[39]) };
      } catch (e) { continue; }
    }
  }
  var out = {};
  Object.keys(inv).forEach(function (id) {
    var x = inv[id];
    if (!out[x.p]) out[x.p] = [0, 0];
    out[x.p][0]++; out[x.p][1] = Math.round((out[x.p][1] + x.s) * 100) / 100;
  });
  return out;
}

function getCustomerVisits(days) {
  try {
    days = parseInt(days, 10);
    if ([30, 60, 90, 180, 365].indexOf(days) === -1) days = 30;
    var ck = 'fx_cvis_' + days, hit = fxCacheGet_(ck);
    if (hit) return hit;

    var tz = 'Africa/Cairo', t0 = Date.now(), now = new Date();
    var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
    var folder = DriveApp.getFolderById(SALES_FOLDER);
    var sh = getOrCreateSheet_(VISITS_SHEET, ['التاريخ', 'زيارات']);
    sh.getRange('A:A').setNumberFormat('@');
    var stored = {};
    if (sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 2).getDisplayValues().forEach(function (r) {
        try { stored[String(r[0]).substring(0, 10)] = JSON.parse(r[1] || '{}'); } catch (e) {}
      });
    }

    var agg = {}, missing = 0, add = [], from = '';
    function addDay(d, map) {
      Object.keys(map).forEach(function (ph) {
        var a = agg[ph] || (agg[ph] = { v: 0, n: 0, s: 0, l: '' });
        a.v++; a.n += map[ph][0]; a.s += map[ph][1];
        if (d > a.l) a.l = d;
      });
    }
    for (var i = days - 1; i >= 0; i--) {
      var d = Utilities.formatDate(new Date(now.getTime() - i * 86400000), tz, 'yyyy-MM-dd');
      if (!from) from = d;
      if (d === today) { try { addDay(d, visitDay_(folder, d)); } catch (e) {} continue; }
      if (stored[d]) { addDay(d, stored[d]); continue; }
      if (Date.now() - t0 > 22000) { missing++; continue; }   /* الباقي في النداء الجاي */
      var map = {};
      try { map = visitDay_(folder, d); } catch (e) {}
      add.push([d, JSON.stringify(map)]);
      addDay(d, map);
    }
    if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 2).setValues(add);

    Object.keys(agg).forEach(function (k) { agg[k].s = Math.round(agg[k].s); });
    var out = { ok: true, days: days, from: from, to: today, missingDays: missing, customers: agg };
    if (!missing) fxCachePut_(ck, out, 1800);
    return out;
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function getHistory(phone) {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sheet = ss.getSheetByName('History');
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var data = sheet.getRange(2, 1, sheet.getLastRow()-1, 7).getValues();
  return data
    .filter(function(r){return String(r[1]) === String(phone);})
    .map(function(r){return {timestamp:r[0],phone:r[1],name:r[2],type:r[3],text:r[4],result:r[5],note:r[6]};})
    .reverse().slice(0,20);
}

function saveHistory(data) {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  ss.getSheetByName('History').appendRow([
    new Date().toISOString(), data.phone, data.name, data.type, data.text, data.result, data.note||''
  ]);
  registerFollowUpContact(ss, data.phone, data.result);
}

function registerFollowUpContact(ss, phone, result) {
  var custSheet = ss.getSheetByName('Customers');
  if (!custSheet || custSheet.getLastRow() <= 1) return;
  var map = getHeaderMap(custSheet);
  var lastCol = custSheet.getLastColumn();
  var data = custSheet.getRange(2, 1, custSheet.getLastRow()-1, lastCol).getValues();

  for (var i = 0; i < data.length; i++) {
    if (map['phone'] === undefined || String(data[i][map['phone']]) !== String(phone)) continue;
    var rowIndex = i + 2;
    var status = map['status'] !== undefined ? data[i][map['status']] : '';
    var isBlocked = map['blocked'] !== undefined ? isTruthy(data[i][map['blocked']]) : false;
    if (isBlocked) return;

    if (result === 'bought') {
      if (map['status'] !== undefined) custSheet.getRange(rowIndex, map['status']+1).setValue('نشط');
      if (map['follow_attempts'] !== undefined) custSheet.getRange(rowIndex, map['follow_attempts']+1).setValue(0);
      if (map['contact_marked_at'] !== undefined) custSheet.getRange(rowIndex, map['contact_marked_at']+1).setValue('');
      if (map['follow_deadline'] !== undefined) custSheet.getRange(rowIndex, map['follow_deadline']+1).setValue('');
      return;
    }
    if (status === 'تنبيه' && map['status'] !== undefined) {
      custSheet.getRange(rowIndex, map['status']+1).setValue('تمت المتابعة - في الانتظار');
    }
    if (map['contact_marked_at'] !== undefined) {
      custSheet.getRange(rowIndex, map['contact_marked_at']+1).setValue(new Date().toISOString());
    }
    if (map['follow_attempts'] !== undefined) {
      var cur = parseInt(data[i][map['follow_attempts']]) || 0;
      custSheet.getRange(rowIndex, map['follow_attempts']+1).setValue(cur + 1);
    }
    return;
  }
}

function getBlockedCustomers() {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var sheet = ss.getSheetByName('Customers');
  if (!sheet || sheet.getLastRow() <= 1) return [];
  var map = getHeaderMap(sheet);
  var lastCol = sheet.getLastColumn();
  var data = sheet.getRange(2, 1, sheet.getLastRow()-1, lastCol).getValues();
  if (map['blocked'] === undefined) return [];
  return data.filter(function(r){ return isTruthy(r[map['blocked']]); }).map(function(r){
    return {
      phone: String(r[map['phone']]),
      name: r[map['name']],
      cls: r[map['cls']],
      blocked_reason: map['blocked_reason'] !== undefined ? (r[map['blocked_reason']] || '') : ''
    };
  });
}

function setCustomerBlocked(phone, blocked) {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var custSheet = ss.getSheetByName('Customers');
  if (!custSheet || custSheet.getLastRow() <= 1) return;
  var map = getHeaderMap(custSheet);
  var lastCol = custSheet.getLastColumn();
  var data = custSheet.getRange(2, 1, custSheet.getLastRow()-1, lastCol).getValues();

  for (var i = 0; i < data.length; i++) {
    if (map['phone'] === undefined || String(data[i][map['phone']]) !== String(phone)) continue;
    var rowIndex = i + 2;
    if (map['blocked'] !== undefined) custSheet.getRange(rowIndex, map['blocked']+1).setValue(blocked);
    if (map['status'] !== undefined) {
      custSheet.getRange(rowIndex, map['status']+1).setValue(blocked ? 'محظور' : 'نشط');
    }
    if (!blocked) {
      if (map['follow_attempts'] !== undefined) custSheet.getRange(rowIndex, map['follow_attempts']+1).setValue(0);
      if (map['contact_marked_at'] !== undefined) custSheet.getRange(rowIndex, map['contact_marked_at']+1).setValue('');
    }
    return;
  }
}

function getDashboard(params) {
  var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
  var custSheet = ss.getSheetByName('Customers');
  var rawSheet = ss.getSheetByName('RawSales');
  var histSheet = ss.getSheetByName('History');

  var fromStr = params.from || Utilities.formatDate(new Date(0), 'Africa/Cairo', 'yyyy-MM-dd');
  var toStr = params.to || Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var from = new Date(fromStr + 'T00:00:00');
  var to = new Date(toStr + 'T23:59:59');

  var rawData = (rawSheet && rawSheet.getLastRow() > 1) ? rawSheet.getRange(2, 1, rawSheet.getLastRow()-1, 6).getValues() : [];
  var customerDates = {};
  rawData.forEach(function(r) {
    var ts = r[0], phone = String(r[1]);
    if (!ts || !phone) return;
    var d = new Date(ts);
    if (isNaN(d.getTime())) return;
    if (!customerDates[phone]) customerDates[phone] = [];
    customerDates[phone].push(d);
  });

  var custMap = custSheet ? getHeaderMap(custSheet) : {};
  var custLastCol = custSheet ? custSheet.getLastColumn() : 0;
  var custData = (custSheet && custSheet.getLastRow() > 1) ? custSheet.getRange(2, 1, custSheet.getLastRow()-1, custLastCol).getValues() : [];
  var newCustomers = 0, purchasing = 0, returnCustomers = 0, lossCustomers = 0;
  var openAlerts = 0, pendingFollowups = 0, failedFollowups = 0, blockedCount = 0;

  custData.forEach(function(r) {
    var phone = String(r[custMap['phone']]);
    var status = r[custMap['status']];
    var alertDays = r[custMap['alert_days']] || 30;
    var followUpCount = r[custMap['follow_attempts']] || 0;
    var isBlocked = custMap['blocked'] !== undefined ? isTruthy(r[custMap['blocked']]) : false;
    var dates = customerDates[phone] || [];
    var inPeriod = dates.filter(function(d){ return d >= from && d <= to; });
    var beforePeriod = dates.filter(function(d){ return d < from; });

    if (inPeriod.length > 0) purchasing++;

    var firstEver = dates.length ? new Date(Math.min.apply(null, dates)) : null;
    if (firstEver && firstEver >= from && firstEver <= to) newCustomers++;

    if (beforePeriod.length > 0 && inPeriod.length > 0) {
      var lastBefore = new Date(Math.max.apply(null, beforePeriod));
      if ((from - lastBefore) / 86400000 > alertDays) returnCustomers++;
    }
    if (beforePeriod.length > 0 && inPeriod.length === 0) {
      var lastAny = new Date(Math.max.apply(null, dates));
      if ((to - lastAny) / 86400000 > alertDays) lossCustomers++;
    }

    if (isBlocked) { blockedCount++; if (followUpCount >= FOLLOWUP_MAX_ATTEMPTS) failedFollowups++; }
    else if (status === 'تنبيه') openAlerts++;
    else if (status === 'تمت المتابعة - في الانتظار') pendingFollowups++;
  });

  var totalActive = custData.length;
  var returnRate = totalActive > 0 ? Math.round(returnCustomers / totalActive * 100) : 0;
  var lossRate = totalActive > 0 ? Math.round(lossCustomers / totalActive * 100) : 0;

  var histData = (histSheet && histSheet.getLastRow() > 1) ? histSheet.getRange(2, 1, histSheet.getLastRow()-1, 7).getValues() : [];
  var commTotal = 0, byType = { wa: 0, call: 0, sms: 0, note: 0 }, bought = 0, responded = 0;
  histData.forEach(function(r) {
    var ts = r[0];
    var d = ts ? new Date(ts) : null;
    if (!d || isNaN(d.getTime()) || d < from || d > to) return;
    commTotal++;
    var type = r[3];
    if (byType[type] !== undefined) byType[type]++;
    var result = r[5];
    if (result === 'bought') { bought++; responded++; }
    else if (result === 'answered' || result === 'later') responded++;
  });
  var responseRate = commTotal > 0 ? Math.round(responded / commTotal * 100) : 0;

  return {
    open_alerts: openAlerts,
    pending_followups: pendingFollowups,
    failed_followups: failedFollowups,
    blocked_count: blockedCount,
    range: { from: fromStr, to: toStr },
    new_customers: newCustomers,
    return_rate: returnRate,
    returning_customers: returnCustomers,
    purchasing_customers_in_range: purchasing,
    loss_rate: lossRate,
    lost_customers: lossCustomers,
    comm: {
      total: commTotal,
      by_type: byType,
      bought: bought,
      response_rate: responseRate
    }
  };
}
// ==== MODULE 41_bot_chat_admin (split from server/Code.js; load order = file name order) ====


/* 💬 صفحة المحادثات */
function chatLogRows_(maxRows) {
  var sh = chatLogSheet_(), n = sh.getLastRow() - 1;
  if (n < 1) return [];
  var take = Math.min(n, maxRows || 6000);
  return sh.getRange(sh.getLastRow() - take + 1, 1, take, 7).getDisplayValues();
}
function getBotChats() {
  var rows = chatLogRows_(6000), by = {}, P = PropertiesService.getScriptProperties().getProperties();
  rows.forEach(function (r, i) {
    var id = r[1]; if (!id) return;
    var c = by[id] || (by[id] = { id: id, name: '', phone: '', count: 0, last: '', lastText: '', lastRole: '', ord: -1 });
    if (r[2]) c.name = r[2]; if (r[3]) c.phone = r[3];
    c.count++;
    /* آخر صف اتكتب هو الأحدث. مقارنة نص الوقت بتغلط لو الشيت عارض التاريخ بشكل تاني. */
    if (i >= c.ord) { c.ord = i; c.last = r[0]; c.lastText = String(r[5]).slice(0, 120); c.lastRole = r[4]; }
  });
  var list = Object.keys(by).map(function (id) {
    var c = by[id]; c.pending = P['escp_' + id] || ''; c.hold = holdOn_(id); return c;
  });
  /* ربط الرقم بقاعدة عملاء الصيدلية: اسم العميل من شيت Customers (والرقم لو ناقص) — قراءة فقط */
  try {
    var cn = null;
    list.forEach(function (c) {
      var p = waChatPhone_(c.id); if (!p) return;
      if (cn === null) cn = customerNameMap_();
      if (cn[p]) { c.name = cn[p]; c.crm = true; }
      if (!c.phone) c.phone = p;
    });
  } catch (e) {}
  list.sort(function (a, b) { return (b.pending ? 1 : 0) - (a.pending ? 1 : 0) || (b.ord - a.ord); });
  list.forEach(function (c) { delete c.ord; });
  return { ok: true, chats: list.slice(0, 300) };
}
function getBotChat(id) {
  id = String(id || '');
  var msgs = chatLogRows_(8000).filter(function (r) { return r[1] === id; }).slice(-300)
    .map(function (r) { return { t: r[0], role: r[4], text: r[5], f: r[6] || '' }; });
  var w = chatWho_(id);
  return { ok: true, id: id, name: w.n, phone: w.p, hold: holdOn_(id),
           pending: PropertiesService.getScriptProperties().getProperty('escp_' + id) || '', msgs: msgs };
}
function botReply(id, text) {
  id = String(id || ''); text = String(text || '').trim();
  if (!id || !text) return { ok: false, error: 'الرسالة فاضية' };
  var r = tgApi_('sendMessage', { chat_id: id, text: text, _staff: true /* النص زي ما الموظف كتبه — من غير «رد الصيدلي:» */ });
  if (!r || !r.ok) return { ok: false, error: 'تيليجرام رفض الرسالة' + (r && r.description ? ': ' + r.description : '') };
  saveConversationTurn(id, '[سؤال محوّل للدكتور]', text, 'pharm');
  clearHandoff_(id);
  return { ok: true };
}
function botHold(id, on) {
  holdSet_(String(id), !!on);
  logChatRows_(id, [['sys', on ? '🤫 الصيدلي مسك المحادثة — البوت ساكت' : '▶️ البوت رجع يرد']]);
  return { ok: true, hold: !!on };
}
function botDone(id) {
  clearHandoff_(String(id));
  return { ok: true };
}

/* تذكير للصيدلي لو تحويل عدّى ١٠ دقايق من غير رد. بيشتغل من تريجر كل ١٠ دقايق — متتناداش من الكود.
   BOT_HOURS لو اتقرأت (من 9 لـ 2 بالليل / 9-17) التذكير يسكت بره المواعيد ومبيزودش العدّاد. لو النص مش مفهوم التذكير يكمّل. */
function parseBotHoursWindow_(hours) {
  var raw = String(hours || '');
  var s = normalizeArabic(raw);
  if (!s) return null;
  /* 9:00 رقم واحد (الساعة) مش 9 وبعدين 00 — النقطتين بتتشال في توحيد العربي */
  var re = /(\d{1,2})(?::\d{2})?/g, pos = [], m;
  while ((m = re.exec(raw))) { pos.push({ n: parseInt(m[1], 10), i: m.index }); if (pos.length === 2) break; }
  if (pos.length < 2 || isNaN(pos[0].n) || isNaN(pos[1].n)) return null;
  function night(hour, ctx) {
    if (/(ليل|مسا)/.test(ctx)) {
      if (hour >= 7 && hour <= 11) return hour + 12;
      return hour;
    }
    return hour;
  }
  var a = night(pos[0].n, normalizeArabic(raw.slice(0, pos[1].i)));
  var b = night(pos[1].n, normalizeArabic(raw.slice(pos[1].i)));
  if (a < 0 || a > 23 || b < 0 || b > 23) return null;
  return { start: a, end: b };
}
function withinBotHours_() {
  var hours = '';
  try { hours = botSettings_().hours || ''; } catch (e) { return true; }
  var w = parseBotHoursWindow_(hours);
  if (!w) return true;
  var nowH = 0, nowM = 0;
  try {
    var p = Utilities.formatDate(new Date(), 'Africa/Cairo', 'H:m').split(':');
    nowH = parseInt(p[0], 10); nowM = parseInt(p[1], 10) || 0;
  } catch (e2) { return true; }
  var cur = nowH * 60 + nowM, start = w.start * 60, end = w.end * 60;
  if (end <= start) return cur >= start || cur < end;
  return cur >= start && cur < end;
}
function parseCairoMinute_(s) {
  try { return Utilities.parseDate(String(s || ''), 'Africa/Cairo', 'yyyy-MM-dd HH:mm').getTime(); }
  catch (e) { return 0; }
}
function maskPhone_(phone) {
  var d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  return '…' + d.slice(-3);
}
function maskPhonesInText_(text) {
  return String(text || '').replace(/(?:\+?2)?0?1[0125]\d{8}/g, function (m) {
    var d = m.replace(/\D/g, '');
    return '…' + d.slice(-3);
  });
}
function remindPendingHandoffs() {
  try { waitingDigest_(); } catch (eW) { Logger.log('waitingDigest_: ' + eW.message); }
  var P = PropertiesService.getScriptProperties(), all = {};
  try { all = P.getProperties() || {}; } catch (e) { return; }
  var now = Date.now(), inHours = withinBotHours_();
  Object.keys(all).forEach(function (k) {
    if (k.indexOf('escp_') !== 0) return;
    var chatId = k.slice(5);
    if (!chatId || badChatId_(chatId)) return;
    var since = parseCairoMinute_(all[k]);
    if (!since) return;
    var waitMin = Math.floor((now - since) / 60000);
    if (waitMin < 10) return;
    var meta = {};
    try { meta = JSON.parse(all['escr_' + chatId] || '{}') || {}; } catch (eM) { meta = {}; }
    var n = parseInt(meta.n, 10) || 0;
    if (n >= 6) return;
    if (meta.at && (now - Number(meta.at)) < 9 * 60000) return;
    if (!inHours) return;
    var name = '', phone = '', last = '';
    try { name = getKnownCustomerName_(chatId) || ''; } catch (eN) {}
    try { phone = getVerifiedPhone_(chatId) || getCustomerPhone_(chatId) || ''; } catch (eP) {}
    try {
      var hist = getConversationHistory(chatId) || [];
      for (var i = hist.length - 1; i >= 0; i--) {
        if (hist[i].role === 'user' && hist[i].text && String(hist[i].text).charAt(0) !== '[') {
          last = String(hist[i].text).slice(0, 180);
          break;
        }
      }
    } catch (eH) {}
    sendTelegramStaff('⏰ لسه مستني رد\n' + (name || 'عميل') + (phone ? ' · ' + phone : '') +
      '\nمستني من ' + waitMin + ' دقيقة' + (last ? '\n"' + last + '"' : '') + '\n[#c' + chatId + ']', PERSONAL_CHAT);
    /* نسخة الجروب: آخر ٣ أرقام بس، ومن غير [#c] عشان الرقم متبقاش جوه العلامة والرد من الجروب مش بيتوصّل. */
    if (String(STAFF_GROUP) && String(STAFF_GROUP) !== String(PERSONAL_CHAT)) {
      var masked = maskPhone_(phone);
      var groupLast = maskPhonesInText_(last);
      sendTelegramStaff('⏰ لسه مستني رد\n' + (name || 'عميل') + (masked ? ' · ' + masked : '') +
        '\nمستني من ' + waitMin + ' دقيقة' + (groupLast ? '\n"' + groupLast + '"' : '') +
        '\nالرد على العميل من الشات الخاص، مش من الجروب.', STAFF_GROUP);
    }
    try { P.setProperty('escr_' + chatId, JSON.stringify({ n: n + 1, at: now })); } catch (eS) {}
  });
}
/* تريجرز كانت بتتظبط من المحرر. التنبيه بتاع التحويل بيتظبط لوحده.
   الكوبونات من زرار في الصيانة بس، عشان بتعدّل حالات. (تذكير الديون واقف.) */
var EDITOR_TRIGGERS_ = {
  remindPendingHandoffs: {
    label: 'تنبيه التحويل للصيدلي كل ١٠ دقايق',
    auto: true,
    install: function () { ScriptApp.newTrigger('remindPendingHandoffs').timeBased().everyMinutes(10).create(); }
  },
  callsChronicRefresh: {
    label: 'تحديث قايمة المتابعة (المزمن) كل ٣٠ دقيقة',
    auto: true,
    install: function () { ScriptApp.newTrigger('callsChronicRefresh').timeBased().everyMinutes(30).create(); }
  },
  callsDailySummary: {
    label: 'ملخص المكالمات على تليجرام كل يوم الساعة ١٠ بالليل',
    auto: true,
    install: function () { ScriptApp.newTrigger('callsDailySummary').timeBased().atHour(22).everyDays(1).inTimezone('Africa/Cairo').create(); }
  },
  gemExportHourly: {
    label: 'ملفات مساعد Gemini على الدرايف كل ساعة',
    auto: true,
    install: function () { ScriptApp.newTrigger('gemExportHourly').timeBased().everyHours(1).create(); }
  },
  camAutoSnap: {
    label: 'سحب لقطات الكاميرات كل 10 دقايق (8 صباحًا → 1 بالليل) على الدرايف',
    auto: false,
    install: function () { ScriptApp.newTrigger('camAutoSnap').timeBased().everyMinutes(10).create(); }
  },
  checkExpiredCoupons: {
    label: 'فحص الكوبونات كل يوم الساعة ٩',
    auto: false,
    install: function () { ScriptApp.newTrigger('checkExpiredCoupons').timeBased().atHour(9).everyDays(1).create(); }
  }
};
var TRIGGERS_ENSURED_MARK_ = 'handoff10+calls+summary+gem';
function ensureTriggers_(opts) {
  opts = opts || {};
  var which = String(opts.which || '');
  var names = [];
  if (which) {
    if (!EDITOR_TRIGGERS_[which]) return { ok: false, error: 'التنبيه ده مش معروف' };
    names = [which];
  } else {
    Object.keys(EDITOR_TRIGGERS_).forEach(function (k) { if (EDITOR_TRIGGERS_[k].auto) names.push(k); });
  }
  var have = {};
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) {
      var n = t.getHandlerFunction();
      have[n] = (have[n] || 0) + 1;
    });
  } catch (e) {
    return { ok: false, error: 'مقدرتش أقرأ التريجرز. لو جوجل طلب موافقة، اقبلها مرة واحدة — نفس صلاحية التحديث التلقائي واللقطة.', message: String(e.message || e).slice(0, 240) };
  }
  var created = [], existed = [], errors = [];
  names.forEach(function (name) {
    var spec = EDITOR_TRIGGERS_[name];
    if (have[name]) { existed.push(spec.label); return; }
    try { spec.install(); created.push(spec.label); have[name] = 1; }
    catch (e2) { errors.push(spec.label + ': ' + String(e2.message || e2).slice(0, 180)); }
  });
  var msg = errors.length ? ('مقدرتش أفعّل: ' + errors.join(' — '))
    : (created.length ? ('اتفعّل: ' + created.join('، ') + (existed.length ? '. وكان موجود: ' + existed.join('، ') : ''))
       : ('شغالة أصلًا: ' + existed.join('، ')));
  var ok = !errors.length;
  if (ok && (!which || which === 'remindPendingHandoffs')) {
    try { PropertiesService.getScriptProperties().setProperty('TRIGGERS_ENSURED', TRIGGERS_ENSURED_MARK_); } catch (eP) {}
  }
  return { ok: ok, created: created, existed: existed, errors: errors, message: msg, error: errors.length ? msg : '' };
}
/* ↩️ رجوع لمرة واحدة للإعدادات المتفق عليها: واتساب واقف على العملاء (رقم التجربة شغال)، محادثة Gemini 3.5 Flash، الصور على الموديل السريع.
   مبنلمسش: التوصيل والمواعيد وأرقام التجربة والتوكنات والرقم السري وقفل اللوحة. بيبعتلك على تيليجرام إيه اللي اتغيّر (قبل ← بعد). */
var SETTINGS_RESTORE_MARK_ = 'agreed-2026-10-25';
function restoreAgreedSettings_() {
  try {
    var P = PropertiesService.getScriptProperties();
    if (P.getProperty('SETTINGS_RESTORED') === SETTINGS_RESTORE_MARK_) return;
    var want = { BOT_PAUSED: '1', AI_PROVIDER: 'gemini', AI_BOT_MODEL: null, AI_DOSE_MODEL: null, PHOTO_MODEL: null };
    var changes = [];
    Object.keys(want).forEach(function (k) {
      var cur = P.getProperty(k), w = want[k];
      if ((cur === null || cur === undefined ? null : cur) === w) return;
      changes.push(k + ': ' + (cur === null || cur === undefined ? '(فاضي)' : cur) + ' ← ' + (w === null ? '(فاضي = الافتراضي)' : w));
      if (w === null) P.deleteProperty(k); else P.setProperty(k, w);
    });
    try { CacheService.getScriptCache().remove('bot_paused'); } catch (e1) {}
    P.setProperty('SETTINGS_RESTORED', SETTINGS_RESTORE_MARK_);
    sendTelegramStaff('↩️ رجّعت إعدادات البوت لآخر وضع اتفقنا عليه:\n' +
      (changes.length ? changes.join('\n') : 'كانت زي ما هي — مفيش حاجة اتغيّرت.') +
      '\n\nواتساب العملاء واقف (رقم التجربة بيرد). لتشغيله: /boton في الشات ده.', PERSONAL_CHAT);
  } catch (e) { Logger.log('restoreAgreedSettings_: ' + e.message); }
}
function maybeEnsureTriggers_() {
  restoreAgreedSettings_();
  var P = PropertiesService.getScriptProperties();
  /* تذكير الديون واقف: بيشيل التريجر القديم مرة واحدة */
  if (!DEBT_SMS_ENABLED && P.getProperty('DEBT_TRIGGER_REMOVED') !== '1') {
    try { removeDebtReminderTrigger_(); P.setProperty('DEBT_TRIGGER_REMOVED', '1'); } catch (eD) {}
  }
  if (P.getProperty('TRIGGERS_ENSURED') === TRIGGERS_ENSURED_MARK_) return;
  var failAt = parseInt(P.getProperty('TRIGGERS_ENSURED_FAIL') || '0', 10);
  if (failAt && (Date.now() - failAt) < 6 * 3600000) return;
  var r = ensureTriggers_();
  if (r && r.ok) { try { P.deleteProperty('TRIGGERS_ENSURED_FAIL'); } catch (e) {} }
  else { try { P.setProperty('TRIGGERS_ENSURED_FAIL', String(Date.now())); } catch (e2) {} }
}
function setupHandoffReminderTrigger() {
  var r = ensureTriggers_({ which: 'remindPendingHandoffs' });
  Logger.log(r.message || r.error || '');
  return r;
}

/* ═══ 📷 صور المحادثات: بتتحفظ في فولدر Drive خاص "صور البوت" وبتظهر في اللوحة بالرقم السري بس ═══ */
var BOT_PHOTO_KEEP_DAYS_ = 90;
function photoFolder_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('BOT_PHOTO_FOLDER');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var it = DriveApp.getFoldersByName('صور البوت'), fo = it.hasNext() ? it.next() : DriveApp.createFolder('صور البوت');
  P.setProperty('BOT_PHOTO_FOLDER', fo.getId());
  return fo;
}
function takePendingPhotos_(chatId) {
  try {
    var c = CacheService.getScriptCache(), k = 'pimg_' + chatId, v = c.get(k);
    if (v) c.remove(k);
    return v || '';
  } catch (e) { return ''; }
}
/* بتتسجّل أول ما صور العميل توصل، لكن الحفظ الفعلي بيحصل في الآخر (flushPhotoSave_) بعد ما الرد يتبعت. */
var PHOTO_SAVE_Q_ = null;
function savePhotosForLog_(chatId, fileIds) { PHOTO_SAVE_Q_ = { chatId: chatId, fileIds: fileIds || [] }; }
function flushPhotoSave_() {
  var q = PHOTO_SAVE_Q_; PHOTO_SAVE_Q_ = null;
  if (!q) return;
  try {
    var ids = savePhotosToDrive_(q.chatId, q.fileIds);
    if (!ids.length) return;
    var lock = LockService.getUserLock(), got = false;
    try { got = lock.tryLock(8000); } catch (eL) {}
    try {
      var sh = chatLogSheet_(), last = sh.getLastRow(), from = Math.max(2, last - 80);
      var vals = sh.getRange(from, 1, last - from + 1, 7).getValues();
      for (var i = vals.length - 1; i >= 0; i--) {
        var r = vals[i];
        if (String(r[1]) === String(q.chatId) && r[4] === 'user' && !r[6]) { sh.getRange(from + i, 7).setValue(ids.join(',')); break; }
      }
    } finally { if (got) { try { lock.releaseLock(); } catch (e2) {} } }
    cleanOldBotPhotos_();
  } catch (e) { Logger.log('flushPhotoSave_: ' + e.message); }
}
function savePhotosToDrive_(chatId, fileIds) {
  var ids = [];
  try {
    var fo = photoFolder_(), stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyyMMdd_HHmmss');
    (fileIds || []).slice(0, 10).forEach(function (fid, i) {
      try {
        var b = tgFileBlob_(fid); if (!b) return;
        ids.push(fo.createFile(b.setName(String(chatId) + '_' + stamp + '_' + (i + 1) + '.jpg')).getId());
      } catch (e1) { Logger.log('savePhoto: ' + e1.message); }
    });
  } catch (e) { Logger.log('savePhotosToDrive_: ' + e.message); }
  return ids;
}
/* مرة في اليوم (وقت ما صورة جديدة توصل): امسح الصور الأقدم من ٩٠ يوم */
function cleanOldBotPhotos_() {
  var P = PropertiesService.getScriptProperties(), today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  if (P.getProperty('BOT_PHOTO_CLEAN') === today) return;
  P.setProperty('BOT_PHOTO_CLEAN', today);
  try {
    var cut = Utilities.formatDate(new Date(Date.now() - BOT_PHOTO_KEEP_DAYS_ * 86400000), 'UTC', "yyyy-MM-dd'T'HH:mm:ss'Z'");
    var it = photoFolder_().searchFiles("createdDate < '" + cut + "'"), n = 0;
    while (it.hasNext() && n < 200) { it.next().setTrashed(true); n++; }
  } catch (e) { Logger.log('cleanOldBotPhotos_: ' + e.message); }
}
/* بترجّع الصورة كـ data URL. full=false → مصغّرة. بترفض أي ملف مش جوه فولدر الصور. */
function botPhoto(id, full) {
  id = String(id || '').replace(/[^\w-]/g, '');
  if (!id) return { ok: false, error: 'مفيش صورة' };
  try {
    var f = DriveApp.getFileById(id), fo = photoFolder_(), inside = false, ps = f.getParents();
    while (ps.hasNext()) if (ps.next().getId() === fo.getId()) inside = true;
    if (!inside) return { ok: false, error: 'مش من صور البوت' };
    var b = null;
    if (!full) { try { b = f.getThumbnail(); } catch (eT) { b = null; } }
    if (!b) b = f.getBlob();
    return { ok: true, data: 'data:' + (b.getContentType() || 'image/jpeg') + ';base64,' + Utilities.base64Encode(b.getBytes()) };
  } catch (e) { return { ok: false, error: 'الصورة اتمسحت أو مش متاحة' }; }
}

/* ⏳ عملاء كتبوا ومحدش رد عليهم أكتر من ساعتين: ملخص على تيليجرام (مرة كل 3 ساعات، جوه مواعيد العمل، من غير شاتات التجربة) */
function waitingDigest_() {
  var P = PropertiesService.getScriptProperties(), now = Date.now();
  if (!withinBotHours_()) return;
  if (now - (parseInt(P.getProperty('WAIT_DIGEST_AT'), 10) || 0) < 3 * 3600000) return;
  var rows = chatLogRows_(1500), last = {};
  rows.forEach(function (r) { if (r[1]) last[r[1]] = r; });
  var list = [];
  Object.keys(last).forEach(function (id) {
    var r = last[id];
    if (r[4] !== 'user' || String(id) === String(PERSONAL_CHAT) || badChatId_(id) || isTestChat_(id)) return;
    var t0 = 0; try { t0 = Utilities.parseDate(String(r[0]).slice(0, 16), 'Africa/Cairo', 'yyyy-MM-dd HH:mm').getTime(); } catch (e) {}
    var hrs = (now - t0) / 3600000;
    if (!t0 || hrs < 2 || hrs > 72) return;
    list.push({ id: id, name: r[2], phone: r[3], text: String(r[5]).replace(/\s+/g, ' ').slice(0, 45), hrs: Math.floor(hrs) });
  });
  if (!list.length) return;
  P.setProperty('WAIT_DIGEST_AT', String(now));
  list.sort(function (a, b) { return b.hrs - a.hrs; });
  sendTelegramStaff('⏳ عملاء مستنيين رد (' + list.length + '):\n' + list.slice(0, 10).map(function (c) {
    return '• ' + (c.name || maskPhone_(c.phone) || ('عميل ' + String(c.id).slice(-4))) + ' — من ' + c.hrs + ' ساعة: "' + maskPhonesInText_(c.text) + '"';
  }).join('\n') + '\n\nافتح صفحة "البوت" في اللوحة وردّ عليهم.', PERSONAL_CHAT);
}

/* NOVA Rx WhatsApp adapter. Inactive unless NOVA_WA_BRIDGE_TOKEN is configured. */
function novaWaAuthorized_(token) {
  var expected = PropertiesService.getScriptProperties().getProperty('NOVA_WA_BRIDGE_TOKEN') || '';
  token = String(token || '');
  if (expected.length < 32 || token.length !== expected.length) return false;
  var mismatch = 0;
  for (var i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ token.charCodeAt(i);
  return mismatch === 0;
}
function novaWaBridge_(d) {
  if (!novaWaAuthorized_(d.bridgeToken)) return { ok: false, error: 'unauthorized' };
  var op = String(d.operation || '');
  if (op === 'autoReplyGet') return { ok: true, autoReply: !botAutoReplyOff_() };
  if (op === 'autoReplySet') {
    if (typeof d.enabled !== 'boolean') return { ok: false, error: 'invalid enabled' };
    botAutoReplySet_(d.enabled);
    return { ok: true, autoReply: !botAutoReplyOff_() };
  }
  var id = String(d.chatId || '');
  if (op === 'list') {
    var r = getBotChats();
    return { ok: true, chats: (r.chats || []).filter(function(c) { return /^wa_[A-Za-z0-9_.-]{1,100}$/.test(c.id); }) };
  }
  if (!/^wa_[A-Za-z0-9_.-]{1,100}$/.test(id)) return { ok: false, error: 'invalid chat' };
  if (op === 'get') return getBotChat(id);
  if (op === 'reply') {
    var message = String(d.text || '').trim();
    if (!message || message.length > 4000) return { ok: false, error: 'invalid message' };
    // Send through the existing WhatsApp-aware Telegram adapter, preserving Meta's response.
    // The existing botReply() saves the conversation only after confirmed delivery.
    return botReply(id, message);
  }
  if (op === 'sendMedia') return waSendMedia_(id, d);
  if (op === 'hold') {
    if (typeof d.hold !== 'boolean') return { ok: false, error: 'invalid hold' };
    return botHold(id, d.hold);
  }
  return { ok: false, error: 'unsupported operation' };
}
/* One-shot remote config of the two NOVA bridge Script Properties. Only the SHA-256 of the token is committed. */
var NOVA_WA_BRIDGE_URL_FIXED = 'https://nova-rx-api-staging.elsousypharmacy.workers.dev/api/v1/webhooks/whatsapp-bridge';
var NOVA_WA_BRIDGE_TOKEN_SHA256 = '06b8e639b261e56744fd8da6c11f06ed19657148d118fe7e7b2108e57672859a';
function novaSha256Hex_(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, s, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) hex += ('0' + ((bytes[i] + 256) % 256).toString(16)).slice(-2);
  return hex;
}
function novaBridgeConfig_(d) {
  try {
    var token = d && d.token;
    if (typeof token !== 'string' || token.length < 32) return { ok: false, error: 'unauthorized' };
    var got = novaSha256Hex_(token), want = NOVA_WA_BRIDGE_TOKEN_SHA256;
    var mismatch = got.length ^ want.length;
    for (var i = 0; i < want.length; i++) mismatch |= want.charCodeAt(i) ^ (got.charCodeAt(i) || 0);
    if (mismatch !== 0) return { ok: false, error: 'unauthorized' };
    var P = PropertiesService.getScriptProperties();
    var apply = d.check !== true;
    if (apply) {
      P.setProperty('NOVA_WA_BRIDGE_URL', NOVA_WA_BRIDGE_URL_FIXED);
      P.setProperty('NOVA_WA_BRIDGE_TOKEN', token);
    }
    return { ok: true, applied: apply, urlSet: P.getProperty('NOVA_WA_BRIDGE_URL') === NOVA_WA_BRIDGE_URL_FIXED, tokenSet: novaWaAuthorized_(token) };
  } catch (e) {
    return { ok: false, error: 'config failed' };
  }
}

/* Muse WhatsApp bridge — READ-ONLY monitoring (Ahmed approved «قراءة ومتابعة بس», 2026-12-11).
   Inactive unless MUSE_WA_BRIDGE_TOKEN (>=32 chars) is set in Script Properties.
   Ops: list / get / kpis only. reply/sendMedia/hold/autoReplySet and any other
   mutation are explicitly rejected; this module never sends a WhatsApp message.
   Privacy: chat ids embed phone numbers, so list/get use an opaque ref
   (SHA-256 of chat id + token) instead of the raw id, phones are masked to
   last 3 digits, customer names and photo file ids are dropped, and phone
   numbers inside message text are masked. */
function museWaToken_() {
  return String(PropertiesService.getScriptProperties().getProperty('MUSE_WA_BRIDGE_TOKEN') || '');
}
function museWaSha256Hex_(s) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) hex += ('0' + ((bytes[i] + 256) % 256).toString(16)).slice(-2);
  return hex;
}
function museWaAuthorized_(token) {
  var expected = museWaToken_();
  if (expected.length < 32 || typeof token !== 'string' || !token) return false;
  /* Compare digests so neither length nor prefix leaks through timing. */
  var got = museWaSha256Hex_(token), want = museWaSha256Hex_(expected), mismatch = 0;
  for (var i = 0; i < want.length; i++) mismatch |= want.charCodeAt(i) ^ got.charCodeAt(i);
  return mismatch === 0;
}
function museWaRef_(chatId) { return museWaSha256Hex_(String(chatId) + '|' + museWaToken_()); }
function museWaMaskPhone_(phone) {
  var d = String(phone || '').replace(/\D/g, '');
  return d ? '…' + d.slice(-3) : '';
}
function museWaMaskText_(text) {
  return String(text == null ? '' : text).replace(/(?:\+?2)?0?1[0125]\d{8}/g, function (m) {
    return '…' + m.replace(/\D/g, '').slice(-3);
  });
}
function museWaList_(d) {
  var limit = Math.max(1, Math.min(100, parseInt(d.limit, 10) || 50));
  var r = getBotChats();
  var chats = (r.chats || [])
    .filter(function (c) { return /^wa_[A-Za-z0-9_.-]{1,100}$/.test(c.id); })
    .slice(0, limit)
    .map(function (c) {
      return { ref: museWaRef_(c.id), phoneMasked: museWaMaskPhone_(c.phone || String(c.id).slice(3)),
               count: c.count || 0, last: c.last || '', lastRole: c.lastRole || '',
               lastText: museWaMaskText_(String(c.lastText || '').slice(0, 120)),
               pending: !!c.pending, hold: !!c.hold };
    });
  return { ok: true, readOnly: true, chats: chats };
}
function museWaGet_(d) {
  var ref = String(d.ref || '');
  if (!/^[0-9a-f]{64}$/.test(ref)) return { ok: false, error: 'invalid ref' };
  var r = getBotChats(), id = '';
  (r.chats || []).forEach(function (c) { if (!id && museWaRef_(c.id) === ref) id = c.id; });
  if (!id) return { ok: false, error: 'chat not found' };
  var limit = Math.max(1, Math.min(300, parseInt(d.limit, 10) || 100));
  var chat = getBotChat(id);
  return { ok: true, readOnly: true, ref: ref,
           phoneMasked: museWaMaskPhone_(chat.phone || String(id).slice(3)),
           hold: !!chat.hold, pending: !!chat.pending,
           msgs: (chat.msgs || []).slice(-limit).map(function (m) {
             return { t: m.t || '', role: m.role || '', text: museWaMaskText_(m.text), hasPhoto: !!m.f };
           }) };
}
function museWaKpis_(d) {
  var k = getWhatsAppKpis({ preset: d.preset, range: d.range, from: d.from, to: d.to });
  if (!k || !k.ok) return { ok: false, error: 'kpis unavailable' };
  /* Aggregates only: the raw KPI payload's waiting list carries chat ids/names. */
  return { ok: true, readOnly: true, source: k.source, tz: k.tz, preset: k.preset,
           from: k.from, to: k.to, label: k.label,
           chats: k.chats, msgs: k.msgs, inMsgs: k.inMsgs, botMsgs: k.botMsgs, staffMsgs: k.staffMsgs,
           firstResponse: k.firstResponse, waitingOpen: k.waitingOpen,
           waitingCount: (k.waiting || []).length,
           customers: k.customers, media: k.media, mediaTotal: k.mediaTotal,
           hours: k.hours, trend: k.trend, today: k.today, yesterday: k.yesterday };
}
function museWaBridge_(d) {
  d = d || {};
  if (!museWaAuthorized_(d.bridgeToken)) return { ok: false, error: 'unauthorized' };
  var op = String(d.operation || '');
  if (op === 'list') return museWaList_(d);
  if (op === 'get') return museWaGet_(d);
  if (op === 'kpis') return museWaKpis_(d);
  if (op === 'reply' || op === 'sendMedia' || op === 'hold' || op === 'autoReplySet' ||
      op === 'autoReplyGet' || op === 'done' || op === 'send' || op === 'setToken')
    return { ok: false, error: 'read-only bridge: operation not allowed' };
  return { ok: false, error: 'unsupported operation' };
}
/* Ahmed sets/rotates the token himself from the dashboard (admin PIN checked
   in routing). Write-only: the value is never returned. */
function museWaSetToken_(d) {
  var tok = String((d && d.token) || '').trim();
  if (tok.length < 32 || tok.length > 512 || /\s/.test(tok))
    return { ok: false, error: 'التوكن لازم 32 حرف على الأقل ومن غير مسافات' };
  PropertiesService.getScriptProperties().setProperty('MUSE_WA_BRIDGE_TOKEN', tok);
  return { ok: true, tokenSet: true };
}
function museWaTokenSet_() { return museWaToken_().length >= 32; }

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

/* NOVA Rx: نسخة من رسايل الواتساب (وارد/صادر) بتتبعت لـ NOVA. مفيش حاجة بتحصل لو NOVA_WA_BRIDGE_URL أو NOVA_WA_BRIDGE_TOKEN (32+) مش متحطين.
   fire-and-forget: عمرها ما بترمي ولا بتعطّل أو بتغيّر رد العميل. */
function novaWaForward_(item) {
  try {
    var P = PropertiesService.getScriptProperties();
    var url = String(P.getProperty('NOVA_WA_BRIDGE_URL') || ''), tok = String(P.getProperty('NOVA_WA_BRIDGE_TOKEN') || '');
    if (!url || tok.length < 32 || !item || !item.id) return;
    var cache = CacheService.getScriptCache(), key = 'novafwd_' + item.id;
    if (cache.get(key)) return;
    cache.put(key, '1', 21600);
    var msg = { id: String(item.id), from: String(item.from || ''), timestamp: String(item.timestamp || Math.floor(Date.now() / 1000)),
      type: item.type || 'text', text: item.text == null ? null : String(item.text), media_id: item.media_id || null,
      filename: item.filename || null, name: item.name || null, phone_number_id: item.phone_number_id || null, direction: item.direction === 'out' ? 'out' : item.direction === 'sys' ? 'sys' : 'in' };
    if (item.mime_type) msg.mime_type = String(item.mime_type);
    if (item.media_size != null && isFinite(Number(item.media_size))) msg.media_size = Number(item.media_size);
    if (item.media_base64) msg.media_base64 = String(item.media_base64);
    if (item.media_skipped) msg.media_skipped = String(item.media_skipped);
    UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', muteHttpExceptions: true,
      headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify({ source: 'pharmacy-bot', v: 1, messages: [msg] }) });
  } catch (e) { try { Logger.log('novaWaForward_: ' + e.message); } catch (e2) {} }
}
/* رسالة واردة من ميتا (شكل webhook) */
var NOVA_WA_MEDIA_MAX_ = 5 * 1024 * 1024; /* 5 MB — الأكبر: ميتاداتا بس */
var NOVA_WA_MEDIA_TYPES_ = { image: 1, sticker: 1, audio: 1, video: 1, document: 1 };
function novaWaSafeErr_(e) {
  var s = String((e && e.message) || e || '');
  s = s.replace(/https?:\/\/[^\s]+/g, '[url]').replace(/EAA[\w-]+/g, '[redacted]').replace(/Bearer\s+\S+/ig, 'Bearer [redacted]');
  return s.slice(0, 200);
}
/* يجيب البايتات من Graph (المفتاح WA_TOKEN موجود هنا بس). عمره ما بيسجّل التوكن ولا رابط التحميل (الرابط فيه توقيع). */
function novaWaAttachMedia_(mediaId) {
  var out = { mime_type: null, media_size: null, media_base64: null, media_skipped: null };
  try {
    var tok = waToken_();
    if (!tok) { out.media_skipped = 'no_token'; return out; }
    var id = String(mediaId || '');
    if (!id || !/^[A-Za-z0-9_-]+$/.test(id)) { out.media_skipped = 'bad_id'; return out; }
    var metaR = UrlFetchApp.fetch(WA_API + encodeURIComponent(id), {
      method: 'get', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true
    });
    if (metaR.getResponseCode() !== 200) { out.media_skipped = 'fetch_failed'; return out; }
    var meta = {};
    try { meta = JSON.parse(metaR.getContentText()); } catch (eP) { out.media_skipped = 'fetch_failed'; return out; }
    if (meta.mime_type) out.mime_type = String(meta.mime_type);
    if (meta.file_size != null && isFinite(Number(meta.file_size))) out.media_size = Number(meta.file_size);
    if (out.media_size && out.media_size > NOVA_WA_MEDIA_MAX_) { out.media_skipped = 'too_large'; return out; }
    var url = meta.url;
    if (!url || typeof url !== 'string' || url.indexOf('https://') !== 0) { out.media_skipped = 'no_url'; return out; }
    var binR = UrlFetchApp.fetch(url, {
      method: 'get', headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true
    });
    if (binR.getResponseCode() !== 200) { out.media_skipped = 'fetch_failed'; return out; }
    var bytes = binR.getBlob().getBytes();
    var n = bytes.length;
    out.media_size = n;
    if (n > NOVA_WA_MEDIA_MAX_) { out.media_skipped = 'too_large'; return out; }
    if (!out.mime_type) {
      try { out.mime_type = binR.getBlob().getContentType() || null; } catch (eT) {}
    }
    out.media_base64 = Utilities.base64Encode(bytes);
    return out;
  } catch (e) {
    try { Logger.log('novaWaAttachMedia_: ' + novaWaSafeErr_(e)); } catch (e2) {}
    out.media_base64 = null;
    out.media_skipped = out.media_skipped || 'fetch_failed';
    return out;
  }
}
function novaWaForwardIn_(m, pname, phoneNumberId) {
  try {
    var t = m.type || 'text', media = (m && m[t]) || {};
    var text = t === 'text' ? (m.text && m.text.body) : t === 'button' ? (m.button && m.button.text)
      : t === 'interactive' ? ((m.interactive && (m.interactive.button_reply || m.interactive.list_reply) || {}).title) : (media.caption || null);
    var from = waSenderId_(m), crmName = '';
    /* اسم العميل من قاعدة عملاء الصيدلية (شيت Customers) بالرقم؛ لو مفيش أو حصل خطأ يفضل اسم بروفايل واتساب. قراءة فقط. */
    try { crmName = waCustomerName_('wa_' + from) || ''; } catch (eN) {}
    var item = { id: m.id, from: from, timestamp: m.timestamp, type: t, text: text || null,
      media_id: media.id || null, filename: media.filename || null, name: crmName || pname || null, phone_number_id: phoneNumberId || null, direction: 'in' };
    if (media.mime_type) item.mime_type = media.mime_type;
    if (media.id && NOVA_WA_MEDIA_TYPES_[t]) {
      try {
        var att = novaWaAttachMedia_(media.id);
        if (att.mime_type) item.mime_type = att.mime_type;
        if (att.media_size != null) item.media_size = att.media_size;
        if (att.media_base64) item.media_base64 = att.media_base64;
        else if (att.media_skipped) item.media_skipped = att.media_skipped;
      } catch (eM) {
        item.media_skipped = 'fetch_failed';
        try { Logger.log('novaWaForwardIn_ media: ' + novaWaSafeErr_(eM)); } catch (e2) {}
      }
    }
    novaWaForward_(item);
  } catch (e) { try { Logger.log('novaWaForwardIn_: ' + novaWaSafeErr_(e)); } catch (e2) {} }
}
/* رد البوت الصادر بعد نجاحه (من waCall_) */
function novaWaForwardOut_(body, mid, path) {
  try {
    var t = body.type || 'text', media = body[t] || {};
    var text = t === 'text' ? (body.text && body.text.body) : t === 'interactive' ? (body.interactive && body.interactive.body && body.interactive.body.text) : (media.caption || null);
    var item = { id: mid, from: String(body.to || body.recipient || '').replace(/\D/g, ''), type: t, text: text || null,
      media_id: media.id || null, filename: media.filename || null, phone_number_id: String(path || '').split('/')[0] || null, direction: 'out' };
    /* صورة اتبعتت من NOVA: نبعت بايتاتها لـ NOVA عشان تظهر عندهم (waSendMedia_ بتحط NOVA_WA_OUT_BYTES_ حوالين الإرسال بس) */
    if (typeof NOVA_WA_OUT_BYTES_ !== 'undefined' && NOVA_WA_OUT_BYTES_ && media.id && NOVA_WA_OUT_BYTES_.id === media.id) {
      item.mime_type = NOVA_WA_OUT_BYTES_.mime; item.media_size = NOVA_WA_OUT_BYTES_.size; item.media_base64 = NOVA_WA_OUT_BYTES_.b64;
    }
    novaWaForward_(item);
  } catch (e) { try { Logger.log('novaWaForwardOut_: ' + e.message); } catch (e2) {} }
}
/* مفتاح الرد التلقائي: BOT_AUTO_REPLY='0' = مقفول. أي حاجة تانية/مش موجود = شغال. كاش 30 ثانية. */
function botAutoReplyOff_() {
  try {
    var c = CacheService.getScriptCache(), hit = c.get('bot_autoreply');
    if (hit === '1' || hit === '0') return hit === '0';
    var off = PropertiesService.getScriptProperties().getProperty('BOT_AUTO_REPLY') === '0';
    try { c.put('bot_autoreply', off ? '0' : '1', 30); } catch (eP) {}
    return off;
  } catch (e) { return false; }
}
function botAutoReplySet_(on) {
  PropertiesService.getScriptProperties().setProperty('BOT_AUTO_REPLY', on ? '1' : '0');
  try { CacheService.getScriptCache().remove('bot_autoreply'); } catch (e) {}
}

// ==== MODULE 44_wa_kpis (WhatsApp KPIs for the owner dashboard; read-only on «محادثات البوت») ====
// Same metric definitions as NOVA Rx UX430 (backend/src/wa-kpis.js). Computed from the existing chat
// log sheet only — this module never writes the sheet, never sends a WhatsApp message, and never
// creates a missing tab. WhatsApp chats only (id starts with wa_).
// BEGIN-KPI-SHARED
var KP_TZ = 'Africa/Cairo';
var KP_DAY = 86400000;
var _kpFmt = null;
function kpTs(v) { var n = Number(v) || 0; return n > 0 && n < 1e12 ? n * 1000 : n; }
function kpParts(t) {
  if (typeof Intl === 'undefined' || !Intl.DateTimeFormat) return kpPartsGas_(t);
  if (!_kpFmt) _kpFmt = new Intl.DateTimeFormat('en-US', { timeZone: KP_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', weekday: 'short' });
  var o = {};
  _kpFmt.formatToParts(new Date(t)).forEach(function (p) { o[p.type] = p.value; });
  return { y: +o.year, mo: +o.month, d: +o.day, h: (+o.hour) % 24, mi: +o.minute, s: +o.second, wd: { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[o.weekday] };
}
function kpPartsGas_(t) {
  var d = new Date(t);
  var stamp = Utilities.formatDate(d, KP_TZ, 'yyyy-MM-dd HH:mm:ss');
  var y = +stamp.slice(0, 4), mo = +stamp.slice(5, 7), day = +stamp.slice(8, 10);
  var h = +stamp.slice(11, 13), mi = +stamp.slice(14, 16), s = +stamp.slice(17, 19);
  var wd = new Date(Date.UTC(y, mo - 1, day, 12)).getUTCDay();
  return { y: y, mo: mo, d: day, h: h, mi: mi, s: s, wd: wd };
}
function kpOffset(t) { var p = kpParts(t); return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000; }
function kpDayStart(t) { var p = kpParts(t), g = Date.UTC(p.y, p.mo - 1, p.d), s = g - kpOffset(g); return g - kpOffset(s); }
function kpNextDay(t) { return kpDayStart(kpDayStart(t) + 30 * 3600000); }
function kpPrevDay(t) { return kpDayStart(kpDayStart(t) - 12 * 3600000); }
function kpPad(n) { return (n < 10 ? '0' : '') + n; }
function kpDayKey(t) { var p = kpParts(t); return p.y + '-' + kpPad(p.mo) + '-' + kpPad(p.d); }
function kpKeyStart(key) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || '')); return m ? kpDayStart(Date.UTC(+m[1], +m[2] - 1, +m[3], 12)) : null; }
function kpDaysBack(now, n) { var s = kpDayStart(now); for (var i = 1; i < n; i++) s = kpPrevDay(s); return s; }
function kpRange(preset, now, fromKey, toKey) {
  var s = kpDayStart(now);
  if (preset === '7d') return { from: kpDaysBack(now, 7), to: kpNextDay(s) };
  if (preset === '30d') return { from: kpDaysBack(now, 30), to: kpNextDay(s) };
  if (preset === 'custom') {
    var a = kpKeyStart(fromKey), b = kpKeyStart(toKey);
    if (a == null && b == null) return { from: s, to: kpNextDay(s) };
    if (a == null) a = b; if (b == null) b = a;
    if (b < a) { var x = a; a = b; b = x; }
    return { from: a, to: kpNextDay(b) };
  }
  return { from: s, to: kpNextDay(s) };
}
function kpIsStaff(k) { return k === 'pharm' || k === 'out'; }
function kpStats(list) {
  var n = list.length;
  if (!n) return { n: 0, avg: null, median: null };
  var a = list.slice().sort(function (x, y) { return x - y; }), sum = 0;
  for (var i = 0; i < n; i++) sum += a[i];
  return { n: n, avg: sum / n, median: n % 2 ? a[(n - 1) / 2] : (a[n / 2 - 1] + a[n / 2]) / 2 };
}
function kpDur(ms) {
  if (ms == null || isNaN(ms)) return '—';
  if (ms < 1000) return 'أقل من ثانية';
  var s = Math.round(ms / 1000), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (d) return d + ' يوم' + (h ? ' ' + h + ' س' : '');
  if (h) return h + ' س' + (m ? ' ' + m + ' د' : '');
  if (m) return m + ' د' + (r ? ' ' + r + ' ث' : '');
  return r + ' ث';
}
function kpCompute(data, o) {
  o = o || {};
  var now = o.now || Date.now(), from = o.from == null ? -Infinity : o.from, to = o.to == null ? Infinity : o.to;
  var names = {}, byC = {}, ids = [];
  (data && data.customers || []).forEach(function (c) { names[c.id] = c.name || c.id; });
  (data && data.events || []).forEach(function (e, i) {
    var t = kpTs(e.t);
    if (!t || !e.c) return;
    if (!byC[e.c]) { byC[e.c] = []; ids.push(e.c); }
    byC[e.c].push({ k: e.k, t: t, m: e.m || null, s: e.s || null, i: i });
  });
  var heat = [], h, w;
  for (w = 0; w < 7; w++) { heat.push([]); for (h = 0; h < 24; h++) heat[w].push(0); }
  var hours = []; for (h = 0; h < 24; h++) hours.push(0);
  var convs = {}, msgs = 0, inN = 0, botN = 0, staffN = 0, firstRt = [], staff = {}, media = { image: 0, audio: 0, video: 0, document: 0, sticker: 0, other: 0 };
  var newC = 0, retC = 0, waiting = [], custs = {};
  ids.forEach(function (c) {
    var ev = byC[c].sort(function (a, b) { return a.t - b.t || a.i - b.i; }), i, e, waitFrom = null, firstIn = null, lastNs = null;
    for (i = 0; i < ev.length; i++) {
      e = ev[i];
      if (e.k === 'sys') continue;
      lastNs = e;
      var inR = e.t >= from && e.t < to;
      if (e.k === 'in' && firstIn === null) firstIn = e;
      if (inR) {
        convs[c] = 1; msgs++;
        if (e.m && Object.prototype.hasOwnProperty.call(media, e.m)) media[e.m]++;
        if (e.k === 'in') { inN++; custs[c] = 1; var p = kpParts(e.t); heat[p.wd][p.h]++; hours[p.h]++; }
        else if (e.k === 'bot') botN++;
        else if (kpIsStaff(e.k)) { staffN++; var nm = e.s || ''; staff[nm] = (staff[nm] || 0) + 1; }
      }
      if (e.k === 'in') { if (waitFrom === null) waitFrom = e; }
      else if (kpIsStaff(e.k)) {
        if (waitFrom !== null && waitFrom.t >= from && waitFrom.t < to) firstRt.push(e.t - waitFrom.t);
        waitFrom = null;
      }
    }
    if (custs[c]) { if (firstIn && firstIn.t >= from) newC++; else retC++; }
    if (lastNs && lastNs.k === 'in') {
      var ws = lastNs;
      for (i = ev.length - 1; i >= 0; i--) { if (ev[i].k === 'sys') continue; if (ev[i].k === 'in') ws = ev[i]; else break; }
      var d = Math.max(0, now - ws.t);
      waiting.push({ c: c, name: names[c] || c, t: ws.t, d: d, open: d < KP_DAY });
    }
  });
  waiting.sort(function (a, b) { return (b.open - a.open) || (a.open ? b.d - a.d : a.d - b.d); });
  var staffList = Object.keys(staff).map(function (k) { return { name: k, n: staff[k] }; }).sort(function (a, b) { return b.n - a.n || (a.name < b.name ? -1 : 1); });
  var st = kpStats(firstRt);
  return {
    from: from, to: to, now: now,
    chats: Object.keys(convs).length, msgs: msgs, inMsgs: inN, botMsgs: botN, staffMsgs: staffN,
    firstResponse: { n: st.n, avg: st.avg, median: st.median },
    waitingOpen: waiting.filter(function (x) { return x.open; }).length, waiting: waiting,
    customers: { total: newC + retC, newC: newC, returning: retC },
    staff: staffList, media: media, mediaTotal: media.image + media.audio + media.video + media.document + media.sticker + media.other,
    heat: heat, hours: hours
  };
}
function kpTrend(data, now, n) {
  var start = kpDaysBack(now, n), out = [], idx = {}, cur = start, g = 0;
  while (out.length < n && g++ < 400) { var k = kpDayKey(cur); idx[k] = out.length; out.push({ key: k, chats: 0, msgs: 0, _c: {} }); cur = kpNextDay(cur); }
  var end = kpNextDay(kpDayStart(now));
  (data && data.events || []).forEach(function (e) {
    var t = kpTs(e.t);
    if (!t || e.k === 'sys' || t < start || t >= end) return;
    var j = idx[kpDayKey(t)];
    if (j == null) return;
    out[j].msgs++; if (!out[j]._c[e.c]) { out[j]._c[e.c] = 1; out[j].chats++; }
  });
  return out.map(function (d) { return { key: d.key, chats: d.chats, msgs: d.msgs }; });
}
function kpHeadline(data, now) {
  now = now || Date.now();
  var s = kpDayStart(now), y = kpPrevDay(s), today = kpCompute(data, { from: s, to: kpNextDay(s), now: now }), yd = kpCompute(data, { from: y, to: s, now: now });
  return { today: today, yesterday: yd };
}
// END-KPI-SHARED

var WA_KPI_MEDIA_RE = [
  ['sticker', /^\s*(?:\[(?:ملصق|استيكر|sticker)\]|‎?sticker omitted|‎?تم حذف الملصق|ملصق محذوف)/i],
  ['image', /^\s*(?:\[(?:صورة|صوره|image|photo)\]|‎?image omitted|‎?(?:تم )?حذف الصورة|صورة محذوفة)/i],
  ['audio', /^\s*(?:\[(?:صوت|رسالة صوتية|ريكورد|فويس|audio|voice)\]|‎?audio omitted|‎?(?:تم )?حذف الصوت|صوت محذوف)/i],
  ['video', /^\s*(?:\[(?:فيديو|video)\]|‎?video omitted|‎?(?:تم )?حذف الفيديو|فيديو محذوف)/i],
  ['document', /^\s*(?:\[(?:مستند|ملف|document|file)\]|‎?document omitted|.*\.(?:pdf|docx?|xlsx?)\s*•?\s*\d+\s*(?:صفحة|pages?)\s*‎?(?:document omitted)?)/i]
];
function waKpiMediaKind_(text, photos) {
  if (String(photos || '').trim()) return 'image';
  var s = String(text == null ? '' : text);
  if (!s) return null;
  if (/^\s*<?\s*(?:media omitted|الوسائط محذوفة|تم استبعاد الوسائط)\s*>?\s*$/i.test(s)) return 'other';
  var i;
  for (i = 0; i < WA_KPI_MEDIA_RE.length; i++) if (WA_KPI_MEDIA_RE[i][1].test(s)) return WA_KPI_MEDIA_RE[i][0];
  return null;
}
function waKpiRoleToK_(role) {
  role = String(role || '').trim();
  if (role === 'user' || role === 'in') return 'in';
  if (role === 'bot') return 'bot';
  if (role === 'pharm' || role === 'out') return role;
  if (role === 'sys') return 'sys';
  return '';
}
/* Display values from «محادثات البوت»: الوقت, chat, الاسم, الموبايل, من, الرسالة, صور */
function waKpiParseStamp_(s) {
  s = String(s || '').replace(/^'/, '').trim();
  if (!s) return 0;
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  if (m) {
    var wall = m[1] + '-' + m[2] + '-' + m[3] + ' ' + m[4] + ':' + m[5] + ':' + (m[6] || '00');
    if (typeof Utilities !== 'undefined' && Utilities.parseDate) {
      try { return Utilities.parseDate(wall, KP_TZ, 'yyyy-MM-dd HH:mm:ss').getTime(); } catch (e) {}
    }
    /* Node tests: invert Africa/Cairo the same way kpDayStart does. */
    var y = +m[1], mo = +m[2], d = +m[3], h = +m[4], mi = +m[5], sec = +(m[6] || 0);
    var guess = Date.UTC(y, mo - 1, d, h, mi, sec);
    var off1 = kpOffset(guess), t1 = guess - off1, off2 = kpOffset(t1);
    return t1 - (off2 - off1);
  }
  var n = Number(s);
  if (n > 0) return kpTs(n);
  return 0;
}
function waKpiDataFromRows_(rows) {
  var names = {}, events = [], i, r, id, k, t;
  (rows || []).forEach(function (r, i) {
    if (!r || !r[1]) return;
    id = String(r[1]);
    if (id.indexOf('wa_') !== 0) return;
    k = waKpiRoleToK_(r[4]);
    if (!k) return;
    t = waKpiParseStamp_(r[0]);
    if (!t) return;
    if (r[2]) names[id] = String(r[2]);
    events.push({ c: id, k: k, t: t, m: waKpiMediaKind_(r[5], r[6]), s: k === 'pharm' || k === 'out' ? 'الصيدلي' : '' });
  });
  return {
    customers: Object.keys(names).concat(events.map(function (e) { return e.c; })).filter(function (id, i, a) { return a.indexOf(id) === i; }).map(function (id) { return { id: id, name: names[id] || id }; }),
    events: events
  };
}
/* Read-only: never create the sheet if it is missing. Caps at the newest 20,000 rows. */
function waKpiLogRows_() {
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID), sh = ss.getSheetByName(typeof CHAT_LOG_SHEET === 'string' ? CHAT_LOG_SHEET : 'محادثات البوت');
    if (!sh) return [];
    var n = sh.getLastRow() - 1;
    if (n < 1) return [];
    var take = Math.min(n, 20000);
    return sh.getRange(sh.getLastRow() - take + 1, 1, take, 7).getDisplayValues();
  } catch (e) { return []; }
}
function waKpiCompact_(x) {
  return {
    chats: x.chats, msgs: x.msgs, inMsgs: x.inMsgs, botMsgs: x.botMsgs, staffMsgs: x.staffMsgs,
    waitingOpen: x.waitingOpen,
    firstN: x.firstResponse.n, firstAvg: x.firstResponse.avg, firstAvgText: kpDur(x.firstResponse.avg),
    firstMedian: x.firstResponse.median, firstMedianText: kpDur(x.firstResponse.median),
    customers: x.customers, mediaTotal: x.mediaTotal
  };
}
function waKpiLabel_(preset, range, now) {
  if (preset === 'today') return 'النهارده';
  if (preset === '7d') return 'آخر 7 أيام';
  if (preset === '30d') return 'آخر 30 يوم';
  return kpDayKey(range.from) + ' — ' + kpDayKey(range.to - 1);
}
function getWhatsAppKpis(params) {
  params = params || {};
  try {
    var now = Date.now();
    var preset = String(params.preset || params.range || 'today');
    if (preset === 'week') preset = '7d';
    if (preset === 'month' || preset === 'lastMonth') preset = '30d';
    if (preset === 'yesterday') {
      var ys = kpPrevDay(kpDayStart(now));
      params = { preset: 'custom', from: kpDayKey(ys), to: kpDayKey(ys) };
      preset = 'custom';
    }
    var range = kpRange(preset, now, params.from || params.fromKey, params.to || params.toKey);
    var data = waKpiDataFromRows_(waKpiLogRows_());
    var cur = kpCompute(data, { from: range.from, to: range.to, now: now });
    var head = kpHeadline(data, now);
    var trendN = preset === '30d' ? 30 : 7;
    return {
      ok: true, source: 'chat-log-v1', tz: KP_TZ, preset: preset,
      from: kpDayKey(range.from), to: kpDayKey(range.to - 1),
      label: waKpiLabel_(preset, range, now),
      chats: cur.chats, msgs: cur.msgs, inMsgs: cur.inMsgs, botMsgs: cur.botMsgs, staffMsgs: cur.staffMsgs,
      firstResponse: { n: cur.firstResponse.n, avg: cur.firstResponse.avg, median: cur.firstResponse.median, avgText: kpDur(cur.firstResponse.avg), medianText: kpDur(cur.firstResponse.median) },
      waitingOpen: cur.waitingOpen, waiting: cur.waiting.slice(0, 50),
      customers: cur.customers, staff: cur.staff, media: cur.media, mediaTotal: cur.mediaTotal,
      hours: cur.hours, heat: cur.heat, trend: kpTrend(data, now, trendN),
      today: waKpiCompact_(head.today), yesterday: waKpiCompact_(head.yesterday)
    };
  } catch (e) { return { ok: false, error: e.message }; }
}

// ==== MODULE 45_wa_customer_names (read-only; order = server/files.json) ====
/* ربط أرقام واتساب بقاعدة عملاء الصيدلية (شيت Customers).
   شات واتساب معرّفه wa_<رقم الموبايل>. الاسم كان بيتقرا بس من «الرقم المؤكد» (زرار شارك رقمي بتاع تيليجرام)، وده مبيتحطش لواتساب،
   فكل الأرقام كانت بتظهر أرقام. دلوقتي الرقم نفسه (من المعرّف) بيتدوّر عليه في الشيت. قراءة فقط: مفيش كتابة في الشيتات ولا إرسال. */
function waChatPhone_(chatId) {
  var m = /^wa_(.+)$/.exec(String(chatId || ''));
  if (!m) return '';
  var raw = m[1];
  if (!/^\+?\d[\d\s-]{8,}$/.test(raw)) return '';          /* BSUID زي US.1349… مش رقم */
  var p = canonicalEgyptPhone_(raw);
  return /^01[0125]\d{8}$/.test(p) ? p : '';                /* بس أرقام الموبايل المصرية */
}
/* خريطة رقم مصري موحّد → اسم العميل، من شيت Customers. بتتخزّن 10 دقايق (ومبتتخزنش لو فاضية عشان عطل مؤقت ميثبتش). */
function customerNameMap_() {
  var hit = fxCacheGet_('fx_wa_cnames');
  if (hit) return hit;
  var map = {}, n = 0;
  try {
    var sheet = SpreadsheetApp.openById(CRM_SHEET_ID).getSheetByName('Customers');
    if (sheet && sheet.getLastRow() > 1) {
      var hm = getHeaderMap(sheet);
      if (hm['phone'] !== undefined && hm['name'] !== undefined) {
        sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues().forEach(function (r) {
          var p = canonicalEgyptPhone_(r[hm['phone']]), nm = String(r[hm['name']] || '').trim();
          if (p && nm) { map[p] = nm; n++; }
        });
      }
    }
  } catch (e) { return {}; }
  if (n) fxCachePut_('fx_wa_cnames', map, 600);
  return map;
}
function waCustomerName_(chatId) {
  var p = waChatPhone_(chatId);
  return p ? (customerNameMap_()[p] || '') : '';
}

/* NOVA Rx → عميل واتساب: إرسال صورة (JPEG/PNG) من شاشة المحادثة في NOVA. بيتنادى بس من novaWaBridge_ (op=sendMedia) بعد التحقق من التوكن.
   بيرفع الصورة لميتا (/media) وبعدين يبعتها رسالة image. أي فشل = {ok:false,error} بنص آمن (من غير توكن ولا روابط). مفيش إرسال لو أي فحص فشل. */
/* kind -> allowed types. صوت: صيغ واتساب بس (webm اللي كروم بيسجّله مش مدعوم عندهم). */
var WA_SEND_MEDIA_KINDS_ = { image: { 'image/jpeg': 1, 'image/png': 1 }, audio: { 'audio/ogg': 1, 'audio/mp4': 1, 'audio/mpeg': 1, 'audio/aac': 1, 'audio/amr': 1 } };
var WA_SEND_MEDIA_MAX_ = 5 * 1024 * 1024;
var NOVA_WA_OUT_BYTES_ = null; /* بايتات الصورة الصادرة لحد ما novaWaForwardOut_ تبعتها لـ NOVA، وبتتصفّر دايمًا بعد الإرسال */
function waSendMediaMagicOk_(bytes, mime) {
  var a = bytes[0] & 255, b = bytes[1] & 255, c = bytes[2] & 255, d = bytes[3] & 255;
  if (mime === 'image/jpeg') return a === 0xFF && b === 0xD8 && c === 0xFF;
  if (mime === 'image/png') return a === 0x89 && b === 0x50 && c === 0x4E && d === 0x47;
  if (mime === 'audio/ogg') return a === 0x4F && b === 0x67 && c === 0x67 && d === 0x53; /* OggS */
  if (mime === 'audio/mp4') return (bytes[4] & 255) === 0x66 && (bytes[5] & 255) === 0x74 && (bytes[6] & 255) === 0x79 && (bytes[7] & 255) === 0x70; /* ....ftyp */
  if (mime === 'audio/mpeg') return (a === 0x49 && b === 0x44 && c === 0x33) || (a === 0xFF && (b & 0xE0) === 0xE0); /* ID3 أو frame sync */
  if (mime === 'audio/aac') return a === 0xFF && (b & 0xF6) === 0xF0; /* ADTS */
  if (mime === 'audio/amr') return a === 0x23 && b === 0x21 && c === 0x41 && d === 0x4D && (bytes[4] & 255) === 0x52; /* #!AMR */
  return false;
}
var WA_SEND_MEDIA_EXT_ = { 'image/jpeg': 'photo.jpg', 'image/png': 'photo.png', 'audio/ogg': 'voice.ogg', 'audio/mp4': 'voice.m4a', 'audio/mpeg': 'voice.mp3', 'audio/aac': 'voice.aac', 'audio/amr': 'voice.amr' };
function waSendMedia_(chatId, d) {
  d = d || {};
  var kind = String(d.kind || '');
  if (!WA_SEND_MEDIA_KINDS_.hasOwnProperty(kind)) return { ok: false, error: 'unsupported media kind' };
  var mime = String(d.mime || '').toLowerCase();
  if (!WA_SEND_MEDIA_KINDS_[kind].hasOwnProperty(mime)) return { ok: false, error: 'unsupported file type' };
  var caption = String(d.caption == null ? '' : d.caption).trim();
  if (kind === 'audio' && caption) return { ok: false, error: 'caption not allowed' };
  if (caption.length > 1024) return { ok: false, error: 'caption too long' };
  var b64 = String(d.media_base64 || '');
  if (!b64 || !/^[A-Za-z0-9+\/]+={0,2}$/.test(b64) || b64.length % 4 === 1) return { ok: false, error: 'invalid media' };
  if (Math.floor(b64.length * 3 / 4) > WA_SEND_MEDIA_MAX_ + 3) return { ok: false, error: 'media too large' };
  var bytes;
  try { bytes = Utilities.base64Decode(b64); } catch (eD) { return { ok: false, error: 'invalid media' }; }
  if (!bytes || bytes.length < 8) return { ok: false, error: 'invalid media' };
  if (!waSendMediaMagicOk_(bytes, mime)) return { ok: false, error: 'invalid media' };
  if (bytes.length > WA_SEND_MEDIA_MAX_) return { ok: false, error: 'media too large' };
  var tok = waToken_();
  if (!tok) return { ok: false, error: 'WA_TOKEN missing' };
  var pid = waPhoneId_(), mediaId = '';
  try {
    var up = UrlFetchApp.fetch(WA_API + pid + '/media', { method: 'post', muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + tok },
      payload: { messaging_product: 'whatsapp', type: mime, file: Utilities.newBlob(bytes, mime, WA_SEND_MEDIA_EXT_[mime]) } });
    var ud = {}; try { ud = JSON.parse(up.getContentText()); } catch (eP) {}
    if (up.getResponseCode() !== 200 || !ud.id) return { ok: false, error: 'upload failed: ' + novaWaSafeErr_((ud.error && ud.error.message) || ('HTTP ' + up.getResponseCode())) };
    mediaId = String(ud.id);
  } catch (e) { return { ok: false, error: 'upload failed: ' + novaWaSafeErr_(e) }; }
  var body = { messaging_product: 'whatsapp', type: kind }; body[kind] = caption ? { id: mediaId, caption: caption } : { id: mediaId };
  var tgt = waTarget_(chatId); for (var k in tgt) body[k] = tgt[k];
  var r;
  NOVA_WA_OUT_BYTES_ = { id: mediaId, mime: mime, b64: b64, size: bytes.length };
  try { r = waCall_(pid + '/messages', body); } finally { NOVA_WA_OUT_BYTES_ = null; }
  if (!r || !r.ok) return { ok: false, error: novaWaSafeErr_((r && r.description) || 'send failed') };
  try { saveConversationTurn(chatId, '[سؤال محوّل للدكتور]', kind === 'audio' ? '[رسالة صوتية]' : '[صورة]' + (caption ? ' ' + caption : ''), 'pharm'); clearHandoff_(chatId); } catch (eS) {}
  return { ok: true, message_id: (r.result && r.result.message_id) || '' };
}

/* حالة تسليم «failed» من ميتا: الرسالة اتقبلت من الـ API وبعدين ما اتسلّمتش للعميل (سبب شائع: 24 ساعة، أو ملف مرفوض).
   بنبعتها لـ NOVA كملاحظة في المحادثة بالسبب بالعربي. sent / delivered / read مش بنعمل بيهم حاجة. fire-and-forget: عمرها ما بترمي. */
var WA_STATUS_REASONS_ = {
  131047: 'عدّى أكتر من 24 ساعة على آخر رسالة من العميل',
  131026: 'الرقم مش على واتساب أو العميل مش بيستقبل الرسايل',
  131053: 'واتساب رفض الملف (الصيغة أو الحجم)',
  131051: 'نوع الرسالة مش مدعوم عند العميل',
  131049: 'واتساب مش بيوصّل رسالتنا للعميل ده دلوقتي',
  131000: 'خطأ من واتساب',
  131008: 'بيانات الرسالة ناقصة',
  131009: 'بيانات الرسالة غير صالحة',
  131031: 'حساب واتساب الصيدلية متوقف',
  130429: 'رسايل كتير ورا بعض، واتساب وقّفها مؤقتًا',
  131056: 'رسايل كتير لنفس العميل، واتساب وقّفها مؤقتًا'
};
function waStatusNote_(st) {
  var errs = st && Object.prototype.toString.call(st.errors) === '[object Array]' ? st.errors : [];
  var e = errs[0] && typeof errs[0] === 'object' ? errs[0] : {}, code = Number(e.code) || 0;
  var why = WA_STATUS_REASONS_[code] || (e.title || e.message ? novaWaSafeErr_(e.title || e.message) : 'سبب غير معروف');
  return ('⚠️ واتساب ما سلّمش رسالتك للعميل — ' + why + (code ? ' (' + code + ')' : '')).slice(0, 300);
}
function waHandleStatuses_(list) {
  if (Object.prototype.toString.call(list) !== '[object Array]') return;
  list.forEach(function (st) {
    try {
      if (!st || typeof st !== 'object' || st.status !== 'failed' || !st.id) return;
      var to = String(st.recipient_id || '').replace(/\D/g, '');
      if (!to) return; /* مفيش رقم (يوزرنيم بس): مش هنعرف المحادثة */
      novaWaForward_({ id: 'fail_' + st.id, from: to, timestamp: st.timestamp, type: 'status_failed', text: waStatusNote_(st), direction: 'sys' });
    } catch (e) { try { Logger.log('waHandleStatuses_: ' + e.message); } catch (e2) {} }
  });
}

// ==== MODULE 50_sms_points (split from server/Code.js; load order = file name order) ====


// 🆕 إعدادات نظام رسائل SMS + نقاط الولاء
const AUTOREMOTE_KEY = secret_('AUTOREMOTE_KEY');
const AUTOREMOTE_URL = 'https://autoremotejoaomgcd.appspot.com/sendmessage';
const SMS_TTL_S = 3600;   // أقصى عمر للرسالة وهي مستنية الموبايل (ثانية)
const SMS_LOG_SHEET = 'رسائل SMS';
const POINTS_SHEET = 'نقاط العملاء';
const INVALID_PHONE_SHEET = 'أرقام تحتاج مراجعة';

// ===================================================================
// 🆕 نظام رسائل SMS الترحيبية + نقاط الولاء - يشتغل مع كل فاتورة جديدة
// بيستخدم نفس آلية checkStaffOrders() (كل دقيقة)، ومربوط جوّاها
// ===================================================================

// ✅ يتأكد إن الرقم شكله رقم موبايل مصري صحيح (11 رقم، بادئة 010/011/012/015)
function isValidEgyptianPhone(phone) {
  if (!phone) return false;
  var clean = String(phone).trim();
  return /^01[0125][0-9]{8}$/.test(clean);
}

// ✅ بياخد أول كلمتين بس من اسم العميل
function getFirstTwoWords(name) {
  if (!name) return 'عميلنا العزيز';
  var words = String(name).trim().split(/\s+/);
  return words.slice(0, 2).join(' ');
}

// ✅ يحسب النقاط: 5% من قيمة الفاتورة قبل الخصم، مطروح منها الخصم، بحد أدنى صفر
function calculatePoints(grandtotal, discount) {
  var basePoints = Math.round((grandtotal || 0) * 0.05);
  var finalPoints = basePoints - Math.round(discount || 0);
  return Math.max(0, finalPoints);
}

// ✅ يقرا ملف مبيعات يوم معين، ويرجع كل فاتورة (unique) مرة واحدة بس
function getUniqueSaleInvoices(dateStr) {
  var folder = DriveApp.getFolderById(SALES_FOLDER);
  var content = '';
  var files = folder.getFilesByName('sales' + dateStr + '.txt');
  if (files.hasNext()) content = files.next().getBlob().getDataAsString('UTF-8');
  if (!content) return {};

  var regex = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g;
  var match;
  var invoices = {};

  while ((match = regex.exec(content)) !== null) {
    var tuples = extractTuples('(' + match[1] + ')');
    for (var t = 0; t < tuples.length; t++) {
      try {
        var vals = parseValues(tuples[t]);
        if (!vals || vals.length < 50) continue;

        var invoiceid = vals[1];
        var invtype = vals[2] ? vals[2].trim() : '';
        if (invtype !== 'sale') continue;
        if (invoices[invoiceid]) continue;

        var discount = parseFloat(vals[27]) || 0;
        var netpaid = parseFloat(vals[35]) || 0;
        var paid2 = parseFloat(vals[39]) || 0;
        var realPaid = invoicePaid_(netpaid, vals[37], paid2);
        var grandtotal = parseFloat(vals[40]) || 0;
        var customername = vals[44] ? vals[44].trim() : '';
        var customerphone = vals[45] ? vals[45].trim() : '';

        invoices[invoiceid] = {
          invoiceid: invoiceid,
          customername: customername,
          customerphone: customerphone,
          discount: discount,
          grandtotal: grandtotal,
          realPaid: Math.round(realPaid)
        };
      } catch (e) { continue; }
    }
  }
  return invoices;
}

// ✅ يبني نص رسالة SMS العميل (مختصرة، رسالة واحدة)
function buildCustomerSMSMessage(firstName, amount) {
  return 'أهلاً يا ' + firstName + ' فاتورتك ' + amount + ' جنيه توصيلك مجانًا دايمًا - صيدلية السوسي';
}

// ✅ يبعت SMS فعلي عن طريق AutoRemote (تنسيق =:= المتفق عليه مع Tasker)
function sendSMSViaAutoRemote(phone, message) {
  try {
    var payload = phone + '=:=' + message;  // 🔧 فاصل خاص بينا — Tasker هو اللي بيقسّمه (مش AutoRemote)
    // ⏱️ ttl: لو الموبايل مقفول أو من غير نت، الرسالة تتلغي بعد ساعة بدل ما تستنى أسابيع وتتبعت متأخرة
    var url = AUTOREMOTE_URL + '?key=' + encodeURIComponent(AUTOREMOTE_KEY) + '&message=' + encodeURIComponent(payload) + '&ttl=' + SMS_TTL_S;
    var res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    var code = res.getResponseCode();
    var body = res.getContentText();
    // 🔍 تسجيل تشخيصي: بيوضّح هل AutoRemote استقبل الطلب ولا لأ
    try {
      logAgentDebug_('📤 إرسال SMS', 'لـ=' + phone + ' | كود_الرد=' + code + ' | رد_AutoRemote=' + String(body).substring(0, 200));
    } catch (e2) {}
    return { ok: code === 200, code: code, response: body };
  } catch (e) {
    try { logAgentDebug_('📤 فشل إرسال SMS', 'لـ=' + phone + ' | خطأ=' + e.message); } catch (e2) {}
    return { ok: false, code: 0, response: e.message };
  }
}

// ✅ يجيب كل رقم فاتورة اتعالجت بالفعل - عشان مانعالجش نفس الفاتورة مرتين
function getAlreadyProcessedInvoiceIds() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(SMS_LOG_SHEET);
  var ids = new Set();
  if (!sheet || sheet.getLastRow() <= 1) return ids;
  var data = sheet.getRange(2, 2, sheet.getLastRow() - 1, 1).getValues();
  data.forEach(function(r) { if (r[0]) ids.add(String(r[0])); });
  return ids;
}

function getSMSLogSheet_() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(SMS_LOG_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(SMS_LOG_SHEET);
    sheet.appendRow(['التاريخ', 'رقم الفاتورة', 'اسم العميل', 'رقم التليفون', 'المبلغ', 'نص الرسالة', 'الحالة', 'وقت المحاولة']);
    sheet.getRange('D:D').setNumberFormat('@'); // 🔧 يمنع اختفاء الصفر الأول من رقم التليفون
  }
  return sheet;
}

function logSMSAttempt(row) {
  getSMSLogSheet_().appendRow(row);
}

function logInvalidPhone(row) {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(INVALID_PHONE_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(INVALID_PHONE_SHEET);
    sheet.appendRow(['التاريخ', 'رقم الفاتورة', 'اسم العميل', 'الرقم المسجل', 'المبلغ']);
    sheet.getRange('D:D').setNumberFormat('@');
  }
  sheet.appendRow(row);
}

function logPoints(row) {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(POINTS_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(POINTS_SHEET);
    sheet.appendRow(['التاريخ', 'رقم الفاتورة', 'رقم التليفون', 'اسم العميل', 'قيمة الفاتورة', 'الخصم', 'النقاط المكتسبة']);
    sheet.getRange('C:C').setNumberFormat('@');
  }
  sheet.appendRow(row);
}

// ✅ الدالة الرئيسية: بتتنفذ كل دقيقة (مربوطة جوّا checkStaffOrders)
function processCustomerSMS() {
  try {
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    var invoices = getUniqueSaleInvoices(today);
    var alreadyProcessed = getAlreadyProcessedInvoiceIds();

    Object.keys(invoices).forEach(function(invoiceid) {
      if (alreadyProcessed.has(String(invoiceid))) return;

      var inv = invoices[invoiceid];
      inv.customerphone = canonicalEgyptPhone_(inv.customerphone); // 🔧 يرجّع الصفر الأول لو ضايع من نظام البيع
      var phoneValid = isValidEgyptianPhone(inv.customerphone);

      if (!phoneValid) {
        if (inv.customerphone && inv.customerphone.trim() !== '') {
          logInvalidPhone([today, invoiceid, inv.customername, inv.customerphone, inv.realPaid]);
        }
        return;
      }

      var points = calculatePoints(inv.grandtotal, inv.discount);
      logPoints([today, invoiceid, inv.customerphone, inv.customername, inv.realPaid, inv.discount, points]);

      var firstName = getFirstTwoWords(inv.customername);
      var message = buildCustomerSMSMessage(firstName, inv.realPaid);

      var result = sendSMSViaAutoRemote(inv.customerphone, message);
      logSMSAttempt([
        today, invoiceid, inv.customername, inv.customerphone,
        inv.realPaid, message, result.ok ? 'تم الإرسال للموبايل' : 'فشل', now
      ]);

      // 🆕 مندوبين: لو العميل ده معلّق تحت مندوب واشترى ≥ الحد الأدنى، فعّل الإحالة
      activateAgentReferralIfPending_(inv.customerphone, invoiceid, inv.realPaid);
    });

    fxClearCache_('fx_sms_30'); // فيه رسايل جديدة → نفضّي الكاش عشان الداشبورد يشوفها فورًا
  } catch (e) {
    Logger.log('خطأ processCustomerSMS: ' + e.message);
  }
}

// ✅ إعادة إرسال رسالة فشلت (بتستخدم نفس البيانات المخزنة في السجل)
function retryFailedSMS(invoiceid) {
  var sheet = getSMSLogSheet_();
  if (sheet.getLastRow() <= 1) return;
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][1]) !== String(invoiceid)) continue;
    var phone = canonicalEgyptPhone_(String(data[i][3]));
    var message = data[i][5];
    var result = sendSMSViaAutoRemote(phone, message);
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    sheet.getRange(i + 2, 7).setValue(result.ok ? 'تم الإرسال للموبايل' : 'فشل');
    sheet.getRange(i + 2, 8).setValue(now);
    fxClearCache_('fx_sms_30');
    return;
  }
}

// ===================================================================
// 🎁 إرسال كوبونات الاسترجاع عبر SMS — نفس مسار AutoRemote/Tasker
// ===================================================================
var COUPON_LOG_SHEET = 'رسائل الكوبونات';

function getCouponLogSheet_() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(COUPON_LOG_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(COUPON_LOG_SHEET);
    sheet.appendRow(['التاريخ', 'رقم التليفون', 'اسم العميل', 'نص الرسالة', 'الحالة', 'الوقت']);
    sheet.getRange('B:B').setNumberFormat('@');
  }
  return sheet;
}

// 🆕 بعد إرسال كوبون: العميل يدخل "متابعة" ومعاه تاريخ صلاحية الكوبون
function markCouponFollowUp_(ss, phone, expiryIso) {
  try {
    var custSheet = ss.getSheetByName('Customers');
    if (!custSheet || custSheet.getLastRow() <= 1) return;
    var map = getHeaderMap(custSheet);
    if (map['phone'] === undefined) return;
    var data = custSheet.getRange(2, 1, custSheet.getLastRow() - 1, custSheet.getLastColumn()).getValues();

    for (var i = 0; i < data.length; i++) {
      if (String(data[i][map['phone']]) !== String(phone)) continue;
      var rowIndex = i + 2;
      var status = map['status'] !== undefined ? data[i][map['status']] : '';
      var isBlocked = map['blocked'] !== undefined ? isTruthy(data[i][map['blocked']]) : false;
      if (isBlocked || status === 'نشط') return;

      if (map['status'] !== undefined) custSheet.getRange(rowIndex, map['status'] + 1).setValue('تمت المتابعة - في الانتظار');
      if (map['contact_marked_at'] !== undefined) custSheet.getRange(rowIndex, map['contact_marked_at'] + 1).setValue(new Date().toISOString());
      if (map['follow_deadline'] !== undefined && expiryIso) custSheet.getRange(rowIndex, map['follow_deadline'] + 1).setValue(expiryIso);
      if (map['follow_attempts'] !== undefined) {
        var cur = parseInt(data[i][map['follow_attempts']]) || 0;
        custSheet.getRange(rowIndex, map['follow_attempts'] + 1).setValue(cur + 1);
      }
      return;
    }
  } catch (e) {
    Logger.log('خطأ markCouponFollowUp_: ' + e.message);
  }
}

// 🆕 تشغيل يومي — أي عميل "في الانتظار" وخلصت مهلته من غير ما يشتري يرجع للحالة المناسبة
function checkExpiredCoupons() {
  try {
    var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
    var custSheet = ss.getSheetByName('Customers');
    if (!custSheet || custSheet.getLastRow() <= 1) return;
    var map = getHeaderMap(custSheet);
    if (map['status'] === undefined || map['follow_deadline'] === undefined) return;

    var data = custSheet.getRange(2, 1, custSheet.getLastRow() - 1, custSheet.getLastColumn()).getValues();
    var now = new Date();
    var reverted = 0, lost = 0;

    for (var i = 0; i < data.length; i++) {
      var status = data[i][map['status']];
      var expiry = data[i][map['follow_deadline']];
      if (status !== 'تمت المتابعة - في الانتظار' || !expiry) continue;
      var expDate = new Date(expiry);
      if (isNaN(expDate.getTime()) || expDate > now) continue;

      var attempts = map['follow_attempts'] !== undefined ? (parseInt(data[i][map['follow_attempts']]) || 0) : 0;
      var newStatus = attempts >= FOLLOWUP_MAX_ATTEMPTS ? 'محاولات استرجاع فشلت' : 'تنبيه';

      custSheet.getRange(i + 2, map['status'] + 1).setValue(newStatus);
      custSheet.getRange(i + 2, map['follow_deadline'] + 1).setValue('');
      if (newStatus === 'محاولات استرجاع فشلت') lost++; else reverted++;
    }
    if (reverted > 0 || lost > 0) {
      Logger.log('✅ رجّعنا ' + reverted + ' عميل لتنبيه، ونقلنا ' + lost + ' عميل لـ فقد (3 محاولات من غير شراء)');
    }
  } catch (e) {
    Logger.log('خطأ checkExpiredCoupons: ' + e.message);
  }
}

/* من زرار الصيانة. مش بيتفعّل لوحده عشان بيعدّل حالة متابعة العملاء. */
function setupCouponExpiryTrigger() {
  return ensureTriggers_({ which: 'checkExpiredCoupons' });
}

function sendCouponSMS_(phone, name, message, expiryIso) {
  try {
    var canon = canonicalEgyptPhone_(String(phone || ''));
    if (!isValidEgyptianPhone(canon)) return { ok: false, error: 'رقم غير صحيح' };
    if (!message) return { ok: false, error: 'الرسالة فاضية' };

    var result = sendSMSViaAutoRemote(canon, message);
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    getCouponLogSheet_().appendRow([today, asSheetText_(canon), name || '', message, result.ok ? 'تم الإرسال للموبايل' : 'فشل', now]);
    fxClearCache_('fx_sms_30');

    if (result.ok) {
      var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
      markCouponFollowUp_(ss, canon, expiryIso);
    }
    return { ok: result.ok, phone: canon };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ✅ تأكيد من تليفون الصيدلية: Tasker بيبعته بعد ما يحاول يبعت SMS فعلي
function recordSmsAck(phone, err) {
  try {
    var canon = canonicalEgyptPhone_(phone);
    if (!canon) return { ok: false, error: 'رقم ناقص' };
    var sheet = getSMSLogSheet_();
    if (sheet.getLastRow() <= 1) return { ok: false, error: 'السجل فاضي' };

    var ok = (String(err || '0').trim() === '0');
    var newStatus = ok ? '✅ اتبعت من التليفون' : '❌ التليفون مبعتهاش';
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
    for (var i = data.length - 1; i >= 0; i--) {
      if (canonicalEgyptPhone_(data[i][3]) !== canon) continue;
      sheet.getRange(i + 2, 7).setValue(newStatus);
      sheet.getRange(i + 2, 8).setValue(now);
      fxClearCache_('fx_sms_30');
      return { ok: true, phone: canon, status: newStatus };
    }
    return { ok: false, error: 'مفيش سطر للرقم ده' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ✅ رفض رسالة فشلت (تتعلم كـ"متجاهلة نهائيًا" ومتظهرش تاني في قائمة "فشلت")
function dismissFailedSMS(invoiceid) {
  var sheet = getSMSLogSheet_();
  if (sheet.getLastRow() <= 1) return;
  var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).getValues();
  for (var i = 0; i < data.length; i++) {
    if (String(data[i][1]) !== String(invoiceid)) continue;
    sheet.getRange(i + 2, 7).setValue('متجاهلة');
    fxClearCache_('fx_sms_30');
    return;
  }
}

// ✅ يرجع رصيد النقاط الكلي لعميل معين (مجموع كل سطوره في شيت النقاط)
function getCustomerPointsData(phone) {
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(POINTS_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return { ok: true, phone: phone, total_points: 0, history: [] };
    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
    var total = 0;
    var history = [];
    data.forEach(function(r) {
      if (String(r[2]) !== String(phone)) return;
      total += parseInt(r[6]) || 0;
      history.push({ date: r[0], invoiceid: String(r[1]), amount: r[4], discount: r[5], points: r[6] });
    });
    return { ok: true, phone: phone, total_points: total, history: history.reverse() };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
// ==== MODULE 60_debts_reminders (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 💳 تذكير العملاء المتأخرين في السداد — يدوي أو أسبوعي تلقائي
// ===================================================================
var DEBT_REMINDER_LOG_SHEET = 'رسائل تذكير الديون';
var DEBT_OVERDUE_DAYS = 30;
var DEBT_REMINDER_MIN_INTERVAL_DAYS = 7; // متبعتش لنفس العميل أكتر من مرة كل 7 أيام
/* ⛔ رسايل تذكير الديون واقفة بأمر صاحب الصيدلية — لا يدوي ولا أسبوعي.
   علشان ترجع: غيّر القيمة دي لـ true وفعّل التريجر من جديد. */
var DEBT_SMS_ENABLED = false;

/* بيشيل تريجر التذكير الأسبوعي (لو موجود) */
function removeDebtReminderTrigger_() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'sendWeeklyDebtReminders') { ScriptApp.deleteTrigger(t); n++; }
  });
  return n;
}

function getDebtReminderLogSheet_() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName(DEBT_REMINDER_LOG_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(DEBT_REMINDER_LOG_SHEET);
    sheet.appendRow(['التاريخ', 'رقم التليفون', 'اسم العميل', 'المبلغ', 'الحالة', 'الوقت']);
    sheet.getRange('B:B').setNumberFormat('@');
  }
  return sheet;
}

function debtReminderMessage_(name, amount) {
  return 'صيدلية السوسي: يا ' + name + '، تذكير بسيط إن عليك حساب متبقي ' + Math.round(amount) + ' جنيه — تقدر تسدده وقت راحتك. 01143404023';
}

// إرسال يدوي لعميل واحد (بيتنادى من زرار "بعت تذكير" في الداشبورد)
function sendDebtReminderSMS_(phone, name, amount) {
  if (!DEBT_SMS_ENABLED) return { ok: false, error: 'رسايل تذكير الديون واقفة' };
  try {
    var canon = canonicalEgyptPhone_(String(phone || ''));
    if (!isValidEgyptianPhone(canon)) return { ok: false, error: 'رقم غير صحيح' };
    var msg = debtReminderMessage_(name, amount);
    var result = sendSMSViaAutoRemote(canon, msg);
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    getDebtReminderLogSheet_().appendRow([today, asSheetText_(canon), name || '', Math.round(amount), result.ok ? 'تم الإرسال للموبايل' : 'فشل', now]);
    return { ok: result.ok };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* من زرار الصيانة. مش بيتفعّل لوحده عشان بيبعت SMS للعملاء. */
function setupDebtReminderTrigger() {
  return ensureTriggers_({ which: 'sendWeeklyDebtReminders' });
}

// بتشتغل أوتوماتيك أسبوعيًا — بتبعت لكل عميل متأخر أكتر من 30 يوم ومبعتلوش خلال آخر 7 أيام
function sendWeeklyDebtReminders() {
  if (!DEBT_SMS_ENABLED) { try { removeDebtReminderTrigger_(); } catch (e0) {} return; }
  try {
    var data = getDebtsData();
    if (!data.ok || !data.debtors || !data.debtors.length) return;

    var logSheet = getDebtReminderLogSheet_();
    var logData = logSheet.getLastRow() > 1 ? logSheet.getRange(2, 1, logSheet.getLastRow() - 1, 6).getValues() : [];
    var lastSentByPhone = {};
    logData.forEach(function(r) {
      if (String(r[4]).indexOf('فشل') === 0) return;   // الإرسال الفاشل مايتحسبش "اتبعت"
      var ph = canonicalEgyptPhone_(String(r[1]));
      var when = new Date(r[5]);
      if (!lastSentByPhone[ph] || when > lastSentByPhone[ph]) lastSentByPhone[ph] = when;
    });

    var now = new Date();
    var sentCount = 0;

    data.debtors.forEach(function(c) {
      if (!c.phone || c.net <= 0) return;
      var lastActivity = new Date(c.lastActivity);
      var daysSince = Math.floor((now - lastActivity) / 86400000);
      if (daysSince < DEBT_OVERDUE_DAYS) return;

      var canon = canonicalEgyptPhone_(c.phone);
      var lastSent = lastSentByPhone[canon];
      if (lastSent) {
        var daysSinceSent = Math.floor((now - lastSent) / 86400000);
        if (daysSinceSent < DEBT_REMINDER_MIN_INTERVAL_DAYS) return;
      }

      if (!isValidEgyptianPhone(canon)) return;   // معرّف داخلي مش رقم موبايل — مفيش حد نبعتله
      var sent = sendDebtReminderSMS_(c.phone, c.name, c.net);
      if (sent && sent.ok) {
        sentCount++;
        Utilities.sleep(3000); // فاصل بسيط بين كل رسالة عشان الشبكة متحظرش الرقم
      }
    });

    if (sentCount > 0) {
      sendTelegramStaff('✅ اتبعت ' + sentCount + ' رسالة تذكير ديون تلقائي', STAFF_GROUP);
    }
  } catch (e) {
    Logger.log('خطأ sendWeeklyDebtReminders: ' + e.message);
  }
}
// ==== MODULE 61_finance (split from server/Code.js; load order = file name order) ====


/* 🔁 طلبات Drive أحيانًا بترجع "خطأ في الخدمة" — نستنى ونعيد بدل ما الحساب كله يقع */
function driveRetry_(fn) {
  for (var i = 0; i < 3; i++) {
    try { return fn(); }
    catch (e) { if (i === 2) throw e; Utilities.sleep(1500 * (i + 1)); }
  }
}

/* بيزيد لما حساب الديون يتغيّر، عشان اللقطة المحفوظة (كل ساعة) والكاش القديمين مايفضلوش بيعرضوا الحساب القديم */
var DEBTS_FORMAT_V = 11;   /* 11 = أسماء البرنامج لنفس الشخص بحسابين · 10 = يبني ربط أرقام العميل الواحد بعد التحديث · 9 = سداد النهارده من ملف المصروفات الحي · 8 = ربط بـ customerid + إضافة اللي في البرنامج بس · 7 = الرصيد بعد آخر حركة (فاتورة أو سداد) · 6 = الرصيد الجاري بدل مجموع الفواتير · 5 = مقارنة تفصيلية في pos_check · 4 = الأرصدة من جدول debits في نسخة البرنامج (2026-12-28) */

function getDebtsData() {
  try {
    var folder = DriveApp.getFolderById(SALES_FOLDER);
    var tz = 'Africa/Cairo';
    var today = new Date();
    var daysBack = 365;

    /* ═══════════════════════════════════════════════════════════════
       ⚠️ ليه الطريقة دي بالذات؟
       جربنا على البيانات الحقيقية ولقينا إن جمع الديون يوم بيوم
       مستحيل يظبط، لأن فيه أحداث بتغيّر رصيد العميل ومش بتتسجل في
       ملف الديون أصلاً (مرتجعات / تعديلات يدوية على الفواتير).
       مثال حقيقي — طارق بلتاجى 1 أغسطس:
           238.84 + 367 = 605.84  ✓
           605.84 + 522 = 1127.84  ← بس النظام كتب 866.85
           فرق 260.99 حصل من غير أي سطر.

       الحل: كل سطر في الملف بيحمل previousbalance — ده رصيد العميل
       من وجهة نظر النظام نفسه. فلو أخدنا آخر حدث بس لكل عميل:
           رصيده = previousbalance + debit
       الرقم ده بيبلع تلقائيًا أي حاجة فاتت قبله. الطريقة بتصحح نفسها.
       ═══════════════════════════════════════════════════════════════ */

    var latest = {};   // رقم كانوني -> آخر حالة معروفة للعميل

    /* الأحداث بتوصل بترتيب زمني (الأيام من الأقدم للأحدث، وجوه اليوم بترتيب الملف)،
       فآخر حدث بيوصل هو الصح دايمًا — من غير مقارنة بالوقت.
       🔧 كانت فيه مقارنة بالوقت بترفض أي دين جديد بعد سداد في نفس اليوم (السداد
          ملوش وقت في الملف فبنحط له 23:59:59) فالدين الجديد كان بيضيع من الرصيد. */
    /* 🔗 العميل ممكن رقمه يتغيّر في نظام البيع (مثلًا معرّف داخلي "483" يبقى موبايل
       حقيقي). لو سبناه، يبان كارتين: القديم بآخر رصيد ليه واقف للأبد (وهمي) والجديد.
       الربط بيتم بطريقتين:
         ١) سطر الدين فيه customerid ثابت — لو نفس الـid ظهر برقم جديد، نشيل القديم.
         ٢) سطر السداد مفيهوش id — فلو الرقم جديد، نربطه بعميل قديم له نفس الاسم
            ورصيده = "إجمالى الديون قبل" بالظبط (ومفيش غير عميل واحد بالمواصفات دي). */
    var cidKey = {};   // customerid -> الرقم اللي متسجّل عليه دلوقتي
    function normName_(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

    function remember(phoneRaw, name, balance, when, extra) {
      extra = extra || {};
      var canon = canonicalEgyptPhone_(phoneRaw);
      if (!canon) canon = String(phoneRaw || '').trim();   // معرّف داخلي زي "200"
      if (!canon) return;
      var cur = latest[canon];
      if (extra.cid) {
        var oldKey = cidKey[extra.cid];
        if (oldKey && oldKey !== canon && latest[oldKey] && latest[oldKey].cid === extra.cid) {
          if (!cur) cur = latest[oldKey];
          delete latest[oldKey];
        }
      } else if (!cur && extra.before !== undefined && extra.before !== null) {
        var nm = normName_(name), hit = null, hits = 0;
        Object.keys(latest).forEach(function (k) {
          var r = latest[k];
          if (k !== canon && nm && normName_(r.name) === nm && Math.abs(r.balance - extra.before) < 0.011) { hit = k; hits++; }
        });
        if (hits === 1) { cur = latest[hit]; delete latest[hit]; }
      }
      var cid = extra.cid || (cur ? cur.cid : '');
      if (cid) cidKey[cid] = canon;
      latest[canon] = {
        phone: canon,
        cid: cid,
        name: (name && String(name).trim()) ? String(name).trim() : (cur ? cur.name : 'عميل'),
        balance: balance,
        when: (cur && cur.when > when) ? cur.when : when,   // آخر حركة للعرض بس
        lastPaid: extra.paid ? extra.paid : (cur ? cur.lastPaid : ''),
        seller: extra.seller ? extra.seller : (cur ? cur.seller : '')
      };
    }

    var totalNewDebt = 0, totalCollected = 0;
    var byEmp = {};    // موظف -> الدين اللي طلّعه في السنة (للكارت اللي في الداشبورد)

    /* ⚡ قايمة ملفات الديون كلها في طلب واحد بدل 365 طلب (Drive كان بيرفض من كترهم) */
    var idx = {};
    driveRetry_(function () {
      idx = {};
      var it = folder.searchFiles("title contains 'debits' and trashed = false");
      while (it.hasNext()) { var f = it.next(), n = f.getName(); if (!idx[n]) idx[n] = f; }
    });
    /* ملفات الأيام القديمة مش بتتغير — بنحفظها في الكاش 6 ساعات عشان منقراش 365 ملف كل ساعة */
    var cache = CacheService.getScriptCache();
    var recent = Utilities.formatDate(new Date(today.getTime() - 2 * 86400000), tz, 'yyyy-MM-dd');

    for (var i = daysBack - 1; i >= 0; i--) {
      var d = new Date(today.getTime() - i * 86400000);
      var dateStr = Utilities.formatDate(d, tz, 'yyyy-MM-dd');
      var fname = 'debits' + dateStr + '.txt', file = idx[fname];
      if (!file) continue;
      var ck = 'dbt_' + dateStr, content = dateStr < recent ? cache.get(ck) : null;
      if (content === null) {
        content = driveRetry_(function () { return file.getBlob().getDataAsString('UTF-8'); });
        if (dateStr < recent && content && content.length < 90000) { try { cache.put(ck, content, 21600); } catch (eC) {} }
      }
      if (!content) continue;

      var events = [];   // بنجمع كل الأحداث بترتيب ظهورها في الملف

      /* (أ) سطور الدين — بتدينا previousbalance + debit */
      var rx = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
      while ((m = rx.exec(content)) !== null) {
        var tuples = extractTuples('(' + m[1] + ')');
        for (var t = 0; t < tuples.length; t++) {
          try {
            var v = parseValues(tuples[t]);
            if (!v || v.length < 16) continue;
            var name  = v[3] ? v[3].trim() : '';
            var phone = v[4] ? v[4].trim() : '';
            if (!phone) continue;
            var when  = (v[5] && String(v[5]).trim()) ? String(v[5]).trim() : (dateStr + ' 00:00:00');
            var debit = parseFloat(v[8]) || 0;
            var prev  = parseFloat(v[15]) || 0;
            var cid   = v[2] ? String(v[2]).trim() : '';
            var uid   = v[7] ? String(v[7]).trim() : '';
            var seller = uid ? String(resolveEmpName(normalizeEmpId(uid))) : '';
            totalNewDebt += debit;
            var be = byEmp[seller || 'غير محدد'] || (byEmp[seller || 'غير محدد'] = { total: 0, count: 0 });
            be.total += debit; be.count++;
            events.push({ pos: m.index + t, phone: phone, name: name,
                          balance: prev + debit, when: when, seller: seller, cid: cid });
          } catch (e) { continue; }
        }
      }

      /* (ب) سطور السداد — "إجمالى الديون بعد" هو الرصيد النهائي
         🔧 شلنا شرط الـ5 خانات: فيه عملاء رقمهم معرّف داخلي قصير
            زي "الحاجة رزقة محمد (200)" و"ام علي صاحب المكان (178)".
            الشرط القديم كان بيتجاهل سدادهم فدينهم ميتصفرش أبدًا. */
      var cpRx = /([^\n(]{2,40})\s*\(([0-9+]{2,})\)\s*[\r\n]+\s*إجمالى الديون قبل\s*(-?[\d.]+)\s*[\r\n]+\s*إجمالى الديون بعد\s*(-?[\d.]+)/g;
      var cp;
      while ((cp = cpRx.exec(content)) !== null) {
        var before = parseFloat(cp[3]) || 0;
        var after  = parseFloat(cp[4]) || 0;
        if (before > after) totalCollected += (before - after);
        events.push({ pos: cp.index, phone: cp[2].trim(), name: cp[1].trim(),
                      balance: after, when: dateStr + ' 23:59:59',
                      paid: before > after ? dateStr : '', before: before });
      }

      /* بنطبّقهم بترتيب ظهورهم في الملف — الأخير هو الصح */
      events.sort(function (a, b) { return a.pos - b.pos; });
      events.forEach(function (ev) { remember(ev.phone, ev.name, ev.balance, ev.when, { paid: ev.paid, seller: ev.seller, cid: ev.cid, before: ev.before }); });
    }

    /* ---- بناء القايمة ---- */
    var list = [], totalNet = 0, credits = [], creditsTotal = 0;
    Object.keys(latest).forEach(function (k) {
      var c = latest[k];
      if (c.balance < -0.5) {                    // رصيد دائن: العميل ليه فلوس عندنا (من الملفات مش افتراض)
        credits.push({ name: c.name, phone: c.phone, amount: Math.round(-c.balance * 100) / 100, lastActivity: c.when });
        creditsTotal += -c.balance;
      }
      if (c.balance <= 0.5) return;              // مسدّد (بنتسامح مع كسور القرش)
      var daysSince = Math.floor((today - new Date(c.when.replace(' ', 'T'))) / 86400000);
      list.push({
        name: c.name, phone: c.phone, cid: c.cid || '',
        net: Math.round(c.balance * 100) / 100,
        lastActivity: c.when,
        lastPaid: c.lastPaid || '',          // تاريخ آخر سداد فعلي (فاضي لو مفيش سداد في آخر سنة)
        seller: c.seller || '',              // آخر موظف باع له آجل
        daysSincePaid: isNaN(daysSince) ? null : daysSince,   // من آخر حركة (شراء أو سداد)
        status: 'دين غير مسدد'
      });
      totalNet += c.balance;
    });
    /* ---- 💳 رصيد البرنامج نفسه (2026-12-28) ----
       الملفات مش بتشوف المرتجع والتعديل اليدوي، فعميل ممكن يفضل عليه دين وهمي للأبد
       (حماده لقى واحد عليه 99 ج والبرنامج بيقول صفر). بناخد رصيد كل عميل من جدول debits
       في نسخة Pharmaclick الاحتياطية، إلا لو له حركة أحدث من النسخة. التفاصيل والحماية في
       callsxPosApply_ (64b). */
    var posCheck = null;
    try {
      var posD = callsxPosDebts_();
      if (posD && posD.owed) {
        var fixedL = callsxPosApply_(list, posD);
        posCheck = fixedL.check; posCheck.rows = posD.rows;
        if (posCheck.applied) {
          list = fixedL.debtors;
          /* سداد النهارده من ملف المصروفات الحي (callsxLivePay_ في 64b) */
          try {
            var fxE = readExpenseFile_();
            if (fxE && fxE.ok) { var lp = callsxLivePay_(list, parseExpenseRows_(fxE.rows), posCheck.asOf); list = lp.debtors; posCheck.live = lp.stats; posCheck.live.fileAt = fxE.at; }
            else posCheck.live = { error: (fxE && fxE.error) || 'no file' };
          } catch (eL) { posCheck.live = { error: String(eL.message || eL) }; }
          list = list.filter(function (c) { return c.net > 0.5; });
          totalNet = 0; list.forEach(function (c) { totalNet += c.net; });
        }
      } else posCheck = { applied: false, error: (posD && posD.error) || 'no backup' };
    } catch (eP) { posCheck = { applied: false, error: String(eP.message || eP) }; }
    list.sort(function (a, b) { return b.net - a.net; });

    /* ---- 🎯 الرقم الرسمي من نظام البيع ---- */
    var official = null, officialGross = null, gap = null, gapPct = null;
    try {
      var sys = getSystemDailyTotals();
      if (sys && sys.ok && sys.total_debt) {
        official = Math.round(sys.total_debt);
        officialGross = Math.round(sys.total_debt_gross || 0);
        /* صافي الدين في النظام بيطرح الأرصدة الدائنة — فنقارنه بمجموع الملفات بعد طرحها هي كمان */
        gap = Math.round(totalNet - creditsTotal) - official;
        gapPct = official ? Math.abs(gap / official * 100) : null;
      }
    } catch (e) {}

    return {
      ok: true,
      v: DEBTS_FORMAT_V,   // نسخة شكل الحساب — أي لقطة/كاش بنسخة أقدم بيتجاهلوها
      debtors: list,
      count: list.length,
      pos_check: posCheck,   // مقارنة برصيد Pharmaclick (applied = اتطبق)
      by_seller: Object.keys(byEmp).map(function (e) {
        return { employee: e, total: Math.round(byEmp[e].total), count: byEmp[e].count };
      }).sort(function (a, b) { return b.total - a.total; }),

      /* الرقم اللي المفروض يتعرض في الكارت الكبير — رسمي ولحظي */
      total_official: official,
      /* «كل الدين» من نظام البيع (من غير طرح أي حاجة) */
      total_official_gross: officialGross,
      /* عملاء ليهم فلوس عندنا حسب ملفات الديون (رصيد أقل من صفر) */
      credits_total: Math.round(creditsTotal),
      credits_count: credits.length,
      credits: credits.sort(function (a, b) { return b.amount - a.amount; }).slice(0, 30),
      /* مجموع التفاصيل اللي قدرنا نوصلها من الملفات */
      total_detail: Math.round(totalNet),
      /* الفرق بينهم — لو كبير يبقى فيه عملاء آخر حركة ليهم أقدم من سنة */
      reconcile_gap: gap,
      reconcile_pct: gapPct === null ? null : Math.round(gapPct * 10) / 10,
      reconcile_ok: (gapPct === null) ? null : (gapPct <= 5),

      /* حركة السنة (للعرض بس — مش رصيد) */
      period_new_debt: Math.round(totalNewDebt),
      period_collected: Math.round(totalCollected),

      /* أسماء قديمة عشان أي كود تاني يفضل شغال */
      total_net: official !== null ? official : Math.round(totalNet),
      total_owed: Math.round(totalNewDebt),
      total_paid: Math.round(totalCollected),

      source_updated: 'الإجمالي من نظام البيع · التفاصيل من ملفات آخر ' + daysBack + ' يوم'
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}


function getNewCustomersDetail(params) {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName('سجل العملاء الجدد');
  if (!sheet || sheet.getLastRow() <= 1) return { customers: [] };

  var R = resolveRange_(params);
  var cutoff = R.from, end = R.to;

  /* العميل «جديد» مرة واحدة بس: أول يوم اتسجل فيه. السجل كان فيه نفس العميل
     متكرر مئات المرات (14,556 صف في ديسمبر لـ 76 عميل)، فبناخد أول ظهور لكل رقم. */
  var first = {};
  newCustLogRows_(sheet).forEach(function(r) {
    if (!r.day || r.key.length < 3) return;
    var f = first[r.key];
    if (!f || r.day < f.day) first[r.key] = r;
  });
  var out = [];
  Object.keys(first).forEach(function(k) {
    var r = first[k], phone = r.phone;
    if (r.day < cutoff || r.day > end) return;
    var empName = resolveEmpName(r.emp);
    if (params.employee && empName !== params.employee) return;
    out.push({ date: r.day, employee: empName, name: r.name, phone: phone });
  });
  out.sort(function(a,b){ return b.date.localeCompare(a.date); });
  var res = { customers: out };
  try { var c = PropertiesService.getScriptProperties().getProperty('NEWCUST_DEDUP_V1'); if (c) { c = JSON.parse(c); res.cleanup = { at: c.at, before: c.before, after: c.after }; } } catch (e) {}
  return res;
}

function getProfitLossData(params) {
  try {
    const now = new Date();
    const monthKey = params.month || Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM');
    const cutoff = monthKey + '-01';
    const y = parseInt(monthKey.split('-')[0]), m = parseInt(monthKey.split('-')[1]);
    const lastDayOfMonth = new Date(y, m, 0).getDate();
    let end = monthKey + '-' + String(lastDayOfMonth).padStart(2, '0');
    const today = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');
    if (end > today) end = today;

    const dailySales = {}, dailyProfit = {};
    const staffSheet = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName('الموظفين');
    if (staffSheet && staffSheet.getLastRow() > 1) {
      const sdata = staffSheet.getRange(2, 1, staffSheet.getLastRow()-1, 15).getValues();
      const bestRow = {};
      sdata.forEach(function(r) {
        if (!r[1] || !r[2]) return;
        const rDate = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd') : String(r[0]).substring(0, 10);
        if (rDate < cutoff || rDate > end) return;
        const dk = rDate + '_' + normalizeEmpId(r[1]);
        if (!bestRow[dk] || (parseInt(r[2])||0) > (parseInt(bestRow[dk][2])||0)) bestRow[dk] = r;
      });
      Object.keys(bestRow).forEach(function(dk) {
        const r = bestRow[dk];
        const rDate = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd') : String(r[0]).substring(0, 10);
        dailySales[rDate] = (dailySales[rDate] || 0) + (parseInt(r[3]) || 0);
        dailyProfit[rDate] = (dailyProfit[rDate] || 0) + (parseInt(r[14]) || 0);
      });
    }

    /* الأيام اللي خلصت: من ملفات نظام البيع الكاملة (شيت الموظفين بيفوّت فواتير).
       المبيعات هنا = صافي بعد المرتجعات، والربح بعد الخصم والمرتجعات. */
    try {
      var dd = new Date(cutoff + 'T12:00:00Z'), endD = new Date(end + 'T12:00:00Z');
      while (dd <= endD) {
        var ds = dd.toISOString().slice(0, 10);
        var rd = rawDay_(ds); if (rd.has) { dailySales[ds] = rd.net; dailyProfit[ds] = rd.profit; }
        dd.setUTCDate(dd.getUTCDate() + 1);
      }
    } catch (e) {}

    /* المصروفات من نفس المصدر الموحّد (ملف Drive + الأرشيف).
       قبل كده كانت بتقرا Monthly_Expenses لوحده — وده فيه يناير بس. */
    const dailyExpenses = {};
    let expStale = null, expLast = '', expenseSourceError = false;
    var pendingByDay = {}, paidSalaryByDay = {};
    try {
      const all = allExpenses_();
      if(!all.latestEntry && all.staleDays==null)expenseSourceError=true;
      expStale = all.staleDays;
      expLast = all.latestEntry;
      all.items.forEach(function (e) {
        if (e.date < cutoff || e.date > end) return;
        /* المشتريات مش مصروف تشغيلي — دي بضاعة بتتحول لمخزون */
        if (String(e.category).indexOf('مشتروات') !== -1) return;
        if (String(e.category).indexOf('ايراد') === 0) return;   /* إيراد مش مصروف */
        dailyExpenses[e.date] = (dailyExpenses[e.date] || 0) + e.amount;
        if(e.fromLedger) pendingByDay[e.date]=(pendingByDay[e.date]||0)+e.amount;
        if(/مرتب|رواتب/.test(String(e.category))) paidSalaryByDay[e.date]=(paidSalaryByDay[e.date]||0)+e.amount;
      });
    } catch(e) { expenseSourceError = true; }

    const props = PropertiesService.getScriptProperties();
    const monthlySalaries = parseFloat(props.getProperty('monthlySalaries_' + monthKey) || '0');
    const dailySalary = monthlySalaries / lastDayOfMonth;

    const allDates = {};
    Object.keys(dailySales).forEach(function(d){ allDates[d] = 1; });
    Object.keys(dailyExpenses).forEach(function(d){ allDates[d] = 1; });

    const days = Object.keys(allDates).sort().map(function(d) {
      const sales = dailySales[d] || 0, profit = dailyProfit[d] || 0, exp = dailyExpenses[d] || 0;
      const net = Math.round(profit - exp - dailySalary);
      var pending=pendingByDay[d]||0, conflict=monthlySalaries>0 && Object.keys(paidSalaryByDay).length>0;
      return { date: d, sales: sales, profit: profit, expenses: Math.round(exp), pending_expenses:pending, salary_share: Math.round(dailySalary), estimated_net:net, net:expenseSourceError||pending>0||conflict?null:net };
    });

    let totalSales = 0, totalProfit = 0, totalExpenses = 0;
    days.forEach(function(d) { totalSales += d.sales; totalProfit += d.profit; totalExpenses += d.expenses; });
    const totalSalariesSoFar = Math.round(dailySalary * days.length);
    const netProfit = Math.round(totalProfit - totalExpenses - totalSalariesSoFar);
    var pendingTotal=Object.keys(pendingByDay).reduce(function(t,k){return t+pendingByDay[k];},0);
    var salaryConflict=monthlySalaries>0 && Object.keys(paidSalaryByDay).length>0;
    var incomplete=expenseSourceError||pendingTotal>0||salaryConflict;

    return {
      ok: true, month: monthKey, financial_schema:'finance-review-v1',
      /* تنبيه لو المصروفات باتت — الصافي بيبقى منفوخ من غيرها */
      exp_last_entry: expLast,
      exp_stale_days: expStale,
      exp_stale: (expStale !== null && expStale > 2),
      total_sales: totalSales, total_profit: totalProfit, total_expenses: totalExpenses,
      monthly_salaries: monthlySalaries, daily_salary: Math.round(dailySalary),
      total_salaries_so_far: totalSalariesSoFar,
      net_profit: incomplete?null:netProfit, estimated_net_profit:netProfit, net_status:incomplete?'needs_review':'calculated',
      expense_source_error:expenseSourceError, pending_expenses:pendingTotal, salary_conflict:salaryConflict,
      days: days
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

function setMonthlySalaries(month, amount) {
  PropertiesService.getScriptProperties().setProperty('monthlySalaries_' + month, String(parseFloat(amount) || 0));
}

const NETWORTH_STARTING_DATE = '2026-07-01';
const NETWORTH_STARTING_CASH = 4490;
const NETWORTH_STARTING_INVENTORY = 258887.70;

function getNetWorthData() {
  try {
    const startingTotal = NETWORTH_STARTING_CASH + NETWORTH_STARTING_INVENTORY;
    const now = new Date();
    const today = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd');

    let totalProfit = 0;
    const staffSheet = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName('الموظفين');
    if (staffSheet && staffSheet.getLastRow() > 1) {
      const sdata = staffSheet.getRange(2, 1, staffSheet.getLastRow()-1, 15).getValues();
      const bestRow = {};
      sdata.forEach(function(r) {
        if (!r[1] || !r[2]) return;
        const rDate = r[0] instanceof Date ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd') : String(r[0]).substring(0, 10);
        if (rDate < NETWORTH_STARTING_DATE || rDate > today) return;
        const dk = rDate + '_' + normalizeEmpId(r[1]);
        if (!bestRow[dk] || (parseInt(r[2])||0) > (parseInt(bestRow[dk][2])||0)) bestRow[dk] = r;
      });
      Object.keys(bestRow).forEach(function(dk) {
        totalProfit += (parseInt(bestRow[dk][14]) || 0);
      });
    }

    let totalRealExpenses = 0, totalPurchases = 0;
    try {
      allExpenses_().items.forEach(function (e) {
        if (e.date < NETWORTH_STARTING_DATE || e.date > today) return;
        if (String(e.category).indexOf('ايراد') === 0) return;
        if (String(e.category).indexOf('مشتروات') !== -1) totalPurchases += e.amount;
        else totalRealExpenses += e.amount;
      });
    } catch(e) {}

    const props = PropertiesService.getScriptProperties();
    let totalSalaries = 0;
    let cursor = new Date(NETWORTH_STARTING_DATE + 'T00:00:00');
    const endD = new Date(today + 'T00:00:00');
    while (cursor <= endD) {
      const mKey = Utilities.formatDate(cursor, 'Africa/Cairo', 'yyyy-MM');
      const monthlySalaries = parseFloat(props.getProperty('monthlySalaries_' + mKey) || '0');
      const lastDay = new Date(cursor.getFullYear(), cursor.getMonth()+1, 0).getDate();
      const dailySalary = monthlySalaries / lastDay;
      const monthStart = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
      const monthEnd = new Date(cursor.getFullYear(), cursor.getMonth(), lastDay);
      const rangeStart = monthStart < new Date(NETWORTH_STARTING_DATE + 'T00:00:00') ? new Date(NETWORTH_STARTING_DATE + 'T00:00:00') : monthStart;
      const rangeEnd = monthEnd > endD ? endD : monthEnd;
      const daysInRange = Math.floor((rangeEnd - rangeStart) / 86400000) + 1;
      totalSalaries += dailySalary * Math.max(0, daysInRange);
      cursor = new Date(cursor.getFullYear(), cursor.getMonth()+1, 1);
    }
    totalSalaries = Math.round(totalSalaries);

    let currentInventoryActual = 0;
    try {
      const dss = SpreadsheetApp.openById(DAILY_STATS_SHEET_ID);
      const dsheet = dss.getSheets()[0];
      const ddata = dsheet.getDataRange().getValues();
      const map = {};
      ddata.forEach(function(r){ if (r[0]) map[String(r[0]).trim()] = r[1]; });
      currentInventoryActual = parseFloat(map['اجمالى المخزون تكلفة']) || 0;
    } catch(e) {}

    const estimatedTotal = Math.round(startingTotal + totalProfit - totalRealExpenses - totalSalaries);

    return {
      ok: true,
      starting_date: NETWORTH_STARTING_DATE,
      starting_cash: NETWORTH_STARTING_CASH,
      starting_inventory: NETWORTH_STARTING_INVENTORY,
      starting_total: Math.round(startingTotal),
      total_profit_since_start: totalProfit,
      total_real_expenses_since_start: Math.round(totalRealExpenses),
      total_purchases_since_start: Math.round(totalPurchases),
      total_salaries_since_start: totalSalaries,
      current_inventory_actual: currentInventoryActual,
      estimated_total_now: estimatedTotal,
      change_since_start: estimatedTotal - Math.round(startingTotal)
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/* فحص النسخة الاحتياطية: بيفك آخر pharmaclick_backup ويدوّر على جدول المصروفات.
   الهدف نعرف شكل الجدول عشان نقرا المصروفات منه بدل التصدير اليومي اللي واقف. */
/* فحص النسخة الاحتياطية — بيقرأ النسخة الكاملة (مش _temp) ويعدّ المصروفات شهر بشهر،
   ويبص على جداول الخزنة والتقفيل عشان نعرف المصروفات متسجلة فين بالظبط. */
function sqlTuples_(block) {
  var out = [], depth = 0, cur = '', q = false;
  for (var i = 0; i < block.length; i++) {
    var c = block[i];
    if (q) {
      cur += c;
      if (c === '\\') { cur += block[++i] || ''; continue; }
      if (c === "'") { if (block[i + 1] === "'") { cur += block[++i]; continue; } q = false; }
      continue;
    }
    if (c === "'") { q = true; cur += c; continue; }
    if (c === '(') { depth++; if (depth === 1) { cur = ''; continue; } }
    if (c === ')') { depth--; if (depth === 0) { out.push(cur); continue; } }
    if (depth >= 1) cur += c;
  }
  return out;
}
function sqlVals_(t) {
  var vals = [], cur = '', q = false, wasQ = false;
  for (var i = 0; i < t.length; i++) {
    var c = t[i];
    if (q) {
      if (c === '\\') { cur += t[++i] || ''; continue; }
      if (c === "'") { if (t[i + 1] === "'") { cur += "'"; i++; continue; } q = false; continue; }
      cur += c; continue;
    }
    if (c === "'") { q = true; wasQ = true; continue; }
    if (c === ',') { vals.push(wasQ ? cur : (cur.trim() === 'NULL' ? null : cur.trim())); cur = ''; wasQ = false; continue; }
    cur += c;
  }
  vals.push(wasQ ? cur : (cur.trim() === 'NULL' ? null : cur.trim()));
  return vals;
}
function sqlTableRows_(txt, table) {
  var rx = new RegExp('(?:INSERT|REPLACE)(?:\\s+IGNORE)?\\s+INTO\\s+[`"]?' + table + '[`"]?\\s*(?:\\([^)]*\\)\\s*)?VALUES', 'gi'), m, rows = [], stmts = 0;
  while ((m = rx.exec(txt))) {
    stmts++;
    var start = m.index + m[0].length, end = txt.indexOf(');\n', start);
    if (end === -1) end = txt.indexOf(');', start);
    if (end === -1) break;
    sqlTuples_(txt.substring(start, end + 1)).forEach(function (t) { rows.push(t); });
    rx.lastIndex = end;
  }
  return { stmts: stmts, rows: rows };
}
function sqlColumns_(txt, table) {
  var ct = new RegExp('CREATE TABLE\\s+(?:IF NOT EXISTS\\s+)?[`"]?' + table + '[`"]?\\s*\\(([\\s\\S]*?)\\)\\s*(?:ENGINE|;)', 'i').exec(txt);
  return ct ? (ct[1].match(/^\s*[`"](\w+)[`"]/gm) || []).map(function (c) { return c.replace(/[\s`"]/g, ''); }) : [];
}
function backupProbe() {
  try {
    var it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), full = null, temp = null;
    while (it.hasNext()) {
      var f = it.next(), isTemp = /_temp\.zip$/i.test(f.getName());
      if (isTemp) { if (!temp || f.getLastUpdated() > temp.getLastUpdated()) temp = f; }
      else if (!full || f.getLastUpdated() > full.getLastUpdated()) full = f;
    }
    var pick = full || temp;
    if (!pick) return { ok: false, error: 'مفيش نسخة احتياطية' };
    var blob = pick.getBlob(); blob.setContentType('application/zip');
    var entries = Utilities.unzip(blob), out = { ok: true, file: pick.getName(), fileDate: pick.getLastUpdated(), tables: {} };
    var watch = ['expenses', 'expensecategories', 'safebankmovements', 'cashwaydetails', 'cashway', 'dailyclose', 'shiftclose', 'printset', 'doselabelstyles'];   /* آخر اتنين: مقاس ملصقات Pharmaclick */
    entries.forEach(function (e) {
      if (!/\.sql$/i.test(e.getName())) return;
      var txt = e.getDataAsString('UTF-8');
      out.sqlSize = txt.length;
      var cnt = 0, p = -1; while ((p = txt.indexOf('INSERT', p + 1)) !== -1) cnt++;
      out.insertWordsInFile = cnt;
      var fe = txt.search(/INTO\s+[`"]?expenses[`"]?\s/i);
      out.firstExpensesInsert = fe === -1 ? null : txt.substr(Math.max(0, fe - 30), 400);
      watch.forEach(function (t) {
        var cols = sqlColumns_(txt, t), r = sqlTableRows_(txt, t), info = { columns: cols.length, statements: r.stmts, rows: r.rows.length };
        var iTime = cols.indexOf('time'), iVal = cols.indexOf('value'), iDel = cols.indexOf('deleted');
        var parsed = r.rows.map(function (x) { try { return sqlVals_(x); } catch (z) { return null; } }).filter(Boolean);
        if (iTime === -1) iTime = cols.indexOf('date');
        if (iTime !== -1) {
          var months = {};
          parsed.forEach(function (v) {
            var mk = String(v[iTime] || '').slice(0, 7); if (!/^\d{4}-\d{2}$/.test(mk)) return;
            var o = months[mk] = months[mk] || { n: 0, sum: 0, deleted: 0 };
            o.n++; if (iVal !== -1) o.sum = Math.round((o.sum + (parseFloat(v[iVal]) || 0)) * 100) / 100;
            if (iDel !== -1 && String(v[iDel]) === '1') o.deleted++;
          });
          var ks = Object.keys(months).sort().slice(-4), mm = {};
          ks.forEach(function (k) { mm[k] = months[k]; });
          info.lastMonths = mm;
        }
        info.last = parsed.slice(-3).map(function (v) {
          var o = {}; cols.forEach(function (c, i) { if (v[i] !== null && v[i] !== '' && v[i] !== '0') o[c] = String(v[i]).slice(0, 60); }); return o;
        });
        out.tables[t] = info;
      });
    });
    return out;
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* تنظيف النسخ الاحتياطية لـ Pharmaclick:
   آخر 7 أيام: الكل · لحد 60 يوم: نسخة لكل يوم · الأقدم: نسخة لكل شهر.
   apply=false → حساب بس. apply=true → نقل لسلة المهملات (بيرجع خلال 30 يوم). */
/* قايمة ملفات من Drive API مباشرة: طلب واحد لكل 1000 ملف. (DriveApp كان بيسأل عن اسم/حجم/تاريخ كل ملف لوحده، فالـ25 ثانية كانت بتخلص في القراية
   وبينقل 6 ملفات بس في المرة.) */
function driveListFiles_(q, fields) {
  var tok = ScriptApp.getOAuthToken(), out = [], page = '';
  do {
    var r = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files?pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true' +
      '&fields=' + encodeURIComponent('nextPageToken,files(' + fields + ')') + '&q=' + encodeURIComponent(q) +
      (page ? '&pageToken=' + encodeURIComponent(page) : ''), { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
    if (r.getResponseCode() !== 200) throw new Error('Drive list ' + r.getResponseCode() + ': ' + r.getContentText().slice(0, 200));
    var d = JSON.parse(r.getContentText());
    (d.files || []).forEach(function (x) { out.push(x); });
    page = d.nextPageToken || '';
  } while (page);
  return out;
}
/* طلبات Drive API متوازية (30 في المرة). اللي بيفشل (rate limit مثلًا) بيفضل "فاضل" وبيتعاد في التشغيلة الجاية */
function driveBatch_(ids, t0, budgetMs, make) {
  var tok = ScriptApp.getOAuthToken(), done = 0, okIds = [];
  for (var i = 0; i < ids.length; i += 30) {
    if (Date.now() - t0 > budgetMs) break;
    var chunk = ids.slice(i, i + 30), slow = false;
    var rs = UrlFetchApp.fetchAll(chunk.map(function (id) {
      var q = make(id); q.headers = { Authorization: 'Bearer ' + tok }; q.muteHttpExceptions = true; return q;
    }));
    rs.forEach(function (r, k) {
      var c = r.getResponseCode();
      if (c === 200 || c === 204) { done++; okIds.push(chunk[k]); }
      else if (c === 403 || c === 429) slow = true;
    });
    Utilities.sleep(slow ? 2000 : 250);
  }
  return { done: done, ids: okIds };
}
function cleanBackups(apply, budgetMs) {
  var t0 = Date.now(), tz = 'Africa/Cairo';
  var raw = driveListFiles_("name contains 'pharmaclick_backup_' and trashed = false", 'id,name,createdTime,size');
  var files = [];
  raw.forEach(function (f) {
    var n = f.name || '';
    var m = n.match(/_(\d{2})-(\d{2})-(\d{4})(?:_(\d{2})-(\d{2}))?(_temp)?\.zip$/);
    if (!m) return;
    files.push({ id: f.id, name: n, day: m[3] + '-' + m[2] + '-' + m[1], temp: !!m[6],
                 at: Date.parse(f.createdTime) || 0, size: parseInt(f.size, 10) || 0 });
  });
  var today = new Date(Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd') + 'T00:00:00');
  /* الأحدث الأول — أول واحد في كل مجموعة هو اللي بيتساب */
  files.sort(function (a, b) {
    if (a.temp !== b.temp) return a.temp ? 1 : -1;   /* النسخة اليومية الكاملة أولى من temp */
    return b.at - a.at;
  });
  var keepKey = {}, keep = [], del = [];
  files.forEach(function (x) {
    var age = Math.floor((today - new Date(x.day + 'T00:00:00')) / 86400000);
    var key = age <= 7 ? ('N|' + x.name) : (age <= 60 ? ('D|' + x.day) : ('M|' + x.day.slice(0, 7)));
    if (keepKey[key]) del.push(x); else { keepKey[key] = 1; keep.push(x); }
  });
  var mb = function (arr) { return Math.round(arr.reduce(function (s, x) { return s + x.size; }, 0) / 1048576); };
  var out = { ok: true, total: files.length, keep: keep.length, remove: del.length,
              keepMB: mb(keep), freeMB: mb(del), trashed: 0, remaining: 0 };
  if (apply) {
    var r = driveBatch_(del.map(function (x) { return x.id; }), t0, budgetMs || 25000, function (id) {
      return { url: 'https://www.googleapis.com/drive/v3/files/' + id + '?supportsAllDrives=true', method: 'patch',
               contentType: 'application/json', payload: '{"trashed":true}' };
    });
    out.trashed = r.done;
    out.remaining = del.length - r.done;
  }
  return out;
}
function cleanBackupsDaily() { var r = cleanBackups(true, 150000); if (!r.remaining) purgeTrashedBackups(90000); return r; }
/* مسح نهائي للنسخ الاحتياطية (zip) اللي في سلة المهملات بس — مش بيلمس أي حاجة تانية في السلة */
function purgeTrashedBackups(budgetMs) {
  var t0 = Date.now();
  var raw = driveListFiles_("name contains 'pharmaclick_backup_' and trashed = true", 'id,name,size').filter(function (f) { return /\.zip$/i.test(f.name || ''); });
  var size = {}; raw.forEach(function (f) { size[f.id] = parseInt(f.size, 10) || 0; });
  var r = driveBatch_(raw.map(function (f) { return f.id; }), t0, budgetMs || 25000, function (id) {
    return { url: 'https://www.googleapis.com/drive/v3/files/' + id + '?supportsAllDrives=true', method: 'delete' };
  });
  var freed = 0; r.ids.forEach(function (id) { freed += size[id] || 0; });
  return { ok: true, deleted: r.done, remaining: raw.length - r.done, freedMB: Math.round(freed / 1048576) };
}
function cleanBackupsAuto() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'cleanBackupsDaily') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('cleanBackupsDaily').timeBased().everyDays(1).atHour(5).create();
  return { ok: true };
}

function jsonResponseStaff(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// ==== MODULE 62_kpi (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 🆕 حساب مباشر ودقيق من ملفات المبيعات الخام
//
// ⚠️ التعديل (أغسطس 2026): النسخة القديمة كانت بتفهم 'month' و'lastMonth'
// بس. أي فترة تانية (اليوم / أمس / الأسبوع / فترة مخصصة) كانت بتتعامل
// معاملة "الشهر ده" في صمت — فصفحة المبيعات كان عنوانها يقول "اليوم"
// والأرقام تحته بتاعة الشهر كله.
// دلوقتي بتستخدم resolveRange_ زي باقي الصفحات بالظبط.
//
// ملحوظة: النهاردة مستبعد من القراءة المباشرة عمدًا — لأن إعادة تحليل
// فاتورة اليوم بره التريجر الحي بتأثر على تتبّع "العميل الجديد"
// (knownCustomers). رقم النهاردة بياخده من Daily_Mini_Statics بدل كده.
// ═══════════════════════════════════════════════════════════════════
function getMonthTotalsFromRaw(params) {
  try {
    var R = resolveRange_(params || {}), today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var from = R.from, to = R.to > today ? today : R.to;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to)
      return {ok:false,error:'الفترة غير صحيحة'};
    var end = new Date(to+'T12:00:00Z'), start = new Date(from+'T12:00:00Z');
    if ((end-start)/86400000 >= 366) return {ok:false,error:'اختر فترة لا تتجاوز سنة'};
    var sum={gross:0,ret:0,profit:0,invoices:0,returns:0,disc:0}, days=[],missing=[];
    for(var d=new Date(start);d<=end;d.setUTCDate(d.getUTCDate()+1)){
      var date=d.toISOString().slice(0,10), day=rawDay_(date);
      if(!day.has){missing.push(date);continue;}
      Object.keys(sum).forEach(function(k){sum[k]+=Number(day[k])||0;});
      days.push({date:date,sales:day.net,net:day.net,profit:day.profit,invoices:day.invoices,new_c:null});
    }
    var net=sum.gross-sum.ret,n=days.length;
    return {ok:true,label:R.label,from:from,to:to,source:'pos-invoices-v1',fetched_at:new Date().toISOString(),
      provisional:from<=today && to>=today,missing_days:missing,daily:days,
      invoices_total:sum.invoices,sales_total:sum.gross,net_sales:net,profit_total:sum.profit,
      discount_total:sum.disc,returns_total:sum.returns,returns_value_total:sum.ret,days_with_data:n,
      avg_invoice:sum.invoices?Math.round(sum.gross/sum.invoices):0,
      avg_daily_sales:n?Math.round(sum.gross/n):0,avg_daily_net:n?Math.round(net/n):0,
      avg_daily_profit:n?Math.round(sum.profit/n):0,avg_daily_invoices:n?Math.round(sum.invoices/n):0,
      today_included:from<=today && to>=today};
  }catch(e){return {ok:false,error:e.message};}
}


// ═══════════════════════════════════════════════════════════════════
// 📅 تفسير الفترة — مصدر واحد لكل الصفحات
// المشكلة اللي كانت: كل دالة بتفسّر الفترة بنفسها، وأي قيمة متعرفهاش
// (زي "yesterday") كانت بترجع "كل الوقت" في صمت — فالأرقام تطلع غلط
// من غير أي رسالة خطأ.
// ═══════════════════════════════════════════════════════════════════
function resolveRange_(params) {
  params = params || {};
  var tz = 'Africa/Cairo', now = new Date();
  var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');
  var f = function (d) { return Utilities.formatDate(d, tz, 'yyyy-MM-dd'); };

  if (params.from && params.to) {
    return { from: params.from, to: params.to, label: params.from + ' → ' + params.to };
  }
  var r = params.range || 'month';
  if (r === 'today')      return { from: today, to: today, label: 'اليوم' };
  if (r === 'yesterday') {
    var y = f(new Date(now.getTime() - 86400000));
    return { from: y, to: y, label: 'أمس' };
  }
  if (r === 'week')       return { from: f(new Date(now.getTime() - 6 * 86400000)), to: today, label: 'آخر أسبوع' };
  if (r === 'lastMonth') {
    var Y = now.getFullYear(), M = now.getMonth();
    return { from: f(new Date(Y, M - 1, 1)), to: f(new Date(Y, M, 0)), label: 'الشهر اللي فات' };
  }
  if (r === 'all')        return { from: '2000-01-01', to: today, label: 'كل الوقت' };
  return { from: f(new Date(now.getFullYear(), now.getMonth(), 1)), to: today, label: 'هذا الشهر' };
}

function getStaffKPIData(params) {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sheet = ss.getSheetByName('الموظفين');
  if (!sheet || sheet.getLastRow() <= 1) return { employees: [], label: '', daily: [] };

  var R = resolveRange_(params);
  var cutoff = R.from, end = R.to, label = R.label;

  var rawData = sheet.getDataRange().getValues();
  var emps = {};
  var dailyTotals = {};

  var bestRow = {};
  for (var r = 1; r < rawData.length; r++) {
    var rd = rawData[r][0] instanceof Date
      ? Utilities.formatDate(rawData[r][0], 'Africa/Cairo', 'yyyy-MM-dd')
      : String(rawData[r][0]).substring(0, 10);
    if (rd < cutoff || rd > end) continue;
    if (!rawData[r][2] || rawData[r][2] === 0) continue;
    var dk = rd + '_' + normalizeEmpId(rawData[r][1]);
    if (!bestRow[dk] || (parseInt(rawData[r][2])||0) > (parseInt(bestRow[dk][2])||0)) bestRow[dk] = rawData[r];
  }
  var data = [null].concat(Object.keys(bestRow).map(function(k){ return bestRow[k]; }));

  for (var i = 1; i < data.length; i++) {
    var rowDate = data[i][0] instanceof Date
      ? Utilities.formatDate(data[i][0], 'Africa/Cairo', 'yyyy-MM-dd')
      : String(data[i][0]).substring(0, 10);

    var emp = normalizeEmpId(data[i][1]);
    if (!emps[emp]) {
      emps[emp] = { name: resolveEmpName(emp), invoices:0, sales:0, returns:0, returns_val:0, net:0,
                    discount:0, profit:0, registered:0, not_reg:0, new_c:0, repeat_c:0, days:0 };
    }
    var s = emps[emp];
    s.invoices    += parseInt(data[i][2]) || 0;
    s.sales       += parseInt(data[i][3]) || 0;
    s.returns     += parseInt(data[i][4]) || 0;
    s.returns_val += parseInt(data[i][5]) || 0;
    s.net         += parseInt(data[i][6]) || 0;
    s.discount    += parseInt(data[i][7]) || 0;
    s.profit      += parseInt(data[i][14]) || 0;
    s.registered  += parseInt(data[i][8]) || 0;
    s.not_reg     += parseInt(data[i][9]) || 0;
    s.new_c       += parseInt(data[i][11]) || 0;
    s.repeat_c    += parseInt(data[i][12]) || 0;
    s.days        += 1;

    if (!dailyTotals[rowDate]) dailyTotals[rowDate] = { date: rowDate, sales:0, net:0, invoices:0, profit:0, new_c:0, registered:0, total_cust:0 };
    dailyTotals[rowDate].sales      += parseInt(data[i][3]) || 0;
    dailyTotals[rowDate].net        += parseInt(data[i][6]) || 0;     // بعد المرتجعات
    dailyTotals[rowDate].invoices   += parseInt(data[i][2]) || 0;
    dailyTotals[rowDate].profit     += parseInt(data[i][14]) || 0;
    dailyTotals[rowDate].new_c      += parseInt(data[i][11]) || 0;
    dailyTotals[rowDate].registered += parseInt(data[i][8]) || 0;
    dailyTotals[rowDate].total_cust += (parseInt(data[i][8]) || 0) + (parseInt(data[i][9]) || 0);
  }

  var list = Object.keys(emps).map(function(k){ return emps[k]; }).filter(function(s){ return s.invoices > 0; });
  if (!list.length) return { employees: [], label: label, daily: [] };

  list.forEach(function(s){
    var total_cust = s.registered + s.not_reg;
    s.reg_pct     = total_cust > 0 ? Math.round(s.registered / total_cust * 100) : 0;
    s.avg_inv     = s.invoices > 0 ? Math.round(s.sales / s.invoices) : 0;
    s.disc_pct    = s.sales > 0 ? parseFloat((s.discount / s.sales * 100).toFixed(1)) : 0;
    s.return_pct  = s.invoices > 0 ? parseFloat((s.returns / s.invoices * 100).toFixed(1)) : 0;
    s.total_cust  = total_cust;
  });

  var maxNew    = Math.max.apply(null, list.map(function(s){ return s.new_c; }).concat([1]));
  var maxRepeat = Math.max.apply(null, list.map(function(s){ return s.repeat_c; }).concat([1]));
  var minReturn = Math.min.apply(null, list.map(function(s){ return s.return_pct; }));
  var maxReturn = Math.max.apply(null, list.map(function(s){ return s.return_pct; }).concat([1]));

  list.forEach(function(s){
    var cNew    = maxNew > 0 ? (s.new_c / maxNew) * 100 : 0;
    var cReg    = s.reg_pct;
    var cRepeat = maxRepeat > 0 ? (s.repeat_c / maxRepeat) * 100 : 0;
    var cReturn = maxReturn > minReturn ? (1 - (s.return_pct - minReturn) / (maxReturn - minReturn)) * 100 : 100;

    s.care_new    = Math.round(cNew);
    s.care_reg    = Math.round(cReg);
    s.care_repeat = Math.round(cRepeat);
    s.care_return = Math.round(cReturn);

    s.care_score = Math.round(
      cNew    * CARE_WEIGHTS.new_customers +
      cReg    * CARE_WEIGHTS.registration +
      cRepeat * CARE_WEIGHTS.repeat +
      cReturn * CARE_WEIGHTS.low_returns
    );
  });

  list.sort(function(a,b){ return b.care_score - a.care_score; });

  var daily = Object.keys(dailyTotals).sort().map(function(d){
    var x = dailyTotals[d];
    x.reg_pct = x.total_cust > 0 ? Math.round(x.registered / x.total_cust * 100) : 0;
    return x;
  });

  return {
    label: label,
    weights: CARE_WEIGHTS,
    targets: TARGETS,
    employees: list,
    daily: daily
  };
}

// ==== MODULE 63_expenses (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 💸 المصروفات — قراءة مباشرة من ملفات Drive
//
// ⚠️ ليه اتغيّرت:
// السلسلة القديمة كانت 3 خطوات: نظام البيع → xlsx على Drive →
// شيت جوجل → الداشبورد. الخطوة الوسطانية (التحويل للشيت) وقفت
// يوم 2 أغسطس من غير ما حد يلاحظ، فالداشبورد فضل يعرض بيانات
// عمرها 9 أيام وكأنها صح.
//
// دلوقتي بنقرا الـxlsx من Drive مباشرة — نفس اللي بنعمله مع ملفات
// المبيعات الخام من شهور. خطوة أقل = نقطة فشل أقل.
//
// ⚠️ تصحيح: Expenses_*.xlsx مش تراكمي. كل نسخة فيها الحركات من آخر
// تقفيل بس (يومين-تلاتة)، واللي اتقفل بيختفي من النسخة الجاية. ولما
// التصدير بيقف أو بيطلع متقطع، الأيام اللي بينهم مالهاش نسخة خالص.
// عشان كده: (١) كل ما نقرا الملف نحفظ حركاته في أرشيف دائم بالتسلسل،
// (٢) وبنسجّل إجمالي المصروفات المتنوعة اليومي من Daily_Mini_Statics
//     (بيتحدّث لحظي) ونكمّل بيه أي يوم ناقص.
// ═══════════════════════════════════════════════════════════════════

var EXPORT_FOLDER = '1Vq85t_jS3sS4s0JHjP5uo3nHZxOAltpb';

/* بيلاقي أحدث ملف مصروفات وبيحوّله لصفوف */
/* تحويل ملف xlsx واحد لصفوف — Drive REST مباشرة (من غير تفعيل خدمة متقدمة) */
function xlsxToRows_(file) {
  var res = UrlFetchApp.fetch(
    'https://www.googleapis.com/drive/v3/files/' + file.getId() +
    '/copy?fields=id&supportsAllDrives=true',
    { method: 'post', contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify({ name: '__tmp_exp_' + Date.now(), mimeType: MimeType.GOOGLE_SHEETS }),
      muteHttpExceptions: true });
  if (res.getResponseCode() !== 200) {
    var why = ''; try { why = JSON.parse(res.getContentText()).error.message; } catch (e) { why = res.getContentText().slice(0, 150); }
    return { ok: false, error: 'تحويل الملف فشل: ' + res.getResponseCode() + (why ? ' — ' + why : '') };
  }
  var tmpId = JSON.parse(res.getContentText()).id, rows = [];
  try {
    var sh = SpreadsheetApp.openById(tmpId).getSheets()[0];
    if (sh.getLastRow() > 1) rows = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
  } finally {
    try { DriveApp.getFileById(tmpId).setTrashed(true); } catch (e) {}
  }
  return { ok: true, rows: rows };
}

/* بيلاقي أحدث ملف مصروفات وبيحوّله لصفوف */
function readExpenseFile_() {
  try {
    var folder = DriveApp.getFolderById(EXPORT_FOLDER);
    var files = folder.getFilesByName('Expenses_9882-3C97_1.xlsx');
    var newest = null;
    while (files.hasNext()) {
      var f = files.next();
      if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f;
    }
    if (!newest) return { ok: false, error: 'ملف المصروفات مش موجود' };
    var r = xlsxToRows_(newest);
    if (!r.ok) return r;
    return { ok: true, rows: r.rows,
             at: Utilities.formatDate(newest.getLastUpdated(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss') };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* بيحوّل صفوف الملف لسطور مصروفات موحّدة */
function parseExpenseRows_(rows) {
  if (!rows || rows.length < 2) return [];
  var hdr = rows[0].map(function (h) { return String(h || '').trim(); });
  var ix = {};
  hdr.forEach(function (h, i) { ix[h] = i; });

  /* الأعمدة بالاسم مش بالرقم — النظام بيغيّر الترتيب أحيانًا */
  var cType = (ix['النوع']   !== undefined) ? ix['النوع']   : 3;
  var cVal  = (ix['القيمة']  !== undefined) ? ix['القيمة']  : 4;
  var cTime = (ix['الوقـت']  !== undefined) ? ix['الوقـت']  : 5;
  var cName = (ix['المصروفات']!== undefined) ? ix['المصروفات']: 1;
  var cDet  = (ix['التفاصيل'] !== undefined) ? ix['التفاصيل'] : 2;
  var cId   = (ix['التسلسل']  !== undefined) ? ix['التسلسل']  : 0;
  var cComp = (ix['الشركة']    !== undefined) ? ix['الشركة']    : -1;
  var cStaff= (ix['اسم الموظف']!== undefined) ? ix['اسم الموظف']: -1;

  var out = [];
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];

    /* ⚠️ إصلاح الزحلقة:
       لما خانة "التفاصيل" تبقى فاضية، بعض المصادر بتسقطها خالص
       بدل ما تسيبها فاضية — فكل الأعمدة بتتزحلق مكان لورا.
       مثال حقيقي (مصروفات متنوعة):
         الصح:   2929 | صور فوتير | (فاضي) | مصروفات متنوعة | 20 | 2026-08-01
         المكسور: 2929 | صور فوتير | مصروفات متنوعة | 20 | 2026-08-01
       فالوقت كان بيتقرا "20" بدل التاريخ، والسطر يتفلتر ويختفي.

       الحل: بندوّر على التاريخ في الصف كله بدل ما نثق في رقم العمود. */
    var shift = 0;
    var tsRaw = String(r[cTime] || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}/.test(tsRaw)) {
      for (var k = 0; k < r.length; k++) {
        if (/^\d{4}-\d{2}-\d{2}[ T]/.test(String(r[k] || '').trim())) {
          shift = k - cTime;   /* بكام خانة اتزحلق الصف */
          break;
        }
      }
    }
    function col(base) {
      var v = r[base + shift];
      return (v === undefined || v === null) ? '' : String(v).trim();
    }

    var cat = col(cType);
    if (!cat) continue;
    var ts = col(cTime).substring(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(ts)) continue;
    out.push({
      id: String(r[cId] || ''),           /* التسلسل قبل الزحلقة دايمًا */
      category: cat,
      amount: parseFloat(col(cVal).replace(/,/g, '')) || 0,
      date: ts,
      time: col(cTime).substring(11, 16),
      name: col(cName),
      detail: shift ? '' : col(cDet),     /* الزحلقة معناها التفاصيل فاضية */
      company: (cComp !== -1) ? col(cComp) : '',
      staff: (cStaff !== -1) ? col(cStaff) : '',
      /* الإيراد مش مصروف — بيتفلتر في الحسابات وبيتعرض لوحده */
      isIncome: cat.indexOf('ايراد') === 0
    });
  }
  return out;
}

/* أرشيف الشيت — للشهور القديمة اللي مش في الملف الحالي */
function readExpenseSheet_() {
  var out = [];
  try {
    var ss = SpreadsheetApp.openById(EXPENSES_SHEET_ID);
    ['Daily_Expenses', 'Monthly_Expenses'].forEach(function (name) {
      var sh = ss.getSheetByName(name);
      if (!sh || sh.getLastRow() <= 1) return;
      var rows = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getDisplayValues();
      out = out.concat(parseExpenseRows_(rows));
    });
  } catch (e) {}
  return out;
}

/* المصدر الموحّد: الملف الحي + الأرشيف، من غير تكرار */
var EXP_LEDGER_SHEET  = 'سجل يومي للمصروفات';
var EXP_ARCHIVE_SHEET = 'أرشيف المصروفات';

/* نوع الحركة: المتنوعة (الوحيدة اللي بنكمّلها من السجل) أو المشتروات */
function expKind_(cat) {
  cat = String(cat || '');
  if (cat.indexOf('متنوعة') !== -1) return 'misc';
  if (cat.indexOf('مشتروات') !== -1) return 'purch';
  return '';
}

/* "09/10/2026 - 11:45 PM" → "2026-10-09". لو مش مفهوم بنرجّع فاضي ومبنخمّنش */
function statsDay_(s) {
  var m = String(s || '').match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!m) return '';
  return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

/* حفظ دائم لحركات الملف بالتسلسل. الملف بيشيل اللي اتقفل، فلو متحفظش هنا بيضيع. */
function archiveExpenses_(items) {
  if (!items || !items.length) return 0;
  var sh = getOrCreateSheet_(EXP_ARCHIVE_SHEET,
    ['التسلسل', 'النوع', 'القيمة', 'التاريخ', 'الوقت', 'المصروف', 'التفاصيل', 'الشركة', 'الموظف', 'إيراد', 'أُضيف']);
  sh.getRange('A:A').setNumberFormat('@');
  sh.getRange('D:D').setNumberFormat('@');
  var seen = {};
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) { seen[String(r[0])] = 1; });
  }
  var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss'), rows = [];
  items.forEach(function (e) {
    if (!e.id || seen[e.id]) return;
    seen[e.id] = 1;
    rows.push([e.id, e.category, e.amount, e.date, e.time || '', e.name || '', e.detail || '',
               e.company || '', e.staff || '', e.isIncome ? 1 : 0, now]);
  });
  if (rows.length) sh.getRange(sh.getLastRow() + 1, 1, rows.length, 11).setValues(rows);
  return rows.length;
}

function readExpenseArchive_() {
  var out = [];
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(EXP_ARCHIVE_SHEET);
    if (!sh || sh.getLastRow() <= 1) return out;
    sh.getRange(2, 1, sh.getLastRow() - 1, 10).getDisplayValues().forEach(function (r) {
      out.push({ id: String(r[0]), category: r[1],
                 amount: parseFloat(String(r[2]).replace(/,/g, '')) || 0,
                 date: String(r[3]).substring(0, 10), time: r[4], name: r[5], detail: r[6],
                 company: r[7], staff: r[8], isIncome: String(r[9]) === '1' });
    });
  } catch (e) {}
  return out;
}

/* السجل اليومي: كل ساعة بنكتب إجمالي النهاردة وإمبارح من Daily_Mini_Statics.
   "اليوم" هنا هو يوم الإحصائية نفسها (مش يوم السكربت) — لو الجهاز اتأخر في
   التحديث مبنسجّلش بيانات يوم على يوم تاني. */
function recordDailyStats_() {
  var t = getSystemDailyTotals();
  if (!t || !t.ok) return { ok: false, error: 'الإحصائيات مش متاحة' };
  var day = statsDay_(t.updated_at);
  if (!day) return { ok: false, error: 'مقدرتش أفهم تاريخ الإحصائية: ' + t.updated_at };
  var prev = Utilities.formatDate(new Date(new Date(day + 'T12:00:00').getTime() - 86400000), 'Africa/Cairo', 'yyyy-MM-dd');

  var sh = getOrCreateSheet_(EXP_LEDGER_SHEET, ['التاريخ', 'مصروفات متنوعة', 'مشتروات الشركات', 'آخر تحديث', 'مصدر']);
  sh.getRange('A:A').setNumberFormat('@');
  var rowOf = {};
  if (sh.getLastRow() > 1) {
    sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r, i) { rowOf[String(r[0]).substring(0, 10)] = i + 2; });
  }
  var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss'), written = 0;
  function upsert(d, misc, purch, src) {
    var vals = [[d, misc, purch, now, src]];
    if (rowOf[d]) sh.getRange(rowOf[d], 1, 1, 5).setValues(vals);
    else { sh.getRange(sh.getLastRow() + 1, 1, 1, 5).setValues(vals); rowOf[d] = sh.getLastRow(); }
    written++;
  }
  upsert(prev, t.misc_yesterday || 0, t.purch_yesterday || 0, 'أمس');
  upsert(day,  t.misc_today || 0,     t.purch_today || 0,     'النهاردة');
  fxClearCache_('fx_exp_all2');
  return { ok: true, day: day, written: written, misc_today: t.misc_today, misc_yesterday: t.misc_yesterday };
}

function readLedger_() {
  var out = [];
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(EXP_LEDGER_SHEET);
    if (!sh || sh.getLastRow() <= 1) return out;
    sh.getRange(2, 1, sh.getLastRow() - 1, 3).getDisplayValues().forEach(function (r) {
      var day = String(r[0] || '').substring(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
      out.push({ day: day, misc: parseFloat(String(r[1]).replace(/,/g, '')) || 0,
                 purch: parseFloat(String(r[2]).replace(/,/g, '')) || 0 });
    });
  } catch (e) {}
  return out;
}

/* بيكمّل المتنوعة بالفرق عن إجمالي النظام اليومي.
   ⚠️ المتنوعة بس — المشتريات مبنكمّلهاش لأني مش متأكد إن تعريف "مشتروات
   الشركات" في إحصائيات النظام نفس اللي في ملف المصروفات، ولو اختلف هنضيف
   فروق وهمية. المتنوعة هي اللي بتدخل في حساب الربح الصافي. */
function applyLedger_(items, ledger) {
  var sums = {};
  /* إجمالي «المتنوعة» في إحصائيات النظام فيه المرتبات كمان (10 ديسمبر 2026: 28,920 = 420 متنوعة + 28,500 مرتبات)،
     فبنقارنه بكل المصروفات المفصّلة ما عدا المشتريات والإيراد — وإلا المرتبات بتتحسب مرتين كـ«فرق غير مفصّل». */
  items.forEach(function (e) {
    if (e.isIncome) return;
    if (expKind_(e.category) === 'purch') return;
    if (String(e.category || '').indexOf('ايراد') === 0) return;
    sums[e.date] = (sums[e.date] || 0) + e.amount;
  });
  var extra = [];
  ledger.forEach(function (L) {
    var have = sums[L.day] || 0;
    var diff = Math.round((L.misc - have) * 100) / 100;
    if (diff > 0.5) {
      extra.push({ id: 'L-' + L.day + '-misc', category: 'مصروفات متنوعة', amount: diff,
                   date: L.day, time: '',
                   name: have > 0 ? 'فرق غير مفصّل (إجمالي اليوم من النظام)' : 'إجمالي اليوم من النظام',
                   detail: '', company: '', staff: '', isIncome: false, fromLedger: true });
    }
  });
  return items.concat(extra);
}

/* ملفات التصدير بفترة يدوية "Expenses From ..." — بتتحوّل مرة لكل نسخة وتتحفظ في الأرشيف */
function ingestPeriodExpenseFiles_() {
  var props = PropertiesService.getScriptProperties(), added = 0, items = [];
  var done = {};
  try { done = JSON.parse(props.getProperty('exp_period_done') || '{}'); } catch (e) {}
  var it = DriveApp.searchFiles("title contains 'Expenses From' and trashed = false");
  var n = 0;
  while (it.hasNext() && n < 10) {
    var f = it.next(); n++;
    if (!/\.xlsx$/i.test(f.getName())) continue;
    var sig = String(f.getLastUpdated().getTime());
    if (done[f.getId()] === sig) continue;
    var r = xlsxToRows_(f);
    if (!r.ok) continue;
    items = items.concat(parseExpenseRows_(r.rows));
    done[f.getId()] = sig;
  }
  if (items.length) added = archiveExpenses_(items);
  props.setProperty('exp_period_done', JSON.stringify(done));
  return added;
}

/* ملفات "Company Paid Expenses" الشهرية: بتسد فجوة المشتروات بعد آخر مشتروات مفصّلة حقيقية */
function readCompanyPaid_() {
  var out = [];
  try {
    var cache = fxCacheGet_('fx_cpaid');
    if (cache) return cache;
    var it = DriveApp.searchFiles("title contains 'Company Paid Expenses' and trashed = false");
    var files = [];
    while (it.hasNext()) files.push(it.next());
    files.sort(function (a, b) { return b.getLastUpdated() - a.getLastUpdated(); });
    files.slice(0, 2).forEach(function (f) {
      var r = xlsxToRows_(f);
      if (!r.ok) return;
      r.rows.slice(1).forEach(function (row) {
        var cname = String(row[2] || '').trim();
        var det = String(row[5] || '');
        var re = /invoice:(\d+)\s+paid:([\d.]+)\s+at:(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2})/g, m;
        while ((m = re.exec(det))) {
          if (m[1] === '0') continue;   /* دفعات من غير فاتورة مش مشتروات */
          out.push({ id: 'CP-' + m[1] + '-' + m[3] + m[4] + '-' + m[2], category: 'مصروفات مشتروات شركات',
                     amount: parseFloat(m[2]) || 0, date: m[3], time: m[4],
                     name: (cname || 'الصيدلية') + ',' + m[1], detail: '', company: cname, staff: '',
                     isIncome: false, fromCompanyPaid: true });
        }
      });
    });
    fxCachePut_('fx_cpaid', out, 1800);
  } catch (e) {}
  return out;
}

/* ═══ المصروفات من النسخة الاحتياطية لـ Pharmaclick ═══
   الإكسبورت وقف من 4 أكتوبر، لكن الباك أب (كل 3–4 ساعات) فيه جدول expenses كامل.
   التسلسل في الباك أب = نفس "التسلسل" في الإكسبورت القديم، فمفيش تكرار في الأرشيف.
   out = مصروفات متنوعة · pay = مشتروات شركات · salary = مرتبات · debits = ايراد مديونيات */
var EXP_TYPE_CAT_ = { out: 'مصروفات متنوعة', pay: 'مصروفات مشتروات شركات', salary: 'مصروفات مرتبات', debits: 'ايراد مديونيات' };
function syncExpensesFromBackup_(force) {
  var P = PropertiesService.getScriptProperties();
  var it = DriveApp.searchFiles("title contains 'pharmaclick_backup_9882' and trashed = false"), newest = null;
  while (it.hasNext()) { var f = it.next(); if (!newest || f.getLastUpdated() > newest.getLastUpdated()) newest = f; }
  if (!newest) return { ok: false, error: 'مفيش نسخة احتياطية' };
  var sig = newest.getId() + '|' + newest.getLastUpdated().getTime();
  if (!force && P.getProperty('exp_bk_sig') === sig) return { ok: true, skipped: true, file: newest.getName() };
  var blob = newest.getBlob(); blob.setContentType('application/zip');
  var sql = '';
  Utilities.unzip(blob).forEach(function (e) { if (!sql && /\.sql$/i.test(e.getName())) sql = e.getDataAsString('UTF-8'); });
  if (!sql) return { ok: false, error: 'ملف SQL مش موجود في النسخة' };

  function table(name) {
    var cols = sqlColumns_(sql, name), rows = sqlTableRows_(sql, name).rows;
    return rows.map(function (x) { var v = sqlVals_(x), o = {}; cols.forEach(function (c, i) { o[c] = v[i]; }); return o; });
  }
  var users = {}, comps = {};
  table('users').forEach(function (u) { users[u.id] = u.name || ''; });
  table('companies').forEach(function (c) { comps[c.id] = c.namear || c.name || ''; });
  var exp = table('expenses');
  sql = null;   /* نفضّي الذاكرة */

  var items = [];
  exp.forEach(function (r) {
    if (String(r.deleted) === '1') return;
    var cat = EXP_TYPE_CAT_[r.type]; if (!cat) return;
    var ts = String(r.time || '');
    if (!/^\d{4}-\d{2}-\d{2}/.test(ts)) return;
    items.push({ id: String(r.id), category: cat, amount: parseFloat(r.value) || 0,
                 date: ts.slice(0, 10), time: ts.slice(11, 16),
                 name: String(r.title || '').replace(/,\d+,دفع مباشر$/, ''), detail: String(r.details || '').trim(),
                 company: (+r.companyid > 3 ? comps[r.companyid] || '' : ''), staff: users[r.userid] || '',
                 isIncome: r.type === 'debits' });
  });
  var added = archiveExpenses_(items);
  P.setProperty('exp_bk_sig', sig);
  P.setProperty('exp_bk_last', JSON.stringify({ at: Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'),
    file: newest.getName(), rows: items.length, added: added }));
  fxClearCache_('fx_exp_all2');
  return { ok: true, file: newest.getName(), rows: items.length, added: added,
           lastDate: items.reduce(function (m, x) { return x.date > m ? x.date : m; }, '') };
}
function syncExpensesFromBackup() { return syncExpensesFromBackup_(false); }   /* للتريجر */
function ensureExpenseBackupTrigger_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('exp_bk_trigger') === '1') return false;
  var has = ScriptApp.getProjectTriggers().some(function (tr) { return tr.getHandlerFunction() === 'syncExpensesFromBackup'; });
  if (!has) ScriptApp.newTrigger('syncExpensesFromBackup').timeBased().everyHours(2).create();
  P.setProperty('exp_bk_trigger', '1');
  return true;
}

/* المصدر الموحّد: الملف الحي + الأرشيف الدائم + الشيتات القديمة + السجل اليومي */
function allExpenses_() {
  var hit = fxCacheGet_('fx_exp_all2');
  if (hit) return hit;
  /* أول مرة: نركّب التحديث التلقائي كل ساعتين ونسحب من الباك أب على طول */
  try { if (ensureExpenseBackupTrigger_()) syncExpensesFromBackup_(true); } catch (e) { Logger.log('exp backup: ' + e.message); }

  var file = readExpenseFile_();
  var live = (file.ok) ? parseExpenseRows_(file.rows) : [];
  try { if (live.length) archiveExpenses_(live); } catch (e) {}
  try { ingestPeriodExpenseFiles_(); } catch (e) {}

  var seen = {}, merged = [];
  live.concat(readExpenseArchive_()).concat(readExpenseSheet_()).forEach(function (e) {
    var k = e.id ? ('#' + e.id) : (e.date + '|' + e.category + '|' + e.amount + '|' + e.name);
    if (seen[k]) return;
    seen[k] = 1; merged.push(e);
  });

  /* آخر حركة مفصّلة حقيقية — قبل ما السجل يضيف صفوفه التكميلية */
  merged.sort(function (a, b) { return b.date.localeCompare(a.date); });
  var latestItem = merged.length ? merged[0].date : '';

  /* سد فجوة المشتروات من ملف المدفوعات للشركات (بعد آخر مشتروات حقيقية فقط) */
  var lastPurch = '';
  merged.forEach(function (e) { if (!e.isIncome && expKind_(e.category) === 'purch' && e.date > lastPurch) lastPurch = e.date; });
  var cp = readCompanyPaid_().filter(function (e) { return e.date > lastPurch; });
  merged = merged.concat(cp);

  var ledger = readLedger_();
  merged = applyLedger_(merged, ledger);
  merged.sort(function (a, b) { return b.date.localeCompare(a.date); });

  /* "واقفة" = مفيش أي إشارة حياة: لا حركة مفصّلة ولا سجل يومي حديث.
     قبل كده كانت بتبص على آخر حركة بس، فيوم من غير مصروفات كان بيبان كأن
     التصدير واقف. */
  var latestLedger = ledger.reduce(function (m, L) { return L.day > m ? L.day : m; }, '');
  var latest = (latestLedger > latestItem) ? latestLedger : latestItem;

  var out = {
    ok: true, items: merged,
    fileAt: file.ok ? file.at : '',
    fileError: file.ok ? '' : file.error,
    latestEntry: latest,
    latestItemized: latestItem,
    itemizedStaleDays: latestItem
      ? Math.floor((new Date(Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'))
                    - new Date(latestItem)) / 86400000)
      : null,
    companyPaidFrom: lastPurch,
    companyPaidRows: cp.length,
    ledgerDays: ledger.length,
    staleDays: latest
      ? Math.floor((new Date(Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'))
                    - new Date(latest)) / 86400000)
      : null
  };
  fxCachePut_('fx_exp_all2', out, 600);
  return out;
}

/* مرة واحدة: بيقرا كل النسخ القديمة من ملف المصروفات على Drive ويحفظ حركاتها
   في الأرشيف. بيجيب كل اللي لسه ظاهر في أي نسخة — اللي اتقفل ومفيش نسخة
   فيه مش ممكن يتجاب. */
function backfillExpenseArchive() {
  var lock = LockService.getScriptLock();
  try { if (!lock.tryLock(30000)) return { ok: false, error: 'مشغول — جرب كمان شوية' }; }
  catch (e) { return { ok: false, error: 'مشغول' }; }
  try {
    var folder = DriveApp.getFolderById(EXPORT_FOLDER);
    var it = folder.getFilesByName('Expenses_9882-3C97_1.xlsx'), list = [];
    while (it.hasNext()) list.push(it.next());
    list.sort(function (a, b) { return a.getLastUpdated() - b.getLastUpdated(); });

    var read = 0, added = 0, errors = [];
    list.forEach(function (f) {
      try {
        var r = xlsxToRows_(f);
        if (!r.ok) { errors.push(r.error); return; }
        read++;
        added += archiveExpenses_(parseExpenseRows_(r.rows));
      } catch (e2) { errors.push(e2.message); }
    });
    var bk = null;
    try { ensureExpenseBackupTrigger_(); bk = syncExpensesFromBackup_(true); } catch (eb) { bk = { ok: false, error: eb.message }; }
    fxClearCache_('fx_exp_all2');
    return { ok: true, versions: list.length, read: read, added: added + ((bk && bk.added) || 0), errors: errors.slice(0, 3), backup: bk };
  } catch (e3) {
    return { ok: false, error: e3.message };
  } finally {
    try { lock.releaseLock(); } catch (e4) {}
  }
}

/* مراجعة المصروفات (صفحة expenses.html): الموظف المسؤول بيعلّم كل حركة "تمام" أو "محتاجة توضيح" بملاحظة */
var EXP_REVIEW_SHEET = 'مراجعة المصروفات';
function getExpReviews() {
  var out = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(EXP_REVIEW_SHEET);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues().forEach(function (r) {
      if (r[0]) out[r[0]] = { status: r[1], note: r[2], by: r[3], at: r[4] };
    });
  } catch (e) {}
  return { ok: true, reviews: out };
}
function expReview(d) {
  var id = String(d.id || '').trim();
  if (!id) return { ok: false, error: 'رقم الحركة ناقص' };
  var status = d.status === 'ask' ? 'ask' : (d.status === 'ok' ? 'ok' : '');
  var sh = getOrCreateSheet_(EXP_REVIEW_SHEET, ['الحركة', 'الحالة', 'ملاحظة', 'راجعها', 'الوقت']);
  sh.getRange('A:A').setNumberFormat('@');
  var row = [[id, status, String(d.note || '').slice(0, 300), String(d.by || '').slice(0, 40),
              Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm')]];
  var n = sh.getLastRow(), at = 0;
  if (n > 1) { var ids = sh.getRange(2, 1, n - 1, 1).getDisplayValues(); for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) { at = i + 2; break; } }
  if (at) sh.getRange(at, 1, 1, 5).setValues(row); else sh.getRange(n + 1, 1, 1, 5).setValues(row);
  return { ok: true };
}

function getExpensesData(params) {
  try {
    var all = allExpenses_();
    var R = resolveRange_(params);

    /* 🔧 إصلاح: "ايراد مديونيات" كان بيتجمع في إجمالي المصروفات.
       ده فلوس داخلة مش خارجة — الإجمالي كان منفوخ بقيمتها. */
    var byCat = {}, items = [], total = 0, count = 0, income = 0, incomeCount = 0;
    var ledgerTotal = 0, ledgerCount = 0;   /* اللي اتكمّل من إجمالي النظام اليومي */

    all.items.forEach(function (e) {
      if (e.date < R.from || e.date > R.to) return;

      var row = {
        id: e.id, category: e.category, amount: e.amount,
        date: e.date, time: e.time || '',
        company: e.company || '', staff: e.staff || '',
        name: e.name || '', detail: e.detail || '',
        isIncome: !!e.isIncome, fromLedger: !!e.fromLedger, needsReview: !!e.fromLedger,
        desc: [e.name, e.detail].filter(function (x) { return x; }).join(' — ') || '—'
      };
      items.push(row);
      if (e.fromLedger && !e.isIncome) { ledgerTotal += e.amount; ledgerCount++; }

      if (e.isIncome) { income += e.amount; incomeCount++; return; }

      if (!byCat[e.category]) byCat[e.category] = { total: 0, count: 0 };
      byCat[e.category].total += e.amount;
      byCat[e.category].count++;
      total += e.amount; count++;
    });

    var list = Object.keys(byCat).map(function (k) {
      return { category: k, total: byCat[k].total, count: byCat[k].count };
    }).sort(function (a, b) { return b.total - a.total; });

    return {
      ok: true, label: R.label, total: total, count: count,
      income: income, income_count: incomeCount,
      ledger_total: Math.round(ledgerTotal * 100) / 100, ledger_count: ledgerCount,
      byCategory: list, items: items,
      operating_total:items.filter(function(e){return !e.isIncome && expKind_(e.category)!=='purch';}).reduce(function(t,e){return t+e.amount;},0),
      purchases_total:items.filter(function(e){return !e.isIncome && expKind_(e.category)==='purch';}).reduce(function(t,e){return t+e.amount;},0),
      pending_review_total:ledgerTotal,
      /* التنبيه: لو آخر مصروف بقاله كتير يبقى التصدير واقف */
      lastEntry: all.latestEntry,
      staleDays: all.staleDays,
      itemizedStaleDays: all.itemizedStaleDays,
      companyPaidRows: all.companyPaidRows,
      stale: (all.staleDays !== null && all.staleDays > 2),
      sourceAt: all.fileAt,
      sourceError: all.fileError
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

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
    var nm = names[k] || ''; if (!nm && a.from) a.from.forEach(function (f) { if (!nm && names[f]) nm = names[f]; });
    var row = { n: nm, p: '0' + k, l: a.l, d: d, v: a.v, s: a.s, m: [], o: top[k] || [], c: 2, b: 0, vip: a.s >= C.lapsed.vipSpend ? 1 : 0 };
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
  /* 👯 نفس الشخص بحسابين برقمين: لو رقم تاني بنفس الاسم بالظبط اشترى قريب، القديم مش غايب */
  var sameName = 0;
  try {
    var pn = callsxPosNamesCached_();
    var sn = callsxSameNameActive_(rows, vis.customers, function (k) { var n = pn[k] || callsxNorm_(names[k]); return n && n.split(' ').length >= 2 ? n : ''; }, C.lapsed.minDays, todayN);
    rows = sn.rows; sameName = sn.hidden;
  } catch (eS) {}
  var out = { ok: true, at: Date.now(), partial: !!vis.missingDays, merged: vis.merged || 0, sameName: sameName, list: rows };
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
  /* 🔗 أرقام العميل الواحد تحت آخر رقم اشترى بيه (callsxMergeVisits_ في 64b) */
  var mg = { customers: cur, merged: 0 };
  try { mg = callsxMergeVisits_(cur, callsxLinksCached_()); } catch (eM) {}
  cur = mg.customers;
  Object.keys(cur).forEach(function (ph) { if (cur[ph].s % 1) cur[ph] = { v: cur[ph].v, n: cur[ph].n, s: Math.round(cur[ph].s), l: cur[ph].l, from: cur[ph].from }; });
  return { ok: true, customers: cur, missingDays: 0, merged: mg.merged };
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

// ==== MODULE 65_raw_days: أرقام كل يوم من ملفات نظام البيع الخام (المصدر الأدق) ====
// شيت الموظفين بيتحدّث لحظيًا بس بيفوّته فواتير (اتأكدنا: أوائل أكتوبر الربح أقل بـ 10–25%).
// الأيام اللي خلصت بتتحسب من الملف الكامل، وبتتحفظ 6 ساعات.

function rawDay_(dateStr) {
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var ck = 'rawday4_' + dateStr, cache = CacheService.getScriptCache();
  if (dateStr < today) { var c = cache.get(ck); if (c) return JSON.parse(c); }
  var folder = DriveApp.getFolderById(SALES_FOLDER);
  var read = function (name) { var it = folder.getFilesByName(name); return it.hasNext() ? it.next().getBlob().getDataAsString('UTF-8') : ''; };
  var content = read('sales' + dateStr + '.txt') + '\n' + read('Returnsales' + dateStr + '.txt');
  var out = { date: dateStr, gross: 0, ret: 0, net: 0, profit: 0, invoices: 0, returns: 0, disc: 0, visits: 0, has: false };
  if (content.length < 20) return out;
  var seen = {}, phones = {}, noPhone = 0;
  var re = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
  while ((m = re.exec(content)) !== null) {
    var tuples = extractTuples('(' + m[1] + ')');
    for (var t = 0; t < tuples.length; t++) {
      var v; try { v = parseValues(tuples[t]); } catch (e) { continue; }
      if (!v || v.length < 55) continue;
      var type = String(v[2]).trim(); if (type !== 'sale' && type !== 'return') continue;
      var ben = parseFloat(v[54]) || 0;
      out.profit += type === 'sale' ? ben : -ben;
      var key = v[1] + '_' + type; if (seen[key]) continue; seen[key] = 1;
      var paid = invoicePaid_(v[35], v[37], v[39]);
      if (type === 'sale') {
        out.invoices++; out.gross += paid; out.disc += parseFloat(v[27]) || 0;
        var ph = String(v[45] || '').trim();
        if (ph.length > 3) phones[ph] = 1; else noPhone++;
      } else { out.returns++; out.ret += paid; }
    }
  }
  out.has = out.invoices > 0 || out.returns > 0;
  out.visits = Object.keys(phones).length + noPhone;
  ['gross', 'ret', 'profit', 'disc'].forEach(function (k) { out[k] = Math.round(out[k]); });
  out.net = out.gross - out.ret;
  if (dateStr < today) try { cache.put(ck, JSON.stringify(out), 21600); } catch (e) {}
  return out;
}

function getDailyRaw(p) {
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var from = String(p.from || ''), to = String(p.to || today);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || from > to) return { ok: false, error: 'التاريخ غلط' };
  var days = [], d = new Date(from + 'T12:00:00Z'), end = new Date(to + 'T12:00:00Z');
  for (var i = 0; d <= end && i < 62; i++) {
    var ds = d.toISOString().slice(0, 10);
    if (ds < today) days.push(rawDay_(ds));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return { ok: true, from: from, to: to, days: days };
}

// ==== MODULE 66_cameras — ربط الكاميرات (المفاتيح بتتحفظ في Script Properties بس، وعمرها ما بترجع للوحة) ====
var CAM_TYPES_ = { hik: 'Hik-Connect / Hik-Partner OpenAPI', grok: 'API بتاع Grok', dvr: 'جهاز التسجيل مباشرة (IP)', other: 'تاني' };
function camInfo() {
  var P = PropertiesService.getScriptProperties(), url = P.getProperty('CAM_API_URL') || '', host = '';
  try { host = url ? url.replace(/^https?:\/\//, '').split(/[\/?#]/)[0] : ''; } catch (e) {}
  return { ok: true, hasKey: !!P.getProperty('CAM_API_KEY'), hasSecret: !!P.getProperty('CAM_API_SECRET'),
           type: P.getProperty('CAM_API_TYPE') || '', typeName: CAM_TYPES_[P.getProperty('CAM_API_TYPE')] || '',
           host: host, note: P.getProperty('CAM_API_NOTE') || '', savedAt: P.getProperty('CAM_API_AT') || '', lastSnap: P.getProperty('CAM_SNAP_LAST') || '' };
}
function setCamConfig(d) {
  var P = PropertiesService.getScriptProperties();
  var key = String(d.key || '').trim(), sec = String(d.secret || '').trim(), url = String(d.url || '').trim(),
      type = String(d.type || '').trim(), note = String(d.note || '').trim().slice(0, 200);
  if (type && !CAM_TYPES_[type]) return { ok: false, error: 'نوع غلط' };
  if (key && (key.length < 6 || key.length > 4000)) return { ok: false, error: 'المفتاح شكله غلط' };
  if (sec && sec.length > 4000) return { ok: false, error: 'الـ Secret طويل زيادة' };
  if (url && !/^(https?:\/\/)?[\w.-]+(:\d+)?(\/.*)?$/i.test(url)) return { ok: false, error: 'الرابط شكله غلط' };
  if (!key && !sec && !url && !type && !note) return { ok: false, error: 'مفيش حاجة تتحفظ' };
  if (key) P.setProperty('CAM_API_KEY', key);
  if (sec) P.setProperty('CAM_API_SECRET', sec);
  if (url) P.setProperty('CAM_API_URL', url);
  if (type) P.setProperty('CAM_API_TYPE', type);
  if (note) P.setProperty('CAM_API_NOTE', note);
  P.setProperty('CAM_API_AT', Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
  return { ok: true };
}

// ---- Hik-Connect (HikCentral Connect) OpenAPI — اختبار قراءة بس: توكن + قائمة الأجهزة + لقطة من كل قناة ----
var CAM_DEFAULT_HOST_ = 'https://ieu.hikcentralconnect.com';
function camBase_() {
  var u = String(PropertiesService.getScriptProperties().getProperty('CAM_API_URL') || '').trim();
  if (!u) return CAM_DEFAULT_HOST_;
  u = u.replace(/\/+$/, '');
  return /^https?:\/\//i.test(u) ? u : 'https://' + u;
}
function camPost_(path, body, token) {
  var h = { 'Content-Type': 'application/json' };
  if (token) h['Token'] = token;
  var r = UrlFetchApp.fetch(camBase_() + path, { method: 'post', contentType: 'application/json', headers: h, payload: JSON.stringify(body || {}), muteHttpExceptions: true });
  var txt = r.getContentText(), j = null;
  try { j = JSON.parse(txt); } catch (e) {}
  return { code: r.getResponseCode(), json: j, text: txt };
}
function camOk_(r) { return r.code === 200 && r.json && (String(r.json.errorCode) === '0' || r.json.errorCode === undefined) && r.json.data; }
function camErr_(r) { return 'HTTP ' + r.code + ' ' + String((r.json && (r.json.message || r.json.errorCode)) || r.text || '').slice(0, 160); }
function camToken_() {
  var P = PropertiesService.getScriptProperties(), tok = P.getProperty('CAM_TOKEN'), exp = Number(P.getProperty('CAM_TOKEN_EXP') || 0);
  if (tok && exp - Date.now() > 3600 * 1000) return { token: tok };
  var k = P.getProperty('CAM_API_KEY'), s = P.getProperty('CAM_API_SECRET');
  if (!k || !s) return { error: 'المفتاح أو الـ Secret مش متحطين' };
  var r = camPost_('/api/hccgw/platform/v1/token/get', { appKey: k, secretKey: s });
  if (!camOk_(r) || !r.json.data.accessToken) return { error: 'التوكن فشل: ' + camErr_(r).replace(k, '***').replace(s, '***') };
  var e = Date.parse(r.json.data.expireTime || '') || (Date.now() + 6 * 24 * 3600 * 1000);
  P.setProperty('CAM_TOKEN', r.json.data.accessToken); P.setProperty('CAM_TOKEN_EXP', String(e));
  return { token: r.json.data.accessToken };
}
function camDevices_(token) {
  var r = camPost_('/api/hccgw/resource/v1/devices/get', { pageIndex: 1, pageSize: 50 }, token);
  if (!camOk_(r)) return { error: 'قائمة الأجهزة فشلت: ' + camErr_(r) };
  var dd = r.json.data, list = dd.list || dd.devices || dd.Device || dd.deviceList || [];
  return { list: list, keys: Object.keys(dd).join(','), total: dd.total };
}
function camTest(d) {
  var tk = camToken_(); if (tk.error) return { ok: false, error: tk.error };
  var dv = camDevices_(tk.token); if (dv.error) return { ok: false, error: dv.error };
  var devs = dv.list.map(function (x) { return { name: x.name || x.deviceName || '', serial: x.deviceSerial || x.serial || x.id || '', online: x.status !== undefined ? x.status : (x.online !== undefined ? x.online : ''), raw: Object.keys(x).slice(0, 12).join(',') }; });
  var serial = String(d.serial || '').trim() || (devs[0] && devs[0].serial) || PropertiesService.getScriptProperties().getProperty('CAM_DEVICE_SERIAL') || 'E10261949';
  var note = devs.length ? '' : 'قائمة الأجهزة فاضية (حقول الرد: ' + dv.keys + ' / total=' + dv.total + ') — جربت الرقم E10261949 مباشرة';
  var it = DriveApp.getFoldersByName('كاميرات الصيدلية'), folder = it.hasNext() ? it.next() : DriveApp.createFolder('كاميرات الصيدلية');
  var stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd_HHmm'), shots = [];
  for (var ch = 1; ch <= 6; ch++) {
    try {
      var r = camPost_('/api/hccgw/resource/v1/device/capturePic', { deviceSerial: serial, channelNo: ch }, tk.token);
      if (!camOk_(r) || !r.json.data.captureUrl) { shots.push({ ch: ch, ok: false, error: camErr_(r) }); continue; }
      var img = UrlFetchApp.fetch(r.json.data.captureUrl, { muteHttpExceptions: true });
      if (img.getResponseCode() !== 200) { shots.push({ ch: ch, ok: false, error: 'تحميل الصورة HTTP ' + img.getResponseCode() }); continue; }
      var f = folder.createFile(img.getBlob().setName('test_' + stamp + '_ch' + ch + '.jpg'));
      shots.push({ ch: ch, ok: true, bytes: f.getSize(), url: f.getUrl() });
    } catch (e) { shots.push({ ch: ch, ok: false, error: String(e).slice(0, 160) }); }
  }
  return { ok: true, serial: serial, note: note, devices: devs, shots: shots, folder: folder.getUrl() };
}

// ---- زرار الداشبورد: لقطات الكاميرات دلوقتي → تليجرام (ألبوم واحد) ----
var CAM_NAMES_ = { 1: 'كاميرا 1 — الرصيف (برة)', 2: 'كاميرا 2 — الرفوف', 3: 'كاميرا 3 — المكتب والكاونتر', 4: 'كاميرا 4 — الواجهة الزجاج من جوه', 6: 'كاميرا 6 — الرصيف (برة)' };
function camGrab_(token, serial, ch) {
  var r = camPost_('/api/hccgw/resource/v1/device/capturePic', { deviceSerial: serial, channelNo: ch }, token);
  if (!camOk_(r) || !r.json.data.captureUrl) return { error: camErr_(r) };
  var img = UrlFetchApp.fetch(r.json.data.captureUrl, { muteHttpExceptions: true });
  if (img.getResponseCode() !== 200) return { error: 'تحميل الصورة HTTP ' + img.getResponseCode() };
  return { blob: img.getBlob().setName('cam' + ch + '.jpg') };
}
function camSendTelegram(d) {
  var tk = camToken_(); if (tk.error) return { ok: false, error: tk.error };
  var serial = PropertiesService.getScriptProperties().getProperty('CAM_DEVICE_SERIAL') || 'E10261949';
  var when = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
  var media = [], payload = { chat_id: String(PERSONAL_CHAT) }, fails = [];
  [1, 2, 3, 4, 6].forEach(function (ch) {
    var g = camGrab_(tk.token, serial, ch);
    if (g.error) { fails.push('كاميرا ' + ch); return; }
    var k = 'p' + ch; payload[k] = g.blob;
    media.push({ type: 'photo', media: 'attach://' + k, caption: CAM_NAMES_[ch] + ' — ' + when });
  });
  if (!media.length) return { ok: false, error: 'مفيش لقطة اتسحبت' };
  payload.media = JSON.stringify(media);
  var r = UrlFetchApp.fetch('https://api.telegram.org/bot' + BOT_TOKEN + '/sendMediaGroup', { method: 'post', payload: payload, muteHttpExceptions: true });
  var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (!j.ok) return { ok: false, error: 'تليجرام: ' + String(j.description || r.getResponseCode()).slice(0, 120) };
  return { ok: true, sent: media.length, failed: fails };
}

// ---- سحب تلقائي كل ساعة (8 الصبح → 1 بالليل بتوقيت مصر) على الدرايف: كاميرات الصيدلية / yyyy-MM-dd / HHmm_chN.jpg ----
function camRootFolder_() { var it = DriveApp.getFoldersByName('كاميرات الصيدلية'); return it.hasNext() ? it.next() : DriveApp.createFolder('كاميرات الصيدلية'); }
function camAutoSnap() {
  var hr = Number(Utilities.formatDate(new Date(), 'Africa/Cairo', 'H'));
  if (hr < 8 && hr !== 0) return;   // برة مواعيد الشغل (8 الصبح → 1 بالليل: آخر سحبة 12:50)
  camSnapCore_();
}
function camSnapNow() { return camSnapCore_(); }
function camSnapCore_() {
  var tk = camToken_(); if (tk.error) { PropertiesService.getScriptProperties().setProperty('CAM_SNAP_LAST', 'فشل: ' + tk.error); return { ok: false, error: tk.error }; }
  var serial = PropertiesService.getScriptProperties().getProperty('CAM_DEVICE_SERIAL') || 'E10261949';
  var root = camRootFolder_(), day = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'), hm = Utilities.formatDate(new Date(), 'Africa/Cairo', 'HHmm');
  var it = root.getFoldersByName(day), dayF = it.hasNext() ? it.next() : root.createFolder(day), ok = 0, bad = [], made = [];
  [1, 2, 3, 4, 6].forEach(function (ch) {
    try { var g = camGrab_(tk.token, serial, ch); if (g.error) { bad.push(ch); return; } made.push({ ch: ch, id: dayF.createFile(g.blob.setName(hm + '_ch' + ch + '.jpg')).getId() }); ok++; } catch (e) { bad.push(ch); }
  });
  var small = 0;
  try { small = camSmallAll_(dayF, hm, made); } catch (eS) {}   // النسخ الصغيرة: لو فشلت السحب يكمّل عادي
  PropertiesService.getScriptProperties().setProperty('CAM_SNAP_LAST', day + ' ' + hm + ' — الأصلية ' + ok + '/5 + الصغيرة ' + small + '/' + ok + (bad.length ? ' (فشل: ' + bad.join(',') + ')' : ''));
  var snapRes = { ok: ok > 0, saved: ok, small: small, failed: bad, day: day, time: hm.slice(0, 2) + ':' + hm.slice(2), error: ok > 0 ? '' : 'مفيش لقطة اتسحبت' };
  // مسح أي فولدر يوم أقدم من 30 يوم (≈ 1.2 جيجا) — الصغيرة جوه نفس الفولدر فبتتمسح معاها
  try {
    var lim = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Africa/Cairo', 'yyyy-MM-dd'), fs = root.getFolders();
    while (fs.hasNext()) { var f = fs.next(); if (/^\d{4}-\d{2}-\d{2}$/.test(f.getName()) && f.getName() < lim) f.setTrashed(true); }
  } catch (e2) {}
  return snapRes;
}
/* نسخة صغيرة (عرض 640، أقل من ~60KB) جنب كل لقطة: HHmm_chN_s.jpg — من thumbnail الدرايف نفسه
   (Apps Script مفيهوش مكتبة صور). أدوات الشات بتقطع الملفات الكبيرة، فالصغيرة بتنزل كاملة. */
function camSmallAll_(dayF, hm, made) {
  if (!made.length) return 0;
  var auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, pending = made.slice(), done = 0;
  for (var attempt = 0; attempt < 3 && pending.length; attempt++) {
    Utilities.sleep(2000);   // الدرايف محتاج ثواني يعمل الـ thumbnail للملف الجديد
    pending = pending.filter(function (m) {
      try {
        var meta = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + m.id + '?fields=thumbnailLink', { headers: auth, muteHttpExceptions: true });
        if (meta.getResponseCode() !== 200) return true;
        var link = (JSON.parse(meta.getContentText()) || {}).thumbnailLink;
        if (!link) return true;
        link = /=s\d+$/.test(link) ? link.replace(/=s\d+$/, '=s640') : link + '=s640';
        var r = UrlFetchApp.fetch(link, { headers: auth, muteHttpExceptions: true });
        if (r.getResponseCode() !== 200 || !/^image\//.test(String(r.getHeaders()['Content-Type'] || r.getHeaders()['content-type'] || ''))) return true;
        dayF.createFile(r.getBlob().setName(hm + '_ch' + m.ch + '_s.jpg').setContentType('image/jpeg'));
        done++; return false;
      } catch (e) { return true; }
    });
  }
  return done;
}
/* تشغيل السحب التلقائي كل 10 دقايق (بيشيل أي تريجر قديم للكاميرات الأول) */
function camAutoOn() {
  try {
    ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'camAutoSnap') ScriptApp.deleteTrigger(t); });
    ScriptApp.newTrigger('camAutoSnap').timeBased().everyMinutes(10).create();
    return { ok: true, message: 'السحب التلقائي شغال كل 10 دقايق (8 الصبح → 1 بالليل)' };
  } catch (e) { return { ok: false, error: 'مقدرتش أشغّله: ' + String(e.message || e).slice(0, 160) }; }
}

// Manual, PIN-protected capability probe for entrance 4 or counter 3 only.
// API keys and SDK stream tokens never leave Script Properties / server memory.
// References: Hikvision TPP HC-Integration; SYSCOM-Labs/API-DOCS
// HIKVISION/HikConnect-Team/llms-full.txt sections 2.12 and 3.2.
// Getting an address is NOT proof of decodable video or of AI accuracy.
function camVideoCode_(r) {
  var code = String(r && r.json && r.json.errorCode || '');
  return /^[a-zA-Z0-9_-]{1,40}$/.test(code) ? code : '';
}
function camVideoFail_(stage, message, r, channel) {
  // Never return upstream messages, request bodies, URLs or caught exceptions.
  var out = { ok: false, stage: stage, error: message, channel: channel || 4 };
  if (r && Number(r.code)) out.http = Number(r.code);
  var code = camVideoCode_(r); if (code) out.providerCode = code;
  return out;
}
function camVideoCamera_(token, serial, targetChannel) {
  // Use the exact recorder + channel mapping; never guess a resource ID or use
  // the first camera returned (a different device may belong to the account).
  for (var page = 1; page <= 10; page++) {
    var r = camPost_('/api/hccgw/resource/v1/areas/cameras/get', {
      pageIndex: page, pageSize: 100, filter: { deviceSerialNo: serial }
    }, token);
    if (!camOk_(r)) return { response: r };
    var data = r.json.data, list = data.camera || data.cameraList || [];
    if (!Array.isArray(list)) return {};
    for (var i = 0; i < list.length; i++) {
      var c = list[i], dev = c.device || {}, info = dev.devInfo || {}, channel = dev.channelInfo || {};
      var sn = String(info.serialNo || c.deviceSerial || c.deviceSerialNo || '');
      var no = Number(channel.no || c.cameraNo || c.channelNo || c.channelID);
      if (sn === serial && no === targetChannel && c.id) return { id: String(c.id) };
    }
    var total = Number(data.totalCount || data.total || 0);
    if (!list.length || (total > 0 ? page * 100 >= total : list.length < 100)) break;
  }
  return {};
}
function camVideoAddress_(token, serial, camera, protocol) {
  return camPost_('/api/hccgw/video/v1/live/address/get', {
    deviceSerial: serial, resourceId: camera, type: '1',
    protocol: protocol, quality: '2', expireTime: 60
  }, token);
}
function camVideoUrl_(r) {
  if (!camOk_(r)) return '';
  var d = r.json.data;
  return String(d.playUrl || d.url || '');
}
function camVideoTest(request) {
  var rawChannel = request && request.channel;
  var channel = rawChannel === undefined ? 4 : Number(rawChannel);
  if ((typeof rawChannel !== 'undefined' && typeof rawChannel !== 'string' && typeof rawChannel !== 'number') ||
      (channel !== 3 && channel !== 4))
    return camVideoFail_('channel', 'الاختبار متاح للمدخل 4 والكاشير 3 بس');
  var name = channel === 3 ? 'الكاشير 3' : 'المدخل 4';
  var stage = 'auth';
  try {
    var tk = camToken_();
    if (tk.error || !tk.token) return camVideoFail_(stage, 'تعذر الدخول لخدمة الكاميرات؛ راجع حالة الربط', null, channel);
    var serial = PropertiesService.getScriptProperties().getProperty('CAM_DEVICE_SERIAL') || 'E10261949';
    stage = 'camera';
    var camera = camVideoCamera_(tk.token, serial, channel);
    if (!camera.id) return camVideoFail_(stage, 'كاميرا ' + name + ' مش ظاهرة في قائمة الفيديو؛ راجع صلاحية الكاميرا على حساب Hikvision', camera.response, channel);
    stage = 'hls';
    var hls = camVideoAddress_(tk.token, serial, camera.id, 2), url = camVideoUrl_(hls);
    if (/^https:\/\/[^\s<>"']+$/i.test(url)) {
      // The short-lived signed playback URL is returned ONLY to the owner via
      // authenticated POST, never persisted, logged, cached or shared.
      return { ok: true, stage: 'address', channel: channel, mode: 'hls', url: url,
        seconds: 60, quality: 'fluent', message: 'عنوان البث الخفيف متاح؛ التشغيل الفعلي لسه محتاج اختبار' };
    }
    stage = 'ezopen';
    var ez = camVideoAddress_(tk.token, serial, camera.id, 1), ezUrl = camVideoUrl_(ez);
    if (/^ezopen:\/\//i.test(ezUrl)) {
      return { ok: true, stage: 'sdk_required', channel: channel, mode: 'ezopen',
        message: 'عنوان الفيديو الخاص بـ Hikvision متاح، لكن العرض والتحليل محتاجين مشغل Hikvision؛ مفيش فيديو اتشغّل في الاختبار ده',
        hlsCode: camVideoCode_(hls) };
    }
    return camVideoFail_(stage, 'مقدرناش نحصل على عنوان فيديو قابل للاختبار؛ ده مش دليل إن الجهاز مابيدعمش الفيديو', ez, channel);
  } catch (e) {
    return camVideoFail_(stage, 'تعذر إكمال اختبار الفيديو؛ جرّب تاني أو راجع ربط Hikvision', null, channel);
  }
}

// One manual sample, bounded to 20-30 media seconds / 8 MiB / 45s polling.
// Archive contains local media names ONLY: never provider URLs, tokens or keys.
// HLS format: RFC 8216. Encrypted/ranged/discontinuous streams fail closed.
function camRecError_(code) { var e = new Error('camera sample'); e.camCode = code; throw e; }
function camRecUrl_(base, relative) {
  var m = /^(https:\/\/([a-z0-9.-]+)(?::([0-9]{1,5}))?)(\/[^?#]*)?(\?[^#]*)?$/i.exec(base);
  if (!m || (m[3] && (Number(m[3]) < 1 || Number(m[3]) > 65535))) camRecError_('url_base');
  var host = m[2].toLowerCase();
  if (!host.includes('.') || /(^|\.)(localhost|local|internal)$/.test(host)) camRecError_('url_host');
  if (/^[\d.]+$/.test(host)) {
    var ip = host.split('.').map(Number);
    if (ip.length !== 4 || ip.some(function(n) { return n < 0 || n > 255; }) ||
        ip[0] === 0 || ip[0] === 10 || ip[0] === 127 || ip[0] >= 224 ||
        (ip[0] === 169 && ip[1] === 254) || (ip[0] === 172 && ip[1] >= 16 && ip[1] <= 31) ||
        (ip[0] === 192 && ip[1] === 168) || (ip[0] === 100 && ip[1] >= 64 && ip[1] <= 127) ||
        (ip[0] === 198 && (ip[1] === 18 || ip[1] === 19))) camRecError_('url_host');
  }
  var origin = m[1], value = String(relative || '').trim();
  if (!value || /[\s\\<>"'#]/.test(value)) camRecError_('url');
  if (/^https:\/\//i.test(value)) {
    if (value.slice(0, origin.length).toLowerCase() !== origin.toLowerCase() || !/^[/?]/.test(value.slice(origin.length))) camRecError_('origin');
    return value;
  }
  if (/^[a-z][a-z0-9+.-]*:|^\/\//i.test(value)) camRecError_('origin');
  if (value[0] === '?') return origin + (m[4] || '/') + value;
  var path = value[0] === '/' ? value : (m[4] || '/').replace(/[^/]*$/, '') + value;
  var parts = path.split('?'), normalized = [];
  parts[0].split('/').forEach(function(p) { if (p === '..') normalized.pop(); else if (p && p !== '.') normalized.push(p); });
  return origin + '/' + normalized.join('/') + (parts.length > 1 ? '?' + parts.slice(1).join('?') : '');
}
function camRecResolve_(base, value) {
  value = String(value || '').trim();
  if (value.slice(0,2) === '//') value = 'https:' + value;
  // Only provider playlists/redirects supply these addresses; never caller input.
  return /^https:\/\//i.test(value) ? camRecUrl_(value, value) : camRecUrl_(base, value);
}
function camRecFetch_(url, text) {
  for (var redirects = 0; redirects < 3; redirects++) {
    var r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: false });
    var code = r.getResponseCode();
    if ([301,302,303,307,308].indexOf(code) !== -1) {
      var headers = r.getHeaders(), next = headers.Location || headers.location;
      if (!next) camRecError_('redirect');
      // Provider-directed CDN redirect: revalidate public HTTPS destination.
      // No API auth header or original query is forwarded to a new origin.
      url = camRecResolve_(url, next);
      continue;
    }
    if (code !== 200) camRecError_('http_' + code);
    if (text) { var s = r.getContentText(); if (s.length > 150000) camRecError_('playlist_size'); return { text: s, url: url }; }
    return r.getBlob();
  }
  camRecError_('redirect_limit');
}
function camRecParse_(text) {
  if (!/^\s*#EXTM3U/.test(text)) camRecError_('playlist');
  if (/#EXT-X-(BYTERANGE|DISCONTINUITY|GAP|I-FRAMES-ONLY|SESSION-KEY)/.test(text)) camRecError_('format');
  var lines = text.trim().split(/\r?\n/), result = { segments: [], variants: [], map: '', sequence: 0 }, duration = null, variant = null;
  lines.forEach(function(raw) {
    var line = raw.trim(), m;
    if (!line) return;
    if (/^#EXT-X-KEY:/.test(line) && !/^#EXT-X-KEY:METHOD=NONE\s*$/.test(line)) camRecError_('encrypted');
    if ((m = /^#EXT-X-MAP:URI="([^"]+)"\s*$/.exec(line))) { if (result.map && result.map !== m[1]) camRecError_('format'); result.map = m[1]; }
    else if (/^#EXT-X-MAP:/.test(line)) camRecError_('format');
    if ((m = /^#EXT-X-MEDIA-SEQUENCE:(\d+)$/.exec(line))) result.sequence = Number(m[1]);
    if ((m = /^#EXTINF:([\d.]+)/.exec(line))) { duration = Number(m[1]); if (!(duration > 0 && duration <= 10)) camRecError_('duration'); }
    if (/^#EXT-X-STREAM-INF:/.test(line)) { m = /(?:[:,])BANDWIDTH=(\d+)/.exec(line); variant = m ? Number(m[1]) : Infinity; }
    if (line[0] !== '#') {
      if (variant !== null) { result.variants.push({ uri: line, bandwidth: variant }); variant = null; }
      else if (duration !== null) { result.segments.push({ uri: line, seconds: duration, sequence: result.sequence + result.segments.length }); duration = null; }
      else camRecError_('format');
    }
  });
  return result;
}
function camRecFolder_() {
  var P = PropertiesService.getScriptProperties(), id = P.getProperty('CAM_SAMPLE_FOLDER');
  var folder = id ? DriveApp.getFolderById(id) : DriveApp.createFolder('عينات فيديو الكاميرات — خاص');
  // Separate root folder, never inherit sharing from snapshot/report folders.
  if (folder.getSharingAccess() !== DriveApp.Access.PRIVATE || folder.getEditors().length || folder.getViewers().length) camRecError_('privacy');
  if (!id) P.setProperty('CAM_SAMPLE_FOLDER', folder.getId());
  return folder;
}
function camRecLease_() {
  // Only hold the owner lock while updating the recording lease, not during video IO.
  // Web app executes as owner; owner-editor pilot uses the same owner lock.
  var lock = LockService.getUserLock();
  if (!lock.tryLock(8000)) return '';
  try {
    var P = PropertiesService.getScriptProperties(), until = Number(P.getProperty('CAM_RECORD_LEASE_UNTIL') || 0);
    if (until > Date.now()) return '';
    var id = Utilities.getUuid();
    P.setProperty('CAM_RECORD_LEASE_ID', id);
    P.setProperty('CAM_RECORD_LEASE_UNTIL', String(Date.now() + 360000));
    return id;
  } finally { lock.releaseLock(); }
}
function camRecRelease_(id) {
  var lock = LockService.getUserLock();
  if (!lock.tryLock(8000)) return; // Lease expires even after an execution timeout.
  try {
    var P = PropertiesService.getScriptProperties();
    if (P.getProperty('CAM_RECORD_LEASE_ID') === id) {
      P.deleteProperty('CAM_RECORD_LEASE_UNTIL'); P.deleteProperty('CAM_RECORD_LEASE_ID');
    }
  } finally { lock.releaseLock(); }
}
function camRecordSample(request) {
  var channel = request && request.channel;
  if (channel !== 3 && channel !== 4) return { ok: false, stage: 'channel', error: 'اختار المدخل 4 أو الكاشير 3' };
  var lease = '', stage = 'lock';
  try {
    lease = camRecLease_();
    if (!lease) return { ok: false, stage: 'busy', error: 'في تسجيل أو عملية تانية شغالة؛ استنى وجرّب تاني' };
    stage = 'privacy'; var folder = camRecFolder_();
    stage = 'address'; var live = camVideoTest({ channel: channel });
    if (!live.ok || live.mode !== 'hls') return { ok: false, stage: 'address', error: 'عنوان HLS مش متاح للتسجيل دلوقتي' };
    var url = camRecUrl_(live.url, live.url), start = Date.now(), deadline = start + 45000;
    stage = 'playlist'; var loaded = camRecFetch_(url, true); url = loaded.url; var list = camRecParse_(loaded.text);
    if (list.variants.length) {
      list.variants.sort(function(a,b) { return a.bandwidth - b.bandwidth; });
      url = camRecResolve_(url, list.variants[0].uri);
      loaded = camRecFetch_(url, true); url = loaded.url; list = camRecParse_(loaded.text);
    }
    if (!list.segments.length || list.variants.length) camRecError_('playlist');
    var blobs = [], local = [], total = 0, bytes = 0, next = list.segments[list.segments.length - 1].sequence, init = '';
    function add(blob, name) {
      var size = blob.getBytes().length;
      if (!size || bytes + size > 8 * 1024 * 1024) camRecError_('size');
      bytes += size; blobs.push(blob.setName(name));
    }
    stage = 'media';
    if (list.map) { init = camRecResolve_(url, list.map); add(camRecFetch_(init, false), 'init.mp4'); }
    for (var poll = 0; poll < 24 && Date.now() < deadline && total < 20; poll++) {
      if (init !== (list.map ? camRecResolve_(url, list.map) : '')) camRecError_('format');
      for (var i = 0; i < list.segments.length && total < 20; i++) {
        var seg = list.segments[i]; if (seg.sequence < next) continue;
        if (seg.sequence !== next) camRecError_('gap');
        if (Date.now() >= deadline) break;
        var name = 'segment_' + ('000' + local.length).slice(-3) + (init ? '.m4s' : '.ts');
        var blob = camRecFetch_(camRecResolve_(url, seg.uri), false), b = blob.getBytes();
        if (!init && ((b[0] & 255) !== 0x47 || b.length < 188)) camRecError_('container');
        add(blob, name); local.push({ name: name, seconds: seg.seconds }); total += seg.seconds; next++;
      }
      if (total >= 20) break;
      Utilities.sleep(2000);
      loaded = camRecFetch_(url, true); url = loaded.url; list = camRecParse_(loaded.text);
    }
    if (total < 20) camRecError_('short');
    stage = 'save';
    var playlist = '#EXTM3U\n#EXT-X-VERSION:' + (init ? 7 : 3) + '\n#EXT-X-TARGETDURATION:10\n#EXT-X-MEDIA-SEQUENCE:0\n#EXT-X-PLAYLIST-TYPE:VOD\n' +
      (init ? '#EXT-X-MAP:URI="init.mp4"\n' : '') + local.map(function(s) { return '#EXTINF:' + s.seconds + ',\n' + s.name; }).join('\n') + '\n#EXT-X-ENDLIST\n';
    var stamp = Utilities.formatDate(new Date(start), 'Africa/Cairo', 'yyyy-MM-dd_HHmmss');
    var meta = { v: 1, channel: channel, requestedAt: new Date(start).toISOString(), savedAt: new Date().toISOString(),
      mediaSeconds: total, mediaBytes: bytes, segments: local.length, quality: 'fluent',
      note: 'Manual short sample; timestamps are server collection times, not verified camera event times. Decode and review before analysis.' };
    blobs.push(Utilities.newBlob(playlist, 'application/vnd.apple.mpegurl', 'sample.m3u8'));
    blobs.push(Utilities.newBlob(JSON.stringify(meta), 'application/json', 'metadata.json'));
    var file = folder.createFile(Utilities.zip(blobs, 'sample_' + stamp + '_ch' + channel + '.zip'));
    if (file.getSharingAccess() !== DriveApp.Access.PRIVATE || file.getEditors().length || file.getViewers().length) { file.setTrashed(true); camRecError_('privacy'); }
    return { ok: true, stage: 'saved', channel: channel, id: file.getId(), seconds: total, bytes: file.getSize(),
      message: 'اتحفظت عينة فيديو خاصة؛ لسه محتاجة فك وتجربة تشغيل ومراجعة' };
  } catch (e) {
    return { ok: false, stage: stage, code: /^[a-z0-9_]+$/.test(e.camCode || '') ? e.camCode : 'failed', channel: channel,
      error: 'التسجيل ماكملش؛ مفيش عينة اتأكدت. إعدادات الكاميرا والتشفير ماتغيرتش' };
  } finally { if (lease) camRecRelease_(lease); }
}
// Owner editor-only manual pilot. No trigger is installed, no PIN is logged.
function camRecordPilot() {
  [4, 3].forEach(function(channel) { console.log(JSON.stringify(camRecordSample({ channel: channel }))); });
}

// ==== MODULE 67_cam_reports — تقارير الكاميرات (Claude بيكتب ملف JSON صغير، واللوحة بترسم الأسهم على اللقطة الأصلية) ====
// المكان: «كاميرات الصيدلية» / «تقارير» / report_yyyy-MM-dd_HHmm.json
function camReportsFolder_() {
  var root = camRootFolder_(), it = root.getFoldersByName('تقارير');
  return it.hasNext() ? it.next() : root.createFolder('تقارير');
}
function camReports() {
  var c = CacheService.getScriptCache(), hit = c.get('cam_reports_v1');
  if (hit) return JSON.parse(hit);
  var files = camReportsFolder_().getFiles(), list = [];
  while (files.hasNext()) {
    var f = files.next(); if (!/^report_.*\.json$/.test(f.getName())) continue;
    list.push({ f: f, n: f.getName() });
  }
  list.sort(function(a, b){ return a.n < b.n ? 1 : -1; });
  var out = [];
  list.slice(0, 40).forEach(function(x){
    try { var r = JSON.parse(x.f.getBlob().getDataAsString('UTF-8')); r.id = x.f.getId(); out.push(r); } catch (e) {}
  });
  var res = { ok: true, reports: out, total: list.length };
  try { c.put('cam_reports_v1', JSON.stringify(res), 300); } catch (e) {}
  return res;
}
// صورة لقطة واحدة (بس من جوه فولدر الكاميرات — مفيش أي ملف تاني من الدرايف يطلع)
function camFrame(id) {
  try {
    var f = DriveApp.getFileById(String(id || '')), root = camRootFolder_().getId(), ok = false;
    var ps = f.getParents();
    while (ps.hasNext()) {
      var p = ps.next(); if (p.getId() === root) { ok = true; break; }
      var gp = p.getParents(); while (gp.hasNext()) if (gp.next().getId() === root) { ok = true; break; }
      if (ok) break;
    }
    if (!ok || !/^image\//.test(f.getMimeType())) return { ok: false, error: 'الملف ده مش من الكاميرات' };
    return { ok: true, mime: f.getMimeType(), b64: Utilities.base64Encode(f.getBlob().getBytes()) };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
// كل لقطات التقرير في طلب واحد (أسرع بكتير من 5 طلبات ورا بعض)
function camFrames(ids) {
  var out = {};
  String(ids || '').split(',').slice(0, 8).forEach(function(id){ id = id.trim(); if (id) out[id] = camFrame(id); });
  return { ok: true, frames: out };
}

// ==== MODULE 68_balance — الميزانية: اللي ليك واللي عليك (أرقام نظام البيع + أرقام بتدخلها إنت) ====
/* الأرقام التلقائية بتيجي من تقرير النظام اليومي (Daily_Mini_Statics) — نفس الملف اللي بتقراه باقي اللوحة:
     ليك:  صافي الدين (ديون العملاء بعد طرح أي رصيد دائن) + المخزون بالتكلفة
     عليك: «مطالبة اليوم» لكل شركة + عمولات المندوبين
   والأرقام اللي النظام مايعرفهاش (كاش، بنك، مرتبات، أي حاجة تانية) بتدخلها إنت ومتخزنة في Script Properties. */
var BS_KEYS_ = ['cash', 'bank', 'salaries', 'other_assets', 'other_liabs', 'past_invested', 'avg_daily_sales'];
function bsNum_(v) {
  var s = String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(c); }).replace(/[,\s]/g, '');
  var n = parseFloat(s);
  return isFinite(n) ? n : null;
}
function bsRead_(k) {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty(k) || 'null'); } catch (e) { return null; }
}
function getBalanceSheet() {
  try {
    var data = SpreadsheetApp.openById(DAILY_STATS_SHEET_ID).getSheets()[0].getDataRange().getValues();
    var map = {}, claims = [];
    data.forEach(function (r) {
      if (!r[0]) return;
      var k = String(r[0]).trim(); map[k] = r[1];
      var m = /^مطالبة اليوم\s+(.+)$/.exec(k);
      if (m) { var a = Math.round(parseFloat(r[1]) || 0); if (a > 0) claims.push({ name: m[1].trim(), amount: a }); }
    });
    claims.sort(function (a, b) { return b.amount - a.amount; });
    var n = function (k) { return parseFloat(map[k]) || 0; };
    var receivable = Math.round(n('كل الدين')), netDebt = Math.round(n('صافي الدين'));
    var gap = receivable - netDebt;   // فرق «كل الدين» و«صافي الدين» — النظام هو اللي بيحدد سببه
    var invCost = Math.round(n('اجمالى المخزون تكلفة')), invRetail = Math.round(n('اجمالى المخزون جمهور'));
    var incoming = Math.round(n('تكلفة الطلبيات تحت الاستلام'));
    var claimsTotal = claims.reduce(function (s, c) { return s + c.amount; }, 0);

    var inp = bsRead_('BS_INPUT') || {};
    var v = function (k) { return (inp[k] === undefined || inp[k] === null) ? null : inp[k]; };
    var missing = [];
    if (v('cash') === null) missing.push('الكاش');
    if (v('bank') === null) missing.push('البنك');
    if (v('salaries') === null) missing.push('المرتبات');

    var assets = [
      { k: 'receivable', label: 'ديون العملاء (صافي)', amount: netDebt, sub: 'كل الدين ' + receivable + (gap ? ' — النظام طارح منه ' + gap : '') },
      { k: 'inventory', label: 'المخزون بالتكلفة', amount: invCost, sub: 'بسعر الجمهور ' + invRetail },
      { k: 'cash', label: 'الكاش (خزنة + درج)', amount: v('cash'), manual: true },
      { k: 'bank', label: 'البنك / الكروت', amount: v('bank'), manual: true },
      { k: 'other_assets', label: 'أصول تانية', amount: v('other_assets'), manual: true, optional: true }
    ];
    var liabs = [
      { k: 'claims', label: 'مطالبات الشركات', amount: claimsTotal, sub: claims.slice(0, 3).map(function (c) { return c.name + ' ' + c.amount; }).join(' · ') },
      { k: 'salaries', label: 'مرتبات مستحقة', amount: v('salaries'), manual: true },
      { k: 'other_liabs', label: 'التزامات تانية', amount: v('other_liabs'), manual: true, optional: true }
    ];
    var sum = function (l) { return l.reduce(function (s, x) { return s + (x.amount || 0); }, 0); };
    var aT = Math.round(sum(assets)), lT = Math.round(sum(liabs)), net = aT - lT;
    var base = bsRead_('BS_BASE');
    return {
      ok: true, as_of: String(map['الوقت'] || ''), assets: assets, liabs: liabs,
      assets_total: aT, liabs_total: lT, net: net, missing: missing,
      claims: claims, incoming_cost: incoming, debt_gross: receivable, debt_net: netDebt, debt_gap: gap,
      inputs: { cash: v('cash'), bank: v('bank'), salaries: v('salaries'), other_assets: v('other_assets'), other_liabs: v('other_liabs'), past_invested: v('past_invested'), avg_daily_sales: v('avg_daily_sales'), at: inp.at || '' },
      base: base || null, delta: base ? net - base.net : null
    };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
/* الأرقام اللي بتدخلها إنت. حقل فاضي = يتمسح. */
function setBalanceInputs(p) {
  try {
    p = p || {};
    var cur = bsRead_('BS_INPUT') || {};
    for (var i = 0; i < BS_KEYS_.length; i++) {
      var k = BS_KEYS_[i];
      if (p[k] === undefined) continue;
      if (String(p[k]).trim() === '') { delete cur[k]; continue; }
      var x = bsNum_(p[k]);
      if (x === null) return { ok: false, error: 'رقم غلط في ' + k };
      cur[k] = x;
    }
    cur.at = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
    PropertiesService.getScriptProperties().setProperty('BS_INPUT', JSON.stringify(cur));
    return getBalanceSheet();
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}
/* بيحفظ الميزانية الحالية كنقطة بداية (مثلًا أول الشهر) عشان تتقارن بيها */
function setBalanceBase(p) {
  try {
    var b = getBalanceSheet(); if (!b.ok) return b;
    var label = String((p && p.label) || '').trim().slice(0, 40) || 'بداية الفترة';
    PropertiesService.getScriptProperties().setProperty('BS_BASE', JSON.stringify({
      label: label, date: Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd'),
      assets: b.assets_total, liabs: b.liabs_total, net: b.net, missing: b.missing
    }));
    return getBalanceSheet();
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}

// ==== MODULE 69_closing — التقفيل يوم بيومه ووسائل الدفع (من ملفات نظام البيع الخام) ====
/* كل فاتورة في ملف المبيعات فيها وسيلة الدفع (cashway1/cashway2) والمبلغ (paid1/paid2):
     1 = كاش · 2 = آجل (دين) · 3 = كارت بنكي
   اتأكدنا إنها بتطابق تقفيل النظام بالمليم (31 أكتوبر: كاش 5225.96 · آجل 1362.54 · كارت 1087.05).
   المرتجعات بتتخصم من الكاش زي النظام، وتحصيل الديون من ملف الديون. */
var CLOSE_PDF_FOLDER_ = '19EZWuzPtOIyr-9mpEKTKiKqeIylZ5a3v';   // PDF التقفيل اليومي اللي النظام بيرفعه على الدرايف

function closingDay_(dateStr) {
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var ck = 'close3_' + dateStr, cache = CacheService.getScriptCache();
  var folder = DriveApp.getFolderById(SALES_FOLDER);
  var files = {}, versions = [];
  ['sales', 'Returnsales', 'debits'].forEach(function (prefix) {
    var name = prefix + dateStr + '.txt', it = folder.getFilesByName(name), list = [];
    while (it.hasNext()) list.push(it.next());
    list.sort(function (a, b) { return b.getLastUpdated().getTime() - a.getLastUpdated().getTime(); });
    files[name] = list[0] || null;
    if (list[0]) versions.push(list[0].getId() + ':' + list[0].getLastUpdated().getTime() + ':' + list[0].getSize());
  });
  var sourceVersion = versions.join('|');
  if (dateStr < today) { var c = cache.get(ck); if (c) { var saved = JSON.parse(c); if (saved.sourceVersion === sourceVersion) return saved; } }
  var read = function (name) { return files[name] ? files[name].getBlob().getDataAsString('UTF-8') : ''; };
  var sales = read('sales' + dateStr + '.txt') + '\n' + read('Returnsales' + dateStr + '.txt');
  var debits = read('debits' + dateStr + '.txt');
  var by = {}, ret = 0, retN = 0, inv = 0, collected = 0, seen = {};
  var re = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
  while ((m = re.exec(sales)) !== null) {
    var tuples = extractTuples('(' + m[1] + ')');
    for (var t = 0; t < tuples.length; t++) {
      var v; try { v = parseValues(tuples[t]); } catch (e) { continue; }
      if (!v || v.length < 56) continue;
      var type = String(v[2]).trim(); if (type !== 'sale' && type !== 'return') continue;
      var key = v[1] + '_' + type; if (seen[key]) continue; seen[key] = 1;
      if (type === 'return') { ret += invoicePaid_(v[35], v[37], v[39]); retN++; continue; }
      inv++;
      var p1 = parseFloat(v[37]) || 0, p2 = parseFloat(v[39]) || 0;
      var w1 = String(v[36]).trim() || '1', w2 = String(v[38]).trim() || '1';
      if (p1) by[w1] = (by[w1] || 0) + p1;
      if (p2) by[w2] = (by[w2] || 0) + p2;
    }
  }
  var cp = /([^\n(]{2,40})\s*\(([0-9+]{2,})\)\s*[\r\n]+\s*إجمالى الديون قبل\s*(-?[\d.]+)\s*[\r\n]+\s*إجمالى الديون بعد\s*(-?[\d.]+)/g, q;
  while ((q = cp.exec(debits)) !== null) {
    var before = parseFloat(q[3]) || 0, after = parseFloat(q[4]) || 0;
    if (before > after) collected += before - after;
  }
  var r2 = function (x) { return Math.round(x * 100) / 100; };
  var cash = by['1'] || 0, credit = by['2'] || 0, card = by['3'] || 0, other = {};
  Object.keys(by).forEach(function (k) { if (k !== '1' && k !== '2' && k !== '3') other[k] = r2(by[k]); });
  var otherSum = Object.keys(other).reduce(function (s, k) { return s + other[k]; }, 0);
  var gross = cash + credit + card + otherSum, cashNet = cash - ret;
  var out = {
    date: dateStr, has: inv > 0 || retN > 0, invoices: inv, returns_n: retN,
    cash: r2(cash), credit: r2(credit), card: r2(card), other: other, gross: r2(gross),
    ret: r2(ret), net: r2(gross - ret), cash_net: r2(cashNet), raw_collections: r2(collected),
    collected: null, expected_cash: null, expected_drawer_total: null,
    closing_schema: 'closing-review-v2', sourceVersion: sourceVersion // انخفاض الدين لا يحدد وسيلة السداد
  };
  if (dateStr < today) try { cache.put(ck, JSON.stringify(out), 21600); } catch (e2) {}
  return out;
}

/* ملف الإغلاق وحده يحدد تحصيل الكاش والدرج والعهدة؛ نحافظ على الفواتير للمطابقة. */
function closingApplyPdf_(x, pdf) {
  if (x.raw_collections === undefined) x.raw_collections = x.collected;
  x.collected = null; x.expected_cash = null; x.expected_drawer_total = null;
  x.custody = null; x.collection_source = 'unavailable'; x.closing_schema = 'closing-review-v2';
  var R = pdf && pdf.daily && pdf.daily.rows;
  var number = function (row) { return row && typeof row.sys === 'number' && isFinite(row.sys) ? row.sys : null; };
  if (!R) return x;
  x.collected = number(R.collected_cash);
  if (x.collected !== null) x.collection_source = 'closing_pdf';
  x.expected_drawer_total = number(R.drawer); x.custody = number(R.custody);
  if (x.expected_drawer_total !== null && x.custody !== null)
    x.expected_cash = Math.round((x.expected_drawer_total - x.custody) * 100) / 100;
  return x;
}

function getClosingDays(p) {
  try {
    var tz = 'Africa/Cairo', now = new Date(), list = [], dates = [];
    var MAXD = 14;                                   // أقصى عدد أيام في النداء الواحد (اللوحة بتقسّم الفترات الطويلة)
    if (p && (p.range || (p.from && p.to))) {
      var R = resolveRange_(p), re = /^\d{4}-\d{2}-\d{2}$/;
      if (!re.test(R.from) || !re.test(R.to) || R.from > R.to) return { ok: false, error: 'التاريخ غلط' };
      for (var d = new Date(R.to + 'T12:00:00Z'); dates.length < MAXD; d.setUTCDate(d.getUTCDate() - 1)) {
        var ds = d.toISOString().slice(0, 10);
        if (ds < R.from) break;
        dates.push(ds);
      }
    } else {
      var days = Math.max(1, Math.min(parseInt((p && p.days) || 7, 10) || 7, 21));
      for (var i = 0; i < days; i++) dates.push(Utilities.formatDate(new Date(now.getTime() - i * 86400000), tz, 'yyyy-MM-dd'));
    }
    if (!dates.length) return { ok: true, days: [], totals: {}, from: '', to: '' };
    var oldest = dates[dates.length - 1], pdf = {};
    try {
      var fit = DriveApp.getFolderById(CLOSE_PDF_FOLDER_).searchFiles("title contains 'dailyclose_' and modifiedDate > '" +
        Utilities.formatDate(new Date(new Date(oldest + 'T12:00:00Z').getTime() - 3 * 86400000), tz, 'yyyy-MM-dd') + "'");
      while (fit.hasNext()) {
        var f = fit.next(), mm = /dailyclose_(\d{4}-\d{2}-\d{2})_/.exec(f.getName());
        if (mm) pdf[mm[1]] = f.getUrl();
      }
    } catch (eP) {}
    dates.forEach(function (d) {
      var cp = closingPdfRead_(d);
      var x = closingDay_(d); if (!x.has && !cp.daily) return;
      closingApplyPdf_(x, cp);
      x.pdf = (cp.daily && cp.daily.url) || pdf[d] || '';
      x.close = cp.daily ? { rows: cp.daily.rows, closed_at: cp.daily.closed_at, shifts: cp.shifts } : null;
      x.checks = closingChecks_(x, cp);
      list.push(x);
    });
    var tot = { cash: 0, credit: 0, card: 0, ret: 0, collected: 0, gross: 0 };
    list.forEach(function (x) { Object.keys(tot).forEach(function (k) { tot[k] += x[k] || 0; }); });
    Object.keys(tot).forEach(function (k) { tot[k] = Math.round(tot[k] * 100) / 100; });
    return { ok: true, days: list, totals: tot, from: oldest, to: dates[0] };
  } catch (e) { return { ok: false, error: String(e.message || e) }; }
}


// ==== MODULE 69_closing_pdf — قراءة PDF تقفيل النظام (جداول النظام / المستخدم / الفارق) من غير OCR ====
/* ملفات التقفيل بيعملها نظام البيع (dompdf): النص جواها عادي مش صورة، كل خلية = BT x y Td ... [(نص)] TJ ET
   والحروف بتتكتب كل حرف في بايتين (Unicode) وبترتيب بصري معكوس — فبنفك الضغط (inflate)، وبنقرا الخلايا
   بإحداثياتها، وبنربط كل صف باسمه العربي. */
function pdfInflate_(src) {
  var pos = 2, bitBuf = 0, bitCnt = 0, out = [];
  var LB = [3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258];
  var LE = [0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0];
  var DB = [1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,1025,1537,2049,3073,4097,6145,8193,12289,16385,24577];
  var DE = [0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13];
  function bits(n) {
    while (bitCnt < n) { if (pos >= src.length) throw new Error('inflate: انتهى'); bitBuf |= (src[pos++] & 255) << bitCnt; bitCnt += 8; }
    var v = bitBuf & ((1 << n) - 1); bitBuf >>>= n; bitCnt -= n; return v;
  }
  function build(lens) {            // جدول هوفمان (canonical)
    var count = [], offs = [], syms = [], i;
    for (i = 0; i < 16; i++) count[i] = 0;
    for (i = 0; i < lens.length; i++) count[lens[i]]++;
    count[0] = 0; offs[1] = 0;
    for (i = 1; i < 15; i++) offs[i + 1] = offs[i] + count[i];
    for (i = 0; i < lens.length; i++) if (lens[i]) syms[offs[lens[i]]++] = i;
    return { count: count, syms: syms };
  }
  function decode(h) {
    var code = 0, first = 0, index = 0;
    for (var len = 1; len < 16; len++) {
      code |= bits(1);
      var c = h.count[len];
      if (code - c < first) return h.syms[index + (code - first)];
      index += c; first += c; first <<= 1; code <<= 1;
    }
    throw new Error('inflate: كود غلط');
  }
  var fixedL = null, fixedD = null;
  function fixed() {
    if (!fixedL) {
      var l = [], i;
      for (i = 0; i < 144; i++) l[i] = 8; for (; i < 256; i++) l[i] = 9; for (; i < 280; i++) l[i] = 7; for (; i < 288; i++) l[i] = 8;
      fixedL = build(l); var d = []; for (i = 0; i < 30; i++) d[i] = 5; fixedD = build(d);
    }
  }
  function codes(hl, hd) {
    for (;;) {
      var s = decode(hl);
      if (s < 256) out.push(s);
      else if (s === 256) return;
      else {
        s -= 257; if (s > 28) throw new Error('inflate: طول غلط');
        var len = LB[s] + bits(LE[s]);
        var ds = decode(hd); if (ds > 29) throw new Error('inflate: مسافة غلط');
        var dist = DB[ds] + bits(DE[ds]);
        if (dist > out.length) throw new Error('inflate: مسافة أبعد من اللازم');
        for (var k = 0; k < len; k++) out.push(out[out.length - dist]);
      }
    }
  }
  var last;
  do {
    last = bits(1); var type = bits(2);
    if (type === 0) {
      bitBuf = 0; bitCnt = 0;
      var n = (src[pos] & 255) | ((src[pos + 1] & 255) << 8); pos += 4;
      for (var j = 0; j < n; j++) out.push(src[pos++] & 255);
    } else if (type === 1) { fixed(); codes(fixedL, fixedD); }
    else if (type === 2) {
      var nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, ord = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15], lens = [], i2;
      for (i2 = 0; i2 < 19; i2++) lens[i2] = 0;
      for (i2 = 0; i2 < nc; i2++) lens[ord[i2]] = bits(3);
      var hc = build(lens), all = [];
      while (all.length < nl + nd) {
        var sym = decode(hc);
        if (sym < 16) all.push(sym);
        else {
          var rep, val = 0;
          if (sym === 16) { val = all[all.length - 1]; rep = 3 + bits(2); }
          else if (sym === 17) rep = 3 + bits(3);
          else rep = 11 + bits(7);
          while (rep--) all.push(val);
        }
      }
      codes(build(all.slice(0, nl)), build(all.slice(nl)));
    } else throw new Error('inflate: نوع بلوك غلط');
  } while (!last);
  return out;
}

function pdfBin_(bytes) {            // مصفوفة بايتات (ممكن تكون signed من جوجل) → نص بايناري
  var s = '';
  for (var i = 0; i < bytes.length; i += 4000) {
    var part = [], end = Math.min(bytes.length, i + 4000);
    for (var j = i; j < end; j++) part.push(bytes[j] & 255);
    s += String.fromCharCode.apply(null, part);
  }
  return s;
}
function pdfContent_(bin) {          // بيرجّع نص صفحة (content stream) من الملف البايناري
  var re = /stream\r?\n/g, m, out = '';
  while ((m = re.exec(bin)) !== null) {
    var start = m.index + m[0].length, end = bin.indexOf('endstream', start);
    if (end < 0) break;
    var dict = bin.slice(Math.max(0, m.index - 300), m.index), at = dict.lastIndexOf('<<');
    dict = at >= 0 ? dict.slice(at) : dict;
    re.lastIndex = end;
    if (dict.indexOf('/FlateDecode') < 0 || dict.indexOf('/Length1') >= 0 || end - start > 30000) continue;
    var raw = []; for (var k = start; k < end; k++) raw.push(bin.charCodeAt(k));
    try { var txt = pdfBin_(pdfInflate_(raw)); if (txt.indexOf(' TJ') >= 0) out += txt + '\n'; } catch (e) {}
  }
  return out;
}
function pdfLit_(s) {                // محتوى string literal في PDF (بـ escapes) → مصفوفة بايتات
  var o = [], i = 0;
  while (i < s.length) {
    var c = s.charCodeAt(i++);
    if (c !== 92) { o.push(c); continue; }
    var d = s.charAt(i++);
    if (d === 'n') o.push(10); else if (d === 'r') o.push(13); else if (d === 't') o.push(9);
    else if (d === 'b') o.push(8); else if (d === 'f') o.push(12);
    else if (d >= '0' && d <= '7') { var v = d; while (v.length < 3 && s.charAt(i) >= '0' && s.charAt(i) <= '7') v += s.charAt(i++); o.push(parseInt(v, 8) & 255); }
    else if (d === '\r' || d === '\n') { if (d === '\r' && s.charAt(i) === '\n') i++; }
    else o.push(d.charCodeAt(0));
  }
  return o;
}
function pdfRuns_(content) {         // كل الخلايا: {x, y, cps}
  var re = /BT\s+([\d.\-]+)\s+([\d.\-]+)\s+Td\s+\/F\d+\s+[\d.]+\s+Tf\s+\[\(((?:\\[\s\S]|[^\\)])*)\)\]\s*TJ\s+ET/g, m, runs = [];
  while ((m = re.exec(content)) !== null) {
    var b = pdfLit_(m[3]), cps = [];
    if (b.length % 2 === 0) for (var i = 0; i < b.length; i += 2) cps.push((b[i] << 8) | b[i + 1]); else cps = b;
    runs.push({ x: parseFloat(m[1]), y: parseFloat(m[2]), cps: cps });
  }
  return runs;
}
function pdfNum_(r) {                // خلية أرقام → رقم
  var t = String.fromCharCode.apply(null, r.cps).replace(/[^0-9.\-]/g, '');
  var n = parseFloat(t); return isFinite(n) ? n : null;
}
function pdfAr_(r) {                 // خلية عربي (ترتيب بصري معكوس + أشكال عرض) → حروف مبسّطة للمقارنة
  var s = String.fromCharCode.apply(null, r.cps.slice().reverse()).normalize('NFKC');
  return s.replace(/[ً-ْـ]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
          .replace(/[^ء-ي.]/g, '').replace(/\./g, '');
}
var PDF_ROWS_ = [   // [المفتاح، جزء من الاسم، عدد الأرقام]  — الترتيب مهم (الأطول الأول)
  ['drawer', 'كلالكاشالموجودبالدرج', 3], ['sales_cash', 'كاشمنالمبيعات', 3], ['collected_cash', 'كاشمحصل', 3],
  ['custody', 'عهدهالكاشير', 3], ['bank_card', 'كارتبنك', 3], ['companies', 'الشركات', 3],
  ['debts', 'الديون', 1], ['discount', 'الخصم', 1], ['returns', 'ارجاعالاصناف', 1], ['expenses', 'اجماليالمصروفات', 1],
  ['stock_net', 'نتالمخزون', 1], ['stock_net', 'المخزوننت', 1], ['stock', 'المخزون', 1], ['profit', 'الارباح', 1]
];
function pdfParseClose_(content) {   // بيرجّع {rows:{key:{sys,user,diff}|{v}}, closed_at}
  var runs = pdfRuns_(content), lines = {};
  runs.forEach(function (r) { var k = Math.round(r.y * 2) / 2; (lines[k] = lines[k] || []).push(r); });
  var out = { rows: {}, found: 0 };
  Object.keys(lines).forEach(function (k) {
    var rs = lines[k].sort(function (a, b) { return a.x - b.x; }), label = '', nums = [];
    rs.forEach(function (r) { if (r.x < 250) label += pdfAr_(r); else { var n = pdfNum_(r); if (n !== null) nums.push(n); } });
    if (!label) return;
    var rawTxt = rs.filter(function (r) { return r.x >= 250; }).map(function (r) { return String.fromCharCode.apply(null, r.cps); }).join(' ').trim();
    if (label.indexOf('الدكتور') === 0 && rawTxt) { out.closed_at = rawTxt; return; }
    for (var i = 0; i < PDF_ROWS_.length; i++) {
      var d = PDF_ROWS_[i];
      if (label.indexOf(d[1]) < 0 || out.rows[d[0]]) continue;
      if (d[2] === 3 && nums.length >= 3) out.rows[d[0]] = { sys: nums[0], user: nums[1], diff: nums[2] };
      else if (d[2] === 1 && nums.length >= 1) out.rows[d[0]] = { v: nums[nums.length - 1] };
      else break;
      out.found++; break;
    }
  });
  return out;
}

var CLOSE_SHIFT_FOLDER_ = '1byAiIt5nBO483x_mKJVHkB2bI_t-84V9';   // PDF تقفيل كل وردية
/* اسم الملف لازم يكون لنفس اليوم بالظبط: dailyclose_YYYY-MM-DD_… أو shiftid_N_userid_N_YYYY-MM-DD_… */
function closingPdfIsDay_(name, kind, dateStr) {
  var m = kind === 'daily' ? /^dailyclose_(\d{4}-\d{2}-\d{2})_/.exec(String(name || ''))
                           : /^shiftid_\d+_userid_\d+_(\d{4}-\d{2}-\d{2})_/.exec(String(name || ''));
  return !!m && m[1] === dateStr;
}
/* بيقرا تقفيل يوم (اليومي + ورديّاته) من الدرايف. اليوم المقفول مابيتغيّرش فبيتخزن (٦٠ يوم بس عشان حد التخزين). */
function closingPdfRead_(dateStr) {
  var P = PropertiesService.getScriptProperties(), key = 'CLP2_' + dateStr;
  var read = function (f) {
    try { var c = pdfContent_(pdfBin_(f.getBlob().getBytes())); return c ? pdfParseClose_(c) : null; } catch (e) { return null; }
  };
  var out = { daily: null, shifts: [] };
  try {
    /* ⚠️ بحث الدرايف «title contains» بيطابق كلمات مش نص بالظبط: بحث 2026-12-12 كان بيرجّع
       ملف 2026-12-22 (أحدث، فكان بيتاخد مكانه) وورديات يناير وفبراير. فبنفلتر بالاسم بالظبط. */
    var it = DriveApp.getFolderById(CLOSE_PDF_FOLDER_).searchFiles("title contains 'dailyclose_" + dateStr + "'"), dailyFiles = [], shiftFiles = [];
    while (it.hasNext()) { var df = it.next(); if (closingPdfIsDay_(df.getName(), 'daily', dateStr)) dailyFiles.push(df); }
    var si = DriveApp.getFolderById(CLOSE_SHIFT_FOLDER_).searchFiles("title contains '_" + dateStr + "_'");
    while (si.hasNext()) { var sf0 = si.next(); if (closingPdfIsDay_(sf0.getName(), 'shift', dateStr)) shiftFiles.push(sf0); }
    var signature = function (f) { return f.getId() + ':' + f.getLastUpdated().getTime() + ':' + f.getSize(); };
    var sourceVersion = dailyFiles.concat(shiftFiles).map(signature).sort().join('|');
    var cached = P.getProperty(key);
    if (cached) { try { var saved = JSON.parse(cached); if (saved.sourceVersion === sourceVersion) return saved; } catch (e0) {} }
    out.sourceVersion = sourceVersion;
    dailyFiles.sort(function (a, b) { return b.getLastUpdated().getTime() - a.getLastUpdated().getTime(); });
    if (dailyFiles.length) {
      var f = dailyFiles[0], r = read(f);
      if (r && r.found >= 6) out.daily = { rows: r.rows, closed_at: r.closed_at || '', url: f.getUrl() };
    }
    for (var i = 0; i < shiftFiles.length; i++) {
      var sf = shiftFiles[i], mm = /shiftid_(\d+)_userid_(\d+)_/.exec(sf.getName()), sr = read(sf);
      if (mm && sr && sr.found >= 5) out.shifts.push({ no: parseInt(mm[1], 10), user: mm[2], rows: sr.rows, closed_at: sr.closed_at || '', url: sf.getUrl() });
    }
    out.shifts.sort(function (a, b) { return a.no - b.no; });
  } catch (e) { out.error = String(e.message || e).slice(0, 120); return out; }
  if (out.daily) {
    try {
      P.setProperty(key, JSON.stringify(out));
      var cut = Utilities.formatDate(new Date(Date.now() - 60 * 86400000), 'Africa/Cairo', 'yyyy-MM-dd');
      P.getKeys().forEach(function (k) { if ((k.indexOf('CLP_') === 0 && k.slice(4) < cut) || (k.indexOf('CLP2_') === 0 && k.slice(5) < cut)) P.deleteProperty(k); });
    } catch (e2) {}
  }
  return out;
}
/* مطابقة أرقام الفواتير بأرقام نظام البيع في الـ PDF */
function closingChecks_(x, pdf) {
  var R = pdf && pdf.daily && pdf.daily.rows; if (!R) return null;
  var chk = [];
  var add = function (label, p, mine) {
    if (p === undefined || p === null) return;
    chk.push({ label: label, pdf: p, mine: mine, diff: Math.round((mine - p) * 100) / 100 });
  };
  add('كاش المبيعات (بعد المرتجعات)', R.sales_cash && R.sales_cash.sys, x.cash_net);
  add('كارت بنكي', R.bank_card && R.bank_card.sys, x.card);
  add('آجل (الديون)', R.debts && R.debts.v, x.credit);
  add('مرتجعات', R.returns && R.returns.v, x.ret);
  // ملف الديون النصي لا يسجل وسيلة السداد؛ لا نقارنه بتحصيل الكاش.
  return chk;
}


// ==== MODULE 70_inventory_aging (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 📦 تحليل المخزون (Inventory Aging) — يقرأ من شيت STOCK LIVE
// ⚠️ الأعمدة بتتقري بالاسم من صف العناوين — مش بأرقام ثابتة.
// ===================================================================
var STOCK_HEADERS = {
  id:             'id',
  nameen:         'nameen',
  namear:         'namear',
  price:          'price',
  stock:          'stock',
  expire:         'expire',
  lastselleddate: 'lastselleddate',
  totnetcoast:    'totnetcoast',   // إجمالي التكلفة الصافية (سعر الصيدلي)
  totprice:       'totprice',      // إجمالي السعر (سعر الجمهور)
  category:       'category',      // الفئة (الأدوية، التجميل...)
  code:           'code',          // كود الصنف (للتصحيح اليدوي للقسم)
  multistock:     'multistock',    // كميات الدفعات مفصولة بفاصلة
  multiexpire:    'multiexpire'    // صلاحيات الدفعات بنفس الترتيب
};

// بيبني خريطة {اسم العمود: رقمه} من صف العناوين
function invBuildColMap_(headerRow) {
  var map = {};
  for (var i = 0; i < headerRow.length; i++) {
    var h = String(headerRow[i] || '').trim().toLowerCase();
    if (h) map[h] = i;
  }
  /* الأعمدة دي لو ناقصة الكود بيشتغل عادي — مش سبب لإيقاف التحليل */
  var OPTIONAL = { multistock: 1, multiexpire: 1, code: 1 };
  var cols = {}, missing = [];
  Object.keys(STOCK_HEADERS).forEach(function(key) {
    var wanted = STOCK_HEADERS[key].toLowerCase();
    if (map[wanted] === undefined) { if (!OPTIONAL[key]) missing.push(STOCK_HEADERS[key]); }
    else cols[key] = map[wanted];
  });
  return { cols: cols, missing: missing };
}

var INV_TOP_N = 30;
var INV_BUCKET_TOP_N = 15;

// 🔧 بقى بيستخدم الكاش المقسّم — قبل كده كان بيتخزن بس لو أقل من 95KB،
// وبما إن النتيجة أكبر من كده، الكاش كان واقف والمسح بيتكرر كل مرة
function getInventoryAging() {
  var cached = fxCacheGet_('fx_inv_aging');
  if (cached) return cached;

  var result = getInventoryAging_uncached();
  if (result && result.ok) fxCachePut_('fx_inv_aging', result, 600); // 10 دقايق
  return result;
}

function getInventoryAging_uncached() {
  try {
    var ss = SpreadsheetApp.openById(STOCK_SHEET_ID);
    var sheet = ss.getSheets()[0];
    if (!sheet || sheet.getLastRow() <= 1) {
      return { ok: false, error: 'شيت المخزون فاضي' };
    }

    var lastCol = sheet.getLastColumn();
    var headerRow = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
    var mapped = invBuildColMap_(headerRow);
    if (mapped.missing.length) {
      return { ok: false, error: 'أعمدة ناقصة في شيت المخزون: ' + mapped.missing.join('، ') };
    }
    var STOCK_COL = mapped.cols;

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, lastCol).getValues();
    var tz = 'Africa/Cairo';
    var todayStr = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    var today = new Date(todayStr + 'T00:00:00');

    var totalCostAll = 0, totalRetailAll = 0;
    var skuTotal = 0, skuInStock = 0;

    // 📅 جدول الصلاحية الشهري — بنبنيه في نفس المسح، مش مسح منفصل
    var arMonths = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    var monthBuckets = [];
    for (var mi = 0; mi < 6; mi++) {
      var md = new Date(today.getFullYear(), today.getMonth() + mi, 1);
      monthBuckets.push({
        key: md.getFullYear() + '-' + String(md.getMonth() + 1).padStart(2, '0'),
        label: arMonths[md.getMonth()] + ' ' + md.getFullYear(),
        items: [], count: 0, totalCost: 0
      });
    }
    var monthIndexMap = {};
    monthBuckets.forEach(function(m, idx) { monthIndexMap[m.key] = idx; });
    var expiredMonthBucket = { items: [], count: 0, totalCost: 0 };
    /* اللي بينتهي بعد 6 شهور — كان بيتجاهل تمامًا */
    var laterBucket = { items: [], count: 0, totalCost: 0, label: 'بعد 6 شهور' };

    var aging = {
      never:    { cost: 0, retail: 0, skus: 0 },
      b0_30:    { cost: 0, retail: 0, skus: 0 },
      b31_60:   { cost: 0, retail: 0, skus: 0 },
      b61_90:   { cost: 0, retail: 0, skus: 0 },
      b91_180:  { cost: 0, retail: 0, skus: 0 },
      b181_365: { cost: 0, retail: 0, skus: 0 },
      b365plus: { cost: 0, retail: 0, skus: 0 }
    };
    var expiry = {
      expired: { cost: 0, skus: 0 },
      e0_3:    { cost: 0, skus: 0 },
      e3_6:    { cost: 0, skus: 0 },
      e6_12:   { cost: 0, skus: 0 },
      e12plus: { cost: 0, skus: 0 }
    };

    var agingItems = { never: [], b0_30: [], b31_60: [], b61_90: [], b91_180: [], b181_365: [], b365plus: [] };
    var expiryItems = { expired: [], e0_3: [], e3_6: [], e6_12: [], e12plus: [] };

    var slowList = [];
    var negativeList = [];        // 🆕 أصناف رصيدها سالب
    var negativeQty = 0, negativeCost = 0;
    var nearExpiryList = [];
    var allByCategory = {};
    var slowTotalCost = 0, slowCount = 0;
    /* منفصل عن الراكد — البضاعة الجديدة مش راكدة */
    var neverSoldList = [], neverSoldCost = 0, neverSoldCount = 0;
    var stockPositiveCost = 0;

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var cost = parseFloat(row[STOCK_COL.totnetcoast]) || 0;
      var retail = parseFloat(row[STOCK_COL.totprice]) || 0;
      var stock = parseFloat(row[STOCK_COL.stock]) || 0;

      skuTotal++;
      /* ⚠️ الأرصدة السالبة (خطأ جرد) كانت بتُطرح من الإجمالي وتخليه
         أقل من الحقيقة. دلوقتي بتتحسب في قايمتها لوحدها بس. */
      if (cost > 0)   totalCostAll   += cost;
      if (retail > 0) totalRetailAll += retail;

      // 🆕 رصيد سالب = خطأ جرد أو بيع من غير إدخال — لازم يتصلّح
      if (stock < 0) {
        var negSold = invParseDate_(row[STOCK_COL.lastselleddate], tz);
        negativeList.push({
          days: negSold ? Math.floor((today - negSold) / 86400000) : null,   /* من آخر بيع — لصفحة المتابعة */
          name: invCleanName_(row[STOCK_COL.namear]) || invCleanName_(row[STOCK_COL.nameen]) || 'صنف غير مسمى',
          stock: invRound_(stock, 2),
          cost: invRound_(cost, 2),
          price: parseFloat(row[STOCK_COL.price]) || 0,
          category: invCat_(row, STOCK_COL),
          id: String(row[STOCK_COL.id] || '')
        });
        negativeQty += stock;
        negativeCost += cost;
      }

      if (stock <= 0) continue;
      skuInStock++;
      stockPositiveCost += cost;

      /* توزيع كل المخزون على الفئات — كان موجود للراكد وقرب الصلاحية
         بس، ومش موجود للمخزون كله. ده أهم مكان: بيوريك فلوسك
         موزّعة إزاي على الأدوية والتجميل وأدوات طبية. */
      var catAll = invCat_(row, STOCK_COL);
      if (!allByCategory[catAll]) allByCategory[catAll] = { count: 0, cost: 0, retail: 0, units: 0 };
      allByCategory[catAll].count++;
      allByCategory[catAll].cost   += cost;
      allByCategory[catAll].retail += retail;
      allByCategory[catAll].units  += stock;

      var name = invCleanName_(row[STOCK_COL.namear]) || invCleanName_(row[STOCK_COL.nameen]) || 'صنف غير مسمى';

      // ---- Aging حسب آخر بيع ----
      var lastSold = invParseDate_(row[STOCK_COL.lastselleddate], tz);
      var daysSince = lastSold ? Math.floor((today - lastSold) / 86400000) : null;
      var aKey;
      if (daysSince === null)      aKey = 'never';
      else if (daysSince <= 30)    aKey = 'b0_30';
      else if (daysSince <= 60)    aKey = 'b31_60';
      else if (daysSince <= 90)    aKey = 'b61_90';
      else if (daysSince <= 180)   aKey = 'b91_180';
      else if (daysSince <= 365)   aKey = 'b181_365';
      else                         aKey = 'b365plus';

      aging[aKey].cost += cost;
      aging[aKey].retail += retail;
      aging[aKey].skus += 1;
      agingItems[aKey].push({ name: name, stock: invRound_(stock, 2), cost: invRound_(cost, 2), days: daysSince, category: catAll });

      /* ---- الدفعات ----
         ⚠️ الكود القديم كان بياخد عمود expire الرئيسي بس ويتجاهل
         multiexpire. مثال حقيقي: ابيمول ايكسترا عنده علبة 2027-07
         وعلبة 2028-07، والاتنين كانوا بيتحطوا في شريحة 2027 بتكلفة
         كاملة. 353 صنف عندك بأكتر من صلاحية — كلهم كانوا غلط.

         دلوقتي بنبني قايمة الدفعات ونوزّع التكلفة عليها بالنسبة. */
      var batches = [];
      var mEx = (STOCK_COL.multiexpire !== undefined)
        ? String(row[STOCK_COL.multiexpire] || '').trim() : '';
      var mSt = (STOCK_COL.multistock !== undefined)
        ? String(row[STOCK_COL.multistock]  || '').trim() : '';
      if (mEx) {
        var exArr = mEx.split(','), stArr = mSt ? mSt.split(',') : [];
        for (var bi = 0; bi < exArr.length; bi++) {
          var be = String(exArr[bi] || '').trim();
          if (!be || be === '0') continue;
          var bq = parseFloat(String(stArr[bi] || '').trim()) || 0;
          batches.push({ expire: be.substring(0, 10), qty: bq });
        }
      }
      var expDate0 = invParseDate_(row[STOCK_COL.expire], tz);
      var expStr0 = expDate0 ? Utilities.formatDate(expDate0, tz, 'yyyy-MM-dd') : null;
      var daysToExp0 = expDate0 ? Math.floor((expDate0 - today) / 86400000) : null;

      if (!batches.length && expStr0) batches.push({ expire: expStr0, qty: stock });

      /* التكلفة بتتوزع بنسبة كمية كل دفعة */
      var qSum = 0;
      batches.forEach(function (b) { qSum += b.qty; });
      batches.forEach(function (b) {
        var share = (qSum > 0) ? (b.qty / qSum) : (1 / batches.length);
        b.cost = cost * share;
      });

      /* ---- جدول الصلاحية الشهري ----
         بيمشي على كل دفعة لوحدها. قبل كده كان بياخد expire الرئيسي
         بس، فالعلبة اللي صلاحيتها مختلفة كانت بتتحط في الشهر الغلط.
         وكمان: اللي بعد 6 شهور كان بيختفي خالص — دلوقتي له خانة. */
      batches.forEach(function (b) {
        var bd = invParseDate_(b.expire, tz);
        if (!bd) return;
        var item = { name: name, stock: invRound_(b.qty, 2),
                     cost: invRound_(b.cost, 2), expire: b.expire };
        var bKey = bd.getFullYear() + '-' + String(bd.getMonth() + 1).padStart(2, '0');
        if (bd < today) {
          expiredMonthBucket.items.push(item);
          expiredMonthBucket.count++;
          expiredMonthBucket.totalCost += b.cost;
        } else if (monthIndexMap[bKey] !== undefined) {
          var mb = monthBuckets[monthIndexMap[bKey]];
          mb.items.push(item); mb.count++; mb.totalCost += b.cost;
        } else {
          laterBucket.items.push(item);
          laterBucket.count++; laterBucket.totalCost += b.cost;
        }
      });

      /* ---- الأصناف الراكدة ----
         ⚠️ الكود القديم كان بيحسب أي صنف lastselleddate بتاعه فاضي
         كأنه راكد. بس الخانة دي بتبقى فاضية في حالتين مختلفتين:
           • صنف قديم عمره ما اتباع  → راكد فعلاً
           • بضاعة وصلت امبارح       → مش راكدة
         فكل شحنة جديدة كانت بتظهر في "الراكد" من أول يوم وتنفخ الرقم.

         دلوقتي "عمره ما اتباع" تصنيف منفصل، والراكد = اتباع فعلاً
         وعدّى عليه أكتر من 180 يوم. */
      var itemCat2 = invCat_(row, STOCK_COL);

      if (daysSince !== null && daysSince > 180) {
        slowTotalCost += cost;
        slowCount++;
        slowList.push({
          name: name, stock: invRound_(stock, 2), cost: invRound_(cost, 2), days: daysSince,
          category: itemCat2, expire: expStr0, days_to_expire: daysToExp0
        });
      } else if (daysSince === null) {
        neverSoldCost += cost;
        neverSoldCount++;
        neverSoldList.push({
          name: name, stock: invRound_(stock, 2), cost: invRound_(cost, 2), days: null,
          category: itemCat2, expire: expStr0, days_to_expire: daysToExp0
        });
      }

      // ---- شرايح الصلاحية ----
      /* الشرايح من الدفعات — كل دفعة بصلاحيتها وتكلفتها هي */
      var itemCat = invCat_(row, STOCK_COL);

      batches.forEach(function (b) {
        var bd = invParseDate_(b.expire, tz);
        if (!bd) return;
        var dte = Math.floor((bd - today) / 86400000);
        var eKey;
        if (dte < 0)         eKey = 'expired';
        else if (dte <= 90)  eKey = 'e0_3';
        else if (dte <= 180) eKey = 'e3_6';
        else if (dte <= 365) eKey = 'e6_12';
        else                 eKey = 'e12plus';

        expiry[eKey].cost += b.cost;
        expiry[eKey].skus += 1;

        expiryItems[eKey].push({ name: name, stock: invRound_(b.qty, 2),
          cost: invRound_(b.cost, 2), expire: b.expire, days_to_expire: dte });

        if (dte <= 180) {
          nearExpiryList.push({ name: name, stock: invRound_(b.qty, 2),
            cost: invRound_(b.cost, 2), expire: b.expire,
            days_to_expire: dte, category: itemCat });
        }
      });
    }

    slowList.sort(invByCostDesc_);
    neverSoldList.sort(invByCostDesc_);
    nearExpiryList.sort(invByCostDesc_);
    negativeList.sort(function(a, b){ return a.stock - b.stock; });  // الأكتر سالبية فوق

    monthBuckets.forEach(function(m) {
      m.items.sort(function(a, b) { return new Date(a.expire) - new Date(b.expire); });
      m.totalCost = invRound_(m.totalCost, 2);
    });
    expiredMonthBucket.items.sort(function(a, b) { return new Date(a.expire) - new Date(b.expire); });
    expiredMonthBucket.totalCost = invRound_(expiredMonthBucket.totalCost, 2);
    laterBucket.items.sort(function(a, b) { return new Date(a.expire) - new Date(b.expire); });
    laterBucket.totalCost = invRound_(laterBucket.totalCost, 2);

    var slowByCategory = {};
    slowList.forEach(function(it) {
      var cat = it.category || 'غير مصنّف';
      if (!slowByCategory[cat]) slowByCategory[cat] = { count: 0, cost: 0 };
      slowByCategory[cat].count++;
      slowByCategory[cat].cost += it.cost;
    });
    var allCategorySummary = Object.keys(allByCategory).map(function(cat) {
      var c = allByCategory[cat];
      return { category: cat, count: c.count,
               cost: invRound_(c.cost, 2), retail: invRound_(c.retail, 2),
               units: invRound_(c.units, 2) };
    }).sort(function(a, b) { return b.cost - a.cost; });

    var slowCategorySummary = Object.keys(slowByCategory).map(function(cat) {
      return { category: cat, count: slowByCategory[cat].count, cost: invRound_(slowByCategory[cat].cost, 2) };
    }).sort(function(a, b) { return b.cost - a.cost; });

    var expiryByCategory = {};
    nearExpiryList.forEach(function(it) {
      var cat = it.category || 'غير مصنّف';
      if (!expiryByCategory[cat]) expiryByCategory[cat] = { count: 0, cost: 0 };
      expiryByCategory[cat].count++;
      expiryByCategory[cat].cost += it.cost;
    });
    var expiryCategorySummary = Object.keys(expiryByCategory).map(function(cat) {
      return { category: cat, count: expiryByCategory[cat].count, cost: invRound_(expiryByCategory[cat].cost, 2) };
    }).sort(function(a, b) { return b.cost - a.cost; });

    Object.keys(agingItems).forEach(function(k) { agingItems[k].sort(invByCostDesc_); });
    Object.keys(expiryItems).forEach(function(k) { expiryItems[k].sort(invByCostDesc_); });

    Object.keys(aging).forEach(function(k) {
      aging[k].cost = invRound_(aging[k].cost, 2);
      aging[k].retail = invRound_(aging[k].retail, 2);
    });
    Object.keys(expiry).forEach(function(k) {
      expiry[k].cost = invRound_(expiry[k].cost, 2);
    });

    return {
      ok: true,
      generated_date: todayStr,
      total_cost_value: invRound_(totalCostAll, 2),
      total_retail_value: invRound_(totalRetailAll, 2),
      sku_total: skuTotal,
      sku_in_stock: skuInStock,
      stock_positive_cost_total: invRound_(stockPositiveCost, 2),
      aging: aging,
      expiry: expiry,
      aging_items: agingItems,
      expiry_items: expiryItems,
      slow_dead_total_cost: invRound_(slowTotalCost, 2),
      slow_dead_count: slowCount,
      slow_dead_list: slowList,
      /* 🆕 البضاعة اللي عمرها ما اتباعت — منفصلة عن الراكد */
      never_sold_total_cost: invRound_(neverSoldCost, 2),
      never_sold_count: neverSoldCount,
      never_sold_list: neverSoldList,
      all_category_summary: allCategorySummary,
      slow_category_summary: slowCategorySummary,
      near_expiry_list: nearExpiryList,
      near_expiry_category_summary: expiryCategorySummary,
      negative_list: negativeList,
      negative_count: negativeList.length,
      negative_qty: invRound_(negativeQty, 2),
      negative_cost: invRound_(negativeCost, 2),
      expiry_by_month: { expired: expiredMonthBucket, months: monthBuckets,
                         later: laterBucket }
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ===================================================================
// 📅 قائمة الأصناف قرب الانتهاء — مقسّمة شهر بشهر (6 شهور قدام)
// ===================================================================
function getExpiryByMonth() {
  var inv = getInventoryAging();
  if (!inv || !inv.ok) return { ok: false, error: (inv && inv.error) || 'تعذّر تحليل المخزون' };
  return {
    ok: true,
    generated_date: inv.generated_date,
    expired: inv.expiry_by_month.expired,
    months: inv.expiry_by_month.months
  };
}

function invByCostDesc_(a, b) { return b.cost - a.cost; }

function invRound_(n, digits) {
  var f = Math.pow(10, digits || 0);
  return Math.round((parseFloat(n) || 0) * f) / f;
}

// بينضّف الاسم من رموز HTML اللي بتيجي من النظام (&#43; = + و &#47; = /)
function invCleanName_(v) {
  if (v === null || v === undefined) return '';
  return String(v)
    .replace(/&#43;/g, '+')
    .replace(/&#47;/g, '/')
    .replace(/&amp;/g, '&')
    .trim();
}

// بيقرا التاريخ سواء جه كـ Date أو نص ("2027-03-01" أو "2026-07-01 09:37:20")
function invParseDate_(v, tz) {
  if (!v && v !== 0) return null;
  if (v instanceof Date) {
    if (isNaN(v.getTime())) return null;
    return new Date(Utilities.formatDate(v, tz, 'yyyy-MM-dd') + 'T00:00:00');
  }
  var s = String(v).trim();
  if (!s || s === '0') return null;
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  var d = new Date(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00');
  return isNaN(d.getTime()) ? null : d;
}

// شغّلها مرة من المحرر عشان تتأكد إن كل حاجة تمام قبل ما تعمل Deploy
function testInventoryAging() {
  var r = getInventoryAging();
  if (!r.ok) { Logger.log('❌ خطأ: ' + r.error); return; }
  Logger.log('✅ تمام');
  Logger.log('إجمالي المخزون (سعر الصيدلي): ' + r.total_cost_value);
  Logger.log('إجمالي المخزون (سعر الجمهور): ' + r.total_retail_value);
  Logger.log('أصناف برصيد: ' + r.sku_in_stock + ' من ' + r.sku_total);
  Logger.log('قيمة الراكد: ' + r.slow_dead_total_cost + ' (' + r.slow_dead_count + ' صنف)');
  Logger.log('شرايح الـ Aging: ' + JSON.stringify(r.aging));
  Logger.log('شرايح الصلاحية: ' + JSON.stringify(r.expiry));
}

/* ═══ أقسام المخزون: نظام البيع فيه ~140 صنف في قسم غلط (دوا تحت «تجميل»، كريمات تحت «أدوية»…).
   القسم بيتحسب من اسم الصنف بقواعد، والتصحيح اليدوي في شيت «تصنيف يدوي» بيغلب أي حاجة. */
var INV_CAT_RULES_ = [["أدوات ومستلزمات طبية", "كانولا|سرنج|شاش|بلاستر|جهاز|ترمومتر|كحول|جوانتي|قفاز|كمامه|ماسك (اكسجين|نيبو|وجه طبي)|نيبولايزر|رباط|حزام|ركبه|انكل|ارم سلينج|كوندوم|عازل|قسطره|كيس (جمع )?بول|مبوله|لانست|شرائط (سكر|قياس)|test strip|تورنيكيت|tourniquet|جبيره|كولار|ستوكينج|stocking|سماعه|قطن طبي|خافض لسان|مشد|شنطه ماء|قربه|ني سبورت|knee|سبورت|support|ماء اكسجين|بيتادين|جنتيانا"], ["عناية بالبشرة والشعر", "مزيل مكياج|مزبل مكياج|مكياج|صبغه|لون شعر|لاكتويل|شعر لوشن|شعر فود|شعر ماسك|شامبو|shampoo|بلسم|صابون|soap|عطر|perfume|كولونيا|ديودر|deo|سن ?سكري|sunscreen|فاسلين|فاسجي|vaseline|اسيتون|اظافر|nail|شافينج|shaving|معجون|toothpaste|فرشاه|brush|واكس|wax|مبيض شرائط"], ["حفاضات وفوط", "حفاض|حفايض|بامبرز|pampers|diaper|بيبي جوي|سيتي بيبي|جيرماني (بيبي|كير)|مولفكس|molfix|فوط|فوطه|بادس|الويز|always|صوفي|sofy|بانتيز"], ["مستلزمات أطفال", "سكات|ببرون|رضاعه|زجاجه|feeding|bottle|soother|pacifier|باسيفي|تيذر|عضاضه|بيبي تشيك|حلمه"], ["أدوية", "\\d+(\\.\\d+)?\\s*(مج|مجم|ملجم|mg|مكج|mcg|ميكروجرام|ام |ام$|م\\.ج|وحده|iu)|حبه|حبوب|حبيبات|قرص|اقراص|كبسول|كابسول|tab |caps|امبول|ampoule|فيال|vial|حقنه|حقن |تحميل|لبوس|suppos|شراب|syrup|معلق|susp|نقط|قطره|drops|فوار|effervescent|كيس|اكياس|sachet|مرهم|oint|بخاخ (انف|فم)|inhaler|دووش|مهبلي"], ["ألبان وأغذية أطفال", "حليب|سيريلاك|cerelac|بيبيلاك|نيستوجين|هيرو بيبي|هيرو ايار|بيبي ميل|سيميلاك|similac|ابتاميل|aptamil"], ["عناية بالبشرة والشعر", "كريم|cream|لوشن|lotion|جل|gel|غسول|cleanser|سيروم|serum|مرطب|زيت|oil|ماسك|mask|تونر|بودر|powder|مزيل|سبراي|spray|ليب|lip|شرائط|بخاخ", ["الادوية"]]];
var INV_POS_MAP_ = { 'الادوية': 'أدوية', 'التجميل': 'عناية بالبشرة والشعر', 'منتجات جلدية': 'عناية بالبشرة والشعر',
  'ادوات طبية': 'أدوات ومستلزمات طبية', 'حفاضات اطفال': 'حفاضات وفوط', 'فوط نسائية': 'حفاضات وفوط',
  'حفايض كبار السن': 'حفاضات وفوط', 'حليب وبودرة': 'ألبان وأغذية أطفال' };
var INV_CAT_OVR_ = null, INV_CAT_RX_ = null;
function invCatOverrides_() {
  if (INV_CAT_OVR_) return INV_CAT_OVR_;
  INV_CAT_OVR_ = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName('تصنيف يدوي');
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).getValues().forEach(function (r) {
      var cat = String(r[2] || '').trim(); if (!cat) return;
      if (r[0] !== '') INV_CAT_OVR_['c:' + String(r[0]).trim()] = cat;
      if (r[1] !== '') INV_CAT_OVR_['n:' + String(r[1]).trim()] = cat;
    });
  } catch (e) {}
  return INV_CAT_OVR_;
}
function invCatNorm_(s) { return String(s || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); }
function invCat_(row, COL) {
  var pos = COL.category !== undefined ? String(row[COL.category] || '').trim() : '';
  var ar = COL.namear !== undefined ? String(row[COL.namear] || '').trim() : '';
  var en = COL.nameen !== undefined ? String(row[COL.nameen] || '').trim() : '';
  var code = COL.code !== undefined ? String(row[COL.code] || '').trim() : '';
  var ovr = invCatOverrides_();
  if (code && ovr['c:' + code]) return ovr['c:' + code];
  if (ar && ovr['n:' + ar]) return ovr['n:' + ar];
  if (!INV_CAT_RX_) INV_CAT_RX_ = INV_CAT_RULES_.map(function (x) { return { cat: x[0], rx: new RegExp(x[1]), skip: x[2] || [] }; });
  var n = invCatNorm_(ar + ' ' + en);
  for (var i = 0; i < INV_CAT_RX_.length; i++) {
    var r = INV_CAT_RX_[i];
    if (r.skip.indexOf(pos) >= 0) continue;
    if (r.rx.test(n)) return r.cat;
  }
  return INV_POS_MAP_[pos] || (pos || 'غير مصنّف');
}

// ==== MODULE 71_agents (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 🆕 نظام المندوبين (Agents / Referral System)
// المندوب يبعت SMS يبدأ بكلمة "مندوب" + اسم ورقم العميل.
// Tasker يبعتها كـ POST: {action:"agentReferral", agentPhone, messageText}
// ═══════════════════════════════════════════════════════════════════

var AGENT_KEYWORD          = 'مندوب';   // الكلمة اللي المندوب يبدأ بيها رسالته
var AGENT_MIN_INVOICE      = 100;       // أقل قيمة فاتورة تفعّل الإحالة (جنيه)
var AGENT_DEFAULT_COMMISSION = 15;      // العمولة الافتراضية (بتظهر في الداش بورد بس)
var AGENT_PENDING_SHEET    = 'عملاء معلّقين';
var AGENT_PAYMENTS_SHEET   = 'دفعات المندوبين';

// ===================================================================
// (1) الاستقبال والتسجيل — بتتنادى من doPost لما ييجي action=agentReferral
// ===================================================================
function handleAgentReferral(data) {
  try {
    var agentPhone = canonicalEgyptPhone_(data.agentPhone);
    var rawText    = String(data.messageText || '');
    logAgentDebug_('1-البداية', 'agentPhone_خام=' + data.agentPhone + ' | agentPhone_بعد_التنضيف=' + agentPhone + ' | نص_خام=' + rawText);

    var cleanText = normalizeAgentDigits_(rawText).trim();
    if (cleanText.indexOf(AGENT_KEYWORD) !== 0) {
      logAgentDebug_('2-اتوقف: مفيش كلمة مندوب', 'النص بعد التنضيف=' + cleanText);
      return { ok: false, ignored: true };
    }

    var body = cleanText.substring(AGENT_KEYWORD.length).trim();

    var noSpaces = body.replace(/(\d)\s+(\d)/g, '$1$2').replace(/(\d)\s+(\d)/g, '$1$2');
    var phoneMatch = noSpaces.match(/01[0125]\d{8}/);
    var customerPhone = phoneMatch ? canonicalEgyptPhone_(phoneMatch[0]) : '';

    var customerName = '';
    if (phoneMatch) {
      customerName = noSpaces.replace(phoneMatch[0], ' ').replace(/\s+/g, ' ').trim();
    } else {
      customerName = body.trim();
    }
    if (!customerName) customerName = 'عميل';
    logAgentDebug_('3-بعد الاستخراج', 'رقم_العميل=' + customerPhone + ' | اسم_العميل=' + customerName);

    // (أ) رقم العميل شكله غلط أو مش موجود
    if (!isValidEgyptianPhone(customerPhone)) {
      logAgentDebug_('4-رفض: رقم غلط', 'رقم_العميل=' + customerPhone);
      sendSMSViaAutoRemote(agentPhone,
        'الرقم اللي بعته مش مظبوط، ابعته تاني كده: مندوب اسم العميل 01000000000');
      return { ok: false, reason: 'invalid_phone' };
    }

    // (ب) المندوب بيرشّح نفسه؟ — مرفوض
    if (agentPhone && customerPhone === agentPhone) {
      logAgentDebug_('4-رفض: ترشيح ذاتي', 'agentPhone=' + agentPhone);
      sendSMSViaAutoRemote(agentPhone,
        'مينفعش ترشّح رقمك انت (' + customerPhone + ')، جرّب رقم تاني مش مسجّل');
      return { ok: false, reason: 'self_referral' };
    }

    // (ج) العميل مسجّل عندنا بالفعل؟
    logAgentDebug_('5-قبل فحص العميل المعروف', 'رقم_العميل=' + customerPhone);
    var __isKnown = isAgentCustomerKnown_(customerPhone);
    logAgentDebug_('6-بعد فحص العميل المعروف', 'النتيجة=' + __isKnown);
    if (__isKnown) {
      sendSMSViaAutoRemote(agentPhone,
        'الرقم ' + customerPhone + ' عميل حالي عندنا - جرّب رقم تاني مش مسجّل');
      logAgentDebug_('7-اترفض: معروف بالفعل', 'رقم_العميل=' + customerPhone);
      return { ok: false, reason: 'already_known' };
    }

    // (د) العميل ده متحال قبل كده؟ → أول واحد بس ياخده
    if (isAgentAlreadyPending_(customerPhone)) {
      sendSMSViaAutoRemote(agentPhone,
        'الرقم ' + customerPhone + ' اترشّح قبل كده - جرّب رقم تاني مش مسجّل');
      logAgentDebug_('7-اترفض: متحال قبل كده', 'رقم_العميل=' + customerPhone);
      return { ok: false, reason: 'duplicate_pending' };
    }

    // ---- كله تمام: نسجّل العميل معلّق ----
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var now   = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');

    var sheet = getOrCreateSheet_(AGENT_PENDING_SHEET, [
      'التاريخ', 'رقم المندوب', 'اسم العميل', 'رقم العميل', 'الحالة',
      'وقت التسجيل', 'وقت التفعيل', 'رقم الفاتورة', 'قيمة الفاتورة', 'العمولة'
    ]);
    sheet.getRange('D:D').setNumberFormat('@'); // رقم العميل نص
    sheet.getRange('B:B').setNumberFormat('@'); // رقم المندوب نص
    sheet.appendRow([today, agentPhone, customerName, asSheetText_(customerPhone), 'معلّق', now, '', '', '', '']);
    sheet.getRange(sheet.getLastRow(), 2).setValue(asSheetText_(agentPhone));

    // (1) رد فوري للمندوب — من غير أي ذكر لقيمة فلوس
    sendSMSViaAutoRemote(agentPhone,
      'تمام، سجّلنا ' + customerName + ' وهنبلّغك أول ما يعمل أول طلب - صيدلية السوسي');

    // (2) ترحيب للعميل الجديد (لحظة التسجيل)
    sendSMSViaAutoRemote(customerPhone,
      'أهلاً بيك في صيدلية السوسي، توصيل مجاني لحد باب بيتك، اطلب في أي وقت.');

    // (3) تنبيه جروب الموظفين عشان يدخّلوه يدوي على نظام البيع
    sendTelegramStaff(
      '🆕 عميل جديد من مندوب\n' + SEP + '\n' +
      'المندوب: ' + agentPhone + '\n' +
      'اسم العميل: ' + customerName + '\n' +
      'رقم العميل: ' + customerPhone + '\n\n' +
      '👈 من فضلكم سجّلوه على نظام البيع',
      STAFF_GROUP
    );

    logAgentDebug_('8-نجاح: اتسجّل معلّق', 'مندوب=' + agentPhone + ' | عميل=' + customerName + ' | رقم=' + customerPhone);
    return { ok: true, customer: customerName, phone: customerPhone };

  } catch (e) {
    logAgentDebug_('9-كراش داخل الدالة', e.message + ' | ' + (e.stack || ''));
    Logger.log('خطأ handleAgentReferral: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// 📋 دالة التسجيل التشخيصي — بتكتب كل خطوة في شيت منفصل
function logAgentDebug_(stage, details) {
  try {
    var sheet = getOrCreateSheet_('سجل تشخيص المندوبين', ['الوقت', 'المرحلة', 'التفاصيل']);
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    sheet.appendRow([now, stage, String(details || '').substring(0, 500)]);
  } catch (e) {
    // متعملش حاجة — التسجيل نفسه ميوقفش أي حاجة تانية
  }
}

// ===================================================================
// (2) التفعيل — بتتنادى من جوه processCustomerSMS لكل فاتورة
// ===================================================================
function activateAgentReferralIfPending_(customerPhone, invoiceid, invoiceValue) {
  try {
    if (!customerPhone) return;
    var canonPhone = canonicalEgyptPhone_(customerPhone);
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(AGENT_PENDING_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return;

    var lastRow = sheet.getLastRow();
    var data = sheet.getRange(2, 1, lastRow - 1, 10).getValues();

    for (var i = 0; i < data.length; i++) {
      var rowPhone  = canonicalEgyptPhone_(data[i][3]);
      var rowStatus = String(data[i][4]);
      if (rowPhone !== canonPhone) continue;
      if (rowStatus !== 'معلّق') return; // موجود بس مفعّل قبل كده — نسيبه

      if (invoiceValue < AGENT_MIN_INVOICE) return;

      var rowIndex   = i + 2;
      var agentPhone = String(data[i][1]);
      var custName   = String(data[i][2]);
      var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');

      sheet.getRange(rowIndex, 5).setValue('مفعّل');
      sheet.getRange(rowIndex, 7).setValue(now);
      sheet.getRange(rowIndex, 8).setValue(String(invoiceid));
      sheet.getRange(rowIndex, 9).setValue(Math.round(invoiceValue));
      sheet.getRange(rowIndex, 10).setValue(AGENT_DEFAULT_COMMISSION);

      sendSMSViaAutoRemote(agentPhone,
        custName + ' عمل أول طلب، تمام اتحسبلك - صيدلية السوسي');

      return; // خلصنا — عميل واحد لكل فاتورة
    }
  } catch (e) {
    Logger.log('خطأ activateAgentReferralIfPending_: ' + e.message);
  }
}

// ===================================================================
// (3) دوال العرض للداش بورد
// ===================================================================
function getAgentsData() {
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(AGENT_PENDING_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return { ok: true, agents: [] };

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();

    var paid = getAgentPaymentsMap_();
    var nameMap = getCRMPhoneNameMap_();
    var salesNameMap = getSalesPhoneNameMap_();

    var byAgent = {};
    data.forEach(function(r) {
      var agentPhone = canonicalEgyptPhone_(r[1]);
      var custName   = String(r[2]);
      var custPhone  = canonicalEgyptPhone_(r[3]);
      var status     = String(r[4]);
      var regTime    = r[5];
      var actTime    = r[6];
      var commission = parseFloat(r[9]) || 0;

      if (!byAgent[agentPhone]) {
        byAgent[agentPhone] = {
          agentPhone: agentPhone,
          agentName: nameMap[agentPhone] || salesNameMap[agentPhone] || '',
          pending: 0, activated: 0,
          total_due: 0, customers: []
        };
      }
      var a = byAgent[agentPhone];
      if (status === 'معلّق') a.pending++;
      if (status === 'مفعّل') { a.activated++; a.total_due += commission; }
      a.customers.push({
        name: custName, phone: custPhone, status: status,
        regTime: regTime, actTime: actTime, commission: commission
      });
    });

    var agents = Object.keys(byAgent).map(function(ph) {
      var a = byAgent[ph];
      var paidAmount = paid[ph] || 0;
      a.total_paid = paidAmount;
      a.balance = a.total_due - paidAmount;
      return a;
    });

    agents.sort(function(x, y){ return y.balance - x.balance; });

    return { ok: true, agents: agents };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// خريطة {رقم المندوب: إجمالي المدفوع}
function getAgentPaymentsMap_() {
  var map = {};
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(AGENT_PAYMENTS_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return map;
    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
    data.forEach(function(r) {
      var ph = canonicalEgyptPhone_(r[1]);
      var amount = parseFloat(r[2]) || 0;
      map[ph] = (map[ph] || 0) + amount;
    });
  } catch (e) {}
  return map;
}

// تسجيل دفعة لمندوب (بتتنادى من doPost: action=payAgent)
function payAgent(agentPhone, amount) {
  try {
    agentPhone = canonicalEgyptPhone_(agentPhone);
    amount = parseFloat(amount) || 0;
    if (!agentPhone || amount <= 0) return { ok: false, error: 'بيانات ناقصة' };

    var sheet = getOrCreateSheet_(AGENT_PAYMENTS_SHEET, ['التاريخ', 'رقم المندوب', 'المبلغ']);
    sheet.getRange('B:B').setNumberFormat('@');
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    sheet.appendRow([today, asSheetText_(agentPhone), amount]);
    fxClearCache_('fx_home_bundle');
    return { ok: true, agentPhone: agentPhone, amount: amount };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// حذف سطر عميل معلّق/مفعّل من شيت المندوبين
function deleteAgentPendingRow(agentPhone, customerPhone) {
  try {
    var agentCanon = canonicalEgyptPhone_(agentPhone);
    var custCanon = canonicalEgyptPhone_(customerPhone);
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(AGENT_PENDING_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return { ok: false, error: 'الشيت فاضي' };

    var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 10).getValues();
    for (var i = 0; i < data.length; i++) {
      var rowAgent = canonicalEgyptPhone_(data[i][1]);
      var rowCust  = canonicalEgyptPhone_(data[i][3]);
      if (rowAgent === agentCanon && rowCust === custCanon) {
        sheet.deleteRow(i + 2);
        fxClearCache_('fx_home_bundle');
        return { ok: true };
      }
    }
    return { ok: false, error: 'السطر مش موجود' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ===================================================================
// مساعدات نظام المندوبين
// ===================================================================

// بيحوّل الأرقام العربية والفارسية لإنجليزية
function normalizeAgentDigits_(s) {
  return String(s || '')
    .replace(/[٠-٩]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
    .replace(/[۰-۹]/g, function(d){ return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); });
}

// 🔧 بيرجّع الرقم بصيغة مصرية موحّدة: 11 رقم تبدأ بـ 0 (01xxxxxxxxx)
function canonicalEgyptPhone_(raw) {
  var s = normalizeAgentDigits_(String(raw || '')).replace(/[^\d]/g, '');
  if (!s) return '';
  // كود الدولة 20 + رقم مصري → شيل الـ 20 وحط 0
  if (s.indexOf('20') === 0 && (s.length === 12 || s.length === 13)) {
    s = '0' + s.substring(2);
  }
  // الرقم 10 خانات ومش بادئ بصفر → غالباً الصفر ضاع (تخزين كعدد) → رجّعه
  if (s.length === 10 && s.indexOf('0') !== 0) {
    s = '0' + s;
  }
  return s;
}

// بيجهّز القيمة عشان تتخزن في الشيت كنص فعلي
function asSheetText_(v) {
  var s = String(v || '');
  return s ? ("'" + s) : s;
}

// العميل معروف عندنا؟ بنفحص في مصدرين
function isAgentCustomerKnown_(phone) {
  var canon = canonicalEgyptPhone_(phone);
  if (!canon) return false;

  try {
    var props = PropertiesService.getScriptProperties();
    var known = JSON.parse(props.getProperty('knownCustomers') || '{}');
    for (var k in known) {
      if (canonicalEgyptPhone_(k) === canon) return true;
    }
  } catch (e) {}

  try {
    if (getCRMPhoneNameMap_()[canon] !== undefined) return true;
  } catch (e) {}

  return false;
}

// خريطة {رقم كانوني: اسم} من شيت عملاء الـ CRM (كاش 10 دقايق)
function getCRMPhoneNameMap_() {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('crm_phone_name_map');
    if (cached) return JSON.parse(cached);

    var map = {};
    var ss = SpreadsheetApp.openById(CRM_SHEET_ID);
    var sheet = ss.getSheetByName('Customers');
    if (sheet && sheet.getLastRow() > 1) {
      var mapCols = getHeaderMap(sheet);
      if (mapCols['phone'] !== undefined && mapCols['name'] !== undefined) {
        var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, sheet.getLastColumn()).getValues();
        data.forEach(function(r) {
          var ph = canonicalEgyptPhone_(r[mapCols['phone']]);
          if (ph) map[ph] = String(r[mapCols['name']] || '');
        });
      }
    }
    cache.put('crm_phone_name_map', JSON.stringify(map), 600);
    return map;
  } catch (e) {
    return {};
  }
}

// خريطة احتياطية {رقم: اسم} من سجل رسايل المبيعات
function getSalesPhoneNameMap_() {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get('sales_phone_name_map');
    if (cached) return JSON.parse(cached);

    var map = {};
    var sheet = getSMSLogSheet_();
    if (sheet.getLastRow() > 1) {
      var data = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4).getValues();
      data.forEach(function(r) {
        var ph = canonicalEgyptPhone_(r[3]);
        var nm = String(r[2] || '');
        if (ph && nm) map[ph] = nm;
      });
    }
    cache.put('sales_phone_name_map', JSON.stringify(map), 600);
    return map;
  } catch (e) {
    return {};
  }
}

// العميل متحال قبل كده (موجود في شيت المعلّقين)؟
function isAgentAlreadyPending_(phone) {
  try {
    var canon = canonicalEgyptPhone_(phone);
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName(AGENT_PENDING_SHEET);
    if (!sheet || sheet.getLastRow() <= 1) return false;
    var data = sheet.getRange(2, 4, sheet.getLastRow() - 1, 1).getValues();
    for (var i = 0; i < data.length; i++) {
      if (canonicalEgyptPhone_(data[i][0]) === canon) return true;
    }
    return false;
  } catch (e) { return false; }
}

// 🧪 اختبار الاستقبال من غير Tasker — شغّلها من المحرر
function testAgentReferral() {
  var fake = {
    action: 'agentReferral',
    agentPhone: '01111111111',
    messageText: 'مندوب أحمد علي ٠١٠٠١٢٣٤٥٦٧'
  };
  var res = handleAgentReferral(fake);
  Logger.log(JSON.stringify(res, null, 2));
}

// 🧪 اختبار كانونيكال الأرقام
function testCanonicalPhone() {
  var tests = [
    ['201010002409', '01010002409'],  // كود دولة + صفر ضايع
    ['1001848071', '01001848071'],    // صفر ضايع بس
    ['01001848071', '01001848071'],   // سليم أصلاً
    ['٠١٠٠١٢٣٤٥٦٧', '01001234567']    // أرقام عربية
  ];
  tests.forEach(function(t) {
    var result = canonicalEgyptPhone_(t[0]);
    Logger.log(t[0] + ' → ' + result + (result === t[1] ? ' ✅' : ' ❌ (متوقع ' + t[1] + ')'));
  });
}

// ═══════════════════════════════════════════════════════════════════
// 🛠️ أدوات تشخيص وصيانة نظام المندوبين
// ═══════════════════════════════════════════════════════════════════

// 🧹 يمسح السجل التشخيصي القديم (يسيب صف العناوين بس)
function clearAgentDebugLog() {
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName('سجل تشخيص المندوبين');
    if (!sheet) { Logger.log('السجل مش موجود'); return; }
    var last = sheet.getLastRow();
    if (last > 1) sheet.getRange(2, 1, last - 1, sheet.getLastColumn()).clearContent();
    Logger.log('✅ اتمسح السجل التشخيصي — جاهز للتجارب الجديدة');
  } catch (e) {
    Logger.log('خطأ: ' + e.message);
  }
}

// 🧪 اختبار مباشر لإرسال SMS — بيجرّب AutoRemote لوحده
function testDirectSMS() {
  var testPhone = '01120372238';  // ← غيّره لرقمك لو حبيت
  var testMsg = 'اختبار مباشر من السيستم - صيدلية السوسي';

  Logger.log('جاري الإرسال لـ: ' + testPhone);
  var result = sendSMSViaAutoRemote(testPhone, testMsg);
  Logger.log('كود الرد: ' + result.code);
  Logger.log('رد AutoRemote: ' + result.response);
  Logger.log('نجح؟ ' + (result.ok ? 'أيوه ✅' : 'لأ ❌'));

  if (result.ok) {
    Logger.log('');
    Logger.log('👉 لو الكود 200 و OK لكن الرسالة مجتلكش على الموبايل،');
    Logger.log('   يبقى AutoRemote استقبل الأمر لكن Tasker مش بينفّذه.');
    Logger.log('   الحل: راجع مهمة Tasker (فعل Send SMS + متغيّرات %arpar1 و %arpar2)');
  }
}

// 📊 يعرض آخر 20 سطر من السجل التشخيصي في اللوج
function showLastDebugLines() {
  try {
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var sheet = ss.getSheetByName('سجل تشخيص المندوبين');
    if (!sheet || sheet.getLastRow() <= 1) { Logger.log('السجل فاضي'); return; }
    var last = sheet.getLastRow();
    var start = Math.max(2, last - 19);
    var rows = sheet.getRange(start, 1, last - start + 1, 3).getValues();
    Logger.log('═══ آخر ' + rows.length + ' سطر ═══');
    rows.forEach(function(r) {
      Logger.log(r[0] + ' | ' + r[1] + ' | ' + r[2]);
    });
  } catch (e) {
    Logger.log('خطأ: ' + e.message);
  }
}

// 🔄 يعيد إرسال آخر رد فشل
function retryLastAgentReply(phone, message) {
  phone = phone || '01120372238';
  message = message || 'تجربة إعادة إرسال - صيدلية السوسي';
  var r = sendSMSViaAutoRemote(phone, message);
  Logger.log('النتيجة: كود=' + r.code + ' | رد=' + r.response);
}
// ==== MODULE 72_scan (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 📷 الجرد بالكاميرا — نسخة "هاند هيلد"
//
// إزاي اشتغلت الفكرة (اتأكدنا منها من ملصقات حقيقية):
//   • كل علبة عليها ملصق فيه باركود Code128-C = 8 أرقام
//   • الـ8 أرقام دي = عمود "code" في شيت المخزون (مش gtin)
//   • ⚠️ الملصق مفيهوش تاريخ صلاحية — علبتين بصلاحيتين مختلفتين
//     بيلبسوا نفس الملصق بالظبط. فالماسحة بتعرف الصنف مش الدفعة.
//
// عشان كده: الموظف يعدّي بسرعة، والشاشة توقف بس لو الصنف له أكتر
// من صلاحية مسجلة — ساعتها يوزّع الكمية بنفسه.
//
// 🔒 الجرد بيطلع تقرير بس — مبيكتبش أي حاجة في المخزون.
// ═══════════════════════════════════════════════════════════════════

var COUNT_SESSIONS_SHEET = 'جلسات الجرد';
var COUNT_LINES_SHEET    = 'سطور الجرد';

/* خريطة {كود الصيدلية: الصنف} — الأساس اللي الماسحة بتشتغل عليه.
   كاش نص ساعة: المخزون مبيتغيرش بالسرعة دي والجرد بياخد ساعات. */
function scanIndex_() {
  var hit = fxCacheGet_('fx_scan_index');
  if (hit) return hit;

  var sh = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
  if (!sh || sh.getLastRow() <= 1) return {};
  var lastCol = sh.getLastColumn();
  var hdr = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var ix = {};
  hdr.forEach(function (h, i) { ix[String(h || '').trim().toLowerCase()] = i; });
  if (ix['code'] === undefined) return {};
  var hasUnits = ix['units'] !== undefined;

  /* getDisplayValues مش getValues — عشان الأكواد متتحولش لأرقام
     وتتكسر بفواصل الآلاف زي ما حصل مع gtin. */
  var d = sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getDisplayValues();
  var map = {};

  d.forEach(function (r) {
    var code = String(r[ix['code']] || '').replace(/[^\d]/g, '');
    if (!code) return;

    var stock = parseFloat(String(r[ix['stock']]).replace(/,/g, '')) || 0;
    var price = parseFloat(String(r[ix['price']]).replace(/,/g, '')) || 0;

    /* الدفعات: multistock و multiexpire قوايم متوازية مفصولة بفاصلة */
    var batches = [];
    var mEx = String(r[ix['multiexpire']] || '').trim();
    var mSt = String(r[ix['multistock']]  || '').trim();
    if (mEx) {
      var ex = mEx.split(','), st = mSt ? mSt.split(',') : [];
      for (var i = 0; i < ex.length; i++) {
        var e = String(ex[i]).trim();
        if (!e || e === '0') continue;
        batches.push({ expire: e.substring(0, 10),
                       stock: parseFloat(String(st[i] || '').trim()) || 0 });
      }
    }
    if (!batches.length) {
      var one = String(r[ix['expire']] || '').trim().substring(0, 10);
      batches.push({ expire: (one && one !== '0') ? one : '', stock: stock });
    }

    /* عدد الأجزاء في العلبة (شرايط/أكياس/أمبولات).
       الرصيد متخزن بالعلبة، فـ0.9 في صنف units=10 معناها 9 أكياس.
       الموظف بيعدّ بالجزء والنظام بيحوّل — أنضف من إنه يكتب كسور. */
    var units = hasUnits
      ? (parseFloat(String(r[ix['units']] || '').replace(/,/g, '')) || 1) : 1;
    if (units < 1) units = 1;

    map[code] = {
      code: code,
      name: invCleanName_(r[ix['namear']]) || invCleanName_(r[ix['nameen']]) || 'صنف',
      price: price,
      stock: stock,
      units: units,
      cat: String(r[ix['category']] || '').trim(),
      batches: batches,
      multi: batches.length > 1        // ← ده اللي بيخلي الشاشة توقف
    };
  });

  fxCachePut_('fx_scan_index', map, 1800);
  return map;
}

function refreshScanIndex() {
  fxClearCache_('fx_scan_index');
  var m = scanIndex_();
  var n = Object.keys(m).length, multi = 0;
  Object.keys(m).forEach(function (k) { if (m[k].multi) multi++; });
  Logger.log('✅ اتحدّثت: ' + n + ' صنف · ' + multi + ' منهم بأكتر من صلاحية');
  return { ok: true, items: n, multi: multi };
}

/* بحث بالكود — بيتنادى مع كل مسحة */
function scanLookup(code) {
  try {
    var c = String(code || '').replace(/[^\d]/g, '');
    if (!c) return { ok: false, error: 'كود فاضي' };
    var m = scanIndex_();
    var it = m[c];
    if (!it) {
      /* أحيانًا الماسحة بتزود صفر في الأول أو تشيله */
      it = m[c.replace(/^0+/, '')] || m['0' + c];
    }
    if (!it) return { ok: true, found: false, code: c };
    return { ok: true, found: true, item: it };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* بحث بالاسم — للأصناف اللي ملصقها ضايع أو مقروش */
function scanSearch(q) {
  try {
    var needle = normalizeArabic(q || '');
    if (needle.length < 2) return { ok: true, results: [] };
    var m = scanIndex_(), out = [];
    Object.keys(m).forEach(function (k) {
      if (out.length >= 25) return;
      if (normalizeArabic(m[k].name).indexOf(needle) !== -1) out.push(m[k]);
    });
    return { ok: true, results: out };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
// ==== MODULE 73_doctors (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 🩺 بحث الدكاترة في المخزون — صفحة doctors.html
//
// • كل دكتور له كود خاص في شيت "الدكاترة" (كود | الاسم | التخصص | فعّال | آخر دخول).
//   إضافة دكتور = سطر جديد. إيقافه = اكتب "لا" في عمود فعّال.
// • بيرجّع بس: الاسم · المادة الفعالة · التصنيف · السعر · الحالة. مفيش تكلفة ولا كميات.
// • بحث تقريبي: لو في غلطة إملائية بيدوّر على أقرب أسماء.
// • الدكتور يقدر يجمّع أصناف في قائمة ويبعتها → شيت "طلبات الدكاترة" + تليجرام.
// • أي بحث مفيهوش صنف متوفر بيتسجل في شيت "بحث الدكاترة".
// ═══════════════════════════════════════════════════════════════════
var DOCTORS_SHEET = 'الدكاترة';
var DOCTOR_LOG_SHEET = 'بحث الدكاترة';
var DOCTOR_ORDERS_SHEET = 'طلبات الدكاترة';

function doctorNorm_(s) {
  return normalizeArabic(String(s || '')).toLowerCase().replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
}

/* بيرجّع {name, spec, row} للدكتور أو null. الكاش 5 دقايق. */
function doctorAuth_(key, touch) {
  var k = String(key || '').trim().toUpperCase();
  if (!k) return null;
  var cache = CacheService.getScriptCache();
  var map = null;
  try { var raw = cache.get('doc_map'); if (raw) map = JSON.parse(raw); } catch (e) {}
  if (!map) {
    map = {};
    var sh = getOrCreateSheet_(DOCTORS_SHEET, ['الكود', 'الاسم', 'التخصص', 'فعّال', 'آخر دخول']);
    var d = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues() : [];
    d.forEach(function (r, i) {
      var c = String(r[0] || '').trim();
      if (!c || /^(لا|no|n|0|false)$/i.test(String(r[3] || '').trim())) return;
      map[c.toUpperCase()] = { name: String(r[1] || '').trim() || 'دكتور', spec: String(r[2] || '').trim(), row: i + 2 };
    });
    cache.put('doc_map', JSON.stringify(map), 300);
  }
  var doc = map[k];
  if (!doc) return null;
  if (touch) {
    try {
      getOrCreateSheet_(DOCTORS_SHEET, []).getRange(doc.row, 5)
        .setValue(Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'));
    } catch (e) {}
  }
  return doc;
}

function doctorGate_(key, touch) {
  var cache = CacheService.getScriptCache();
  var fails = parseInt(cache.get('doc_fail') || '0', 10);
  if (fails >= 40) return { err: { ok: false, error: 'locked', msg: 'محاولات كتير — جرّب بعد شوية' } };
  var doc = doctorAuth_(key, touch);
  if (!doc) {
    cache.put('doc_fail', String(fails + 1), 600);
    return { err: { ok: false, error: 'bad_code', msg: 'الكود غلط' } };
  }
  return { doc: doc };
}

function doctorIndex_() {
  var hit = fxCacheGet_('fx_doc_index');
  if (hit) return hit;
  var sh = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
  if (!sh || sh.getLastRow() <= 1) return [];
  var lastCol = sh.getLastColumn();
  var hdr = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  var ix = {};
  hdr.forEach(function (h, i) { ix[String(h || '').trim().toLowerCase()] = i; });
  var d = sh.getRange(2, 1, sh.getLastRow() - 1, lastCol).getDisplayValues();
  var out = [];
  d.forEach(function (r) {
    var name = invCleanName_(r[ix['namear']]) || invCleanName_(r[ix['nameen']]);
    if (!name) return;
    var en = invCleanName_(r[ix['nameen']]) || '';
    var active = String(r[ix['activecomponent']] || '').trim();
    var stock = parseFloat(String(r[ix['stock']]).replace(/,/g, '')) || 0;
    var price = parseFloat(String(r[ix['price']]).replace(/,/g, '')) || 0;
    out.push({
      n: name, e: en, a: active, c: String(r[ix['category']] || '').trim(),
      p: price, s: stock,
      h: doctorNorm_(name + ' ' + en + ' ' + active),
      k: doctorNorm_(active).replace(/[^a-z؀-ۿ+ ]/g, '').trim()
    });
  });
  fxCachePut_('fx_doc_index', out, 1800);
  return out;
}

function doctorStatus_(stock) {
  if (stock <= 0) return 'out';
  if (stock < 2) return 'low';
  return 'ok';
}

/* مسافة التعديل بين كلمتين (بتقف بدري لو عدّت الحد) */
function doctorLev_(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  var prev = [], cur = [], i, j;
  for (j = 0; j <= b.length; j++) prev[j] = j;
  for (i = 1; i <= a.length; i++) {
    cur = [i];
    var rowMin = i;
    for (j = 1; j <= b.length; j++) {
      var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + c);
      if (cur[j] < rowMin) rowMin = cur[j];
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/* درجة التقارب لصنف: مجموع أصغر مسافة لكل كلمة بحث. null = بعيد */
function doctorFuzzyScore_(it, toks) {
  var words = it.h.split(' '), total = 0;
  for (var t = 0; t < toks.length; t++) {
    var tk = toks[t], allow = tk.length >= 7 ? 2 : (tk.length >= 4 ? 1 : 0), best = 99;
    if (it.h.indexOf(tk) !== -1) { best = 0; }
    else if (allow) {
      for (var w = 0; w < words.length && best > 0; w++) {
        var wd = words[w];
        if (!wd) continue;
        best = Math.min(best, doctorLev_(tk, wd, allow), doctorLev_(tk, wd.substring(0, tk.length), allow));
      }
    }
    if (best > allow) return null;
    total += best;
  }
  return total;
}

function doctorSearch(q, key) {
  try {
    var g = doctorGate_(key, q === '__check');
    if (g.err) return g.err;
    if (q === '__check') return { ok: true, results: [], doctor: g.doc.name, spec: g.doc.spec };
    var needle = doctorNorm_(q);
    if (needle.length < 2) return { ok: true, results: [] };
    var toks = needle.split(' ').filter(Boolean);
    var idx = doctorIndex_();
    var exact = idx.filter(function (it) {
      return toks.every(function (t) { return it.h.indexOf(t) !== -1; });
    });
    var sorter = function (a, b) {
      var sa = a.s > 0 ? 0 : 1, sb = b.s > 0 ? 0 : 1;
      return sa - sb || (a.n < b.n ? -1 : 1);
    };
    exact.sort(sorter);
    var hits = exact, fuzzy = false;
    if (exact.length < 5) {
      var seen = {}, extra = [];
      exact.forEach(function (it) { seen[it.n + '|' + it.p] = 1; });
      idx.forEach(function (it) {
        if (seen[it.n + '|' + it.p]) return;
        var sc = doctorFuzzyScore_(it, toks);
        if (sc !== null) extra.push({ it: it, sc: sc });
      });
      extra.sort(function (a, b) { return a.sc - b.sc || sorter(a.it, b.it); });
      if (extra.length) {
        fuzzy = !exact.length;
        hits = exact.concat(extra.slice(0, 15).map(function (x) { return x.it; }));
      }
    }
    var total = hits.length;
    hits = hits.slice(0, 40);
    var results = hits.map(function (it) {
      var st = doctorStatus_(it.s), alts = [];
      if (st === 'out' && it.k) {
        for (var i = 0; i < idx.length && alts.length < 3; i++) {
          var o = idx[i];
          if (o !== it && o.s > 0 && o.k === it.k) alts.push({ n: o.n, p: o.p, st: doctorStatus_(o.s) });
        }
      }
      return { n: it.n, e: it.e, a: it.a, c: it.c, p: it.p, st: st, alts: alts };
    });
    var anyAvail = results.some(function (r) { return r.st !== 'out'; });
    if (!anyAvail) {
      try {
        var lg = getOrCreateSheet_(DOCTOR_LOG_SHEET, ['التاريخ', 'الدكتور', 'البحث', 'النتيجة']);
        lg.appendRow([Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'), g.doc.name,
                      String(q).substring(0, 80), total ? 'غير متوفر' : 'مش في المخزون']);
      } catch (e2) {}
    }
    return { ok: true, results: results, total: total, fuzzy: fuzzy };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* الدكتور بيبعت قائمة أصناف للصيدلية. items = JSON [{n, q}] */
function doctorOrder(itemsJson, note, key) {
  try {
    var g = doctorGate_(key, false);
    if (g.err) return g.err;
    var items = JSON.parse(itemsJson || '[]');
    if (!Array.isArray(items) || !items.length) return { ok: false, msg: 'القائمة فاضية' };
    items = items.slice(0, 30).map(function (x) {
      return { n: String(x.n || '').substring(0, 80), q: Math.max(1, Math.min(99, parseInt(x.q, 10) || 1)) };
    });
    var cache = CacheService.getScriptCache();
    var ck = 'doc_ord_' + g.doc.row;
    var cnt = parseInt(cache.get(ck) || '0', 10);
    if (cnt >= 10) return { ok: false, msg: 'وصلت الحد المسموح، كلّم الصيدلية' };
    cache.put(ck, String(cnt + 1), 3600);

    var text = items.map(function (x) { return x.n + ' × ' + x.q; }).join('\n');
    var nt = String(note || '').substring(0, 300);
    var stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
    getOrCreateSheet_(DOCTOR_ORDERS_SHEET, ['التاريخ', 'الدكتور', 'الأصناف', 'ملاحظة', 'الحالة'])
      .appendRow([stamp, g.doc.name, text, nt, 'جديد']);
    try {
      /* حالة كل صنف دلوقتي في المخزون عشان الفريق يعرف يجهّز إيه */
      var st = {};
      try { doctorIndex_().forEach(function (it) { st[it.n] = it.s; }); } catch (e4) {}
      var lines = items.map(function (x) {
        var sv = st[x.n];
        var mark = sv === undefined ? '' : (sv > 0 ? '✅ ' : '❌ ');
        return mark + x.n + ' × ' + x.q;
      }).join('\n');
      var msg = '🩺 طلب جديد من د. ' + g.doc.name + (g.doc.spec ? ' (' + g.doc.spec + ')' : '') +
        '\n' + lines + (nt ? '\n📝 ' + nt : '') + '\n\n✅ متوفر · ❌ غير متوفر';
      sendTelegramStaff(msg, STAFF_GROUP);
      sendTelegramStaff(msg, PERSONAL_CHAT);
    } catch (e3) {}
    return { ok: true };
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}


/* ===== إدارة الدكاترة من الداشبورد (تبويب "دكاترة") ===== */
function doctorGenCode_() {
  var ch = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', c = 'D';
  for (var i = 0; i < 5; i++) c += ch.charAt(Math.floor(Math.random() * ch.length));
  return c;
}

function doctorAdmin(p) {
  try {
    var op = String(p.op || 'list');
    var sh = getOrCreateSheet_(DOCTORS_SHEET, ['الكود', 'الاسم', 'التخصص', 'فعّال', 'آخر دخول']);
    var cache = CacheService.getScriptCache();
    var rowNo = parseInt(p.row, 10) || 0;

    if (op === 'add') {
      var name = String(p.name || '').trim();
      if (!name) return { ok: false, msg: 'اكتب اسم الدكتور' };
      var code = String(p.code || '').trim().toUpperCase().replace(/\s+/g, '');
      var used = sh.getLastRow() > 1
        ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().map(function (r) { return String(r[0]).trim().toUpperCase(); })
        : [];
      if (!code) { do { code = doctorGenCode_(); } while (used.indexOf(code) !== -1); }
      else if (used.indexOf(code) !== -1) return { ok: false, msg: 'الكود ده مستخدم، اختار غيره' };
      sh.appendRow([code, name, String(p.spec || '').trim(), 'نعم', '']);
      cache.remove('doc_map');
      return { ok: true, code: code };
    }
    if (op === 'toggle') {
      if (rowNo < 2 || rowNo > sh.getLastRow()) return { ok: false, msg: 'سطر غلط' };
      var cur = String(sh.getRange(rowNo, 4).getDisplayValue()).trim();
      var off = /^(لا|no|n|0|false)$/i.test(cur);
      sh.getRange(rowNo, 4).setValue(off ? 'نعم' : 'لا');
      cache.remove('doc_map');
      return { ok: true, active: off };
    }
    if (op === 'done') {
      var osh = getOrCreateSheet_(DOCTOR_ORDERS_SHEET, ['التاريخ', 'الدكتور', 'الأصناف', 'ملاحظة', 'الحالة']);
      if (rowNo < 2 || rowNo > osh.getLastRow()) return { ok: false, msg: 'سطر غلط' };
      osh.getRange(rowNo, 5).setValue('تم');
      return { ok: true };
    }

    /* list */
    var docs = [];
    if (sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 5).getDisplayValues().forEach(function (r, i) {
        if (!String(r[0]).trim()) return;
        docs.push({ row: i + 2, code: String(r[0]).trim(), name: r[1], spec: r[2],
                    active: !/^(لا|no|n|0|false)$/i.test(String(r[3]).trim()), last: r[4] });
      });
    }
    var orders = [];
    var osh2 = getOrCreateSheet_(DOCTOR_ORDERS_SHEET, ['التاريخ', 'الدكتور', 'الأصناف', 'ملاحظة', 'الحالة']);
    var on = osh2.getLastRow() - 1;
    if (on > 0) {
      var from = Math.max(2, osh2.getLastRow() - 39);
      osh2.getRange(from, 1, osh2.getLastRow() - from + 1, 5).getDisplayValues().forEach(function (r, i) {
        orders.push({ row: from + i, at: r[0], doctor: r[1], items: r[2], note: r[3], status: r[4] });
      });
      orders.reverse();
    }
    var misses = [];
    var lsh = getOrCreateSheet_(DOCTOR_LOG_SHEET, ['التاريخ', 'الدكتور', 'البحث', 'النتيجة']);
    if (lsh.getLastRow() > 1) {
      var lf = Math.max(2, lsh.getLastRow() - 299), agg = {};
      lsh.getRange(lf, 1, lsh.getLastRow() - lf + 1, 4).getDisplayValues().forEach(function (r) {
        var k = doctorNorm_(r[2]); if (!k) return;
        var o = agg[k] || (agg[k] = { q: r[2], n: 0, last: '', result: r[3], doctors: {} });
        o.n++; o.last = r[0]; o.result = r[3]; if (r[1]) o.doctors[r[1]] = 1;
      });
      misses = Object.keys(agg).map(function (k) {
        var o = agg[k]; return { q: o.q, n: o.n, last: o.last, result: o.result, doctors: Object.keys(o.doctors).length };
      }).sort(function (a, b) { return b.n - a.n; }).slice(0, 20);
    }
    return { ok: true, doctors: docs, orders: orders, misses: misses };
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}
// ==== MODULE 74_orders (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 🛒 صفحة طلب النواقص — orders.html
// لما قفل اللوحة شغّال، أوامر الصفحة محتاجة الرقم السري زي باقي اللوحة.
// علامة "اتطلب" في Script Properties وبتتمسح لوحدها آخر اليوم (القاهرة).
// البوت بيعلّم بمفتاح الخاصية ORDERS_BOT_KEY — القيمة مش متكتوبة هنا.
// ═══════════════════════════════════════════════════════════════════

/* مفتاح البوت. الاتنشاء من الإعدادات > الصيانة عشان محدش يفتح محرر السكربت. */
function ordersBotOk_(k) {
  if (!k) return false;
  var saved = '';
  try { saved = PropertiesService.getScriptProperties().getProperty('ORDERS_BOT_KEY') || ''; } catch (e) { return false; }
  return !!saved && String(k) === saved;
}
function ensureOrdersBotKey_(regen) {
  var P = PropertiesService.getScriptProperties();
  var cur = P.getProperty('ORDERS_BOT_KEY') || '';
  if (regen || !cur) {
    cur = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40);
    P.setProperty('ORDERS_BOT_KEY', cur);
  }
  return { ok: true, key: cur, property: 'ORDERS_BOT_KEY' };
}

function ordMarkKey_(code, name) {
  var c = String(code || '').replace(/[^\d]/g, '');
  if (c) return 'c:' + c;
  var n = doctorNorm_(name);
  return n ? ('n:' + n) : '';
}
function ordMarksRaw_(P) {
  var n = parseInt(P.getProperty('ORD_MARKS_N') || '0', 10);
  if (n > 0) {
    var s = '';
    for (var i = 0; i < n && i < 12; i++) s += P.getProperty('ORD_MARKS_' + i) || '';
    return s;
  }
  return P.getProperty('ORD_MARKS') || '';
}
function ordMarksClear_(P) {
  var n = parseInt(P.getProperty('ORD_MARKS_N') || '0', 10);
  for (var i = 0; i < n && i < 12; i++) { try { P.deleteProperty('ORD_MARKS_' + i); } catch (e) {} }
  try { P.deleteProperty('ORD_MARKS_N'); } catch (e2) {}
  try { P.deleteProperty('ORD_MARKS'); } catch (e3) {}
}
/* يوم القاهرة. لو التاريخ اتغيّر العلامات القديمة بتتمسح ومش بتترجع. */
function ordMarksLoad_() {
  var P = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var raw = ordMarksRaw_(P);
  var o = null;
  try { o = raw ? JSON.parse(raw) : null; } catch (e) { o = null; }
  if (o && o.d === today) return { day: today, map: o.m || {}, stale: false };
  return { day: today, map: {}, stale: !!raw };
}
function ordMarksRead_() {
  var r = ordMarksLoad_();
  if (!r.stale) return r;
  var lock = LockService.getUserLock();
  try {
    if (lock.tryLock(4000)) {
      r = ordMarksLoad_();
      if (r.stale) ordMarksClear_(PropertiesService.getScriptProperties());
      try { lock.releaseLock(); } catch (eR) {}
      r.stale = false;
    }
  } catch (e) {}
  return r;
}
function ordMarksWrite_(map) {
  var P = PropertiesService.getScriptProperties();
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var json = JSON.stringify({ d: today, m: map || {} });
  var CHUNK = 7000, n = Math.max(1, Math.ceil(json.length / CHUNK));
  if (n > 8) return { ok: false, msg: 'علامات كتير أوي النهاردة' };
  var prev = parseInt(P.getProperty('ORD_MARKS_N') || '0', 10);
  for (var i = 0; i < n; i++) P.setProperty('ORD_MARKS_' + i, json.substring(i * CHUNK, (i + 1) * CHUNK));
  for (var j = n; j < prev; j++) { try { P.deleteProperty('ORD_MARKS_' + j); } catch (e) {} }
  P.setProperty('ORD_MARKS_N', String(n));
  try { P.deleteProperty('ORD_MARKS'); } catch (e2) {}
  return { ok: true, day: today };
}
function ordMarksPublic_(map) {
  var out = [];
  Object.keys(map || {}).forEach(function (k) {
    var m = map[k] || {};
    out.push({ key: k, code: m.code || '', name: m.name || '', wh: m.wh || '', qty: m.qty || 0, by: m.by || '', at: m.at || '' });
  });
  return out;
}
function ordersWithMarks_(out) {
  if (!out || out.ok === false) return out;
  try {
    var r = ordMarksRead_();
    out.day = r.day;
    out.marks = ordMarksPublic_(r.map);
  } catch (e) { out.marks = []; }
  return out;
}

/* تعليم "اتطلب" أو شيله. viaBot = النداء جاي بمفتاح البوت مش من الصفحة. */
function markOrdered_(p, viaBot) {
  p = p || {};
  var list = [];
  if (p.items) {
    var raw = p.items;
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (eJ) { return { ok: false, msg: 'القائمة مش مظبوطة' }; } }
    if (!Array.isArray(raw)) return { ok: false, msg: 'القائمة مش مظبوطة' };
    list = raw.slice(0, 80);
  } else list = [p];
  if (!list.length) return { ok: false, msg: 'ابعت كود الصنف أو اسمه' };

  /* قفل المستخدم، مش قفل السكربت. قفل السكربت واحد وبيتمسك دقايق في التريجر الحي
     (checkStaffOrders) ولقطة الساعة وقراية ملفات الدرايف، فـ tryLock(15000) كان بيرجع
     "مشغول — جرب تاني" حتى والمفتاح صح. علامات الطلب كتابة قصيرة، والقفل هنا يمنع كتابتين مع بعض. */
  var lock = LockService.getUserLock();
  try { if (!lock.tryLock(15000)) return { ok: false, msg: 'مشغول — جرب تاني' }; }
  catch (eL) { return { ok: false, msg: 'مشغول' }; }
  try {
    var loaded = ordMarksLoad_();
    if (loaded.stale) ordMarksClear_(PropertiesService.getScriptProperties());
    var map = loaded.stale ? {} : (loaded.map || {});
    var whoDefault = viaBot ? 'البوت' : 'اللوحة';
    var at = Utilities.formatDate(new Date(), 'Africa/Cairo', 'HH:mm');
    var any = false;
    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var key = ordMarkKey_(it.code, it.name);
      if (!key) continue;
      any = true;
      var on = !(it.on === 0 || it.on === '0' || it.on === false || it.on === 'false');
      if (!on) { delete map[key]; continue; }
      /* الصفحة بتعلّم من غير مخزن/كمية — متمسحش اللي البوت كتبه لو الحقل مش مبعوت */
      var prev = map[key] || {};
      var whIn = (it.wh != null) ? it.wh : ((it.store != null) ? it.store : ((it.warehouse != null) ? it.warehouse : null));
      var wh = whIn === null ? (prev.wh || '') : String(whIn).trim().slice(0, 80);
      var qty;
      if (it.qty === undefined || it.qty === null || it.qty === '') qty = prev.qty || 0;
      else { qty = parseFloat(it.qty); if (!isFinite(qty) || qty < 0) qty = 0; qty = Math.round(qty * 100) / 100; }
      var by = String(it.by || '').trim().slice(0, 40) || prev.by || whoDefault;
      map[key] = {
        code: String(it.code || prev.code || '').replace(/[^\d]/g, ''),
        name: String(it.name || prev.name || '').trim().slice(0, 120),
        wh: wh, qty: qty, by: by, at: at
      };
    }
    if (!any) return { ok: false, msg: 'ابعت كود الصنف أو اسمه' };
    var saved = ordMarksWrite_(map);
    if (!saved.ok) return saved;
    return { ok: true, day: saved.day, marks: ordMarksPublic_(map) };
  } catch (e) {
    return { ok: false, msg: e.message };
  } finally {
    try { lock.releaseLock(); } catch (e2) {}
  }
}

/* نسبة (سعر الصيدلي ÷ سعر الجمهور) لكل فئة من أصناف المخزون اللي فيها رصيد —
   بنستخدمها تقدير لو الصنف الناقص مفيهوش سعر صيدلي صريح. */
function ordersRatios_() {
  var hit = fxCacheGet_('fx_ord_ratios');
  if (hit) return hit;
  var out = { cat: {}, all: 0.8 };
  try {
    var sh = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
    var lastCol = sh.getLastColumn(), n = sh.getLastRow() - 1;
    if (n < 1) return out;
    var hdr = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0], ix = {};
    hdr.forEach(function (h, i) { ix[String(h || '').trim().toLowerCase()] = i; });
    if (ix['totnetcoast'] === undefined || ix['totprice'] === undefined) return out;
    var d = sh.getRange(2, 1, n, lastCol).getValues(), agg = {}, tc = 0, tp = 0;
    d.forEach(function (r) {
      var st = parseFloat(r[ix['stock']]) || 0, c = parseFloat(r[ix['totnetcoast']]) || 0, p = parseFloat(r[ix['totprice']]) || 0;
      if (st <= 0 || c <= 0 || p <= 0) return;
      var cat = String(r[ix['category']] || '').trim() || 'أخرى';
      var a = agg[cat] || (agg[cat] = { c: 0, p: 0 });
      a.c += c; a.p += p; tc += c; tp += p;
    });
    Object.keys(agg).forEach(function (k) { if (agg[k].p > 0) out.cat[k] = agg[k].c / agg[k].p; });
    if (tp > 0) out.all = tc / tp;
  } catch (e) {}
  fxCachePut_('fx_ord_ratios', out, 1800);
  return out;
}

/* نواقص جديدة من STOCK LIVE (بيتحدّث كل ~5 دقايق): قايمة النواقص الخارجية بتتأخر، فأي صنف اتباع في آخر dd يوم
   ورصيده خلص (ناقص) أو نزل تحت الحد الأدنى (قرب يخلص) ومش موجود في القايمة بيتضاف هنا. */
function ordLiveShortages_(dd) {
  var res = { zero: [], low: [] };
  try {
    var sh = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
    var lastCol = sh.getLastColumn(), n = sh.getLastRow() - 1;
    if (n < 1) return res;
    var hdr = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0], COL = {};
    hdr.forEach(function (h, i) { COL[String(h || '').trim().toLowerCase()] = i; });
    if (COL.stock === undefined || COL.lastselleddate === undefined) return res;
    var rows = sh.getRange(2, 1, n, lastCol).getDisplayValues();
    var cut = Utilities.formatDate(new Date(Date.now() - dd * 86400000), 'Africa/Cairo', 'yyyy-MM-dd');
    function f_(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : 0; }
    rows.forEach(function (r) {
      var last = String(r[COL.lastselleddate] || '');
      if (!/^\d{4}-\d{2}-\d{2}/.test(last) || last.slice(0, 10) < cut) return;   // مش بيتباع مؤخرًا
      var st = f_(r[COL.stock]), mn = COL.minstock !== undefined ? f_(r[COL.minstock]) : 0, df = COL.defaultstock !== undefined ? f_(r[COL.defaultstock]) : 0;
      var sec = st <= 0 ? 'zero' : (mn > 0 && st < mn ? 'low' : '');
      if (!sec) return;
      var name = String(r[COL.namear] || '').trim() || String(r[COL.nameen] || '').trim();
      if (!name || name === '.') return;
      res[sec].push({ name: name, code: COL.code !== undefined ? String(r[COL.code] || '').trim() : '',
                      shortage: Math.max(1, Math.ceil(Math.max(df, mn, 1) - Math.max(st, 0))),
                      price: COL.price !== undefined ? f_(r[COL.price]) : 0, stock: st, cat: invCat_(r, COL) });
    });
  } catch (e) {}
  return res;
}
/* رصيد حيّ من STOCK LIVE من غير كاش (فهرس المسح متكيّش 30 دقيقة) — عمودين بس عشان السرعة */
function ordLiveStock_() {
  var byCode = {}, byName = {}, minCode = {}, minName = {};
  try {
    var sh = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
    var lastCol = sh.getLastColumn(), n = sh.getLastRow() - 1;
    if (n < 1) return { byCode: byCode, byName: byName, minCode: minCode, minName: minName };
    var hdr = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0], ix = {};
    hdr.forEach(function (h, i) { ix[String(h || '').trim().toLowerCase()] = i; });
    if (ix['stock'] === undefined) return { byCode: byCode, byName: byName, minCode: minCode, minName: minName };
    function col_(k) { return ix[k] === undefined ? null : sh.getRange(2, ix[k] + 1, n, 1).getDisplayValues(); }
    /* الكود في قايمة النواقص ممكن يكون code أو id أو باركود — نسجّل التلاتة */
    var cSt = col_('stock'), cMin = col_('minstock'), cAr = col_('namear'), cEn = col_('nameen');
    var cKeys = ['code', 'id', 'gtin'].map(col_).filter(function (c) { return c; });
    for (var i = 0; i < n; i++) {
      var st = parseFloat(String(cSt[i][0]).replace(/,/g, '')) || 0;
      var mn = cMin ? (parseFloat(String(cMin[i][0]).replace(/,/g, '')) || 0) : 0;
      cKeys.forEach(function (c) {
        var code = String(c[i][0] || '').replace(/[^\d]/g, '');
        if (code && byCode[code] === undefined) { byCode[code] = st; minCode[code] = mn; }
      });
      [cAr, cEn].forEach(function (c) {
        if (!c) return;
        var k = doctorNorm_(c[i][0]);
        if (k && byName[k] === undefined) { byName[k] = st; minName[k] = mn; }
      });
    }
  } catch (e) {}
  return { byCode: byCode, byName: byName, minCode: minCode, minName: minName };
}

function ordersPage(code, days, fresh) {
  try {
    var dd = [3, 7, 14, 30].indexOf(parseInt(days, 10)) !== -1 ? parseInt(days, 10) : 7;
    var key = 'fx_ord_page_v9_' + dd;
    var hit = fresh ? null : fxCacheGet_(key);
    if (hit) return ordersWithMarks_(hit);

    var res = UrlFetchApp.fetch(SHORTAGE_SCRIPT_URL + '?action=getShortages&days=' + dd, { muteHttpExceptions: true });
    var d = JSON.parse(res.getContentText());
    if (!d || d.error) return { ok: false, msg: 'مقدرتش أجيب النواقص دلوقتي' };

    /* نضيف النواقص الجديدة من STOCK LIVE اللي القايمة الخارجية لسه ما شافتهاش */
    var liveAdded = 0;
    try {
      var seen = {};
      ['zero', 'low'].forEach(function (sec) {
        var cats = d[sec] && d[sec].categories;
        if (cats) Object.keys(cats).forEach(function (cat) { Object.keys(cats[cat]).forEach(function (co) { cats[cat][co].forEach(function (it) {
          var c0 = String(it.code || '').replace(/[^\d]/g, ''); if (c0) seen['c' + c0] = 1;
          var n0 = doctorNorm_(it.name); if (n0) seen['n' + n0] = 1;
        }); }); });
      });
      var ls = ordLiveShortages_(dd);
      ['zero', 'low'].forEach(function (sec) {
        ls[sec].forEach(function (it) {
          var c1 = String(it.code || '').replace(/[^\d]/g, ''), n1 = doctorNorm_(it.name);
          if ((c1 && seen['c' + c1]) || (n1 && seen['n' + n1])) return;
          if (c1) seen['c' + c1] = 1; if (n1) seen['n' + n1] = 1;
          d[sec] = d[sec] || {}; d[sec].categories = d[sec].categories || {};
          var cc = d[sec].categories[it.cat] = d[sec].categories[it.cat] || {};
          (cc['من المخزون مباشرة'] = cc['من المخزون مباشرة'] || []).push({ name: it.name, code: it.code, shortage: it.shortage, price: it.price, stock: it.stock });
          liveAdded++;
        });
      });
    } catch (eL) {}

    /* أسعار من المخزون كاحتياطي: بالكود الأول وبعدين بالاسم */
    var byCode = {}, byName = {};
    try { byCode = scanIndex_() || {}; } catch (e1) { byCode = {}; }
    var stByName = {};
    try { doctorIndex_().forEach(function (it) { if (!byName[it.h]) { byName[it.h] = it.p; stByName[it.h] = it.s; } }); } catch (e2) {}
    var liveSt = ordLiveStock_();
    var ratios = ordersRatios_() || { cat: {}, all: 0.8 };
    if (!ratios.cat) ratios.cat = {};
    /* salesVelocity_ الحيّة بترجّع items بالاسم = [كمية، إيراد السطر] + rev.
       نسخة أقدم بنفس الاسم كانت بتترجّع byCode/rev وبتتغطي، فالأرقام كانت صفر. */
    var vel = { days: 0, rev: 0, files: 0, items: null };
    try {
      var vv = salesVelocity_();
      if (vv && typeof vv === 'object') {
        vel = { days: vv.days || 0, rev: vv.rev || 0, files: vv.files || 0, items: vv.items || null };
      }
    } catch (e3) { vel = { days: 0, rev: 0, files: 0, items: null }; }
    var salesDays = vel.files > 0 ? (vel.days || 0) : 0;
    var openMs = {};   // مفتاح الصنف → أول ما ظهر ناقص (من سجل النواقص)
    try {
      var esh = getOrCreateSheet_(SHORT_EP_SHEET, SHORT_EP_HEAD), en = esh.getLastRow() - 1;
      if (en > 0) esh.getRange(2, 1, en, SHORT_EP_HEAD.length).getValues().forEach(function (r) {
        if (r[7] === 'قائم') openMs[String(r[0])] = Number(r[11]);
      });
    } catch (e4) {}
    var nowMs = new Date().getTime();

    function num_(v) { var x = parseFloat(String(v == null ? '' : v).replace(/,/g, '')); return isFinite(x) ? x : null; }
    /* بندوّر في حقول الصنف على السعر/التكلفة/الخصم بأسمائها مهما اتكتبت */
    function pick_(it, re, notRe) {
      var ks = Object.keys(it);
      for (var i = 0; i < ks.length; i++) {
        if (re.test(ks[i]) && !(notRe && notRe.test(ks[i]))) { var v = num_(it[ks[i]]); if (v !== null && v > 0) return v; }
      }
      return null;
    }

    var out = { ok: true, days: dd, at: Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'),
                sourceFields: null, estimated: 0, total: 0, restocked: 0, salesDays: salesDays,
                revPerDay: salesDays > 0 ? Math.round((vel.rev || 0) / salesDays) : 0, liveAdded: liveAdded };
    ['zero', 'low'].forEach(function (sec) {
      var by = {}, data = d[sec];
      if (data && data.categories) {
        Object.keys(data.categories).forEach(function (cat) {
          var comps = data.categories[cat];
          Object.keys(comps).forEach(function (co) {
            (by[co] = by[co] || []);
            comps[co].forEach(function (it) {
              if (!out.sourceFields) out.sourceFields = Object.keys(it);
              var q = Math.ceil(Number(it.shortage) - 1e-9);
              if (!isFinite(q) || q < 1) q = 1;

              var pub = pick_(it, /price|سعر|retail|sell|public|جمهور/i, /after|cost|coast|net|buy|purchase|disc/i);
              if (pub === null) {
                var sc = byCode[String(it.code || '').replace(/[^\d]/g, '')];
                pub = sc ? sc.price : (byName[doctorNorm_(it.name)] || null);
              }
              /* الرصيد الحالي: من الصنف نفسه لو موجود، وإلا من المخزون بالكود ثم بالاسم */
              var stk = null;
              var ks_ = Object.keys(it);
              for (var z = 0; z < ks_.length && stk === null; z++) {
                if (/stock|رصيد|qty|balance/i.test(ks_[z]) && !/max|min|need|short/i.test(ks_[z])) stk = num_(it[ks_[z]]);
              }
              /* الرصيد الحيّ من STOCK LIVE (بيتحدّث كل ~5 دقايق) — قايمة النواقص نفسها بتتحدّث أبطأ،
                 فلو الصنف دخل المخزون بعد آخر تصدير نشيله/نصحّح رصيده بدل ما يفضل ظاهر ناقص */
              var lc = String(it.code || '').replace(/[^\d]/g, ''), ln = doctorNorm_(it.name);
              var live = (lc && liveSt.byCode[lc] !== undefined) ? liveSt.byCode[lc]
                       : (liveSt.byName[ln] !== undefined ? liveSt.byName[ln] : null);
              live = (live === null || live === undefined || !isFinite(Number(live))) ? null : Number(live);
              var lmin = (lc && liveSt.byCode[lc] !== undefined) ? liveSt.minCode[lc] : (liveSt.byName[ln] !== undefined ? liveSt.minName[ln] : 0);
              if (live !== null) {
                if (sec === 'zero' && live > 0) { out.restocked++; return; }
                /* قرب يخلص: لو الرصيد الحيّ رجع للحد الأدنى أو أكتر يبقى دخل */
                if (sec === 'low' && lmin > 0 && live >= lmin && (stk === null || live > stk)) { out.restocked++; return; }
                if (stk !== null && live >= stk + Number(it.shortage || 0) - 1e-9 && live > stk) { out.restocked++; return; }
                if (stk === null || live > stk) stk = live;
              }
              var cost = pick_(it, /cost|coast|net|after|buy|purchase|صيدلي|تكلف/i, /total|tot_|sum/i), est = false;
              if (cost === null && pub) {
                var disc = pick_(it, /disc|خصم|margin|ربح/i);
                if (disc !== null && disc < 100) cost = pub * (1 - disc / 100);
                else { cost = pub * (ratios.cat[cat] || ratios.all); est = true; }
              }
              /* متوسط البيع اليومي (علبة/يوم) → إيراد معرّض للضياع كل يوم نقص.
                 المطابقة بالاسم زي كفاءة الطلبيات (نفس أعمدة الفاتورة: اسم 6/5، كمية 7، سعر 8). */
              var sold = null;
              if (vel.items) {
                var vh = velLookup_(vel, it.name);
                if (vh && vh.length) sold = vh[0];
              }
              var perDay = (sold !== null && salesDays > 0) ? Math.max(0, sold) / salesDays : null;
              var fk = String(it.code || it.name || '').trim();
              var hrs = openMs[fk] ? Math.round((nowMs - openMs[fk]) / 360000) / 10 : null;
              out.total++; if (est) out.estimated++;
              by[co].push({ n: String(it.name || ''), q: q, c: cat,
                            code: String(it.code || '').replace(/[^\d]/g, ''),
                            s: stk === null ? null : Math.round(stk * 100) / 100,
                            p: pub === null ? null : Math.round(pub * 100) / 100,
                            k: cost === null ? null : Math.round(cost * 100) / 100, e: est ? 1 : 0,
                            u: perDay === null ? null : Math.round(perDay * 100) / 100,
                            v: (perDay !== null && pub) ? Math.round(perDay * pub * 10) / 10 : null, h: hrs });
            });
          });
        });
      }
      out[sec] = Object.keys(by).map(function (co) { return { co: co, items: by[co] }; })
        .sort(function (a, b) { return b.items.length - a.items.length; });
    });
    fxCachePut_(key, out, 300);
    return ordersWithMarks_(out);
  } catch (e) {
    return { ok: false, msg: e.message + ' @ ' + String(e.stack || '').split('\n').slice(0, 2).join(' | ') };
  }
}
// Read-only NOVA purchasing feed. Owner PIN is verified in doPost; no stock writes.
function novaPurchasingFeed_() {
  var hit = fxCacheGet_('nova_purchasing_feed_v1');
  if (hit) return hit;
  var sheet = SpreadsheetApp.openById(STOCK_SHEET_ID).getSheets()[0];
  if (!sheet || sheet.getLastRow() < 2) return { ok: false, error: 'stock-empty' };
  var cols = {}, headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  headers.forEach(function (v, i) { cols[String(v || '').trim().toLowerCase()] = i; });
  if (cols.stock === undefined || cols.code === undefined) return { ok: false, error: 'stock-columns-missing' };
  function num(v) { if (v === null || v === undefined || String(v).trim() === '') return null; var n = Number(String(v).replace(/,/g, '')); return isFinite(n) ? n : null; }
  var velocity = null;
  try { velocity = salesVelocity_(); } catch (ignore) {}
  var observedDays = velocity && velocity.files > 0 && velocity.days > 0 ? Number(velocity.days) : 0;
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getDisplayValues();
  var items = rows.map(function (r) {
    function value(k) { return cols[k] === undefined ? '' : r[cols[k]]; }
    var code = String(value('code') || '').trim(), ar = String(value('namear') || '').trim(), en = String(value('nameen') || '').trim();
    if (!code || (!ar && !en)) return null;
    var sold = null;
    try { var v = observedDays ? velLookup_(velocity, ar || en) : null; if (v && v.length) sold = num(v[0]); } catch (ignore2) {}
    return { id: String(value('id') || code), code: code, gtin: String(value('gtin') || '').trim(), name: ar || en, nameEn: en,
      stock: num(value('stock')), minStock: num(value('minstock')), idealStock: num(value('defaultstock')),
      unit: 'pack', units: num(value('units')), publicPrice: num(value('price')), lastSoldAt: String(value('lastselleddate') || ''),
      dailySales: sold === null || !observedDays ? null : Math.max(0, sold) / observedDays, observedDays: observedDays };
  }).filter(function (x) { return x !== null; });
  var modified = null;
  try { modified = DriveApp.getFileById(STOCK_SHEET_ID).getLastUpdated().toISOString(); } catch (ignore3) {}
  var out = { ok: true, schemaVersion: 1, source: 'STOCK LIVE', sourceUpdatedAt: modified, generatedAt: new Date().toISOString(), observedDays: observedDays, items: items };
  fxCachePut_('nova_purchasing_feed_v1', out, 120);
  return out;
}

// ==== MODULE 75_count_shortage (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// 📈 كفاءة الطلبيات — سجل النواقص
//
// النظام مبيحتفظش بتاريخ النواقص، فبنسجّله إحنا: كل ساعتين-تلاتة (مع لقطة
// الساعة) بناخد صورة من قايمة النواقص، وكل صنف بيتسجّل له "فترة نقص":
// أول ما ظهر → أول ما اختفى (اتطلب أو اتوفّر). من الفترات دي بنقيس:
//   • متوسط مدة بقاء الصنف ناقص
//   • الأصناف ناقصة من أكتر من 3 أيام (لسه مطلبتش)
//   • الأصناف اللي بتخلص بتكرار (حد الطلب واطي)
//   • عدد الناقص يوميًا (اتجاه)
// ⚠️ الأرقام بتبدأ تبقى مفهومة بعد 3-7 أيام من أول تسجيل.
// ═══════════════════════════════════════════════════════════════════
var SHORT_EP_SHEET = 'سجل النواقص';
var SHORT_DAILY_SHEET = 'سجل النواقص اليومي';
var SHORT_EP_HEAD = ['المفتاح', 'الصنف', 'القسم', 'الشركة', 'النوع', 'أول ظهور', 'آخر ظهور', 'الحالة',
                     'انتهى', 'المدة (ساعات)', 'أقصى كمية', 'أول ظهور ms', 'انتهى ms', 'بداية الصفر ms'];

function shortFmt_(ms) { return Utilities.formatDate(new Date(ms), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'); }

/* بيتأكد إن الشيت فيه كل الأعمدة (لو اتعمل بنسخة أقدم) */
function shortEpSheet_() {
  var sh = getOrCreateSheet_(SHORT_EP_SHEET, SHORT_EP_HEAD);
  if (sh.getMaxColumns() < SHORT_EP_HEAD.length) sh.insertColumnsAfter(sh.getMaxColumns(), SHORT_EP_HEAD.length - sh.getMaxColumns());
  if (String(sh.getRange(1, SHORT_EP_HEAD.length).getDisplayValue()) !== SHORT_EP_HEAD[SHORT_EP_HEAD.length - 1])
    sh.getRange(1, 1, 1, SHORT_EP_HEAD.length).setValues([SHORT_EP_HEAD]);
  return sh;
}

function logShortageSnapshot_(force) {
  var cache = CacheService.getScriptCache();
  if (!force && cache.get('short_log_t')) return { ok: true, skipped: true };

  var res = UrlFetchApp.fetch(SHORTAGE_SCRIPT_URL + '?action=getShortages&days=7', { muteHttpExceptions: true });
  var d = JSON.parse(res.getContentText());
  if (!d || d.error) return { ok: false, msg: 'مقدرتش أجيب النواقص' };

  var cur = {}, nZero = 0, nLow = 0;
  ['zero', 'low'].forEach(function (sec) {
    var data = d[sec];
    if (!data || !data.categories) return;
    Object.keys(data.categories).forEach(function (cat) {
      var comps = data.categories[cat];
      Object.keys(comps).forEach(function (co) {
        comps[co].forEach(function (it) {
          var k = String(it.code || it.name || '').trim();
          if (!k) return;
          var q = Math.ceil(Number(it.shortage) - 1e-9); if (!isFinite(q) || q < 1) q = 1;
          if (cur[k]) { if (sec === 'zero') cur[k].sec = 'zero'; cur[k].q = Math.max(cur[k].q, q); return; }
          cur[k] = { k: k, name: String(it.name || ''), cat: cat, co: co, sec: sec, q: q };
          if (sec === 'zero') nZero++; else nLow++;
        });
      });
    });
  });

  var sh = shortEpSheet_();
  var n = sh.getLastRow() - 1;
  var rows = n > 0 ? sh.getRange(2, 1, n, SHORT_EP_HEAD.length).getValues() : [];
  var now = new Date().getTime(), nowS = shortFmt_(now);
  var openCount = 0, seen = {};
  rows.forEach(function (r) { if (r[7] === 'قائم') openCount++; });

  /* حماية: قايمة فاضية فجأة مع نواقص كتير مفتوحة = غالبًا عطل مش حقيقة */
  var closeAllowed = !(Object.keys(cur).length === 0 && openCount > 5);

  rows.forEach(function (r) {
    if (r[7] !== 'قائم') return;
    var k = String(r[0]);
    if (cur[k]) {
      seen[k] = true;
      r[6] = nowS;
      if (cur[k].sec === 'zero') { r[4] = 'خلص خالص'; if (!Number(r[13])) r[13] = now; }
      r[10] = Math.max(Number(r[10]) || 0, cur[k].q);
    } else if (closeAllowed) {
      r[7] = 'انتهى'; r[8] = nowS; r[12] = now;
      r[9] = Math.round((now - Number(r[11])) / 360000) / 10;
    }
  });
  Object.keys(cur).forEach(function (k) {
    if (seen[k]) return;
    var c = cur[k];
    rows.push([k, c.name, c.cat, c.co, c.sec === 'zero' ? 'خلص خالص' : 'قرب يخلص', nowS, nowS, 'قائم', '', '', c.q, now, '',
               c.sec === 'zero' ? now : '']);
  });
  /* نشيل الفترات المنتهية الأقدم من 180 يوم */
  var cutoff = now - 180 * 86400000;
  rows = rows.filter(function (r) { return r[7] === 'قائم' || (Number(r[12]) || now) >= cutoff; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, SHORT_EP_HEAD.length).clearContent();
  if (rows.length) sh.getRange(2, 1, rows.length, SHORT_EP_HEAD.length).setValues(rows);

  /* العدد اليومي: صف لكل يوم بيتحدّث بآخر لقطة */
  var dsh = getOrCreateSheet_(SHORT_DAILY_SHEET, ['التاريخ', 'خلص خالص', 'قرب يخلص']);
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var last = dsh.getLastRow();
  if (last > 1 && String(dsh.getRange(last, 1).getDisplayValue()).trim() === today) {
    dsh.getRange(last, 2, 1, 2).setValues([[nZero, nLow]]);
  } else dsh.appendRow([today, nZero, nLow]);

  cache.put('short_log_t', '1', 10200);   // ~2.8 ساعة
  try { salesVelocity_(); } catch (eV) { Logger.log('خطأ سرعة البيع: ' + eV.message); }   // يسخّن الكاش
  return { ok: true, zero: nZero, low: nLow, open: Object.keys(cur).length, closed: closeAllowed };
}

/* سرعة بيع كل صنف من ملفات المبيعات (آخر 28 يوم). بنستخدمها نقدّر المبيعات
   اللي ضاعت وقت ما الصنف كان خالص. الكاش 5.8 ساعة. */
function salesVelocity_() {
  var hit = fxCacheGet_('fx_sales_vel3');
  if (hit) return hit;
  var DAYS = 28, folder = DriveApp.getFolderById(SALES_FOLDER), tz = 'Africa/Cairo', now = new Date();
  var items = {}, filesRead = 0;
  for (var i = 0; i < DAYS; i++) {
    var ds = Utilities.formatDate(new Date(now.getTime() - i * 86400000), tz, 'yyyy-MM-dd');
    var it = folder.getFilesByName('sales' + ds + '.txt');
    if (!it.hasNext()) continue;
    var content = it.next().getBlob().getDataAsString('UTF-8');
    if (!content) continue;
    filesRead++;
    var rx = /VALUES\s*\(((?:&#\d+;|[^;])+)\)/g, m;
    while ((m = rx.exec(content)) !== null) {
      var tuples = extractTuples('(' + m[1] + ')');
      for (var t = 0; t < tuples.length; t++) {
        try {
          var v = parseValues(tuples[t]);
          if (!v || v.length < 50) continue;
          if ((v[2] ? v[2].trim() : '') !== 'sale') continue;
          var nm = doctorNorm_(v[6] || v[5] || '');
          var q = parseFloat(v[7]) || 0, p = parseFloat(v[8]) || 0;
          if (!nm || q <= 0) continue;
          var o = items[nm] || (items[nm] = { q: 0, r: 0 });
          o.q += q; o.r += q * p;
          var alt = doctorNorm_(v[5] || '');
          if (alt && alt !== nm && !items[alt]) items[alt] = o;   // نفس الكائن تحت اسم تاني
        } catch (e) { continue; }
      }
    }
  }
  /* الاسم البديل بيشاور لنفس الكائن — نجمع الإيراد مرة واحدة قبل ما النسخ تتفصل في الكاش */
  var rev = 0;
  Object.keys(items).forEach(function (k) {
    var o = items[k];
    if (!o || o._counted) return;
    o._counted = 1;
    rev += o.r || 0;
  });
  /* الكاش بيتخزن كنص — الكائنات المشتركة بتتفصل، فبنخزّن كل اسم بقيمته */
  var flat = {};
  Object.keys(items).forEach(function (k) { flat[k] = [Math.round(items[k].q * 100) / 100, Math.round(items[k].r)]; });
  var out = { days: DAYS, files: filesRead, items: flat, rev: Math.round(rev) };
  fxCachePut_('fx_sales_vel3', out, 20800);
  return out;
}

/* بيدوّر على الصنف في سرعة البيع: بالاسم بالظبط، وبعدين كل كلمات الاسم موجودة */
function velLookup_(vel, name) {
  if (!vel || !vel.items) return null;
  var nm = doctorNorm_(name);
  if (!nm) return null;
  if (vel.items[nm]) return vel.items[nm];
  var toks = nm.split(' ').filter(function (t) { return t.length >= 2; });
  if (!toks.length) return null;
  var best = null;
  Object.keys(vel.items).forEach(function (k) {
    if (toks.every(function (t) { return k.indexOf(t) !== -1; })) {
      if (!best || vel.items[k][0] > best[0]) best = vel.items[k];
    }
  });
  return best;
}

function orderEfficiency(days) {
  try {
    var dd = Math.max(3, Math.min(90, parseInt(days, 10) || 7));
    var now = new Date().getTime(), from = now - dd * 86400000;
    var sh = shortEpSheet_();
    var n = sh.getLastRow() - 1;
    var rows = n > 0 ? sh.getRange(2, 1, n, SHORT_EP_HEAD.length).getValues() : [];
    var firstMs = null;
    rows.forEach(function (r) { var f = Number(r[11]); if (f && (firstMs === null || f < firstMs)) firstMs = f; });

    var inP = rows.filter(function (r) { return r[7] === 'قائم' || (Number(r[12]) || 0) >= from; });
    var closed = inP.filter(function (r) { return r[7] === 'انتهى'; });
    var hrs = closed.map(function (r) { return Number(r[9]) || 0; }).sort(function (a, b) { return a - b; });
    var avg = hrs.length ? hrs.reduce(function (a, b) { return a + b; }, 0) / hrs.length : null;
    var med = hrs.length ? hrs[Math.floor(hrs.length / 2)] : null;

    var open = rows.filter(function (r) { return r[7] === 'قائم'; }).map(function (r) {
      return { name: r[1], co: r[3], type: r[4], hours: Math.round((now - Number(r[11])) / 360000) / 10, q: r[10] };
    }).sort(function (a, b) { return b.hours - a.hours; });
    var stale = open.filter(function (o) { return o.hours > 72; });

    var rep = {};
    inP.forEach(function (r) {
      var k = String(r[0]); var o = rep[k] || (rep[k] = { name: r[1], co: r[3], n: 0 });
      o.n++;
    });
    var repeat = Object.keys(rep).map(function (k) { return rep[k]; })
      .filter(function (o) { return o.n >= 2; }).sort(function (a, b) { return b.n - a.n; }).slice(0, 10);

    var dsh = getOrCreateSheet_(SHORT_DAILY_SHEET, ['التاريخ', 'خلص خالص', 'قرب يخلص']);
    var dn = dsh.getLastRow() - 1, series = [];
    if (dn > 0) {
      series = dsh.getRange(Math.max(2, dsh.getLastRow() - dd + 1), 1, Math.min(dn, dd), 3).getDisplayValues()
        .map(function (r) { return { date: r[0], zero: Number(r[1]) || 0, low: Number(r[2]) || 0 }; });
    }
    var trend = null;
    if (series.length >= 4) {
      var h = Math.floor(series.length / 2);
      var a1 = series.slice(0, h).reduce(function (a, x) { return a + x.zero; }, 0) / h;
      var a2 = series.slice(h).reduce(function (a, x) { return a + x.zero; }, 0) / (series.length - h);
      trend = Math.round((a2 - a1) * 10) / 10;   // موجب = النواقص بتزيد
    }
    /* المبيعات الضايعة: أيام ما كان الصنف خالص (جوه الفترة) × متوسط بيعه اليومي × سعر البيع */
    var lost = { value: 0, units: 0, items: [], zeroEpisodes: 0, matched: 0, velFiles: 0 };
    try {
      var vel = salesVelocity_(); lost.velFiles = vel.files;
      var agg = {};
      inP.forEach(function (r) {
        var z = Number(r[13]); if (!z) return;
        lost.zeroEpisodes++;
        var end = r[7] === 'قائم' ? now : (Number(r[12]) || now);
        var daysOut = (end - Math.max(z, from)) / 86400000;
        if (daysOut <= 0) return;
        var v = velLookup_(vel, r[1]);
        if (!v) return;
        lost.matched++;
        var perDay = v[0] / vel.days, price = v[0] > 0 ? v[1] / v[0] : 0;
        var units = perDay * daysOut, value = units * price;
        var key = String(r[0]);
        var a = agg[key] || (agg[key] = { name: r[1], co: r[3], daysOut: 0, perDay: perDay, units: 0, value: 0 });
        a.daysOut += daysOut; a.units += units; a.value += value;
        lost.value += value; lost.units += units;
      });
      lost.items = Object.keys(agg).map(function (k) { var a = agg[k];
        return { name: a.name, co: a.co, daysOut: Math.round(a.daysOut * 10) / 10, perDay: Math.round(a.perDay * 10) / 10,
                 units: Math.round(a.units), value: Math.round(a.value) }; })
        .sort(function (a, b) { return b.value - a.value; }).slice(0, 10);
      lost.value = Math.round(lost.value); lost.units = Math.round(lost.units);
    } catch (eL) { lost.error = eL.message; }
    var collectedDays = firstMs ? Math.floor((now - firstMs) / 86400000) : 0;
    return { ok: true, days: dd, collectedDays: collectedDays, since: firstMs ? shortFmt_(firstMs) : '',
             episodes: inP.length, closed: closed.length, avgHours: avg === null ? null : Math.round(avg * 10) / 10,
             medHours: med, openNow: open.length, stale: stale.length, oldest: open.slice(0, 10),
             repeat: repeat, series: series, trend: trend, lost: lost };
  } catch (e) {
    return { ok: false, msg: e.message };
  }
}

/* حفظ الجرد. بيتبعت دفعة واحدة من الموبايل لما الموظف يدوس "خلّصت".
   بيتخزن محليًا على الموبايل قبل كده، فقطع النت مبيضيعش الشغل. */
function saveCountSession(payload) {
  try {
    var data = (typeof payload === 'string') ? JSON.parse(payload) : payload;
    var lines = data.lines || [];
    if (!lines.length) return { ok: false, error: 'الجرد فاضي' };

    var now = new Date();
    var stamp = Utilities.formatDate(now, 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    var id = data.sessionId || ('J' + now.getTime());
    var who = String(data.by || '').trim();
    var title = String(data.title || 'جرد').trim();

    var idx = scanIndex_();
    var rows = [], diffCount = 0, diffValue = 0, counted = 0;

    lines.forEach(function (L) {
      var code = String(L.code || '').replace(/[^\d]/g, '');
      var it = idx[code] || null;
      var expire = String(L.expire || '').trim();
      var qty = parseFloat(L.qty) || 0;
      counted += qty;

      /* رصيد السيستم للدفعة دي تحديدًا — مش الصنف كله.
         لو الموبايل بعت الرصيد اللي كان قدامه وقت العدّ (من لقطة المخزون)
         بنستخدمه هو — لأن الرصيد وقت الحفظ ممكن يكون اتغيّر بالبيع
         وساعتها الفرق بيبقى وهمي. */
      var sys = 0;
      var hasClientSys = (L.sys !== undefined && L.sys !== null && L.sys !== '' &&
                          isFinite(parseFloat(L.sys)) && String(L.snapAt || '') !== '');
      if (hasClientSys) {
        sys = parseFloat(L.sys);
      } else if (it) {
        if (expire) {
          it.batches.forEach(function (b) { if (b.expire === expire) sys += b.stock; });
        } else {
          sys = it.stock;
        }
      }
      var diff = qty - sys;
      var price = it ? it.price : 0;
      if (Math.abs(diff) > 0.001) { diffCount++; diffValue += diff * price; }

      rows.push([
        stamp, id, title, who,
        code, it ? it.name : '⚠️ صنف مش معروف',
        expire || '—',
        sys, qty, diff,
        Math.round(diff * price * 100) / 100,
        it ? it.cat : '',
        L.isNewBatch ? 'صلاحية زيادة' : '',
        String(L.snapAt || '')          /* وقت لقطة الأرصدة اللي اتقارن بيها */
      ]);
    });

    var lsh = getOrCreateSheet_(COUNT_LINES_SHEET, [
      'الوقت','رقم الجلسة','العنوان','الموظف','الكود','الصنف',
      'الصلاحية','رصيد السيستم','العد الفعلي','الفرق','قيمة الفرق','الفئة','ملاحظة'
    ]);
    if (String(lsh.getRange(1, 14).getValue() || '') !== 'وقت اللقطة') lsh.getRange(1, 14).setValue('وقت اللقطة');
    lsh.getRange(lsh.getLastRow() + 1, 1, rows.length, 14).setValues(rows);

    var ssh = getOrCreateSheet_(COUNT_SESSIONS_SHEET, [
      'الوقت','رقم الجلسة','العنوان','الموظف','عدد السطور','إجمالي العلب','سطور فيها فرق','قيمة الفروقات'
    ]);
    ssh.appendRow([stamp, id, title, who, rows.length, counted, diffCount,
                   Math.round(diffValue * 100) / 100]);

    sendTelegramStaff(
      '📋 جرد جديد اتسجّل\n' + SEP + '\n' +
      'العنوان: ' + title + '\n' + (who ? ('الموظف: ' + who + '\n') : '') +
      'أصناف: ' + rows.length + ' · علب: ' + Math.round(counted) + '\n' +
      'فيها فرق: ' + diffCount + ' صنف\n' +
      'قيمة الفروقات: ' + Math.round(diffValue) + ' جنيه',
      PERSONAL_CHAT
    );

    removeOpenCount_(id);   // اتقفل خلاص، يتشال من الشغالة

    return { ok: true, sessionId: id, lines: rows.length,
             diffCount: diffCount, diffValue: Math.round(diffValue) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* تقرير جلسة — الفروقات مرتبة بالأغلى */
function getCountReport(sessionId) {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_LINES_SHEET);
    if (!sh || sh.getLastRow() <= 1) return { ok: true, lines: [] };
    var d = sh.getRange(2, 1, sh.getLastRow() - 1, 13).getValues();
    var out = [];
    d.forEach(function (r) {
      if (sessionId && String(r[1]) !== String(sessionId)) return;
      out.push({
        code: String(r[4]), name: r[5], expire: r[6],
        sys: parseFloat(r[7]) || 0, counted: parseFloat(r[8]) || 0,
        diff: parseFloat(r[9]) || 0, diffValue: parseFloat(r[10]) || 0,
        cat: r[11], note: r[12]
      });
    });
    out.sort(function (a, b) { return Math.abs(b.diffValue) - Math.abs(a.diffValue); });
    return { ok: true, sessionId: sessionId || 'الكل', lines: out };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function getCountSessions() {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_SESSIONS_SHEET);
    if (!sh || sh.getLastRow() <= 1) return { ok: true, sessions: [] };
    var d = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues();
    var out = d.map(function (r) {
      return { at: r[0], id: String(r[1]), title: r[2], by: r[3],
               lines: r[4], units: r[5], diffCount: r[6], diffValue: r[7] };
    }).reverse();
    return { ok: true, sessions: out };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* 🩺 فحص جاهزية الجرد — شغّلها قبل ما تبدأ */
function diagnoseScanReady() {
  var m = scanIndex_();
  var codes = Object.keys(m);
  var inStock = 0, multi = 0, noExp = 0, batches = 0, bad = 0;

  /* ⚠️ النسبة بتتحسب على الأصناف اللي فيها رصيد بس.
     الأصناف الصفر معندهاش دفعات أصلاً، فلو حسبناها كانت هتنزّل
     النسبة كذب وتخلينا نبني تصميم غلط.

     ملحوظة: الأصناف الصفر بتفضل موجودة في خريطة المسح عن قصد —
     لو الموظف لقى على الرف صنف السيستم شايفه صفر، لازم الماسحة
     تعرفه وتسجّل "السيستم 0 · عدّيت 2". دي من أهم نتائج الجرد. */
  codes.forEach(function (k) {
    var it = m[k];
    if (!/^\d{6,14}$/.test(k)) bad++;
    if (it.stock <= 0) return;
    inStock++;
    if (it.multi) { multi++; batches += it.batches.length; }
    if (!it.batches[0].expire) noExp++;
  });
  var pct = inStock ? Math.round(multi / inStock * 100) : 0;
  Logger.log('════ جاهزية الجرد ════');
  Logger.log('إجمالي الأصناف       : ' + codes.length);
  Logger.log('فيها رصيد            : ' + inStock + '  ← الأساس اللي بنحسب عليه');
  Logger.log('أكواد شكلها غلط      : ' + bad);
  Logger.log('بأكتر من صلاحية      : ' + multi + ' (' + pct + '% من اللي فيها رصيد · ' + batches + ' دفعة)');
  Logger.log('من غير صلاحية مسجلة  : ' + noExp);
  Logger.log('');
  Logger.log('👉 "بأكتر من صلاحية" = الأصناف اللي الشاشة هتوقف عندها.');
  var ex = codes.filter(function (k) { return m[k].multi && m[k].stock > 0; }).slice(0, 5);
  ex.forEach(function (k) {
    Logger.log('  ' + k + ' ' + m[k].name + ' → ' +
      m[k].batches.map(function (b) { return b.expire + '×' + b.stock; }).join('  '));
  });
  return { ok: true, total: codes.length, inStock: inStock,
           multi: multi, multiPct: pct, batches: batches, noExp: noExp, bad: bad };
}

/* 🩺 قياس زمن بناء اللقطة — بيقيس كل جزء لوحده.
   سبب وجودها: buildSnapshot بتحسب التلاتة في نداء واحد، وسقف
   Apps Script 6 دقايق. لو المجموع قرب من السقف، اللقطة بتتقطع
   وتفضل "لسه متبنيتش" من غير أي رسالة خطأ. */
function timeSnapshot() {
  var out = { ok: true, parts: [], total: 0, limit: 360 };
  function step(name, fn) {
    var t0 = Date.now(), r = null, err = '';
    try { r = fn(); } catch (e) { err = e.message; }
    var secs = Math.round((Date.now() - t0) / 1000);
    out.total += secs;
    out.parts.push({
      name: name, secs: secs,
      ok: !err && r && r.ok !== false,
      detail: err ? err : (r && r.ok !== false ? 'تمام' : 'رجع فاضي')
    });
    return r;
  }

  var d = step('الديون',    function () { return getDebtsData(); });
  if (d && d.ok) out.parts[0].detail = d.count + ' مدين';

  var i = step('المخزون',   function () { return getInventoryAging_uncached(); });
  if (i && i.ok) out.parts[1].detail = i.sku_in_stock + ' صنف فيه رصيد';

  var a = step('المندوبين', function () { return getAgentsData(); });
  if (a && a.ok) out.parts[2].detail = a.agents.length + ' مندوب';

  out.tooSlow = out.total > 300;
  out.willFail = out.total > 360;
  return out;
}

/* 🧪 اختبار سريع للتخزين الجديد — بيكتب ويقرا حاجة صغيرة.
   لو نجحت، يبقى اللقطة الحقيقية هتنجح أكيد. شغّلها قبل buildSnapshot
   عشان توفّر دقيقتين انتظار لو فيه مشكلة. */
function testSnapStorage() {
  try {
    var probe = { ok: true, hello: 'اختبار', when: new Date().toISOString(), pad: '' };
    for (var i = 0; i < 60; i++) probe.pad += 'ابجدهوز';   // نجرب التقسيم كمان
    var kb = snapSave_('__test__', probe);
    var back = snapLoad_('__test__');
    fxClearCache_('snap___test__');
    if (back && back.hello === 'اختبار') {
      Logger.log('✅ التخزين شغال — كتبنا وقرينا ' + kb + ' ك.ب بنجاح');
      Logger.log('   دلوقتي شغّل buildSnapshot عادي.');
      return { ok: true, kb: kb };
    }
    Logger.log('❌ اتكتب بس القراءة رجعت غلط');
    return { ok: false };
  } catch (e) {
    Logger.log('❌ فشل: ' + e.message);
    return { ok: false, error: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// 📋 الجرود الشغالة — محفوظة على السيرفر مش على موبايل الموظف
//
// المشكلة اللي بتحلها: النسخة الأولى كانت بتحفظ الجرد في
// localStorage. يعني الجرد حبيس الموبايل اللي بدأه — مفيش زميل
// يكمّله، ولو الموبايل ضاع الشغل يضيع، وإنت من بعيد مش شايف
// إن فيه جرد شغال أصلاً.
//
// دلوقتي بيتحفظ كل 10 مسحات في شيت، وأي موبايل يفتح scan.html
// يلاقي الجرود الشغالة كلها ويكمّل في أي واحد.
// ═══════════════════════════════════════════════════════════════════

var COUNT_OPEN_SHEET = 'جرود شغالة';

function openCountSheet_() {
  var sh = getOrCreateSheet_(COUNT_OPEN_SHEET,
    ['رقم الجلسة', 'العنوان', 'الموظف', 'بدأ', 'آخر تحديث', 'عدد السطور', 'البيانات', 'ms']);
  if (sh.getRange(1, 8).getValue() !== 'ms') sh.getRange(1, 8).setValue('ms');
  return sh;
}

/* حفظ تلقائي أثناء الجرد. بيستبدل صف الجلسة أو يضيفه. */
/* ═══════════════════════════════════════════════════════════════
   حفظ تلقائي أثناء الجرد — بالدمج مش بالاستبدال.

   ⚠️ العطل اللي بيحله: كل موبايل كان بيرفع نسخته كاملة، فلو
   موظفين شغالين على نفس الجرد كان الأخير بيمسح شغل الأول:
       9:10 ولاء رفعت 45 سطر
       9:12 حمادة رفع 35 (نسخته القديمة) ← الـ10 بتوع ولاء ضاعوا

   دلوقتي الموبايل بيبعت اللي عنده، والسيرفر بيدمجه في الموجود.
   آخر تعديل بالوقت هو اللي يكسب لنفس المفتاح.
   القفل ضروري: موظفين ممكن يرفعوا في نفس اللحظة.
   ═══════════════════════════════════════════════════════════════ */
function saveOpenCount(data) {
  var lock = LockService.getScriptLock();
  try { if (!lock.tryLock(20000)) return { ok: false, error: 'مشغول — جرب تاني' }; }
  catch (e) { return { ok: false, error: 'مشغول' }; }

  try {
    var d = (typeof data === 'string') ? JSON.parse(data) : data;
    if (!d.sessionId) return { ok: false, error: 'رقم الجلسة ناقص' };

    var sh = openCountSheet_();
    var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    var last = sh.getLastRow(), row = -1, started = now, existing = [];

    if (last > 1) {
      var ids = sh.getRange(2, 1, last - 1, 1).getValues();
      for (var i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(d.sessionId)) { row = i + 2; break; }
      }
    }
    if (row !== -1) {
      started = sh.getRange(row, 4).getValue() || now;
      try { existing = JSON.parse(sh.getRange(row, 7).getValue() || '[]'); } catch (e2) {}
    }

    /* الدمج: مفتاح = كود|صلاحية. الأحدث بالوقت يكسب. */
    var map = {};
    existing.forEach(function (L) {
      if (L && L.code) map[L.code + '|' + (L.expire || '')] = L;
    });
    (d.lines || []).forEach(function (L) {
      if (!L || !L.code) return;
      var k = L.code + '|' + (L.expire || '');
      var prev = map[k];
      /* السطر عندنا أحدث؟ يبقى موظف تاني عدّله بعد ما الموبايل ده
         نزّل نسخته — نسيبه */
      if (prev && (+prev.at || 0) > (+L.at || 0)) return;
      if ((+L.qty || 0) <= 0) delete map[k];
      else map[k] = L;
    });

    var merged = Object.keys(map).map(function (k) { return map[k]; });
    merged.sort(function (a, b) { return (+a.at || 0) - (+b.at || 0); });

    var json = JSON.stringify(merged);
    if (json.length > 45000) {
      merged = merged.slice(-320);          /* سقف الخلية ~50 ألف حرف */
      json = JSON.stringify(merged);
    }

    var out = [d.sessionId, d.title || 'جرد', d.by || '', started, now,
               merged.length, json, Date.now()];
    if (row === -1) sh.appendRow(out);
    else sh.getRange(row, 1, 1, 8).setValues([out]);

    /* بنرجّع المدموج عشان الموبايل يشوف شغل زمايله */
    return { ok: true, at: now, lines: merged, count: merged.length };
  } catch (e) {
    return { ok: false, error: e.message };
  } finally {
    try { lock.releaseLock(); } catch (e3) {}
  }
}

/* قايمة الجرود الشغالة + آخر 5 أصناف لكل موظف.
   الـ5 دول هما اللي بيقولوا للموظف "كنت واقف فين" لما يرجع تاني يوم —
   الأرقام المجمّعة لوحدها مبتفكّرش بمكان على الرف. */
function listOpenCounts(params) {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_OPEN_SHEET);
    if (!sh || sh.getLastRow() <= 1) return { ok: true, open: [], total: scanTotalItems_() };

    var who = (params && params.by) ? String(params.by).trim() : '';
    var d = sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues();

    var out = d.filter(function (r) { return r[0]; }).map(function (r) {
      var lines = [];
      try { lines = JSON.parse(r[6] || '[]'); } catch (e) {}

      /* آخر 5 — بترتيب الإضافة، الأحدث الأول */
      var recent = lines.slice(-5).reverse().map(function (L) {
        return { name: L.name || '', qty: L.qty, expire: L.expire || '', at: L.at || '' };
      });

      /* عدد الأصناف الفريدة — مش عدد السطور.
         الصنف بصلاحيتين بياخد سطرين بس هو صنف واحد. */
      var uniq = {};
      lines.forEach(function (L) { if (L.code) uniq[L.code] = 1; });

      /* لو الموظف معروف، نطلّع آخر 5 بتاعته هو تحديدًا */
      var mine = null;
      if (who) {
        var his = lines.filter(function (L) { return String(L.who || '') === who; });
        if (his.length) mine = his.slice(-5).reverse().map(function (L) {
          return { name: L.name || '', qty: L.qty, expire: L.expire || '', at: L.at || '' };
        });
      }

      return { id: String(r[0]), title: r[1], by: r[2],
               started: String(r[3]), updated: String(r[4]),
               updatedMs: (parseFloat(r[7]) || 0),
               lines: Object.keys(uniq).length,   /* أصناف مش سطور */
               rows: r[5],
               recent: recent, mine: mine };
    });

    out.sort(function (a, b) { return String(b.updated).localeCompare(String(a.updated)); });
    return { ok: true, open: out, total: scanTotalItems_() };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* عدد الأصناف اللي فيها رصيد — المقام بتاع نسبة التقدّم.
   من غيره "47 صنف" رقم ملوش معنى. */
function scanTotalItems_() {
  try {
    var hit = fxCacheGet_('fx_scan_total');
    if (hit) return hit.n;
    var m = scanIndex_(), c = 0;
    Object.keys(m).forEach(function (k) { if (m[k].stock > 0) c++; });
    fxCachePut_('fx_scan_total', { n: c }, 1800);
    return c;
  } catch (e) { return 0; }
}

/* فتح جرد شغال للتكملة */
function loadOpenCount(sessionId) {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_OPEN_SHEET);
    if (!sh || sh.getLastRow() <= 1) return { ok: false, error: 'مش موجود' };
    var d = sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues();
    for (var i = 0; i < d.length; i++) {
      if (String(d[i][0]) !== String(sessionId)) continue;
      var lines = [];
      try { lines = JSON.parse(d[i][6] || '[]'); } catch (e) {}
      return { ok: true, sessionId: String(d[i][0]), title: d[i][1],
               by: d[i][2], lines: lines };
    }
    return { ok: false, error: 'مش موجود' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function removeOpenCount_(sessionId) {
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_OPEN_SHEET);
    if (!sh || sh.getLastRow() <= 1) return;
    var ids = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(sessionId)) { sh.deleteRow(i + 2); return; }
    }
  } catch (e) {}
}

// ═══════════════════════════════════════════════════════════════════
// 🔁 الفحص الدوري — إيه اللي بقاله كتير من غير جرد
//
// الفكرة: الجرد الجزئي المتكرر أنفع من الشامل النادر. الموظف يجرد
// 50 صنف في اليوم من القايمة دي، فالمشكلة تتكشف وهي صغيرة.
//
// الترتيب بالخطورة = القيمة × مدة الإهمال، مش بالمدة لوحدها —
// صنف بـ2400 جنيه معدّاش عليه 6 شهور أخطر بكتير من صنف بـ20 جنيه.
// ═══════════════════════════════════════════════════════════════════

function getCountDue(params) {
  try {
    var limit = parseInt((params && params.limit) || '60', 10);
    if (isNaN(limit) || limit < 1) limit = 60;

    /* آخر جرد لكل صنف — من سجل سطور الجرد */
    var lastSeen = {};
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_LINES_SHEET);
    if (sh && sh.getLastRow() > 1) {
      var d = sh.getRange(2, 1, sh.getLastRow() - 1, 5).getValues();
      d.forEach(function (r) {
        var code = String(r[4] || '').replace(/[^\d]/g, '');
        if (!code) return;
        var when = (r[0] instanceof Date)
          ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd')
          : String(r[0]).substring(0, 10);
        if (!lastSeen[code] || when > lastSeen[code]) lastSeen[code] = when;
      });
    }

    var idx = scanIndex_();
    var today = new Date();
    var todayStr = Utilities.formatDate(today, 'Africa/Cairo', 'yyyy-MM-dd');
    var out = [], neverCount = 0, totalValue = 0;

    Object.keys(idx).forEach(function (code) {
      var it = idx[code];
      if (it.stock <= 0) return;                 // الصفر ملوش لازمة نجرده

      var value = it.stock * it.price;
      var seen = lastSeen[code] || '';
      var days;
      if (seen) {
        days = Math.floor((new Date(todayStr) - new Date(seen)) / 86400000);
      } else {
        days = 999;                              // عمره ما اتجرد
        neverCount++;
      }

      /* الخطورة = القيمة × الأيام. بنقسّم على 365 عشان الرقم يفضل
         في حجم معقول ويبقى معناه "قيمة معرّضة لسنة". */
      var risk = value * (days / 365);
      totalValue += value;

      out.push({
        code: code, name: it.name, cat: it.cat,
        stock: Math.round(it.stock * 100) / 100,
        value: Math.round(value),
        lastCount: seen, days: days === 999 ? null : days,
        risk: Math.round(risk)
      });
    });

    out.sort(function (a, b) { return b.risk - a.risk; });

    return {
      ok: true,
      total: out.length,
      never_counted: neverCount,
      total_value: Math.round(totalValue),
      items: out.slice(0, limit)
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* أسماء الموظفين لشاشة الجرد — الموظف بيختار من قايمة بدل ما يكتب.
   الكتابة اليدوية كانت بتنتج "أحمد" و"احمد" و"احمد " كأنهم تلاتة. */
function getScanStaff() {
  try {
    var out = [];
    Object.keys(EMPLOYEES).forEach(function (k) {
      out.push({ id: k, name: EMPLOYEES[k] });
    });
    return { ok: true, staff: out };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// 🔧 أمر تصحيح الأرصدة — ناتج الجرد بيتحوّل لليستة تنفيذية للمدير
//
// المدير مش محتاج تحليل، محتاج يعرف بالظبط إيه اللي يكتبه في نظام
// البيع. عشان كده الكود بييجي الأول (بيدوّر بيه مباشرة مش بالاسم)،
// والصلاحيات الجديدة في قسم منفصل لأنها إدخال دفعة مش تصحيح رصيد.
// ═══════════════════════════════════════════════════════════════════

function getFixOrder(sessionId) {
  try {
    var rep = getCountReport(sessionId);
    if (!rep || !rep.ok) return { ok: false, error: (rep && rep.error) || 'مفيش بيانات' };

    var idx = scanIndex_();
    var fixes = [], newBatches = [], netValue = 0;

    (rep.lines || []).forEach(function (L) {
      if (Math.abs(L.diff) <= 0.001) return;      // مطابق، مش محتاج حاجة
      var it = idx[L.code] || null;
      var row = {
        code: L.code, name: L.name,
        expire: (L.expire && L.expire !== '—') ? L.expire : '',
        sys: L.sys, counted: L.counted, diff: L.diff,
        value: L.diffValue,
        units: it ? (it.units || 1) : 1
      };
      netValue += (L.diffValue || 0);

      /* الصلاحية اللي الموظف لقاها ومش في السيستم = إدخال دفعة جديدة،
         مش تعديل رصيد. المدير بيعملها بخطوة مختلفة تمامًا. */
      if (String(L.note || '').indexOf('صلاحية زيادة') !== -1) newBatches.push(row);
      else fixes.push(row);
    });

    fixes.sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); });
    newBatches.sort(function (a, b) { return Math.abs(b.value) - Math.abs(a.value); });

    var head = getCountSessions();
    var meta = { title: '', by: '', at: '' };
    if (head && head.ok) {
      var m = (head.sessions || []).filter(function (x) { return String(x.id) === String(sessionId); })[0];
      if (m) meta = { title: m.title, by: m.by, at: String(m.at) };
    }

    return {
      ok: true, sessionId: sessionId, meta: meta,
      fixes: fixes, newBatches: newBatches,
      count: fixes.length + newBatches.length,
      netValue: Math.round(netValue),
      text: buildFixText_(meta, fixes, newBatches, netValue)
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* نص جاهز للنسخ — مصمّم يتقرا على الموبايل من غير جدول */
function buildFixText_(meta, fixes, newB, netValue) {
  var L = [];
  L.push('🔧 تصحيح أرصدة');
  L.push(meta.title || 'جرد');
  if (meta.by) L.push('جرد بواسطة: ' + meta.by);
  L.push(SEP);

  if (fixes.length) {
    L.push('');
    L.push('📝 تعديل رصيد (' + fixes.length + ')');
    fixes.forEach(function (r) {
      L.push('');
      L.push('• ' + r.name);
      L.push('  كود: ' + r.code);
      if (r.expire) L.push('  صلاحية: ' + r.expire);
      L.push('  السيستم ' + r.sys + ' ← الصح ' + r.counted +
             '  (' + (r.diff > 0 ? '+' : '') + r.diff + ')');
    });
  }

  if (newB.length) {
    L.push('');
    L.push(SEP);
    L.push('🆕 صلاحيات مش مسجلة (' + newB.length + ')');
    L.push('دي دفعات موجودة على الرف ومش في السيستم — تتدخل كدفعة جديدة');
    newB.forEach(function (r) {
      L.push('');
      L.push('• ' + r.name);
      L.push('  كود: ' + r.code);
      L.push('  صلاحية: ' + (r.expire || '؟'));
      L.push('  الكمية: ' + r.counted);
    });
  }

  L.push('');
  L.push(SEP);
  L.push('صافي فرق القيمة: ' + Math.round(netValue) + ' جنيه');
  return L.join('\n');
}

/* بعت الأمر على جروب الموظفين. الرسايل الطويلة بتتقسّم —
   تليجرام سقفه 4096 حرف وبيرفض اللي أطول من غير رسالة واضحة. */
function sendFixOrder(sessionId) {
  try {
    var f = getFixOrder(sessionId);
    if (!f.ok) return f;
    if (!f.count) return { ok: false, error: 'مفيش فروقات — الجرد كله مطابق' };

    var t = f.text, max = 3800;
    if (t.length <= max) {
      sendTelegramStaff(t, STAFF_GROUP);
    } else {
      var parts = [], cur = '';
      t.split('\n').forEach(function (line) {
        if ((cur + line).length > max) { parts.push(cur); cur = ''; }
        cur += line + '\n';
      });
      if (cur) parts.push(cur);
      parts.forEach(function (p, i) {
        sendTelegramStaff(p + (parts.length > 1 ? ('\n(' + (i+1) + '/' + parts.length + ')') : ''),
                          STAFF_GROUP);
        Utilities.sleep(400);
      });
    }
    return { ok: true, sent: f.count, parts: Math.ceil(t.length / max) };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* 🗑️ مسح جرد — الجلسة وكل سطورها.
   ⚠️ مالوش رجعة، عشان كده بينادى من doPost بس (مش من رابط)
   ولازم يتبعت معاه confirm:'DELETE' — عشان نقرة غلط متمسحش شغل يوم. */
function deleteCountSession(data) {
  try {
    var id = String((data && data.sessionId) || '').trim();
    if (!id) return { ok: false, error: 'رقم الجلسة ناقص' };
    if (String(data.confirm || '') !== 'DELETE') {
      return { ok: false, error: 'التأكيد ناقص' };
    }

    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var removed = 0, title = '';

    /* السطور — بنمشي من تحت لفوق عشان حذف صف ميزحلقش اللي بعده */
    var ls = ss.getSheetByName(COUNT_LINES_SHEET);
    if (ls && ls.getLastRow() > 1) {
      var lr = ls.getRange(2, 2, ls.getLastRow() - 1, 1).getValues();
      for (var i = lr.length - 1; i >= 0; i--) {
        if (String(lr[i][0]) === id) { ls.deleteRow(i + 2); removed++; }
      }
    }

    /* رأس الجلسة */
    var hs = ss.getSheetByName(COUNT_SESSIONS_SHEET);
    if (hs && hs.getLastRow() > 1) {
      var hr = hs.getRange(2, 1, hs.getLastRow() - 1, 3).getValues();
      for (var j = hr.length - 1; j >= 0; j--) {
        if (String(hr[j][1]) === id) { title = hr[j][2]; hs.deleteRow(j + 2); }
      }
    }

    /* الجرد الشغال — ده اللي كان بيفضل موجود لأن المسح كان
       بيشوف المقفولة بس */
    var wasOpen = false;
    var os = ss.getSheetByName(COUNT_OPEN_SHEET);
    if (os && os.getLastRow() > 1) {
      var or_ = os.getRange(2, 1, os.getLastRow() - 1, 2).getValues();
      for (var z = or_.length - 1; z >= 0; z--) {
        if (String(or_[z][0]) === id) {
          if (!title) title = or_[z][1];
          os.deleteRow(z + 2); wasOpen = true;
        }
      }
    }

    if (!removed && !title && !wasOpen) return { ok: false, error: 'الجرد ده مش موجود' };

    sendTelegramStaff('🗑️ اتمسح جرد: ' + (title || id) +
      ' (' + removed + ' سطر)', PERSONAL_CHAT);
    return { ok: true, removed: removed, title: title };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// ⚡ فهرس المسح — ينزل على الموبايل مرة واحدة في أول الجرد
//
// المشكلة: كنا بنعمل نداء شبكة لكل مسحة. على النت المصري ده
// 0.5–2 ثانية × 2,309 صنف = ~40 دقيقة انتظار صافي.
//
// الحل: الفهرس كله (~400 ك.ب) ينزل مرة واحدة، وبعدها كل مسحة
// بتلاقي الصنف فورًا من غير نت.
//
// التنازل: الأرصدة ممكن تبقى قديمة بساعة. بس ده مش عيب —
// وقت اللقطة بيتسجل مع كل سطر، فالتقرير بيقول "السيستم كان 2
// الساعة 9:15" وإنت تقدر تراجع الحركة بينها وبين وقت العدّ.
// ═══════════════════════════════════════════════════════════════════

function getScanBundle() {
  try {
    var m = scanIndex_();
    var at = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss');
    var ms = Date.now();

    /* مصفوفات مش كائنات — بتوفّر ~40% من الحجم على النت */
    var items = [];
    Object.keys(m).forEach(function (code) {
      var it = m[code];
      items.push([
        code,
        it.name,
        it.units || 1,
        it.multi ? 1 : 0,
        (it.batches || []).map(function (b) { return [b.expire || '', b.stock || 0]; })
      ]);
    });

    return { ok: true, at: at, ms: ms, count: items.length, items: items };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// 👥 اللي شغال دلوقتي + جرد كل موظف خلال فترة
//
// ⚠️ المقياس هنا "صنف" مش "علبة" عن قصد.
// لو قسنا بالعلبة، الموظف هيدوّر على الرفوف اللي فيها كميات كبيرة
// (علبة فيها 20 = 20 دوسة) ويسيب الرفوف الصعبة اللي فيها أصناف
// متفرقة وصلاحيات متعددة — وهي بالظبط اللي بتخبّي المشاكل.
// "الأصناف اللي فيها فرق" أهم رقم: اللي بيلاقي فروقات بيبص فعلاً.
// ═══════════════════════════════════════════════════════════════════

function getCountActivity(params) {
  try {
    var R = resolveRange_(params);
    var byWho = {}, live = [];

    function touch(who) {
      if (!byWho[who]) byWho[who] = { who: who, items: {}, units: 0, gaps: 0, days: {}, last: 0 };
      return byWho[who];
    }

    /* (١) الجرود المقفولة — من سطور الجرد */
    var ls = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_LINES_SHEET);
    if (ls && ls.getLastRow() > 1) {
      var d = ls.getRange(2, 1, ls.getLastRow() - 1, 10).getValues();
      d.forEach(function (r) {
        var day = (r[0] instanceof Date)
          ? Utilities.formatDate(r[0], 'Africa/Cairo', 'yyyy-MM-dd')
          : String(r[0]).substring(0, 10);
        if (day < R.from || day > R.to) return;
        var who = String(r[3] || '').trim() || 'مش معروف';
        var a = touch(who);
        a.items[String(r[4])] = 1;
        a.units += (parseFloat(r[8]) || 0);
        if (Math.abs(parseFloat(r[9]) || 0) > 0.001) a.gaps++;
        a.days[day] = 1;
      });
    }

    /* (٢) الجرود الشغالة — لسه متسجلتش في السطور */
    var os = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_OPEN_SHEET);
    if (os && os.getLastRow() > 1) {
      var o = os.getRange(2, 1, os.getLastRow() - 1, 8).getValues();
      o.forEach(function (r) {
        var lines = [];
        try { lines = JSON.parse(r[6] || '[]'); } catch (e) {}
        var perWho = {};

        lines.forEach(function (L) {
          if (!L || !L.code) return;
          var when = +L.at || 0;
          var day = when ? Utilities.formatDate(new Date(when), 'Africa/Cairo', 'yyyy-MM-dd')
                         : String(r[4]).substring(0, 10);
          if (day < R.from || day > R.to) return;

          var who = String(L.who || r[2] || '').trim() || 'مش معروف';
          var a = touch(who);
          a.items[L.code] = 1;
          a.units += (+L.qty || 0);
          if (Math.abs((+L.qty || 0) - (+L.sys || 0)) > 0.001) a.gaps++;
          a.days[day] = 1;
          if (when > a.last) a.last = when;

          if (!perWho[who]) perWho[who] = { items: {}, units: 0, last: 0 };
          perWho[who].items[L.code] = 1;
          perWho[who].units += (+L.qty || 0);
          if (when > perWho[who].last) perWho[who].last = when;
        });

        /* مين شغال دلوقتي — آخر مسحة خلال ساعتين */
        var cutoff = Date.now() - 2 * 3600 * 1000;
        Object.keys(perWho).forEach(function (w) {
          if (perWho[w].last < cutoff) return;
          live.push({
            who: w, session: String(r[0]), title: r[1],
            items: Object.keys(perWho[w].items).length,
            units: Math.round(perWho[w].units * 100) / 100,
            lastMs: perWho[w].last
          });
        });
      });
    }

    var total = scanTotalItems_();
    var staff = Object.keys(byWho).map(function (w) {
      var a = byWho[w];
      var items = Object.keys(a.items).length;
      return {
        who: w, items: items,
        units: Math.round(a.units * 100) / 100,
        gaps: a.gaps,
        days: Object.keys(a.days).length,
        coverage: total ? Math.round(items / total * 1000) / 10 : 0,
        lastMs: a.last
      };
    });
    /* الترتيب بالتغطية مش بالكمية — عشان مفيش مكسب من مطاردة العلب */
    staff.sort(function (a, b) { return b.items - a.items; });

    live.sort(function (a, b) { return b.lastMs - a.lastMs; });

    return { ok: true, label: R.label, from: R.from, to: R.to,
             total: total, staff: staff, live: live };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ═══════════════════════════════════════════════════════════════════
// 🎯 دقة المخزون — من نتايج الجرد
//
// الفكرة: الجرد بيقارن اللي على الرف بالسيستم. كل سطر إما مطابق أو
// فيه فرق. الدقة = المطابق ÷ المتجرّد.
//
// ⚠️ حدود الرقم ده لازم تتعرف:
//   • هو دقة "اللي اتجرد" بس مش المخزون كله — لو اتجرد 10% من الأصناف
//     فالرقم عينة منهم، ولازم يتقري مع نسبة التغطية.
//   • الرصيد المقارَن بيه هو رصيد لقطة وقت العدّ (لو الموبايل بعته)،
//     وإلا رصيد وقت الحفظ — وده ممكن يتأثر بحركة بيع/استلام بينهم.
//     snapShare بيقولك كام % من السطور مقارنة بلقطة حقيقية.
//   • "صلاحية زيادة" (دفعة على الرف مش في السيستم) محسوبة غلط مش مطابقة.
// ═══════════════════════════════════════════════════════════════════
function getCountAccuracy(params) {
  try {
    var P = params || {};
    var R = resolveRange_({ range: P.range || 'all', from: P.from, to: P.to });
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(COUNT_LINES_SHEET);
    var totalItems = scanTotalItems_();
    if (!sh || sh.getLastRow() <= 1) {
      return { ok: true, label: R.label, sessions: [], last: null, overall: null,
               byCategory: [], coverage: { counted: 0, total: totalItems, pct: 0 }, snapShare: 0 };
    }

    var d = sh.getRange(2, 1, sh.getLastRow() - 1, 14).getValues();
    var idx = scanIndex_();
    var tz = 'Africa/Cairo';
    var S = {}, order = [], cat = {}, uniq = {};
    var all = { lines: 0, matched: 0, newBatch: 0, absVal: 0, baseVal: 0, withSnap: 0 };

    function bump(o, matched, isNew, absVal, baseVal) {
      o.lines++; if (matched) o.matched++; if (isNew) o.newBatch++;
      o.absVal += absVal; o.baseVal += baseVal;
    }
    function acc(o) {
      return {
        lines: o.lines, matched: o.matched, newBatch: o.newBatch,
        accuracy: o.lines ? Math.round(o.matched / o.lines * 1000) / 10 : null,
        valueAccuracy: o.baseVal > 0 ? Math.round((1 - o.absVal / o.baseVal) * 1000) / 10 : null,
        gapValue: Math.round(o.absVal)
      };
    }

    d.forEach(function (r) {
      var sid = String(r[1] || ''); if (!sid) return;
      var day = (r[0] instanceof Date) ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd')
                                        : String(r[0] || '').substring(0, 10);
      if (day < R.from || day > R.to) return;

      var code = String(r[4] || '').replace(/[^\d]/g, '');
      var sys = parseFloat(r[7]) || 0, cnt = parseFloat(r[8]) || 0, diff = parseFloat(r[9]) || 0;
      var price = idx[code] ? idx[code].price : 0;
      var absVal = Math.abs(diff) * price, baseVal = Math.max(sys, cnt) * price;
      var isNew = String(r[12] || '').indexOf('صلاحية زيادة') !== -1;
      var matched = !isNew && Math.abs(diff) <= 0.001;
      var cname = String(r[11] || '').trim() || 'غير مصنّف';

      if (!S[sid]) {
        S[sid] = { id: sid, title: r[2], at: String(r[0] instanceof Date
                    ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd HH:mm:ss') : r[0]),
                   lines: 0, matched: 0, newBatch: 0, absVal: 0, baseVal: 0 };
        order.push(sid);
      }
      bump(S[sid], matched, isNew, absVal, baseVal);
      bump(all, matched, isNew, absVal, baseVal);
      if (String(r[13] || '') !== '') all.withSnap++;

      if (!cat[cname]) cat[cname] = { lines: 0, matched: 0, newBatch: 0, absVal: 0, baseVal: 0 };
      bump(cat[cname], matched, isNew, absVal, baseVal);

      if (code && idx[code] && idx[code].stock > 0) uniq[code] = 1;
    });

    var sessions = order.map(function (id) {
      var o = acc(S[id]); o.id = id; o.title = S[id].title; o.at = S[id].at; return o;
    }).sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });

    var byCategory = Object.keys(cat).map(function (k) {
      var o = acc(cat[k]); o.category = k; return o;
    }).sort(function (a, b) { return b.gapValue - a.gapValue; });   /* الأكبر خطأ بالفلوس فوق */

    var counted = Object.keys(uniq).length;
    return {
      ok: true, label: R.label,
      sessions: sessions,
      last: sessions.length ? sessions[0] : null,
      overall: acc(all),
      byCategory: byCategory,
      coverage: { counted: counted, total: totalItems,
                  pct: totalItems ? Math.round(counted / totalItems * 1000) / 10 : 0 },
      snapShare: all.lines ? Math.round(all.withSnap / all.lines * 100) : 0
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
// ==== MODULE 76_labels (split from server/Code.js; load order = file name order) ====



// ===================================================================
// 🏷️ ملصقات الأدوية
// الصفحة labels.html بتسأل كل 20 ثانية عن الفواتير الجديدة، الصيدلي يكتب
// العمر/الوزن ويأكد → تتطبع الملصقات. التعليمات اللي الصيدلي بيكتبها بتتحفظ
// وتتعرض اقتراح المرة الجاية لنفس الصنف ونفس الفئة (طفل/كبير).
// الجرعة الأوتوماتيك بتيجي من شيت "Sheet api" لما يبقى فيه تاب "الجرعات".
// ===================================================================

var LABELS_SHEET_API_ID = '1-4GK4K_cCP1p0qZ2KoB0yOWV0-WpNJYPvpaoMw7ypuI';
var LABELS_INSTR_SHEET  = 'تعليمات الملصقات';
var LABELS_LOG_SHEET    = 'سجل الملصقات';
var LABELS_NONDRUG_SHEET = 'أصناف مش أدوية';

/* الأصناف اللي اتأكد إنها مش أدوية (الـ AI قال كده والصيدلي ساب علامتها مشالة) */
function labelsNonDrug_() {
  var hit = fxCacheGet_('fx_lbl_nd');
  if (hit) return hit;
  var m = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(LABELS_NONDRUG_SHEET);
    if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getDisplayValues().forEach(function (r) { if (r[0]) m[r[0]] = 1; });
  } catch (e) {}
  fxCachePut_('fx_lbl_nd', m, 600);
  return m;
}

/* أصناف واضح من اسمها إنها مش أدوية (حفاضات، شامبو، فوط…) — من غير ما نستنى الذكاء الاصطناعي */
var NONDRUG_RX_ = new RegExp('(حفاض|بامبرز|PAMPERS|MOLFIX|DIAPER|شامبو|SHAMPOO|بلسم|CONDITIONER|صابون|SOAP|' +
  'فوط|PADS|ALWAYS|مناديل|WIPES|TISSUE|معجون اسنان|معجون أسنان|TOOTHPASTE|فرشا|TOOTHBRUSH|سرنج|SYRINGE|' +
  'قطن|COTTON|شاش|GAUZE|بلاستر|PLASTER|جوانتي|GLOVE|كمام|FACE MASK|ترمومتر|THERMOMETER|ببرون|سكات|PACIFIER|' +
  'عازل|CONDOM|DUREX|مزيل عرق|DEODORANT|بارفان|PERFUME|برفان|صبغ|HAIR COLOR|ريموفر|REMOVER|مرطب شفايف|LIP BALM|' +
  'شنطه|شنطة|جل شعر|HAIR GEL|زيت شعر|HAIR OIL|سيروم شعر|بودره اطفال|بودرة أطفال|BABY POWDER)', 'i');
function nonDrugByName_(name) { return NONDRUG_RX_.test(String(name || '')); }

function labelsKey_(name) {
  return String(name || '').toUpperCase().replace(/[^A-Z0-9؀-ۿ]+/g, ' ').trim();
}

/* التعليمات المحفوظة: key|band → {text, n} */
function labelsInstrMap_() {
  var hit = fxCacheGet_('fx_lbl_instr');
  if (hit) return hit;
  var map = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(LABELS_INSTR_SHEET);
    if (sh && sh.getLastRow() > 1) {
      sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues().forEach(function (r) {
        map[r[0] + '|' + r[1]] = { text: r[2], n: parseInt(r[3], 10) || 1 };
      });
    }
  } catch (e) {}
  fxCachePut_('fx_lbl_instr', map, 600);
  return map;
}

/* المادة الفعالة من قاعدة الأدوية (بالاسم الإنجليزي) */
function labelsDrugDb_() {
  var hit = fxCacheGet_('fx_lbl_db');
  if (hit) return hit;
  var db = {};
  try {
    var ss = SpreadsheetApp.openById(LABELS_SHEET_API_ID);
    var sh = ss.getSheetByName('قاعدة الأدوية');
    if (sh && sh.getLastRow() > 1) {
      var v = sh.getDataRange().getDisplayValues(), h = v[0].map(function (x) { return String(x).trim().toLowerCase(); });
      var cn = h.indexOf('nameen'), ca = h.indexOf('active_ingredient_en');
      for (var i = 1; i < v.length; i++) if (v[i][cn]) db[labelsKey_(v[i][cn])] = { active: v[i][ca] || '' };
    }
  } catch (e) {}
  fxCachePut_('fx_lbl_db', db, 1800);
  return db;
}

function labelsDone_() {
  var done = {};
  try {
    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(LABELS_LOG_SHEET);
    if (sh && sh.getLastRow() > 1) {
      var n = Math.min(sh.getLastRow() - 1, 400);
      sh.getRange(sh.getLastRow() - n + 1, 1, n, 1).getDisplayValues().forEach(function (r) { done[String(r[0])] = 1; });
    }
  } catch (e) {}
  return done;
}

/* الفواتير الجديدة النهارده — since = آخر رقم فاتورة الصفحة شافته */
function labelsFeed(since) {
  try {
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var d = getDayInvoices(today);
    if (!d || !d.ok) return { ok: false, error: (d && d.error) || 'مفيش فواتير' };
    var all = [];
    Object.keys(d.employees || {}).forEach(function (emp) {
      (d.employees[emp] || []).forEach(function (inv) { inv.employee = emp; all.push(inv); });
    });
    all.sort(function (a, b) { return parseInt(b.invoiceid, 10) - parseInt(a.invoiceid, 10); });
    var maxId = all.length ? parseInt(all[0].invoiceid, 10) : 0;
    since = parseInt(since, 10) || 0;

    var instr = labelsInstrMap_(), db = labelsDrugDb_(), done = labelsDone_(), nd = labelsNonDrug_();
    var list = all.slice(0, 40).map(function (inv) {
      var seen = {};
      var items = (inv.items || []).filter(function (it) {
        var k = labelsKey_(it.name); if (seen[k]) return false; seen[k] = 1; return true;
      }).map(function (it) {
        var k = labelsKey_(it.name);
        return { name: it.name, qty: it.qty, key: k, nondrug: !!nd[k] || nonDrugByName_(it.name),
                 active: (db[k] && db[k].active) || '',
                 adult: (instr[k + '|adult'] || {}).text || '',
                 child: (instr[k + '|child'] || {}).text || '' };
      });
      return { id: String(inv.invoiceid), cust: inv.custname || '', phone: inv.phone || '',
               employee: inv.employee || '', total: inv.total || 0, items: items,
               isNew: parseInt(inv.invoiceid, 10) > since, done: !!done[String(inv.invoiceid)],
               hasDrug: items.some(function (x) { return !x.nondrug; }) };
    });
    return { ok: true, maxId: maxId, invoices: list };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/* حفظ التعليمات + تسجيل إن الفاتورة اتطبعت/اتخطت */
function labelsSave(payload) {
  try {
    var p = JSON.parse(payload || '{}');
    var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
    var log = getOrCreateSheet_(LABELS_LOG_SHEET, ['الفاتورة', 'الوقت', 'الحالة', 'العمر', 'الوزن', 'حمل/رضاعة', 'الملصقات']);
    log.appendRow([String(p.id || ''), Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm'),
                   p.skip ? 'اتخطت' : 'اتطبعت', p.age || '', p.weight || '', p.preg || '',
                   (p.items || []).map(function (x) { return x.name + ': ' + x.text; }).join(' | ')]);

    if (p.nondrug && p.nondrug.length) {
      var nsh = getOrCreateSheet_(LABELS_NONDRUG_SHEET, ['الصنف', 'أُضيف']);
      var have = labelsNonDrug_(), today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
      p.nondrug.forEach(function (n) { var k = labelsKey_(n); if (k && !have[k]) { nsh.appendRow([k, today]); have[k] = 1; } });
      fxClearCache_('fx_lbl_nd');
    }
    if (!p.skip && p.items && p.items.length) {
      var band = p.band === 'child' ? 'child' : 'adult';
      var sh = getOrCreateSheet_(LABELS_INSTR_SHEET, ['الصنف', 'الفئة', 'التعليمات', 'مرات', 'آخر تعديل']);
      var rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 4).getDisplayValues() : [];
      var rowOf = {};
      rows.forEach(function (r, i) { rowOf[r[0] + '|' + r[1]] = { row: i + 2, n: parseInt(r[3], 10) || 0 }; });
      var now = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
      p.items.forEach(function (it) {
        var k = labelsKey_(it.name), t = String(it.text || '').trim();
        if (!k || !t) return;
        var ex = rowOf[k + '|' + band];
        if (ex) sh.getRange(ex.row, 3, 1, 3).setValues([[t, ex.n + 1, now]]);
        else { sh.appendRow([k, band, t, 1, now]); rowOf[k + '|' + band] = { row: sh.getLastRow(), n: 1 }; }
      });
      fxClearCache_('fx_lbl_instr');
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
// ==== MODULE 77_dose_ai (split from server/Code.js; load order = file name order) ====


// ===================================================================
// 🤖 الجرعة بالذكاء الاصطناعي — اقتراح بس، والصيدلي بيراجع ويأكد قبل الطباعة
// ===================================================================
/* الموديل والمزوّد بيتظبطوا من لوحة التحكم (⚙️ ← الذكاء الاصطناعي) */

/* قراية JSON من رد الموديل حتى لو فيه غلطات بسيطة (فواصل زيادة، علامات تنصيص عربي) */
function doseJson_(t) {
  var a = String(t).indexOf('{'), b = String(t).lastIndexOf('}');
  if (a === -1 || b === -1) return null;
  var s = String(t).slice(a, b + 1);
  try { return JSON.parse(s); } catch (e) {}
  try {
    var r = s.replace(/[\u201C\u201D\u201E]/g, '"').replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001F]+/g, ' ');
    return JSON.parse(r);
  } catch (e) {}
  return null;
}
function aiDose(payload) {
  try {
    var p = JSON.parse(payload || '{}');
    var cfg = aiCfg_();
    if (!cfg.key) return { ok: false, error: 'مفتاح الذكاء الاصطناعي مش متحط — الجرعات هتتكتب يدوي' };
    var items = (p.items || []).slice(0, 12);
    if (!items.length) return { ok: true, items: [] };
    /* الأصناف اللي واضح من اسمها إنها مش أدوية بنرد عليها من غير موديل */
    var ndIdx = {};
    items.forEach(function (it, i) { if (nonDrugByName_(it.name)) ndIdx[i + 1] = 1; });
    if (Object.keys(ndIdx).length === items.length)
      return { ok: true, model: 'code', items: items.map(function (it, i) { return { n: i + 1, nondrug: true, label: '' }; }), interactions: '' };
    var who = 'Age: ' + p.age + ' years' + (p.weight ? ', weight: ' + p.weight + ' kg' : '') +
      ', pregnancy/breastfeeding: ' + ({ none: 'no', pregnant: 'PREGNANT', breast: 'BREASTFEEDING' }[p.preg] || 'unknown');
    var list = items.map(function (it, i) {
      return (i + 1) + '. ' + it.name + (it.active ? '  [active ingredient from pharmacy database: ' + it.active + ']' : '') + (it.qty > 1 ? '  x' + it.qty : '');
    }).join('\n');
    var prompt =
      'You are a clinical pharmacist assistant at a community pharmacy in Egypt. A pharmacist will REVIEW every suggestion before printing; your job is an accurate draft.\n' +
      'Patient: ' + who + '\n\nInvoice items (Egyptian trade names):\n' + list + '\n\n' +
      'For EACH item:\n' +
      '- Identify active ingredient(s), strength and dosage form. If a database active ingredient is given, use it. Otherwise only identify it if you are CERTAIN of this exact Egyptian product; NEVER guess from name similarity. If not certain: known=false and label="".\n' +
      '- If it is not a medicine (cosmetic, supply, device, food): nondrug=true, label="".\n' +
      '- Give the standard dose for this patient per BNF/BNFc-style references. Children: weight-based, and convert to mL for liquids using the product strength; put the math in "calc" (e.g. "45mg/kg/day ÷2 × 16kg = 360mg = 4 mL").\n' +
      '- Cap at the maximum dose; if below the minimum licensed age or contraindicated for this patient (incl. pregnancy/breastfeeding), leave label="" and explain in "warn".\n' +
      '- Chronic prescription medicines (antihypertensives, antidiabetics, etc.): label "حسب الروشتة" plus the usual frequency if standard.\n' +
      '- label = the sticker text in short Egyptian Arabic, max 60 characters, e.g. "4 مل كل 12 ساعة بعد الأكل لمدة 7 أيام" or "قرص كل 8 ساعات عند اللزوم".\n' +
      '- warn = short Arabic warning for the pharmacist only (empty if none).\n' +
      '- confidence = high | medium | low.\n' +
      'Also check interactions or therapeutic duplication BETWEEN the items; put a short Arabic note in "interactions" (empty if none).\n\n' +
      'Reply with JSON only:\n{"items":[{"n":1,"active":"","label":"","calc":"","warn":"","confidence":"high","known":true,"nondrug":false}],"interactions":""}';
    /* سلسلة احتياطي: الموديل المختار → محاولة تانية بعد ثانيتين → Gemini Flash → Flash-Lite */
    AI_LAST_ERR = '';
    var used = cfg.provider + ' · ' + cfg.dose;
    var t = aiCall_(cfg.provider, cfg.key, cfg.dose, prompt, 2500, 'dose');
    if (!t) { Utilities.sleep(2000); t = aiCall_(cfg.provider, cfg.key, cfg.dose, prompt, 2500, 'dose'); }
    var gk = aiKey_('GEMINI_API_KEY') || GEMINI_API_KEY;
    if (!t && !(cfg.provider === 'gemini' && cfg.dose === AI_DEFAULTS.gemini.dose)) { used = 'gemini · ' + AI_DEFAULTS.gemini.dose; t = aiCall_('gemini', gk, AI_DEFAULTS.gemini.dose, prompt, 2500, 'dose'); }
    if (!t) { used = 'gemini · ' + GEMINI_MODEL; t = aiCall_('gemini', gk, GEMINI_MODEL, prompt, 2500, 'dose'); }
    if (!t) return { ok: false, error: 'الذكاء الاصطناعي مردش' + (AI_LAST_ERR ? ' — ' + AI_LAST_ERR : '') };
    var out = doseJson_(t);
    if (!out) {   /* الرد مش JSON سليم → محاولة تانية بنفس الموديل */
      var t2 = aiCall_(used.split(' · ')[0], used.indexOf('gemini') === 0 ? gk : cfg.key, used.split(' · ')[1], prompt, 2500, 'dose');
      out = t2 ? doseJson_(t2) : null;
    }
    if (!out) return { ok: false, error: 'رد الذكاء الاصطناعي اتلخبط — دوس "أعد التوليد"' };
    var outItems = (out.items || []).map(function (x) { if (ndIdx[x.n]) { x.nondrug = true; x.label = ''; } return x; });
    return { ok: true, model: used, items: outItems, interactions: out.interactions || '' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// ==== MODULE 80_cache_home (split from server/Code.js; load order = file name order) ====


// ═══════════════════════════════════════════════════════════════════
// ⚡ قسم السرعة والإصلاحات — أغسطس 2026
//
// ١) كاش مقسّم: الكاش القديم كان بيتخزن بس لو الحجم أقل من 95KB،
//    وسجل الرسايل عدّى الرقم ده من شهور، يعني الكاش كان واقف
//    والسيرفر بيقرا 3 شيتات كاملة في كل فتحة.
// ٢) نداء واحد للصفحة الرئيسية بدل 6 (Apps Script بينفّذ طلبات
//    نفس المستخدم واحد ورا التاني، فالستة كانوا بيقفوا في طابور).
// ٣) سجل الرسايل بقى آخر 30 يوم بس بدل من أول يوم.
// ٤) Connecteam: الرد بيجي ملفوف جوه { data: {...} } والكود القديم
//    مكانش بيفكّه، فكان بيرجّع قايمة فاضية دايمًا من غير رسالة خطأ.
// ═══════════════════════════════════════════════════════════════════

// ── كاش مقسّم: بيشتغل مهما كبرت البيانات ──
function fxCacheGet_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var meta = cache.get(key + '_meta');
    if (!meta) return null;
    var count = parseInt(meta, 10);
    var wanted = [];
    for (var i = 0; i < count; i++) wanted.push(key + '_' + i);
    var parts = cache.getAll(wanted);
    var joined = '';
    for (var j = 0; j < count; j++) {
      if (parts[key + '_' + j] === undefined) return null; // جزء ضايع → نحسبها من الأول
      joined += parts[key + '_' + j];
    }
    return joined ? JSON.parse(joined) : null;
  } catch (err) {
    return null;
  }
}

function fxCachePut_(key, value, seconds) {
  try {
    var json = JSON.stringify(value);
    var CHUNK = 90000;
    var count = Math.ceil(json.length / CHUNK);
    if (count > 40) return; // كبير أوي — منخزنش
    var obj = {};
    for (var i = 0; i < count; i++) obj[key + '_' + i] = json.substring(i * CHUNK, (i + 1) * CHUNK);
    var cache = CacheService.getScriptCache();
    cache.putAll(obj, seconds);
    cache.put(key + '_meta', String(count), seconds);
  } catch (err) { /* الكاش مش ضروري */ }
}

function fxClearCache_(key) {
  try {
    var cache = CacheService.getScriptCache();
    var meta = cache.get(key + '_meta');
    if (!meta) return;
    var keys = [key + '_meta'];
    for (var i = 0; i < parseInt(meta, 10); i++) keys.push(key + '_' + i);
    cache.removeAll(keys);
  } catch (err) {}
}

// شغّلها لو عايز تجبر تحديث فوري بعد ما تغيّر حاجة في الشيتات
/* 🆕 بيتنادى من زرار "حدّث دلوقتي" في الداشبورد.
   بيفضّي كاش الأرقام الحية بس — مش بيلمس اللقطة (المخزون/المندوبين)
   عشان الصفحة تفضل سريعة. */
function refreshLiveNumbers() {
  ['fx_home_bundle', 'fx_sms_30'].forEach(fxClearCache_);
  ['today', 'yesterday', 'week', 'month'].forEach(function (r) {
    ['kpi', 'mtr', 'exp'].forEach(function (n) {
      fxClearCache_('fx_c_' + n + '_' + JSON.stringify({ action: 'x', range: r }));
      fxClearCache_('fx_c_' + n + '_' + JSON.stringify({ range: r }));
    });
    fxClearCache_('fx_hub_' + r);
  });
  return { ok: true, at: Utilities.formatDate(new Date(), 'Africa/Cairo', 'HH:mm:ss') };
}

function clearAllFixesCache() {
  ['fx_sms_30', 'fx_home_bundle', 'fx_debts', 'fx_inv_aging', 'ct_users'].forEach(fxClearCache_);
  Logger.log('✅ اتمسح الكاش — أول فتحة جاية هتقرا من الشيتات من جديد');
}


// ═══════════════════════════════════════════════════════════════════
// ١) سجل الرسايل — آخر 30 يوم بس، وبيقرا من آخر الشيت للأول
// ═══════════════════════════════════════════════════════════════════
function getSMSLogFast(params) {
  var days = parseInt((params && params.days) || '30', 10);
  if (isNaN(days) || days < 1) days = 30;
  if (days > 365) days = 365;

  var cacheKey = 'fx_sms_' + days;
  var cached = fxCacheGet_(cacheKey);
  if (cached) { cached.cached = true; return cached; }

  try {
    var tz = 'Africa/Cairo';
    var cutoff = Utilities.formatDate(new Date(Date.now() - days * 86400000), tz, 'yyyy-MM-dd');
    var messages = [];

    function asDate_(v) {
      return (v instanceof Date)
        ? Utilities.formatDate(v, tz, 'yyyy-MM-dd')
        : String(v || '').substring(0, 10);
    }

    // بنقرا من آخر الشيت للأول ونقف أول ما نخرج من المدة — أسرع بكتير
    /* ⚠️ إصلاح: النسخة القديمة كانت بتوقف أول ما تلاقي سطر أقدم من
       المدة — وده بيفترض إن الشيت مرتب بالتاريخ، وهو مش مرتب:
         • تلات شيتات بتتكتب بالتوازي (فواتير + كوبونات + ديون)
         • retrySMS بتعدّل سطور قديمة وترجّعها لآخر الشيت
         • السطر اللي تاريخه فاضي كان بيوقف القراءة فورًا ('' < cutoff)
       النتيجة كانت رسايل بتختفي من السجل من غير ما حد يعرف.

       دلوقتي بنقرا آخر 3000 سطر كاملين وبنفلتر بالتاريخ — من غير
       وقوف مبكر. الشيت مبيوصلش الحجم ده بسرعة، والقراءة دفعة واحدة
       أسرع من دفعات متتالية. */
    function tailRows_(sheet, cols) {
      if (!sheet || sheet.getLastRow() <= 1) return [];
      var last = sheet.getLastRow();
      var MAX = 3000;
      var start = Math.max(2, last - MAX + 1);
      var rows = sheet.getRange(start, 1, last - start + 1, cols).getValues();
      var out = [];
      for (var i = rows.length - 1; i >= 0; i--) {
        var d = asDate_(rows[i][0]);
        if (!d) continue;               /* تاريخ فاضي = نتخطاه مش نوقف */
        if (d < cutoff) continue;       /* بره المدة = نتخطاه مش نوقف */
        out.push(rows[i]);
      }
      return out;
    }

    // (أ) رسايل الفواتير
    tailRows_(getSMSLogSheet_(), 8).forEach(function (r) {
      messages.push({
        type: 'invoice', date: asDate_(r[0]), invoiceid: String(r[1]),
        customername: r[2], phone: String(r[3]), amount: r[4],
        message: r[5], status: r[6], attemptTime: r[7]
      });
    });

    // (ب) رسايل الكوبونات
    tailRows_(getCouponLogSheet_(), 6).forEach(function (r) {
      messages.push({
        type: 'coupon', date: asDate_(r[0]), invoiceid: '',
        customername: r[2], phone: String(r[1]), amount: '',
        message: r[3], status: r[4], attemptTime: r[5]
      });
    });

    // (ج) رسايل تذكير الديون
    tailRows_(getDebtReminderLogSheet_(), 6).forEach(function (r) {
      messages.push({
        type: 'debt', date: asDate_(r[0]), invoiceid: '',
        customername: r[2], phone: String(r[1]), amount: r[3],
        message: 'تذكير سداد: ' + r[3] + ' جنيه', status: r[4], attemptTime: r[5]
      });
    });

    // 🔧 الترتيب بالتاريخ الحقيقي مش بالنص — الصفوف متخزنة بصيغتين مختلفتين
    function ms_(v) {
      if (v instanceof Date) return v.getTime();
      var s = String(v || '').trim();
      if (!s) return 0;
      var t = new Date(s.replace(' ', 'T')).getTime();
      if (!isNaN(t)) return t;
      t = new Date(s).getTime();
      return isNaN(t) ? 0 : t;
    }
    messages.sort(function (a, b) { return ms_(b.attemptTime) - ms_(a.attemptTime); });

    var result = { ok: true, days: days, count: messages.length, messages: messages };
    fxCachePut_(cacheKey, result, 120); // دقيقتين
    return result;
  } catch (err) {
    return { ok: false, error: err.message };
  }
}


// ═══════════════════════════════════════════════════════════════════
// ٢) الصفحة الرئيسية — نداء واحد بدل ٦
// ═══════════════════════════════════════════════════════════════════
function getHomeBundle() {
  var cached = fxCacheGet_('fx_home_bundle');
  if (cached) { cached.cached = true; return cached; }

  function safe_(label, fn) {
    try { return fn(); }
    catch (err) { return { ok: false, error: label + ': ' + err.message }; }
  }

  var out = {
    ok: true,
    daily:       safe_('daily',       function () { return getSystemDailyTotals(); }),
    maintenance: safe_('maintenance', function () { return getMaintenanceStatus(); }),
    attendance:  safe_('attendance',  function () { return getAttendanceLiveV2(); }),
    expiry:      safe_('expiry',      function () { return getExpiryByMonth(); }),
    debts:       safe_('debts',       function () { return fxDebtsCached_(); }),
    generated:   Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss')
  };

  fxCachePut_('fx_home_bundle', out, 60); // 🔧 كانت ٣ دقايق — قصّرناها عشان رقم النهاردة يوصل بسرعة
  return out;
}

// الديون بتقرا سنة من ملفات Drive — أتقل حاجة في السيستم
function fxDebtsCached_() {
  var cached = fxCacheGet_('fx_debts');
  if (cached && cached.v === DEBTS_FORMAT_V) return cached;
  var d = getDebtsData();
  if (d && d.ok) fxCachePut_('fx_debts', d, 600); // ١٠ دقايق
  return d;
}
// ==== MODULE 81_connecteam (split from server/Code.js; load order = file name order) ====



// ═══════════════════════════════════════════════════════════════════
// ٣) بصمة Connecteam — النسخة المصلّحة
// ═══════════════════════════════════════════════════════════════════

// بيدوّر على مفتاح جوه أي عمق، مهما كان شكل التغليف
function ctFind_(obj, key, depth) {
  depth = depth || 0;
  if (!obj || typeof obj !== 'object' || depth > 6) return null;
  if (obj[key] !== undefined && obj[key] !== null) return obj[key];
  for (var k in obj) {
    if (!Object.prototype.hasOwnProperty.call(obj, k)) continue;
    var found = ctFind_(obj[k], key, depth + 1);
    if (found !== null) return found;
  }
  return null;
}

function ctCall_(url) {
  // لو Connecteam حظرنا مؤقتًا، مش بنكمّل نداءات — بنستنى المهلة تخلص
  try {
    var until = PropertiesService.getScriptProperties().getProperty('ctBlockedUntil');
    if (until && Date.now() < parseInt(until, 10)) {
      return { ok: false, code: 429,
               error: 'الحضور مؤقتًا مش متاح — Connecteam حاظرنا لكتر الطلبات. هيرجع خلال دقايق.' };
    }
  } catch (e) {}

  var res = UrlFetchApp.fetch(url, {
    headers: { 'X-API-KEY': CONNECTEAM_API_KEY, 'accept': 'application/json' },
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  var body = res.getContentText();

  if (code === 429) {
    // نوقف كل النداءات ٥ دقايق بدل ما نزوّد الحظر
    try {
      PropertiesService.getScriptProperties()
        .setProperty('ctBlockedUntil', String(Date.now() + 300000));
    } catch (e) {}
    return { ok: false, code: 429,
             error: 'الحضور مؤقتًا مش متاح — Connecteam حاظرنا لكتر الطلبات. هيرجع خلال دقايق.' };
  }
  if (code !== 200) {
    return { ok: false, code: code, error: 'Connecteam رجّع كود ' + code };
  }
  try { return { ok: true, code: code, json: JSON.parse(body) }; }
  catch (err) { return { ok: false, code: code, error: 'الرد مش JSON صالح' }; }
}

// أسماء الموظفين من Connecteam نفسه (كاش ٦ ساعات)
function ctUserMap_() {
  var cached = fxCacheGet_('ct_users');
  if (cached) return cached;

  var map = {};
  try {
    var offset = 0;
    for (var page = 0; page < 10; page++) {
      var r = ctCall_('https://api.connecteam.com/users/v1/users?limit=200&offset=' + offset);
      if (!r.ok) break;
      var users = ctFind_(r.json, 'users');
      if (!users || !users.length) break;
      users.forEach(function (u) {
        var id = String(u.userId || u.id || '');
        if (!id) return;
        var nm = [u.firstName, u.lastName].filter(function (x) { return x; }).join(' ').trim();
        map[id] = nm || u.fullName || u.name || ('موظف ' + id);
      });
      if (users.length < 200) break;
      offset += 200;
    }
  } catch (err) {}

  // أي اسم مكتوب يدوي في CONNECTEAM_USER_MAP بيغلب اللي جاي من الـAPI
  try { for (var k in CONNECTEAM_USER_MAP) map[k] = CONNECTEAM_USER_MAP[k]; } catch (err) {}

  if (Object.keys(map).length) fxCachePut_('ct_users', map, 21600);
  return map;
}

function ctName_(userId, map) {
  var id = String(userId || '');
  return (map && map[id]) ? map[id] : ('موظف ' + id);
}

// بيجيب الشيفتات الخام — بيفكّ التغليف وبيمشي على الصفحات
function ctGetShifts_(from, to) {
  var err = connecteamReady_();
  if (err) return { ok: false, error: err };

  var ck = 'ct_sh_' + from + '_' + to;
  var hit = fxCacheGet_(ck);
  if (hit) return hit;

  var all = [], offset = 0, lastError = '';
  for (var page = 0; page < 20; page++) {
    var url = 'https://api.connecteam.com/time-clock/v1/time-clocks/' + CONNECTEAM_TIME_CLOCK_ID +
      '/time-activities?startDate=' + from + '&endDate=' + to + '&limit=200&offset=' + offset;
    var r = ctCall_(url);
    if (!r.ok) { lastError = r.error; break; }

    var arr = ctFind_(r.json, 'timeActivitiesByUsers') || ctFind_(r.json, 'timeActivities');
    if (!arr || !arr.length) break;

    all = all.concat(arr);
    if (arr.length < 200) break;
    offset += 200;
  }

  if (!all.length && lastError) return { ok: false, error: lastError };
  var out = { ok: true, shifts: all };
  fxCachePut_(ck, out, 600);   // ١٠ دقايق — يمنع تكرار النداء على نفس الفترة
  return out;
}

// النسخة القديمة — سايبينها عشان أي كود تاني بينده عليها
function getConnecteamShifts_(from, to) {
  var r = ctGetShifts_(from, to);
  return r.ok ? r.shifts : [];
}

function ctShiftsOf_(entry) {
  var s = entry.shifts || entry.timeActivities || entry.activities || [];
  return (s && s.length !== undefined) ? s : [];
}

function ctTs_(point) {
  if (!point) return null;
  if (typeof point === 'number') return point;
  if (point.timestamp) return point.timestamp;
  if (point.time) return point.time;
  return null;
}

function getConnecteamHours(from, to) {
  try {
    var r = ctGetShifts_(from, to);
    if (!r.ok) return { ok: false, error: r.error };

    var map = ctUserMap_();
    var hoursByEmployee = {};

    r.shifts.forEach(function (entry) {
      var nm = ctName_(entry.userId, map);
      ctShiftsOf_(entry).forEach(function (sh) {
        var a = ctTs_(sh.start), b = ctTs_(sh.end);
        if (!a || !b) return; // شيفت لسه مفتوح، منحسبوش
        hoursByEmployee[nm] = (hoursByEmployee[nm] || 0) + ((b - a) / 3600);
      });
    });

    return { ok: true, hours: hoursByEmployee };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// مين موجود دلوقتي (شيفت مفتوح: فيه بداية ومفيش نهاية)
function getAttendanceLiveV2() {
  try {
    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var r = ctGetShifts_(today, today);
    if (!r.ok) return { ok: false, error: r.error };

    var map = ctUserMap_();
    var now = Math.floor(Date.now() / 1000);
    var live = [];

    r.shifts.forEach(function (entry) {
      var nm = ctName_(entry.userId, map);
      ctShiftsOf_(entry).forEach(function (sh) {
        var a = ctTs_(sh.start);
        if (!a || ctTs_(sh.end)) return;
        live.push({ name: nm, checkInTimestamp: a, elapsedMinutes: Math.round((now - a) / 60) });
      });
    });

    return { ok: true, live: live, count: live.length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// سجل الحضور يوم بيوم
function getAttendanceHistoryV2(params) {
  try {
    params = params || {};
    var now = new Date(), tz = 'Africa/Cairo';
    var from, to, label;

    if (params.from && params.to) {
      from = params.from; to = params.to; label = params.from + ' → ' + params.to;
    } else if (params.range === 'today') {
      from = Utilities.formatDate(now, tz, 'yyyy-MM-dd'); to = from; label = 'اليوم';
    } else if (params.range === 'week') {
      from = Utilities.formatDate(new Date(now.getTime() - 7 * 86400000), tz, 'yyyy-MM-dd');
      to = Utilities.formatDate(now, tz, 'yyyy-MM-dd'); label = 'آخر أسبوع';
    } else if (params.range === 'lastMonth') {
      var y = now.getFullYear(), m = now.getMonth();
      from = Utilities.formatDate(new Date(y, m - 1, 1), tz, 'yyyy-MM-dd');
      to = Utilities.formatDate(new Date(y, m, 0), tz, 'yyyy-MM-dd'); label = 'الشهر اللي فات';
    } else {
      from = Utilities.formatDate(new Date(now.getFullYear(), now.getMonth(), 1), tz, 'yyyy-MM-dd');
      to = Utilities.formatDate(now, tz, 'yyyy-MM-dd'); label = 'الشهر ده';
    }

    var r = ctGetShifts_(from, to);
    if (!r.ok) return { ok: false, error: r.error };

    var map = ctUserMap_();
    var rows = [];

    r.shifts.forEach(function (entry) {
      var nm = ctName_(entry.userId, map);
      ctShiftsOf_(entry).forEach(function (sh) {
        var a = ctTs_(sh.start);
        if (!a) return;
        var b = ctTs_(sh.end);
        var startD = new Date(a * 1000);
        var endD = b ? new Date(b * 1000) : null;
        rows.push({
          date: Utilities.formatDate(startD, tz, 'yyyy-MM-dd'),
          name: nm,
          checkIn: Utilities.formatDate(startD, tz, 'hh:mm a'),
          checkOut: endD ? Utilities.formatDate(endD, tz, 'hh:mm a') : 'مفتوح',
          durationMin: endD ? Math.round((b - a) / 60) : null
        });
      });
    });

    rows.sort(function (x, y) { return x.date.localeCompare(y.date) || x.name.localeCompare(y.name); });
    return { ok: true, label: label, from: from, to: to, rows: rows };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// الأسماء القديمة — سايبينها عشان أي كود قديم يفضل شغال
function getAttendanceLiveStatus() { return getAttendanceLiveV2(); }
function getAttendanceHistoryData(params) { return getAttendanceHistoryV2(params); }


// ═══════════════════════════════════════════════════════════════════
// ٤) الفحص الشامل — بيتنادى من زرار "ابدأ الفحص" في صفحة الصيانة
// ═══════════════════════════════════════════════════════════════════
function diagnoseAll() {
  var out = { ok: true, checks: [] };

  function add(name, ok, detail) {
    out.checks.push({ name: name, ok: !!ok, detail: String(detail || '') });
  }

  // ---- Connecteam ----
  var ready = null;
  try { ready = connecteamReady_(); } catch (err) { ready = err.message; }
  if (ready) {
    add('مفاتيح Connecteam', false, ready);
  } else {
    add('مفاتيح Connecteam', true, 'موجودة');

    var u = ctCall_('https://api.connecteam.com/users/v1/users?limit=5&offset=0');
    if (!u.ok) {
      add('الاتصال بـ Connecteam', false, u.error);
    } else {
      add('الاتصال بـ Connecteam', true, 'كود 200');
      var users = ctFind_(u.json, 'users');
      add('أسماء الموظفين', !!(users && users.length),
        (users && users.length) ? (users.length + ' موظف')
          : ('مفيش مفتاح users — المفاتيح الموجودة: ' + Object.keys(u.json).join(', ')));
    }

    var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
    var monthAgo = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Africa/Cairo', 'yyyy-MM-dd');
    var t = ctCall_('https://api.connecteam.com/time-clock/v1/time-clocks/' + CONNECTEAM_TIME_CLOCK_ID +
      '/time-activities?startDate=' + monthAgo + '&endDate=' + today + '&limit=5&offset=0');
    if (!t.ok) {
      add('قراءة البصمات', false, t.error);
    } else {
      var arr = ctFind_(t.json, 'timeActivitiesByUsers') || ctFind_(t.json, 'timeActivities');
      add('قراءة البصمات', !!arr,
        arr ? ('بصمات لـ ' + arr.length + ' موظف خلال ٣٠ يوم')
            : ('مفيش مفتاح بصمات. المفاتيح: ' + Object.keys(t.json).join(', ') +
               ' | الرد: ' + JSON.stringify(t.json).substring(0, 300)));
      var h = getAttendanceHistoryV2({ range: 'month' });
      add('سجل الحضور النهائي', h.ok && h.rows.length > 0,
        h.ok ? (h.rows.length + ' سطر') : h.error);
    }
  }

  // ---- الشيتات ----
  [['شيت الموظفين', STAFF_SHEET_ID], ['شيت العملاء', CRM_SHEET_ID], ['شيت المخزون', STOCK_SHEET_ID]]
    .forEach(function (pair) {
      try {
        add(pair[0], true, SpreadsheetApp.openById(pair[1]).getName());
      } catch (err) {
        add(pair[0], false, err.message);
      }
    });

  // ---- مجلد المبيعات ----
  try {
    add('مجلد ملفات المبيعات', true, DriveApp.getFolderById(SALES_FOLDER).getName());
  } catch (err) {
    add('مجلد ملفات المبيعات', false, err.message);
  }

  // ---- سرعة الرسايل ----
  try {
    var t0 = new Date().getTime();
    var sms = getSMSLogFast({ days: 30 });
    add('سجل الرسايل (٣٠ يوم)', sms.ok,
      sms.ok ? (sms.count + ' رسالة في ' + (new Date().getTime() - t0) + ' مللي ثانية' +
                (sms.cached ? ' — من الكاش' : '')) : sms.error);
  } catch (err) {
    add('سجل الرسايل', false, err.message);
  }

  // ---- التريجرات ----
  try {
    var liveOn = ScriptApp.getProjectTriggers().some(function (tr) {
      return tr.getHandlerFunction() === 'checkStaffOrders';
    });
    add('تريجر الفواتير الحي', liveOn, liveOn ? 'شغال كل دقيقة' : 'واقف — دوس "شغّل التريجر الحي"');
  } catch (err) {
    add('تريجر الفواتير الحي', false, err.message);
  }

  out.failed = out.checks.filter(function (c) { return !c.ok; }).length;
  return out;
}

// نفس الفحص بس بيطبع في الـLogs — لو حبيت تشغّله من المحرر
function diagnoseAllToLog() {
  var r = diagnoseAll();
  Logger.log('════ فحص شامل — ' + r.failed + ' مشكلة ════');
  r.checks.forEach(function (c) {
    Logger.log((c.ok ? '✅ ' : '❌ ') + c.name + ' — ' + c.detail);
  });
}

// النسخة القديمة من تشخيص Connecteam — بتطبع الرد الخام كامل
function diagnoseConnecteam() {
  var today = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd');
  var monthAgo = Utilities.formatDate(new Date(Date.now() - 30 * 86400000), 'Africa/Cairo', 'yyyy-MM-dd');
  var r = ctCall_('https://api.connecteam.com/time-clock/v1/time-clocks/' + CONNECTEAM_TIME_CLOCK_ID +
    '/time-activities?startDate=' + monthAgo + '&endDate=' + today + '&limit=5&offset=0');
  Logger.log('كود الرد: ' + r.code);
  Logger.log('الرد كامل: ' + (r.ok ? JSON.stringify(r.json).substring(0, 3000) : r.error));
}
// ==== MODULE 82_snapshot_staffhub (split from server/Code.js; load order = file name order) ====



// ═══════════════════════════════════════════════════════════════════
// 📸 نظام اللقطة (Snapshot) — السبب الحقيقي في السرعة
//
// المشكلة: الداشبورد كان بيحسب كل حاجة وقت ما تفتحه.
//   الديون = قراءة ملفات سنة كاملة من Drive
//   المخزون = مسح شيت STOCK كامل
// والكاش بيخلص كل شوية، فأول واحد يفتح بعده بيدفع التمن كامل.
//
// الحل: تريجر بيشتغل لوحده كل ساعة، بيحسب الحاجات التقيلة دي
// ويحفظ النتيجة في ملفات JSON صغيرة على Drive. الداشبورد بيقرا
// الملف الجاهز بس — فبيفتح في ثانية، دايمًا.
//
// اللي بيفضل لحظي (مش من اللقطة):
//   • مبيعات وربح ودين النهاردة (من Daily_Mini_Statics)
//   • مين موجود دلوقتي (من Connecteam مباشرة)
//   • رسايل العملاء
// ═══════════════════════════════════════════════════════════════════

var SNAPSHOT_SHEET = 'اللقطة';
var SNAP_CHUNK = 45000;   // أقصى حجم للخلية الواحدة في جوجل شيتس ~50 ألف حرف

/* ═══════════════════════════════════════════════════════════════════
   ⚠️ ليه شيت مش Drive؟
   النسخة القديمة كانت بتحفظ اللقطة كملف JSON على Drive عن طريق
   DriveApp.Folder.createFile — ودي محتاجة تصريح الكتابة على Drive
   كامل (auth/drive). التصريح ده مكانش موجود، فالكتابة كانت بترفض
   واللقطة تفضل "لسه متبنيتش" مهما اشتغل التريجر.

   الشيتات السكربت بيكتب فيها أصلاً من غير أي تصريح جديد (شيت
   الموظفين، رسايل SMS، المندوبين...). فحوّلنا اللقطة تتخزن هناك.

   البيانات بتتقسّم على خلايا لأن الخلية الواحدة سقفها ~50 ألف حرف.
   ═══════════════════════════════════════════════════════════════════ */

function snapSheet_() {
  var ss = SpreadsheetApp.openById(STAFF_SHEET_ID);
  var sh = ss.getSheetByName(SNAPSHOT_SHEET);
  if (!sh) {
    sh = ss.insertSheet(SNAPSHOT_SHEET);
    sh.appendRow(['الاسم', 'وقت البناء', 'عدد الأجزاء', 'البيانات']);
    sh.hideSheet();          // مش محتاج تشوفه، ده تخزين داخلي
  }
  return sh;
}

function snapSave_(name, data) {
  var payload = JSON.stringify({
    builtAt: Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss'),
    data: data
  });

  var parts = [];
  for (var i = 0; i < payload.length; i += SNAP_CHUNK) {
    parts.push(payload.substring(i, i + SNAP_CHUNK));
  }
  /* الصف الواحد بياخد 100 عمود بالكتير = ~4.5 مليون حرف.
     لو عدّينا كده يبقى فيه حاجة غلط في البيانات نفسها. */
  if (parts.length > 100) {
    throw new Error('اللقطة كبيرة أوي: ' + Math.round(payload.length / 1024) + ' ك.ب');
  }

  var sh = snapSheet_();
  var last = sh.getLastRow();
  var row = -1;
  if (last > 1) {
    var names = sh.getRange(2, 1, last - 1, 1).getValues();
    for (var r = 0; r < names.length; r++) {
      if (String(names[r][0]) === name) { row = r + 2; break; }
    }
  }
  if (row === -1) row = last + 1;

  /* بنفضّي الصف القديم الأول — لو اللقطة الجديدة أقصر من القديمة،
     الأجزاء الزيادة كانت هتفضل وتلخبط القراءة. */
  sh.getRange(row, 1, 1, sh.getMaxColumns()).clearContent();

  var out = [name,
             Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss'),
             parts.length].concat(parts);
  sh.getRange(row, 1, 1, out.length).setValues([out]);

  return Math.round(payload.length / 1024);   // الحجم بالكيلوبايت
}

function snapLoad_(name) {
  try {
    var cached = fxCacheGet_('snap_' + name);
    if (cached) return cached;

    var sh = SpreadsheetApp.openById(STAFF_SHEET_ID).getSheetByName(SNAPSHOT_SHEET);
    if (!sh || sh.getLastRow() <= 1) return null;

    var last = sh.getLastRow();
    var names = sh.getRange(2, 1, last - 1, 1).getValues();
    var row = -1;
    for (var r = 0; r < names.length; r++) {
      if (String(names[r][0]) === name) { row = r + 2; break; }
    }
    if (row === -1) return null;

    var n = parseInt(sh.getRange(row, 3).getValue(), 10);
    if (!n || n < 1) return null;

    var cells = sh.getRange(row, 4, 1, n).getValues()[0];
    var joined = cells.join('');
    if (!joined) return null;

    var parsed = JSON.parse(joined);
    if (!parsed || !parsed.data) return null;

    parsed.data.snapshot_at = parsed.builtAt;
    fxCachePut_('snap_' + name, parsed.data, 900);   // ربع ساعة في الذاكرة كمان
    return parsed.data;
  } catch (e) {
    Logger.log('خطأ snapLoad_ (' + name + '): ' + e.message);
    return null;
  }
}

// ── الدالة اللي التريجر بينده عليها كل ساعة ──
function buildSnapshot() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    Logger.log('⏳ فيه بناء لقطة شغال دلوقتي — سيبناه يكمّل');
    return;
  }

  try {
    var t0 = new Date().getTime();
    var done = [], failed = [];

    /* سجل المصروفات اليومي + أرشفة الملف الحي — كل ساعة مع اللقطة. كل واحدة
       لوحدها عشان فشل واحدة ميوقفش اللقطة. */
    try { recordDailyStats_(); } catch (eS) { Logger.log('خطأ recordDailyStats_: ' + eS.message); }
    try { logShortageSnapshot_(); } catch (eSh) { Logger.log('خطأ سجل النواقص: ' + eSh.message); }
    try {
      var fx = readExpenseFile_();
      if (fx.ok) archiveExpenses_(parseExpenseRows_(fx.rows));
    } catch (eA) { Logger.log('خطأ أرشفة المصروفات: ' + eA.message); }

    /* كل واحدة لوحدها: بنحسب، وبنكتب، وبنسجّل السبب لو وقعت.
       الحساب والكتابة اتنين منفصلين — فشل الكتابة كان بيتخبّى قبل كده. */
    function build(label, key, calc) {
      try {
        var r = calc();
        if (!r || r.ok === false) {
          failed.push(label + ': الحساب رجع ' + ((r && r.error) || 'فاضي'));
          return;
        }
        var kb = snapSave_(key, r);
        done.push(label + ' (' + kb + 'ك.ب)');
      } catch (e) {
        failed.push(label + ': ' + e.message);
      }
    }

    build('الديون',    'debts',     function () { return getDebtsData(); });
    build('المخزون',   'inventory', function () { return getInventoryAging_uncached(); });
    /* أرقام العميل الواحد لصفحة المتابعة — مرة لكل نسخة احتياطية، بعد الديون والمخزون عشان لو طوّلت متأخرهمش */
    try { callsxPhoneLinks_(); fxClearCache_('fx_calllist'); } catch (eL) { Logger.log('خطأ ربط أرقام العملاء: ' + eL.message); }

    // نفضّي الكاش عشان أول فتحة جاية تقرا اللقطة الجديدة
    ['snap_debts', 'snap_inventory', 'snap_agents', 'fx_home_bundle', 'fx_inv_aging', 'fx_debts']
      .forEach(fxClearCache_);

    var secs = Math.round((new Date().getTime() - t0) / 1000);
    var props = PropertiesService.getScriptProperties();
    props.setProperty('lastSnapshotAt',
      Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss') + ' (' + secs + ' ثانية)');
    /* السبب بيتحفظ عشان يظهر في الداشبورد — مش في اللوج بس */
    props.setProperty('lastSnapshotResult',
      (failed.length ? '❌ ' + failed.join(' | ') : '✅ ' + done.join('، ')));

    Logger.log('📸 اللقطة: ' + secs + ' ثانية — نجح: ' + (done.join('، ') || 'ولا حاجة') +
               (failed.length ? ' | فشل: ' + failed.join(' | ') : ''));
    if (failed.length) {
      sendTelegramStaff('⚠️ اللقطة فشلت\n' + SEP + '\n' + failed.join('\n'), PERSONAL_CHAT);
    }
  } finally {
    lock.releaseLock();
  }
}

// ── تشغيل التحديث التلقائي كل ساعة (بيتنادى من زرار في الداشبورد) ──
function setupSnapshotTrigger() {
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'buildSnapshot') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('buildSnapshot').timeBased().everyHours(1).create();
  Logger.log('✅ التحديث التلقائي اشتغل — هيبني لقطة جديدة كل ساعة');
  return { ok: true };
}

function snapshotStatus() {
  var props = PropertiesService.getScriptProperties();
  var on = ScriptApp.getProjectTriggers().some(function (t) {
    return t.getHandlerFunction() === 'buildSnapshot';
  });
  var names = ['debts', 'inventory'];
  var files = names.map(function (n) {
    var s = snapLoad_(n);
    return { name: n, ready: !!s, builtAt: s ? (s.snapshot_at || '') : '' };
  });
  return {
    ok: true,
    triggerOn: on,
    lastRun: props.getProperty('lastSnapshotAt') || '',
    lastResult: props.getProperty('lastSnapshotResult') || '',
    files: files
  };
}

// ── نسخ تقرا اللقطة الأول، ولو مش موجودة بتحسب عادي ──
function getDebtsSnap() {
  var s = snapLoad_('debts');
  if (s && s.v === DEBTS_FORMAT_V) return s;   // لقطة بحساب قديم → نحسب من جديد
  return fxDebtsCached_();
}

function getInventorySnap() {
  var s = snapLoad_('inventory');
  if (s) return s;
  return getInventoryAging();
}

function getAgentsSnap() {
  var s = snapLoad_('agents');
  if (s) return s;
  return getAgentsData();
}

function getExpiryByMonthSnap() {
  var inv = getInventorySnap();
  if (!inv || !inv.ok) return { ok: false, error: (inv && inv.error) || 'تعذّر تحليل المخزون' };
  return {
    ok: true,
    generated_date: inv.generated_date,
    snapshot_at: inv.snapshot_at || '',
    expired: inv.expiry_by_month.expired,
    months: inv.expiry_by_month.months
  };
}

// ── الحزمة السريعة للصفحة الرئيسية: لحظي + لقطة ──
function getHomeBundleFast() {
  function safe_(label, fn) {
    try { return fn(); }
    catch (err) { return { ok: false, error: label + ': ' + err.message }; }
  }

  return {
    ok: true,
    // لحظي
    daily:       safe_('daily',       function () { return getSystemDailyTotals(); }),
    attendance:  safe_('attendance',  function () {   // Connecteam بره: نحفظه دقيقة بدل ما نسأله مع كل فتحة
      var c = fxCacheGet_('fx_att_live'); if (c) return c;
      var a = getAttendanceLiveV2(); if (a && a.ok) fxCachePut_('fx_att_live', a, 60); return a;
    }),
    maintenance: safe_('maintenance', function () { return getMaintenanceStatus(); }),
    // من اللقطة
    expiry:      safe_('expiry',      function () { return getExpiryByMonthSnap(); }),
    debts:       safe_('debts',       function () { return getDebtsSnap(); }),
    generated:   Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm:ss')
  };
}


// ═══════════════════════════════════════════════════════════════════
// 👥 حزمة الموظفين — نداء واحد بدل تلاتة
//
// المشكلة: صفحة الموظفين كانت بتبعت 3 طلبات (حضور مباشر + سجل + أداء)،
// واتنين منهم بيكلموا Connecteam. وApps Script بينفّذ طلبات نفس المستخدم
// واحد ورا التاني، فالمجموع كان بيوصل لدقيقة.
//
// الحل: قراءة واحدة من Connecteam بتغطي الفترة كلها، و"مين موجود دلوقتي"
// بيتحسب من نفس البيانات (الشيفتات المفتوحة النهاردة) بدل نداء تاني.
// ═══════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════
// ⚡ كاش عام للنداءات التقيلة اللي مش في اللقطة
// السبب: getMonthTotalsRaw بيقرا شهر كامل من الملفات، وgetProfitLoss
// وgetExpensesData بيقروا شيتات كاملة. من غير كاش، كل فتحة صفحة
// بتعيد الشغل من الأول.
// ═══════════════════════════════════════════════════════════════════
/* 🆕 مدة الكاش بتتحدد حسب الفترة نفسها.
   المشكلة اللي كانت: كل الفترات كانت بكاش 10 دقايق — يعني "اليوم"
   (بيتغير مع كل فاتورة) بياخد نفس معاملة "الشهر اللي فات"
   (بيانات مقفولة مش هتتغير). فلو بعت فاتورة دلوقتي كنت تستنى
   10 دقايق زيادة على تأخير نظام البيع نفسه. */
function cacheTTL_(params) {
  var r = (params && params.range) || 'month';
  if (params && params.from && params.to) return 1800;  // فترة مخصصة = تاريخ ثابت
  if (r === 'today')      return 45;      // أقل حاجة — البيانات حية
  if (r === 'yesterday')  return 900;     // خلصت، بس ممكن مرتجع متأخر
  if (r === 'week')       return 300;
  if (r === 'month')      return 300;     // فيه النهاردة جواه
  if (r === 'lastMonth')  return 3600;    // مقفول خلاص
  return 600;
}

function cachedCall_(name, params, fn, seconds) {
  var key = 'fx_c_' + name + '_' + JSON.stringify(params || {});
  var hit = fxCacheGet_(key);
  if (hit) { hit.cached = true; return hit; }
  var out = fn();
  if (out && out.ok !== false) fxCachePut_(key, out, seconds || 300);
  return out;
}

function getStaffHub(params) {
  try {
    params = params || {};
    var tz = 'Africa/Cairo';
    var now = new Date();
    var today = Utilities.formatDate(now, tz, 'yyyy-MM-dd');

    // مفتاح كاش حسب الفترة المطلوبة
    var ck = 'fx_hub_' + (params.from ? (params.from + '_' + params.to) : (params.range || 'month'));
    var cached = fxCacheGet_(ck);
    if (cached) { cached.cached = true; return cached; }

    // (١) الأداء من شيت الموظفين
    var kpi = {};
    try { kpi = getStaffKPIData(params); } catch (e) { kpi = { employees: [], error: e.message }; }

    // (٢) الفترة المطلوبة للحضور — نفس التفسير بالظبط
    var R = resolveRange_(params);
    var from = R.from, to = R.to, label = R.label;

    // لو الفترة مش شاملة النهاردة، بنمدّها عشان نعرف مين موجود دلوقتي
    var ctTo = (to < today) ? today : to;

    // (٣) قراءة واحدة من Connecteam
    var rows = [], live = [], ctError = null;
    var r = ctGetShifts_(from, ctTo);
    if (!r.ok) {
      ctError = r.error;
    } else {
      var map = ctUserMap_();
      var nowSec = Math.floor(Date.now() / 1000);

      r.shifts.forEach(function (entry) {
        var nm = ctName_(entry.userId, map);
        ctShiftsOf_(entry).forEach(function (sh) {
          var a = ctTs_(sh.start);
          if (!a) return;
          var b = ctTs_(sh.end);
          var startD = new Date(a * 1000);
          var dateStr = Utilities.formatDate(startD, tz, 'yyyy-MM-dd');

          // شيفت مفتوح النهاردة = الراجل موجود دلوقتي
          if (!b && dateStr === today) {
            live.push({ name: nm, checkInTimestamp: a,
                        elapsedMinutes: Math.round((nowSec - a) / 60) });
          }

          // السجل: بس الأيام اللي جوه الفترة المطلوبة
          if (dateStr < from || dateStr > to) return;
          var endD = b ? new Date(b * 1000) : null;
          rows.push({
            date: dateStr,
            name: nm,
            checkIn: Utilities.formatDate(startD, tz, 'hh:mm a'),
            checkOut: endD ? Utilities.formatDate(endD, tz, 'hh:mm a') : 'مفتوح',
            durationMin: endD ? Math.round((b - a) / 60) : null
          });
        });
      });
      rows.sort(function (x, y) { return x.date.localeCompare(y.date) || x.name.localeCompare(y.name); });
    }

    var out = {
      ok: true,
      label: label, from: from, to: to,
      employees: kpi.employees || [],
      daily: kpi.daily || [],
      targets: kpi.targets || TARGETS,
      live: live,
      liveCount: live.length,
      rows: rows,
      attendanceError: ctError
    };

    fxCachePut_(ck, out, 120);   // دقيقتين
    return out;
  } catch (e) {
    return { ok: false, error: e.message };
  }
}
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

// ==== MODULE 95_server_update (split from server/Code.js; load order = file name order) ====


/* ═══ 🔄 تحديث السيرفر من زرار في اللوحة ═══
   Claude بيرفع الكود الجديد على Drive بتاعك (ملف خاص — مش على GitHub عشان فيه مفاتيح البوت)،
   والزرار ده بيقراه ويحطه مكان الكود الحالي ويعمل New version على نفس الرابط.
   محتاج مرة واحدة: تشغيل Google Apps Script API من script.google.com/home/usersettings */
var SERVER_SRC_URL = 'https://raw.githubusercontent.com/elsousypharmacy-create/pharmacy/main/server/Code.js';
/* جوجل بتسمح بـ 200 نسخة بس للمشروع، وكل تحديث بيعمل نسخة. لما توصل للحد التحديث بيفشل. */
var SERVER_VERSION_LIMIT_MSG = 'مشروع السيرفر وصل للحد الأقصى (200 نسخة) فجوجل مش هتعمل نسخة جديدة، والتحديث مش هيركب. ' +
  'الحل: افتح script.google.com ← مشروع الصيدلية ← «Project history» (سجل المشروع) ← امسح النسخ القديمة (سيب آخر 20 نسخة) ← وبعدها دوس «حدّث السيرفر» تاني.';
var SERVER_VERSION_MAX = 200, SERVER_VERSION_WARN = 170;
/* عدد النسخ المحفوظة في المشروع (كاش ساعة). -1 = مقدرتش أعدّها. */
function serverVersionCount_(force) {
  var C = CacheService.getScriptCache();
  if (!force) { try { var h = C.get('srv_ver_cnt'); if (h) return parseInt(h, 10); } catch (e0) {} }
  try {
    var H = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, id = ScriptApp.getScriptId(), n = 0, tok = '';
    for (var i = 0; i < 6; i++) {
      var r = UrlFetchApp.fetch('https://script.googleapis.com/v1/projects/' + id + '/versions?pageSize=50' + (tok ? '&pageToken=' + encodeURIComponent(tok) : ''), { headers: H, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) return -1;
      var j = JSON.parse(r.getContentText());
      n += (j.versions || []).length; tok = j.nextPageToken || '';
      if (!tok) break;
    }
    try { C.put('srv_ver_cnt', String(n), 3600); } catch (e2) {}
    return n;
  } catch (e) { return -1; }
}
/* تنبيه على تيليجرام مرة كل ٢٤ ساعة لما النسخ تقرب تخلص، قبل ما التحديث يفشل */
function warnVersionsIfNeeded_() {
  var n = serverVersionCount_(), P = PropertiesService.getScriptProperties();
  if (n < SERVER_VERSION_WARN) return;
  var last = parseInt(P.getProperty('SERVER_VER_WARNED') || '0', 10);
  if (Date.now() - last < 24 * 3600000) return;
  P.setProperty('SERVER_VER_WARNED', String(Date.now()));
  sendTelegramStaff('⚠️ نسخ السيرفر ' + n + ' من ' + SERVER_VERSION_MAX + ' — قربت تخلص. امسح القديم من script.google.com ← المشروع ← Project history (سيب آخر 20)، وإلا التحديث هيفشل.', PERSONAL_CHAT);
}
/* بعد أي تحديث بيغيّر حساب الديون، بنبني اللقطة من جديد في أول مرور للتحديث التلقائي (مرة واحدة)،
   عشان الداشبورد ماينتظرش لقطة الساعة وهو شايف حساب قديم. */
function rebuildDebtsSnapshotIfFormatChanged_() {
  var P = PropertiesService.getScriptProperties();
  if (P.getProperty('DEBTS_V_BUILT') === String(DEBTS_FORMAT_V)) return;
  P.setProperty('DEBTS_V_BUILT', String(DEBTS_FORMAT_V));   // قبل البناء، عشان لو وقع مانكرّرش كل ١٥ دقيقة
  buildSnapshot();
}
function serverSrc_() {
  var r = UrlFetchApp.fetch(SERVER_SRC_URL + '?t=' + Date.now(), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) return null;
  var src = r.getContentText('UTF-8');
  var sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, src, Utilities.Charset.UTF_8));
  return { src: src, sig: sig };
}
function serverUpdateInfo() {
  /* الكود كبير (≈٦٠٠ ك) فمش بنجيبه من GitHub في كل فتحة للرئيسية — كاش دقيقتين */
  var C = CacheService.getScriptCache();
  try { var hit = C.get('srv_upd_info'); if (hit) return JSON.parse(hit); } catch (eC) {}
  var s = serverSrc_(), P = PropertiesService.getScriptProperties();
  var out = { ok: true, available: !!s, newer: !!s && P.getProperty('SERVER_SRC_SIG') !== s.sig,
              lastUpdate: P.getProperty('SERVER_UPDATED_AT') || '', autoOn: autoUpdateOn_(),
              versions: serverVersionCount_(), versionsMax: SERVER_VERSION_MAX };
  try { C.put('srv_upd_info', JSON.stringify(out), 120); } catch (eP) {}
  return out;
}
/* 🔁 التحديث التلقائي: كل 15 دقيقة يشوف GitHub — لو فيه نسخة جديدة يركّبها ويبعتلك على تيليجرام */
function autoUpdateOn_() {
  return ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'autoServerUpdate'; });
}
function setAutoUpdate(on) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'autoServerUpdate') ScriptApp.deleteTrigger(t); });
  if (on) ScriptApp.newTrigger('autoServerUpdate').timeBased().everyMinutes(15).create();
  return { ok: true, autoOn: !!on };
}
function autoServerUpdate() {
  try { maybeEnsureTriggers_(); } catch (eT) {}
  try { warnVersionsIfNeeded_(); } catch (eW) {}
  try { rebuildDebtsSnapshotIfFormatChanged_(); } catch (eB) {}
  var s = serverSrc_(), P = PropertiesService.getScriptProperties();
  if (!s || P.getProperty('SERVER_SRC_SIG') === s.sig) { if (s) P.deleteProperty('SERVER_PEND_SIG'); return; }
  if (P.getProperty('SERVER_FAILED_SIG') === s.sig) return;          /* النسخة دي فشلت قبل كده — منحاولش كل ربع ساعة */
  /* 🔗 تجميع: كل تحديث بياكل نسخة من الـ 200، فلو الكود لسه بيتعدّل منركّبش غير لما يثبت ١٠ دقايق */
  if (P.getProperty('SERVER_PEND_SIG') !== s.sig) {
    P.setProperty('SERVER_PEND_SIG', s.sig); P.setProperty('SERVER_PEND_AT', String(Date.now())); return;
  }
  if (Date.now() - parseInt(P.getProperty('SERVER_PEND_AT') || '0', 10) < 10 * 60000) return;
  var r = serverUpdate();
  if (r && r.ok) {
    P.deleteProperty('SERVER_FAILED_SIG');
    sendTelegramStaff('🔄 السيرفر اتحدّث تلقائي — نسخة ' + r.version + ' (' + r.at + ')', PERSONAL_CHAT);
  } else if (r && r.limit) {
    /* مش بنعلّم النسخة كفاشلة — هنحاول تاني كل ربع ساعة لحد ما تمسح نسخ قديمة. التنبيه مرة كل ١٢ ساعة بس. */
    var lastN = parseInt(P.getProperty('SERVER_LIMIT_NOTIFIED') || '0', 10);
    if (Date.now() - lastN > 12 * 3600000) {
      P.setProperty('SERVER_LIMIT_NOTIFIED', String(Date.now()));
      sendTelegramStaff('⚠️ ' + r.error, PERSONAL_CHAT);
    }
  } else {
    P.setProperty('SERVER_FAILED_SIG', s.sig);
    sendTelegramStaff('⚠️ التحديث التلقائي للسيرفر فشل:\n' + ((r && r.error) || 'سبب مش معروف') + '\nالنسخة الحالية شغالة عادي.', PERSONAL_CHAT);
  }
}
function serverUpdate() {
  var s = serverSrc_();
  if (!s) return { ok: false, error: 'مقدرتش أوصل للكود الجديد على GitHub' };
  var src = s.src;
  /* فحص أمان: الكود لازم يكون كامل قبل ما نحطه */
  if (src.length < 100000 || src.indexOf('function doGet(') === -1 || src.indexOf('function doPost(') === -1 || src.indexOf('function serverUpdate(') === -1)
    return { ok: false, error: 'الكود على GitHub ناقص أو مش سليم — مش هحدّث' };
  /* المفاتيح لازم تكون متخزنة قبل ما نحط نسخة من غير مفاتيح */
  var P0 = PropertiesService.getScriptProperties();
  if (!P0.getProperty('BOT_TOKEN') || !P0.getProperty('GEMINI_API_KEY')) return { ok: false, error: 'المفاتيح مش متخزنة — مش هحدّث' };
  var token = ScriptApp.getOAuthToken(), id = ScriptApp.getScriptId(), H = { Authorization: 'Bearer ' + token };
  var api = 'https://script.googleapis.com/v1/projects/' + id;
  var r = UrlFetchApp.fetch(api + '/content', { headers: H, muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) {
    var msg = r.getContentText();
    var em = ''; try { em = JSON.parse(msg).error.message; } catch (e) { em = msg; }
    return { ok: false, error: (/insufficient|scope/i.test(em) ? 'الصلاحيات الجديدة لسه متوافقش عليها — اعمل New version ووافق. ' : '') +
      'Apps Script API ' + r.getResponseCode() + ': ' + String(em).slice(0, 300) };
  }
  var content = JSON.parse(r.getContentText()), done = false;
  (content.files || []).forEach(function (file) {
    if (!done && file.type === 'SERVER_JS' && String(file.source || '').indexOf('function doGet(') !== -1) { file.source = src; done = true; }
  });
  if (!done) return { ok: false, error: 'مش لاقي ملف الكود الأساسي في المشروع' };
  r = UrlFetchApp.fetch(api + '/content', { method: 'put', contentType: 'application/json', headers: H, muteHttpExceptions: true,
    payload: JSON.stringify({ files: content.files }) });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'حفظ الكود: ' + r.getContentText().slice(0, 200) };
  var stamp = Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm');
  r = UrlFetchApp.fetch(api + '/versions', { method: 'post', contentType: 'application/json', headers: H, muteHttpExceptions: true,
    payload: JSON.stringify({ description: 'تحديث من اللوحة ' + stamp }) });
  if (r.getResponseCode() !== 200) {
    var vtxt = r.getContentText();
    if (r.getResponseCode() === 429 || /limit of \d+ versions/i.test(vtxt))
      return { ok: false, limit: true, error: SERVER_VERSION_LIMIT_MSG };
    return { ok: false, error: 'New version: ' + vtxt.slice(0, 200) };
  }
  var ver = JSON.parse(r.getContentText()).versionNumber;
  var depId = (WEB_APP_URL.match(/\/s\/([^/]+)\/exec/) || [])[1];
  r = UrlFetchApp.fetch(api + '/deployments/' + depId, { method: 'put', contentType: 'application/json', headers: H, muteHttpExceptions: true,
    payload: JSON.stringify({ deploymentConfig: { scriptId: id, versionNumber: ver, manifestFileName: 'appsscript', description: 'تحديث من اللوحة ' + stamp } }) });
  if (r.getResponseCode() !== 200) return { ok: false, error: 'Deploy: ' + r.getContentText().slice(0, 200), version: ver };
  var P = PropertiesService.getScriptProperties();
  P.setProperty('SERVER_SRC_SIG', s.sig);
  P.setProperty('SERVER_UPDATED_AT', stamp);
  try { CacheService.getScriptCache().remove('srv_upd_info'); CacheService.getScriptCache().remove('srv_ver_cnt'); } catch (eR) {}
  try { maybeEnsureTriggers_(); } catch (eT) {}
  return { ok: true, version: ver, at: stamp };
}
