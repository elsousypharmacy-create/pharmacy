/* بعد 12 بالليل وقبل أول فاتورة: الرئيسية تعرض أمس كامل من ملفات الفواتير، مش نسخة قديمة باسم النهارده */
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function isoAdd('),html.indexOf('function homeYesterdayKpi('))+
  html.slice(html.indexOf('function homeYesterdayKpi('),html.indexOf('\n}\n',html.indexOf('function homeYesterdayKpi('))+3);
const calls=[];
const c={HOME_YK:null,api:(a,p)=>{calls.push([a,p]);
  if(a==='getStaffKPI')return Promise.resolve({employees:[{invoices:43}]});
  return Promise.resolve(p.from==='2026-12-11'?{ok:true,source:'pos-invoices-v1',from:'2026-12-11',to:'2026-12-11',net_sales:5867,invoices_total:43,daily:[{date:'2026-12-11'}]}:{ok:false,error:'no file'});}};
vm.createContext(c);vm.runInContext(source,c);
assert.equal(c.homeSummaryDay({ok:true,source:'pos-invoices-v1',from:'2026-12-11',to:'2026-12-11'}),'2026-12-11');
assert.equal(c.homeSummaryDay({ok:true,source:'pos-invoices-v1',from:'2026-12-01',to:'2026-12-11'}),'');
assert.equal(c.homeSummaryDay({ok:true,source:'other',from:'2026-12-11',to:'2026-12-11'}),'');
c.homeYesterdayKpi('2026-12-12').then(k=>{
  assert.deepEqual(JSON.parse(JSON.stringify(calls)),[['getStaffKPI',{range:'yesterday'}],['getMonthTotalsRaw',{from:'2026-12-11',to:'2026-12-11'}]]);
  assert.equal(k._yesterday,1);assert.equal(k._salesSummary.net_sales,5867);assert.equal(c.HOME_YK.day,'2026-12-12');
  return c.homeYesterdayKpi('2026-01-01');
}).then(k=>{
  assert.equal(k,null,'no invoice summary for yesterday → keep refreshing, never guess');
  /* الصفحة لازم تتعامل مع "11/12/2026 - 11:56 PM" بتاع نظام البيع */
  assert(html.includes("upd.match(/(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})/)"));
  assert(html.includes("summary.from===today"),'loadHome falls back to yesterday before the first invoice');
  console.log('Home midnight: yesterday from invoice files, no stale seed labelled today, PharmaClick date parsed passed');
}).catch(e=>{console.error(e);process.exit(1);});
