import {enableFace} from '../server/ari-live-body.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const original=enableFace(JSON.parse(fs.readFileSync(process.argv[2])).live.state),L=AriLifeRuntime;

let changes=0,seen=0;
for(let i=1;i<=128;i++){
  const s=structuredClone(original);
  const theta=2*Math.PI*(i%32)/32,radius=[0,2,4,6][Math.floor((i-1)/32)];
  s.live.body.org.h[0]=radius*Math.cos(theta);s.live.body.org.h[1]=radius*Math.sin(theta);
  const blind={...s,live:{...s.live,body:{...s.live.body,face:null}}};
  const t=s.tick+i,env=['stable','shift','scarcity'][i%3];
  const off=L.senses(blind,t,env,true,true),on=L.senses(s,t,env,true,true);
  // Same jaw and body in both action evaluations. Only vary sensory inputs.
  const choose=x=>L.act(s,x,env,false,t,1).action;
  if(on.cues.some((x,k)=>x!==off.cues[k]))seen++;
  if(choose(on)!==choose(off))changes++;
}
console.log({seen,changes});
assert.ok(seen);
