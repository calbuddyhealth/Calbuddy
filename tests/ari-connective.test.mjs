import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,C=O.connective,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const phys={energy:.8,reserve:.25,metabolicActivity:1,ambient:.04,harvest:.05,fatigue:.1,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5];
function fixture(){
 const g=Array(441).fill(0),p=[],e=[],active=[],load=[];
 for(const [i,k,x,y] of [[220,1,0,0],[0,6,1.12,0],[1,6,2.24,0],[2,7,1.12,.72],[3,5,2.24,.72],[4,2,0,1]]){g[i]=8*k+7;p[i]=[x,y,0];e[i]=.1;active[i]=k===7?.9:0;load[i]=.65;}
 const net=M.graph(g,p),o=O.read(g);for(const i of net.ids){o.nut[i]=.85;o.waste[i]=.08;o.exc[i]=active[i];}
 return {g,p,e,net,o,prepared:{active,load}};
}
function plan(f,raw,t=1,params=phys,budget=4,enabled=true){return C.plan(f.g,f.p,f.net,f.o,f.prepared,params,raw,budget,0,t,enabled);}
function train(f){let raw,matter=0;for(let t=1;t<=10;t++){const q=plan(f,raw,t,phys,4-matter);if(t<=3)assert.equal(q.matter,0);matter+=q.matter;assert.ok(q.cost<=.0006&&q.matter<=.06);const flow={nut:f.o.nut.slice()};C.finish(f.g,f.p,f.net,flow,q);raw=C.pack(f.g,q.state);}assert.ok(matter>0&&matter<4);return raw;}
test('distinct local tension, activity and compression produce paid matrix only along physical contacts',()=>{
 const f=fixture(),raw=train(f),d=C.inspect(f.g,f.p,f.net,f.o,raw);
 assert.ok(d.links.every(v=>v>0),JSON.stringify(d));
 assert.ok(d.competent.every(v=>v>0));assert.equal(plan(f,raw,11,phys,0).matter,0);
 assert.equal(plan(f,null,11,{...phys,energy:.2}).matter,0);
 const s=C.read(f.g,raw);assert.equal(s.density[0][4],0);assert.equal(s.density[1][4],0);assert.equal(s.density[2][4],0);
 const before=s.density.flat().filter(Boolean).reduce((a,v)=>a+v,0);let noLoad=C.pack(f.g,s);
 const unneeded={...f,prepared:{active:[],load:[]},p:f.p.map((q,i)=>[20+i*2,20,0]),net:null};unneeded.net=M.graph(unneeded.g,unneeded.p);
 for(let t=1;t<=16;t++)noLoad=C.pack(f.g,plan(unneeded,noLoad,t).state);
 assert.ok(C.read(f.g,noLoad).density.flat().filter(Boolean).reduce((a,v)=>a+v,0)<before);
 console.log('Trained actual matrix contacts',d.links,'density',d.meanDensity);
});
test('passive reinforcement changes real tensile and compression mechanics under matched conditions',()=>{
 const f=fixture(),raw=train(f),q=plan(f,raw,11,phys,0),noise=()=>.5,org={stiff:f.o.stiff,active:[],axis:[1,0,0],gripPhase:0};
 const control=M.relax(f.g,f.p,f.e,noise,cues,.8,false,org),on=M.relax(f.g,f.p,f.e,noise,cues,.8,false,{...org,connectiveLinks:q.links});
 const base=pair=>M.radius(f.g[pair[0]])+M.radius(f.g[pair[1]])-.025,measure=(state,pair)=>M.dist(state.p[pair[0]],state.p[pair[1]]);
 const tens=[0,1],comp=[0,2],tension=(state)=>Math.max(0,measure(state,tens)-base(tens)),compression=(state)=>Math.max(0,base(comp)-measure(state,comp));
 assert.notDeepEqual(on.p,control.p);assert.ok(M.connected(M.graph(f.g,on.p,false)).size===f.net.ids.length);
 assert.ok(tension(on)<tension(control)||compression(on)<compression(control),JSON.stringify({control:[tension(control),compression(control)],reinforced:[tension(on),compression(on)]}));
 console.log('Matched tension',tension(control),tension(on),'compression',compression(control),compression(on));
});
test('actual body preserves tissue state, shared projection and validated cognitive telemetry without changing dormant physiology',()=>{
 const f=fixture(),{g,p,e,o}=f,raw=train(f),b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,p,e),org:O.pack(g,o),material:4,connective:raw});
 const seed=L.create('connective',Date.now()),s={...seed,energy:.8,live:{...seed.live,body:b,reserve:.25}},next=L.step(s),off=L.step(s,{connective:false});
 assert.deepEqual(B.hydrate(next.live.body),next.live.body);assert.deepEqual(publicProjection(next).live.body.connective,next.live.body.connective);
 const m=B.inspect(next.live.body).connective;assert.ok(m.activeCycles>0&&m.links.some(v=>v>0));assert.equal(B.inspect(off.live.body).connective.cost,0);
 assert.equal(P.feedback(next).connective.length,15);assert.equal(P.observe(next).connective.length,15);assert.ok(P.relevant('Do you have ligaments?'));
 assert.equal(P.normalizeFeedback({...P.feedback(next),connective:['invalid']}).connective,undefined);
 assert.deepEqual(AriLabReport.liveReport(next,'fixture').connective.links,m.links);assert.deepEqual(L.step(next,{dormant:true}).live.body,next.live.body);
 assert.ok(Buffer.byteLength(JSON.stringify(next))<65536);
});
