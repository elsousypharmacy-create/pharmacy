const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const src=html.slice(html.indexOf('function normPin('),html.indexOf('function api_('));
const login=html.slice(html.indexOf('function dashboardLogin('),html.indexOf('function oops('));
const storage=new Map(),timers=[],answers=[],errs=[];let prompts=0,renders=0;
const c={Promise,String,Object,ADMIN_ACTIONS:{},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setTimeout:fn=>{timers.push(fn);return timers.length;},pinBox:o=>{if(o&&o.title===undefined){errs.push(o.err);return Promise.resolve('');}prompts++;if(o&&o.err)errs.push(o.err);return Promise.resolve(answers.shift()??'');},prompt:()=>{throw new Error('native prompt must not be used');},CUR:'sales',TAB:0,render:()=>renders++};
vm.createContext(c);vm.runInContext(src+login,c);
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
const runTimers=async()=>{while(timers.length){timers.shift()();await flush();}};
(async()=>{
 c.api_=()=>Promise.resolve({lockError:true});answers.push(null);
 const first=c.api('getExpensesData');await flush();await runTimers();await first;
 assert.equal(prompts,1);assert(c.PIN_CANCELLED);
 // Simulate late initial requests, resume and a timer after the shared prompt has expired.
 await Promise.all([c.api('getBalanceSheet'),c.api('getStaffHub'),c.api('getExpensesData')]);await runTimers();
 assert.equal(prompts,1,'cancel must suppress later automatic prompts');
 answers.push('١٢٣٤');c.api_=(a,p)=>Promise.resolve(p?.pin==='1234'?{ok:true}:{lockError:true});
 c.dashboardLogin();c.dashboardLogin();await flush();await runTimers();
 assert.equal(prompts,2,'explicit login is shared even when activated twice');assert.equal(storage.get('adminPin'),'1234');assert(renders>0);
 assert.equal((await c.api('getBalanceSheet')).ok,true);assert.equal(prompts,2);
 // A rejected saved PIN still allows an explicit retry; cancellation is not an auth bypass.
 storage.set('adminPin','wrong');answers.push(null);const denied=c.api('getExpensesData');await flush();await runTimers();assert.equal((await denied).lockError,true);assert.equal(storage.has('adminPin'),false);assert.equal(prompts,3);
 // Wrong PIN typed in the in-page box: same box says it is wrong and asks again; the right one gets through.
 storage.clear();c.PIN_CANCELLED=false;c.PIN_ASK=null;answers.push('9999','١٢٣٤');
 c.api_=(a,p)=>Promise.resolve(p?.pin==='1234'?{ok:true}:{lockError:true});
 const wrong=c.api('getExpensesData');await flush();await runTimers();await flush();
 assert.equal((await wrong).ok,true);assert.equal(prompts,5);assert(errs.some(e=>/غلط/.test(e)),'wrong PIN message shown');assert.equal(storage.get('adminPin'),'1234');
 console.log('Dashboard auth: cancel suppresses late prompts, explicit retry shares the in-page PIN box, wrong PIN shows an error and asks again, Arabic digits and rejected PIN remain protected');
})().catch(e=>{console.error(e);process.exitCode=1;});
