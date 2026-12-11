// approximate static renderer for .dc.html (holes, sc-if, sc-for); usage: node render.js file.dc.html out.html [presetJSONfile presetName]
const fs=require('fs'),vm=require('vm'),path=require('path');
const [,,file,out,presetFile,presetName,width]=process.argv;
const html=fs.readFileSync(file,'utf8');
const helmet=(html.match(/<helmet>([\s\S]*?)<\/helmet>/)||[,''])[1];
let tpl=html.slice(html.indexOf('<x-dc>')+6,html.lastIndexOf('</x-dc>')).replace(/<helmet>[\s\S]*?<\/helmet>/,'');
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
const ctx={console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,localStorage:{getItem:()=>null,setItem(){}},window:{matchMedia:()=>({matches:false}),addEventListener(){},removeEventListener(){}},document:{activeElement:null,hasFocus:()=>false,createElement:()=>({})},setTimeout:()=>0,clearTimeout:()=>{},URL:{},Blob:class{}};
vm.createContext(ctx);
const C=vm.runInContext('class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p){if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});}}\n'+sm+'\n;Component',ctx);
const inst=new C({});
if(presetFile){const P=require(path.resolve(presetFile))[presetName];inst.setState(typeof P==='function'?P(inst):P);}
const root=inst.renderVals();
// tokenize
const re=/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)/g;let m;const toks=[];
while((m=re.exec(tpl))){if(m[5]!==undefined){toks.push({t:'text',v:m[5]});continue;}const attrs=[];const ar=/([^\s=>]+)(?:\s*=\s*"([^"]*)")?/g;let a;while((a=ar.exec(m[3]||'')))attrs.push([a[1],a[2]]);toks.push({t:m[1]?'close':'open',tag:m[2],attrs,self:!!m[4]});}
const VOID=new Set(['input','br','img','meta','link','hr','path','rect','circle']);
// build tree
const top={tag:'#root',kids:[]};const st=[top];
for(const k of toks){const cur=st[st.length-1];if(k.t==='text'){cur.kids.push(k);continue;}
 if(k.t==='open'){const n={tag:k.tag,attrs:k.attrs,kids:[]};cur.kids.push(n);if(!k.self&&!VOID.has(k.tag.toLowerCase()))st.push(n);}
 else{if(VOID.has(k.tag.toLowerCase()))continue;while(st.length>1&&st[st.length-1].tag!==k.tag)st.pop();if(st.length>1)st.pop();}}
const look=(p,sc)=>{p=p.trim();if(p==='true')return true;if(p==='false')return false;const ps=p.split('.');let v;let f=false;for(let i=sc.length-1;i>=0;i--)if(ps[0] in sc[i]){v=sc[i][ps[0]];f=true;break;}if(!f)return undefined;for(let i=1;i<ps.length;i++){if(v==null)return undefined;v=v[ps[i]];}return v;};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const interp=(s,sc)=>s.replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const v=look(p,sc);return v==null||typeof v==='function'?'':String(v);});
function R(n,sc){if(n.t==='text')return interp(n.v,sc);
 if(n.tag==='#root')return n.kids.map(k=>R(k,sc)).join('');
 if(n.tag==='sc-if'){const v=look(n.attrs.find(a=>a[0]==='value')[1].replace(/[{}]/g,''),sc);return v?n.kids.map(k=>R(k,sc)).join(''):'';}
 if(n.tag==='sc-for'){const l=look(n.attrs.find(a=>a[0]==='list')[1].replace(/[{}]/g,''),sc)||[];const as=(n.attrs.find(a=>a[0]==='as')||[0,'item'])[1];return l.map((it,i)=>n.kids.map(k=>R(k,sc.concat([{[as]:it,$index:i}]))).join('')).join('');}
 if(n.tag==='dc-import')return '<div style="height:40px;background:#15171D;border-bottom:1px solid #262B35;color:#8B93A1;font:12px Inter;display:flex;align-items:center;padding:0 14px">[WorkflowBar step '+interp((n.attrs.find(a=>a[0]==='step')||[0,''])[1],sc)+']</div>';
 let at='';for(const [k,v] of n.attrs){if(/^on[A-Z]/.test(k)||k==='ref'||k.startsWith('hint-'))continue;if(v===undefined){at+=' '+k;continue;}
  const whole=v.match(/^\{\{([^}]*)\}\}$/);if(whole){const val=look(whole[1],sc);if(val===false||val==null)continue;if(val===true){at+=' '+k+(k.startsWith('aria')?'="true"':'');continue;}at+=' '+k+'="'+esc(val)+'"';continue;}
  at+=' '+k+'="'+esc(interp(v,sc))+'"';}
 const tag=n.tag;if(VOID.has(tag.toLowerCase()))return '<'+tag+at+'>';
 return '<'+tag+at+'>'+n.kids.map(k=>R(k,sc)).join('')+'</'+tag+'>';}
const body=R(top,[root]);
fs.writeFileSync(out,'<!doctype html><html><head><meta charset="utf-8">'+helmet.replace(/<link[^>]*>/,'')+'</head><body>'+body+'</body></html>');
console.log('wrote',out,body.length);
