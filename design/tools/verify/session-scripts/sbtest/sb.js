module.exports=(explore,{makeEvent})=>{
let v=explore('init',i=>{});console.log(v.selInfo,'|',v.lenWarn,'|',v.saveLbl,'|',v.lineCount,v.total,'|',v.scenes[0].status.map(x=>x.m+x.n+' '+x.tip).join(' ; '));
explore('none',i=>i.setState({sel:{},cur:null}));
v=explore('nonadj',i=>i.setState({sel:{s1:1,s3:1},cur:'s3'}));console.log('nonadj',v.noMerge,v.mergeWhy,'|',v.mergeTitle);
v=explore('adj',i=>i.setState({sel:{s2:1,s3:1},cur:'s3'}));console.log('adj',v.noMerge,v.mergeTitle);
v=explore('merged',i=>{i.setState({sel:{s2:1,s3:1},cur:'s3'});i.merge();});console.log('merged',v.count,v.scenes.map(s=>s.title+':'+s.dur).join(', '),v.toast);
v=explore('robo',i=>{i.setState({cur:'s5',sel:{s5:1}});const c=i.state.scenes.find(x=>x.id==='s5');i.tgChar(c,'Robo Guide');i.tgChar(i.state.scenes.find(x=>x.id==='s5'),'Mia');});console.log('robo',v.cur.castNote,'|',v.cur.rigLink,'|',v.scenes[4].figs.length,v.scenes[4].charsTxt);
v=explore('edits+undo',i=>{const c=()=>i.state.scenes.find(x=>x.id==='s3');i.renderVals().cur.setTitle({target:{value:'Arch'}});i.renderVals().cur.setTitle({target:{value:'Arch2'}});i.renderVals().cur.setPrompt({target:{value:'p'}});i.addLine(c());i.renderVals().cur.lines[2].setT({target:{value:'New line'}});i.renderVals().cur.lines[2].setWho({target:{value:'Sophea'}});});console.log('edits',v.undoCount,v.cur.title,v.cur.lines.map(l=>l.who+':'+l.t).join(' / '),v.scenes[2].status.map(x=>x.m).join(''),v.scenes[2].charsTxt);
v=explore('undo3',i=>{i.renderVals().cur.setTitle({target:{value:'Arch'}});i.renderVals().cur.setPrompt({target:{value:'p'}});i.del();i.undo();i.undo();});console.log('undo3',v.undoCount,v.scenes[2].title,v.scenes[2].prompt.slice(0,20),v.count);
v=explore('range',i=>{i.pick('s1');i.pick('s4',{shiftKey:true});});console.log('range',v.selInfo,v.noMerge);
v=explore('ctrlA',i=>{const r=i.renderVals();r.onKey(makeEvent({key:'a',ctrlKey:true}));});console.log('ctrlA',v.selInfo);
v=explore('esc',i=>{const r=i.renderVals();r.onKey(makeEvent({key:'Escape'}));});console.log('esc',v.selInfo,v.noCur);
v=explore('added',i=>{i.add();});console.log('added',v.count,v.scenes.map(s=>s.title).join(','),v.lenWarn);
v=explore('split',i=>{i.split();});console.log('split',v.scenes.map(s=>s.title+':'+s.dur+':'+s.nLines).join(', '));
explore('preview',i=>{i.renderVals().scenes[0].preview();});
explore('busy',i=>{i.regen('s3');});
explore('nolines',i=>{const c=i.state.scenes.find(x=>x.id==='s3');i.delLine(c,0);i.delLine(i.state.scenes.find(x=>x.id==='s3'),0);i.setState({objPick:'Recap card'});});
explore('list view',i=>i.setState({view:'list'}));
};
