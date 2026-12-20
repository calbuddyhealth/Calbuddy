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
const O=AriOrganogenesis,M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,C=O.circulation;
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function fixture(disconnected=false){
 const g=Array(441).fill(0),p=[],e=[];
 const cells=[[220,15,0,2],[0,63,0,0],[1,63,0,1],[2,63,1,0],[3,31,1,1],[4,31,2,0],[5,31,2,1],[6,23,3,1],[7,47,2,2],[8,39,-1,1],[9,55,1,-1]];
 if(disconnected)cells.push([10,23,12,12]);
 for(const [id,v,x,y] of cells){g[id]=v;p[id]=[x,y,0];e[id]=.1;}
 const net=M.graph(g,p),o=O.read(g);
 for(const i of net.ids){o.nut[i]=[3,4,0,1,2].includes(i)?.90:[5,6,7].includes(i)?.12:.65;o.waste[i]=[4,5,6].includes(i)?.8:.02;}
 o.stiff[9]=.8;
 return {g,p,e,net,o};
}
const budget={energy:.75,reserve:.2,ambient:.001,harvest:.001,fatigue:.12,metabolicActivity:1};
const sum=(a,ids)=>ids.reduce((s,i)=>s+a[i],0);
test("actual contact groups pulse and transfer existing stock conservatively, with bounded real work",()=>{
 const {g,net,o}=fixture(true),nut=o.nut.slice(),waste=o.waste.slice(),beforeN=sum(nut,net.ids),beforeW=sum(waste,net.ids);
 const v=C.perfuse(g,net,o,.75,budget,{tick:1},0,nut,waste).stats;
 assert.equal(v.candidateGroups,1);assert.equal(v.activeGroups,1);assert.equal(v.pumpCells,3);assert.ok(v.perfusedCarriers>=3);
 assert.ok(v.nutrientFlux>0&&v.wasteFlux>0&&v.underfedDelivery>0);
 assert.ok(v.cost>0&&v.cost<=.002);
 assert.ok(Math.abs(sum(nut,net.ids)-beforeN)<1e-9);assert.ok(Math.abs(sum(waste,net.ids)-beforeW)<1e-9);
 assert.equal(nut[10],o.nut[10]);assert.equal(waste[10],o.waste[10]);assert.notEqual(nut[6],o.nut[6]);
 assert.ok(nut.every(x=>x>=0&&x<=1));assert.ok(waste.every(x=>x>=0&&x<=1));
 for(const isolation of [3,7]){
  const a=o.nut.slice(),b=o.waste.slice(),stop=C.perfuse(g,net,o,.75,budget,{tick:1},isolation,a,b).stats;
  assert.equal(stop.cost,0);assert.equal(stop.activeGroups,0);assert.deepEqual(a,o.nut);assert.deepEqual(b,o.waste);
 }
 assert.equal(C.perfuse(g,net,o,.10,budget,{tick:1},0,o.nut.slice(),o.waste.slice()).stats.cost,0);
 const healthyN=o.nut.map(()=>.9),healthyW=o.waste.map(()=>.02);
 assert.equal(C.perfuse(g,net,o,.75,budget,{tick:1},0,healthyN,healthyW).stats.cost,0);
 assert.equal(C.perfuse(g,net,o,.75,budget,{tick:4},0,o.nut.slice(),o.waste.slice()).stats.activeGroups,0);
 console.log("Pressure pulse",JSON.stringify(v));
});
test("matched flow from identical stock: perfusion delivers to distal low-stock tissue; no flow without connected muscles",()=>{
 const {g,net,o}=fixture(),base=O.flow(g,net,o,.75,budget,[.5,.5,.5,.5],"stable",0),pump=O.flow(g,net,o,.75,budget,[.5,.5,.5,.5],"stable",0,null,null,null,{tick:1});
 assert.ok(pump.nut[6]>base.nut[6]);assert.ok(pump.flux>base.flux);assert.ok(pump.circulation.underfedDelivery>0);
 const without=g.map(v=>v>>3===7?23:v);assert.equal(C.groups(without,net).length,0);
 assert.equal(O.flow(without,net,o,.75,budget,[.5,.5,.5,.5],"stable",0,null,null,null,{tick:1}).circulation.nutrientFlux,0);
 console.log("Distal nutrient stock control/pump",base.nut[6],pump.nut[6],"clearance",base.clearance,pump.clearance);
});
test("real body development pays pump work; legacy bodies hydrate in place; report and public view contain telemetry",()=>{
 const {g,p,e,o}=fixture(),seed=L.create("pump-tissue",0),b=B.hydrate({...B.seed(),births:M.ids(g).length-1,grid:O.legacy(g).map(x=>chars[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,o),material:12});
 const s={...seed,energy:.75,live:{...seed.live,body:b,reserve:.2}};
 const on=B.develop(s,budget,[.5,.5,.5,.5],"stable",false,1,4,1,true,true,true,true,true,true),off=B.develop(s,budget,[.5,.5,.5,.5],"stable",false,1,4,1,true,true,true,true,true,false);
 const c=B.inspect(on.body).circulation;
 assert.ok(c.cost>0&&c.pulseCycles===1);assert.equal(B.inspect(off.body).circulation.pulseCycles,0);
 assert.ok(on.cost>=off.cost+c.cost-.0002);
 assert.deepEqual(B.hydrate(on.body).circ,on.body.circ);
 assert.deepEqual(B.hydrate(b),b);
 const full={...s,live:{...s.live,body:on.body}};
 assert.deepEqual(AriLabReport.liveReport(full,"fixture").circulation.pulseCycles,1);
 assert.equal(publicProjection(full).live.body.circ.length,12);
 const obs=P.observe(full);assert.equal(obs.circulation[4],1);
 assert.ok(Buffer.byteLength(JSON.stringify(full))<65536);
});
