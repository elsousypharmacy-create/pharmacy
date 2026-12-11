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
