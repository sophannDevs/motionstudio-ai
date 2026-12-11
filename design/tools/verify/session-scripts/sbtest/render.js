// Static renderer: template + renderVals() -> plain HTML for layout screenshots.
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..');
const file=process.argv[2];const setup=process.argv[3]||'';const out=process.argv[4]||file.replace('.dc.html','.html');
const html=fs.readFileSync(path.join(root,'ms/project',file),'utf8');
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
const src='class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});cb&&cb();}forceUpdate(){}}\n'+sm[1]+'\n;Component';
const ctx=vm.createContext({console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,Map,Set,parseInt,parseFloat,isNaN,window:{innerWidth:1440,innerHeight:900,matchMedia:()=>({matches:false})},document:{},URL:{createObjectURL:()=>''},setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){}});
const C=new vm.Script(src).runInContext(ctx);const inst=new C({});
if(setup)new vm.Script('(function(i){'+setup+'})').runInContext(ctx)(inst);
const vals=inst.renderVals();
let tpl=html.slice(html.indexOf('<x-dc>')+6,html.lastIndexOf('</x-dc>'));
const helmet=(tpl.match(/<helmet>([\s\S]*?)<\/helmet>/)||['',''])[1];tpl=tpl.replace(/<helmet>[\s\S]*?<\/helmet>/,'');
const re=/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)/g;let m;const toks=[];
while((m=re.exec(tpl))){if(m[5]!==undefined){toks.push({type:'text',text:m[5]});continue;}const attrs=[];const ar=/([^\s=>]+)(?:\s*=\s*"([^"]*)")?/g;let a;while((a=ar.exec(m[3]||'')))attrs.push([a[1],a[2]===undefined?'':a[2]]);toks.push({type:m[1]?'close':'open',tag:m[2],attrs,self:!!m[4]});}
const VOID=new Set(['input','img','br','meta','link','hr']);
function look(p,sc){p=p.trim();if(p==='true')return true;if(p==='false')return false;const parts=p.split('.');let cur;let f=false;for(let i=sc.length-1;i>=0;i--)if(parts[0] in sc[i]){cur=sc[i][parts[0]];f=true;break;}if(!f)return undefined;for(let k=1;k<parts.length;k++){if(cur==null)return undefined;cur=cur[parts[k]];}return cur;}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function sub(v,sc){const whole=v.match(/^\{\{([^}]*)\}\}$/);if(whole)return look(whole[1],sc);return v.replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const r=look(p,sc);return r==null?'':String(r);});}
function body(i){let d=1,j=i+1;for(;j<toks.length;j++){const t=toks[j];if(t.tag===toks[i].tag){if(t.type==='open')d++;else if(t.type==='close'){d--;if(!d)break;}}}return j;}
function render(a,b,sc){let o='';for(let i=a;i<b;i++){const t=toks[i];
if(t.type==='text'){o+=t.text.replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const r=look(p,sc);return r==null?'':esc(r);});continue;}
if(t.type==='close'){if(t.tag==='sc-if'||t.tag==='sc-for')continue;o+='</'+t.tag+'>';continue;}
if(t.tag==='sc-if'){const e=body(i);const v=sub((t.attrs.find(x=>x[0]==='value')||['',''])[1],sc);if(v&&!(Array.isArray(v)&&!v.length))o+=render(i+1,e,sc);i=e;continue;}
if(t.tag==='sc-for'){const e=body(i);const list=sub((t.attrs.find(x=>x[0]==='list')||['',''])[1],sc)||[];const as=(t.attrs.find(x=>x[0]==='as')||['','item'])[1];list.forEach((it,k)=>{o+=render(i+1,e,sc.concat([{[as]:it,$index:k}]));});i=e;continue;}
if(t.tag==='dc-import'){o+='<div style="height:40px;flex:none;background:#15171D;border-bottom:1px solid #262B35;color:#8B93A1;font:12px Inter;display:flex;align-items:center;padding:0 14px">Workflow '+(t.attrs.find(x=>x[0]==='step')||['',''])[1]+'/9 · Create · Import · Characters · Prompt · Storyboard · Voices · Timeline · Preview · Export</div>';i=body(i);continue;}
let at='';let inner=null;for(const [k,v] of t.attrs){if(/^on[A-Z]/.test(k)||k==='ref'||k.startsWith('hint-'))continue;let val=sub(v,sc);const key=k==='tabIndex'?'tabindex':k;
if(k==='value'&&t.tag==='textarea'){inner=val;continue;}if(k==='value'&&t.tag==='select'){continue;}
if(typeof val==='boolean'){if(key.startsWith('aria-'))at+=' '+key+'="'+val+'"';else if(val)at+=' '+key;continue;}if(val==null)continue;at+=' '+key+'="'+esc(val)+'"';}
o+='<'+t.tag+at+'>';if(inner!=null)o+=esc(inner);}
return o;}
const page='<!doctype html><html><head><meta charset="utf-8">'+helmet+'</head><body>'+render(0,toks.length,[vals])+'</body></html>';
fs.mkdirSync(path.join(__dirname,'out'),{recursive:true});fs.writeFileSync(path.join(__dirname,'out',out),page);console.log('wrote',out,page.length);
