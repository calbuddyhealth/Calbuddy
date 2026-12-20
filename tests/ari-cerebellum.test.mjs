import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,C=O.cerebellum,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const params={energy:.85,reserve:.25,metabolicActivity:1,ambient:.03,harvest:.04,fatigue:.1,cognitive:{work:0,gap:0,memory:0}},cues=[.85,.3,.3,.3];
function fixture(){
 const g=Array(441).fill(0),p=[],e=[];
 for(const [i,k,x,y] of [[220,1,-1,0],[0,4,0,0],[1,4,0,.7],[2,7,.8,0],[3,7,.8,.7],[4,6,1.6,0],[5,3,1.6,.7],[6,5,-.8,.7]]){g[i]=8*k+7;p[i]=[x,y,0];e[i]=.1;}
 const net=M.graph(g,p),o=O.read(g);for(const i of net.ids){o.nut[i]=.85;o.waste[i]=.08;o.exc[i]=.65;o.stiff[i]=.8;}
 const nav={attempt:.20,lastProgress:.02};let brain;
 for(let t=1;t<=8;t++){brain=O.cns.plan(g,net,o,params,0,brain,0);brain=O.cns.pack(g,brain.state);}
 const neural=O.cns.plan(g,net,o,params,0,brain,0);
 return {g,p,e,net,o,nav,brain,neural};
}
const simpleNoise=(i,j)=>j===711?.1:j===712?.99:.5;
function trial(f,raw,t=5,action=0,enabled=true,params0=params,noise=simpleNoise){
 const q=C.plan(f.g,f.net,f.o,params0,action,raw,f.neural,f.nav,0,noise,t,enabled),prepared=O.prepare(f.g,f.p,f.net,f.o,params0.energy,action,t,cues,0,1,null,null,true,f.neural,q.corrections);
 const motion=M.relax(f.g,f.p,f.e,()=>.5,cues,params0.energy,false,prepared),net=M.graph(f.g,motion.p);
 const movement=O.locomote(f.g,f.p,f.net,f.o,prepared,motion,action,0),flow=O.flow(f.g,net,f.o,params0.energy,params0,cues,'stable',0);
 C.learn(q,f.g,net,prepared,movement,flow);
 return {q,prepared,movement,raw:C.pack(f.g,q.state)};
}
test('locally acquired motor competence needs persistent strain, actual sensory clusters and integrated muscle paths',()=>{
 const f=fixture();assert.ok(f.neural.directives[0]?.[2]>.035);assert.equal(O.integration(f.g,f.net,f.o).integrated.length,2);
 let raw;for(let t=1;t<=8;t++){const a=trial(f,raw,t);if(t<4)assert.equal(a.q.controllers.length,0);raw=a.raw;}
 const d=C.inspect(f.g,raw);assert.equal(d.competentCells,2);assert.ok(d.activeCenters>0&&d.motorRecipients===2&&d.measuredCycles>0&&d.lifetimeUpdates>0);
 assert.ok(d.cost<=.0008);
 const noBrain=C.plan(f.g,f.net,f.o,params,0,raw,null,f.nav,0,simpleNoise,9);assert.equal(noBrain.cost,0);assert.equal(noBrain.controllers.length,0);
 assert.equal(C.plan(f.g,f.net,f.o,{...params,energy:.2},0,raw,f.neural,f.nav,0,simpleNoise,9).cost,0);
 assert.equal(trial(f,raw,9,4).q.controllers.length,0);assert.equal(trial(f,raw,9,4).movement.movement[3],0);
 console.log('Acquired motor centers',JSON.stringify(d));
});
test('sampled correction changes actual muscle work and measured movement, prediction error falls on repeated identical physical trials',()=>{
 const f=fixture();let raw;for(let t=1;t<=4;t++)raw=trial(f,raw,t).raw;
 const off=trial(f,raw,10,0,false),on=trial(f,raw,10,0,true);
 assert.notDeepEqual(on.prepared.active,off.prepared.active);assert.ok(on.prepared.work<=.004);assert.equal(off.q.cost,0);
 assert.ok(on.movement.attempted>0);assert.ok(on.movement.progress!==off.movement.progress||on.movement.motorCost!==off.movement.motorCost);
 const first=C.inspect(f.g,on.raw).predictionError;let r=on.raw;for(let t=0;t<10;t++)r=trial(f,r,10).raw;
 const last=C.inspect(f.g,r);assert.ok(last.predictionError<=first+1e-6,JSON.stringify({first,last}));
 assert.ok(last.learnedCorrections[4]>0&&last.lifetimeUpdates>C.inspect(f.g,raw).lifetimeUpdates);
 const exploit=C.plan(f.g,f.net,f.o,params,0,r,f.neural,f.nav,0,()=>.5,11);
 assert.ok(exploit.controllers.every(d=>d.choice===4),JSON.stringify(exploit.controllers));
 console.log('Matched real progress',off.movement.progress,on.movement.progress,'motor cost',off.movement.motorCost,on.movement.motorCost,'prediction error',first,last.predictionError);
});
test('learned body state persists and cognitive telemetry is bounded, public viewers share the actual morphology',()=>{
 const f=fixture();let c;for(let t=1;t<=7;t++)c=trial(f,c,t).raw;
 const {g,p,e,o}=f,b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,e),org:O.pack(g,o),material:4,cns:f.brain,cerebellum:c});
 const seed=L.create('motor-calibration',Date.now()),s={...seed,energy:.85,live:{...seed.live,body:b,reserve:.25}};
 const next=L.step(s);assert.deepEqual(B.hydrate(next.live.body),next.live.body);assert.deepEqual(publicProjection(next).live.body.cerebellum,next.live.body.cerebellum);
 assert.equal(P.observe(next).cerebellum.length,18);assert.equal(P.feedback(next).cerebellum.length,18);assert.ok(P.relevant('Do you have a cerebellum?'));
 assert.equal(P.normalizeFeedback({...P.feedback(next),cerebellum:['bad']}).cerebellum,undefined);assert.equal(AriLabReport.liveReport(next,'fixture').cerebellum.learnedCells,B.inspect(next.live.body).cerebellum.learnedCells);
 assert.deepEqual(L.step(next,{dormant:true}).live.body,next.live.body);assert.ok(Buffer.byteLength(JSON.stringify(next))<65536);
});
