import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,S=O.skin,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_',p={energy:.8,reserve:.25,metabolicActivity:1,ambient:.04,harvest:.05,fatigue:.1,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5];
function fixture(){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of [[220,1,0,0],[0,5,1,0],[1,2,0,1],[2,3,-1,0],[3,4,0,-1],[4,6,1,1],[5,7,1,-1]]){g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g),loads=[];for(const i of net.ids){o.nut[i]=.83;o.waste[i]=.12;loads[i]=.85;}
 return {g,pos,matrix,net,o,loads};
}
const plan=(f,raw,params=p,budget=4,on=true)=>S.plan(f.g,f.net,f.o,params,raw,budget,f.loads,0,on);
function train(f){let raw,spent=0;for(let i=0;i<10;i++){const q=plan(f,raw,p,4-spent);if(i<3)assert.equal(q.matter,0);spent+=q.matter;assert.ok(q.cost<=.0012);S.finish(f.g,f.net,f.o,{nut:f.o.nut.slice(),waste:f.o.waste.slice()},q,[],4,{attempted:0},0);raw=S.pack(f.g,q.state);}assert.ok(spent>0&&spent<=4);return raw;}
test('protective competence develops from exposure and viable stock; deposits require real matter and repair requires local tissue',()=>{
 const f=fixture(),raw=train(f),s=S.read(f.g,raw),m=S.inspect(f.g,f.net,f.o,raw);
 assert.ok(m.coatedCells>=3&&m.junctions>0&&m.meanThickness>0&&m.coverage>0);
 assert.equal(plan(f,null,{...p,energy:.1}).matter,0);
 assert.equal(plan(f,raw,p,0).matter,0);
 const i=f.net.ids.find(i=>s.thickness[i]>0&&f.net.adj[i].includes(0));assert.ok(i!==undefined);
 s.integrity[i]=5;const injured=S.pack(f.g,s);const fixed=plan(f,injured);
 assert.ok(fixed.state.integrity[i]>5&&fixed.matter>=.002&&fixed.state.t[1]>0);
 const noRepair={...f,g:f.g.slice()}; // preserve occupied IDs while removing repair roles
 noRepair.g[0]=8*2+7;
 assert.equal(plan(noRepair,injured).state.integrity[i],5);
 console.log('Coated cells',m.coatedCells,'junctions',m.junctions,'coverage',m.coverage,'thickness',m.meanThickness);
});
test('matched exposure demonstrates actual stock protection and adaptive permeability, with explicit tradeoffs',()=>{
 const f=fixture(),raw=train(f),s=S.read(f.g,raw),gates=S.gates(f.g,f.net,f.o,s),i=f.net.ids.find(i=>gates.seal[i]>.2);
 assert.ok(i!==undefined&&gates.intake[i]<1&&gates.outlet[i]<1);
 const needy={...f.o,nut:f.o.nut.slice(),waste:f.o.waste.slice()};needy.nut[i]=.02;needy.waste[i]=.85;
 const open=S.gates(f.g,f.net,needy,s);assert.ok(open.intake[i]>gates.intake[i]&&open.outlet[i]>gates.outlet[i]);
 const rep=(enabled)=>{const q=plan(f,raw,p,0,enabled),flow={nut:f.o.nut.slice(),waste:f.o.waste.slice()};S.finish(f.g,f.net,f.o,flow,q,f.loads,0,{attempted:.25},0);return {q,flow};};
 const on=rep(true),off=rep(false),sum=(a)=>f.net.ids.reduce((x,j)=>x+a[j],0),saved=sum(on.flow.nut)-sum(off.flow.nut);
 assert.ok(on.q.state.t[5]<off.q.state.t[5]&&saved>0);
 assert.ok(Math.abs(saved-(sum(off.flow.waste)-sum(on.flow.waste)))<1e-9);
 assert.ok(Math.abs(saved-on.q.state.t[6])<.0001);
 const plain=O.flow(f.g,f.net,f.o,p.energy,p,cues,'stable',0),covered=O.flow(f.g,f.net,f.o,p.energy,p,cues,'stable',0,null,null,null,null,null,null,null,gates);
 assert.ok(covered.intake<=plain.intake&&covered.skinRestrictedIntake>0);
 assert.ok(covered.skinRestrictedClearance>=0);
 console.log('Matched wear',off.q.state.t[5],on.q.state.t[5],'intake restriction',covered.skinRestrictedIntake,'clearance restriction',covered.skinRestrictedClearance);
});
test('functional coating persists into shared body and validated cognitive and owner reports; dormancy does not grow tissue',()=>{
 const f=fixture(),{g,pos,matrix,o}=f,b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4,skin:train(f)});
 const seed=L.create('skin',Date.now()),s={...seed,energy:.8,live:{...seed.live,body:b,reserve:.25}},next=L.step(s),off=L.step(s,{integument:false}),m=B.inspect(next.live.body).skin;
 assert.ok(m.coatedCells>0&&m.activeCycles>0);assert.equal(B.inspect(off.live.body).skin.cost,0);
 assert.deepEqual(B.hydrate(next.live.body),next.live.body);assert.deepEqual(publicProjection(next).live.body.skin,next.live.body.skin);
 assert.equal(P.feedback(next).skin.length,13);assert.equal(P.observe(next).skin.length,13);assert.equal(P.normalizeFeedback({...P.feedback(next),skin:['raw command']}).skin,undefined);
 assert.ok(P.relevant('Do you have skin?'));assert.equal(AriLabReport.liveReport(next,'fixture').skin.coatedCells,m.coatedCells);
 assert.deepEqual(L.step(next,{dormant:true}).live.body,next.live.body);
 assert.ok(Buffer.byteLength(JSON.stringify(next))<65536);
});
