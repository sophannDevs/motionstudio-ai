const fs=require('fs');
const src=fs.readFileSync(process.argv[2],'utf8');
const js=src.split('data-dc-script')[1].split('>').slice(1).join('>').split('</script>')[0];
const timers=[];global.setInterval=(fn)=>{timers.push(fn);return timers.length;};global.clearInterval=()=>{};
const touts=[];global.setTimeout=(fn)=>{touts.push(fn);return 1;};global.clearTimeout=()=>{};
global.URL={createObjectURL:()=>'blob:x'};global.Image=class{set src(v){this.naturalWidth=800;this.naturalHeight=1200;this.onload&&this.onload();}};
class DCLogic{constructor(p){this.props=p;}setState(u){const v=typeof u==='function'?u(this.state):u;this.state=Object.assign({},this.state,v);}}
const Component=new Function('DCLogic',js+';return Component;')(DCLogic);
const c=new Component({});const R=()=>c.renderVals();let ok=0,bad=0;
const t=(name,cond)=>{if(cond)ok++;else{bad++;console.log('FAIL',name);}};
let v=R();
t('default tab overview',v.tOverview&&v.cur.n==='Alex');
t('alex ready w/ warn',v.ov.rd.t.startsWith('Ready'));
for(const id of ['mia','kim','robo','sophea']){c.pickChar(id);v=R();console.log(id,'|',v.cur.rg,v.cur.rl,'|',v.ov.rd.t,'|',v.ov.rd.d,'| tabs:',v.tabs.map(x=>x.n).join(','));}
c.pickChar('robo');v=R();t('robo needs review',v.ov.rd.t==='Needs review');c.goTab('rig');v=R();t('robo banner',v.rg.banner&&/0.21/.test(v.rg.banner.t));
c.pickChar('kim');c.goTab('rig');v=R();t('kim static',v.rg.isStatic);
c.pickChar('mia');v=R();t('mia sprite poses',v.rg.isSprite&&v.rg.poses.length===6);
// cutout strokes
c.pickChar('alex');c.goTab('cutout');v=R();
c.cnv={getBoundingClientRect:()=>({left:0,top:0,width:800,height:600})};c.vp={getBoundingClientRect:()=>({left:0,top:0,width:900,height:700})};
const ev=(x,y)=>({button:0,clientX:x,clientY:y,preventDefault(){},stopPropagation(){}});
v.ct.vpDown(ev(400,200));v=R();v.onMove(ev(420,210));v=R();v.onMove(ev(440,230));v.onUp();v=R();
t('stroke added',c.ch('alex').cut.strokes.length===1&&c.ch('alex').cut.strokes[0].pts.length===3);
t('mask slot set',v.ct.mk.m0.c==='#000'&&v.ct.mk.m0.d.startsWith('M50'));
t('save enabled after edit',v.ct.saveDis===false);
v.ct.undo();v=R();t('undo',c.ch('alex').cut.strokes.length===0&&v.ct.redoDis===false);
v.ct.redo();v=R();t('redo',c.ch('alex').cut.strokes.length===1);
v.onKey({key:'z',ctrlKey:true,target:{tagName:'DIV'},preventDefault(){}});t('ctrl+z',c.ch('alex').cut.strokes.length===0);
v=R();v.onKey({key:'Z',ctrlKey:true,shiftKey:true,target:{tagName:'DIV'},preventDefault(){}});t('ctrl+shift+z',c.ch('alex').cut.strokes.length===1);
v=R();v.ct.setThresh({target:{value:'30'}});v=R();t('stale',v.ct.stale&&/halo/.test(v.ct.matte));
// pan
c.setState({tool:'pan'});v=R();v.ct.vpDown(ev(100,100));v=R();v.onMove(ev(150,120));v=R();t('pan',v.ct.panX===50&&v.ct.panY===20);v.onUp();
// low quality confirm
v.ct.demo[4].pick();v=R();t('low save dis',v.ct.saveDis===false);v.ct.apply();v=R();t('confirm shown',v.ct.confirm);v.ct.apply();v=R();t('saved low',c.ch('alex').cut.saved);
// failure copy
v.ct.demo[5].pick();v=R();t('fail gpu copy',/GPU memory/.test(v.ct.failMsg)&&v.ct.retryLbl==='Retry on CPU');
v.ct.demo[0].pick();v=R();t('idle',v.ct.isIdle&&v.ct.saveDis&&v.ct.expDis);v=R();t('overview step todo',c.prepOf(c.ch('alex')).left===1);
v.ct.run();for(let i=0;i<15;i++)timers.forEach(fn=>fn());v=R();t('run done',c.ch('alex').cut.st==='done'&&!c.ch('alex').cut.saved);
// rig
c.goTab('rig');c.setState({sel:'rEl'});v=R();
const n0=c.ch('alex').rig.nodes;const before=[n0.rHa.x,n0.rHa.y];
c.moveJoint('alex','rEl',n0.rEl.x-5,n0.rEl.y);t('descendant moves',c.ch('alex').rig.nodes.rHa.x===before[0]-5);
v=R();t('parent opts exclude self/desc',!v.rg.parOpts.find(o=>o.n==='Right elbow'||o.n==='Right hand'));
v.rg.addBone();v=R();const nk=Object.keys(c.ch('alex').rig.nodes).find(k=>k[0]==='x');t('child bone added',nk&&c.ch('alex').rig.nodes[nk].p==='rEl'&&v.rg.boneN===16);
c.setState({sel:'rEl'});v=R();v.rg.delBone();const N=c.ch('alex').rig.nodes;t('delete reattach',!N.rEl&&N.rHa.p==='rSh'&&N[nk].p==='rSh');
v=R();v.toast.undo();t('undo delete',!!c.ch('alex').rig.nodes.rEl);
v=R();const hj=v.rg.joints[KEYS_IDX=0];
c.setState({sel:'head'});v=R();const hx=c.ch('alex').rig.nodes.head.x;v.rg.joints[0].key({key:'ArrowRight',shiftKey:false,preventDefault(){},stopPropagation(){}});t('arrow nudge',c.ch('alex').rig.nodes.head.x===hx+1);
v=R();t('px units',v.rg.px===Math.round(c.ch('alex').rig.nodes.head.x*20));
c.setState({sel:'hip'});v=R();t('root parent disabled',v.rg.isRoot);
// robo retry
c.pickChar('robo');c.goTab('rig');v=R();v.rg.manual();v=R();t('rig manually',c.ch('robo').rig.st==='ok'&&v.rg.checks.some(x=>/hover base/.test(x.n)));
// static convert
c.pickChar('kim');c.goTab('rig');v=R();v.rg.toSprite();v=R();t('kim sprite',c.ch('kim').type==='Sprite'&&v.rg.poses.length===1);v.toast.undo();t('kim back',c.ch('kim').type==='Static');
// new char
c.fileEl={click(){},value:''};c.openNew();v=R();v.nd.choose();c.onFile({target:{files:[{name:'kafka_mascot.png',size:204800}]}});v=R();
t('new file',v.nd.fileName==='kafka_mascot.png'&&v.nd.name==='Kafka mascot'&&v.nd.fileInfo.includes('800×1200'));
v.nd.types[2].pick();v=R();v.nd.create();v=R();t('created',v.tCutout&&v.cur.n==='Kafka mascot'&&v.ct.isIdle&&v.cur.type==='Rigged');
c.openNew();v=R();v.nd.srcs[1].pick();v=R();v.nd.assets[0].pick();v=R();t('lib name',v.nd.name==='Server rack'&&!v.nd.cantCreate);v.nd.create();v=R();t('lib created',v.cur.n==='Server rack'&&v.chars.length===7);
v.goTab=null;c.goTab('overview');v=R();v.ov.dup();v=R();t('dup',v.chars.length===8&&/copy/.test(v.cur.n));v.ov.del();v=R();t('del',v.chars.length===7);v.toast.undo();v=R();t('undo del',v.chars.length===8);
// voice
c.pickChar('alex');c.goTab('voice');v=R();t('voice',v.vo.name==='Alex · warm EN'&&v.vo.lines.length===7);c.pickChar('mia');v=R();t('mia lines',v.vo.lines.length===4);
v.vo.setVoice({target:{value:'Piper · fast EN'}});v=R();t('piper warn',v.vo.piper);
c.pickChar('alex');c.goTab('overview');v=R();v.ov.addScene&&0;
c.pickChar('kim');v=R();v.ov.addScene();v=R();t('added to scene',v.ov.inScene==='Scene 3'&&v.toast.href==='Main.dc.html');
// anims
c.goTab('anim');v=R();t('static compat',v.an.cards.find(a=>a.n==='Walk cycle').bl==='Not for static');
console.log('ok',ok,'bad',bad);
