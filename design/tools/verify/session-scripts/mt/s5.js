const {mk,ev,ok,done}=require('./t.js');
let {c,flush}=mk();c.select('alex');console.log('lock before',c.L('alex').lock);c.onKey(ev({key:'L',code:'KeyL',shiftKey:true}));console.log('lock after',c.L('alex').lock,c.state.toast&&c.state.toast.m);
c.onKey(ev({key:']',code:'BracketRight'}));console.log('t after ] ',c.state.t, c.state.toast&&c.state.toast.m);
c.setState({t:31.2});c.onKey(ev({key:'g',code:'KeyG',ctrlKey:true}));console.log('group single:',c.state.toast&&c.state.toast.m);
c.onKey(ev({key:'z',code:'KeyZ',ctrlKey:true}));console.log('undo:',c.state.toast&&c.state.toast.m);
c.onKey(ev({key:'s',code:'KeyS',ctrlKey:true}));console.log('save:',c.state.saveSt,c.state.toast&&c.state.toast.m);
c.onKey(ev({key:'x',code:'KeyX',altKey:true}));console.log('alt+x:',c.state.toast&&c.state.toast.m);
c.onKey(ev({key:'i',code:'KeyI'}));c.setState({t:40});c.onKey(ev({key:'o',code:'KeyO'}));console.log('range',JSON.stringify(c.state.range));let v=c.renderVals();console.log(v.rangeLbl,JSON.stringify(v.rangeBox));
c.togglePlay();console.log('play from 40 in range -> t',c.state.t,c.state.playing);
