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

test('protected contact solver retains each established contact and depth within one lattice unit, and uses only existing motor budget',()=>{
 const f=fixture(),{g,o}=f,mode="adaptive",p={...params,embodiedLocomotion:mode};
 f.p=f.p.map(v=>[M.quant(v[0]),M.quant(v[1]),M.quantZ(v[2])]);const net=M.graph(g,f.p);
 const prepared=O.prepare(g,f.p,net,o,p.energy,0,5,cues,0),base=prepared.work;
 const q=X.plan(g,f.p,net,o,prepared,p,0,undefined,0,noise,5,true);
 assert.equal(q.active,true);prepared.embodiedLocomotion=mode;
 const m=M.relax(g,f.p,f.e,noise,cues,p.energy,false,prepared,true,net),after=M.graph(g,m.p);
 assert.equal(m.localConstraint,true);assert.equal(M.connected(after).size,net.ids.length);
 for(const i of net.ids){
  for(const j of net.adj[i])assert.ok(after.adj[i].includes(j),"existing contact must remain");
  // Rigid recentering is permitted; internal pair-depth differences remain.
  assert.equal(m.p[i][2]-m.p[220][2],f.p[i][2]-f.p[220][2]);
 }
 assert.equal(prepared.work,base);
 assert.ok(prepared.active.reduce((a,v)=>a+(v||0)*.00035,0)<=base+.0001);
 assert.ok(m.localMotion.every(x=>x<=Math.SQRT2/64+1e-9));
 const contact={...prepared,embodiedLocomotion:"contact"};
 const noDrift=O.locomote(g,f.p,net,o,contact,{drift:[0,0,0],contactContrast:1,contactReaction:[1,0,0]},0,0);
 assert.equal(noDrift.movement[3],0);assert.equal(noDrift.thrust,0);
 const physical=O.locomote(g,f.p,net,o,contact,{drift:[.01,0,0],contactContrast:1,contactReaction:[1,0,0]},0,0);
 assert.ok(physical.movement[3]>0);assert.equal(physical.thrust,0);
 const unpowered=O.locomote(g,f.p,net,o,{...contact,work:0},{drift:[.01,0,0]},0,0);
 assert.equal(unpowered.movement[3],0);
});

test('practice preserves the original successful physical solver and never credits transient motion as travel',()=>{
 const f=fixture(),{g,net,o}=f,base=O.prepare(g,f.p,net,o,params.energy,0,5,cues,0);
 X.plan(g,f.p,net,o,base,params,0,undefined,0,noise,5,true);
 const before=M.relax(g,f.p,f.e,noise,cues,params.energy,false,base,true,net);
 const practice=M.relax(g,f.p,f.e,noise,cues,params.energy,false,{...base,embodiedLocomotion:"practice"},true,net);
 assert.deepEqual(before.p,practice.p);assert.deepEqual(before.drift,practice.drift);assert.equal(before.movement,practice.movement);
 const a=O.locomote(g,f.p,net,o,base,before,0,0),b=O.locomote(g,f.p,net,o,{...base,embodiedLocomotion:"practice"},practice,0,0);
 assert.deepEqual(a.movement,b.movement);assert.equal(a.motorCost,b.motorCost);
 const s=L.create("release37-young",0);assert.equal(L.developmentPolicy(s).embodiedLocomotion,undefined);
 assert.deepEqual(L.step(s),L.step(s,{improvements:L.release36Policy(s)}));
 for(const env of ["scarcity","shift"]){const x=L.challenge(s,env,s.updatedAt);assert.deepEqual(L.step(x),L.step(x,{improvements:L.release36Policy(x)}));}
});

test('environmental contact is local, bounded, and distinguishes support from free fluid',()=>{
 const f=fixture(),o=f.o;o.h[0]=0;o.h[1]=0;o.h[10]=O.substrateHeight(0,0);
 const near=O.environmentContact(o,[0,0,0],1,.8,.9,.3),interior=O.environmentContact(o,[0,0,0],0,.8,.9,.3);
 o.h[10]=3;const far=O.environmentContact(o,[0,0,0],1,.8,.9,.3),released=O.environmentContact(o,[0,0,0],1,.8,.05,.3);
 assert.ok(near.support>far.support&&near.traction>far.traction&&near.mobility<far.mobility);
 assert.equal(interior.traction,0);assert.ok(released.mobility>far.mobility);
 for(const q of [near,far,interior,released])for(const v of Object.values(q))assert.ok(v>=0&&v<=1);
});
test('environmental learning keeps motor work and state compatible; reaction-only never substitutes directed thrust',()=>{
 const f=fixture(),old=cycle(f,undefined,5,true),on=cycle(f,undefined,5,true,{...params,environmentPhysics:"guarded"});
 assert.equal(on.prepared.work,old.prepared.work);assert.ok(on.q.active);assert.ok(on.raw.e);
 assert.deepEqual(X.pack(f.g,X.read(f.g,on.raw)),on.raw);
 assert.ok(M.connected(M.graph(f.g,on.motion.p)).size===f.net.ids.length);
 const uniform={...on.prepared,externalMobility:f.net.ids.reduce((a,i)=>(a[i]=.5,a),[])};
 const m=M.relax(f.g,f.p,f.e,noise,cues,params.energy,false,uniform,true,f.net);
 assert.ok(m.externalReaction.every(v=>Math.abs(v)<1e-12));
 const r={...on.prepared,environmentPhysics:"reaction"},no=O.locomote(f.g,f.p,f.net,f.o,r,{drift:[0,0,0],externalReaction:[0,0,0]},0,0);
 assert.equal(no.movement[3],0);assert.equal(no.thrust,0);
 const missing=O.locomote(f.g,f.p,f.net,f.o,{...r,externalMobility:undefined},{drift:[.4,0,0]},0,0);
 assert.equal(missing.movement[3],0);
 const practice=O.locomote(f.g,f.p,f.net,f.o,r,{drift:[0,0,0],externalReaction:[-1,0,0],practiceDeformation:1},0,0);
 assert.equal(practice.movement[3],0);
 const live=L.create("r38-fixture",0);assert.deepEqual(L.developmentPolicy(live),L.release37Policy(live));
});

test('selection pressure is spatial, bounded, and immature organisms retain the diffuse resource envelope',()=>{
 const f=fixture(),o=f.o,near=O.patchPositions[0];o.h[0]=near[0];o.h[1]=near[1];o.h[10]=near[2];
 const at=O.habitat(o,0,905,true),baseAt=O.habitat(o,0,905);
 assert.equal(at.access,baseAt.access);
 o.h[0]=-near[0];const far=O.habitat(o,0,905,true),baseFar=O.habitat(o,0,905);
 assert.ok(far.access<baseFar.access&&far.access>0);assert.equal(O.habitat(o,0,1,true).access,O.habitat(o,0,1).access);
 const sampleA=O.environmentContact(o,[0,0,0],1,.8,.8,.3,true),sampleB=O.environmentContact(o,[12,5,0],1,.8,.8,.3,true);
 assert.notEqual(sampleA.texture,sampleB.texture);assert.ok(sampleA.mobility>=0&&sampleA.mobility<=1);
});
test('environment selection archive samples context without increasing motor work; practice cannot earn harvest or travel credit',()=>{
 const f=fixture(),old=cycle(f,undefined,5,true,{...params,environmentPhysics:"guarded"}),
 p={...params,environmentPhysics:"guarded",selectionMask:15,selectionMode:"guarded",harvest:.025,captureRate:.04},
 on=cycle(f,undefined,5,true,p);
 assert.ok(on.q.active);assert.equal(on.prepared.work,old.prepared.work);assert.deepEqual(on.motion.p,old.motion.p);
 assert.ok(on.raw.s);assert.deepEqual(X.pack(f.g,X.read(f.g,on.raw)),on.raw);
 const state=X.inspect(f.g,on.raw).selection;
 assert.equal(state.cycles,1);assert.equal(state.contextValues.length,12);assert.equal(state.lastActualHarvest,.025);
 const work=on.q;
 X.learn(work,f.g,f.net,on.prepared,{...on.motion,practiceDeformation:1}, {...on.locomotion,external:{physicalAccepted:true,alignment:1},movement:[1,0,1,.1,0]},on.flow);
 const next=X.inspect(f.g,X.pack(f.g,work.state)).selection;
 assert.equal(next.physicalTransitions,state.physicalTransitions);assert.equal(next.lastPotentialGain,0);
 // Learned external phase preferences are isolated from old grip learning.
 const prior={...on.raw,s:on.raw.s.map((v,i)=>i>=9?(i%4===0?255:0):v)},trained=cycle(f,prior,6,true,p);
 assert.ok(trained.q.selection.pattern.some(Number.isInteger));assert.equal(trained.prepared.work,on.prepared.work);
 const live=L.create("r39-guard",0);assert.deepEqual(L.developmentPolicy(live),L.release38Policy(live));
});

test('sub-lattice carry can preserve a tiny powered movement without breaking any existing contact',()=>{
 const p=[[0,0,0],[.875,0,0]],list=[0,1],links=[[1],[0]],grip=[.5],raw=[[.006,0]],trial=[[M.quant(.006),0,0],p[1]];
 const bio={mode:"research",mask:4,residual:[],flex:[]};
 const first=M.protectedLocalMotion(list,p,trial,links,p,grip,0,bio,raw);
 assert.deepEqual(first.p,p);assert.ok(first.biomechanics.residual[0][0]>0);
 const second=M.protectedLocalMotion(list,p,trial,links,p,grip,0,{...bio,residual:first.biomechanics.residual},raw);
 assert.equal(second.p[0][0],1/64);assert.ok(second.biomechanics.carryApplications>0);
 assert.ok(M.dist(second.p[0],second.p[1])<=M.CONTACT);assert.equal(second.p[0][2],0);
 const reverse=M.protectedLocalMotion(list,p,[[0,0,0],p[1]],links,p,grip,0,{...bio,residual:first.biomechanics.residual},[[-.006,0]]);
 assert.equal(reverse.biomechanics.carryApplications,0);assert.deepEqual(reverse.p,p);
});
test('local compliance widens the bounded proposal without severing contacts or changing depth',()=>{
 const p=[[0,0,0],[.875,0,0]],list=[0,1],links=[[1],[0]],target=[[-.0625,0,0],p[1]],grip=[.5];
 const rigid=M.protectedLocalMotion(list,p,target,links,p,grip,0),flex=M.protectedLocalMotion(list,p,target,links,p,grip,0,{mode:"research",mask:2,flex:[.9]});
 assert.equal(rigid.p[0][0],-1/64);assert.equal(flex.p[0][0],-2/64);
 assert.equal(flex.biomechanics.flexibleCells,1);assert.ok(M.dist(flex.p[0],flex.p[1])<=M.CONTACT);
 assert.equal(flex.p[0][2],p[0][2]);
});
test('biomechanical observation preserves existing motor charges and compact state; research preserves work ceiling',()=>{
 const f=fixture(),base={...params,environmentPhysics:"guarded",selectionMask:15,selectionMode:"guarded"},
 old=cycle(f,undefined,5,true,base),on=cycle(f,undefined,5,true,{...base,biomechMask:15,biomechMode:"guarded"});
 assert.deepEqual(on.motion.p,old.motion.p);assert.equal(on.prepared.work,old.prepared.work);assert.ok(on.raw.b&&on.raw.r);
 assert.deepEqual(X.pack(f.g,X.read(f.g,on.raw)),on.raw);
 const candidate=cycle(f,on.raw,6,true,{...base,biomechMask:15,biomechMode:"research"});
 assert.equal(candidate.prepared.work,cycle(f,on.raw,6,true,base).prepared.work);
 assert.ok(candidate.prepared.active.reduce((a,v)=>a+(v||0)*.00035,0)<=candidate.prepared.work+.0001);
 assert.ok(X.inspect(f.g,candidate.raw).biomechanics.coordinatedGroups>0);
 const s=L.create("r40-guard",0);assert.deepEqual(L.developmentPolicy(s),L.release39Policy(s));
});

test('guarded rehearsal can retain a rejected sub-lattice proposal without changing baseline positions or learning inputs',()=>{
 const p=[[0,0,0],[.875,0,0]],list=[0,1],links=[[1],[0]],grip=[.5],raw=[[.006,0]],trial=[[0,0,0],p[1]];
 const base=M.protectedLocalMotion(list,p,trial,links,p,grip,0,undefined,raw);
 const guarded=M.protectedLocalMotion(list,p,trial,links,p,grip,0,{mode:"guarded",mask:15,residual:[[3,0]],flex:[.9],shadowScale:[1]},raw);
 assert.deepEqual(guarded.p,base.p);assert.deepEqual(guarded.byCell,base.byCell);
 assert.ok(guarded.biomechanics.shadowProposals>0);assert.ok(guarded.biomechanics.shadowAccepted>0);
 assert.ok(guarded.biomechanics.carryApplications>0);
});
