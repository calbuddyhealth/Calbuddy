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
  const a=S.signal(g,net,stock,packed,true,1,{efficient:false});packed=S.pack(g,a.next);
  assert.ok(a.channels[220][0]>.9);assert.equal(a.channels[3][0],0);
  if(t===0){assert.equal(a.channels[0][0],0);assert.equal(a.channels[1][0],0);}
  if(t===1){assert.ok(a.channels[0][0]>.6);assert.equal(a.channels[1][0],0);}
  if(t===2){assert.ok(a.channels[1][0]>.4);assert.equal(a.channels[2][0],0);}
  if(t===3){assert.ok(a.channels[2][0]>.3);assert.ok(a.channels[2][1]>.2);}
 }
 stock.nut[220]=.9;stock.waste[220]=0;
 for(let t=0;t<20;t++)packed=S.pack(g,S.signal(g,net,stock,packed,true,1,{efficient:false}).next);
 assert.equal(S.inspect(g,net,packed).signalingCells,0);
});
test("learned gain changes relay range and cooperation can change actual decisions and conserved nutrient flow",()=>{
 const {g,net,stock}=chain(),m=S.read(g);m.memory[220]=[63,63,256,256];
 m.memory[0][2]=511;const a=S.signal(g,net,stock,S.pack(g,m),true,1,{efficient:false});
 m.memory[0][2]=1;const b=S.signal(g,net,stock,S.pack(g,m),true,1,{efficient:false});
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
 assert.equal(b.collective.c.length,5*m.cells);assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"collective-live",s.updatedAt),s);
 const old=structuredClone(s);delete old.live.body.collective;const migrated=L.hydrate(old,"collective-live",s.updatedAt);
 assert.equal(B.inspect(migrated.live.body).collective.cycles,0);for(const k of ["grid","mech","org","cellMind"])assert.deepEqual(migrated.live.body[k],b[k]);
 assert.deepEqual(L.step(s,{dormant:true}).live.body,b);
 const before=JSON.stringify(s),rows=L.organProbe(s),report=AriLabReport.liveReport(s,"test",[{rows}]);
 assert.equal(JSON.stringify(s),before);assert.equal(report.modelRevision,16);assert.equal(report.collectiveIntelligence.messages,m.messages);
 assert.equal(rows.filter(x=>x.label.startsWith("Collective 12-cycle")).length,3);assert.equal(rows.filter(x=>x.label.startsWith("Neural efficiency")).length,5);
 assert.equal(P.observe(s,null,Date.now()).collective[2],m.messages);
 console.log("Live social counters at 80 active cycles:",JSON.stringify(m));
 console.log("Paired fixed-body stress probe:",JSON.stringify(rows.filter(x=>x.label.startsWith("Collective 12-cycle"))));
});
test("v8 restores genome and collective memory from cloud even if a previous revision tab reports a newer timestamp",async()=>{
 const id="collective-session",store=new Map();let s=L.create(id,1000);for(let i=0;i<18;i++)s=L.step(s);
 const old=structuredClone(s);delete old.live.body.genetics;delete old.live.eco;old.updatedAt=s.updatedAt+1000;store.set("arixp.life.v7:"+id,JSON.stringify(old));
 const client={from(){const q={select(){return q;},eq(){return q;},maybeSingle:async()=>({data:{state:s}})};return q;}};
 const ctx=vm.createContext({Date:class extends Date{static now(){return s.updatedAt+2000;}},calbuddySupabase:client,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}});
 for(const f of ["ari-life-engine","ari-mechanogenesis","ari-organogenesis","ari-morphogenesis","ari-communication","ari-semiogenesis","ari-life-runtime","ari-life-session"])vm.runInContext(fs.readFileSync(new URL("../js/"+f+".js",import.meta.url),"utf8"),ctx);
 const session=ctx.AriLifeSession.open(id);await new Promise(setImmediate);
 assert.equal(session.getState().live.body.collective.c,s.live.body.collective.c);assert.equal(session.getState().live.body.genetics.c,s.live.body.genetics.c);
 assert.ok(store.has("arixp.life.v8:"+id));store.set("arixp.life.v7:"+id,JSON.stringify({...old,updatedAt:999999999}));session.touch();assert.equal(session.getState().live.body.collective.c,s.live.body.collective.c);assert.equal(session.getState().live.body.genetics.c,s.live.body.genetics.c);session.close();
});
test("revision 11 migrates prior signals and learned gain, then retains sub-revision-10 reward increments",()=>{
 const {g,net,stock}=chain(),ids=M.ids(g),A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
 const old={v:1,c:ids.map(i=>i===220?"__g":i===0?"AAp":"AAg").join(""),t:[8,100,12,10,3,-.02,.0003,.02,.03,5]};
 const migrated=S.pack(g,S.read(g,old)),state=S.read(g,migrated);
 assert.equal(migrated.v,3);assert.equal(migrated.c.length,5*ids.length);
 assert.deepEqual(state.t.slice(0,10),old.t);assert.equal(state.t[13],0);
 assert.ok(Math.abs((state.memory[0][2]-256)/255-(A.indexOf("p")-32)/31)<.004);
 // A tiny expenditure without any observed relief was rounded to neutral in v1.
 let raw=S.pack(g,S.read(g,{...old,c:ids.map(i=>i===220?"__g":"AAg").join("")}));
 for(let t=0;t<5;t++){
   const social=S.signal(g,net,stock,raw,true,.9);
   const plan=C.plan(g,net,stock,C.pack(g,C.read(g)),()=>.5,.9,true,social);
   plan.actions[0]=2;plan.individual[0]=2;
   const effort=[];effort[0]=.004;
   const learned=S.learn(g,net,plan,social,stock,{effort});
   raw=S.pack(g,learned.state);
 }
 const result=S.read(g,raw),metrics=S.inspect(g,net,raw);
 assert.ok(result.memory[0][2]<256,"small negative credit must persist, rather than stay neutral");
 assert.ok(metrics.cooperationUpdates>3&&metrics.relayUpdates>0&&metrics.precisionCycles===5);
 // Deterministic roundtrip retains both learned values and all counters.
 assert.deepEqual(S.pack(g,S.read(g,raw)),raw);
});
test("energy shortage throttles optional exchange and network overhead, not core flow; learned relay changes real contact conductance",()=>{
 const {g,net,stock}=chain(),state=S.read(g);state.memory[220]=[63,63,256,511];state.memory[0][3]=511;
 const raw=S.pack(g,state),high=S.signal(g,net,stock,raw,true,.9),low=S.signal(g,net,stock,raw,true,.25);
 assert.ok(high.throttle>low.throttle&&high.remote[0][0]>low.remote[0][0]);
 state.memory[220][3]=1;state.memory[0][3]=1;
 const weak=S.signal(g,net,stock,S.pack(g,state),true,.9);
 assert.ok(high.remote[0][0]>weak.remote[0][0]);assert.ok(S.affinity(high,0,4)>S.affinity(weak,0,4));
 const policy=[];policy[0]=1;
 const budget={ambient:0,harvest:0},cue=[.5,.5,.5,.5];
 const hf=O.flow(g,net,stock,.9,budget,cue,"stable",0,policy,high),lf=O.flow(g,net,stock,.25,budget,cue,"stable",0,policy,low);
 assert.ok(hf.coordinatedFlux>lf.coordinatedFlux&&lf.flux>0);
 const a=C.plan(g,net,stock,C.pack(g,C.read(g)),()=>.5,.9,true,high),b=C.plan(g,net,stock,C.pack(g,C.read(g)),()=>.5,.25,true,low);
 assert.ok(S.learn(g,net,a,high,hf,hf).cost>=S.learn(g,net,b,low,lf,lf).cost);
});

test("sparse routing retains urgent requests, limits duplicate traffic, and skips only weak learned-cost contacts",()=>{
 const {g,net,stock}=chain(),m=S.read(g);
 m.memory[220]=[63,63,256,1];m.memory[0][3]=1;
 let a=S.signal(g,net,stock,S.pack(g,m),true,.9,{tick:0});
 assert.ok(a.remote[0][0]>.3,"urgent traffic bypasses weak-route pruning");
 m.memory[220]=[14,0,256,1];
 a=S.signal(g,net,stock,S.pack(g,m),true,.9,{tick:0});
 assert.equal(a.remote[0][0],0);assert.ok(a.pruned>0);
 // Dense contact cluster: sparse selects the winning two channels instead of every active contact.
 const gg=Array(441).fill(0),p=[],ids=[220,0,1,2,3,4,5,6,7,8,9,10];
 ids.forEach((i,k)=>{gg[i]=31;p[i]=[.1*Math.cos(k),.1*Math.sin(k),0];});
 const nn=M.graph(gg,p),ss=O.read(gg),mm=S.read(gg);
 ids.forEach(i=>{ss.nut[i]=.9;ss.waste[i]=0;mm.memory[i]=[20,20,256,256];});
 let sparse=S.signal(gg,nn,ss,S.pack(gg,mm),true,.9,{tick:0}),dense=S.signal(gg,nn,ss,S.pack(gg,mm),true,.9,{tick:0,efficient:false});
 assert.ok(sparse.messages<dense.messages&&sparse.inhibited>0);
 assert.ok(sparse.messages<=2*ids.length);
 const resting=S.signal(gg,nn,ss,S.pack(gg,mm),true,.9,{tick:0,rest:true});
 assert.ok(resting.throttle<sparse.throttle);
});

test("revision 12 carries forward v2 bytes, forecasts rising stress, and triggers local paid reflex without messages",()=>{
 const {g,net,stock}=chain(),before=S.pack(g,S.read(g));
 const v2={v:2,c:before.c,t:before.t.slice(0,14)};
 assert.deepEqual(S.pack(g,S.read(g,v2)),before);
 const cm=C.read(g);
 // Near-threshold local deficit; prior trend was closer to actual stress than persistence.
 stock.nut[220]=.58;stock.nut[0]=.9;stock.waste[220]=0;
 cm.memory[220]=[10,40,32,32,32,4];
 const a=S.signal(g,net,stock,before,true,.9,{tick:0,cellMind:C.pack(g,cm)});
 assert.ok(a.warnings>0&&a.channels[220][0]>0);
 stock.nut[220]=0;stock.waste[220]=.9;
 const neutral=S.signal(g,net,stock,before,true,.9,{tick:1});
 assert.equal(neutral.messages,0);
 const plan=C.plan(g,net,stock,C.pack(g,cm),()=>.5,.9,true,neutral);
 assert.equal(plan.actions[220],2);assert.equal(plan.actions[0],1);assert.ok(plan.reflexes>=2);
 const next=O.flow(g,net,stock,.9,{ambient:0,harvest:0},[.5,.5,.5,.5],"scarcity",0,plan.actions,neutral);
 const sum=xs=>net.ids.reduce((v,i)=>v+xs[i],0);
 assert.ok(sum(next.nut)<=sum(stock.nut));assert.ok(next.waste[220]<stock.waste[220]);
});
