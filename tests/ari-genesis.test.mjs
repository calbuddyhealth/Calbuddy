import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
import "../js/ari-genesis-engine.js";

const genesis=globalThis.AriGenesis;
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const config={seed:"genesis-001",scenario:"novel",generations:10,population:12,replicates:8};
const result=genesis.run(config);
test("trajectories are reproducible, budgets are equal and bounded",()=>{
  assert.deepEqual(genesis.run(config),result);
  assert.equal(result.trainingEpisodesPerLearnedTreatment,240);
  assert.equal(result.rows.length,6);
  assert.equal(result.generations.length,10);
  const max=genesis.options({generations:999,population:999,cycles:999,replicates:999,scenario:"arbitrary"});
  assert.deepEqual([max.generations,max.population,max.cycles,max.replicates,max.scenario],[20,16,180,12,"novel"]);
});
test("all specimens share held-out worlds, and training never receives holdout seeds",()=>{
  for(const row of result.rows){
    assert.deepEqual(row.trials.map(({seed,scenario})=>({seed,scenario})),result.testWorlds);
    for(const trial of row.trials){
      assert.match(trial.seed,/:holdout:/);
      assert.ok(trial.yield>=0&&trial.yield<=1);
      assert.ok(trial.meanEnergy>=0&&trial.meanEnergy<=1);
      assert.equal(trial.actions.reduce((a,b)=>a+b,0),trial.cyclesCompleted);
      assert.ok(trial.cyclesCompleted<=result.config.cycles);
      if(trial.trajectory)assert.equal(trial.trajectory.length,trial.cyclesCompleted);
    }
  }
  const others=genesis.run({...config,scenario:"scarcity",replicates:3});
  assert.deepEqual(others.weights,result.weights);
  assert.deepEqual(others.generations,result.generations);
  assert.ok(result.testWorlds.every(x=>x.scenario==="novel"));
});
test("neural weights actually learn, evolved weights mutate within limits, held-out policies are frozen",()=>{
  assert.notDeepEqual(result.weights.neural,result.weights.initial);
  assert.notDeepEqual(result.weights.evolution,result.weights.initial);
  for(const w of Object.values(result.weights)){
    assert.equal(w.length,93);assert.ok(w.every(n=>Number.isFinite(n)&&Math.abs(n)<=4));
  }
  const w=result.weights.neural.slice(),before=w.slice();
  genesis.episode({seed:"other",scenario:"novel",cycles:120,kind:"neural",weights:w,trace:true});
  assert.deepEqual(w,before);
  const step=genesis.sensors(19,0,"novel",.72);assert.equal(step.length,5);
  assert.ok(step.every(v=>v>=0&&v<=1));
});
test("reference controls are reported even if they beat trained policies",()=>{
  const byKind=Object.fromEntries(result.rows.map(r=>[r.kind,r.metrics]));
  assert.ok(byKind.neural.yield>byKind.untrained.yield);
  assert.ok(byKind.cue.yield>byKind.neural.yield,"default seed demonstrates a simple rule can win");
  assert.ok(byKind.adaptive.yield>byKind.evolution.yield,"default seed reports evolutionary failure rather than hiding it");
});
test("actual worker script produces progress and test results offline",()=>{
  const messages=[],context=vm.createContext({postMessage:m=>messages.push(m)});
  context.self=context;context.importScripts=path=>{assert.match(path,/ari-genesis-engine\.js/);vm.runInContext(read("js/ari-genesis-engine.js"),context);};
  vm.runInContext(read("js/ari-genesis-worker.js"),context);
  context.onmessage({data:{type:"run",config:{generations:3,population:6,replicates:3,cycles:60}}});
  assert.equal(messages.filter(m=>m.type==="progress").length,3);
  assert.equal(messages.at(-1).type,"result");assert.equal(messages.at(-1).result.rows.length,6);
});
test("owner gate, worker cancellation, scoped exports, and unchanged public behavior",()=>{
  const html=read("ari-artificial-life-lab.html"),lab=read("js/ari-life-lab.js"),ui=read("js/ari-genesis-lab.js");
  assert.match(html,/<section id="lifeLabWorkspace" hidden>/);
  assert.match(html,/id="genesisRun" type="button" disabled/);
  assert.ok(lab.indexOf('if(!result.ownerOnly)')<lab.indexOf('AriGenesisLab?.unlock(sessionId)'));
  assert.match(lab,/AriGenesisLab\?\.lock\(\)/);
  assert.match(ui,/if\(!owner\|\|worker\)return/);
  assert.match(ui,/worker.terminate\(\)/);
  assert.match(ui,/arixp.owner.genesis.v1:/);
  assert.doesNotMatch(ui,/\bfetch\(|OPENAI_API_KEY|\/api\//);
  assert.doesNotMatch(read("home.html"),/ari-genesis/);
  assert.doesNotMatch(read("js/ari-life-home.js"),/ari-genesis/i);
});
