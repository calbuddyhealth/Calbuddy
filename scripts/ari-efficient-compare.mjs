// Local, private A/B verification. R40 is the production reference. R48
// motor is the strict functional reference. Never promote from a timing run.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {realpathSync} from "node:fs";
const [file,production,original,n="48",scenario="stable",passes="2"]=process.argv.slice(2);
assert.ok(file&&production&&original,"Provide lab JSON, R40 directory and R48 directory");
const roots=[production,original,fileURLToPath(new URL("../",import.meta.url))].map(p=>realpathSync(p));
assert.equal(new Set(roots).size,3);
assert.ok(Number.isInteger(+passes)&&+passes>=1&&+passes<=8);
const runner=fileURLToPath(new URL("./ari-efficient-replay.mjs",import.meta.url));
const names=["R40","R48 motor","optimized motor"],rows=[[],[],[]];
for(let i=0;i<+passes;i++){
  for(const j of i%2?[2,1,0]:[0,1,2]){
    const out=JSON.parse(execFileSync(process.execPath,[runner,file,j?"motor":"baseline",n,scenario,roots[j]],{encoding:"utf8"}));
    if(rows[j].length)assert.equal(out.stateDigest,rows[j][0].stateDigest,"Non-reproducible trajectory on "+names[j]);
    rows[j].push(out);
  }
}
const [base,ref,fast]=rows.map(x=>x[0]);
const cpu=rows.map(run=>run.reduce((v,r)=>v+r.cpuSeconds,0)/run.length);
const equivalent=ref.stateDigest===fast.stateDigest;
const lost=[];
for(const key of ["stock","reserve","minStock","harvest","distance","muscle","minMuscle","meanCoverage","coverage","nutrients","cells"]){
  if(fast[key]<base[key])lost.push(key);
}
for(const key of ["activeGaps","longestGap","zeroCoverage","unmet","losses","cost","bytes","waste"]){
  if(fast[key]>base[key])lost.push(key);
}
console.log(JSON.stringify({names,cpu,matchingAllStates:equivalent,productionRegressions:lost,
  billingVerified:false,decision:"review only",rows},null,2));
if(!equivalent||lost.length||cpu[2]>Math.min(cpu[0],cpu[1]))process.exitCode=2;
