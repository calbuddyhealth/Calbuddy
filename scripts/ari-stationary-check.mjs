// Test-only clamp of translation, retaining muscle work and ordinary costs.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {canUseGait} from '../server/ari-shared-gait.js';
import {pathHarvest,selectPatch,settlePatch} from '../server/ari-profit.js';
const L=globalThis.AriLifeRuntime,O=globalThis.AriOrganogenesis;
const seed=JSON.parse(fs.readFileSync(process.argv[2])).live.state;
for(const version of [51,52]){
  let s=structuredClone(seed),food=0;
  const crawlTrial=(g,p,net,o,prepared)=>({movement:O.move(o,0,0),progress:0,thrust:0,attempted:0,motorCost:prepared.work});
  for(let i=0;i<4;i++){
    assert.ok(canUseGait(s));
    const prev=s;
    s=L.step(s,{improvements:{...L.developmentPolicy(s),sharedMotorProtection:true,crawlTrial,...(version===52?{pathHarvest,rankPatch:selectPatch}:{})}});
    if(version===52&&s.live.lastChoice!==4)settlePatch(prev,s);
    assert.equal(s.live.nav.distance,seed.live.nav.distance);
    food+=s.live.lastHarvest;
  }
  if(version===52)assert.equal(food,0);
  console.log({version,food,stockChange:s.energy+s.live.reserve-seed.energy-seed.live.reserve});
}
