import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,R=O.rhythm,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const params={energy:.8,reserve:.25,metabolicActivity:1,ambient:.02,harvest:0,fatigue:.10,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5];
function fixture(){
 const g=Array(441).fill(0),p=[],e=[];
 for(const [i,k,x,y] of [[220,1,-1,0],[0,4,0,0],[1,4,0,.7],[2,7,.8,0],[3,7,.8,.7],[4,6,1.6,0],[5,3,1.6,.7],[6,5,-.8,.7]]){g[i]=8*k+7;p[i]=[x,y,0];e[i]=.1;}
 const net=M.graph(g,p),o=O.read(g);for(const i of net.ids){o.nut[i]=.85;o.waste[i]=.08;o.exc[i]=.65;o.stiff[i]=.8;}
 return {g,p,e,net,o};
}
const noise=(i,j)=>AriLife.noise(123,i,j);
function cycle(f,raw,t,action=4,enabled=true,p=params,env='stable',thinking=false){
 const q=R.plan(f.g,f.p,f.net,f.o,p,env,thinking,action,raw,0,noise,t,enabled),
 prepared=O.prepare(f.g,f.p,f.net,f.o,p.energy,action,t,cues,0,1,null,null,true,null,null,q);
 const motion=M.relax(f.g,f.p,f.e,noise,cues,p.energy,false,prepared),net=M.graph(f.g,motion.p),
 locomotion=O.locomote(f.g,f.p,f.net,f.o,prepared,motion,action,0),flow=O.flow(f.g,net,f.o,p.energy,p,cues,env,0);
 R.learn(q,f.g,net,prepared,motion,locomotion,flow);
 return {q,prepared,motion,locomotion,raw:R.pack(f.g,q.state)};
}
test('endogenous rhythms develop from persistent local strain and real motor paths, then move without a resource goal',()=>{
 const f=fixture();assert.equal(O.integration(f.g,f.net,f.o).integrated.length,2);
 let raw,attempts=0,real=0,last,phases=[];
 for(let i=1;i<=18;i++){const a=cycle(f,raw,i);raw=a.raw;if(i<3)assert.equal(a.q.active,false);if(a.q.spontaneous){attempts++;assert.equal(a.locomotion.progress,0);assert.ok(a.prepared.work>0&&a.prepared.work<=.0012);assert.ok(a.locomotion.movement[3]<=.08);assert.ok(a.q.cost<=.0006);if(a.motion.movement>.001||a.locomotion.movement[3]>.0005)real++;last=a;phases.push(a.q.state.phase[0]);}}
 const d=R.inspect(f.g,raw);assert.ok(d.competentCells===2&&attempts>1&&real>0&&d.spontaneousCycles===real);assert.ok(d.learningUpdates>0&&new Set(phases).size>1&&d.distinctRates>1);
 const off=cycle(f,raw,19,4,false);assert.equal(off.prepared.work,0);assert.equal(off.locomotion.movement[3],0);assert.notDeepEqual(last.prepared.active,off.prepared.active);
 for(const [p,env,thinking] of [[{...params,energy:.3},'stable',false],[{...params,fatigue:.8},'stable',false],[{...params,neuralGoal:2},'stable',false],[params,'scarcity',false],[params,'stable',true]])assert.equal(cycle(f,raw,19,4,true,p,env,thinking).q.active,false);
 assert.equal(R.plan(f.g,f.p,f.net,f.o,params,'stable',false,4,raw,7,noise,19).active,false);
 console.log('Autonomous motor practice',JSON.stringify({attempts,real,phaseCount:new Set(phases).size,stats:d}));
});
test('local feedback samples actual frequency changes; real habitat resistance affects mechanics, no movement with motor work removed',()=>{
 const f=fixture();let raw;for(let i=1;i<=14;i++)raw=cycle(f,raw,i,0).raw;
 const state=R.read(f.g,raw),d=R.inspect(f.g,raw);assert.ok(d.learningUpdates>0&&state.rate[0]>0&&d.rateUpdates>0);
 const a=cycle(f,raw,15,0),changed={...f,o:{...f.o,h:[7.9,7.9,...f.o.h.slice(2)]}},b=cycle(changed,raw,15,0);
 assert.notEqual(O.rhythm.medium(f.o,f.p[0]),O.rhythm.medium(changed.o,f.p[0]));assert.notDeepEqual(a.prepared.environmentDrag,b.prepared.environmentDrag);
 const blocked=O.locomote(f.g,f.p,f.net,f.o,{...a.prepared,work:0,spontaneous:true,active:[]},a.motion,4,0);assert.equal(blocked.movement[3],0);
 assert.ok(a.prepared.work<=.004);
});
test('real body can initiate a non-foraging developmental movement and preserve shared state without dormant motion',()=>{
 const f=fixture();let raw;for(let i=1;i<=8;i++)raw=cycle(f,raw,i,0).raw;
 const cb=R.read(f.g,raw);cb.t[12]=.95;cb.t[13]=0;raw=R.pack(f.g,cb);
 const b=B.hydrate({...B.seed(),births:M.ids(f.g).length-1,grid:O.legacy(f.g).map(x=>A[x]).join(''),mech:M.pack(f.g,f.p,f.e),org:O.pack(f.g,f.o),material:4,rhythm:raw});
 const seed=L.create('spontaneous-practice',Date.now()),s={...seed,energy:.8,live:{...seed.live,body:b,reserve:.25}};
 const on=B.develop(s,params,cues,'stable',false,5,4),off=B.develop(s,params,cues,'stable',false,5,4,1,...Array(16).fill(true),false);
 assert.equal(on.locomotion.spontaneous,true);assert.equal(on.locomotion.progress,0);assert.equal(off.locomotion.movement[3],0);
 assert.ok(B.inspect(on.body).rhythm.mode===2);assert.ok(on.cost>=on.locomotion.motorCost);
 const next={...s,live:{...s.live,body:on.body}};
 assert.deepEqual(B.hydrate(on.body),on.body);assert.deepEqual(publicProjection(next).live.body.rhythm,on.body.rhythm);
 assert.equal(P.observe(next).rhythm.length,9);assert.equal(P.feedback(next).rhythm.length,15);assert.ok(P.relevant('Do you have spontaneous movement?'));
 assert.equal(P.normalizeFeedback({...P.feedback(next),rhythm:['invalid']}).rhythm,undefined);
 assert.equal(AriLabReport.liveReport(next,'fixture').rhythm.mode,2);assert.deepEqual(L.step(next,{dormant:true}).live.body,next.live.body);
 assert.ok(Buffer.byteLength(JSON.stringify(next))<65536);
});
