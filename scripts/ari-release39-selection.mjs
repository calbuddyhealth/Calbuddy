import fs from 'node:fs';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis;
const source=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state,before=JSON.stringify(source);
function run(name,mode,scenario,n){
 let s=structuredClone(source),cost=0,harvest=0,work=0,active=0,activeDistance=0,activeProgress=0,progress=0,need=0,terrainContrast=0,gain=0,harvestActive=0,costActive=0,physical=0,opportunities=0,reactionCycles=0,localSamples=0,selectionCycles=0,forage=0,start=performance.now();
 for(let i=0;i<n;i++){
  if(scenario[i])s=L.challenge(s,scenario[i],s.updatedAt);
  const policy=L.selectionExperimentPolicy(s,mode),eligible=!!policy.environmentPhysics,prior=s.live.nav.distance,old=B.inspect(s.live.body).locomotor;
  s=mode==="guarded"?L.step(s):L.step(s,{improvements:policy});const f=B.inspect(s.live.body),e=f.locomotor?.environment,v=f.locomotor?.selection,prev=old?.selection;
  cost+=s.live.lastCost;harvest+=s.live.lastHarvest;work+=f.locomotor?.allocatedWork||0;progress+=s.live.nav.lastProgress;need+=Math.max(...L.autonomousNeeds(s));forage+=s.live.lastChoice!==4?1:0;
  if(eligible){active++;activeDistance+=s.live.nav.distance-prior;activeProgress+=s.live.nav.lastProgress;harvestActive+=s.live.lastHarvest;costActive+=s.live.lastCost;}
  if((v?.cycles||0)>(prev?.cycles||0)){selectionCycles++;terrainContrast+=v.terrainContrast;gain+=v.lastPotentialGain;reactionCycles+=v.reactionCycles-(prev?.reactionCycles||0);localSamples+=v.participatingSamples-(prev?.participatingSamples||0);physical+=v.physicalTransitions-(prev?.physicalTransitions||0);opportunities+=v.positiveOpportunityCycles-(prev?.positiveOpportunityCycles||0);}
  else if(eligible&&!policy.selectionMask)physical+=Math.max(0,(e?.acceptedPhysicalTransitions||0)-(old?.environment?.acceptedPhysicalTransitions||0));
 }
 const f=B.inspect(s.live.body),b=B.inspect(source.live.body),v=f.locomotor?.selection;
 const row={scenario:name,mode,cycles:n,eligibleCycles:active,selectionCycles,localSamples,reactionCycles,physicalTransitions:physical,positiveOpportunityCycles:opportunities,meanTerrainContrast:terrainContrast/Math.max(1,selectionCycles),potentialGain:gain,contextValues:v?.contextValues||[],elapsedMs:Math.round(performance.now()-start),cost,harvest,harvestPerCost:harvest/Math.max(.0001,cost),activeHarvest:harvestActive,activeCost:costActive,energy:s.energy,reserve:s.live.reserve,fatigue:s.live.fatigue,meanNeed:need/n,forageCycles:forage,activeDistance,activeProgress,distance:s.live.nav.distance-source.live.nav.distance,goalProgress:progress,motorWork:work,cells:f.n,connected:M.connected(B.geometry(s.live.body).net).size,integratedMuscles:f.integratedMuscle,coverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,oldMotorLearning:f.locomotor.learningUpdates-b.locomotor.learningUpdates,oldStrategies:f.locomotor.acceptedStrategies-b.locomotor.acceptedStrategies,cloudRequests:L.autonomousStatus(s).cloudRequests-L.autonomousStatus(source).cloudRequests,bytes:JSON.stringify(s).length};
 assert.equal(row.cells,row.connected,'candidate lost tissue connectivity');assert.equal(row.cloudRequests,0,'candidate added cloud requests');assert.equal(before,JSON.stringify(source),'source mutated');console.log(JSON.stringify(row));return row;
}
const scenarios=[['stable',{},36,['baseline','guarded','locality','reactionControl','terrain','motor','efficiency','combined']],['scarcity',{0:'scarcity'},12,['baseline','guarded']],['shift',{0:'shift'},12,['baseline','guarded']],['transition',{12:'scarcity'},24,['baseline','guarded']],['extended',{},100,['baseline','guarded','reactionControl','combined']]];
let rows=[];
for(const [name,scenario,n,modes] of scenarios.filter(x=>!process.argv[4]||x[0]===process.argv[4]))for(const mode of modes.filter(x=>!process.argv[5]||x===process.argv[5])){
 rows.push(run(name,mode,scenario,n));fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,release:39,rows},null,2));
}
