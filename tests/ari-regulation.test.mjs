import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
const L=globalThis.AriLifeRuntime,O=globalThis.AriOrganogenesis;
test("storage redistributes positive net only and preserves the ledger",()=>{
  for(const energy of [.7,.74,.747,.8199,.84])for(const reserve of [.1,.1999,.23])for(const net of [-.02,0,.015,.1]){
    const p={energy,reserve,net,unmet:0},q=L.bankSurplus({},p);
    assert.ok(Math.abs((q.energy+q.reserve)-(energy+reserve))<1e-9);
    if(net<=0||energy<=.74||energy>.82||reserve>=.2)assert.equal(p,q);
    else assert.ok(q.reserve>reserve&&q.reserve<=.20&&q.energy>=.74&&q.reserve-reserve<=net*.35+1e-10);
  }
});
test("growth requires current surplus, recovered motor function, stock and elapsed recovery",()=>{
  const s=L.create("local-growth",0),l=s.live;
  Object.assign(l.body,{needs:[.7],material:2,limit:1000});
  const p={energy:.76,reserve:.15,net:.012,fatigue:.08};
  const f={n:900,nutrients:.9,waste:.06,integratedMuscleFraction:.5,integratedMuscle:70};
  assert.equal(L.growthReady(s,p,f),true);
  for(const patch of [{net:-.1},{energy:.6},{fatigue:.5},{reserve:.01}])assert.equal(L.growthReady(s,{...p,...patch},f),false);
  l.growthRecovery={until:20,muscles:70,stock:.89,reserve:.14};
  assert.equal(L.growthReady(s,p,f),false);l.activeCycles=20;
  assert.equal(L.growthReady(s,p,{...f,integratedMuscle:69}),false);
  assert.equal(L.growthReady(s,p,f),true);
  assert.equal(L.growthReady(s,p,{...f,n:1000}),false);
});
test("pressure backs off before reserve exhaustion and stays bounded",()=>{
  const s=L.setHabitat(L.create("recover",0),true);
  Object.assign(s.live,{reserve:.25,fatigue:.1});s.energy=.88;
  assert.equal(L.survivalLoad(s),.12);
  s.energy=.72;assert.ok(L.survivalLoad(s)>0&&L.survivalLoad(s)<.12);
  s.live.reserve=.1;assert.equal(L.survivalLoad(s),0);
  s.live.reserve=.25;s.energy=.6;assert.equal(L.survivalLoad(s),0);
});
test("R47 never stacks structural gates, never modifies canonical policy, suspends under stress",()=>{
  const s=L.create("arbitration",0);s.energy=.85;s.live.reserve=.2;
  const before=structuredClone(s);let a=0,b=0;
  for(let i=0;i<32;i++){
    const x=structuredClone(s);x.live.activeCycles=i;
    const p=L.regulationPolicy(x);
    assert.ok(!(p.remodelMode&&p.differentiationMode));
    if(p.remodelMode)a++;if(p.differentiationMode)b++;
    assert.equal(L.developmentPolicy(x).localGrowth,undefined);
  }
  assert.equal(a,2);assert.equal(b,2);
  for(const x of [{thinking:true},{dormant:true}])assert.deepEqual(L.regulationPolicy(s,"integrated",x),L.developmentPolicy(s,x));
  const stress=L.challenge(s,"scarcity",1);
  assert.deepEqual(L.regulationPolicy(stress),L.developmentPolicy(stress));
  assert.deepEqual(s,before);
  assert.throws(()=>L.step(s,{improvements:{remodelMode:"guarded",differentiationMode:"profileExact"}}),/serialize/);
});
test("partial locality is monotonic, pollution decays during recovery, no default pollution field",()=>{
  const o={h:[-7,-7,0,0,0,0,0,0,0,0,0]},access=x=>O.habitat(o,0,900,x).access;
  assert.ok(access(0)>access(.12)&&access(.12)>access(true));
  const s=L.setHabitat(L.create("pollution",0),true);
  assert.equal(L.step(s).live.hab.pollution,undefined);
  s.live.hab.pollution=[.5,0,0,0];s.energy=.4;
  const next=L.step(s,{improvements:L.regulationPolicy(s)});
  assert.deepEqual(next.live.hab.pollution,[.49,0,0,0]);
  assert.equal(s.live.hab.pollution[0],.5);
});
test("recovery reuses the real observation window and expires without a new timer",()=>{
  const s=L.create("shift-recovery",0);s.energy=.87;s.live.reserve=.2;
  s.live.observations=[[0,.8,.2,.1,0,1,0]];
  assert.deepEqual(L.regulationPolicy(s),L.developmentPolicy(s));
  s.live.observations[0][5]=0;
  assert.equal(L.regulationPolicy(s).localGrowth,true);
  assert.equal(L.regulationPolicy(s).bankSurplus,true);
  s.energy=.6;assert.equal(L.regulationPolicy(s).localGrowth,undefined);
});
test("owner probe runs three clones, leaves shared body intact and rejects signed-out use",async()=>{
  const {default:vm}=await import("node:vm"),{default:fs}=await import("node:fs");
  const nodes=new Map(),writes=[],body=L.create("compare-local",0),before=structuredClone(body);
  function element(){
    return {closest(){return null;},style:{},children:[],addEventListener(k,fn){this[k]=fn;},setAttribute(){},
      replaceChildren(){this.children=[];},append(...v){this.children.push(...v);},appendChild(v){this.append(v);},getContext(){return null;}};
  }
  function get(id){if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);}
  const ctx={TextEncoder,addEventListener(){},document:{addEventListener(){},getElementById:get,createElement:element},structuredClone,performance,setTimeout,
    localStorage:{getItem(){return null;},setItem(k,v){writes.push(JSON.parse(v));}},
    AriSharedLifeSession:{open(id){return {id,getState:()=>body,getStatus:()=>"ready",clockStats:()=>null,backgroundStatus:()=>null,close(){}};}},
    AriLife3D:{mount:()=>()=>{}}};
  for(const name of ["AriLife","AriLifeRuntime","AriMorphogenesis","AriOrganogenesis","AriSemiogenesis","AriCommunication"])ctx[name]=globalThis[name];
  ctx.window=ctx;
  vm.runInNewContext(fs.readFileSync(new URL("../js/ari-live-lab.js",import.meta.url),"utf8"),ctx);
  const run=get("liveRegulationProbe").click;
  await run();assert.equal(writes.length,0);
  ctx.AriLiveLab.unlock("test-owner");await run();
  assert.equal(writes.length,1,get("liveProbeStatus").textContent);
  assert.equal(writes[0][0].experiment,"release47-regulation-research");
  assert.ok(writes[0][0].rows.length>20);assert.deepEqual(body,before);
  await get("liveEconomicsProbe").click();
  assert.equal(writes.length,2);assert.equal(writes[1][0].experiment,"release48-energy-neural-research");
  assert.ok(writes[1][0].rows.some(r=>r.label.startsWith("R48")));
  assert.ok(writes[1][0].rows.some(r=>r.label.startsWith("R47")));
  assert.deepEqual(body,before);
  get("liveEconomicsMotor").checked=true;
  await get("liveEconomicsProbe").click();
  assert.equal(writes[2][0].experiment,"release48-motor-protection");
  assert.deepEqual(body,before);
  const pending=get("liveEconomicsProbe").click();ctx.AriLiveLab.lock();await pending;assert.equal(writes.length,3);
});
