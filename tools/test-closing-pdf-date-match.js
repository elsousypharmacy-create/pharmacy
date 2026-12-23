// Drive «title contains» matches words, not exact text: a search for 2026-12-12 also returned
// dailyclose_2026-12-22 (newer, so it was picked) and old shift PDFs. Only exact-day files may be used.
const fs = require('fs'), vm = require('vm'), assert = require('assert'), path = require('path');
const root = path.join(__dirname, '..');
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const file = (name, time) => ({ getId: () => name, getName: () => name, getLastUpdated: () => new Date(time),
  getSize: () => 10, getUrl: () => 'url:' + name, getBlob: () => ({ getBytes: () => name }) });
const daily = [file('dailyclose_2026-12-22_9882-3C97_1.pdf', 2000), file('dailyclose_2026-12-12_9882-3C97_1.pdf', 1000)];
const shifts = [file('shiftid_47_userid_1_2026-01-11_9882-3C97_1.pdf', 5), file('shiftid_578_userid_1_2026-12-12_9882-3C97_1.pdf', 900),
  file('shiftid_599_userid_1_2026-12-22_9882-3C97_1.pdf', 2000)];
let props = {};
const ctx = { console, Date, isFinite, String, JSON, Math, parseInt,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k], setProperty: (k, v) => props[k] = v,
    getKeys: () => Object.keys(props), deleteProperty: k => delete props[k] }) },
  Utilities: { formatDate: d => d.toISOString().slice(0, 10) },
  DriveApp: { getFolderById: id => ({ searchFiles: () => iter(id === '19EZWuzPtOIyr-9mpEKTKiKqeIylZ5a3v' ? daily : shifts) }) } };
vm.createContext(ctx);
for (const f of ['69_closing.js', '69_closing_pdf.js']) vm.runInContext(fs.readFileSync(path.join(root, 'server/src', f), 'utf8'), ctx);
ctx.pdfBin_ = b => b; ctx.pdfContent_ = b => b;
ctx.pdfParseClose_ = name => ({ found: 6, rows: { drawer: { sys: name.indexOf('2026-12-12') >= 0 ? 3709.46 : 7343.3 } }, closed_at: name });
const cp = ctx.closingPdfRead_('2026-12-12');
assert.equal(cp.daily.url, 'url:dailyclose_2026-12-12_9882-3C97_1.pdf', 'newer file of another day must not win');
assert.equal(cp.daily.rows.drawer.sys, 3709.46);
assert.deepEqual(cp.shifts.map(s => s.no), [578], 'only the same day shifts');
assert.equal(ctx.closingPdfIsDay_('dailyclose_2026-12-12_x.pdf', 'daily', '2026-12-12'), true);
assert.equal(ctx.closingPdfIsDay_('dailyclose_2026-12-22_x.pdf', 'daily', '2026-12-12'), false);
assert.equal(ctx.closingPdfIsDay_('copy of dailyclose_2026-12-12_x.pdf', 'daily', '2026-12-12'), false);
props = {}; const none = ctx.closingPdfRead_('2026-12-13');
assert.equal(none.daily, null, 'no file for that day = no closing, not a neighbour day');
console.log('Closing PDF exact-day match checks passed');
