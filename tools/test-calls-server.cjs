/* سيرفر المتابعة: زيارات النهارده + اللي فات، ونسبة «رجع اشترى بعد المكالمة» — node tools/test-calls-server.cjs */
const assert=require("assert");
const vm=require('vm'),fs=require('fs'),crypto=require('crypto');
const src=fs.readFileSync(require('path').join(__dirname,'../server/src/64_call_results.js'),'utf8');
const cache={};const H=3600000;
const tz=d=>new Date(d.getTime()+2*H).toISOString().slice(0,10);
const today=tz(new Date()),yest=tz(new Date(Date.now()-86400000)),d5=tz(new Date(Date.now()-5*86400000));
const visitsRows=[[d5,JSON.stringify({'01000000001':[1,100],'01000000002':[1,50]})],[yest,JSON.stringify({'01000000001':[1,30]})],[today,JSON.stringify({'01099999999':[1,1]})]];
const sheetRows=[];
const ctx={
 fxCacheGet_:k=>cache[k]?JSON.parse(cache[k]):null, fxCachePut_:(k,v)=>{cache[k]=JSON.stringify(v)}, fxClearCache_:()=>{},
 getCustomerVisits:()=>({ok:true,missingDays:0}), VISITS_SHEET:'v', SALES_FOLDER:'f',
 DriveApp:{getFolderById:()=>({})}, visitDay_:()=>({'01000000002':[1,20],'01077777777':[1,5]}),
 getOrCreateSheet_:(name)=>name==='v'?{getLastRow:()=>visitsRows.length+1,getRange:()=>({getDisplayValues:()=>visitsRows})}:
   {getLastRow:()=>sheetRows.length+1,getLastColumn:()=>9,getRange:(r,c,nr,nc)=>({getValues:()=>sheetRows.map(x=>x.slice(0,nc)),setValues:()=>{}}),appendRow:x=>sheetRows.push(x),getParent:()=>({})},
 getCustomers:()=>[], eventRows_:undefined, PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty:()=>{}})},
 CacheService:{getScriptCache:()=>({get:()=>null,put:()=>{}})}, LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){},tryLock:()=>true})},
 Utilities:{formatDate:(d)=>tz(d),DigestAlgorithm:{SHA_256:1},Charset:{UTF_8:1},computeDigest:(a,s)=>[...crypto.createHash('sha256').update(s).digest()].map(b=>b>127?b-256:b)},
 SpreadsheetApp:{openById:()=>({getSheetByName:()=>null})}, STAFF_SHEET_ID:'s'
};
vm.createContext(ctx);vm.runInContext(src,ctx);
ctx.eventRows_=()=>[];
const v=ctx.callsVisits_();
assert.deepStrictEqual(JSON.parse(JSON.stringify(v.customers)),{'01000000001':{v:2,n:2,s:130,l:yest},'01000000002':{v:2,n:2,s:70,l:today},'01077777777':{v:1,n:1,s:5,l:today}},'الزيارات: اللي فات من الشيت + النهارده من الملف');
// calls: customer 1 called 3 days ago (done, back since bought yesterday), customer 2 called today done
const k1=ctx.callsKey_('01000000001'),k2=ctx.callsKey_('01000000002');
sheetRows.push([k1,'done','',Date.now()-3*86400000,'منى','','','order',''],[k2,'done','',Date.now()-H,'سارة','','','',''],[ctx.callsKey_('01000000003'),'noanswer','',Date.now(),'منى',2,'','',Date.now()]);
const r=ctx.callsReport_();
assert.deepStrictEqual(JSON.parse(JSON.stringify(r.conv30)),{done:2,back:1},'رجع اشترى في يوم بعد المكالمة بس');
assert.strictEqual(r.outcomes30.order,1);assert.strictEqual(r.outcomes30.none,1);assert.strictEqual(r.wa30,1);assert.strictEqual(r.target,30);
const g=ctx.callsGet_().calls[ctx.callsKey_('01000000003')];assert.strictEqual(g.n,2);assert.ok(g.wa>0);
assert.strictEqual(ctx.callsClean_({status:'done',out:'hack'}).out,'');assert.strictEqual(ctx.callsClean_({status:'later',n:4}).n,'');
console.log('calls server: all tests passed');
