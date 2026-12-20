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
const life=globalThis.AriLifeRuntime,base=globalThis.AriLife;
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("existing Ari migrates in place without losing lifetime memory, identity or contacts",()=>{
  let raw=base.create("owner",0);raw=base.step(raw);raw=base.touch(raw,5000);
  const s=life.hydrate(raw,"owner",5000);
  for(const k of ["seed","tick","energy","contacts","memory","visits","growth"])assert.deepEqual(s[k],raw[k]);
  assert.equal(s.version,1);assert.equal(s.live.v,2);
  assert.equal(life.hydrate(s,"different",5000).tick,0);
});
test("actual active steps update persistent neural weights, fatigue and resource prediction deterministically",()=>{
  let a=life.create("seed",0),b=life.create("seed",0);const w=a.live.weights.slice();
  for(let i=0;i<120;i++){a=life.step(a,{thinking:i%5===0});b=life.step(b,{thinking:i%5===0});}
  assert.deepEqual(a,b);assert.notDeepEqual(a.live.weights,w);
  assert.equal(a.live.updates,120);assert.equal(a.live.thinkingCycles,24);
  assert.equal(a.live.activeCycles,a.live.restCycles+a.live.forageCycles);
  assert.ok(a.live.forageCycles>0&&a.live.restCycles>0);
  assert.ok(a.live.forecastError!==.2);
  assert.deepEqual(life.hydrate(JSON.parse(JSON.stringify(a)),"seed",a.updatedAt),a);
});
test("rest has no harvest and consumes energy; explicit ambient and reserve account for recovery",()=>{
  const s=life.create("test",0);
  const p=life.physiology(s,4,1,"stable",false,1);
  assert.equal(p.harvest,0);assert.ok(p.cost>0&&p.ambient>0);
  assert.ok(Math.abs(p.energy+p.reserve-(s.energy+s.live.reserve+p.ambient-p.cost))<.0003);
  const q=life.physiology({...s,energy:.17,live:{...s.live,reserve:.2}},4,0,"scarcity",true,1);
  assert.ok(q.reserve<.2);assert.ok(Math.abs(q.energy+q.reserve-(.17+.2+q.ambient-q.cost))<.0003);
});
test("owner's challenge is bounded in active cycles, persists across navigation and does not advance while dormant",()=>{
  let s=life.challenge(life.create("owner",0),"scarcity",1);
  s=life.step(s);assert.equal(s.live.remaining,11);const w=s.live.weights.slice();
  s=life.catchUp(s,1000000);assert.equal(s.live.remaining,11);assert.deepEqual(s.live.weights,w);assert.equal(s.live.dormantCycles,60);
  s=life.hydrate(JSON.parse(JSON.stringify(s)),"owner",s.updatedAt);
  for(let i=0;i<11;i++)s=life.step(s);assert.equal(s.live.remaining,0);assert.equal(s.live.challenge,"stable");
  assert.equal(s.live.activeCycles,12);assert.equal(s.live.updates,12);
});
test("bounded state fits the expanded 32768-byte Supabase constraint and scarce resource controller preserves energy in synthetic smoke tests",()=>{
  for(let i=0;i<32;i++){
    let s=life.create("validation-"+i,0);
    for(let t=0;t<120;t++){if(t%12===0)s=life.challenge(s,"scarcity",s.updatedAt);s=life.step(s,{thinking:t%4===0});
      assert.ok(s.energy>=0&&s.energy<=1&&s.live.reserve>=0&&s.live.reserve<=life.RESERVE_MAX);
      assert.ok(s.live.fatigue>=0&&s.live.fatigue<=1);assert.ok(s.energy>0);
    }
    assert.ok(s.live.restCycles>0&&s.live.forageCycles>0);assert.ok(Buffer.byteLength(JSON.stringify(s))<32768);
  }
});
test("malformed runtime fields are bounded, migration stays compatible with current table",()=>{
  let s=life.create("seed",0);s.live.weights=s.live.weights.map(()=>1e10);s.live.reserve=999;s.live.fatigue=-1;
  s.live.remaining=999;s.live.challenge="invalid";
  s=life.hydrate(s,"seed",0);assert.ok(s.live.weights.every(x=>x===2));assert.equal(s.live.reserve,.35);
  assert.equal(s.live.fatigue,0);assert.equal(s.live.challenge,"stable");assert.equal(s.live.remaining,0);
  assert.match(read("supabase/migrations/20261219103236_ari_life_organisms.sql"),/state ->> 'version' = '1'/);
});
test("Home and verified owner lab use the same global session, not a second specimen",()=>{
  const home=read("home.html"),lab=read("ari-artificial-life-lab.html"),gate=read("js/ari-life-lab.js");
  for(const html of [home,lab]){assert.match(html,/js\/ari-life-runtime\.js/);assert.match(html,/js\/ari-shared-life-session\.js/);}
  assert.match(read("js/ari-life-home.js"),/AriSharedLifeSession\.open\(id/);
  assert.match(read("js/ari-live-lab.js"),/AriSharedLifeSession\.open\(id/);
  assert.match(lab,/id="lifeLabWorkspace" hidden/);
  assert.ok(gate.indexOf("if(!result.ownerOnly)")<gate.indexOf("AriLiveLab?.unlock(sessionId)"));
  assert.match(gate,/AriLiveLab\?\.lock\(\)/);
  assert.doesNotMatch(home,/ari-live-lab\.js|id="liveScarcity"/);
  assert.doesNotMatch(read("js/ari-life-runtime.js"),/fetch\(|\/api\/|OPENAI_API_KEY/);
});
test("same-device session handoff preserves the real organism, learning and chat load",async()=>{
  const store=new Map(),timers=new Map(),listeners=new Map();let now=1000,idx=0;
  class Clock extends Date{static now(){return now;}}
  const context=vm.createContext({Date:Clock,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:fn=>{timers.set(++idx,fn);return idx;},clearInterval:i=>timers.delete(i),addEventListener:(k,fn)=>listeners.set(k,fn),removeEventListener:k=>listeners.delete(k)});
  for(const p of ["js/ari-life-engine.js","js/ari-mechanogenesis.js","js/ari-organogenesis.js","js/ari-morphogenesis.js","js/ari-communication.js","js/ari-semiogenesis.js","js/ari-life-runtime.js","js/ari-life-session.js"])vm.runInContext(read(p),context);
  const go=()=>{now+=4000;for(const f of timers.values())f();};
  const home=context.AriLifeSession.open("owner");home.touch();home.setMode("thinking");go();go();
  const before=home.getState();assert.equal(before.contacts,1);assert.equal(before.live.thinkingSignals,1);assert.equal(before.live.thinkingCycles,2);
  home.close();const lab=context.AriLifeSession.open("owner");
  assert.equal(lab.getState().tick,before.tick);assert.equal(lab.getState().live.updates,before.live.updates);
  lab.challenge("scarcity");go();lab.close();
  const returnHome=context.AriLifeSession.open("owner");assert.equal(returnHome.getState().live.remaining,11);assert.equal(returnHome.getState().contacts,1);go();
  assert.equal(returnHome.getState().live.remaining,10);returnHome.close();
  const other=context.AriLifeSession.open("other");assert.equal(other.getState().contacts,0);assert.equal(other.getState().live.remaining,0);other.close();assert.equal(timers.size,0);
});

test("trait selection mutates and evaluates actual lived cycles, remains bounded, excludes challenge cycles",()=>{
  let s=life.create("trait-seed",0);
  const initial=s.live.traits.slice();
  for(let i=0;i<24;i++)s=life.step(s);
  assert.equal(s.live.adaptation.phase,"variant");assert.notDeepEqual(s.live.traits,initial);
  s=life.challenge(s,"scarcity",s.updatedAt);
  for(let i=0;i<12;i++)s=life.step(s);
  assert.equal(s.live.adaptation.count,0);
  for(let i=0;i<24;i++)s=life.step(s);
  assert.equal(s.live.adaptation.generation,1);assert.equal(s.live.adaptation.accepted+s.live.adaptation.rejected,1);
  assert.ok(s.live.traits.every(x=>x>=.25&&x<=.75));
});
test("fresh device restores older cloud lifetime rather than replacing it with a newborn",async()=>{
  const store=new Map(),timers=new Map(),db=new Map();let now=20000,idx=0;
  class Clock extends Date{static now(){return now;}}
  let established=life.create("owner",0);for(let i=0;i<3;i++)established=life.step(established);
  established=life.touch(established,13000);db.set("owner",JSON.parse(JSON.stringify(established)));
  let writes=0;
  const client={from(table){assert.equal(table,"ari_life_organisms");let user,kind="read",snapshot,expected;
      const query={select(){if(kind==="read")return query;if(kind==="write"){writes++;if(expected!==String(db.get(user)?.updatedAt))return Promise.resolve({data:[]});db.set(user,snapshot);return Promise.resolve({data:[{user_id:user}]});}return Promise.resolve({data:[]});},
        eq(key,v){if(key==="user_id")user=v;else expected=v;return query;},maybeSingle:async()=>({data:db.has(user)?{state:db.get(user)}:null}),
        update(v){kind="write";snapshot=v.state;return query;}};return query;
  }};
  const context=vm.createContext({Date:Clock,calbuddySupabase:client,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:fn=>{timers.set(++idx,fn);return idx;},clearInterval:i=>timers.delete(i),addEventListener(){},removeEventListener(){}});
  for(const p of ["js/ari-life-engine.js","js/ari-mechanogenesis.js","js/ari-organogenesis.js","js/ari-morphogenesis.js","js/ari-communication.js","js/ari-semiogenesis.js","js/ari-life-runtime.js","js/ari-life-session.js"])vm.runInContext(read(p),context);
  const session=context.AriLifeSession.open("owner");await new Promise(setImmediate);
  assert.equal(session.getState().contacts,1);assert.ok(session.getState().tick>=3);assert.equal(session.getState().live.updates,3);
  assert.equal(writes,0);await session.sync();assert.equal(writes,1);
  assert.equal(db.get("owner").contacts,1);assert.equal(db.get("owner").live.updates,3);session.close();
});
