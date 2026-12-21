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
  let s=structuredClone(source),cost=0,harvest=0,progress=0,work=0,minStock=1,minCoverage=1,minIntegrated=Infinity,movement=0,meanNeed=0,elapsed=performance.now();
  let forceDelta=0;
  for(let i=0;i<n;i++){
    if(i===8&&scenario==='stress')s=L.challenge(s,'scarcity',s.updatedAt);
    const prior=s.live.jointLab?.cycles||0;
    s=L.step(s,{improvements:L.jointExperimentPolicy(s,mode)});
    const f=B.inspect(s.live.body);
    if(s.live.remaining&&s.live.challenge==='scarcity'&&i>8)assert.equal(s.live.jointLab?.cycles||0,prior);
    cost+=s.live.lastCost;harvest+=s.live.lastHarvest;progress+=s.live.nav.lastProgress;work+=f.work;
    movement+=f.movement;minStock=Math.min(minStock,s.energy+s.live.reserve);meanNeed+=Math.max(...L.autonomousNeeds(s));minCoverage=Math.min(minCoverage,f.cns.coverage);minIntegrated=Math.min(minIntegrated,f.integratedMuscle);
    if((s.live.jointLab?.cycles||0)>prior)forceDelta+=s.live.jointLab?.lastContact?.forceDelta||0;
  }
  const f=B.inspect(s.live.body),initial=B.inspect(source.live.body),a=s.live.jointLab||{},b=s.live.intrinsic||{};
  const row={scenario,mode,n,eligible:a.cycles||0,selected:a.selected||0,applied:a.applied||0,forceSamples:a.forceSamples||0,forceDelta,flexProposed:a.flexProposed||0,flexAccepted:a.flexAccepted||0,bends:a.bends||0,appliedBends:a.appliedBends||0,bendTotal:a.bendTotal||0,lost:a.lost||0,creditUpdates:a.creditUpdates||0,positive:a.positive||0,negative:a.negative||0,archive:a.archive?.length||0,anatomyChanges:b.jointChanges||0,budChanges:b.growthChanges||0,cost,harvest,work,progress,distance:s.live.nav.distance-source.live.nav.distance,deformation:movement,energy:s.energy,reserve:s.live.reserve,minStock,fatigue:s.live.fatigue,meanNeed:meanNeed/n,counts:f.counts,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,integrated:f.integratedMuscle,minIntegrated,coverage:f.cns.coverage,minCoverage,connectivity:M.connected(B.geometry(s.live.body).net).size,cells:f.n,stiffness:f.stiffness,oldMotorLearning:(f.locomotor?.learningUpdates||0)-(initial.locomotor?.learningUpdates||0),oldStrategies:(f.locomotor?.acceptedStrategies||0)-(initial.locomotor?.acceptedStrategies||0),cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,bytes:JSON.stringify(s).length,elapsedMs:Math.round(performance.now()-elapsed)};
  assert.equal(row.connectivity,row.cells);assert.equal(row.cloudRequests,0);assert.equal(JSON.stringify(source),before);
  console.log(JSON.stringify(row));return row;
}
const rows=[];
for(const scenario of ['stable','stress'].filter(x=>!process.argv[6]||x===process.argv[6]))for(const mode of (scenario==='stable'?['baseline','observe','fixed','adaptive','flex','protected','protectedAdaptive','anatomy']:['baseline','observe','adaptive','flex','protected','protectedAdaptive']).filter(m=>!process.argv[5]||process.argv[5].split(',').includes(m))){
  rows.push(run(scenario,mode,scenario==='stress'?Math.min(24,duration):duration));
  fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,releaseCandidate:42,rows},null,2));
}
