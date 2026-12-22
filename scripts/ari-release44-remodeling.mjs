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
const n=Number(process.argv[4]||48),modes=(process.argv[5]||'baseline,observe,strict,fixed,adaptive,guarded,isofunctional').split(','),scenario=process.argv[6]||'stable';
assert.ok(Number.isInteger(n)&&n>0&&n<=200);
const rows=[];let baseline;
for(const mode of modes){
  let s=structuredClone(source),t0=performance.now(),cost=0,harvest=0,work=0,deformation=0,progress=0,minStock=1,minIntegrated=Infinity,minCoverage=1;
  const initial=B.inspect(source.live.body);
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    const prev=s.live.remodelLab?.cycles||0,scarcity=!!s.live.remaining&&s.live.challenge==='scarcity';
    s=L.step(s,{improvements:L.remodelExperimentPolicy(s,mode)});
    if(scarcity)assert.equal(s.live.remodelLab?.cycles||0,prev);
    const f=B.inspect(s.live.body);cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=f.work;deformation+=f.movement;progress+=s.live.nav.lastProgress;
    minStock=Math.min(minStock,s.energy+s.live.reserve);minIntegrated=Math.min(minIntegrated,f.integratedMuscle);minCoverage=Math.min(minCoverage,f.cns.coverage);
  }
  const f=B.inspect(s.live.body),a=s.live.remodelLab||{};
  const row={scenario,mode,n,cycles:a.cycles||0,stalled:a.stalled||0,eligible:a.eligible||0,proposals:a.proposals||0,verified:a.verified||0,feasible:a.feasible||0,surface:a.surface||0,expense:a.expense||0,load:a.load||0,topology:a.topology||0,budgetChecks:a.budgetChecks||0,budgetRejected:a.budgetRejected||0,functionRejected:a.functionRejected||0,budgetAccepted:a.budgetAccepted||0,matchedCostDelta:a.matchedCostDelta||0,applied:a.applied||0,pressureGain:a.pressureGain||0,strainGain:a.strainGain||0,directCostDelta:a.costDelta||0,remodelMovement:a.movement||0,monitored:a.monitored||0,retained:a.retained||0,creditUpdates:a.creditUpdates||0,positive:a.positive||0,negative:a.negative||0,trials:a.trials||[],cost,harvest,work,deformation,distance:s.live.nav.distance-source.live.nav.distance,progress,energy:s.energy,reserve:s.live.reserve,minStock,minIntegrated,minCoverage,integrated:f.integratedMuscle,coverage:f.cns.coverage,counts:f.counts,skin:f.skin.coverage,pressure:f.pressure,nutrients:f.nutrients,waste:f.waste,material:s.live.body.material,cells:f.n,births:s.live.body.births-source.live.body.births,losses:s.live.body.losses-source.live.body.losses,connectivity:M.connected(B.geometry(s.live.body).net).size,oldMotorLearning:(f.locomotor?.learningUpdates||0)-(initial.locomotor?.learningUpdates||0),oldStrategies:(f.locomotor?.acceptedStrategies||0)-(initial.locomotor?.acceptedStrategies||0),cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,elapsedMs:Math.round(performance.now()-t0)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.equal(JSON.stringify(source),before);if(["guarded","isofunctional"].includes(mode))assert.ok(row.matchedCostDelta<=1e-9);else assert.ok(row.directCostDelta<=1e-9);
  const {remodelLab,...rest}=s.live;if(mode==='baseline')baseline=s;if(mode==='observe'&&baseline)assert.deepEqual({...s,live:rest},baseline);
  rows.push(row);console.log(JSON.stringify(row));
  fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:44,rows},null,2));
}
