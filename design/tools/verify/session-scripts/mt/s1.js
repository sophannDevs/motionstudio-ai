const {mk,ev,ok,done}=require('./t.js');
let {c,flush}=mk();
const V=()=>c.renderVals();
let v=V();
ok(v.menus.length===6,'6 menus');
ok(v.menus[5].items.some(i=>i.head&&i.label==='Prototype'),'Help has Prototype header');
ok(v.menus[5].items.some(i=>i.href==='DesignSystem.dc.html'),'Design system in Help');
ok(v.taskGroups.map(g=>g.n).join()==='Running,Queued,Failed,Done','task groups '+v.taskGroups.map(g=>g.n+g.count).join());
const names=v.taskGroups.flatMap(g=>g.items.map(i=>i.n+'|'+i.label));console.log(names.join('\n'));
// Space on DIV toggles play; on BUTTON ignored
let e=ev({key:' ',code:'Space'});c.onKey(e);ok(c.state.playing===true&&e.pd,'Space plays');
c.onKey(ev({key:' ',code:'Space'}));ok(c.state.playing===false,'Space pauses');
e=ev({key:' ',code:'Space',target:{tagName:'BUTTON'}});c.onKey(e);ok(c.state.playing===false&&!e.pd,'Space on button ignored');
e=ev({key:' ',code:'Space',target:{tagName:'INPUT'}});c.onKey(e);ok(c.state.playing===false,'Space in input ignored');
// browser reserved
for(const [k,code] of [['r','KeyR'],['l','KeyL'],['0','Digit0']]){e=ev({key:k,code,ctrlKey:true});c.onKey(e);ok(e.pd,'Ctrl+'+k+' prevented; toast='+(c.state.toast&&c.state.toast.m));}
e=ev({key:'R',code:'KeyR',shiftKey:true});const r0=c.state.rulers;c.onKey(e);ok(c.state.rulers!==r0&&e.pd,'Shift+R toggles rulers');
e=ev({key:'k',code:'KeyK',ctrlKey:true});c.onKey(e);ok(c.state.palOpen&&e.pd,'Ctrl+K palette');
v=V();ok(v.palItems.length>5,'palette items '+v.palItems.length);c.setState({palOpen:false});
e=ev({key:'e',code:'KeyE',ctrlKey:true});c.onKey(e);ok(c.state.palOpen&&c.state.palQ==='export'&&e.pd,'Ctrl+E palette export');v=V();ok(v.palItems[0].href==='Export.dc.html','first export item is link: '+v.palItems[0].n);c.setState({palOpen:false});
e=ev({key:',',code:'Comma',ctrlKey:true});c.onKey(e);ok(c.state.palOpen&&e.pd,'Ctrl+, palette settings');v=V();ok(v.palItems[0].href==='Settings.dc.html','first settings item link: '+v.palItems[0].n);c.setState({palOpen:false});
// zoom +/-
const z0=c.state.zoom;c.onKey(ev({key:'+',code:'Equal',shiftKey:true}));ok(c.state.zoom>z0,'+ zooms in '+z0+'->'+c.state.zoom);
c.onKey(ev({key:'-',code:'Minus'}));ok(Math.abs(c.state.zoom-z0)<1e-6,'- zooms out');
e=ev({key:'=',code:'Equal',ctrlKey:true});c.onKey(e);ok(e.pd,'Ctrl+= prevented');
// F fullscreen
c.onKey(ev({key:'f',code:'KeyF'}));ok(c.state.ws==='Fullscreen Preview','F fullscreen');v=V();ok(v.hideTlFlag&&v.tlStripBtn,'strip shown in fullscreen');
c.onKey(ev({key:'Escape',code:'Escape'}));ok(c.state.ws==='Standard Editing'&&c.state.showTl,'Esc exits fullscreen');
// ? keys
c.onKey(ev({key:'?',code:'Slash',shiftKey:true}));ok(c.state.keysOpen,'? opens shortcuts');v=V();console.log(v.keyGroups.map(g=>g.n+':'+g.items.length).join(' | '));c.setState({keysOpen:false});
// Delete scoping: alex selected, no clip -> label
v=V();ok(v.delLabel.startsWith('Delete layer + '),'del label '+v.delLabel);ok(v.delClipDis===true,'Delete clip disabled w/o clip: '+v.delClipLbl);
// select a clip and delete
const cl=c.state.clips.find(x=>x.ly==='alex');c.selectClip(cl);v=V();ok(v.delClipDis===false&&/Delete clip/.test(v.delLabel),'clip selected label '+v.delLabel);
const n0=c.state.clips.length,h0=c.hist.length;c.onKey(ev({key:'Delete',code:'Delete'}));ok(c.state.clips.length===n0-1&&c.state.layers.some(l=>l.id==='alex'),'Delete removes clip only');ok(c.hist.length===h0+1,'undo entry');
c.undoF();ok(c.state.clips.length===n0,'undo restores clip');
// no-op commit
const h1=c.hist.length;c.act('noop',()=>{});ok(c.hist.length===h1,'no-op not recorded');
// scale absolute
c.select('diagram');v=V();const sf=v.fields.find(f=>f.l==='S');console.log('scale field',sf.v);
sf.set({target:{value:'150'}});v=V();v.fields.find(f=>f.l==='S').key(ev({key:'Enter'}));
const dg=c.L('diagram');ok(Math.round(c.ev(dg,'sc',c.state.t))===150,'scale absolute 150 at playhead -> '+c.ev(dg,'sc',c.state.t));
// keyframe toggle & navigation
c.select('alex');c.setState({t:30});const kn=c.L('alex').keys.length;c.toggleKey('y');ok(c.L('alex').keys.length===kn+1,'diamond adds y key');c.toggleKey('y');ok(c.L('alex').keys.length===kn,'diamond removes y key');
c.setState({t:0});c.jumpKey(1);console.log('next key t',c.state.t);ok(c.state.t>0,'jump next key');
// Alex walking between 24 and 27
c.setState({t:25.5});v=V();const A=v.stageLayers.find(l=>l.id==='alex');ok(A&&A.ll!=='rotate(0.0 24 92)','legs swing while walking: '+(A&&A.ll));
c.setState({t:20});v=V();const A2=v.stageLayers.find(l=>l.id==='alex');console.log('alex at 20',A2&&A2.ll);
// camera transform same paused/playing
c.setState({t:31.2,playing:false});v=V();const ct1=v.camT;c.setState({playing:true});v=V();ok(v.camT===ct1,'camT same paused/playing');c.setState({playing:false});
console.log('camT',ct1);
done();
