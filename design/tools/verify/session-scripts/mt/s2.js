const {mk,ev,ok,done}=require('./t.js');
const prompts=['Make Alex walk toward Mia','Zoom the camera in slowly','Make Alex smile while speaking','Change the background to nighttime','Fade in the title','Convert to vertical 9:16','Add a 5 second intro','Move the dragon next to Alex','Make Alex walk for a moment','Add a lightbulb icon above Alex','Make Mia wave'];
for(const p of prompts){
 let {c,flush}=mk();c.setState({scope:'Entire project'});
 const before=c.docStr();c.runAI(p);flush();
 const m=c.state.msgs[c.state.msgs.length-1];const pl=m.plan;
 const v=c.renderVals();const vm=v.msgs[v.msgs.length-1];
 console.log('\n## '+p+'\n  say: '+m.text+(pl?'\n  title: '+pl.title+' | status '+pl.status+' ok='+pl.ok+' preview='+pl.previewOnly+' missing='+pl.missing+' unsup='+pl.unsup+' warn='+pl.warn+'\n  steps: '+pl.steps.map(s=>s.t+' '+s.d).join(' ; '):' (no plan) err='+m.err));
 if(pl&&pl.ok){const i=c.state.msgs.length-1;c.applyPlan(i);flush();const after=c.docStr();ok(after!==before,'applied changes doc: '+p);ok(c.state.msgs[i].plan.status==='Applied','status Applied');console.log('  toast:',c.state.toast&&c.state.toast.m);
  c.undoF();ok(c.docStr()===before,'undo restores: '+p);ok(c.state.msgs[i].plan.status==='Undone','status Undone');c.redoF();ok(c.docStr()===after,'redo reapplies');}
 else if(pl){ok(vm.plan.applyDis===true,'apply disabled for '+p+' ('+vm.plan.applyTip+')');}
}
// scope: selected layers with nothing selected
let {c,flush}=mk();c.setState({scope:'Selected layers',sel:'mia',multi:{}});c.runAI('Make Alex walk toward Mia');flush();let m=c.state.msgs[c.state.msgs.length-1];console.log('\nscope sel=mia: ',m.plan&&m.plan.status,m.plan&&(m.plan.unsup||m.plan.warn));
// locked desk
({c,flush}=mk());c.setState({scope:'Entire project'});c.runAI('Move the desk to the left');flush();m=c.state.msgs[c.state.msgs.length-1];console.log('desk locked: ',m.plan&&m.plan.status,m.plan&&(m.plan.unsup||m.plan.warn));
// 14B
({c,flush}=mk());c.setState({model:'Qwen2.5 14B · Ollama (not installed)'});c.runAI('Zoom the camera in slowly');flush();m=c.state.msgs[c.state.msgs.length-1];ok(m.err,'14B error card');let v=c.renderVals();v.msgs[v.msgs.length-1].retry();flush();m=c.state.msgs[c.state.msgs.length-1];ok(m.plan&&m.plan.ok,'retry with 7B makes plan; model='+c.state.model);
// Mia manual edit tracking: walk mia
({c,flush}=mk());c.setState({scope:'Entire project'});c.runAI('Move Mia toward Alex');flush();m=c.state.msgs[c.state.msgs.length-1];console.log('mia manual: ',m.plan&&m.plan.status,'|',m.plan&&m.plan.warn,'|',m.plan&&m.plan.steps.map(s=>s.d).join(';'));
done();
