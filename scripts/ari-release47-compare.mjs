// Compare private reports locally against a checkout of the original engine.
// An adverse result is a decision to hold. This script never promotes a branch.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {resolve} from "node:path";
import assert from "node:assert/strict";
const [file,baselineRoot,cycles="48",scenario="stable"]=process.argv.slice(2);
assert.ok(file&&baselineRoot,"Provide report and path to the Release 40 checkout");
const runner=fileURLToPath(new URL("./ari-release47-regulation.mjs",import.meta.url));
const testRoot=fileURLToPath(new URL("../",import.meta.url));
assert.notEqual(resolve(baselineRoot),resolve(testRoot),"Use a separate production checkout");
function run(mode,root){
  return JSON.parse(execFileSync(process.execPath,[runner,file,mode,cycles,scenario,root],{encoding:"utf8"}));
}
const baseline=run("baseline",baselineRoot),candidate=run("integrated",testRoot);
assert.equal(candidate.initialTick,baseline.initialTick);
const regressions=[];
for(const key of ["stock","minStock","reserve","harvest","distance","muscle","minMuscle","coverage","meanCoverage","minCoverage","nutrients","cells"]){
  if(!Number.isFinite(candidate[key])||candidate[key]<baseline[key])regressions.push(key);
}
for(const key of ["cost","waste","unmet","zeroCoverage","losses","bytes","cpuSeconds"]){
  if(!Number.isFinite(candidate[key])||candidate[key]>baseline[key])regressions.push(key);
}
console.log(JSON.stringify({baseline,candidate,regressions,decision:regressions.length?"hold":"review",billingVerified:false},null,2));
if(regressions.length)process.exitCode=2;
