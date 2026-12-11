const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync('ms/project/Settings.dc.html','utf8');
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
const store={};
const ctx={console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,
 localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},
 window:{matchMedia:()=>({matches:false})},document:{activeElement:null,createElement:()=>({click(){}})},
 setTimeout:()=>0,clearTimeout:()=>{},URL:{createObjectURL:()=>''},Blob:class{}};
vm.createContext(ctx);
const C=vm.runInContext('class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){const ps=this.state;if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});this.componentDidUpdate&&this.componentDidUpdate(this.props,ps);cb&&cb();}}\n'+sm+'\n;Component',ctx);
let c=new C({});let r=c.renderVals();
console.log('title',r.title,'| rows',r.rows.map(x=>x.n).join(', '));
for(const q of ['theme','zoom','license','cache','version','transparent','+','workspace','provider','birefnet','cpu','paid','cloud only','D:\\']){c.setState({q});r=c.renderVals();console.log('Q',JSON.stringify(q),'->',r.sub,'| rows:',r.rows.map(x=>x.n+'['+x.sec+']').join('; '),'| hits:',r.hits.map(h=>h.n+' {'+h.where+'} '+h.parts.join(' ')).join('; '));}
c.setState({q:''});
// keys
c.setState({sec:'keys'});r=c.renderVals();
console.log('zoom rows',r.keys.filter(k=>/Zoom|Fullscreen|palette|Settings|Export$|shortcuts/.test(k.n)).map(k=>k.n+'='+k.parts.join(' ')).join(' | '));
const k=r.keys.find(k=>k.n==='Zoom timeline in');k.edit();r=c.renderVals();
const k2=r.keys.find(k=>k.n==='Zoom timeline in');
const ev=(o)=>Object.assign({preventDefault(){},stopPropagation(){},key:'a',ctrlKey:false,shiftKey:false,altKey:false,metaKey:false},o);
let pd=false;k2.capture(ev({key:'Tab',preventDefault(){pd=true;}}));console.log('after tab: preventDefault called=',pd,'(blur will end recording)');k2.blur();console.log('after blur rec=',c.state.rec);
k.edit();r=c.renderVals();r.keys.find(k=>k.n==='Zoom timeline in').capture(ev({key:'=',ctrlKey:true}));r=c.renderVals();console.log('ctrl+= ->',c.state.keys.zin,r.keys.find(k=>k.n==='Zoom timeline in').parts);
k.edit();r=c.renderVals();r.keys.find(k=>k.n==='Zoom timeline in').capture(ev({key:'+',shiftKey:true}));r=c.renderVals();console.log('shift + ->',JSON.stringify(c.state.keys.zin),r.keys.find(k=>k.n==='Zoom timeline in').parts, 'conflict',JSON.stringify(c.state.conflict));
c.setState({conflict:null,rec:null});
r.keys.find(k=>k.n==='Show keyboard shortcuts').edit();r=c.renderVals();r.keys.find(k=>k.n==='Show keyboard shortcuts').capture(ev({key:'?',shiftKey:true}));console.log('? ->',JSON.stringify(c.state.keys.keyhelp),JSON.stringify(c.state.conflict));
c.setState({conflict:null,rec:null});
console.log('stored keys',store['motionstudio.settings.v1']&&JSON.parse(store['motionstudio.settings.v1']).keys);
// theme + reset
c.setState({sec:'general'});r=c.renderVals();r.themes[1].pick();r=c.renderVals();console.log('theme',c.state.v.theme,'stored',JSON.parse(store['motionstudio.settings.v1']).v.theme);
r.rows.find(x=>x.k==='density').opts[0].pick();r=c.renderVals();console.log('density',c.state.v.density, r.themeVars.match(/--rowPad:[^;]+/)[0]);
r.resetSec();console.log('after reset theme',c.state.v.theme,c.state.v.density,'toast',c.state.toast.m);
c.state.toast.act();console.log('undo theme',c.state.v.theme);
// reload from storage
const c2=new C({});console.log('reloaded theme',c2.state.v.theme,'density',c2.state.v.density,'zin',c2.state.keys.zin);
// help
c.setState({sec:'help'});r=c.renderVals();r.topics[4].open({currentTarget:null});r=c.renderVals();console.log('art',r.art.n,r.art.open,r.art.href,r.art.lines.length);
r.rootKey(ev({key:'Escape'}));console.log('art after esc',c.state.art);
// storage
c.setState({sec:'storage'});r=c.renderVals();console.log(r.usedNote,'|',r.clearMsg);r.askClear();r=c.renderVals();r.doClear();r=c.renderVals();console.log(r.usedNote,'|',c.state.toast.m,'| storage',r.storage.map(b=>b.n+' '+b.v).join(', '),'| empty',r.cacheEmpty);
c.setState({sec:'privacy'});r=c.renderVals();console.log(r.rows.map(x=>x.n+(x.lock?' [Always on]':'')).join(' | '));
c.setState({sec:'ai'});r=c.renderVals();console.log(r.rows.map(x=>x.n+':'+(x.opts||[]).map(o=>o.n+(o.dis?'(dis:'+o.tip+')':'')).join('/')).join(' | '));
c.setState({sec:'about'});r=c.renderVals();console.log(r.version,'|',r.updLabel);
