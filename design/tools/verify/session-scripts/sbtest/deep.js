// Deep scenario test: replays state sequences then fires every handler from that state.
const fs=require('fs'),path=require('path'),vm=require('vm');
const root=path.resolve(__dirname,'..');
let hsrc=fs.readFileSync(path.join(root,'harness.js'),'utf8');
hsrc=hsrc.replace(/for \(const f of files\)[\s\S]*$/,'');
const file=process.argv[2];const scenFile=process.argv[3];
process.argv=[process.argv[0],'x',path.join(root,'ms/project'),file];
eval(hsrc.replace(/^const fs = require[^\n]*\n/,'').replace(/const dir = process.argv\[2\];/,'const dir=process.argv[2];'));
const html=fs.readFileSync(path.join(root,'ms/project',file),'utf8');
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
const toks=parseTemplate(html);
const src='class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});cb&&cb();}forceUpdate(){}}\n'+sm[1]+'\n;Component';
const script=new vm.Script(src,{filename:file});
const errors=new Set(),issues=new Set();
function fresh(){const timers={t:[],i:[]};const ctx=makeContext(timers);const C=script.runInContext(ctx);const inst=new C({});inst.componentDidMount&&inst.componentDidMount();return {inst,timers,ctx};}
function flush(env,label){for(let n=0;n<40&&env.timers.t.length;n++){const t=env.timers.t.shift();try{t.fn();}catch(e){errors.add(label+' [timer] '+e.message);}}for(let k=0;k<3;k++)for(const iv of env.timers.i.slice()){try{iv.fn();}catch(e){errors.add(label+' [interval] '+e.message);}}}
function render(env,label){let vals;try{vals=env.inst.renderVals();}catch(e){errors.add(label+' [renderVals] '+e.message+' '+(e.stack.split('\n')[1]||''));return null;}const hs=[],refs=[];walk(toks,vals,issues,hs,refs,label);refs.forEach(r=>{try{r(makeEl());}catch(e){errors.add(label+' [ref] '+e.message);}});return {vals,hs};}
const keyEvents=[{},{key:'Escape'},{key:'Enter'},{key:'ArrowDown'},{key:'ArrowRight'},{key:'Delete'},{key:'F2'},{key:'a',ctrlKey:true},{key:'d',ctrlKey:true},{key:'z',ctrlKey:true}];
function explore(name,seq){let env=fresh();try{seq(env.inst,env);}catch(e){errors.add(name+' [seq] '+e.message+' '+(e.stack.split('\n')[1]||''));return;}flush(env,name);const r=render(env,name);if(!r)return;let n=r.hs.length;let fired=0;
for(let i=0;i<n;i++){const e2=fresh();try{seq(e2.inst,e2);}catch(e){continue;}flush(e2,name);const r2=render(e2,name+'/pre');if(!r2||!r2.hs[i])continue;const h=r2.hs[i];const evs=h.name==='onKeyDown'?keyEvents:[{},{ctrlKey:true},{shiftKey:true}];
for(const ex of evs){try{h.fn(makeEvent(ex));}catch(e){errors.add(name+' → '+h.where+' threw '+e.message+' '+(e.stack.split('\n')[1]||''));}flush(e2,name);render(e2,name+' → '+h.where);}fired++;}
console.log(name.padEnd(34),'handlers',n,'fired',fired);return r.vals;}
module.exports={explore,errors,issues,makeEvent,makeEl};
const scen=require(path.join(__dirname,scenFile));
scen(explore,{makeEvent,makeEl});
console.log('\nERRORS',errors.size);[...errors].slice(0,40).forEach(e=>console.log('  ERR',e.slice(0,300)));
console.log('ISSUES',issues.size);[...issues].slice(0,40).forEach(e=>console.log('  BIND',e.slice(0,300)));
