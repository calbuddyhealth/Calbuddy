import test from 'node:test';
import assert from 'node:assert/strict';
import '../server/ari-shared-gait.js';
import {enableTank} from '../server/ari-live-body.js';
const pose=globalThis.AriMorphogenesis.tankPose;
const sample=(mode=2)=>enableTank({seed:123,tick:42,energy:.74,live:{fatigue:.1,comm:{},body:{
  org:{h:[0,0,0,.077]},digits:Array(18).fill(0),water:[.88,.72,.5,0,.1,mode,.76],face:[3,.5]
}}});
test('shared routes are deterministic, bounded and reversible at the glass',()=>{
  const s=sample(),before=structuredClone(s);
  assert.equal(enableTank(s),s);
  const track=Array.from({length:1200},(_,i)=>pose(s,i/10));
  for(const a of track)assert.ok(a.pose.every(v=>v>=0&&v<=1));
  for(const a of ['glide','swim','turn','pause'])assert.ok(track.some(t=>t.activity===a));
  assert.ok(track.some(t=>t.pose[0]<.15)&&track.some(t=>t.pose[0]>.85));
  assert.deepEqual(track[123],pose(s,12.3));
  assert.deepEqual(s,before);
});
test('bottom gait settles and low oxygen biases swimming toward the surface',()=>{
  const w=sample(1),s=sample();
  s.live.body.water[1]=.3;
  for(let t=14;t<60;t++){
    assert.equal(pose(w,t).pose[1],0);
    assert.equal(pose(s,t).pose[1],.97);
  }
});
test('inactive, isolated and blocked motors cannot propel the body',()=>{
  for(const block of [b=>b.isolation=7,b=>b.remaining=2,b=>b.water[6]=0,b=>b.org.h[3]=0]){
    const s=sample();block(s.live.body);
    assert.deepEqual(pose(s,300).pose,s.live.body.tank);
  }
  assert.equal(pose(sample(0),12).pose[1],0);
});
