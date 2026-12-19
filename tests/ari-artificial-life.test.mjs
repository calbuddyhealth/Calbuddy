import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import "../js/ari-life-engine.js";
import {handleLifeLab,lifeLabConfiguration,parseLifeStrategy} from "../server/ari-life-lab.js";
const life=globalThis.AriLife;
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");

test("account genomes are reproducible and independent",()=>{
  assert.equal(life.create("one",0).seed,life.create("one",0).seed);
  assert.notEqual(life.create("one",0).seed,life.create("two",0).seed);
  assert.deepEqual(life.create("one",0),life.hydrate(life.create("two",0),"one",0));
});
test("simulation is deterministic, bounded, and adaptive in a shifted world",()=>{
  let a=life.create("a",0),b=life.create("a",0);
  for(let i=0;i<240;i++){a=life.step(a,{scenario:"shift"});b=life.step(b,{scenario:"shift"});}
  assert.deepEqual(a,b);
  for(const v of [a.energy,a.stability,a.curiosity,a.growth,a.predictionError,...a.memory])assert.ok(v>=0&&v<=1);
  assert.ok(a.memory.some(x=>x!==.5));
  assert.equal(a.visits.reduce((x,y)=>x+y,0)>0,true);
  assert.deepEqual(life.suite("a","shift","adaptive",5),life.suite("a","shift","adaptive",5));
});
test("offline time is bounded and dormant; touch changes synthetic state",()=>{
  const a=life.create("a",0),b=life.catchUp(a,86400000);
  assert.equal(b.tick,60);assert.equal(b.lastAction,"rest");assert.equal(b.updatedAt,86400000);
  assert.equal(life.touch(b,86400001).contacts,1);
  const invalid=life.hydrate({...a,energy:999,stability:-3,memory:[null,4,-2]},"a",10);
  assert.equal(invalid.energy,1);assert.equal(invalid.stability,0);
  assert.deepEqual(invalid.memory,[.5,1,0,.5]);
});
test("home swaps both actual canvases for legacy PNGs without exposing the lab to members",()=>{
  const html=read("home.html"),home=read("js/home.js"),auth=read("js/app-health-nav.js");
  assert.match(html,/<canvas id="ariHeroCanvas"/);assert.match(html,/<canvas id="ariThinkingSequence"/);
  assert.doesNotMatch(html,/assets\/ari\/.*\.png/);assert.doesNotMatch(home,/ari-thinking-\d+\.png|ari-idle-.*\.png/);
  assert.match(html,/href="ari-artificial-life-lab\.html"[^>]*data-ari-owner-only hidden aria-hidden="true"/);
  assert.match(auth,/verifyOwnerSession/);
  assert.match(read("js/ari-life-home.js"),/arixp\.life\.v1:/);
  assert.doesNotMatch(read("js/ari-life-home.js"),/api\/|AI_GATEWAY|OPENAI_API_KEY/);
});
test("owner lab uses server auth and only allows dedicated pass configuration",()=>{
  const endpoint=read("api/ari-owner-intelligence-controls.js");
  assert.ok(endpoint.indexOf("if (!authorization?.authorized)")<endpoint.indexOf('req.query?.life_lab'));
  assert.match(read("ari-artificial-life-lab.html"),/id="lifeLabWorkspace" hidden/);
  assert.equal(lifeLabConfiguration({AI_GATEWAY_API_KEY:"general",ARI_LIFE_TOKEN_PASS_MODEL:"zai/model"}).tokenPass,false);
  assert.equal(lifeLabConfiguration({ARI_LIFE_TOKEN_PASS_KEY:"scoped",ARI_LIFE_TOKEN_PASS_MODEL:"zai/model"}).tokenPass,true);
  assert.throws(()=>parseLifeStrategy("execute arbitrary code"));
});
function mockRes(){return {code:0,payload:null,status(n){this.code=n;return this;},json(v){this.payload=v;return this;}};}
test("model comparator makes only requested bounded calls and never falls back",async()=>{
  const calls=[],env={OPENAI_API_KEY:"test-openai",ARI_LIFE_TOKEN_PASS_KEY:"test-pass",ARI_LIFE_TOKEN_PASS_MODEL:"zai/model"};
  const fetchImpl=async(url,init)=>{calls.push([url,JSON.parse(init.body)]);return {ok:true,json:async()=>url.includes("openai.com")?{output_text:"adaptive",usage:{input_tokens:10,output_tokens:1}}:{choices:[{message:{content:"cautious"}}]}};
  };
  const res=mockRes();await handleLifeLab({method:"POST",body:{scenario:"shift",source:"both",prompt:"private info"}},res,{env,fetchImpl});
  assert.equal(res.code,200);assert.equal(calls.length,2);assert.match(calls[1][0],/ai-gateway\.vercel\.sh/);
  assert.doesNotMatch(JSON.stringify(calls),/private info/);assert.deepEqual(res.payload.strategies.map(x=>x.strategy),["adaptive","cautious"]);
  const denied=mockRes();await handleLifeLab({method:"POST",body:{scenario:"shift",source:"token_pass"}},denied,{env:{},fetchImpl});
  assert.equal(denied.code,503);assert.equal(calls.length,2);
});
