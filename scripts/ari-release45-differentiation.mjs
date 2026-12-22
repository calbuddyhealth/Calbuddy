import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis;
const source=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state,before=JSON.stringify(source);
const n=Number(process.argv[4]||36),modes=(process.argv[5]||'baseline,observe,renewal,adaptive,recycle,isofunctional,horizon,profile,profileAdaptive,profileExact').split(','),scenario=process.argv[6]||'stable';
assert.ok(Number.isInteger(n)&&n>0&&n<=200);
const rows=[];let baseline;
for(const mode of modes){
  let s=structuredClone(source),cost=0,harvest=0,t0=performance.now(),minIntegrated=Infinity,minCoverage=1,minStock=2;
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    const prev=s.live.differentiationLab?.cycles||0,stress=!!s.live.remaining&&s.live.challenge!=='stable';
    s=L.step(s,{improvements:L.differentiationExperimentPolicy(s,mode)});
    if(stress)assert.equal(s.live.differentiationLab?.cycles||0,prev);
    const f=B.inspect(s.live.body);
    cost+=s.live.lastCost;harvest+=s.live.lastHarvest;minIntegrated=Math.min(minIntegrated,f.integratedMuscle);minCoverage=Math.min(minCoverage,f.cns.coverage);minStock=Math.min(minStock,s.energy+s.live.reserve);
  }
  const a=s.live.differentiationLab||{},f=B.inspect(s.live.body),row={scenario,mode,n,
    eligible:a.eligible||0,proposals:a.proposals||0,renewalCandidates:a.renewalCandidates||0,recycleCandidates:a.recycleCandidates||0,
    profileEligible:a.profileEligible||0,profileProposals:a.profileProposals||0,checks:a.checks||0,costRejected:a.costRejected||0,functionRejected:a.functionRejected||0,materialRejected:a.materialRejected||0,horizonRejected:a.horizonRejected||0,horizonCycles:a.horizonCycles||0,
    applied:a.applied||0,renews:a.renews||0,recycles:a.recycles||0,fee:a.fee||0,matchedCostDelta:a.matchedCostDelta||0,coefficientGain:a.coefficientGain||0,counts:a.counts||[0,0,0],
    profileApplied:a.profileApplied||0,profileForceSamples:a.profileForceSamples||0,profileForceDelta:a.profileForceDelta||0,profileLoadGain:a.profileLoadGain||0,updates:a.updates||0,positive:a.positive||0,negative:a.negative||0,profileUpdates:a.profileUpdates||0,
    cost,harvest,distance:s.live.nav.distance-source.live.nav.distance,energy:s.energy,reserve:s.live.reserve,cells:f.n,integrated:f.integratedMuscle,coverage:f.cns.coverage,skin:f.skin.coverage,pressure:f.pressure,nutrients:f.nutrients,links:f.connective.links,meanDensity:f.connective.meanDensity,material:s.live.body.material,minIntegrated,minCoverage,minStock,connectivity:M.connected(B.geometry(s.live.body).net).size,cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,ms:Math.round(performance.now()-t0)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.ok(row.matchedCostDelta<=1e-9);assert.equal(JSON.stringify(source),before);
  const {differentiationLab,...live}=s.live;if(mode==='baseline')baseline=s;if(mode==='observe'&&baseline)assert.deepEqual({...s,live},baseline);
  rows.push(row);console.log(JSON.stringify(row));fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:45,rows},null,2));
}
