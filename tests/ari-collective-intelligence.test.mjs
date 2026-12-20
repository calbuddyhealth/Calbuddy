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
const M=AriMechanogenesis,O=AriOrganogenesis,C=O.cellMind,S=O.collective,B=AriMorphogenesis,L=AriLifeRuntime;
function chain(){
 const g=Array(441).fill(0),p=[],ids=[220,0,1,2,3];ids.forEach((i,k)=>{g[i]=31;p[i]=[k===4?12:k*.95,0,0];});
 const net=M.graph(g,p),stock=O.read(g);
 for(const i of ids){stock.nut[i]=.9;stock.waste[i]=0;}
 stock.nut[220]=0;stock.waste[220]=.95;
 return {g,net,stock,ids};
}
test("signals propagate at most one contact hop per cycle, never to a disconnected cell; resolved signals extinguish",()=>{
 const {g,net,stock}=chain();let packed=S.pack(g,S.read(g));
 assert.deepEqual(net.adj[220],[0]);assert.deepEqual(net.adj[3],[]);
 for(let t=0;t<4;t++){
  const a=S.signal(g,net,stock,packed,true);packed=S.pack(g,a.next);
  assert.ok(a.channels[220][0]>.9);assert.equal(a.channels[3][0],0);
  if(t===0){assert.equal(a.channels[0][0],0);assert.equal(a.channels[1][0],0);}
  if(t===1){assert.ok(a.channels[0][0]>.6);assert.equal(a.channels[1][0],0);}
  if(t===2){assert.ok(a.channels[1][0]>.4);assert.equal(a.channels[2][0],0);}
  if(t===3){assert.ok(a.channels[2][0]>.3);assert.ok(a.channels[2][1]>.2);}
 }
 stock.nut[220]=.9;stock.waste[220]=0;
 for(let t=0;t<20;t++)packed=S.pack(g,S.signal(g,net,stock,packed,true).next);
 assert.equal(S.inspect(g,net,packed).signalingCells,0);
});
test("learned gain changes relay range and cooperation can change actual decisions and conserved nutrient flow",()=>{
 const {g,net,stock}=chain(),m=S.read(g);m.memory[220]=[63,63,32];
 m.memory[0][2]=63;const a=S.signal(g,net,stock,S.pack(g,m),true);
 m.memory[0][2]=1;const b=S.signal(g,net,stock,S.pack(g,m),true);
 assert.ok(a.channels[0][0]>b.channels[0][0]);
 // Keep individual score near a tie: cooperative information changes a real action.
 let selected=null;
 for(let q=1;q<=63;q++){
   const cm=C.read(g);cm.memory[0]=[32,32,q,32,32,3];
   const off=C.plan(g,net,stock,C.pack(g,cm),()=>.5,.9,true);
   const on=C.plan(g,net,stock,C.pack(g,cm),()=>.5,.9,true,a);
   if(off.actions[0]!==1&&on.actions[0]===1){selected={off,on};break;}
 }
 assert.ok(selected,"social message must be able to alter action");
 const budget={ambient:0,harvest:0},cue=[.5,.5,.5,.5];
 const on=O.flow(g,net,stock,.9,budget,cue,"scarcity",0,selected.on.actions,a),off=O.flow(g,net,stock,.9,budget,cue,"scarcity",0,selected.off.actions);
 assert.ok(on.coordinatedFlux>0);assert.ok(on.nut[220]>off.nut[220]);
 assert.ok(net.ids.reduce((v,i)=>v+on.nut[i],0)<=net.ids.reduce((v,i)=>v+stock.nut[i],0));
 const result=S.learn(g,net,selected.on,a,on,on),metrics=S.inspect(g,net,S.pack(g,result.state));
 assert.ok(metrics.changedDecisions>0&&metrics.cooperativeActions>0&&metrics.cooperationUpdates>0);
 assert.ok(result.cost<=.0003);
 console.log("Matched donor/recipient stock:",JSON.stringify({withNetwork:on.nut[220],withoutNetwork:off.nut[220],coordinatedFlux:on.coordinatedFlux,changed:metrics.changedDecisions}));
});
test("network trains in live runtime, survives roundtrip and never resets existing morphology or cell memory",()=>{
 let s=L.create("collective-live",0);for(let i=0;i<80;i++)s=L.step(s);
 const b=s.live.body,m=B.inspect(b).collective;assert.ok(m.messages>0&&m.cooperationUpdates>0&&m.changedDecisions>0&&m.relayedCellCycles>0);
 assert.equal(b.collective.c.length,3*m.cells);assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"collective-live",s.updatedAt),s);
 const old=structuredClone(s);delete old.live.body.collective;const migrated=L.hydrate(old,"collective-live",s.updatedAt);
 assert.equal(B.inspect(migrated.live.body).collective.cycles,0);for(const k of ["grid","mech","org","cellMind"])assert.deepEqual(migrated.live.body[k],b[k]);
 assert.deepEqual(L.step(s,{dormant:true}).live.body,b);
 const before=JSON.stringify(s),rows=L.organProbe(s),report=AriLabReport.liveReport(s,"test",[{rows}]);
 assert.equal(JSON.stringify(s),before);assert.equal(report.modelRevision,10);assert.equal(report.collectiveIntelligence.messages,m.messages);
 assert.equal(rows.filter(x=>x.label.startsWith("Collective 12-cycle")).length,3);
 assert.equal(P.observe(s,null,Date.now()).collective[2],m.messages);
 console.log("Live social counters at 80 active cycles:",JSON.stringify(m));
 console.log("Paired fixed-body stress probe:",JSON.stringify(rows.filter(x=>x.label.startsWith("Collective 12-cycle"))));
});
test("v5 restores collective memory from cloud even if a previous revision tab reports a newer timestamp",async()=>{
 const id="collective-session",store=new Map();let s=L.create(id,1000);for(let i=0;i<18;i++)s=L.step(s);
 const old=structuredClone(s);delete old.live.body.collective;old.updatedAt=s.updatedAt+1000;store.set("arixp.life.v4:"+id,JSON.stringify(old));
 const client={from(){const q={select(){return q;},eq(){return q;},maybeSingle:async()=>({data:{state:s}})};return q;}};
 const ctx=vm.createContext({Date:class extends Date{static now(){return s.updatedAt+2000;}},calbuddySupabase:client,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}});
 for(const f of ["ari-life-engine","ari-mechanogenesis","ari-organogenesis","ari-morphogenesis","ari-communication","ari-semiogenesis","ari-life-runtime","ari-life-session"])vm.runInContext(fs.readFileSync(new URL("../js/"+f+".js",import.meta.url),"utf8"),ctx);
 const session=ctx.AriLifeSession.open(id);await new Promise(setImmediate);
 assert.equal(session.getState().live.body.collective.c,s.live.body.collective.c);
 assert.ok(store.has("arixp.life.v5:"+id));store.set("arixp.life.v4:"+id,JSON.stringify({...old,updatedAt:999999999}));session.touch();assert.equal(session.getState().live.body.collective.c,s.live.body.collective.c);session.close();
});
