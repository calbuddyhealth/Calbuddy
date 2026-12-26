import test from 'node:test';
import assert from 'node:assert/strict';
import {canUseGait,preferStride,sharedStep} from '../server/ari-shared-gait.js';
import {runClockBatch,publicProjection} from '../server/ari-shared-life.js';
import '../js/ari-lab-report.js';
const L=globalThis.AriLifeRuntime;
test('guard the trained motor pathway',()=>{
  const s={energy:.7,live:{reserve:.1,fatigue:.1,nav:{n:[1]},body:{}}};
  assert.ok(canUseGait(s));
  for(const opts of [{dormant:true},{thinking:true},{improvements:{}}])assert.ok(!canUseGait(s,opts));
  for(const patch of [{reserve:.084},{fatigue:.36},{remaining:2},{body:{remaining:2}},{body:{isolation:1}},{nav:{n:[0]}}])
    assert.ok(!canUseGait({...s,live:{...s.live,...patch}}));
  assert.ok(!canUseGait({...s,energy:.6}));
});
test('require more progress with bounded travel and motor work',()=>{
  const a={movement:[0,0,0,.2],attempted:.22,motorCost:.01,progress:.1},b={...a,progress:.11};
  assert.ok(preferStride(a,b));
  for(const patch of [{progress:.1},{motorCost:.011},{movement:[NaN,0,0,.2]},{movement:[0,0,0,.19]},{attempted:.34}])
    assert.ok(!preferStride(a,{...b,...patch}));
});
test('preserve the existing lifetime across background, save and owner reload',()=>{
  const s=L.create('known',1000);
  const {state,steps}=runClockBatch(s,{owner:true,background:true,speed:100});
  assert.equal(steps,1);
  assert.equal(state.tick,s.tick+1);
  state.live.gait51.uses=7;
  const r=L.hydrate(JSON.parse(JSON.stringify(state)),'known',state.updatedAt);
  assert.equal(r.tick,state.tick);
  assert.equal(r.seed,s.seed);
  assert.equal(r.live.gait51.uses,7);
  const report=AriLabReport.liveReport(r,'fixture');
  assert.equal(report.releaseRevision,51);
  assert.equal(report.sharedGait.uses,7);
  assert.equal(publicProjection(r).live.gait51,undefined);
});
test('dormant physiology matches control',()=>{
  const s=L.create('known',1000),opts={dormant:true,now:2000};
  const next=sharedStep(structuredClone(s),opts);
  assert.equal(next.live.gait51.last,false);
  delete next.live.gait51;
  assert.deepEqual(next,L.step(s,opts));
});
