module.exports=(explore)=>{
let v=explore('init',i=>{});
console.log('cats',v.cats.map(c=>c.n+':'+c.k).join(' | '));
console.log('folders',v.folders.map(c=>c.n+':'+c.k).join(' | '));
console.log('tabs',v.tabs.map(t=>t.n+':'+t.k+':'+t.ti).join(' | '));
v=explore('imported',i=>i.importFiles([{name:'a.png',type:'image/png',size:2000},{name:'song.mp3',type:'audio/mpeg',size:3000000},{name:'x.ttf',type:'',size:1000},{name:'clip.mp4',type:'video/mp4',size:5e6},{name:'boom.wav',type:'audio/wav',size:4e5},{name:'doc.pdf',type:'application/pdf',size:10}]));
console.log('toast',v.toast);console.log(v.items.slice(0,6).map(x=>x.n+' | '+x.m+' | badge '+x.badge).join('\n'));console.log('cur meta',JSON.stringify(v.cur.meta),v.cur.links.map(l=>l.n));
v=explore('tpl',i=>{i.goTab('templates');i.setState({sel:'t6'});});
console.log(v.items.map(x=>x.n+' '+x.tpl.ar+' w'+x.tpl.w+' h'+x.tpl.h).join(' | '));console.log('cats',v.cats.map(c=>c.n+':'+c.k).join(' | '));console.log(v.cur.hint, v.cur.links[0].n);
v=explore('mot',i=>{i.goTab('motion');i.setState({sel:'m9',mcBy:{m9:{path:'Arc',loops:3,dir:'Left',speed:2}}});});
console.log(JSON.stringify(v.cur.mfig),v.mc.pathInfo,v.mc.cycle,v.items[0].fig.anim);
v=explore('eff',i=>{i.goTab('effects');i.setState({sel:'e19'});});
console.log(JSON.stringify(v.cur.trx),v.cur.links[0].n,v.cur.meta.map(m=>m.k+'='+m.v).join(';'));
v=explore('robo',i=>i.setState({sel:'a8'}));console.log(v.cur.warn,'|',v.cur.links.map(l=>l.n+'/'+l.cls),v.cur.btns.map(b=>b.n+'/'+b.cls+'/'+b.c));
};
