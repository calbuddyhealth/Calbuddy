// Local only. Two independent engine roots, one identical input per comparison.
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {realpathSync} from "node:fs";
import assert from "node:assert/strict";
const [report,r40,r47,cycles="96",scenario="stable"]=process.argv.slice(2);
assert.ok(report&&r40&&r47,"Provide a private report followed by R40 and R47 checkout directories");
const runner=fileURLToPath(new URL("./ari-release48-replay.mjs",import.meta.url));
const roots=[r40,r47,fileURLToPath(new URL("../",import.meta.url))].map(x=>realpathSync(x));
assert.equal(new Set(roots).size,3,"Separate checkouts required");
const rows=["baseline","integrated","economics"].map((mode,i)=>JSON.parse(
  execFileSync(process.execPath,[runner,report,mode,cycles,scenario,roots[i]],{encoding:"utf8"})));
const candidate=rows[2];
const higher=["stock","minStock","reserve","energy","harvest","distance","muscle","minMuscle","coverage","meanCoverage","minCoverage","nutrients","cells"];
const lower=["cost","waste","zeroCoverage","activeGaps","longestGap","unmet","losses","bytes","cpuSeconds"];
const comparisons=rows.slice(0,2).map(control=>{
  assert.equal(candidate.initialTick,control.initialTick);
  const regressions=[];
  for(const key of [...higher,...lower]){
    assert.ok(Number.isFinite(candidate[key])&&Number.isFinite(control[key]),key);
    if(higher.includes(key)?candidate[key]<control[key]:candidate[key]>control[key])regressions.push(key);
  }
  return {control:control.mode,regressions};
});
const hold=comparisons.some(c=>c.regressions.length);
console.log(JSON.stringify({rows,comparisons,decision:hold?"hold":"review",billingVerified:false},null,2));
if(hold)process.exitCode=2;
