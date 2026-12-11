const {mk,ev,ok,done}=require('./t.js');
const keyOf={'Space':[' ','Space'],'Del':['Delete','Delete'],'←':['ArrowLeft','ArrowLeft'],'→':['ArrowRight','ArrowRight'],'−':['-','Minus'],'+':['+','Equal'],'Home':['Home','Home'],'End':['End','End'],'F2':['F2','F2'],'?':['?','Slash'],'[':['[','BracketLeft'],']':[']','BracketRight'],"'":["'",'Quote'],',':[',','Comma']};
let {c,flush}=mk();
const {SK}=(()=>{const s=c.constructor;return {SK:null};})();
// get SK via renderVals keyGroups
const groups=c.renderVals().keyGroups;const combos=[];groups.forEach(g=>g.items.forEach(i=>combos.push([i.n,i.k])));
for(const [n,k] of combos){if(/Arrows|Alt\+← \/ →|Esc/.test(k))continue;
 ({c,flush}=mk());c.select('alex');
 const parts=k.split('+').filter(Boolean);let base=k.endsWith('++')?'+':parts[parts.length-1];if(k==='+')base='+';
 const mods={ctrlKey:parts.includes('Ctrl')&&k!=='+',shiftKey:parts.includes('Shift'),altKey:parts.includes('Alt')};
 let key,code;if(keyOf[base]){[key,code]=keyOf[base];}else if(/^[A-Z]$/.test(base)){key=mods.shiftKey?base:base.toLowerCase();code='Key'+base;}else if(/^\d$/.test(base)){key=base;code='Digit'+base;}else{key=base;code='';}
 if(base==='?')mods.shiftKey=true;if(base==='+')mods.shiftKey=true;
 const e=ev(Object.assign({key,code},mods));const before=JSON.stringify(c.state).length+c.hist.length;let err=null;try{c.onKey(e);flush(5);}catch(x){err=x.message;}
 const changed=JSON.stringify(c.state).length+c.hist.length!==before;
 ok(!err&&e.pd,(k.padEnd(14))+' '+n+(err?' ERR '+err:'')+(changed?'':' (no state change)'));
}
done();
