const fs=require('fs'),vm=require('vm');
function load(file){const html=fs.readFileSync(file,'utf8');const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
const timers=[];const ctx=vm.createContext({console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,Map,Set,parseInt,parseFloat,isNaN,setTimeout:(f)=>{timers.push(f);return timers.length;},clearTimeout(){},setInterval:()=>0,clearInterval(){},window:{},document:{}});
const C=vm.runInContext('class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p){if(typeof p==="function")p=p(this.state);this.state=Object.assign({},this.state,p||{});}forceUpdate(){}}\n'+sm[1]+'\n;Component',ctx);
const c=new C({});return {c,v:()=>c.renderVals(),timers};}
const E=(val,extra)=>Object.assign({target:{value:val},key:'x',preventDefault(){},stopPropagation(){}},extra||{});
const ok=(cond,msg)=>console.log((cond?'PASS ':'FAIL ')+msg);
// ---------- Export
{const {c,v}=load('ms/project/Export.dc.html');
let r=v();ok(r.tabs[1].badge==='2 active'&&r.tabs[1].fail==='1 failed','manager tab badges: '+r.tabs[1].badge+' / '+r.tabs[1].fail);
ok(r.summary.find(x=>x.k==='Bitrate').v.includes('7.2'),'VBR bitrate '+r.summary.find(x=>x.k==='Bitrate').v);
const size1=r.summary.find(x=>x.k==='Estimated size').v;r.quals[3].pick();r=v();const size2=r.summary.find(x=>x.k==='Estimated size').v;ok(size1!==size2,'quality changes size '+size1+' -> '+size2);
r.rateModes[1].pick();r=v();ok(r.isCbr&&r.mbps===13,'CBR default from Maximum quality: '+r.mbps);const s3=r.summary.find(x=>x.k==='Estimated size').v;ok(s3!==size2,'CBR changes size '+s3);
r.setMbps(E('30'));r=v();ok(r.mbps===30&&!r.atDefault,'override bitrate 30');r.quals[2].pick();r=v();ok(r.mbps===8,'quality resets bitrate to '+r.mbps);
console.log('  qualNote:',r.qualNote);
// range
r.scopes[2].pick();r=v();ok(r.rangeMsg.includes('00:24 selected'),'range ok msg: '+r.rangeMsg);
r.setRout(E('01:30'));r=v();ok(r.routBad&&/past the end/.test(r.rangeMsg),'out past end error: '+r.rangeMsg);
const n0=c.state.jobs.length;r.addQueue();r=v();ok(c.state.jobs.length===n0,'add to queue blocked: '+c.state.toast.m);
r.exportNow();r=v();ok(c.state.jobs.length===n0,'export now blocked');
r.blurRout();r=v();ok(c.state.rout==='01:00'&&/set to 01:00/.test(r.rangeMsg),'blur clamps: '+c.state.rout+' / '+r.rangeMsg);
r.setRin(E('00:70'));r=v();ok(r.rinBad,'invalid seconds flagged: '+r.rangeMsg);r.setRin(E('00:50'));r=v();r.setRout(E('00:40'));r=v();ok(/after the in point/.test(r.rangeMsg),'in>=out: '+r.rangeMsg);
r.setRout(E('55'));r=v();r.blurRout();r=v();ok(c.state.rout==='00:55'&&!r.rinBad&&!r.routBad,'plain seconds normalised '+c.state.rout);
// add to queue while running
r.addQueue();r=v();const nj=c.state.jobs.find(j=>j.id===7);ok(nj&&nj.state==='queued',"add to queue -> "+(nj&&nj.state)+' | '+c.state.toast.m);
const qOrder=c.state.jobs.filter(j=>j.state==='queued').map(j=>j.name);ok(qOrder[0]==='Export · TikTok 9:16','queue order '+qOrder.join(' > '));
r.exportNow();r=v();const q2=c.state.jobs.filter(j=>j.state==='queued').map(j=>j.id);ok(q2[0]===8,'export now goes first in queue: '+q2+' | '+c.state.toast.m+' tab='+c.state.tab);
// no running -> export started
const {c:c2,v:v2}=load('ms/project/Export.dc.html');c2.state.jobs=c2.state.jobs.map(j=>j.state==='run'?Object.assign({},j,{state:'done',p:1}):j);let r2=v2();r2.addQueue();ok(/Export started/.test(c2.state.toast.m)&&c2.state.jobs[0].state==='run','idle add-to-queue says '+c2.state.toast.m);
// GIF retry options
r=v();r.filters[3].pick();r=v();const g=r.jobs.find(j=>j.name==='Export · Office loop GIF');ok(g&&g.low&&/Palette generation ran out of memory at frame 114/.test(g.err),'GIF error + 480p option');
g.retryLow();const gj=c.state.jobs.find(j=>j.id===3);ok(gj.w===480&&gj.h===854&&!gj.low&&gj.fmt==='GIF · 256 colors','retry 480p: '+gj.w+'x'+gj.h+' '+gj.state+' fmt='+gj.fmt);
// open folder per job
c.state.filter='Completed';r=v();const d=r.jobs[0];d.acts.find(a=>a.n==='Open folder').go();ok(/Introduction to AI/.test(c.state.toast.m),'open folder: '+c.state.toast.m);
// formats
c.state.format='PNG sequence';c.state.codec='PNG RGBA';r=v();ok(r.toggles.find(t=>t.id==='tg-meta').dis&&r.subModes.find(m=>m.n==='Burn in').dis,'PNG: chapters & burn-in disabled; note: '+r.subNote);ok(!r.burn,'no burn-in preview for PNG');
c.state.format='WAV';c.state.codec='PCM 24-bit';r=v();ok(r.subModes.find(m=>m.n==='Burn in').dis&&r.toggles.find(t=>t.id==='tg-meta').dis,'WAV: burn-in & chapters disabled');
c.state.name='';r=v();ok(r.nameBad,'empty name flagged');
}
// ---------- Models
{const {c,v,timers}=load('ms/project/Models.dc.html');let r=v();
ok(r.summaryLine==='7 of 12 local models installed · 1 update','summary: '+r.summaryLine);
ok(r.store.free==='364 GB','free '+r.store.free);ok(r.hw.find(h=>h.n==='VRAM').v==='4.0 GB free','VRAM '+r.hw.find(h=>h.n==='VRAM').v);
ok(r.tabs[2].badge==='2 running'&&r.tabs[2].fail==='2 failed','task tab badges '+r.tabs[2].badge+'/'+r.tabs[2].fail);
ok(r.usage.map(u=>u.v).join('|')==='0|0|$0.00'&&!!r.usageEmpty,'usage zero: '+r.usageEmpty);
ok(r.modes.map(m=>m.n).join('|')==='Local only|Hybrid|Cloud only','mode names');
ok(!('askOpts' in r),'no ask threshold option');
// gpu logic
for(let i=0;i<3;i++)c.tick();r=v();let t3=c.state.tasks.find(t=>t.id==='t3');ok(t3.st==='queued','bg removal waits while 2 GPU tasks run');
for(let i=0;i<25;i++)c.tick();t3=c.state.tasks.find(t=>t.id==='t3');const t2=c.state.tasks.find(t=>t.id==='t2');ok(t2.st==='done'&&t3.st!=='queued','after voiceover done, bg removal starts: '+t3.st);
const gpuRun=c.state.tasks.filter(t=>t.st==='run'&&t.gpu).length;ok(gpuRun<=2,'gpu running '+gpuRun);ok(c.state.tasks.find(t=>t.id==='t4').st==='queued','tiktok waits for current export');
// robo retry fails again
r=v();r.tFilters[2].pick();r=v();const robo=r.tasks.find(t=>t.n==='Auto-rig · Robo Guide');ok(robo.fixLabel==='Open Character Studio'&&robo.fixHref==='Characters.dc.html'&&/Robo Guide/.test(robo.err),'robo link');
robo.retry();for(let i=0;i<30;i++)c.tick();ok(c.state.tasks.find(t=>t.id==='t5').st==='failed','robo fails again after retry');
// key test -> cloud cards ready
r.setKey(E('sk-test-0000000000000000000000'));r=v();r.testConn();timers[timers.length-1]();r=v();c.state.tab='models';r=v();const cl=r.cards.find(m=>m.n==='Cloud language model');ok(cl.sN==='Ready · paid','cloud card after test: '+cl.sN);
// routes paused
c.state.mode='Hybrid';r=v();r.routes[0].opts[1].pick();c.state.mode='Local';r=v();ok(r.routes[0].note==='Cloud paused · Local only is on'&&r.routes[0].opts[0].on,'route paused note');
// paid approve updates usage
r.openPaid();r=v();ok(r.paid&&!r.paidDis,'paid dialog open & approvable');let esc=false;r.paidKey(E('',{key:'Escape'}));r=v();ok(!r.paid,'Esc closes paid dialog');
r.openPaid();r=v();r.paidOk();r=v();ok(r.usage[0].v==='1'&&r.usage[2].v==='$0.24','usage after approval '+r.usage.map(u=>u.v).join('|'));
// empty state
c.state.filter='Updates';c.state.cat='lang';c.state.q='';r=v();ok(r.noModels&&r.emptyMsg==='No models with updates in Language.','empty: '+r.emptyMsg);r.showAll();r=v();ok(!r.noModels,'show all resets');
// download reduces free space
const sam=r.cards.find(m=>m.n==='SAM 2 (base+)');sam.acts[0].go();for(let i=0;i<120;i++)c.tick();r=v();ok(r.store.free==='363.7 GB','free after SAM2 install '+r.store.free+' / '+r.summaryLine);
}
