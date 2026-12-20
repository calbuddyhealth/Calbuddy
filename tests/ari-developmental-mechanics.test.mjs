import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-lab-report.js";
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime;
const cues=[.9,.2,.1,.3];
test("access depends on actual position and size, preserving founder access while rewarding mature movement",()=>{
 const near={h:[6,0,0,0,0,0,0,0,0,0,1.2]},far={h:[-6,0,0,0,0,0,0,0,0,0,-1.2]};
 const foundingGap=O.habitat(near,0,1).access-O.habitat(far,0,1).access;
 const matureGap=O.habitat(near,0,200).access-O.habitat(far,0,200).access;
 assert.ok(matureGap>foundingGap*1.8);
 assert.equal(O.habitat(far,4,100).access,1);
 assert.ok(O.habitat(far,0,100).access>=.30);
 console.log("Mature near/far resource access",O.habitat(near,0,200).access,O.habitat(far,0,200).access);
});
function fixture(){
 const g=Array(441).fill(0),p=[],e=[];
 for(const [id,v,x,y,z] of [[220,39,0,0,0],[0,63,1,0,0],[1,63,2,0,0],[2,55,3,0,0],[3,31,2,1,0],[4,55,4,0,0]]){g[id]=v;p[id]=[x,y,z];}
 const net=M.graph(g,p),o=O.read(g);for(const i of net.ids){o.nut[i]=.95;o.exc[i]=.9;o.stiff[i]=g[i]>>3===6?.8:0;}
 return {g,p,e,net,o};
}
test("local geometry produces directional fibers and real stress-sensitive regulation, not a fixed skeleton map",()=>{
 const {g,p,net,o}=fixture(),line=O.principalFiber(g,p,net,0);
 assert.ok(Math.abs(line.axis[0])>.98&&line.coherence>.98);
 const rotated=p.map(([x,y,z])=>[y,x,z]),f=O.principalFiber(g,rotated,M.graph(g,rotated),0);
 assert.ok(Math.abs(f.axis[1])>.98);
 const stressed=p.map(([x,y,z])=>[x*.82,y,z]),other=M.graph(g,stressed);
 const a=O.developmentalStress(g,p,net,o,0),b=O.developmentalStress(g,stressed,other,o,0);
 assert.ok(b.load[0]>a.load[0]);
 const goal={progress:0};
 assert.ok(O.developmentalAffinity(g,other,o,b,0,6,goal,0)>O.developmentalAffinity(g,net,o,a,0,6,goal,0));
 assert.ok(Math.abs(a.drag.reduce((sum,v)=>sum+(v?.[0]||0),0))<1e-9);
 assert.ok(O.developmentalStress(g,p,net,o,4).drag.every(v=>v.every(w=>w===0)));
});
test("mineralized support and inherited motor regulation change actual work and displacement with cost",()=>{
 const {g,p,net,o}=fixture(),alleles=[];alleles[0]=8;alleles[1]=8;
 const neutral=O.prepare(g,p,net,o,.9,0,11,cues,0,1,null,[],true);
 const mutant=O.prepare(g,p,net,o,.9,0,11,cues,0,1,null,alleles,true);
 assert.ok(mutant.work>neutral.work);
 // Unsaturated actuation: compare two equally resource-limited bodies with
 // different mineral strength, rather than two outputs both at the thrust ceiling.
 const motion={drift:[0,0,0]};for(const i of net.ids){o.nut[i]=.20;o.exc[i]=.025;}
 const low=O.prepare(g,p,net,o,.9,0,11,cues,0,1,null,alleles,true),a=O.locomote(g,p,net,o,low,motion,0,0);
 const weak=O.read(g);weak.nut=o.nut;weak.exc=o.exc;
 const b=O.prepare(g,p,net,weak,.9,0,11,cues,0,1,null,alleles,true),less=O.locomote(g,p,net,weak,b,motion,0,0);
 assert.ok(a.thrust>less.thrust);assert.ok(a.progress>less.progress);
 const lost=O.prepare(g,p,net,o,.9,0,11,cues,7);assert.equal(O.locomote(g,p,net,o,lost,motion,0,7).movement[3],0);
 assert.ok(O.genetics.expression(4).mineralResponse>1&&O.genetics.expression(4).motorGain<1);
 assert.ok(O.genetics.expression(8).motorGain>1&&O.genetics.expression(8).motorCost>1);
 console.log("Anchored vs unmineralized thrust",a.thrust,less.thrust,"motor work",neutral.work,mutant.work);
});
test("actual account organism diverges under developmental feedback from identical founder and remains connected",()=>{
 let a=L.create("development-16",0),b=structuredClone(a);const initial=JSON.stringify(a);
 for(let i=0;i<110;i++){a=L.step(a);b=L.step(b,{developmental:false});}
 const f=B.inspect(a.live.body),h=B.inspect(b.live.body);
 assert.ok(f.architecture.support.cells>0&&f.architecture.muscle.cells>0);
 assert.notEqual(a.live.body.mech.p,b.live.body.mech.p);
 assert.ok(f.skeletalLinks>0&&f.contractileLinks>0);
 assert.ok(M.connected(B.geometry(a.live.body).net).size===f.n);
 assert.equal(f.n,1+a.live.body.births-a.live.body.losses);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(a)),"development-16",a.updatedAt),a);
 assert.equal(JSON.stringify(L.create("development-16",0)),initial);
 assert.deepEqual(L.step(a,{dormant:true}).live.body,a.live.body);
 const report=AriLabReport.liveReport(a,"local");assert.equal(report.modelRevision,16);assert.equal(report.developmentalMechanics.support.cells,f.counts[6]);
 console.log("Matched founder outcomes (feedback / control)",JSON.stringify({active:{cells:f.n,support:f.architecture.support,muscle:f.architecture.muscle,integrated:f.integratedMuscle,distance:f.distance,energy:a.energy},control:{cells:h.n,support:h.architecture.support,muscle:h.architecture.muscle,integrated:h.integratedMuscle,distance:h.distance,energy:b.energy}}));
});
