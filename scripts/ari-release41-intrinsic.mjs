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
const duration=Number(process.argv[4]||36);
assert.ok(Number.isInteger(duration)&&duration>0&&duration<=120);
function run(scenario,mode,n){
  let s=structuredClone(source),cost=0,harvest=0,progress=0,work=0,forage=0,minStock=1,meanNeed=0,minCoverage=1,minIntegrated=Infinity,elapsed=performance.now();
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    const prev=s.live.intrinsic?.cycles||0;
    s=L.step(s,{improvements:L.intrinsicExperimentPolicy(s,mode)});
    const f=B.inspect(s.live.body);
    if(s.live.remaining&&s.live.challenge==='scarcity'&&i>8)assert.equal(s.live.intrinsic?.cycles||0,prev);
    cost+=s.live.lastCost;harvest+=s.live.lastHarvest;progress+=s.live.nav.lastProgress;work+=f.locomotor?.allocatedWork||0;
    forage+=s.live.lastChoice===4?0:1;minStock=Math.min(minStock,s.energy+s.live.reserve);meanNeed+=Math.max(...L.autonomousNeeds(s));minCoverage=Math.min(minCoverage,f.cns.coverage);minIntegrated=Math.min(minIntegrated,f.integratedMuscle);
  }
  const f=B.inspect(s.live.body),initial=B.inspect(source.live.body),a=s.live.intrinsic||{};
  const row={scenario,mode,n,eligible:a.cycles||0,changedActions:a.changed||0,jointChanges:a.jointChanges||0,budChanges:a.growthChanges||0,stemChanges:a.roleChanges||0,drive:a.lastDrive||0,learned:a.q||[],forage,cost,harvest,work,progress,distance:s.live.nav.distance-source.live.nav.distance,energy:s.energy,reserve:s.live.reserve,minStock,fatigue:s.live.fatigue,meanNeed:meanNeed/n,counts:f.counts,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,integrated:f.integratedMuscle,minIntegrated,coverage:f.cns.coverage,minCoverage,connectivity:M.connected(B.geometry(s.live.body).net).size,cells:f.n,stiffness:f.stiffness,oldMotorLearning:f.locomotor.learningUpdates-initial.locomotor.learningUpdates,oldStrategies:f.locomotor.acceptedStrategies-initial.locomotor.acceptedStrategies,cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,bytes:JSON.stringify(s).length,elapsedMs:Math.round(performance.now()-elapsed)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.equal(JSON.stringify(source),before);
  console.log(JSON.stringify(row));return row;
}
const rows=[];
for(const scenario of ['stable','stress'].filter(x=>!process.argv[6]||x===process.argv[6]))for(const mode of (scenario==='stable'?['baseline','pressure','motivation','anatomy','combined','softMotivation','softAnatomy','softCombined']:['baseline','pressure','combined','softCombined']).filter(m=>!process.argv[5]||process.argv[5].split(',').includes(m))){
  rows.push(run(scenario,mode,scenario==='stress'?Math.min(24,duration):duration));
  fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:41,rows},null,2));
}
