import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,D=AriOrganogenesis.developmentalMemory;
const source=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state,before=JSON.stringify(source);
const n=Number(process.argv[4]||36),modes=(process.argv[5]||'baseline,horizon,materialRecord,materialRecall,profileExact,profileRecord,profileRecall,profileExplore').split(','),scenario=process.argv[6]||'stable';
assert.ok(Number.isInteger(n)&&n>0&&n<=240);
const rows=[],states=new Map(),trajectories=new Map();
const withoutMemory=s=>{const {developmentMemoryLab,...live}=s.live;return {...s,live};};
const canonical=s=>{const {developmentMemoryLab,differentiationLab,...live}=s.live;return {...s,live};};
for(const mode of modes){
  let s=structuredClone(source),cost=0,harvest=0,t0=performance.now(),cpu0=process.cpuUsage(),maxMemoryBytes=0,minIntegrated=Infinity,minCoverage=1,minStock=2;
  const memory=D.modes.includes(mode),path=[],referencePath=trajectories.get("baseline"),recordRef=trajectories.get(mode==="materialRecord"?"horizon":mode==="profileRecord"?"profileExact":"not-record");let trajectoryEqual=referencePath?true:null,recordExact=recordRef?true:null;
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    if(i===40&&scenario==='shift')s=L.challenge(s,'shift',s.updatedAt);
    const prior=s.live.developmentMemoryLab,stress=!!s.live.remaining&&s.live.challenge!=='stable';
    const policy=memory?L.developmentalMemoryPolicy(s,mode):L.differentiationExperimentPolicy(s,mode);
    s=L.step(s,{improvements:policy});
    if(stress&&memory)assert.equal(s.live.developmentMemoryLab?.recorded||0,prior?.recorded||0);
    const canonicalJSON=JSON.stringify(canonical(s)),engineJSON=JSON.stringify(withoutMemory(s));
    if(referencePath&&canonicalJSON!==referencePath[i].canonical)trajectoryEqual=false;
    if(recordRef)assert.equal(engineJSON,recordRef[i].engine,"record-only trajectory changed at cycle "+i);
    if(["baseline","horizon","profileExact"].includes(mode))path.push({canonical:canonicalJSON,engine:engineJSON});
    const f=B.inspect(s.live.body),r=s.live.developmentMemoryLab;
    if(r){assert.ok(r.entries.length<=D.capacity);assert.ok((r.pending?.trace?.length||0)<=8);maxMemoryBytes=Math.max(maxMemoryBytes,Buffer.byteLength(JSON.stringify(r)));}
    cost+=s.live.lastCost;harvest+=s.live.lastHarvest;minIntegrated=Math.min(minIntegrated,f.integratedMuscle);minCoverage=Math.min(minCoverage,f.cns.coverage);minStock=Math.min(minStock,s.energy+s.live.reserve);
  }
  const d=s.live.differentiationLab||{},a=s.live.developmentMemoryLab||{},f=B.inspect(s.live.body),{developmentMemoryLab,...live}=s.live;
  const noMemory={...s,live},physiology=D.digest(s);
  // Memory-recording arms must not change the exact R45 trajectory or
  // R45 diagnostic outcomes. This verifies not just rounded endpoints.
  if(mode==='materialRecord'&&states.has('horizon'))assert.deepEqual(noMemory,states.get('horizon'));
  if(mode==='profileRecord'&&states.has('profileExact'))assert.deepEqual(noMemory,states.get('profileExact'));
  states.set(mode,noMemory);
  if(path.length)trajectories.set(mode,path);
  const cpu=process.cpuUsage(cpu0);
  const row={scenario,mode,n,cpuMs:Math.round((cpu.user+cpu.system)/1000),recorded:a.recorded||0,noLoad:a.noLoad||0,entries:a.entries?.length||0,considered:a.considered||0,exactHits:a.exactHits||0,groupHits:a.groupHits||0,deferred:a.deferred||0,revisited:a.revisited||0,alternatives:a.alternatives||0,preferred:a.preferred||0,suppressed:a.suppressed||0,provisional:a.provisional||0,immediate:a.immediate||0,confirmed:a.confirmed||0,unconfirmed:a.unconfirmed||0,followups:a.followups||0,maxMemoryBytes,
    checks:d.checks||0,horizonCycles:d.horizonCycles||0,candidateCycleEvaluations:n+(d.checks||0)+2*(d.horizonCycles||0),materialAccepted:d.applied||0,profileAccepted:d.profileApplied||0,costRejected:d.costRejected||0,functionRejected:d.functionRejected||0,materialRejected:d.materialRejected||0,horizonRejected:d.horizonRejected||0,matchedCostDelta:d.matchedCostDelta||0,
    cost,harvest,distance:s.live.nav.distance-source.live.nav.distance,energy:s.energy,reserve:s.live.reserve,cells:f.n,integrated:f.integratedMuscle,coverage:f.cns.coverage,skin:f.skin.coverage,pressure:f.pressure,nutrients:f.nutrients,links:f.connective.links,minIntegrated,minCoverage,minStock,connectivity:M.connected(B.geometry(s.live.body).net).size,cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,physiology,canonicalEqual:mode==="baseline"?true:trajectoryEqual,recordExact,ms:Math.round(performance.now()-t0)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.ok(row.matchedCostDelta<=1e-9);assert.equal(JSON.stringify(source),before);
  rows.push(row);console.log(JSON.stringify(row));fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:46,rows},null,2));
}
