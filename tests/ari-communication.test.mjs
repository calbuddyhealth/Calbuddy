import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
const life=globalThis.AriLifeRuntime,comm=globalThis.AriCommunication;
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const jsonbSize=s=>Buffer.byteLength(JSON.stringify(s).replaceAll('":','": ').replaceAll(",",", "));
function healthy(seed="owner"){return life.create(seed,0);}
function withWindow(s,a,context,visible=a?1:0,trial=0){return {...s,live:{...s.live,comm:{...s.live.comm,w:[a,context,3,visible,trial,s.tick]}}};}
test("signals are autonomous cost-bearing choices with silence, no preassigned semantic values",()=>{
  let s=healthy(),seen=new Set();assert.deepEqual(s.live.comm.q,Array(15).fill(0));
  for(let i=0;i<300;i++){
    const before=s;s=life.step(s);const w=s.live.comm.w;
    if(w&&w[5]===s.tick){seen.add(w[0]);assert.equal(s.live.comm.w[0]===0,comm.visible(s.live.comm)===0);if(w[0])assert.ok(s.live.lastCost>=comm.COST);}
    assert.ok(s.energy>=0);assert.ok(s.live.activeCycles===before.live.activeCycles+1);
  }
  assert.ok(seen.size>3&&seen.has(0));assert.equal(s.live.comm.stats.reduce((sum,row)=>sum+row[1],0),0);
  assert.ok(s.live.comm.q.some(v=>v<0));
});
test("actual helpful response reduces the initiating need and reinforces whichever pattern was chosen",()=>{
  for(const a of [1,2,3,4]){
    const s=withWindow({...healthy(),energy:.58},a,0);
    const next=life.respond(s,2,1);
    assert.ok(next.energy>s.energy);assert.ok(next.live.comm.q[a]>0);assert.equal(next.live.comm.stats[a][2],1);
    assert.equal(next.live.comm.w,null);assert.equal(next.live.comm.trace.at(-1)[4],2);
    assert.equal(life.respond(next,2,2),next); // no repeated aid in the same cycle
  }
  const s=withWindow({...healthy(),energy:.58},2,0),irrelevant=life.respond(s,3,1);
  assert.equal(irrelevant.energy,s.energy);assert.equal(irrelevant.live.comm.q[2],-comm.COST);assert.equal(irrelevant.live.comm.stats[2][2],0);
  assert.equal(irrelevant.live.comm.stats[2][1],1);
});
test("silence provides a real comparison and hidden signals cannot get delivery credit",()=>{
  let s=withWindow({...healthy(),energy:.58},0,0),q=life.respond(s,2,1);
  assert.ok(q.live.comm.q[0]>0&&q.live.comm.stats[0][2]===1);
  s=withWindow({...healthy(),energy:.58},4,0,0,1);assert.equal(comm.visible(s.live.comm),0);
  q=life.respond(s,2,1);assert.equal(q.live.comm.q[4],0);assert.equal(q.live.comm.stats[4][0],0);assert.deepEqual(q.live.comm.control[0],[1,1,1]);
  s=withWindow({...healthy(),energy:.58},4,0,1,1);
  q=life.respond(s,2,1);assert.deepEqual(q.live.comm.control[1],[1,1,1]);
});
test("unanswered windows expire with cost; hiding and thinking abort rather than assigning false failure",()=>{
  let s=withWindow(healthy(),2,1);
  for(let i=0;i<3;i++)s=life.step(s);
  assert.equal(s.live.comm.w,null);assert.equal(s.live.comm.q[7],-comm.COST);
  const original=withWindow(healthy(),2,1);
  for(const x of [life.step(original,{thinking:true}),life.step(original,{dormant:true}),life.step(original,{signalAvailable:false}),life.suspendCommunication(original,1)]){
    assert.equal(x.live.comm.w,null);assert.equal(x.live.comm.aborted,1);assert.deepEqual(x.live.comm.q,original.live.comm.q);
  }
});
test("selective real assistance makes the live policy prefer the successful pattern in repeated synthetic trials",()=>{
  function run(code){let s=healthy("owner"),counts=Array(5).fill(0);for(let i=0;i<600;i++){s=life.step(s);const w=s.live.comm.w;if(w&&w[5]===s.tick){counts[w[0]]++;if(w[0]===code&&w[1]===1)s=life.respond(s,3,s.updatedAt+1);}}return {s,counts};}
  for(const a of [2,4]){const {s,counts}=run(a);assert.equal(counts.indexOf(Math.max(...counts)),a);assert.ok(s.live.comm.q[5+a]>.03);assert.ok(s.live.comm.stats[a][2]>15);}
});
test("trial randomizes visibility independently of selected signal and expires after bounded active cycles",()=>{
  let s=life.communicationTrial(healthy("trial-seed"),true,1);const c=s.live.comm;
  assert.equal(c.trial,48);s=life.catchUp(s,8000);assert.equal(s.live.comm.trial,48);
  for(let i=0;i<48;i++)s=life.step(s);
  assert.equal(s.live.comm.trial,0);assert.ok(s.live.comm.control.flat().some(x=>x>0));
  // Across deterministic seeds, both arms of the trial must complete.
  let hidden=0,shown=0;
  for(let k=0;k<10;k++){let a=life.communicationTrial(healthy("trial-"+k),true,1);for(let i=0;i<52;i++)a=life.step(a);hidden+=a.live.comm.control[0][0];shown+=a.live.comm.control[1][0];}
  assert.ok(hidden>0&&shown>0);
});
test("field response updates actual predictor, persistence preserves weights, body and communication learning",()=>{
  let s=healthy();for(let i=0;i<400;i++)s=life.step(s);
  const a=life.respond(s,4,s.updatedAt+1);assert.notDeepEqual(a.live.pred,s.live.pred);
  const restored=life.hydrate(JSON.parse(JSON.stringify(a)),"owner",a.updatedAt);assert.deepEqual(a,restored);
  const legacy=structuredClone(a);delete legacy.live.comm;
  const migrated=life.hydrate(legacy,"owner",a.updatedAt);assert.deepEqual(migrated.live.comm,comm.seed());assert.deepEqual(migrated.live.body,a.live.body);assert.deepEqual(migrated.live.weights,a.live.weights);
  assert.ok(jsonbSize(a)<32768);
});
test("long-life upper-bound snapshot fits expanded database JSONB size cap",()=>{
  let s=healthy("worst");for(let i=0;i<500;i++)s=life.step(s);
  s.tick=1e7;s.updatedAt=1797680000000;s.contacts=1e7;s.visits.fill(1e7);s.discoveries=1e7;s.memory.fill(.1234);
  const l=s.live;l.weights.fill(-1.1234);l.pred=l.pred.map(()=>[1.1234,-.1234]);l.activation.fill(-.1234);l.lastCycleAt=s.updatedAt;
  for(const k of ["updates","thinkingCycles","thinkingSignals","activeCycles","dormantCycles","restCycles","forageCycles"])l[k]=1e7;
  for(const k of ["births","losses","specialized"])l.body[k]=1e7;
  l.body.needs.fill(.1234);l.observations=Array.from({length:10},()=>[1e7,.1234,.1234,.1234,3,2,1]);
  const c=l.comm;c.q.fill(-.1234);c.n.fill(1e7);c.stats=c.stats.map(()=>[1e7,1e7,1e7]);c.control=c.control.map(()=>[1e7,1e7,1e7]);c.trace=Array.from({length:5},()=>[1e7,4,2,1,4,-.1234,-.1234,1]);c.aborted=1e7;c.aid=1e7;c.w=[4,2,3,1,1,1e7];
  assert.ok(jsonbSize(s)<32768,"size "+jsonbSize(s));
});
test("public interaction and owner diagnostics use the same persistent global model without paid calls",()=>{
  const home=read("home.html"),lab=read("ari-artificial-life-lab.html");
  for(const html of [home,lab])assert.ok(html.indexOf("ari-communication.js")<html.indexOf("ari-life-runtime.js"));
  assert.match(home,/id="ariInteractPanel"/);assert.match(home,/data-ari-life-response="4"/);assert.doesNotMatch(home,/id="liveCommTrial"/);
  assert.match(lab,/id="liveCommTrial"/);assert.match(lab,/id="lifeLabWorkspace" hidden/);
  assert.match(read("js/ari-life-home.js"),/AriSharedLifeSession\.open\(id/);assert.match(read("js/ari-live-lab.js"),/AriSharedLifeSession\.open\(id/);
  assert.doesNotMatch(read("js/ari-communication.js"),/fetch\(|\/api\/|OPENAI_API_KEY/);
});

test("language dictionary abstains on sparse or ambiguous evidence and distinguishes actual beneficial responses",()=>{
  let s=healthy("dictionary");
  for(let i=0;i<10;i++){
    const before=withWindow({...s,energy:.58},2,0,1,1);
    s=life.respond({...before,live:{...before.live,comm:{...before.live.comm,aid:0}}},2,i+1);
    if(i===0)assert.equal(comm.dictionary(s.live.comm)[0].need,-1);
  }
  const d=comm.dictionary(s.live.comm)[0];assert.equal(d.glyph,"△");assert.equal(d.need,0);assert.equal(d.action,2);assert.equal(d.n,10);assert.deepEqual(d.visible,[10,10]);assert.deepEqual(d.muted,[0,0]);
  for(let i=0;i<5;i++){
    const before=withWindow({...s,energy:.58},2,0,0,1);
    s=life.respond({...before,live:{...before.live,comm:{...before.live.comm,aid:0}}},2,i+20);
  }
  const muted=comm.dictionary(s.live.comm)[0];assert.equal(muted.n,10);assert.deepEqual(muted.muted,[5,5]);assert.equal(muted.action,2);
  for(let i=0;i<10;i++){
    const before=withWindow({...s,live:{...s.live,fatigue:.8}},2,1);
    s=life.respond({...before,live:{...before.live,comm:{...before.live.comm,aid:0}}},3,i+30);
  }
  assert.equal(comm.dictionary(s.live.comm)[0].need,-1);
  const prior=structuredClone(s.live.comm);delete prior.e;const migrated=comm.hydrate(prior);
  assert.deepEqual(migrated.q,prior.q);assert.deepEqual(comm.dictionary(migrated),[]);
});
