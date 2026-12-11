// Offline test of 83_gemini_export with mocked Apps Script services and real PharmaClick files.
const fs = require('fs'), vm = require('vm'), path = require('path');
const os = require('os');
const SRC = path.join(__dirname, '..', 'server', 'Code.js');
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'gem-'));
const SALES_HEAD = 'INSERT IGNORE INTO `salesinvoices` (id,salesinvid,invoicetype,returnsaledid,drugid,nameen,namear,qty,price,beforeofferprice,totalofferdiscountvalue,companyid,unitratio,invoicecurrency,units,unitprice,code,shiftid,shiftcloseid,issaved,islayaway,time,bn,sn,gtin,machinesessid,userid,discount,isdirectdiscountallowed,printeddicountvalue,printeddicountpercent,distributerdiscount,returnedqty,expire,vat,netpaid,cashway1,paid1,cashway2,paid2,grandtotal,grandvat,remain,customerid,customername,customerphone,isdelivery,pilotname,pilotphone,deliverycharge,pilotbacktime,comment,totprice,totnetcoast,totbenefit,previousbalance,previousstock,previoustotprice,previoustotnetcoast,contractid,contractcompanyid,iscontractinvoice,pricetype,cashwaydetails1,cashwaydetails2,commissiontype,commissionrate,commissionafterdiscount,commissioncontracts,commissionincludevat,commissionbase,commissionamount,commissionsellerid,commissionqty,commissiongross,commissionnet,eta_item_type,eta_item_code,grossvalue,itemdiscountvalue,offerdiscountvalue,invoicediscountvalue,loyaltydiscountvalue,vatvalue,itemdiscountrate,discountsource,discountcapvalue,contractclientpaidvalue,loyaltyredeemmode,offerid,offergroupid,offerrole,offerlabel,offerallowinvoicediscount,offerallowloyalty,offercontextid,offersplitparentid)';
const PUR_HEAD = 'INSERT IGNORE INTO `purchasing` (id,companyid,invoiceid,prepareid,parentprepareid,drugid,nameen,namear,price,multicodes,netprice,finalnetprice,finaldiscount,discount,discount2,bonus,userid,pushtime,isrequested,issaved,isordersaved,requestqty,recievedexpire,requesttime,recievedqty,returnedqty,recievedtime,totalmanual,timetopaymanual,ispayed,payset,sumpayset,totreturnval,paytimeset,paywayset,payinfoset,salesmanid,comment,time,qrcode,bn,sn,gtin,type,hardinvoiceno,isvated,vateoneitemvalue,vateoneitempercent,vatcalculationmethod,previousbalance,previousstock,previoustotprice,previoustotnetcoast,fixedpharmacyhameshperpack,cashwaydetailidset,isoutsidedailycloseset,safebankidset,shiftid,machinesessid)';
function day(off) { return fmt(new Date(Date.now() - off * 86400000), '', 'yyyy-MM-dd'); }
const sCols = SALES_HEAD.match(/\(([^)]*)\)/)[1].split(',');
const pCols = PUR_HEAD.match(/\(([^)]*)\)/)[1].split(',');
function tuple(cols, o) { return '(' + cols.map(c => '"' + (o[c] != null ? o[c] : '') + '"').join(',') + ')'; }
let lineId = 1;
function line(d, inv, type, item, qty, price, ben, extra) {
  return tuple(sCols, Object.assign({ id: lineId++, salesinvid: inv, invoicetype: type, namear: item, nameen: item, qty, price,
    totprice: qty * price, totnetcoast: qty * price - ben, totbenefit: ben, time: d + ' 10:15:00', userid: '1', customername: 'عميل تجربة',
    customerphone: '01000000000', cashway1: '1', cashway2: '3', returnsaledid: '0' }, extra));
}
function writeDay(d, k) {
  const L = [line(d, 100 + k, 'sale', 'صنف أ', 2, 50, 20, { netpaid: 100, paid1: 100, paid2: 0, discount: 0 }),
             line(d, 101 + k, 'sale', 'صنف ب', 1, 30, 5, { netpaid: 30, paid1: 20, paid2: 10, discount: 0 }),
             line(d, 101 + k, 'sale', 'صنف &#47; ج', 1, 0, 0, { netpaid: 30, paid1: 20, paid2: 10, discount: 0 })];
  fs.writeFileSync(path.join(DATA, 'sales' + d + '.txt'), '\n' + SALES_HEAD + ' VALUES\n' + L.join(',\n') + ';\n');
  fs.writeFileSync(path.join(DATA, 'Returnsales' + d + '.txt'), '\n' + SALES_HEAD + ' VALUES\n' +
    line(d, 900 + k, 'return', 'صنف أ', 1, 50, 10, { netpaid: 50, paid2: 0, returnsaledid: 100 + k }) + ';\n');
  fs.writeFileSync(path.join(DATA, 'purchasing' + d + '.txt'), '\n' + PUR_HEAD + ' VALUES\n' +
    tuple(pCols, { id: 7 + k, companyid: 81, invoiceid: 55, namear: 'صنف أ', recievedqty: 10, finalnetprice: 35, price: 50, issaved: 1, recievedtime: d + ' 11:00:00', userid: 1 }) + ';\n');
  fs.writeFileSync(path.join(DATA, 'debits' + d + '.txt'), 'عميل تجربة (01000000000) \nإجمالى الديون قبل 300.00 \nإجمالى الديون بعد 100.00\n');
}
[0, 1, 2, 40].forEach((off, k) => writeDay(day(off), k * 10));
const code = fs.readFileSync(SRC, 'utf8');

function fmt(d, tz, f) {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).forEach(x => p[x.type] = x.value);
  return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute).replace('ss', p.second).replace(/\bH\b/, String(+p.hour));
}
function iter(a) { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; }
function file(name) {
  const fp = path.join(DATA, name);
  return { getBlob: () => ({ getDataAsString: () => fs.readFileSync(fp, 'utf8'), setContentType() {} }), getId: () => 'f_' + name, isTrashed: () => false, moveTo() {}, getLastUpdated: () => new Date() };
}
let nextId = 1; const books = {};
function Sheet(name) {
  const S = { name, data: [], maxR: 1000, maxC: 26 };
  const rng = (r, c, nr, nc) => ({
    setValues(v) { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('size mismatch ' + name); v.forEach((row, i) => { S.data[r - 1 + i] = S.data[r - 1 + i] || []; row.forEach((x, j) => S.data[r - 1 + i][c - 1 + j] = x); }); return this; },
    getValues() { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(((S.data[r - 1 + i] || [])[c - 1 + j]) ?? ''); o.push(row); } return o; },
    getDisplayValues() { return this.getValues().map(r => r.map(String)); },
    setNumberFormat() { return this; }, setFontWeight() { return this; }, clearContent() { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) if (S.data[r - 1 + i]) S.data[r - 1 + i][c - 1 + j] = ''; return this; }
  });
  const sh = {
    _s: S, getName: () => name,
    getRange: (a, b, c, d) => typeof a === 'string' ? rng(1, 1, 1, 1) : rng(a, b, c || 1, d || 1),
    getLastRow: () => { for (let i = S.data.length - 1; i >= 0; i--) if (S.data[i] && S.data[i].some(x => x !== '' && x != null)) return i + 1; return 0; },
    getLastColumn: () => Math.max(1, ...S.data.map(r => (r || []).length)),
    getMaxRows: () => S.maxR, getMaxColumns: () => S.maxC,
    insertRowsAfter: (a, n) => { S.maxR += n; }, insertColumnsAfter: (a, n) => { S.maxC += n; },
    setFrozenRows() {}, setRightToLeft() {}, hideSheet() {}, clearContents: () => { S.data = []; },
    getDataRange: () => rng(1, 1, Math.max(1, sh.getLastRow()), sh.getLastColumn()), appendRow: (r) => { S.data[sh.getLastRow()] = r; }
  };
  return sh;
}
function Book(title) {
  const id = 'ss' + (nextId++), sheets = [Sheet('Sheet1')];
  const b = { title, getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: n => sheets.find(s => s.getName() === n) || null, getSheets: () => sheets,
    insertSheet: n => { const s = Sheet(n); sheets.push(s); return s; }, deleteSheet: s => sheets.splice(sheets.indexOf(s), 1),
    setSpreadsheetLocale() {}, setSpreadsheetTimeZone() {}, setActiveSheet() {}, moveActiveSheet() {} };
  books[id] = b; return b;
}
const props = {};
const ctx = {
  console, JSON, Math, Date, Intl, String, Number, Object, Array, RegExp, Error, parseInt, parseFloat, isFinite,
  Logger: { log: (...a) => { if (process.env.V) console.log('LOG', ...a); } },
  Utilities: { formatDate: fmt, unzip: () => [] },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { if (String(v).length > 9000) throw new Error('prop too big ' + k); props[k] = String(v); }, deleteProperty: k => delete props[k], getProperties: () => props }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, getAll: () => ({}) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  ScriptApp: { getProjectTriggers: () => [], newTrigger: () => ({ timeBased: () => ({ everyHours: () => ({ create() {} }) }) }) },
  DriveApp: {
    getFolderById: id => ({ getFilesByName: n => iter(fs.existsSync(path.join(DATA, n)) ? [file(n)] : []), isTrashed: () => false, getId: () => id, getName: () => (id === '1Ifr6p_Zz1i94vzK19HdtpbPQpQSM1VrH' ? 'excel_files' : id), getParents: () => iter([{ getId: () => '1Ifr6p_Zz1i94vzK19HdtpbPQpQSM1VrH' }]), moveTo() {},
      createFolder: () => ({ getId: () => 'gf1', isTrashed: () => false, getParents: () => iter([{ getId: () => id }]), moveTo() {} }) }),
    createFolder: n => ({ getId: () => 'folder1', isTrashed: () => false, getParents: () => iter([]), moveTo() {} }),
    getFoldersByName: n => iter(n === 'excel_files' ? [{ getId: () => 'xl1', getName: () => n, isTrashed: () => false, createFolder: () => ({ getId: () => 'gf1', isTrashed: () => false, getParents: () => iter([{ getId: () => 'xl1' }]), moveTo() {} }) }] : []),
    getFileById: id => ({ isTrashed: () => false, moveTo() {}, getLastUpdated: () => new Date() }),
    searchFiles: () => iter([])
  },
  SpreadsheetApp: { create: t => Book(t), openById: id => books[id] || Book('ext ' + id) },
  UrlFetchApp: { fetch: () => { throw new Error('no net'); } },
  MailApp: {}, Session: { getScriptTimeZone: () => 'Africa/Cairo' }, ContentService: {}, HtmlService: {}
};
vm.createContext(ctx);
vm.runInContext(code, ctx);


const folder = ctx.DriveApp.getFolderById('x');
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK ' : 'FAIL ') + m); if (!c) fail++; };
ctx.allExpenses_ = () => ({ ok: true, items: [{ date: day(1), time: '12:00', category: 'مصروفات متنوعة', name: 'كهربا', detail: '', amount: 200, company: '', staff: '', isIncome: false }] });
const d1 = day(1), R = vm.runInContext('gemParseDay_', ctx)(folder, d1, { '81': 'مورد تجربة' });
ok(R.inv.length === 2 && R.lines.length === 3 && R.ret.length === 1 && R.pur.length === 1 && R.debt.length === 1, 'parses invoices/lines/returns/purchases/debts');
ok(R.lines[2][6] === 'صنف / ج', 'decodes &#47; in item names');
ok(R.inv[1][10] === 'كاش' && R.inv[1][12] === 'فيزا' && R.inv[1][13] === 10, 'split payment: cash + card');
ok(R.inv[1][9] === 30, 'split payment counted once: netpaid=paid1+paid2=30, not 40 (' + R.inv[1][9] + ')');
ok(R.pur[0][4] === 'مورد تجربة' && R.pur[0][13] === 350, 'purchase supplier name and total');
ok(R.debt[0][4] === 'تحصيل' && R.debt[0][5] === 200, 'debt collection from before/after');
ok(R.inv[0][4] === '01000000000', 'phone keeps leading zero');
const s = vm.runInContext('gemDaySummary_', ctx)(R, []), raw = vm.runInContext('rawDay_', ctx)(d1);
ok(s[1] === raw.invoices && s[2] === raw.gross && s[5] === raw.profit && s[3] === raw.ret, 'daily totals match rawDay_ (' + s[2] + '/' + s[5] + ')');
vm.runInContext('gemExportHourly()', ctx);
const last = JSON.parse(props.GEM_LAST), files = JSON.parse(props.GEM_FILES);
ok(!last.error && files.main, 'hourly run creates main sheet');
const main = books[files.main];
['اقرأني', 'فواتير النهارده', 'يومي', 'شهري', 'أكتر 100 صنف كل شهر', 'الديون'].forEach(t => ok(!!main.getSheetByName(t), 'main has tab ' + t));
const m1 = books[files['m_' + d1.slice(0, 7)]];
ok(m1 && m1.getSheetByName('الفواتير').getLastRow() >= 3, 'month file has invoices');
ok(!!props.GEM_STOP_AT, 'backfill finds the start of the data');
const yRows = main.getSheetByName('يومي')._s.data.filter(r => r && r[0] === day(1));
ok(yRows.length === 1 && yRows[0][13] === '200', 'daily row includes expenses (' + (yRows[0] || [])[13] + ')');
ok(m1.getSheetByName('المصروفات').getLastRow() >= 2, 'month file has expenses');
ok(main.getSheetByName('يومي').getLastRow() === 1 + 3, 'one daily row per past day with data (' + (main.getSheetByName('يومي').getLastRow() - 1) + ')');
const before = m1.getSheetByName('الفواتير').getLastRow();
props.GEM_SEC_AT = '{}'; vm.runInContext('gemExportHourly()', ctx);
ok(m1.getSheetByName('الفواتير').getLastRow() === before, 'second run does not duplicate days');
ok(!props.GEM_LEASE, 'lease released');
props.GEM_VER = '1'; props.GEM_SEC_AT = '{}'; vm.runInContext('gemExportHourly()', ctx);
ok(m1.getSheetByName('الفواتير').getLastRow() === before && props.GEM_VER === '2', 'version reset rebuilds days without duplicates');
ok(props.GEM_FOLDER === 'gf1', 'Gemini folder is created inside «excel_files» (by folder id)');
const st = vm.runInContext('gemStatus_()', ctx);
ok(st.parent === 'excel_files' && /gf1/.test(st.folder), 'status shows the shared parent folder');
fs.rmSync(DATA, { recursive: true, force: true });
if (fail) { console.log(fail + ' failed'); process.exit(1); } else console.log('gemini export: all tests passed');
