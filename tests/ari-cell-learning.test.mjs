import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-lab-report.js";
import P from "../js/ari-body-perception.js";
const M=AriMechanogenesis,O=AriOrganogenesis,C=O.cellMind,B=AriMorphogenesis,L=AriLifeRuntime;
function fixture(){
 const g=Array(441).fill(0),p=[];g[220]=31;g[0]=23;g[1]=45;
 p[220]=[0,0,0];p[0]=[.9,0,0];p[1]=[-.9,0,0];
 const net=M.graph(g,p);let stock=O.read(g);stock.nut[220]=.22;stock.nut[0]=.85;stock.nut[1]=.2;stock.waste[1]=.70;
 return {g,p,net,stock};
}
test("individual learned values cause different actions under identical observations; peer knowledge is local",()=>{
 const {g,net,stock}=fixture(),a=C.read(g),b=C.read(g),noise=()=>.5;
 a.memory[0]=[32,32,32,63,1,5];b.memory[0]=[32,32,32,1,63,5];
 const pa=C.plan(g,net,stock,C.pack(g,a),noise,.9),pb=C.plan(g,net,stock,C.pack(g,b),noise,.9);
 assert.equal(pa.actions[0],1);assert.equal(pb.actions[0],2);
 assert.ok(pa.shared>0);assert.ok(pb.shared>0);assert.ok(C.affinity(a,0,3)>C.affinity(b,0,3));
 const newborn=C.read(g);C.inherit(a,1,0);assert.equal(a.memory[1][5],0);assert.ok(a.memory[1][3]>newborn.memory[1][3]);assert.ok(a.memory[1][3]<a.memory[0][3]);assert.equal(a.t[4],1);
});
test("trend forecasts learn a predictable stress ramp and are scored against last-value persistence",()=>{
 const g=Array(441).fill(0),p=[];g[220]=15;p[220]=[0,0,0];const net=M.graph(g,p),stock=O.read(g);
 let memory=C.pack(g,C.read(g)),adaptive=0,naive=0;
 for(let i=0;i<15;i++){
   stock.nut[220]=.95-i*.05;
   const plan=C.plan(g,net,stock,memory,()=>.5,.9);
   const res=C.learn(g,net,plan,stock,[]);memory=C.pack(g,res.state);
   const stats=C.inspect(g,memory);if(i>=5){adaptive+=stats.lastForecastError;naive+=stats.lastPersistenceError;}
 }
 console.log("Predictable ramp forecast mean absolute errors:",adaptive/10,naive/10);
 assert.ok(adaptive<naive);assert.equal(C.inspect(g,memory).observations,15);
});
test("matched physiological test: learning actually changes conserved resource stock without creating nutrients",()=>{
 const {g,net,stock}=fixture();let memory=C.pack(g,C.read(g)),learn=structuredClone(stock),control=structuredClone(stock);
 for(let t=0;t<50;t++){
   const noise=(i,j)=>AriLife.noise(19,t+i,j),budget={ambient:.012,harvest:.004};
   const plan=C.plan(g,net,learn,memory,noise,.9);
   const after=O.flow(g,net,learn,.9,budget,[.8,.6,.5,.7],"stable",0,plan.actions);
   const sum=a=>net.ids.reduce((s,i)=>s+a[i],0);
   assert.ok(sum(after.nut)<=sum(learn.nut)+after.intake+.0001);
   const result=C.learn(g,net,plan,after,after.effort);memory=C.pack(g,result.state);learn={...learn,...after};
   control={...control,...O.flow(g,net,control,.9,budget,[.8,.6,.5,.7],"stable",0)};
 }
 const stats=C.inspect(g,memory),mean=a=>net.ids.reduce((s,i)=>s+a[i],0)/net.ids.length;
 assert.ok(stats.valueUpdates>0&&stats.neighborObservations>0&&stats.learnedCells>0);
 assert.equal(stats.observations,150);assert.notDeepEqual(learn.nut,control.nut);
 console.log("50-cycle local stock test:",JSON.stringify({adaptive:mean(learn.nut),passive:mean(control.nut),observations:stats.observations,updates:stats.valueUpdates,peerObservations:stats.neighborObservations}));
});
test("live organism learns, passes bounded preferences to daughters, survives migration and dormancy intact",()=>{
 let s=L.create("cellmind-live",0);for(let i=0;i<18;i++)s=L.step(s);
 const b=s.live.body,m=B.inspect(b).cellMind;
 assert.ok(m.learnedCells>0&&m.valueUpdates>0&&m.neighborObservations>0&&m.birthTransfers>0);
 assert.equal(b.cellMind.c.length,6*B.inspect(b).n);
 assert.equal(M.connected(B.geometry(b).net).size,B.inspect(b).n);
 const d=L.step(s,{dormant:true});assert.deepEqual(d.live.body,b);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"cellmind-live",s.updatedAt),s);
 const old=structuredClone(s);delete old.live.body.cellMind;
 const migrated=L.hydrate(old,"cellmind-live",s.updatedAt);assert.equal(B.inspect(migrated.live.body).cellMind.observations,0);
 assert.deepEqual(migrated.live.body.mech,b.mech);assert.deepEqual(migrated.live.body.org,b.org);assert.deepEqual(migrated.live.weights,s.live.weights);assert.equal(migrated.live.body.grid,b.grid);
 const report=AriLabReport.liveReport(s,"local");assert.equal(report.modelRevision,10);assert.equal(report.cellularIntelligence.valueUpdates,m.valueUpdates);
 assert.equal(P.observe(s,null,Date.now()).cellMind[0],m.experiencedCells);
 const before=JSON.stringify(s);assert.ok(L.organProbe(s).some(x=>x.label==="Cell learning · nutrient reserves"));assert.equal(JSON.stringify(s),before);
});
test("new local session ignores an old cached tab and restores learned cloud memory",async()=>{
 const id="cellmind-session",store=new Map();let s=L.create(id,1000);for(let i=0;i<8;i++)s=L.step(s);
 const old=structuredClone(s);delete old.live.body.cellMind;old.updatedAt=s.updatedAt+1000;
 store.set("arixp.life.v3:"+id,JSON.stringify(old));
 const client={from(){const q={select(){return q;},eq(){return q;},maybeSingle:async()=>({data:{state:s}})};return q;}};
 const ctx=vm.createContext({Date:class extends Date{static now(){return s.updatedAt+2000;}},calbuddySupabase:client,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}});
 for(const f of ["ari-life-engine","ari-mechanogenesis","ari-organogenesis","ari-morphogenesis","ari-communication","ari-semiogenesis","ari-life-runtime","ari-life-session"])vm.runInContext(fs.readFileSync(new URL("../js/"+f+".js",import.meta.url),"utf8"),ctx);
 const session=ctx.AriLifeSession.open(id);await new Promise(setImmediate);
 assert.equal(session.getState().live.body.cellMind.c,s.live.body.cellMind.c);
 assert.ok(store.has("arixp.life.v5:"+id));store.set("arixp.life.v3:"+id,JSON.stringify({...old,updatedAt:9999999}));
 session.touch();assert.equal(session.getState().live.body.cellMind.c,s.live.body.cellMind.c);session.close();
});
