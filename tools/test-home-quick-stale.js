/* Home numbers: an old Worker copy (>30 min) is shown at once and Google's fresh answer replaces it in the background. */
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const pick=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b));
const a=html.indexOf('var FAST_MAX_STALE_S'),endFresh='    pgHome();\n  }, 300);\n}';
const src=html.slice(a,html.indexOf(endFresh,a)+endFresh.length)+'\n'+pick('function api_(','function post(');
let googleCalls=0,googleResolve=[],pgHomeCalls=0;const timers=[];
const c={Promise,Object,Number,Math,Date,Error,encodeURIComponent,window:{},document:{hidden:false},CUR:'sales',TAB:0,HOME_IN_FLIGHT:null,
  FAST_URL:'https://w/',SCRIPT_URL:'https://g/',FAST_READ:{getHomeBundle:1,getShortages:1},FAST_BYPASS_UNTIL:0,logErr:()=>{},
  pgHome:()=>pgHomeCalls++,setTimeout:(f)=>{timers.push(f);return timers.length;},clearTimeout:()=>{},
  fetch:(u)=>u.startsWith('https://w/')?Promise.resolve({ok:true,json:()=>Promise.resolve({ok:true,_stale:1,_age:7200,v:'worker'})})
    :(googleCalls++,new Promise(r=>googleResolve.push(()=>r({json:()=>Promise.resolve({ok:true,v:'google'})}))))};
vm.createContext(c);vm.runInContext(src,c);
const flush=async()=>{for(let i=0;i<10;i++)await Promise.resolve();};
(async()=>{
  const first=await c.api_('getHomeBundle',{pin:'x'});
  assert.equal(first.v,'worker','old copy returned at once');assert.equal(first._age,7200);
  assert.equal(googleCalls,1,'fresh copy requested in background');
  await c.api_('getHomeBundle',{pin:'x'});assert.equal(googleCalls,1,'no duplicate background request');
  googleResolve.shift()();await flush();while(timers.length)timers.shift()();
  assert.equal(pgHomeCalls,1,'home redrawn when fresh data arrives');
  const second=await c.api_('getHomeBundle',{pin:'x'});assert.equal(second.v,'google','fresh copy used');
  /* other pages keep waiting for Google */
  const p=c.api_('getShortages',{});await flush();assert.equal(googleCalls,2);googleResolve.shift()();assert.equal((await p).v,'google');
  console.log('Home quick-stale: old Worker copy shown at once, Google refresh in background, fresh copy replaces it, other pages unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
