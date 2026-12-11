const sec=id=>({sec:id});
module.exports={
 general:sec('general'),editor:sec('editor'),performance:sec('performance'),ai:sec('ai'),storage:sec('storage'),privacy:sec('privacy'),keys:sec('keys'),help:sec('help'),about:sec('about'),
 qTheme:{q:'theme'},qZoom:{q:'zoom'},qLic:{q:'license'},qCache:{q:'cache'},qNone:{q:'zzzz'},qVer:{q:'version'},qLip:{q:'lip'},qPlus:{q:'+'},qCtrl:{q:'ctrl'},qHelp:{q:'help'},
 art:{sec:'help',art:'voice'},artExport:{sec:'help',art:'export',hq:'transparent'},
 rec:{sec:'keys',rec:'zin'},conflict:{sec:'keys',rec:'zin',conflict:{id:'zin',combo:'S',other:'split',oname:'Split clip at playhead'}},
 changed:{sec:'keys',keys:{zin:'Ctrl++',zout:'',settings:'Ctrl+,'}},resetKeys:{sec:'keys',resetKeys:true,keys:{zin:'Ctrl++'}},
 clear:{sec:'storage',clearAsk:true},cleared:{sec:'storage',cacheGB:0},wipe:{sec:'privacy',confirm:'wipe'},
 light:i=>({v:Object.assign({},i.state.v,{theme:'Light',density:'Compact',lang:'Khmer',mode:'Hybrid',contrast:true})}),
 system:i=>({v:Object.assign({},i.state.v,{theme:'System'})}),
 toast:{toast:{m:'x',an:'Undo',act:()=>{}}}
};
