import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,X=O.locomotor,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const params={energy:.8,reserve:.25,metabolicActivity:1,ambient:.02,harvest:0,fatigue:.10,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5],noise=(i,j)=>AriLife.noise(123,i,j);
function fixture(){
 const g=Array(441).fill(0),p=[],e=[];
 for(const [i,k,x,y] of [[220,1,-1,0],[0,4,0,0],[1,4,0,.7],[2,7,.8,0],[3,7,.8,.7],[4,6,1.6,0],[5,3,1.6,.7],[6,5,-.8,.7],[7,7,-1.8,.7]]){g[i]=8*k+7;p[i]=[x,y,0];e[i]=.1;}
 const net=M.graph(g,p),o=O.read(g);for(const i of net.ids){o.nut[i]=.85;o.waste[i]=.08;o.exc[i]=.65;o.stiff[i]=.8;}
 return {g,p,e,net,o};
}
function cycle(f,prior,t,enabled=true,p=params,isolation=0,action=0){
 const {g,net,o}=f,prepared=O.prepare(g,f.p,net,o,p.energy,action,t,cues,isolation);
 const base=prepared.active.slice(),work=prepared.work,q=X.plan(g,f.p,net,o,prepared,p,action,prior,isolation,noise,t,enabled);
 const motion=M.relax(g,f.p,f.e,noise,cues,p.energy,false,prepared),after=M.graph(g,motion.p),locomotion=O.locomote(g,f.p,net,o,prepared,motion,action,isolation),flow=O.flow(g,after,o,p.energy,p,cues,'stable',isolation);
 X.learn(q,g,after,prepared,motion,locomotion,flow);
 return {q,base,work,prepared,motion,locomotion,raw:X.pack(g,q.state),flow};
}
test('local grip changes physical motion, progressively learns without adding muscle work',()=>{
 const f=fixture();let raw,delta=0,work=0,progress=0;for(let t=1;t<=18;t++){
  const on=cycle(f,raw,t),off=cycle(f,raw,t,false);raw=on.raw;
  assert.ok(on.q.active);assert.equal(on.prepared.work,off.prepared.work);
  assert.ok(on.prepared.active.reduce((s,v)=>s+(v||0)*.00035,0)<=on.base.reduce((s,v)=>s+(v||0)*.00035,0)+1e-10);
  assert.ok(on.q.grip.filter(Number.isFinite).length>=2);
  assert.ok(on.motion.contactContrast>=0&&on.motion.contactContrast<=1);
  assert.ok(M.connected(M.graph(f.g,on.motion.p)).size===M.ids(f.g).length);
  if(JSON.stringify(on.motion.p)!==JSON.stringify(off.motion.p)||on.locomotion.movement[3]!==off.locomotion.movement[3])delta++;
  work+=on.prepared.work;progress+=on.locomotion.progress-off.locomotion.progress;
 }
 const d=X.inspect(f.g,raw);assert.equal(d.activeCycles,18);assert.ok(d.competentCells>=2&&d.learningUpdates>18&&d.reallocatedMuscles>=2&&delta>0);
 assert.ok(d.allocatedWork<=d.originalWork);assert.ok(d.contactContrast>0);assert.deepEqual(X.pack(f.g,X.read(f.g,raw)),raw);
 assert.ok(raw.c.length===2*M.ids(f.g).filter(i=>[6,7].includes(f.g[i]>>3)).length);
 console.log('Locomotor fixture',JSON.stringify({delta,progress,work,d}));
});
test('local training is driven by substrate and internal physiology; costs and gate safeguards remain',()=>{
 const f=fixture(),a=cycle(f,undefined,1),different={...f,o:{...f.o,h:[7.9,7.9,...f.o.h.slice(2)]}},b=cycle(different,a.raw,2),c=cycle(f,a.raw,2);
 assert.notDeepEqual(b.q.grip,c.q.grip);assert.notEqual(X.inspect(f.g,b.raw).meanResistance,X.inspect(f.g,c.raw).meanResistance);
 assert.equal(cycle(f,a.raw,3,true,{...params,energy:.3}).q.active,false);
 assert.equal(cycle(f,a.raw,3,true,{...params,fatigue:.95}).q.active,false);
 assert.equal(cycle(f,a.raw,3,true,params,7).q.active,false);
 assert.equal(cycle(f,a.raw,3,true,params,7).locomotion.movement[3],0);
 assert.equal(cycle(f,a.raw,3,true,params,0,4).q.active,false);
 X.reset(c.q.state,4);assert.equal(c.q.state.level[4],0);assert.equal(c.q.state.value[4],32);
});
test('learned locomotion persists through body development, projection and dormant steps',()=>{
 const f=fixture(),b=B.hydrate({...B.seed(),births:M.ids(f.g).length-1,grid:O.legacy(f.g).map(x=>A[x]).join(''),mech:M.pack(f.g,f.p,f.e),org:O.pack(f.g,f.o),material:4});
 const seed=L.create('adaptive-locomotor',0),s={...seed,energy:.8,live:{...seed.live,body:b,reserve:.25}};
 const on=B.develop(s,params,cues,'stable',false,5,0),off=B.develop(s,params,cues,'stable',false,5,0,1,...Array(18).fill(true),false);
 assert.ok(on.body.loco);assert.equal(off.body.loco,undefined);assert.equal(B.inspect(on.body).work,B.inspect(off.body).work);
 assert.deepEqual(B.hydrate(on.body),on.body);
 const next={...s,live:{...s.live,body:on.body}};
 assert.deepEqual(publicProjection(next).live.body.loco,on.body.loco);assert.deepEqual(L.step(next,{dormant:true}).live.body,on.body);
 assert.equal(AriLabReport.liveReport(next,'fixture').advancedLocomotion.activeCycles,1);
 assert.ok(JSON.stringify(next).length<65536);
});
