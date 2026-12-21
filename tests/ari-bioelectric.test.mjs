import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,C=O.cns,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const p={energy:.85,reserve:.27,metabolicActivity:1,ambient:.03,harvest:.05,fatigue:.1,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5];
function fixture(){
 const g=Array(441).fill(0),pos=[],e=[];
 // Source at 0 next to underfed repair tissue. Contact path 0 -> 1 -> 2,
 // then distal transport; separate sensory cell has no possible local path.
 for(const [i,k,x,y] of [[220,1,0,-1],[0,4,0,0],[1,4,1,0],[2,4,2,0],[3,5,0,1],[4,3,2,1],[5,7,2,-1],[6,6,3,-1],[7,4,12,12]]){g[i]=8*k+7;pos[i]=[x,y,0];e[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g);for(const i of net.ids){o.nut[i]=.86;o.waste[i]=.055;o.exc[i]=.65;o.stiff[i]=.7;}
 o.nut[3]=.18;o.nut[4]=.61;
 const state=C.read(g);for(const i of [0,1,2,7])state.level[i]=12;
 return {g,pos,e,net,o,raw:C.pack(g,state)};
}
const plan=(f,raw=f.raw,params=p,enabled=true,isolation=0)=>C.plan(f.g,f.net,f.o,params,4,raw,isolation,enabled);
test('need-generated spikes route only through physical contacts, cannot bypass energy or isolation, and share unchanged neural cost',()=>{
 const f=fixture(),on=plan(f),off=plan(f,f.raw,p,false),bio=on.bio.state.t;
 console.log('initial bioelectric events',bio);
 assert.equal(on.cost,off.cost);assert.ok(bio[0]>0&&bio[0]<=64);assert.ok(bio[1]>0&&bio[2]>0);assert.ok(bio[6]<=256);assert.equal(on.directives[7],undefined);
 assert.ok(on.directives[3][0]>off.directives[3][0]);assert.ok(bio[12]<=on.cost);
 assert.equal(plan(f,f.raw,{...p,energy:.12}).bio,undefined);
 assert.equal(plan(f,f.raw,p,true,4).bio,undefined);
 const packed=C.pack(f.g,on.state),again=plan(f,packed);
 assert.ok(again.bio.state.t[4]>0);assert.ok(!again.bio.fired.has(0));
 assert.deepEqual(C.pack(f.g,C.read(f.g,packed)),packed);
 // No demand means no fabricated impulses even when competent.
 const calm=fixture();for(const i of calm.net.ids){calm.o.nut[i]=.9;calm.o.waste[i]=.055;}
 assert.equal(plan(calm).bio,undefined);
});
test('actual local stock relief rewards adaptation; learned insulation lowers measured propagation delay',()=>{
 const f=fixture();let raw=f.raw,initial,final,adaptations=0;let firstDirectives;
 for(let t=0;t<18;t++){
   const q=plan(f,raw),policy=O.cellMind.plan(f.g,f.net,f.o,null,()=>.8,p.energy,true,null,q);
   const after=O.flow(f.g,f.net,f.o,p.energy,p,cues,'stable',0,policy.actions);
   assert.ok(after.nut[3]>f.o.nut[3]);
   C.learn(f.g,f.net,q,policy,after,null);raw=C.pack(f.g,q.state);
   const d=C.inspect(f.g,raw).bioelectric;
   if(d.endpointDeliveries){if(initial===undefined){initial=d.meanDelaySlots;firstDirectives=q.directives[3][0];}final=d.meanDelaySlots;}
   adaptations=d.adaptations;
 }
 const learned=C.inspect(f.g,raw).bioelectric;
 console.log('bioelectric learning',learned,{initial,final,firstDirectives});
 assert.ok(adaptations>0&&learned.insulatedCells>0&&learned.adaptedThresholds>0);
 assert.ok(initial>final,'the modeled conduction delay must actually decline');
 const read=C.read(f.g,raw);C.reset(read,0);assert.equal(read.bio.voltage[0],0);assert.equal(read.bio.conf[0],16);
});
test('integrates with real shared body dynamics, persists only compact state and reports actual measurements',()=>{
 const f=fixture();f.g[7]=0;const body=B.hydrate({...B.seed(),births:7,grid:O.legacy(f.g).map(x=>A[x]).join(''),mech:M.pack(f.g,f.pos,f.e),org:O.pack(f.g,f.o),material:4,cns:C.pack(f.g,C.read(f.g))});
 const g=B.geometry(body).g,brain=C.read(g);for(const i of [0,1,2])brain.level[i]=12;
 const seed=L.create('bioelectric-fixture',0),s={...seed,energy:.85,live:{...seed.live,body:{...body,cns:C.pack(g,brain)},reserve:.27}};
 const f1=B.develop(s,p,cues,'stable',false,1,4),old=B.develop(s,p,cues,'stable',false,1,4,1,...Array(17).fill(true),false);
 assert.ok(f1.body.cns.bio);assert.ok(!old.body.cns.bio);
 const b=B.inspect(f1.body),oldB=B.inspect(old.body);
 assert.equal(b.cns.cost,oldB.cns.cost);assert.ok(b.cns.bioelectric.spikes>0);
 assert.deepEqual(B.hydrate(f1.body),f1.body);
 const full={...s,live:{...s.live,body:f1.body}};
 assert.deepEqual(publicProjection(full).live.body.cns.bio,f1.body.cns.bio);
 assert.equal(AriLabReport.liveReport(full,'fixture').releaseRevision,40);
 assert.equal(AriLabReport.liveReport(full,'fixture').bioelectric.spikes,b.cns.bioelectric.spikes);
 assert.deepEqual(L.step(full,{dormant:true}).live.body,full.live.body);
 const corrupt={...f1.body,cns:{...f1.body.cns,bio:{v:1,c:'bad',t:[99999]}}};
 assert.equal(B.inspect(B.hydrate(corrupt)).cns.bioelectric.spikes,0);
 assert.ok(f1.body.cns.bio.c.length<=2*b.counts[4]);
});
test('large connected stressed nervous tissue respects strict event and contact budgets',()=>{
 const g=Array(1000).fill(0),pos=[];
 for(let i=0;i<1000;i++){g[i]=(i===220?1:i%13===0?3:i%17===0?5:4)*8+7;pos[i]=[(i%20)*.84,Math.floor(i/20)%10*.84,Math.floor(i/200)*.84];}
 const net=M.graph(g,pos),o=O.read(g),s=C.read(g);
 for(const i of net.ids){o.nut[i]=.32;o.waste[i]=.32;if(g[i]>>3===4)s.level[i]=12;}
 const q=C.plan(g,net,o,p,0,C.pack(g,s),0),d=q.bio.state.t;
 assert.ok(d[0]>0&&d[0]<=64&&d[6]>0&&d[6]<=256);
 assert.ok(d[1]+d[2]<=d[6]);assert.ok(q.cost<=.0012);
 assert.ok(C.pack(g,q.state).bio.c.length<=2000);
});
test('a motor pulse affects actual contractile excitation without bypassing muscle isolation',()=>{
 const f=fixture();f.o.nut[3]=.86;
 const alerts=[];alerts[5]=[0,0,.9];const moving={...p,receptorAlerts:alerts};
 const on=C.plan(f.g,f.net,f.o,moving,0,f.raw,0),off=C.plan(f.g,f.net,f.o,moving,0,f.raw,0,false);
 assert.ok(on.bio.state.t[3]>0);
 const a=O.prepare(f.g,f.pos,f.net,f.o,p.energy,0,10,cues,0,1,null,null,true,on),b=O.prepare(f.g,f.pos,f.net,f.o,p.energy,0,10,cues,0,1,null,null,true,off);
 assert.ok(a.exc[5]>b.exc[5]);assert.ok(a.active[5]>b.active[5]);
 const isolated=O.prepare(f.g,f.pos,f.net,f.o,p.energy,0,10,cues,7,1,null,null,true,on);assert.equal(isolated.active[5],0);
 assert.equal(on.cost,off.cost);
});
