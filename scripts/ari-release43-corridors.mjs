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
const n=Number(process.argv[4]||48),modes=(process.argv[5]||'baseline,observe,fixed,adaptive,protected,protectedAdaptive,jointOnly,combined').split(','),scenario=process.argv[6]||'stable';
assert.ok(Number.isInteger(n)&&n>0&&n<=200);
const rows=[];
let baseline;
for(const mode of modes){
  let s=structuredClone(source),t0=performance.now(),cost=0,harvest=0,work=0,deformation=0,progress=0,minStock=1,minIntegrated=Infinity,minCoverage=1;
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    const prev=s.live.corridorLab?.cycles||0,scarcity=!!s.live.remaining&&s.live.challenge==='scarcity';
    s=L.step(s,{improvements:L.corridorExperimentPolicy(s,mode)});
    if(scarcity)assert.equal(s.live.corridorLab?.cycles||0,prev);
    const f=B.inspect(s.live.body);
    cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=f.work;deformation+=f.movement;progress+=s.live.nav.lastProgress;
    minStock=Math.min(minStock,s.energy+s.live.reserve);minIntegrated=Math.min(minIntegrated,f.integratedMuscle);minCoverage=Math.min(minCoverage,f.cns.coverage);
  }
  const f=B.inspect(s.live.body),initial=B.inspect(source.live.body),c=s.live.corridorLab||{},j=s.live.jointLab||{};
  const row={scenario,mode,n,eligible:c.cycles||0,growth:c.growth||0,threats:c.threats||0,frontierThreats:c.frontierThreats||0,frontierRedirects:c.frontierRedirects||0,redirected:c.redirected||0,preserved:c.preserved||0,fallback:c.fallback||0,samples:c.samples||0,openSamples:c.openSamples||0,lost:c.lost||0,bends:c.bends||0,openBends:c.openBends||0,jointOpenBends:c.jointOpenBends||0,bendTotal:c.bendTotal||0,scoreLoss:c.scoreLoss||0,updates:c.creditUpdates||0,positive:c.positive||0,negative:c.negative||0,trials:c.trials||[],jointBends:j.bends||0,jointLoss:j.lost||0,jointApplied:j.applied||0,cost,harvest,work,deformation,distance:s.live.nav.distance-source.live.nav.distance,progress,energy:s.energy,reserve:s.live.reserve,minStock,minIntegrated,minCoverage,integrated:f.integratedMuscle,coverage:f.cns.coverage,counts:f.counts,skin:f.skin.coverage,pressure:f.pressure,nutrients:f.nutrients,waste:f.waste,material:s.live.body.material,cells:f.n,births:s.live.body.births-source.live.body.births,losses:s.live.body.losses-source.live.body.losses,connectivity:M.connected(B.geometry(s.live.body).net).size,oldMotorLearning:(f.locomotor?.learningUpdates||0)-(initial.locomotor?.learningUpdates||0),oldStrategies:(f.locomotor?.acceptedStrategies||0)-(initial.locomotor?.acceptedStrategies||0),cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,elapsedMs:Math.round(performance.now()-t0)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.equal(JSON.stringify(source),before);
  const {corridorLab,...rest}=s.live;
  if(mode==='baseline')baseline=s;
  if(mode==='observe'&&baseline)assert.deepEqual({...s,live:rest},baseline);
  rows.push(row);console.log(JSON.stringify(row));
  fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:43,rows},null,2));
}
