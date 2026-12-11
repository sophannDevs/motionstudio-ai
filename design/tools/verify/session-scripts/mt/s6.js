const {mk,ev,ok,done}=require('./t.js');
let {c,flush,ctx,el}=mk();let v;
// wrong-track drop: music onto character track
v=c.renderVals();const charTr=v.trackRows.find(t=>t.n.includes('Alex'));c.dragAsset={n:'Upbeat corporate',m:'2:14',tool:'audio'};
charTr.dov(ev({clientX:300}));console.log('dropT',JSON.stringify(c.state.dropT));v=c.renderVals();console.log('lane bg',v.trackRows.find(t=>t.n.includes('Alex')).laneBg);
charTr.drop(ev({clientX:300}));console.log('toast:',c.state.toast&&c.state.toast.kind,c.state.toast&&c.state.toast.m);
// import audio file -> sfx kind
const files=[{name:'whoosh.mp3',type:'audio/mpeg',size:1000},{name:'logo.png',type:'image/png',size:1000},{name:'clip.mp4',type:'video/mp4',size:1000}];
try{c.importFiles({target:{files,value:''}});flush(10);}catch(e){console.log('import err',e.message);}console.log('imported',c.state.imported.map(a=>a.n+':'+a.kind+':'+(a.d||'')).join(' | '),'|',c.state.toast&&c.state.toast.m);
// animation tab interactions
({c,flush}=mk());c.select('alex');c.setState({tab:'anim'});v=c.renderVals();console.log('kfList',v.kfList.map(k=>k.tc+' '+k.props+' '+k.e).join(' | '));
v.kfList[0].pick();v=c.renderVals();console.log('easeTarget',v.easeTarget,'|',v.bezTxt);const ez=v.eases.find(e=>e.n==='Linear');ez.pick();v=c.renderVals();console.log('after Linear',v.bezTxt,'hist',c.hist.map(h=>h.label).join(','));
c.graph={getBoundingClientRect:()=>({left:0,top:0,width:120,height:150})};v.bez1(ev());c.onMove(ev({clientX:40,clientY:40}));c.onMove(ev({clientX:50,clientY:30}));c.onUp();v=c.renderVals();console.log('bez drag',v.bezTxt,'hist',c.hist.map(h=>h.label).join(','));
v.kfList[0].del();v=c.renderVals();console.log('after del kf',v.kfList.length,c.state.toast&&c.state.toast.m);
// trim
({c,flush}=mk());v=c.renderVals();let tr=v.trackRows.find(t=>t.clips.length);let cl=tr.clips[0];const c0=c.state.clips.find(x=>x.n===cl.n.replace(' · generating…',''));cl.trimR(ev({clientX:0}));c.onMove(ev({clientX:-c.pps()}));c.onUp();const c1=c.state.clips.find(x=>x.id===c0.id);console.log('trim',c0.d,'->',c1.d,'hist',c.hist.map(h=>h.label));
// clear chat + undo
v=c.renderVals();v.clearChat();ok(c.state.msgs.length===0,'chat cleared');c.state.toast.act();ok(c.state.msgs.length>0,'clear undone');
// edit/regen/cancel on a plan
c.runAI('Zoom the camera in slowly');flush();v=c.renderVals();let pm=v.msgs[v.msgs.length-1].plan;pm.cancel();ok(c.state.msgs[c.state.msgs.length-1].plan.status==='Cancelled','cancel plan');
c.runAI('Fade in the title');flush(1);ok(c.state.aiBusy,'busy');v=c.renderVals();ok(v.sendDis,'send disabled while busy');flush();
c.runAI('Zoom the camera in slowly');flush();const ps=c.state.msgs.filter(m=>m.plan).map(m=>m.plan.title+':'+m.plan.status);console.log(ps.join(' | '));
// render at 1280x720 without errors
({c,flush,ctx}=mk());ctx.window.innerWidth=1280;ctx.window.innerHeight=720;c.wsSet('Standard Editing',true);v=c.renderVals();console.log('1280: leftW',v.leftW,'rightW',v.rightW,'aiW',v.aiW,'tl',v.tlCss);
// camera stage view & cam selected box
c.setState({camView:false});v=c.renderVals();console.log('stage view camBox',JSON.stringify(v.camBox&&{x:v.camBox.x,y:v.camBox.y,w:v.camBox.w,label:v.camBox.label}),'camT',v.camT);
// layer reorder drag
({c,flush}=mk());v=c.renderVals();const rows=v.rows;console.log('rows',rows.map(r=>r.label).join(', '));const mia=rows.find(r=>r.key==='mia'),title=rows.find(r=>r.key==='title');mia.ds(ev());title.dov(ev());title.drop(ev());console.log('after reorder',c.state.layers.map(l=>l.name).join(', '),'|',c.state.toast&&c.state.toast.m);
// tree keyboard
v=c.renderVals();c.select('alex');v=c.renderVals();v.treeKey(ev({key:'ArrowDown',target:{}}));console.log('tree down ->',c.state.sel,c.focusKey);
done();
