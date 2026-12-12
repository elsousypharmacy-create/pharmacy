/* Worker جسر البومة: التوكن من الهيدر بيتحط في الجسم، قراءة بس — node tools/test-worker-muse-bridge.mjs */
import assert from 'assert';
const TOK = 't'.repeat(40);
const sent = [];
globalThis.fetch = async (url, init) => {
  sent.push({ url: String(url), init });
  return new Response(JSON.stringify({ ok: true, readOnly: true, chats: [] }));
};
const w = (await import('../worker/worker.js')).default;
const ctx = { waitUntil: p => p && p.catch && p.catch(() => {}) };
const post = (body, headers) => w.fetch(new Request('https://wispy-cloud-00a7.elsousypharmacy.workers.dev/', {
  method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, headers || {}),
  body: typeof body === 'string' ? body : JSON.stringify(body)
}), {}, ctx);

/* list بهيدر صح: بيتبعت لـ Apps Script والتوكن في الجسم، والرد بيرجع على طول */
let r = await post({ action: 'museWhatsAppBridge', operation: 'list', limit: 5 }, { 'x-muse-bridge-token': TOK });
assert.strictEqual(r.status, 200);
assert.deepStrictEqual(await r.json(), { ok: true, readOnly: true, chats: [] });
assert.strictEqual(sent.length, 1);
assert.ok(sent[0].url.startsWith('https://script.google.com/'));
assert.ok(!sent[0].url.includes(TOK), 'التوكن مش في URL');
let d = JSON.parse(sent[0].init.body);
assert.strictEqual(d.bridgeToken, TOK);
assert.strictEqual(d.operation, 'list');

/* bridgeToken مزوّر في الجسم بيتلغي والهيدر بيكسب */
r = await post({ action: 'museWhatsAppBridge', operation: 'kpis', bridgeToken: 'x'.repeat(40) }, { 'x-muse-bridge-token': TOK });
assert.strictEqual(r.status, 200);
d = JSON.parse(sent[sent.length - 1].init.body);
assert.strictEqual(d.bridgeToken, TOK);

/* من غير هيدر أو توكن قصير: 401 ومفيش حاجة بتتبعت */
const n = sent.length;
r = await post({ action: 'museWhatsAppBridge', operation: 'list', bridgeToken: TOK });
assert.strictEqual(r.status, 401);
r = await post({ action: 'museWhatsAppBridge', operation: 'list' }, { 'x-muse-bridge-token': 'short' });
assert.strictEqual(r.status, 401);
assert.strictEqual(sent.length, n, 'مفيش forward من غير هيدر صح');

/* عمليات الكتابة وأي action تاني: 403 ومفيش forward */
for (const body of [
  { action: 'museWhatsAppBridge', operation: 'reply', text: 'hi' },
  { action: 'museWhatsAppBridge', operation: 'sendMedia' },
  { action: 'museWhatsAppBridge', operation: 'hold' },
  { action: 'museWhatsAppBridge', operation: 'autoReplySet', enabled: true },
  { action: 'museStatusBridge', operation: 'reply' },
  { action: 'museStatusBridge', operation: 'list' },
  { action: 'botReply', operation: 'list' },
  { operation: 'list' }
]) {
  r = await post(body, { 'x-muse-bridge-token': TOK });
  assert.strictEqual(r.status, 403, JSON.stringify(body));
}
assert.strictEqual(sent.length, n, 'مفيش forward لعمليات ممنوعة');

/* جسم مش JSON مع الهيدر: 400 */
r = await post('not json', { 'x-muse-bridge-token': TOK });
assert.strictEqual(r.status, 400);
assert.strictEqual(sent.length, n);

/* ويبهوك واتساب العادي (من غير هيدر): زي ما هو، ok وforward في الخلفية */
r = await post({ object: 'whatsapp_business_account', entry: [] });
assert.strictEqual(r.status, 200);
assert.strictEqual(await r.text(), 'ok');
assert.strictEqual(sent.length, n + 1, 'الويبهوك لسه بيتبعت');

/* status bridge: today بهيدر صح بيتبعت، والتوكن في الجسم مش URL */
r = await post({ action: 'museStatusBridge', operation: 'today' }, { 'x-muse-bridge-token': TOK });
assert.strictEqual(r.status, 200);
d = JSON.parse(sent[sent.length - 1].init.body);
assert.strictEqual(d.action, 'museStatusBridge'); assert.strictEqual(d.operation, 'today');
assert.strictEqual(d.bridgeToken, TOK);
assert.ok(!sent[sent.length - 1].url.includes(TOK));

console.log('worker muse bridge: all tests passed');
