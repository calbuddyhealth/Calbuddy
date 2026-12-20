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
import P from "../js/ari-body-perception.js";
import {publicProjection} from "../server/ari-shared-life.js";
const O=AriOrganogenesis,R=O.renal,AP=O.apoptosis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const p={energy:.78,reserve:.22,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1},cues=[.5,.5,.5,.5];
function make(cells){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of cells){g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;}
 const net=M.graph(g,pos),o=O.read(g);for(const i of net.ids){o.nut[i]=.80;o.waste[i]=.55;}return {g,pos,matrix,net,o};
}
const kidney=(disconnect=true)=>make([[220,1,0,1],[0,5,0,0],[1,3,1,0],[2,3,2,0],[3,3,3,0],[4,4,4,0],[5,5,0,-1],...(disconnect?[[6,4,12,12]]:[])]);
const injury=()=>make([[220,1,0,0],[0,5,1,0],[1,5,0,1],[2,2,1,1],[3,2,2,0],[4,4,3,0],[5,4,-1,0]]);
const sum=(net,v)=>net.ids.reduce((a,i)=>a+(v[i]||0),0);
function trainRenal(g,net,o){
 let raw,s;for(let i=0;i<6;i++){s=R.process(g,net,o.nut.slice(),o.waste.slice(),p,0,raw);raw=R.pack(g,s.state);}return raw;
}
test("renal competence develops from repeated local waste, selectively reabsorbs actual stock and requires a connected exposed outlet",()=>{
 const {g,net,o}=kidney(),first=R.process(g,net,o.nut.slice(),o.waste.slice(),p,0,null);
 assert.equal(first.cost,0);
 const raw=trainRenal(g,net,o),before=R.inspect(g,raw);
 assert.ok(before.competentCells>=2&&before.candidateGroups>0&&before.activeGroups>0);
 const a=o.nut.slice(),b=o.waste.slice(),result=R.process(g,net,a,b,p,0,raw),data=R.inspect(g,R.pack(g,result.state));
 assert.ok(data.cost>0&&data.cost<=.0015&&data.wasteExcreted>0);
 assert.ok(data.reabsorbedStock>data.filteredStock*.90&&data.reabsorbedStock<data.filteredStock);
 assert.ok(Math.abs(sum(net,o.nut)-sum(net,a)-data.nutrientLost)<.0001);
 assert.ok(Math.abs(sum(net,o.waste)-sum(net,b)-result.clearance)<1e-9);
 assert.equal(a[6],o.nut[6]);assert.equal(b[6],o.waste[6]);
 const sealed={...net,exposure:net.exposure.map(()=>0)},closed=R.process(g,sealed,o.nut.slice(),o.waste.slice(),p,0,raw);assert.equal(closed.clearance,0);
 assert.equal(R.process(g,net,o.nut.slice(),o.waste.slice(),p,3,raw).clearance,0);
 assert.equal(R.process(g,net,o.nut.slice(),o.waste.slice(),{...p,energy:.12},0,raw).clearance,0);
 const healthy={...o,waste:o.waste.map(()=>0)};
 assert.equal(R.process(g,net,healthy.nut.slice(),healthy.waste.slice(),p,0,raw).cost,0);
 console.log("Selective filter",JSON.stringify(data));
});
test("kidney filtration improves matched waste clearance while charging nutrient loss",()=>{
 const {g,net,o}=kidney(false),raw=trainRenal(g,net,o);
 const on=O.flow(g,net,o,p.energy,p,cues,"stable",0,null,null,null,null,null,null,{prior:raw}),off=O.flow(g,net,o,p.energy,p,cues,"stable",0);
 assert.ok(on.clearance>off.clearance);
 assert.ok(sum(net,on.nut)<sum(net,off.nut));
 assert.ok(sum(net,on.waste)<sum(net,off.waste));
 console.log("Paired renal clearance",on.clearance,off.clearance);
});
test("local damage accumulates and recovers without death; persistent injury triggers only one safe removal and conserves debris accounting",()=>{
 const {g,net,o}=injury();for(const i of net.ids){o.nut[i]=.8;o.waste[i]=.04;}
 o.nut[2]=.10;o.waste[2]=.72;let raw,plan;
 for(let tick=1;tick<=3;tick++){plan=AP.plan(g,net,o,p,raw,0,220,tick);raw=AP.pack(g,plan.state);assert.equal(plan.candidate,null);}
 const recovery={...o,nut:o.nut.slice(),waste:o.waste.slice()};recovery.nut[2]=.9;recovery.waste[2]=0;
 let heal=raw;for(let tick=4;tick<=11;tick++){const h=AP.plan(g,net,recovery,p,heal,0,220,tick);assert.equal(h.candidate,null);heal=AP.pack(g,h.state);}
 assert.equal(AP.read(g,heal).damage[2],0);
 for(let tick=4;tick<=12;tick++){plan=AP.plan(g,net,o,p,raw,0,220,tick);raw=AP.pack(g,plan.state);if(plan.candidate)break;}
 assert.equal(plan.candidate.i,2);
 assert.equal(AP.connectedAfter(net,2,220),true);
 const priorN=sum(net,o.nut),priorW=sum(net,o.waste),dead=AP.execute(plan,o,4),data=AP.inspect(g,AP.pack(g,plan.state));
 assert.equal(dead.i,2);assert.equal(data.programmedDeaths,1);assert.equal(dead.cost,.0006);
 assert.ok(data.nutrientRecycled>0&&data.matterRecycled>0);
 assert.ok(Math.abs(priorW-sum(net,o.waste))<1e-9);
 assert.ok(Math.abs(priorN-sum(net,o.nut)-data.nutrientLost)<.0001);
 assert.ok(o.waste[0]<=.5&&o.waste[1]<=.5);
 g[2]=0;const n2=M.graph(g,injury().pos);
 const next=AP.plan(g,n2,o,p,AP.pack(g,plan.state),0,220,13);
 assert.equal(next.candidate,null);assert.ok(next.state.t[0]>0);
 console.log("Programmed removal",JSON.stringify(data));
});
test("founder, bridges, healthy cells, overloaded cleanup and widespread scarcity do not trigger programmed death",()=>{
 const {g,net,o}=injury();for(const i of net.ids){o.nut[i]=.8;o.waste[i]=.04;}
 const s=AP.read(g);for(const i of [220,3])s.damage[i]=63;
 o.nut[220]=o.nut[3]=.08;o.waste[220]=o.waste[3]=.60;
 assert.equal(AP.connectedAfter(net,3,220),false);
 const bridge=AP.plan(g,net,o,p,AP.pack(g,s),0,220,1);
 assert.equal(bridge.candidate,null);assert.ok(bridge.state.t[4]>0);
 for(const i of net.ids){o.nut[i]=.10;o.waste[i]=.75;s.damage[i]=63;}
 assert.equal(AP.plan(g,net,o,p,AP.pack(g,s),0,220,2).candidate,null);
 for(const i of net.ids){o.nut[i]=.95;o.waste[i]=0;}
 const recovered=AP.plan(g,net,o,{...p,energy:.08,reserve:0},AP.pack(g,s),0,220,3);
 assert.equal(recovered.candidate,null);
 for(const i of net.ids)assert.ok(recovered.state.damage[i]<63);
});
test("integrated body persists filtration and damage without resetting identity, exposes validated report and public projection",()=>{
 const {g,pos,matrix,o}=kidney(false),b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(""),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const geom=B.geometry(b),raw=trainRenal(geom.g,geom.net,geom.organ),damage=AP.read(geom.g);damage.damage[4]=20;
 const seed=L.create("renal",0),s={...seed,energy:.78,live:{...seed.live,body:{...b,renal:raw,apo:AP.pack(geom.g,damage)},reserve:.22}};
 const on=B.develop(s,p,cues,"stable",false,1,4,1,true,true,true,true,true,true,true,true,true,true);
 const full={...s,live:{...s.live,body:on.body}},f=B.inspect(on.body);
 assert.ok(f.renal.wasteExcreted>0);
 assert.deepEqual(B.hydrate(on.body),on.body);
 assert.equal(AriLabReport.liveReport(full,"fixture").renal.activeGroups,f.renal.activeGroups);
 assert.equal(P.observe(full).renal.length,11);assert.equal(P.observe(full).apoptosis.length,12);
 assert.deepEqual(publicProjection(full).live.body.renal,on.body.renal);assert.deepEqual(publicProjection(full).live.body.apo,on.body.apo);
 assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
});
test("programmed death actually removes a damaged cell from the runtime, while matched disabled arm preserves it",()=>{
 const {g,pos,matrix,o}=injury();for(const i of M.ids(g)){o.nut[i]=.85;o.waste[i]=.02;}
 o.nut[2]=.015;o.waste[2]=.95;
 const b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>A[x]).join(""),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:3});
 const v=B.geometry(b),dam=AP.read(v.g);dam.damage[2]=63;
 const seed=L.create("programmed",0),s={...seed,energy:.4,live:{...seed.live,body:{...b,apo:AP.pack(v.g,dam)},reserve:.1}};
 const pay={...p,energy:.4,reserve:.1,metabolicActivity:.58};
 const on=B.develop(s,pay,cues,"stable",false,123,4,1,true,false,false,false,false,false,false,false,false,true);
 const off=B.develop(s,pay,cues,"stable",false,123,4,1,true,false,false,false,false,false,false,false,false,false);
 const before=B.inspect(b),after=B.inspect(on.body);
 assert.equal(after.n,before.n-1);assert.equal(B.inspect(off.body).n,before.n);
 assert.equal(on.body.losses,b.losses+1);assert.equal(on.body.births,b.births);
 assert.equal(after.apoptosis.programmedDeaths,1);assert.equal(B.geometry(on.body).g[2],0);
 assert.ok(on.cost>=off.cost+.0005);assert.deepEqual(B.hydrate(on.body),on.body);
});
