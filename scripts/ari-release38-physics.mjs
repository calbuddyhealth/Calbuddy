import fs from 'node:fs';import assert from 'node:assert/strict';
import '../js/ari-life-engine.js';import '../js/ari-mechanogenesis.js';import '../js/ari-organogenesis.js';import '../js/ari-morphogenesis.js';import '../js/ari-communication.js';import '../js/ari-semiogenesis.js';import '../js/ari-life-runtime.js';
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis;
const source=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).live.state,before=JSON.stringify(source);
const rows=[];
function run(name,mode,scenario,n){
 let s=structuredClone(source),cost=0,need=0,contactCycles=0,contrast=0,signal=0,mech=0,motorWork=0,active=0,wall=performance.now(),goalProgress=0,activeDistance=0,activeProgress=0,reactionCycles=0,reactionSum=0,tractionSum=0,supportSum=0,accepted=0;
 for(let i=0;i<n;i++){
  if(scenario[i])s=L.challenge(s,scenario[i],s.updatedAt);
  const policy=(L.release37Policy||L.developmentPolicy)(s),eligible=Boolean(policy.embodiedLocomotion==="practice");
  const flags=mode==="guarded"?L.developmentPolicy(s):{...policy,...(mode==="contactControl"&&eligible?{embodiedLocomotion:"contact"}:mode!=="baseline"&&eligible?{environmentPhysics:mode,...(mode==="reaction"?{embodiedLocomotion:"adaptive"}:{})}:{})};
  if(flags.environmentPhysics||mode==="contactControl"&&eligible)active++;
  const priorDistance=s.live.nav.distance;
  s=mode==="guarded"?L.step(s):L.step(s,{improvements:flags});
  const f=B.inspect(s.live.body);
  if(flags.environmentPhysics||mode==="contactControl"&&eligible){activeDistance+=s.live.nav.distance-priorDistance;activeProgress+=s.live.nav.lastProgress;const e=f.locomotor?.environment;if(e){reactionSum+=e.reactionMagnitude;tractionSum+=e.meanTraction;supportSum+=e.meanSupport;}}
  cost+=s.live.lastCost;need+=Math.max(...L.autonomousNeeds(s));mech+=B.geometry(s.live.body).organ.h[4]>=0?(s.live.body.mech?.m||0):0;
  if(f.locomotor.contactContrast>0)contactCycles++;
  contrast+=f.locomotor.contactContrast;signal+=f.locomotor.reactionAlignment;motorWork+=f.locomotor.allocatedWork;goalProgress+=s.live.nav.lastProgress;
 }
 const f=B.inspect(s.live.body),e=f.locomotor?.environment||{},v={name,mode,cycles:n,activeCycles:active,environmentSamples:e.sampleCycles||0,environmentReactionCycles:e.reactionCycles||0,physicalTransitions:e.acceptedPhysicalTransitions||0,meanReaction:reactionSum/Math.max(1,active),meanTraction:tractionSum/Math.max(1,active),meanSupport:supportSum/Math.max(1,active),strategyValues:e.strategyValues||[],activeDistance,activeProgress,elapsedMs:Math.round(performance.now()-wall),cost,energy:s.energy,fatigue:s.live.fatigue,meanNeed:need/n,contactCycles,meanContactContrast:contrast/n,meanReactionAlignment:signal/n,meanDeformation:mech/n,allocatedMotorWork:motorWork,goalProgress,distance:s.live.nav.distance-source.live.nav.distance,cells:f.n,connected:M.connected(B.geometry(s.live.body).net).size,integratedMuscles:f.integratedMuscle,coverage:f.cns.coverage,nutrients:f.nutrients,waste:f.waste,skin:f.skin.coverage,pressure:f.pressure,locomotorLearning:f.locomotor.learningUpdates,learnedStrategies:f.locomotor.acceptedStrategies,cloudRequests:L.autonomousStatus(s).cloudRequests,bytes:JSON.stringify(s).length,fitness:s.live.drive};
 assert.equal(v.cells,v.connected);assert.equal(v.cloudRequests,L.autonomousStatus(source).cloudRequests);assert.equal(before,JSON.stringify(source));console.log(JSON.stringify(v));return v;
}
const scenarios=[['stable',{},24,['baseline','guarded','contactControl','reaction']],['scarcity',{0:'scarcity'},12,['baseline','guarded']],['shift',{0:'shift'},12,['baseline','guarded']],['transition',{12:'scarcity'},24,['baseline','guarded']]];
for(const [name,scenario,n,modes] of scenarios.filter(x=>!process.argv[4]||x[0]===process.argv[4])){
 for(const mode of modes.filter(x=>!process.argv[5]||x===process.argv[5]))rows.push(run(name,mode,scenario,n));
}
fs.writeFileSync(process.argv[3],JSON.stringify({tick:source.tick,release:38,rows},null,2));
