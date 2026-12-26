// Disposable local replay. Never write a private state or call a provider.
import fs from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {resolve} from "node:path";
import {pathToFileURL} from "node:url";
const [file,mode="motor",count="48",scenario="stable",root="."]=process.argv.slice(2);
for(const part of ["life-engine","mechanogenesis","organogenesis","morphogenesis","communication","semiogenesis","life-runtime"])
  await import(pathToFileURL(resolve(root,"js/ari-"+part+".js")));
const L=globalThis.AriLifeRuntime,B=globalThis.AriMorphogenesis;
const source=JSON.parse(fs.readFileSync(file,"utf8")).live.state;
const cycles=Number(count);
assert.ok(Number.isInteger(cycles)&&cycles>0&&cycles<=512);
assert.ok(["stable","scarcity","shift"].includes(scenario));
let s=structuredClone(source),cost=0,harvest=0,minStock=2,coverageSum=0,zeroCoverage=0,minCoverage=1,minMuscle=Infinity,maxPollution=0,unmet=0;
let restingGaps=0,activeGaps=0,at96=null,longestGap=0,gap=0;const states=createHash("sha256"),trace=createHash("sha256"),cpu=process.cpuUsage();
for(let i=0;i<cycles;i++){
  if(scenario!=="stable"&&i===4)s=L.challenge(s,scenario,s.updatedAt);
  let improvements;
  if(mode==="economics"||mode==="motor"){
    improvements=L.economicsPolicy(s);
    if(mode==="motor")improvements={...improvements,protectMotor:true};
  }else if(mode==="baseline")improvements=null;
  else if(mode==="survival")improvements=L.selectionExperimentPolicy(s,"survival");
  else improvements=L.regulationPolicy(s,mode);
  s=L.step(s,{improvements});
  const l=s.live,f=B.capabilities(l.body);
  assert.ok(s.energy>=0&&s.energy<=1&&l.reserve>=0&&l.reserve<=L.RESERVE_MAX);
  assert.ok(f.n<=l.body.limit&&l.body.material>=0);
  cost+=l.lastCost;harvest+=l.lastHarvest;unmet+=l.met?.unmet||0;
  minStock=Math.min(minStock,s.energy+l.reserve);coverageSum+=f.cns.coverage;if(!f.cns.coverage){if(l.lastChoice===4)restingGaps++;else activeGaps++;zeroCoverage++;longestGap=Math.max(longestGap,++gap);}else gap=0;minCoverage=Math.min(minCoverage,f.cns.coverage);minMuscle=Math.min(minMuscle,f.integratedMuscle);
  if(i===95)at96={activeGaps,restingGaps,cost,stock:s.energy+l.reserve,harvest,meanCoverage:coverageSum/96,distance:l.nav.distance-source.live.nav.distance};
  maxPollution=Math.max(maxPollution,...(l.hab?.pollution||[0]));
  states.update(JSON.stringify(s));
  trace.update(JSON.stringify([s.energy,l.reserve,l.lastChoice,l.lastHarvest,l.lastCost,l.nav.distance,f.integratedMuscle,f.cns.coverage,l.body.births]));
}
const used=process.cpuUsage(cpu),l=s.live,f=B.inspect(l.body);
const row={mode,cycles,scenario,initialTick:source.tick,energy:s.energy,reserve:l.reserve,stock:s.energy+l.reserve,minStock,unmet,
  births:l.body.births-source.live.body.births,losses:l.body.losses-source.live.body.losses,cells:f.n,
  cost,harvest,distance:l.nav.distance-source.live.nav.distance,muscle:f.integratedMuscle,minMuscle,
  coverage:f.cns.coverage,meanCoverage:coverageSum/cycles,zeroCoverage,longestGap,activeGaps,restingGaps,at96,minCoverage,nutrients:f.nutrients,waste:f.waste,maxPollution,
  learning:l.economics, memory:l.developmentMemoryLab?.recorded||0,cpuSeconds:(used.user+used.system)/1e6,
  stateDigest:states.digest("hex"),bytes:Buffer.byteLength(JSON.stringify(s)),trace:trace.digest("hex").slice(0,16)};
console.log(JSON.stringify(row,(_,v)=>typeof v==="number"?Number(v.toFixed(6)):v));
