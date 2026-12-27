import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import {enableFace} from '../server/ari-live-body.js';
import {publicProjection} from '../server/ari-shared-life.js';
const L=AriLifeRuntime,B=AriMorphogenesis,O=AriOrganogenesis,M=AriMechanogenesis;
function make(){
  const s=L.create('feeding',100),b=s.live.body,g=B.decode(b);
  g[221]=60;g[222]=g[223]=36;
  const p=[];p[220]=[0,0,0];p[221]=[1,0,0];p[222]=[0,-1,0];p[223]=[0,1,0];
  b.grid=O.legacy(g).map(v=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[v]).join('');
  const o=O.read(g);for(const i of M.ids(g))o.nut[i]=.9;
  b.org=O.pack(g,o);b.mech=M.pack(g,p,[]);
  Object.assign(b,{unified:2,axolotl:57,skinRelease:55,anchors:[220,221,222,223,...Array(17).fill(-1)]});
  return enableFace(s);
}
function swimmer(){
 const s=make(),b=s.live.body;
 s.energy=.78;s.live.fatigue=0;
 Object.assign(b,{water:[.9,.7,.4,0,0,2,.84,0,0,0],tank:[.5,.4,.5,0,0]});
 b.org.h[3]=.08;
 return s;
}
test('public and server routes agree across all four seasonal targets',()=>{
 for(let i=0;i<4;i++){
  const s=swimmer();s.seed=124+i;
  const view=publicProjection(s),q=B.feedingZones(s)[i];
  const end=B.tankPose(s,8);
  assert.deepEqual(end,B.tankPose(view,8));
  assert.ok(B.inReach(end.pose,q));
  assert.equal(end.activity,'feed-ready');
  assert.ok(!B.inReach([q.x,q.y,q.z,1-q.facing],q));
  assert.ok(!B.inReach([q.x,q.y,q.z<.5?1:0,q.facing],q));
  s.live.body.water[1]=.3;
  assert.equal(B.tankPose(s,20).pose[1],.97);
 }
});
test('matched cycles need contact for harvest, ingestion and depletion',()=>{
 for(let i=0;i<4;i++){
  const s=swimmer();s.seed=124+i;
  const blocked=structuredClone(s);
  blocked.live.body.water[6]=0;
  const near=sharedStep(s,{now:8100}),far=sharedStep(blocked,{now:8100});
  assert.equal(near.live.lastChoice,i);assert.equal(far.live.lastChoice,i);
  assert.ok(near.live.lastHarvest>0&&near.live.body.face[6]>0);
  assert.equal(far.live.lastHarvest,0);assert.equal(far.live.body.face[6],0);
  assert.ok(L.ecology(near).patches[i].available<L.ecology(far).patches[i].available);
  assert.ok(near.energy+near.live.reserve>far.energy+far.live.reserve);
 }
});
test('short batch and depleted sector do not create a meal',()=>{
 const s=swimmer();s.seed=124;
 s.live.eco='A___';
 const q=B.feedingZones(s)[0];assert.equal(q.stock,0);
 assert.ok(!B.inReach(B.tankPose(s,8).pose,q));
 const n=sharedStep(s,{now:101});
 assert.deepEqual(n.live.body.tank,B.tankPose(s,4).pose);
 assert.equal(n.live.lastHarvest,0);
});
