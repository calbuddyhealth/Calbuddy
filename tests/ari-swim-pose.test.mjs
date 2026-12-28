import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const api={};
runInNewContext(readFileSync(new URL('../js/ari-home-view.min.js',import.meta.url),'utf8')
  .replace('root.AriUnifiedView=', 'root.feed=feeding;root.limb=limbPose;root.pose=waterPose;root.AriUnifiedView='),api);
test('saved jaw aperture cannot hold the mouth open between intakes',()=>{
  const face=Object.freeze([4,0,0,0,0,.8,.01]);
  assert.equal(api.feed([...face.slice(0,6),0],.17)[0],0);
  assert.ok(api.feed(face,.17)[0]>.8);
  assert.equal(api.feed(face,.45)[0],0);
  assert.ok(api.feed(face,.45)[1]>.9);
  for(const t of [-1,0,1,10,120])assert.deepEqual([...api.feed(face,t)],[0,0]);
});
test('independent wrists trail during a glide and steer on opposite turns',()=>{
  const w=[1,.7,.5,0,0,2,.02];
  const arm=i=>api.limb(w,i,1.2,.5);
  const slow=arm(1)[0];
  w.cruise=.8;
  assert.ok(arm(1)[0]>slow);
  assert.equal(new Set([0,1,2,3].map(i=>arm(i)[0])).size,4);
  w.turn=1;
  assert.ok(arm(3)[0]<arm(1)[0]);
  w.turn=-1;
  assert.ok(arm(1)[0]<arm(3)[0]);
});
test('rest permits a single foot adjustment without changing the stored pose',()=>{
  api.AriMorphogenesis={articulate(){}};
  const anchors=Array.from({length:21},(_,i)=>i);
  const water=Object.assign([1,.8,0,0,0,0,0],{screen:true,settle:true});
  const base=anchors.map(i=>Object.freeze([-i,0,0]));
  const rig={limbs:Array(4).fill({support:.5})};
  const feet=()=>api.pose(base,anchors,{anchors,water},0,rig).slice(10,14);
  const moving=feet();
  water.settle=false;
  const still=feet();
  assert.equal(moving.filter((v,i)=>v[2]-still[i][2]>.1).length,1);
});
test('the packaged viewer registers and removes attention listeners on the supplied surface',()=>{
  api.AriLife3D={initialCamera:()=>({})};
  const events=new Set();
  const surface={addEventListener:n=>events.add(n),removeEventListener:n=>events.delete(n)};
  const view=api.AriUnifiedView.liveSurface({},{surface});
  assert.ok(events.has('pointerdown')&&events.has('ari-attention'));
  view.dispose();
  assert.equal(events.size,0);
});
