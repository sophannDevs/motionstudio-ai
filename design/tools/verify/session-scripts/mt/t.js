const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');
const sm=html.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/);
const src='class DCLogic{constructor(p){this.props=p||{};this.state={};}setState(p,cb){if(typeof p==="function")p=p(this.state,this.props);this.state=Object.assign({},this.state,p||{});cb&&cb();}forceUpdate(){}}\n'+sm[1]+'\n;Component';
function mk(){const timers={t:[],i:[]};let tid=1;
const el=()=>({value:'1',focus(){},click(){this.clicked=true},getBoundingClientRect:()=>({left:0,top:0,width:800,height:450}),querySelectorAll:()=>[],querySelector:()=>null,clientWidth:900,scrollLeft:0,scrollTop:0});
const ctx={console,Math,JSON,Date,Array,Object,String,Number,Boolean,RegExp,Error,Map,Set,Symbol,Promise,parseInt,parseFloat,isNaN,isFinite,Infinity,NaN,
window:{innerWidth:1440,innerHeight:900,addEventListener(){},removeEventListener(){}},document:{activeElement:null,body:{}},
setTimeout:(fn)=>{const id=tid++;timers.t.push({id,fn});return id;},clearTimeout:id=>{timers.t=timers.t.filter(x=>x.id!==id)},
setInterval:(fn)=>{const id=tid++;timers.i.push({id,fn});return id;},clearInterval:id=>{timers.i=timers.i.filter(x=>x.id!==id)},
requestAnimationFrame:fn=>{const id=tid++;timers.t.push({id,fn,raf:1});return id;},cancelAnimationFrame:id=>{timers.t=timers.t.filter(x=>x.id!==id)},performance:{now:()=>Date.now()},URL:{createObjectURL:()=>'blob:x'}};
ctx.globalThis=ctx;vm.createContext(ctx);const C=new vm.Script(src).runInContext(ctx);const c=new C({});c.componentDidMount&&c.componentDidMount();
c.stage=el();c.ruler=el();c.tlEl=el();c.root=el();
const flush=(n=60)=>{for(let k=0;k<n&&timers.t.length;k++){const t=timers.t.shift();if(!t.raf)t.fn();}};
return {c,ctx,flush,timers,el};}
const ev=(o)=>Object.assign({preventDefault(){this.pd=true},stopPropagation(){},target:{tagName:'DIV'},key:'',code:'',shiftKey:false,ctrlKey:false,altKey:false,metaKey:false,clientX:0,clientY:0,button:0},o||{});
let fails=0;const ok=(cond,msg)=>{if(!cond){fails++;console.log('FAIL',msg);}else console.log('ok  ',msg);};
module.exports={mk,ev,ok,done:()=>{console.log(fails?fails+' FAILURES':'ALL PASS');}};
