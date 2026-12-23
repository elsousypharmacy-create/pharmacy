/* ═══ Cloudflare Worker: صيدلية السوسي ═══
   1) ويبهوك واتساب (زي ما هو بالظبط): GET تأكيد ميتا، POST بيتبعت لـ Apps Script.
   2) طبقة سريعة قدام Apps Script: القراية بتترد من قاعدة D1 في أجزاء من الثانية،
      وبتتحدّث من Google في الخلفية. لو D1 مش مربوطة، بيعدّي الطلب عادي.
   مفيش أي أسرار في الملف ده. */
const GAS_URL = 'https://script.google.com/macros/s/AKfycbyETI5UTPwpMFOu-aWoKKHqyppa7ctTVJjckmbTxegDq7E3R3p6aEBzqt275HNL8SBfWg/exec';

/* القراية المسموحة وعمرها بالثواني (بعده بيترد القديم وبيتحدّث في الخلفية) */
const TTL = {
  callsGet: 8, callsList: 300, callsReport: 60,
  getHomeBundle: 60, getStaffKPI: 60, getSystemDailyTotals: 60, getMonthTotalsRaw: 120,
  getBotChats: 20, getShortages: 120, getStaffHub: 60, getExpensesData: 120, getSMSLogFast: 120,
  getCustomers: 300, getNewCustomersDetail: 300, getHistory: 300, getDebtsData: 300,
  getProfitLoss: 300, getInventoryAging: 600, getBalanceSheet: 300, getCustomerVisits: 300
};
const MAX_STALE = { callsGet: 600 };          /* أقصى عمر للقديم قبل ما نستنى Google */
const MAX_STALE_DEF = 6 * 3600;
const CALL_ST = { done: 1, noanswer: 1, later: 1, wrong: 1, blocked: 1 };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'content-type,x-muse-bridge-token', 'Access-Control-Max-Age': '86400' };
/* جسر البومة (Muse) للقراءة بس: Apps Script ما بيقراش هيدرز، فالتوكن بييجي هنا
   في هيدر X-Muse-Bridge-Token (من خزنة Muse) والـ Worker بيحطه في جسم الطلب
   bridgeToken قبل ما يبعته لـ Apps Script، ويرجع الرد على طول. التوكن عمره ما
   بيتحط في URL ولا بيتلوّج، والعمليات المسموحة list/get/kpis بس. */
const MUSE_BRIDGE_OPS = { museWhatsAppBridge: { list: 1, get: 1, kpis: 1 }, museStatusBridge: { today: 1 } };
async function museBridge(request, body) {
  const token = request.headers.get('x-muse-bridge-token') || '';
  if (token.length < 32 || /\s/.test(token))
    return out(JSON.stringify({ ok: false, error: 'unauthorized' }), null, 401);
  let d;
  try { d = JSON.parse(body); } catch (e) { return out(JSON.stringify({ ok: false, error: 'bad request' }), null, 400); }
  if (!d || !MUSE_BRIDGE_OPS[d.action] || !MUSE_BRIDGE_OPS[d.action][d.operation])
    return out(JSON.stringify({ ok: false, error: 'read-only bridge: operation not allowed' }), null, 403);
  d.bridgeToken = token;   /* الهيدر هو المصدر الوحيد؛ أي bridgeToken في الجسم بيتلغي */
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d), redirect: 'follow' });
  return out(await r.text());
}

function out(body, extra, status) {
  return new Response(body, { status: status || 200, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, CORS, extra || {}) });
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join('');
}
function gasQs(u) { const p = new URLSearchParams(u.search); p.delete('_ts'); return p.toString(); }
async function cacheKey(u) {
  const p = new URLSearchParams(u.search); p.delete('_ts');
  const pin = p.get('pin'); p.delete('pin'); p.sort();
  return p.toString() + (pin ? '|' + await sha('pin|' + pin) : '');
}
async function gas(qs) {
  const r = await fetch(GAS_URL + '?' + qs, { redirect: 'follow' });
  return await r.text();
}
function goodBody(t) {
  if (!t || t.length > 1500000) return false;
  try { const j = JSON.parse(t); return !!j && j.ok !== false && !j.lockError && !j.pinError; } catch (e) { return false; }
}
/* التخزين: ذاكرة الـ Worker الأول (أسرع حاجة)، وD1 لو مربوطة (بتفضل بعد إعادة التشغيل) */
const MEM = new Map();
async function sGet(env, k) {
  const m = MEM.get(k); if (m) return m;
  if (!env.DB) return null;
  try { const r = await env.DB.prepare('SELECT body, at FROM c WHERE k = ?').bind(k).first(); if (r) { const v = { body: r.body, at: r.at, ref: 0 }; MEM.set(k, v); return v; } } catch (e) {}
  return null;
}
async function put(env, k, t, at) {
  const v = { body: t, at: at || Date.now(), ref: 0 };
  MEM.set(k, v);
  if (MEM.size > 300) MEM.delete(MEM.keys().next().value);
  if (env.DB) await env.DB.prepare('INSERT INTO c (k, body, at, ref) VALUES (?, ?, ?, 0) ON CONFLICT(k) DO UPDATE SET body = excluded.body, at = excluded.at, ref = 0')
    .bind(k, t, v.at).run();
}
async function refresh(env, k, qs, now) {
  /* واحد بس يحدّث في نفس الوقت */
  const m = MEM.get(k);
  if (m) { if (m.ref > now - 20000) return; m.ref = now; }
  if (env.DB) {
    const claim = await env.DB.prepare('UPDATE c SET ref = ? WHERE k = ? AND ref < ?').bind(now, k, now - 20000).run();
    if (!claim.meta || claim.meta.changes !== 1) return;
  }
  try { const t = await gas(qs); if (goodBody(t)) await put(env, k, t); } catch (e) { if (m) m.ref = 0; }
}

/* ⚡ تغذية الرئيسية (FEED): الـ Worker بيسحب أرقام الرئيسية من Google بنفسه في الخلفية (cron كل دقيقة)
   بمفتاح FEED_TOKEN (سر في Cloudflare بس، مش في الكود)، ويحفظها في D1 — فالداشبورد بيفتح في ثانية.
   - كل دقيقة لو حد فتح الرئيسية في آخر 20 دقيقة، وكل 10 دقايق غير كده.
   - Google بيبعت مع الأرقام بصمة HMAC للرقم السري (بالمفتاح ده)، مش الرقم نفسه: الـ Worker بيحسب
     بصمة الرقم اللي جاي في الطلب ويقارن، فالقفل لسه بالرقم السري وعلى السيرفر، من غير ما نسأل Google كل مرة.
   - البصمة بتتصدّق لو السحبة أحدث من 15 دقيقة بس؛ لو الرقم اتغيّر في Google، السحبة الجاية بتجيب البصمة الجديدة.
   - لو التغذية مش موجودة/قديمة/البصمة مش مطابقة: الطريق القديم زي ما هو (Google بيقرر). */
const FEED_ACTIONS = { getHomeBundle: '', getStaffKPI: 'today', getMonthTotalsRaw: 'today' };
const FEED_AUTH_MS = 15 * 60000, FEED_FRESH_MS = 150000, FEED_ACTIVE_MS = 20 * 60000, FEED_IDLE_MS = 10 * 60000;
let FEED = null, FEED_SEEN_W = 0, FEED_REG_AT = 0;
async function hmacHex(key, msg) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const b = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(msg));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
function sameStr(a, b) {
  a = String(a || ''); b = String(b || '');
  if (!a || a.length !== b.length) return false;
  let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function feedLoad(env) {
  if (FEED && Date.now() - FEED.loaded < 20000) return FEED;
  if (!env.DB) return FEED;
  try {
    const r = await env.DB.prepare("SELECT body, at FROM c WHERE k = 'feed:v1'").first();
    if (r) { const j = JSON.parse(r.body); FEED = { at: r.at, pinMac: j.pinMac || '', data: j.data || {}, loaded: Date.now() }; }
  } catch (e) {}
  return FEED;
}
/* الرقم السري صح حسب بصمة آخر سحبة؟ true / false / null (مفيش سحبة حديثة: نسأل Google) */
async function feedPinOk(env, pin) {
  if (!env.FEED_TOKEN || !pin) return null;
  const f = await feedLoad(env);
  if (!f || !f.pinMac || Date.now() - f.at > FEED_AUTH_MS) return null;
  return sameStr(await hmacHex(env.FEED_TOKEN, pin), f.pinMac);
}
function feedMarkSeen(env, ctx) {
  const now = Date.now();
  if (!env.DB || now - FEED_SEEN_W < 60000) return;
  FEED_SEEN_W = now;
  ctx.waitUntil(env.DB.prepare("INSERT INTO c (k, body, at, ref) VALUES ('feed:seen', '', ?, 0) ON CONFLICT(k) DO UPDATE SET at = excluded.at").bind(now).run().catch(() => {}));
}
async function feedRead(u, env, ctx, action) {
  if (FEED_ACTIONS[action] === undefined || !env.FEED_TOKEN) return null;
  for (const k of u.searchParams.keys()) if (k !== 'action' && k !== 'pin' && k !== '_ts' && k !== 'range') return null;
  if ((u.searchParams.get('range') || '') !== FEED_ACTIONS[action]) return null;
  feedMarkSeen(env, ctx);
  if (await feedPinOk(env, u.searchParams.get('pin') || '') !== true) return null;
  const body = FEED.data[action];
  if (!body) return null;
  const age = Date.now() - FEED.at;
  return out(age > FEED_FRESH_MS && body.charAt(0) === '{' ? '{"_stale":1,"_age":' + Math.round(age / 1000) + ',' + body.slice(1) : body, { 'x-cache': 'feed' });
}
/* السحبة نفسها (cron) */
async function feedPull(env, force) {
  if (!env.FEED_TOKEN || !env.DB) return { skipped: 'no token/db' };
  const now = Date.now();
  let feedAt = 0, seenAt = 0;
  try {
    const rs = await env.DB.prepare("SELECT k, at FROM c WHERE k IN ('feed:v1', 'feed:seen')").all();
    (rs.results || []).forEach(r => { if (r.k === 'feed:v1') feedAt = r.at; else seenAt = r.at; });
  } catch (e) {}
  const every = now - seenAt < FEED_ACTIVE_MS ? 45000 : FEED_IDLE_MS;
  if (!force && now - feedAt < every) return { skipped: 'fresh' };
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'workerFeed', token: env.FEED_TOKEN }), redirect: 'follow' });
  let j; try { j = JSON.parse(await r.text()); } catch (e) { return { error: 'bad answer' }; }
  if (!j || !j.ok) return { error: (j && j.error) || 'failed' };
  const data = {};
  for (const a in FEED_ACTIONS) { const t = JSON.stringify(j.data && j.data[a]); if (goodBody(t)) data[a] = t; }
  const body = JSON.stringify({ pinMac: j.pinMac || '', data });
  if (body.length > 1900000) return { error: 'too big' };
  await env.DB.prepare("INSERT INTO c (k, body, at, ref) VALUES ('feed:v1', ?, ?, 0) ON CONFLICT(k) DO UPDATE SET body = excluded.body, at = excluded.at, ref = 0").bind(body, now).run();
  FEED = { at: now, pinMac: j.pinMac || '', data, loaded: now };
  return { ok: true, keys: Object.keys(data) };
}

/* ⚡ تغذية باقي الشاشات (FEED X — 2026-12-23، أحمد: «ابدأ»): نفس فكرة تغذية الرئيسية لشاشات تانية بتستنى Google.
   الـ cron بيسحب شاشة واحدة كل دقيقة (الأقدم الأول): كل 5 دقايق للشاشة لو حد فتح الداشبورد أو صفحة المتابعة
   في آخر 20 دقيقة، وكل 25 دقيقة غير كده. القراية منها بنفس بصمة الرقم السري (feedPinOk)، ومن غير أي باراميتر
   غير اللي هنا بالظبط، وأقدم من 30 دقيقة مبتتستخدمش. صفحة المتابعة (callsExtras) بتتشيّك ببصمة كود الموظفين،
   ولو الكود مش مطابق الطلب بيروح Google (هو اللي بيعدّ المحاولات الغلط). الإعدادات مش هنا عن قصد. */
const FEEDX = { getDebtsData: '', getInventoryAging: '', callsReport: '', getCustomers: '', getSystemDailyTotals: '', getBalanceSheet: '',
  getNewCustomersDetail: 'range=month', getCustomerVisits: 'days=90', getSMSLogFast: 'days=30', callsExtras: '' };
const FEEDX_ACTIVE_MS = 5 * 60000, FEEDX_IDLE_MS = 25 * 60000, FEEDX_MAX_AGE = 30 * 60000;
function feedxParams(u) { const p = new URLSearchParams(u.search); ['action', 'pin', '_ts'].forEach(k => p.delete(k)); p.sort(); return p.toString(); }
function withAge(body, age) { return age > FEED_FRESH_MS && body.charAt(0) === '{' ? '{"_stale":1,"_age":' + Math.round(age / 1000) + ',' + body.slice(1) : body; }
async function feedxRead(u, env, ctx, action) {
  if (FEEDX[action] === undefined || action === 'callsExtras' || !env.FEED_TOKEN || !env.DB) return null;
  if (feedxParams(u) !== FEEDX[action]) return null;
  feedMarkSeen(env, ctx);
  if (await feedPinOk(env, u.searchParams.get('pin') || '') !== true) return null;
  const row = await sGet(env, 'feedx:' + action);
  if (!row) return null;
  const age = Date.now() - row.at;
  if (age > FEEDX_MAX_AGE) return null;
  return out(withAge(row.body, age), { 'x-cache': 'feedx' });
}
async function sha256hex(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
const MINE_EMPTY = by => ({ name: by, today: { n: 0, done: 0, noanswer: 0, later: 0, wrong: 0 }, d30: { done: 0, back: 0, outs: { back: 0, order: 0, upset: 0, noneed: 0, none: 0 }, wa: 0 }, rank: null, staffToday: 0 });
async function callsExtras(u, env, ctx) {
  const code = (u.searchParams.get('code') || '').trim(), by = (u.searchParams.get('by') || '').trim();
  if (env.DB) {
    feedMarkSeen(env, ctx);
    const row = code ? await sGet(env, 'feedx:callsExtras') : null;
    if (row && Date.now() - row.at < FEEDX_MAX_AGE) {
      let j = null; try { j = JSON.parse(row.body); } catch (e) {}
      if (j && j.codeHash && sameStr(await sha256hex('callscode|' + code), j.codeHash)) {
        const mine = (j.mineBy && j.mineBy[by]) || MINE_EMPTY(by); mine.target = mine.target || j.target;
        return out(JSON.stringify({ ok: true, at: j.at || row.at, debts: j.debts, stock: j.stock, mine, fast: 1 }), { 'x-cache': 'feedx' });
      }
    }
  }
  return out(await gas(gasQs(u)), { 'x-cache': 'miss' });
}
/* السحبة: شاشة واحدة في كل دقيقة */
async function feedxPull(env) {
  if (!env.FEED_TOKEN || !env.DB) return { skipped: 'no token/db' };
  const now = Date.now(), last = {};
  let seenAt = 0;
  try {
    /* feedx:<شاشة> = آخر نسخة نجحت، feedxtry:<شاشة> = آخر محاولة (عشان شاشة بتفشل ما توقفش الباقي) */
    const rs = await env.DB.prepare("SELECT k, at FROM c WHERE k = 'feed:seen' OR k LIKE 'feedx%'").all();
    (rs.results || []).forEach(r => {
      if (r.k === 'feed:seen') { seenAt = r.at; return; }
      const a = r.k.slice(r.k.indexOf(':') + 1);
      last[a] = Math.max(last[a] || 0, r.at || 0);
    });
  } catch (e) {}
  const every = now - seenAt < FEED_ACTIVE_MS ? FEEDX_ACTIVE_MS : FEEDX_IDLE_MS;
  const due = Object.keys(FEEDX).filter(a => now - (last[a] || 0) >= every).sort((a, b) => (last[a] || 0) - (last[b] || 0));
  if (!due.length) return { skipped: 'fresh' };
  const which = due[0];
  await env.DB.prepare("INSERT INTO c (k, body, at, ref) VALUES (?, '', ?, 0) ON CONFLICT(k) DO UPDATE SET at = excluded.at").bind('feedxtry:' + which, now).run();
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'workerFeedX', token: env.FEED_TOKEN, which }), redirect: 'follow' });
  let j; try { j = JSON.parse(await r.text()); } catch (e) { return { error: 'bad answer', which }; }
  if (!j || !j.ok) return { error: (j && j.error) || 'failed', which };
  const body = which === 'callsExtras' ? JSON.stringify(j.data || {}) : String(j.body || '');
  if (which === 'callsExtras' ? !(j.data && j.data.codeHash) : !goodBody(body)) return { error: 'not usable', which };
  await put(env, 'feedx:' + which, body, now);
  return { ok: true, which };
}

/* التسجيل: أول ما Google يأكد رقم سري صح، والتغذية مش شغالة، نبعت المفتاح لـ Google مع الرقم ده */
async function feedRegister(env, pin) {
  const r = await fetch(GAS_URL, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'workerFeedSetToken', pin, token: env.FEED_TOKEN }), redirect: 'follow' });
  const j = JSON.parse(await r.text());
  if (j && j.ok) return await feedPull(env, true);
  return j;
}

/* الرقم السري الصح بيتفتكر في ذاكرة الـ Worker بس (مش في D1)، بدل ما نسأل Google مع كل طلب.
   لو التأكيد أقدم من 30 ثانية بنعيد السؤال في الخلفية، فالرقم اللي اتلغى بيترفض في خلال ثواني.
   ولو أقدم من 10 دقايق بنستنى Google الأول. */
const AUTH_MS = 10 * 60000, AUTH_RECHECK_MS = 30000;
const AUTH = new Map(), AUTH_BUSY = new Set();
async function authCheck(k, pin) {
  const auth = JSON.parse(await gas('action=dashboardAuth&pin=' + encodeURIComponent(pin)));
  if (auth.ok) { AUTH.set(k, Date.now()); if (AUTH.size > 50) AUTH.delete(AUTH.keys().next().value); }
  else AUTH.delete(k);
  return auth;
}
async function authOk(pin, ctx, env) {
  const byFeed = env ? await feedPinOk(env, pin) : null;
  if (byFeed === true) return null;   /* بصمة آخر سحبة (أحدث من 15 دقيقة) */
  const k = await sha('auth|' + pin), now = Date.now(), at = AUTH.get(k);
  /* السحبة الحديثة بتقول الرقم ده مش هو: منعتمدش على الذاكرة، Google يقرر دلوقتي */
  if (at && now - at < AUTH_MS && byFeed !== false) {
    if (now - at > AUTH_RECHECK_MS && !AUTH_BUSY.has(k)) {
      AUTH_BUSY.add(k);
      ctx.waitUntil(authCheck(k, pin).catch(() => {}).finally(() => AUTH_BUSY.delete(k)));
    }
    return null;
  }
  const auth = await authCheck(k, pin);
  if (auth.ok && env && env.FEED_TOKEN && now - FEED_REG_AT > 10 * 60000) {
    const f = await feedLoad(env);
    if (!f || !f.pinMac || now - f.at > FEED_AUTH_MS) { FEED_REG_AT = now; ctx.waitUntil(feedRegister(env, pin).catch(() => {})); }
  }
  return auth.ok ? null : auth;
}

async function read(u, env, ctx, action) {
  if(action!=='callsGet' && action!=='callsList' && action!=='getShortages'){
    var pin=u.searchParams.get('pin')||'';
    if(!pin)return out(JSON.stringify({ok:false,lockError:true,error:'سجّل الدخول لعرض البيانات'}));
    const fed = (await feedRead(u, env, ctx, action)) || (await feedxRead(u, env, ctx, action));
    if (fed) return fed;
    var bad=await authOk(pin, ctx, env);
    if(bad)return out(JSON.stringify(bad));
  }
  const qs = gasQs(u);
  const k = await cacheKey(u), now = Date.now();
  const row = await sGet(env, k);
  if (row) {
    const age = now - row.at;
    if (age < TTL[action] * 1000) return out(row.body, { 'x-cache': 'hit' });
    if (age < (MAX_STALE[action] || MAX_STALE_DEF) * 1000) {
      ctx.waitUntil(refresh(env, k, qs, now));
      const b = row.body.charAt(0) === '{' ? '{"_stale":1,"_age":' + Math.round(age / 1000) + ',' + row.body.slice(1) : row.body;
      return out(b, { 'x-cache': 'stale' });
    }
  }
  const t = await gas(qs);
  if (goodBody(t)) ctx.waitUntil(put(env, k, t).catch(() => {}));
  return out(t, { 'x-cache': 'miss' });
}

/* حفظ نتيجة مكالمة: بتتكتب في Google، وبعدين النسخة السريعة بتتعدّل فورًا عشان باقي الموظفين يشوفوها */
const CALL_OUT = { back: 1, order: 1, upset: 1, noneed: 1 };
const HOLD_MS = 5 * 60000;
async function patchCalls(env, fn) {
  try {
    const row = await sGet(env, 'action=callsGet');
    if (!row) return;
    const j = JSON.parse(row.body); j.calls = j.calls || {}; j.holds = j.holds || {};
    fn(j);
    const now = Date.now();
    for (const k in j.holds) if (!j.holds[k] || j.holds[k].until <= now) delete j.holds[k];
    await put(env, 'action=callsGet', JSON.stringify(j), row.at);
  } catch (e) {}
}
async function callsSet(u, env) {
  const p = u.searchParams, key = p.get('key') || '', status = p.get('status') || '';
  if (!/^[0-9a-f]{16,64}$/.test(key) || (status && !CALL_ST[status])) return out(JSON.stringify({ ok: false, error: 'طلب غلط' }));
  const t = await gas(gasQs(u));
  let ok = false; try { ok = JSON.parse(t).ok === true; } catch (e) {}
  if (ok) await patchCalls(env, j => {
    delete j.holds[key];
    if (!status) { delete j.calls[key]; return; }
    const v = { status, note: (p.get('note') || '').slice(0, 500), at: Date.now(), by: (p.get('by') || '').trim().slice(0, 40) };
    const n = Math.floor(Number(p.get('n')) || 0), due = Math.floor(Number(p.get('due')) || 0), o = p.get('out') || '';
    if (status === 'noanswer' && n >= 1 && n <= 20) v.n = n;
    if (status === 'later' && due > 0) v.due = due;
    if (status === 'done' && CALL_OUT[o]) v.out = o;
    const wa = Math.floor(Number(p.get('wa')) || 0);
    if (status === 'noanswer' && wa > 0) v.wa = wa;
    j.calls[key] = v;
  });
  return out(t);
}
/* حجز عميل للموظف اللي فاتحه (عشان محدش تاني يكلمه في نفس الوقت) */
async function callsHold(u, env) {
  const p = u.searchParams, key = p.get('key') || '', by = (p.get('by') || '').trim().slice(0, 40);
  if (!/^[0-9a-f]{16,64}$/.test(key)) return out(JSON.stringify({ ok: false, error: 'طلب غلط' }));
  await patchCalls(env, j => { if (by) j.holds[key] = { by, until: Date.now() + HOLD_MS }; else delete j.holds[key]; });
  const t = await gas(gasQs(u));
  return out(t);
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(feedPull(env, false).then(r => { if (r && r.error) console.log('feed: ' + r.error); }).catch(e => console.log('feed failed: ' + e.message)));
    ctx.waitUntil(feedxPull(env).then(r => { if (r && r.error) console.log('feedx ' + r.which + ': ' + r.error); }).catch(e => console.log('feedx failed: ' + e.message)));
  },
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const u = new URL(request.url);
    if (request.method === 'GET') {
      if (u.searchParams.get('hub.verify_token') === 'elsousy2026wa')
        return new Response(u.searchParams.get('hub.challenge') || '');
      const action = u.searchParams.get('action');
      if (action === 'ping') {
        const f = await feedLoad(env).catch(() => null);
        return out(JSON.stringify({ ok: true, fast: true, db: !!env.DB, mem: MEM.size, v: 6, feed: !!env.FEED_TOKEN, feedAge: f ? Math.round((Date.now() - f.at) / 1000) : null }));
      }
      try {
        if (action === 'callsSet') return await callsSet(u, env);
        if (action === 'callsHold') return await callsHold(u, env);
        if (action === 'callsExtras') return await callsExtras(u, env, ctx);
        if (action && TTL[action]) return await read(u, env, ctx, action);
      } catch (e) {
        return out(JSON.stringify({ ok: false, proxyError: true, error: 'السيرفر السريع مش متاح' }), null, 502);
      }
      return new Response('ok');
    }
    if (request.method !== 'POST') return new Response('ok');
    const body = await request.text();
    /* جسر البومة: طلب متزامن بهيدر التوكن، مش ويبهوك */
    if (request.headers.has('x-muse-bridge-token') || body.indexOf('"museWhatsAppBridge"') >= 0 || body.indexOf('"museStatusBridge"') >= 0) {
      try { return await museBridge(request, body); }
      catch (e) { return out(JSON.stringify({ ok: false, proxyError: true, error: 'السيرفر السريع مش متاح' }), null, 502); }
    }
    /* ويبهوك واتساب: زي ما هو */
    ctx.waitUntil(fetch(GAS_URL, { method: 'POST', headers: { 'content-type': 'application/json' }, body: body, redirect: 'follow' }));
    return new Response('ok');
  }
};

