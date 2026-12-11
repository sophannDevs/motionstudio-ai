const {mk,ev,ok,done}=require('./t.js');
let {c,flush,ctx}=mk();let v;
// move drag on canvas in camera view (zoom 120 at t 31.2)
c.setState({t:31.2});v=c.renderVals();const M=v.stageLayers.find(l=>l.id==='mia');const e0=c.evL(c.L('mia'),31.2);
M.down(ev({clientX:100,clientY:100}));ok(c.state.drag&&c.state.drag.mode==='move','move drag starts z='+c.state.drag.z);
c.onMove(ev({clientX:180,clientY:100}));const e1=c.evL(c.L('mia'),31.2);console.log('mia x',e0.x,'->',e1.x,'(800px stage, 80px => 10% /z)');
c.onUp();ok(c.hist.length===1&&c.hist[0].label.startsWith('Move'),'one undo entry for drag: '+(c.hist[0]&&c.hist[0].label));
ok((c.state.manual.mia||[]).includes('position'),'manual edit tracked');
// click without movement -> no undo entry
const h=c.hist.length;v=c.renderVals();v.stageLayers.find(l=>l.id==='mia').down(ev({clientX:5,clientY:5}));c.onUp();ok(c.hist.length===h,'click w/o move adds no undo');
// clip drag shifts keys
const cl=c.state.clips.find(x=>x.ly==='alex'&&x.s<=24&&x.s+x.d>=27);console.log('alex clip',cl&&cl.n,cl&&cl.s,cl&&cl.d);
v=c.renderVals();let tr=v.trackRows.find(t=>t.clips.some(x=>x.n.startsWith(cl.n)));let cv=tr.clips.find(x=>x.n.startsWith(cl.n));
const kx0=c.L('alex').keys.filter(k=>k.p==='x').map(k=>k.t);cv.down(ev({clientX:0}));const pps=c.pps();c.onMove(ev({clientX:pps*2}));c.onUp();
const kx1=c.L('alex').keys.filter(k=>k.p==='x').map(k=>k.t);console.log('keys',kx0,'->',kx1);ok(Math.abs(kx1[0]-kx0[0]-2)<0.05,'keys move with clip');
c.undoF();ok(JSON.stringify(c.L('alex').keys.filter(k=>k.p==='x').map(k=>k.t))===JSON.stringify(kx0),'undo clip move');
// key diamond select and delete
v=c.renderVals();tr=v.trackRows.find(t=>t.clips.some(x=>x.kfs.length));cv=tr.clips.find(x=>x.kfs.length);const kd=cv.kfs[0];kd.down(ev({clientX:0}));c.onUp();ok(c.state.selKey,'key selected '+JSON.stringify(c.state.selKey));
v=c.renderVals();console.log('del label with key:',v.delLabel,'| delClip:',v.delClipLbl);const nk=c.L(c.state.selKey.ly).keys.length;c.onKey(ev({key:'Delete',code:'Delete'}));ok(c.L(c.state.sel).keys.length<nk,'Delete removes key');
// layer split keyboard
v=c.renderVals();const lf=c.state.layF;v.layKey(ev({key:'ArrowUp'}));ok(c.state.layF===lf+5,'layer split ArrowUp');v.tgLayers();ok(!c.state.layersOpen,'layers collapse');v=c.renderVals();ok(v.splitDisp==='none','splitter hidden when collapsed');c.setState({layersOpen:true});
// timeline resize clamp
v=c.renderVals();v.grabTl(ev({clientY:500}));c.onMove(ev({clientY:0}));ok(c.state.tlF===45,'timeline capped 45: '+c.state.tlF);c.onUp();
// workspace presets at 1280
ctx.window.innerWidth=1280;ctx.window.innerHeight=720;for(const w of ['Standard Editing','Animation','AI Director','Character Animation','Audio Editing']){c.wsSet(w);const s=c.state;console.log(w.padEnd(20),'left',s.showLeft,s.leftW,'right',s.showRight,s.rightW,'ai',s.aiOpen,'tl',s.showTl,s.tlF,'lay',s.layF,'tab',s.tab,'tool',s.tool);}
ctx.window.innerWidth=1440;ctx.window.innerHeight=900;c.wsSet('Standard Editing',true);
// group / ungroup
c.setState({multi:{title:1,sub:1},sel:'title'});c.group();console.log('groups',c.state.layers.filter(l=>l.grp).map(l=>l.name+':'+l.grp).join(', '));
// ws menu keys Alt+2
c.onKey(ev({key:'2',code:'Digit2',altKey:true}));ok(c.state.ws==='Animation','Alt+2 animation ws');
// lock via Shift+L
c.select('mia');c.onKey(ev({key:'L',code:'KeyL',shiftKey:true}));ok(c.L('mia').lock,'Shift+L locks');c.onKey(ev({key:'H',code:'KeyH',shiftKey:true}));ok(!c.L('mia').vis,'Shift+H hides');
c.onKey(ev({key:'h',code:'KeyH'}));ok(c.state.ctool==='hand','H hand tool');c.onKey(ev({key:'v',code:'KeyV'}));ok(c.state.ctool==='select','V select');
// tasks tick
({c,flush}=mk());for(let i=0;i<120;i++)c.tickTasks();console.log('tasks',c.state.tasks.map(t=>t.n+':'+t.st+':'+Math.round(t.p)).join(' | '));console.log('toast',c.state.toast&&c.state.toast.m,'voReady',c.state.voReady);
// palette run action
({c,flush}=mk());c.openPal('rulers');v=c.renderVals();console.log('pal rulers:',v.palItems.map(p=>p.n).join(', '));const r0=c.state.rulers;v.palItems[0].run();ok(c.state.rulers!==r0&&!c.state.palOpen,'palette action runs');
// addAsset background
({c,flush}=mk());const bgA={n:'Server room',m:'',tool:'backgrounds'};c.setState({t:10});c.addAsset(bgA);flush(1);console.log('bg add toast:',c.state.toast&&c.state.toast.m);console.log('bg clips',c.state.clips.filter(x=>c.L(x.ly)&&c.L(x.ly).rt==='bg').map(x=>x.n+'@'+x.s+'+'+x.d+':'+x.bgv).join(' | '));
done();
