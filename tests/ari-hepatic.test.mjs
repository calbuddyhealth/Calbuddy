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
const O=AriOrganogenesis,H=O.hepatic,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime;
const alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const p={energy:.78,reserve:.22,metabolicActivity:1,ambient:0,harvest:0,fatigue:.1},cues=[.5,.5,.5,.5];
function fixture(disconnected=true){
 const g=Array(441).fill(0),pos=[],matrix=[];
 for(const [i,k,x,y] of [[220,1,0,-1],[0,2,0,0],[1,5,0,1],[2,3,1,0],[3,3,2,0],[4,3,3,0],[5,4,4,0],[6,5,0,2],...(disconnected?[[7,4,12,12]]:[])]){
  g[i]=8*k+7;pos[i]=[x,y,0];matrix[i]=.1;
 }
 const net=M.graph(g,pos),o=O.read(g);for(const i of net.ids){o.nut[i]=.98;o.waste[i]=0;}
 return {g,pos,matrix,net,o};
}
const tot=(net,a)=>net.ids.reduce((s,i)=>s+(a[i]||0),0);
const combined=(net,a,h)=>tot(net,a)+tot(net,h.units)*H.UNIT;
function mature(g,net,o,params=p){
 let raw,plan;
 for(let i=0;i<6;i++){plan=H.process(g,net,o.nut,o.waste,params,0,raw);raw=H.pack(g,plan.state);}
 return plan;
}
test("local specialization, stored stock and carrier-connected release conserve real stock; isolation blocks release",()=>{
 const {g,net,o}=fixture(),initial=tot(net,o.nut),first=H.process(g,net,o.nut,o.waste,p,0,undefined);
 assert.equal(first.cost,0);assert.equal(H.inspect(g,H.pack(g,first.state)).candidateGroups,0);
 const formed=mature(g,net,o),data=H.inspect(g,H.pack(g,formed.state));
 assert.ok(data.candidateGroups>=1&&data.reserveStock>0&&data.activeCycles>0);
 assert.ok(Math.abs(combined(net,o.nut,formed.state)-initial)<1e-9);
 const raw=H.pack(g,formed.state);
 o.nut[5]=.20;o.nut[7]=.20;
 const disconnected=o.nut[7],before=combined(net,o.nut,formed.state);
 const disabled=H.process(g,net,o.nut.slice(),o.waste.slice(),p,3,raw);
 assert.equal(disabled.state.t[3],0);
 const result=H.process(g,net,o.nut,o.waste,{...p,energy:.45,reserve:.05},0,raw),r=H.inspect(g,H.pack(g,result.state));
 assert.ok(r.released>0&&r.stored===0&&result.cost>0&&result.cost<=.0018);
 assert.ok(o.nut[5]>.20);assert.equal(o.nut[7],disconnected);
 assert.ok(Math.abs(combined(net,o.nut,result.state)-before)<1e-9);
 const noEnergy=H.process(g,net,o.nut.slice(),o.waste.slice(),{...p,energy:.1},0,raw);assert.equal(noEnergy.cost,0);
 console.log("Functional reserve / release",JSON.stringify({formed:data,resumed:r,distal:o.nut[5]}));
});
test("matched waste processing consumes local nutrient and pays real work, endocrine repair modulates treatment",()=>{
 const {g,net,o}=fixture();const trained=mature(g,net,o),raw=H.pack(g,trained.state);
 for(const i of net.ids){o.waste[i]=.55;o.nut[i]=.72;}
 const a=o.nut.slice(),b=o.waste.slice(),baseN=combined(net,a,trained.state),baseW=tot(net,b);
 const regulated=H.process(g,net,a,b,p,0,raw);
 const deltaW=baseW-tot(net,b),deltaN=baseN-combined(net,a,regulated.state);
 assert.ok(deltaW>0&&deltaN>0);assert.ok(Math.abs(deltaW-regulated.clearance)<1e-9);
 assert.ok(Math.abs(deltaN-regulated.state.t[5])<.0001);assert.equal(b[7],o.waste[7]);
 const h={responses:[]};for(const i of net.ids)h.responses[i]=[0,.8,0];
 const boost=H.process(g,net,o.nut.slice(),o.waste.slice(),p,0,raw,h);
 assert.ok(boost.clearance>regulated.clearance);
 const on=O.flow(g,net,o,p.energy,p,cues,"stable",0,null,null,null,null,null,{prior:raw});
 const off=O.flow(g,net,o,p.energy,p,cues,"stable",0);
 assert.ok(on.clearance>off.clearance);assert.ok(on.hepatic.cost>0);
 console.log("Net processed waste",deltaW, "stock used",deltaN);
});
test("reserve buffer improves delivery in matched abundance then scarcity on a fixed tissue",()=>{
 const {g,net,o}=fixture(false),a=structuredClone(o),b=structuredClone(o);let raw,stored=0,released=0;
 for(let i=1;i<=48;i++){
  const supply=i<=12?{...p,ambient:.065,harvest:.03}:{...p,energy:.55,ambient:0,harvest:0};
  const x=O.flow(g,net,a,supply.energy,supply,cues,"stable",0,null,null,null,null,null,{prior:raw}),y=O.flow(g,net,b,supply.energy,supply,cues,"stable",0);
  a.nut=x.nut;a.waste=x.waste;b.nut=y.nut;b.waste=y.waste;raw=H.pack(g,x.hepatic.state);stored+=x.hepatic.state.t[2];released+=x.hepatic.state.t[3];
 }
 assert.ok(stored>0&&released>0);
 const on=tot(net,a.nut)/net.ids.length,off=tot(net,b.nut)/net.ids.length;
 assert.ok(on>off);
 console.log("48-cycle scarcity paired mobile stock",on,off,"stored",stored,"released",released);
});
test("body state round-trips without resetting reserves, loss counted, report and public telemetry reflect function",()=>{
 const {g,pos,matrix,o}=fixture(false),b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>alphabet[x]).join(""),mech:M.pack(g,pos,matrix),org:O.pack(g,o),material:4});
 const v=B.geometry(b),training=mature(v.g,v.net,structuredClone(v.organ));
 const packed=H.pack(v.g,training.state);
 const seed=L.create("hepatic",0),s={...seed,energy:.78,live:{...seed.live,body:{...b,hep:packed},reserve:.22}};
 assert.deepEqual(B.hydrate(s.live.body),s.live.body);
 const on=B.develop(s,p,cues,"stable",false,1,4,1,true,true,true,true,true,true,true,true);
 const f=B.inspect(on.body).hepatic;assert.ok(f.reserveStock>0);
 const full={...s,live:{...s.live,body:on.body}};
 assert.deepEqual(B.hydrate(on.body),on.body);
 assert.equal(AriLabReport.liveReport(full,"fixture").hepatic.reserveStock,f.reserveStock);
 assert.equal(P.observe(full).hepatic.length,13);
 assert.deepEqual(publicProjection(full).live.body.hep,on.body.hep);
 const bank=H.read(v.g,packed),i=v.net.ids.find(i=>bank.units[i]>0);const lost=bank.units[i]*H.UNIT;
 H.retire(bank,i);assert.equal(bank.units[i],0);assert.ok(Math.abs(bank.t[11]*H.UNIT-lost)<.0001);
 assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
});
