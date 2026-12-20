import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';
import {publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,I=O.immune,AP=O.apoptosis,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const p={energy:.83,reserve:.25,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1,cognitive:{work:0,gap:0,memory:0}},cues=[.5,.5,.5,.5];
const sums=(ids,a)=>ids.reduce((v,i)=>v+a[i],0);
function fixture(disconnected=true){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of [[220,1,0,1],[0,5,0,0],[1,3,1,0],[2,2,2,0],[3,2,-1,0],[4,3,1,1],[5,5,0,-1],[6,4,2,1],...(disconnected?[[7,2,12,12]]:[])]){g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g);
 for(const i of net.ids){o.nut[i]=.86;o.waste[i]=.045;}
 for(const i of [2,3,...(disconnected?[7]:[])]){o.nut[i]=.18;o.waste[i]=.57;}
 return {g,pos,matrix,net,o};
}
const copy=o=>({...o,nut:o.nut.slice(),waste:o.waste.slice()});
function train(f,p0=p){let raw;for(let t=0;t<10;t++){const v=I.process(f.g,f.net,copy(f.o),p0,raw,null,0,null,null,t);raw=I.pack(f.g,v.state);}return raw;}
test('acquired immune competence, local drainage and actual learned recall; resources conserved and healthy cells spared',()=>{
 const f=fixture(),{g,net,o}=f,first=I.process(g,net,copy(o),p,null,null,0,null,null,0);
 assert.equal(first.cost,0);
 const raw=train(f),data=I.inspect(g,raw);
 assert.ok(data.repairSpecialists>=1&&data.carrierSpecialists>=1&&data.candidateGroups>=1&&data.memoryCells>0);
 const stock=copy(o),result=I.process(g,net,stock,p,raw,null,0,null,null,10),m=I.inspect(g,I.pack(g,result.state));
 assert.ok(m.helpedCells>=2&&m.relayCells>=1&&m.activeGroups>=1&&m.memoryResponses>0);
 assert.ok(m.cost>0&&m.cost<=.0015&&m.wasteProcessed>0&&m.nutrientDelivered>0);
 assert.ok(Math.abs(sums(net.ids,o.nut)-sums(net.ids,stock.nut)-m.processingStockUsed)<.0001);
 assert.ok(Math.abs(sums(net.ids,o.waste)-sums(net.ids,stock.waste)-result.clearance)<1e-9);
 assert.equal(stock.nut[7],o.nut[7]);assert.equal(stock.waste[7],o.waste[7]);assert.ok(stock.nut[2]>o.nut[2]);assert.ok(stock.waste[2]<o.waste[2]);
 const fresh=I.read(g,raw);fresh.memory=fresh.memory.map(()=>[0,0]);
 const unlearned=I.process(g,net,copy(o),p,I.pack(g,fresh),null,0,null,null,10);
 assert.ok(result.clearance+result.flux>unlearned.clearance+unlearned.flux);
 const healthy=copy(o);for(const i of net.ids){healthy.nut[i]=.9;healthy.waste[i]=.02;}
 assert.equal(I.process(g,net,healthy,p,raw,null,0,null,null,10).cost,0);
 assert.equal(I.process(g,net,copy(o),{...p,energy:.15},raw,null,0,null,null,10).cost,0);
 assert.equal(I.process(g,net,copy(o),p,raw,null,5,null,null,10).cost,0);
 assert.ok(I.alerts(g,net,o,raw,null).some(x=>x>0));
 console.log('Immune matched local intervention',JSON.stringify(m),'unlearned clearance+transfer',unlearned.clearance+unlearned.flux);
});
test('immune responses use measured endocrine and neural support, reduce damage before existing apoptosis; no extra killing',()=>{
 const f=fixture(false),{g,net,o}=f,raw=train(f),damage=AP.read(g);
 for(const i of [2,3])damage.damage[i]=42;
 const a=AP.pack(g,damage),stock=copy(o),no=copy(o),horm={responses:[]},brain={directives:[]};
 for(const i of net.ids){horm.responses[i]=[0,.8,0];brain.directives[i]=[0,.8,0];}
 // Use a near-threshold injury and ample energy; compare identical stock.
 for(const i of [2,3]){stock.nut[i]=no.nut[i]=.21;stock.waste[i]=no.waste[i]=.525;}
 const result=I.process(g,net,stock,p,raw,a,0,horm,brain,11);
 const data=I.inspect(g,I.pack(g,result.state)),on=AP.plan(g,net,stock,p,a,0,220,12),off=AP.plan(g,net,no,p,a,0,220,12);
 assert.ok(data.neuralResponses>0&&data.endocrineResponses>0);
 assert.ok(data.stabilizedCells>0);
 assert.ok(AP.inspect(g,AP.pack(g,on.state)).meanDamage<AP.inspect(g,AP.pack(g,off.state)).meanDamage);
 assert.equal(g.filter(Boolean).length,net.ids.length);
});
test('shared body integration persists immune state and feeds validated cognitive/owner telemetry',()=>{
 const f=fixture(false),{g,pos,matrix,o}=f,b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const geom=B.geometry(b),raw=train({...geom,o:geom.organ}),seed=L.create('immune',Date.now()),s={...seed,energy:.83,live:{...seed.live,body:{...b,imm:raw},reserve:.25}};
 const on=B.develop(s,p,cues,'stable',false,1,4),off=B.develop(s,p,cues,'stable',false,1,4,1,true,true,true,true,true,true,true,true,true,true,true,false);
 const full={...s,live:{...s.live,body:on.body}},m=B.inspect(on.body).immune;
 assert.ok(m.helpedCells>0&&m.cost>0);assert.ok(B.inspect(on.body).waste<=B.inspect(off.body).waste);
 assert.deepEqual(B.hydrate(on.body),on.body);assert.equal(P.feedback(full).immune.length,16);assert.equal(P.observe(full).immune.length,16);
 assert.ok(P.relevant('Do you have an immune system?'));assert.equal(AriLabReport.liveReport(full,'fixture').immune.helpedCells,m.helpedCells);
 assert.deepEqual(publicProjection(full).live.body.imm,on.body.imm);assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
 const forged={...P.feedback(full),immune:['arbitrary command']};assert.equal(P.normalizeFeedback(forged).immune,undefined);
});
