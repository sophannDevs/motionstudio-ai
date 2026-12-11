// Static renderer for .dc.html boards (layout check only). usage: node render.js <file> <out.html> '<json state patch>'
const fs=require('fs'),vm=require('vm');
const [,,file,out,patchJson]=process.argv;
const html=fs.readFileSync(file,'utf8');
let tpl=html.slice(html.indexOf('<x-dc>')+6,html.lastIndexOf('</x-dc>'));
const helmet=(tpl.match(/<helmet>([\s\S]*?)<\/helmet>/)||[])[1]||'';
tpl=tpl.replace(/<helmet>[\s\S]*?<\/helmet>/,'');
const re=/<(\/?)([a-zA-Z][\w-]*)((?:\s+[^\s=>]+(?:\s*=\s*"[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
const VOID=new Set(['input','link','br','img','meta','hr']);
const root={tag:'#root',kids:[]};const st=[root];let m;
while((m=re.exec(tpl))){
 if(m[5]!==undefined){st[st.length-1].kids.push({text:m[5]});continue;}
 if(m[1]){ // close
  const tag=m[2].toLowerCase();while(st.length>1){const n=st.pop();if(n.tag===tag)break;}continue;}
 const attrs=[];const ar=/([^\s=>]+)(?:\s*=\s*"([^"]*)")?/g;let a;while((a=ar.exec(m[3]||'')))attrs.push([a[1],a[2]===undefined?'':a[2]]);
 const n={tag:m[2].toLowerCase(),attrs,kids:[]};st[st.length-1].kids.push(n);if(!VOID.has(n.tag)&&!m[4])st.push(n);
}
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
const ctx=vm.createContext({console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,Map,Set,parseInt,parseFloat,isNaN,setTimeout:()=>0,clearTimeout(){},setInterval:()=>0,clearInterval(){},window:{innerWidth:1280},document:{}});
const C=vm.runInContext('class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p){if(typeof p==="function")p=p(this.state);this.state=Object.assign({},this.state,p||{});}forceUpdate(){}}\n'+sm[1]+'\n;Component',ctx);
const c=new C({});const patch=JSON.parse(patchJson||'{}');
for(const k in patch){if(k.startsWith('$')){/* call a handler path */}else c.state[k]=patch[k];}
let vals=c.renderVals();
if(patch.$calls){for(const p of patch.$calls){const fn=p.split('.').reduce((o,k)=>o&&o[k],vals);if(typeof fn==='function'){fn({target:{value:patch.$val||''},key:'x',preventDefault(){}});vals=c.renderVals();}}}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const look=(p,sc)=>{p=p.trim();if(p==='true')return true;if(p==='false')return false;const parts=p.split('.');let cur;let f=false;for(let i=sc.length-1;i>=0;i--)if(parts[0] in sc[i]){cur=sc[i][parts[0]];f=true;break;}if(!f)cur=vals[parts[0]];for(let k=1;k<parts.length;k++){if(cur==null)return undefined;cur=cur[parts[k]];}return cur;};
const interp=(s,sc)=>s.replace(/\{\{([^}]*)\}\}/g,(_,p)=>{const v=look(p,sc);return v==null?'':String(v);});
function r(n,sc){
 if(n.text!==undefined)return esc(interp(n.text,sc)).replace(/&amp;(\w+;)/g,'&$1');
 if(n.tag==='sc-if'){const v=look(n.attrs.find(a=>a[0]==='value')[1].replace(/[{}]/g,''),sc);return v?n.kids.map(k=>r(k,sc)).join(''):'';}
 if(n.tag==='sc-for'){const l=look(n.attrs.find(a=>a[0]==='list')[1].replace(/[{}]/g,''),sc)||[];const as=(n.attrs.find(a=>a[0]==='as')||[0,'item'])[1];return l.map((it,i)=>n.kids.map(k=>r(k,sc.concat([{[as]:it,$index:i}]))).join('')).join('');}
 if(n.tag==='dc-import')return '<div style="height:40px;background:#15171D;border-bottom:1px solid #262B35;color:#8B93A1;font:12px Inter;display:flex;align-items:center;padding:0 14px;flex:none">[WorkflowBar step '+interp((n.attrs.find(a=>a[0]==='step')||[0,''])[1],sc)+']</div>';
 let at='';for(const [k,v] of n.attrs){if(/^on[A-Z]/.test(k)||k==='ref')continue;const whole=/^\{\{[^}]*\}\}$/.test(v.trim());if(whole){const val=look(v.trim().slice(2,-2),sc);if(typeof val==='function')continue;if(val===false||val==null){if(k.startsWith('aria-'))at+=' '+k+'="false"';continue;}if(val===true){at+=' '+k+(k.startsWith('aria-')?'="true"':'');continue;}at+=' '+k+'="'+esc(val)+'"';}else at+=' '+k+'="'+esc(interp(v,sc))+'"';}
 const inner=n.kids.map(k=>r(k,sc)).join('');return VOID.has(n.tag)?'<'+n.tag+at+'>':'<'+n.tag+at+'>'+inner+'</'+n.tag+'>';
}
const body=root.kids.map(k=>r(k,[])).join('');
fs.writeFileSync(out,'<!doctype html><html><head><meta charset="utf-8">'+helmet+'</head><body>'+body+'</body></html>');
console.log('wrote',out,body.length);
