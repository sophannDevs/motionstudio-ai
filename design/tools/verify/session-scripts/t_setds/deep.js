const fs=require('fs'),path=require('path');
const src=fs.readFileSync(path.join(__dirname,'..','harness.js'),'utf8');
const A="inst.componentDidMount && inst.componentDidMount();";
if(!src.includes(A))throw new Error('patch point missing');
let patched=src.replace(A,A+" if (PRESET) { const p = typeof PRESET==='function'?PRESET(inst):PRESET; inst.setState(p); }").replace(/for \(const f of files\) \{[\s\S]*$/,'');
patched='let PRESET=null;\n'+patched+'\nmodule.exports={runBoard,setPreset:p=>{PRESET=p;}};';
const tmp=path.join(__dirname,'_h_setds.js');fs.writeFileSync(tmp,patched);
const H=require(tmp);
const file=process.argv[3];const presets=require(path.resolve(process.argv[4]));
let tot=0,tb=0;
for(const [name,p] of Object.entries(presets)){H.setPreset(p);const r=H.runBoard(file);tot+=r.errors.size;tb+=r.issues.size;
 console.log('--- '+name+' · handlers '+r.handlers+' · runs '+r.runs+' · errors '+r.errors.size+' · binding '+r.issues.size);
 [...r.errors].slice(0,15).forEach(e=>console.log('  ERR '+e.slice(0,300)));[...r.issues].slice(0,15).forEach(e=>console.log('  BIND '+e.slice(0,300)));}
console.log('TOTAL errors',tot,'binding',tb);
