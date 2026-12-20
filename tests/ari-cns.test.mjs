import test from 'node:test';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';import '../js/ari-lab-report.js';
import P from '../js/ari-body-perception.js';
import {applyCommunity,publicProjection} from '../server/ari-shared-life.js';
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,C=O.cns,CM=O.cellMind,A='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const p={energy:.78,reserve:.22,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1,cognitive:{work:.7,gap:0,memory:0},neuralGoal:2,neuralExternal:true},cues=[.5,.5,.5,.5];
function fixture(disconnected=true){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of [[220,1,0,-1],[0,4,0,0],[1,4,0,1],[2,4,1,0],[3,3,1,1],[4,5,-1,0],[5,7,2,0],[6,2,2,1],...(disconnected?[[7,4,12,12]]:[])]){g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g);
 for(const i of net.ids){o.nut[i]=.8;o.waste[i]=.055;}
 o.nut[4]=.28;o.waste[4]=.29; o.nut[3]=.32;o.waste[3]=.17;
 return {g,pos,matrix,net,o};
}
function train({g,net,o}){let raw;for(let i=0;i<6;i++){const plan=C.plan(g,net,o,p,4,raw,0);raw=C.pack(g,plan.state);}return raw;}
test('neural coordination emerges only after persistent local needs, routes through contacts and respects energy/isolation',()=>{
 const f=fixture(),{g,net,o}=f,first=C.plan(g,net,o,p,4,null,0);
 assert.equal(first.cost,0);const raw=train(f),data=C.inspect(g,raw);
 assert.ok(data.competentCells>=2&&data.activeCenters===1&&data.reachedCells>=5&&data.reachedCells<net.ids.length);
 const plan=C.plan(g,net,o,p,4,raw,0);assert.ok(plan.cost>0&&plan.cost<=.0012);assert.equal(plan.directives[7],undefined);
 assert.equal(plan.state.t[10],2);assert.ok(plan.state.t[16]>0);
 const noGoal=C.plan(g,net,o,{...p,neuralGoal:0,neuralExternal:false},4,raw,0);
 assert.ok(plan.directives[4][1]>noGoal.directives[4][1]);assert.equal(noGoal.state.t[16],data.externalGoalCycles);
 assert.equal(C.plan(g,net,o,{...p,energy:.12},4,raw,0).cost,0);assert.equal(C.plan(g,net,o,p,4,raw,4).cost,0);
 const healthy={...o,nut:o.nut.map(()=>.9),waste:o.waste.map(()=>0)};
 assert.equal(C.plan(g,net,healthy,{...p,cognitive:{}},4,raw,0).cost,0);
 const off=CM.plan(g,net,o,null,()=>.8,p.energy),on=CM.plan(g,net,o,null,()=>.8,p.energy,true,null,plan);
 const result=O.flow(g,net,o,p.energy,p,cues,'stable',0,on.actions),control=O.flow(g,net,o,p.energy,p,cues,'stable',0,off.actions);
 const learned=C.learn(g,net,plan,on,result,null),out=C.inspect(g,C.pack(g,learned.state));
 assert.ok(out.changedCellActions>0);assert.equal(out.changedCellActions,net.ids.filter(i=>on.actions[i]!==off.actions[i]).length);
 assert.ok(result.clearance>control.clearance||result.flux>control.flux);
 assert.ok(Number.isFinite(out.reward));
 console.log('Matched neural actions',out.changedCellActions,'clearance',result.clearance,control.clearance,'flux',result.flux,control.flux,'cost',out.cost);
});
test('integrated neural state survives persistence and is measured by cognition, including private owner report, without creating a second organism',()=>{
 const f=fixture(false),{g,pos,matrix,o}=f,b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(''),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const geom=B.geometry(b),raw=train({...geom,o:geom.organ});
 const seed=L.create('neural',Date.now()),s={...seed,energy:.78,live:{...seed.live,body:{...b,cns:raw},reserve:.22}};
 const next=B.develop(s,p,cues,'stable',false,1,4),full={...s,live:{...s.live,body:next.body}};
 const data=B.inspect(next.body).cns;assert.ok(data.activeCenters>0);assert.ok(data.cost>0);assert.deepEqual(B.hydrate(next.body),next.body);
 assert.equal(P.feedback(full).neural.length,17);assert.equal(P.observe(full).cns.length,17);assert.ok(P.relevant('Do you have a central nervous system?'));
 assert.equal(AriLabReport.liveReport(full,'fixture').cns.activeCenters,data.activeCenters);
 assert.deepEqual(publicProjection(full).live.body.cns,next.body.cns);assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
});
test('shared cognitive votes stay bounded, need-gated and cannot replace physical state or run direct commands',()=>{
 const s=L.create('shared votes',Date.now()),delta=Array(13).fill(0);delta[4]=1;delta[11]=1;
 const tired={...s,energy:.65,live:{...s.live,fatigue:.85,reserve:.2}},v=applyCommunity(tired,delta,1,Date.now());
 assert.equal(L.cognitiveSummary(v).embodied.pendingGoal,2);assert.deepEqual(v.live.body,tired.live.body);
 const tie=delta.slice();tie[10]=1;assert.equal(L.cognitiveSummary(applyCommunity(tired,tie,2,Date.now())).embodied.pendingGoal,0);
 assert.equal(L.cognitiveSummary(applyCommunity({...tired,energy:.10,live:{...tired.live,reserve:0}},delta,3,Date.now())).embodied.pendingGoal,0);
});
