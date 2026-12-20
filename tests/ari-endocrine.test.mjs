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
const E=AriOrganogenesis.endocrine,O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime;
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function tissue(){
 const g=Array(441).fill(0),pos=[],matrix=[];
 // Two repair cells next to each other and a contiguous carrier relay.
 // Distal repair target has waste; disconnected stock is a negative control.
 for(const [i,k,x,y] of [[220,1,1,1],[0,5,0,0],[1,5,0,1],[2,3,1,0],[3,3,2,0],[4,5,3,0],[5,2,4,0],[6,5,12,12]]){
  g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;
 }
 const net=M.graph(g,pos),o=O.read(g);
 for(const i of net.ids){o.nut[i]=.85;o.waste[i]=.55;}
 return {g,pos,matrix,net,o};
}
const p={energy:.78,reserve:.22,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1},cues=[.5,.5,.5,.5];
function mature(g,net,o,params=p,capacity=1000,material=4){
 let raw,plan;
 for(let i=0;i<6;i++){plan=E.plan(g,net,o,params,capacity,material,raw,0);raw=E.pack(g,plan.state);}
 return plan;
}
test("secretory competence arises from sustained need, propagates through connected carriers, shuts down on recovery",()=>{
 const {g,net,o}=tissue();
 const first=E.plan(g,net,o,p,1000,4,undefined,0);
 assert.equal(first.cost,0);
 assert.equal(first.state.t[4],0);
 const plan=mature(g,net,o),data=E.inspect(g,E.pack(g,plan.state));
 assert.ok(data.groups[1]>=1&&data.activeGroups[1]>=1);
 assert.ok(plan.responses[4][1]>0);
 assert.equal(plan.responses[6][1],0);
 assert.ok(plan.cost>0&&plan.cost<=.0015);
 const healthy={...o,nut:o.nut.map(()=>.95),waste:o.waste.map(()=>0)};
 const stopped=E.plan(g,net,healthy,p,net.ids.length,4,E.pack(g,plan.state),0);
 assert.equal(stopped.cost,0);assert.equal(stopped.state.t[9],0);
 const depleted=E.plan(g,net,o,{...p,energy:.10,reserve:0},1000,4,E.pack(g,plan.state),0);
 assert.equal(depleted.cost,0);
 console.log("Emergent secretory tissue",JSON.stringify(data));
});
test("matched repair hormone response clears extra waste by paying stock, without generating resources",()=>{
 const {g,net,o}=tissue(),plan=mature(g,net,o);
 const control=O.flow(g,net,o,p.energy,p,cues,"stable",0);
 const on=O.flow(g,net,o,p.energy,p,cues,"stable",0,null,null,null,null,plan);
 assert.ok(on.endocrineClearance>0&&on.clearance>control.clearance);
 assert.ok(on.waste[4]<control.waste[4]&&on.nut[4]<control.nut[4]);
 assert.equal(on.nut[6],control.nut[6]);assert.equal(on.waste[6],control.waste[6]);
 console.log("Distal waste control / endocrine",control.waste[4],on.waste[4],"extra clearance",on.endocrineClearance);
});
test("growth signaling requires matter and energy; conservation responds to actual depleted stock",()=>{
 const {g,net,o}=tissue();
 for(const i of net.ids){o.nut[i]=.98;o.waste[i]=0;net.exposure[i]=.9;net.pressure[i]=.03;}
 // A viable source next to low-supply tissue can help coordinate growth.
 o.nut[220]=.48;o.nut[2]=.68;o.nut[3]=.65;
 const grow=mature(g,net,o);
 assert.ok(grow.state.t[5]>0&&grow.state.t[15]>0);
 const off=E.plan(g,net,o,p,net.ids.length,4,E.pack(g,grow.state),0);
 assert.equal(off.state.t[5],0);assert.equal(off.state.t[15],0);
 const noMatter=E.plan(g,net,o,p,1000,0,E.pack(g,grow.state),0);
 assert.equal(noMatter.state.t[15],0);
 for(const i of net.ids){o.nut[i]=i===0||i===1?.48:.2;o.waste[i]=0;}
 const conserve=mature(g,net,o,{...p,energy:.40,reserve:.05},1000,4);
 assert.ok(conserve.state.t[3]>0&&conserve.responses[3][0]>0);
 const a=O.flow(g,net,o,.40,p,cues,"stable",0),b=O.flow(g,net,o,.40,p,cues,"stable",0,null,null,null,null,conserve);
 assert.ok(b.nut[3]>a.nut[3]);
 assert.ok(b.maintenanceSaved>=0);
});
test("body integration persists reversible phenotype and exposes owner report/telemetry; ablation and hydration preserve identity",()=>{
 const {g,pos,matrix,net,o}=tissue();g[6]=0;
 const b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>alphabet[x]).join(""),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const seed=L.create("endo",0),v=B.geometry(b),plan=mature(v.g,v.net,v.organ);
 const state={...seed,energy:.78,live:{...seed.live,body:{...b,endo:E.pack(v.g,plan.state)},reserve:.22}};
 const on=B.develop(state,p,cues,"stable",false,1,4,1,true,true,true,true,true,true,true);
 const off=B.develop(state,p,cues,"stable",false,1,4,1,true,true,true,true,true,true,false);
 const measured=B.inspect(on.body).endocrine;
 assert.ok(measured.cost>0&&measured.additionalClearance>0);
 assert.ok(on.cost>=off.cost+measured.cost-.0002);
 assert.deepEqual(B.hydrate(on.body),on.body);
 const full={...state,live:{...state.live,body:on.body}};
 assert.deepEqual(AriLabReport.liveReport(full,"fixture").endocrine.activeGroups,measured.activeGroups);
 assert.equal(P.observe(full).endocrine.length,18);
 assert.deepEqual(publicProjection(full).live.body.endo,on.body.endo);
 assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
});
