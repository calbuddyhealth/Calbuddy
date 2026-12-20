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
const life=globalThis.AriLifeRuntime,semi=globalThis.AriSemiogenesis,comm=globalThis.AriCommunication;
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const size=s=>Buffer.byteLength(JSON.stringify(s).replaceAll('":','": ').replaceAll(",",", "));
function create(id="jose"){return life.create(id,0);}
function teach(s,sign,target,n=3){for(let j=0;j<n;j++){s=life.receiveSign(s,sign,1,s.updatedAt+1);s=life.revealSign(s,target,s.updatedAt+1);}return s;}
test("sign input changes no physiology by itself, learns actual subsequent events independently per account",()=>{
  let a=create("a"),b=create("b");
  let first=life.receiveSign(a,"g:12",0,1);
  assert.equal(first.energy,a.energy);assert.equal(first.live.fatigue,a.live.fatigue);assert.equal(first.live.semi.p[3],-1);
  for(let i=0;i<4;i++){
    a=life.receiveSign(a,"g:12",0,a.updatedAt+1);a=life.respond(a,2,a.updatedAt+1);a=life.step(a);
    b=life.receiveSign(b,"g:12",0,b.updatedAt+1);b=life.respond(b,3,b.updatedAt+1);b=life.step(b);
  }
  assert.equal(semi.estimate(a.live.semi,semi.token("g:12")).guess,2);
  assert.equal(semi.estimate(b.live.semi,semi.token("g:12")).guess,3);
  assert.equal(semi.estimate(a.live.semi,semi.token("g:21")).guess,-1);
  assert.equal(a.live.semi.m[3],1);assert.equal(b.live.semi.m[3],1);
});
test("a tap rhythm and an arbitrary Unicode word are independent, no raw typed word is saved",()=>{
  let s=create();assert.ok(semi.token("t:energía"));assert.equal(semi.token("t:ENERGÍA"),semi.token("t:energía"));
  assert.notEqual(semi.token("g:11"),semi.token("r:ss"));assert.equal(semi.token("g:123"),null);
  s=teach(s,"t:energía",2,4);s=teach(s,"r:sls",1,4);
  assert.equal(semi.estimate(s.live.semi,semi.token("t:energía"),1).guess,2);assert.equal(semi.estimate(s.live.semi,semi.token("r:sls"),1).guess,1);
  assert.ok(!JSON.stringify(s).includes("energía"));
});
test("real teaching locks recognition before reveal; blind recall never changes memory or biases live decisions",()=>{
  let s=teach(create(),"g:23",3,5);
  const old=s.live.semi.l,heard=life.receiveSign(s,"g:23",2,s.updatedAt+1);
  assert.equal(heard.live.semi.p[3],3);assert.equal(heard.live.semi.h,null);
  // The target is not an argument to the learner; alternative reveals cannot change its committed guess.
  const correct=life.revealSign(heard,3,heard.updatedAt+1),wrong=life.revealSign(heard,1,heard.updatedAt+1);
  assert.equal(correct.live.semi.l,old);assert.equal(wrong.live.semi.l,old);
  assert.equal(correct.live.semi.m[6],1);assert.equal(wrong.live.semi.m[6],0);
  assert.equal(correct.live.semi.last[2],wrong.live.semi.last[2]);
  const unknown=life.revealSign(life.receiveSign(s,"g:44",2,s.updatedAt+1),0,s.updatedAt+2);
  assert.equal(unknown.live.semi.m[7],1);assert.equal(unknown.live.semi.l,old);
});
test("arbitrary sector mappings remain recognizable in a shifted environment and remain reversible after contradictory outcomes",()=>{
  let s=teach(create(),"g:1",3,5);s=teach(s,"g:2",0,5);s=teach(s,"g:3",1,5);s=teach(s,"g:4",2,5);
  const before=s.live.semi.l,mapping=[3,0,1,2];s=life.challenge(s,"shift",s.updatedAt+1);
  for(let j=0;j<32;j++){let index=j%4;s=life.receiveSign(s,"g:"+(index+1),2,s.updatedAt+1);s=life.revealSign(s,mapping[index],s.updatedAt+1);}
  assert.equal(s.live.semi.m[5],32);assert.equal(s.live.semi.m[6],32);assert.equal(s.live.semi.l,before);
  for(let j=0;j<16;j++)s=teach(s,"g:1",2,1);
  assert.equal(semi.estimate(s.live.semi,semi.token("g:1"),1).guess,2);
});
test("normal learned spatial input changes actual foraging decisions without overriding energy safety",()=>{
  let changes=0;
  for(let i=0;i<40;i++){
    let s=create("spatial-"+i);for(let j=0;j<90;j++)s=life.step(s);
    // Pick the best alternate via a distinct learned cue. No forced sector.
    const baseline=life.step(s);const desired=(baseline.live.lastChoice+1)%4;
    s=teach(s,"g:32",desired,5);
    const heard=life.receiveSign(s,"g:32",0,s.updatedAt+1);assert.equal(heard.live.semi.h[0],desired);
    const next=life.step(heard);if(next.live.lastChoice===desired&&baseline.live.lastChoice!==desired)changes++;
    assert.equal(heard.energy,s.energy);assert.ok(next.energy>=0);
  }
  assert.ok(changes>0,"learned cue must affect actual action selection");
  const s=teach(create("low"),"g:2",0,4),a={...s,energy:.05,live:{...s.live,reserve:.05}},heard=life.receiveSign(a,"g:2",0,1);
  assert.equal(life.step(heard).live.lastChoice,life.step(a).live.lastChoice);
});
test("no response is a genuine learned outcome; interrupted experiences are not counted",()=>{
  let s=create();s=life.receiveSign(s,"g:4",0,1);
  const interrupted=life.step(s,{signalAvailable:false});assert.equal(interrupted.live.semi.p,null);assert.equal(interrupted.live.semi.m[1],0);
  const dormant=life.catchUp(s,8000);assert.equal(dormant.live.semi.p,null);assert.equal(dormant.live.semi.m[1],0);
  for(let j=0;j<3;j++)s=life.step(s);
  assert.equal(s.live.semi.last[3],0);assert.equal(s.live.semi.m[1],1);
});
test("compound output is a learned choice and costs more; muted combinations cannot train",()=>{
  let s=create("sequence");let emitted=0,helpful=0;
  for(let i=0;i<1800;i++){
    s=life.step(s);const w=s.live.comm.w;if(w&&w[5]===s.tick&&w[6]){emitted++;assert.ok(s.live.lastCost>=comm.COST+comm.EXTRA);}
    // Synthetic test user selectively supports a recovery signal with an extension.
    if(w&&w[1]===1&&w[0]===2&&w[6]===3){s=life.respond(s,3,s.updatedAt+1);helpful++;}
  }
  assert.ok(emitted>0&&helpful>0);
  const choices=comm.combinations(s.live.comm),learned=choices.find(x=>x.need===1&&x.first===2&&x.second===3);
  assert.ok(learned&&learned.value>0&&learned.count>2);
  const muted={...s,live:{...s.live,comm:{...s.live.comm,w:[2,1,3,0,1,s.tick,3]}}},after=life.respond(muted,1,s.updatedAt+1);
  assert.deepEqual(comm.sequence(muted.live.comm),[]);assert.equal(after.live.comm.c,muted.live.comm.c);
});
test("lexicon capacity and migration preserve organism; persisted learned vocabulary survives hydration",()=>{
  let s=create();for(let i=0;i<semi.MAX+9;i++)s=teach(s,"t:word"+i,i%4,4);
  assert.equal(semi.inspect(s.live.semi).length,semi.MAX);
  assert.deepEqual(life.hydrate(JSON.parse(JSON.stringify(s)),"jose",s.updatedAt),s);
  const prior=structuredClone(s);delete prior.live.semi;delete prior.live.comm.c;
  const migrated=life.hydrate(prior,"jose",s.updatedAt);
  assert.deepEqual(migrated.live.semi,semi.seed());assert.deepEqual(migrated.live.body,s.live.body);assert.deepEqual(migrated.live.weights,s.live.weights);assert.deepEqual(migrated.live.comm.q,s.live.comm.q);
  assert.ok(size(s)<32768);
  const long=structuredClone(s);long.tick=1e7;long.updatedAt=1797680000000;long.live.weights.fill(-1.1234);long.live.semi.m.fill(1e7);long.live.semi.p=[semi.token("g:12"),0,3,4,100];long.live.semi.last=[semi.token("r:sls"),2,3,3,100];long.live.comm.n.fill(1e7);long.live.comm.stats=long.live.comm.stats.map(()=>[1e7,1e7,1e7]);assert.ok(size(long)<32768);
});
test("same account handoff persists sign learning and fresh account has no vocabulary",()=>{
  const storage=new Map(),timers=new Map();let clock=1000,index=0;class DateMock extends Date{static now(){return clock;}}
  const c=vm.createContext({Date:DateMock,localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:fn=>{timers.set(++index,fn);return index;},clearInterval:i=>timers.delete(i),addEventListener(){},removeEventListener(){}});
  for(const p of ["ari-life-engine","ari-mechanogenesis","ari-organogenesis","ari-morphogenesis","ari-communication","ari-semiogenesis","ari-life-runtime","ari-life-session"])vm.runInContext(read("js/"+p+".js"),c);
  let session=c.AriLifeSession.open("owner");for(let i=0;i<4;i++)assert.equal(session.signTrial("g:14",3),true);
  session.close();clock+=1000;session=c.AriLifeSession.open("owner");
  assert.equal(session.signTrial("g:14",3,true),true);assert.equal(session.getState().live.semi.m[6],1);session.close();
  const another=c.AriLifeSession.open("different");assert.equal(another.getState().live.semi.l,"");another.close();
});
test("public sign interaction and owner-only diagnostics use same runtime; migration preserves row isolation",()=>{
  const home=read("home.html"),lab=read("ari-artificial-life-lab.html");
  for(const html of [home,lab])assert.ok(html.indexOf("ari-semiogenesis.js")<html.indexOf("ari-life-runtime.js"));
  assert.match(home,/ariSemiExchange/);assert.doesNotMatch(home,/liveSemiLexicon/);assert.match(lab,/liveSemiLexicon/);
  assert.match(lab,/id="lifeLabWorkspace" hidden/);
  assert.match(read("js/ari-live-lab.js"),/owner:true/);assert.doesNotMatch(read("js/ari-life-home.js"),/owner:true/);
  assert.doesNotMatch(read("js/ari-semiogenesis.js"),/fetch\(|\/api\/|OPENAI_API_KEY/);
  assert.match(read("supabase/migrations/20261219120640_ari_semiogenesis_snapshot_capacity.sql"),/8192/);
});

test("learned event anticipation affects actual choices, not energy directly, and cannot affect hidden or critical cycles",()=>{
  let changes=0,eligible=0;
  for(let i=0;i<32;i++){
    let s=create("event-"+i);
    for(let j=0;j<4;j++){s=life.receiveSign(s,"t:recovery",0,s.updatedAt+1);s=life.respond({...s,live:{...s.live,comm:{...s.live.comm,aid:0}}},3,s.updatedAt+1);}
    s={...s,energy:.69+(i%5)*.025,live:{...s.live,reserve:.24,fatigue:.12+(i%8)*.05}};
    const heard=life.receiveSign(s,"t:recovery",0,s.updatedAt+1);
    assert.equal(heard.energy,s.energy);
    assert.equal(heard.live.semi.p[3],3);
    const baseline=life.step(s),actual=life.step(heard);
    eligible+=actual.live.languageEffects[0]-s.live.languageEffects[0];
    if(actual.live.lastChoice!==baseline.live.lastChoice){
      changes++;assert.equal(actual.live.languageEffects[1],s.live.languageEffects[1]+1);
    }
    const hidden=life.step(heard,{signalAvailable:false}),hiddenBaseline=life.step(s,{signalAvailable:false});
    assert.equal(hidden.live.lastChoice,hiddenBaseline.live.lastChoice);
    const critical={...heard,energy:.02,live:{...heard.live,reserve:.02}};
    assert.equal(life.step(critical).live.languageEffects[0],critical.live.languageEffects[0]);
  }
  assert.ok(eligible>0);assert.ok(changes>0);
});
