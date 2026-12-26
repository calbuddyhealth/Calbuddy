import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis;
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function mature(n=590){
 const size=n>441?1000:441,g=Array(size).fill(0),p=[],e=[],ids=[220,...Array.from({length:size},(_,i)=>i).filter(i=>i!==220)].slice(0,n),w=Math.ceil(Math.sqrt(n));
 ids.forEach((id,k)=>{g[id]=id===220?15:(((k%6)+2)*8+5);const x=k%w,y=Math.floor(k/w);p[id]=[M.quant(x-w/2+(y%2)*.42),M.quant((y-w/2)*.84),0];e[id]=.2;});
 const o=O.read(g);for(const i of ids){o.nut[i]=.65;o.stiff[i]=g[i]>>3===6?.6:0;}
 const state=L.create("mature-metabolism",0);
 const body=B.hydrate({...B.seed(),births:n-1,grid:O.legacy(g).map(x=>chars[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,o),material:12});
 return {...state,energy:0,live:{...state.live,body,reserve:0,fatigue:.1}};
}
test("opt-in forecast preserves release 40, existing R47 and stress policies",()=>{
  const s=mature(121);s.energy=.82;s.live.reserve=.17;
  const before=structuredClone(s);
  assert.equal(L.developmentPolicy(s).economics,undefined);
  assert.equal(L.regulationPolicy(s).economics,undefined);
  const plan=L.economicsPolicy(s);
  assert.ok(Number.isFinite(plan.economics.forecast));
  assert.equal(plan.localGrowth,false);
  for(const opt of [{dormant:true},{thinking:true},{environment:"shift"}])
    assert.deepEqual(L.economicsPolicy(s,opt),L.developmentPolicy(s,opt));
  assert.deepEqual(s,before);
  for(const kind of ["shift","scarcity"]){
    const t=L.challenge(s,kind,0);
    assert.deepEqual(L.economicsPolicy(t),L.developmentPolicy(t));
  }
});
test("no neural reach protects current work and stalls spending, without injecting energy",()=>{
  const s=mature(121);s.energy=.70;s.live.reserve=.12;
  const opt=L.economicsPolicy(s);
  assert.equal(opt.economics.ready,false);
  const next=L.step(s,{improvements:opt}),base=L.step(s);
  const {economics,...live}=next.live;
  assert.deepEqual({...next,live},base);
  const status=L.metabolicStatus(next);
  const change=next.energy+live.reserve-s.energy-s.live.reserve;
  assert.ok(Math.abs(change-(live.lastAmbient+live.lastHarvest-live.lastCost+status.lastUnmetDemand-status.lastOverflow))<.00031);
});
test("growth feedback requires full follow-up and cannot reward a broken trial",()=>{
  const s=mature(121);s.energy=.78;s.live.reserve=.16;
  const plan=L.economicsPolicy(s).economics;
  const next={...s,tick:s.tick+1,energy:.81};
  const trial={last:s.tick,end:next.tick,stock:.91,muscle:0,failed:true};
  s.live.economics={pending:trial};
  const fail=L.economicsOutcome(s,next,plan);
  assert.equal(fail.observed,1);assert.ok(fail.value<0);
  trial.failed=false;
  const gain=L.economicsOutcome(s,next,plan);
  assert.ok(gain.value>0);
  trial.last--;
  assert.equal(L.economicsOutcome(s,next,plan).observed,0);
});
test("interrupted feedback is discarded and a two-cycle gap vetoes positive credit",()=>{
  const s=mature(121);s.energy=.8;s.live.reserve=.2;
  const plan=L.economicsPolicy(s).economics;
  const trial={last:s.tick,end:s.tick+2,stock:.8,muscle:0,failed:false};
  s.live.economics={pending:trial};
  const first={...s,tick:s.tick+1,live:{...s.live}};
  first.live.economics=L.economicsOutcome(s,first,plan);
  assert.equal(first.live.economics.gaps,1);
  const last={...first,tick:first.tick+1};
  const outcome=L.economicsOutcome(first,last,plan);
  assert.equal(outcome.gaps,2);assert.equal(outcome.value,-.25);
  assert.equal(L.economicsOutcome({...s,tick:s.tick+1},last,plan).observed,0);
});
test("clone replay preserves energy balance, determinism, and the original snapshot",()=>{
  const s=mature(121);s.energy=.83;s.live.reserve=.18;
  const before=structuredClone(s);
  function run(){
    let a=structuredClone(s);
    for(let i=0;i<6;i++){
      const prev=a;
      a=L.step(a,{improvements:L.economicsPolicy(a)});
      const l=a.live,m=L.metabolicStatus(a);
      assert.ok(Math.abs(a.energy+l.reserve-prev.energy-prev.live.reserve-
        (l.lastAmbient+l.lastHarvest-l.lastCost+m.lastUnmetDemand-m.lastOverflow))<.00031);
      assert.ok(!l.economics.pending||l.economics.pending.end-a.tick<=8);
    }
    return a;
  }
  assert.deepEqual(run(),run());assert.deepEqual(s,before);
});
