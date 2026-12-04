// Dashboard: Cloudflare by default, ?fast=0 turns it off (remembered), ?fast=1 back on, fallback on failure.
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { r.writeHead(e ? 404 : 200); r.end(b); }); }).listen(0);
const base = 'http://127.0.0.1:' + srv.address().port + '/index.html';
const browser = await chromium.launch();

async function run(qs, { workerFails = false, reuse } = {}) {
  const page = reuse || await (await browser.newContext()).newPage();
  const hits = [];
  await page.unroute('**/*').catch(() => {});
  await page.route('**/*', r => {
    const u = r.request().url();
    if (u.startsWith('http://127.0.0.1')) return r.continue();
    const a = (u.match(/action=(\w+)/) || [])[1];
    if (u.includes('workers.dev')) { hits.push('cf:' + a); return workerFails ? r.fulfill({ status: 502, body: '{}' }) : r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    if (u.includes('script.google')) { hits.push('g:' + a); return r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); }
    return r.abort();
  });
  if (!reuse) await page.addInitScript(() => localStorage.setItem('adminPin', '1234'));
  await page.goto(base + qs);
  await page.waitForTimeout(1500);
  return { page, hits };
}
const home = ['getHomeBundle', 'getStaffKPI', 'getMonthTotalsRaw'];

let r = await run('');
for (const a of home) assert.ok(r.hits.includes('cf:' + a) && !r.hits.includes('g:' + a), 'default uses Cloudflare: ' + a);
assert.ok(r.hits.includes('g:camReports'), 'actions outside the list stay on Google');

r = await run('?fast=0', { reuse: r.page });
for (const a of home) assert.ok(r.hits.includes('g:' + a) && !r.hits.includes('cf:' + a), 'fast=0 goes to Google: ' + a);

r = await run('', { reuse: r.page });
for (const a of home) assert.ok(!r.hits.includes('cf:' + a), 'fast=0 is remembered on this device: ' + a);

r = await run('?fast=1', { reuse: r.page });
for (const a of home) assert.ok(r.hits.includes('cf:' + a), 'fast=1 turns it back on: ' + a);

r = await run('', { workerFails: true });
for (const a of home) assert.ok(r.hits.includes('cf:' + a) && r.hits.includes('g:' + a), 'falls back to Google when Cloudflare fails: ' + a);

r = await run('');
assert.equal(await r.page.evaluate(() => { refreshNow(); return FAST_SKIP_UNTIL > Date.now(); }), true, 'refresh button reads straight from Google');

await browser.close(); srv.close();
console.log('fast-read routing: all checks passed');
