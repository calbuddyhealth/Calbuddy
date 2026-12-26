// Module worker. Both arms use the same shared clock step, no API or account access.
import {sharedStep} from '../server/ari-shared-gait.js';
import './ari-anatomy.js';
import './ari-cell-body.js';
const A=globalThis.AriAnatomy,B=globalThis.AriMorphogenesis;
let arms,seed,t=0;
self.onmessage=({data})=>{
  try{
    if(!arms){
      seed=data.state;
      arms=[structuredClone(seed),AriCellBody.develop(seed)].map(state=>({state,history:{cost:0,harvest:0,gaps:0}}));
    }else{
      if(t>=12)return;
      for(const arm of arms){
        arm.state=sharedStep(arm.state);
        A.record(arm.history,arm.state);
      }
      t++;
    }
    const rows=arms.map(({state,history})=>({...A.summary(seed,state,history),fatigue:state.live.fatigue}));
    const s=arms[1].state;
    self.postMessage({t,rows,body:s.live.body,work:B.inspect(s.live.body).work});
  }catch(e){self.postMessage({error:e.message});}
};
