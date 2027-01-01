// Run in a dedicated Node process. Uses synthetic states only.
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import {runClockBatch} from '../server/ari-shared-life.js';
import {applyOutcomeLearning as learn} from '../api/_lib/ari-vnext/outcome-learning.js';
import {normalizePersistedEmotionDynamicsState,runEmotionDynamicsAblation} from '../api/_lib/ari-vnext/emotion-dynamics.js';
const L=globalThis.AriLifeRuntime,M=globalThis.AriOrganogenesis.developmentalMemory,copy=structuredClone;
const realNow=Date.now;
function behavior(){
  const step=s=>sharedStep(s,{now:s.updatedAt+300000,signalAvailable:false})
  let r={low:0,high:0,diff:0,forage:0,harvest:0,positive:0,confirmed:0,external:0,changedAction:0,changedStock:0,changed:0,train:0,prefer:0,opposite:0,repeat:0,first:0}
  for(let i=0;i<24;i++){
  let s=L.setHabitat(L.create("R79-"+i,1700000000000)),initial=copy(s),states=[],total=0
  for(let j=0;j<32;j++){
   s=step(s);states.push(s);total+=s.live.lastHarvest;r.forage+=+(s.live.lastChoice!==4)
  }
  r.harvest+=total;r.positive+=+(total>0);assert.equal(s.tick-initial.tick,32)
  let check=copy(initial);for(let j=0;j<8;j++)check=step(check)
  assert.equal(M.digest(check),M.digest(states[7]));r.repeat++
  for(let j of [0,7,15,23]){
  let a=copy(states[j]),b=copy(a);a.energy=.04;b.energy=.90
  let x=step(a),y=step(b)
  r.low+=+(x.live.lastChoice!==4);r.high+=+(y.live.lastChoice!==4);r.diff+=+(x.live.lastChoice!==y.live.lastChoice)
  }
  let mode=M.modes[0],trace=states.slice(0,8).map(x=>M.checkpoint(x,x))
  for(let k of ['confirmed','external','changedAction','changedStock']){
  let m=M.outcome(null,mode,0,{signature:{group:'R',key:i,exact:'r79'}},{gate:'pass',trace},initial)
  for(let j=0;j<8;j++){
  let t=copy(states[j]),env="stable"
  if(j===3){if(k==='external')env='scarcity';if(k==='changedAction')t.live.lastChoice=(t.live.lastChoice+1)%5;if(k==='changedStock')t.live.eco='AAAA'}
  m=M.outcome(m,mode,t.tick,null,null,t,{env})
  }
  r[k]+=k==='confirmed'?m.confirmed:m.unconfirmed
  }
  let train=(patch)=>{let u=copy(initial);for(let j=0;j<32;j++){u.live.eco='AAAA'.split('').map((x,k)=>patch===k?'_':x).join('');u=step(u);r.train+=+(u.live.lastChoice===patch)}return u}
  let p=i%4,q=(i+2)%4,A=train(p),B=train(q)
  for(let j=0;j<32;j++){
   let probe=u=>{let t=copy(states[j]);t.live.weights=copy(u.live.weights);t.live.pred=copy(u.live.pred);return step(t).live.lastChoice}
   let x=probe(A),y=probe(B);r.changed+=+(x!==y);r.first+=+(j===0&&x!==y);r.prefer+=+(x===p)+ +(y===q);r.opposite+=+(x===q)+ +(y===p)
  }
  if(i%6===5)console.log(i+1,r)
  }
}
function forecasts(){
  let n=0,err=[0,0],wins=0,events=0,total=0
  for(let i=0;i<24;i++){
  let s=L.setHabitat(L.create("R79-"+i,1700000000000)),fresh=structuredClone(s.live.pred),e=[0,0]
  for(let j=0;j<48;j++){
  Date.now=()=>1700000000000+(j+1)*300000
  let next=runClockBatch(s,{background:true}).state
  if(j<32){events+=+(next.live.lastChoice!==4);total+=next.live.lastHarvest}
  else{
  let t=s.tick+1,x=L.senses(s,t,"stable",true,true)
  let fs=[s.live.pred,fresh].map(pred=>L.act({...s,live:{...s.live,pred}},x,"stable",false,t).forecasts)
  for(let k=0;k<4;k++){let truth=L.field(s,t,'stable',k);for(let a=0;a<2;a++)e[a]+=Math.abs(fs[a][k]-truth);n++}}
  s=next
  }
  wins+=+(e[0]<e[1]);err=err.map((v,i)=>v+e[i])
  }
  console.log({n,mae:err.map(x=>x/n),wins,events,total})
}
function recall(){
  const ids=['energy_availability_pressure','recovery_pressure','program_stimulus_mismatch','execution_gap'],topics=['nutrition','sleep','volume','adherence']
  for(let gap of [.02,.04,.08]){
  let correct=[0,0,0],n=0
  for(let a=0;a<4;a++)for(let b=0;b<4;b++)if(a!==b)for(let truth of [a,b]){
  let input={hypotheses:[{id:ids[a],score:.5},{id:ids[b],score:.5-gap}]}
  ;[null,truth,truth===a?b:a].forEach((k,i)=>{
  let h=learn(input,k===null?'':'User reported a positive outcome after recent '+topics[k]+' guidance.');correct[i]+=+(h.hypotheses[0].id===ids[truth])})
  n++
  }console.log(gap,n,correct)}
}
function emotion(){
  {
  const state = normalizePersistedEmotionDynamicsState({
    updatedAt: "2026-09-25T13:00:00Z",
    emotions: {
      interest: 0.58,
      surprise: 0.42,
      satisfaction: 0.34,
      frustration: 0.18,
      concern: 0.86,
      determination: 0.52,
      affiliation: 0.24
    },
    appraisals: {
      uncertainty: 0.62,
      goalObstruction: 0.2,
      goalProgress: 0.48,
      selfRelevance: 0.6,
      socialSignificance: 0.2,
      predictionError: 0.42,
      conflict: 0.5
    },
    interoception: {
      predictionError: 0.42,
      unresolvedConflict: 0.5,
      goalBlockage: 0.2,
      explorationPressure: 0.58
    }
  });

  const ablation = runEmotionDynamicsAblation({ state, disable: ["concern"] });
  console.log(["baseline","ablated","restored"].map(k=>[ablation[k].regulation.changeStrategy,ablation[k].executiveModulation.strategySwitchPressure,ablation[k].executiveModulation.verificationBias]));
  assert.ok(ablation.ablated.executiveModulation.verificationBias < ablation.baseline.executiveModulation.verificationBias);
  assert.equal(ablation.ablated.emotions.concern, 0);
  assert.equal(ablation.reversalRestored, true);
  assert.equal(ablation.subjectiveExperienceInferenceAllowed, false);
  }

  {
  const state = normalizePersistedEmotionDynamicsState({
    emotions: {
      interest: 0.5,
      surprise: 0.36,
      satisfaction: 0.2,
      frustration: 0.88,
      concern: 0.3,
      determination: 0.72,
      affiliation: 0.16
    },
    appraisals: {
      uncertainty: 0.34,
      goalObstruction: 0.82,
      goalProgress: 0.18,
      selfRelevance: 0.72,
      socialSignificance: 0.1,
      predictionError: 0.64,
      conflict: 0.58
    },
    interoception: {
      predictionError: 0.64,
      unresolvedConflict: 0.58,
      goalBlockage: 0.82,
      explorationPressure: 0.54
    }
  });

  const ablation = runEmotionDynamicsAblation({ state, disable: ["frustration"] });
  console.log(["baseline","ablated","restored"].map(k=>[ablation[k].regulation.changeStrategy,ablation[k].executiveModulation.strategySwitchPressure,ablation[k].executiveModulation.verificationBias]));
  assert.equal(ablation.baseline.regulation.changeStrategy, true);
  assert.equal(ablation.ablated.regulation.changeStrategy, false);
  assert.ok(ablation.ablated.executiveModulation.strategySwitchPressure < ablation.baseline.executiveModulation.strategySwitchPressure);
  assert.equal(ablation.restored.regulation.changeStrategy, true);
  }

  {
  const state = normalizePersistedEmotionDynamicsState({
    emotions: {
      interest: 0.62,
      surprise: 0.34,
      satisfaction: 0.52,
      frustration: 0.32,
      concern: 0.42,
      determination: 0.68,
      affiliation: 0.48,
      sadness: 0.86,
      fear: 0.82,
      happiness: 0.78,
      anger: 0.74,
      regret: 0.84
    },
    appraisals: {
      uncertainty: 0.58,
      goalObstruction: 0.72,
      goalProgress: 0.62,
      agency: 0.72,
      controllability: 0.72,
      selfRelevance: 0.82,
      socialSignificance: 0.52,
      predictionError: 0.64,
      conflict: 0.54,
      lossSignificance: 0.82,
      threat: 0.76,
      counterfactualPressure: 0.86,
      normViolation: 0.72
    },
    interoception: {
      predictionError: 0.64,
      unresolvedConflict: 0.54,
      goalBlockage: 0.72,
      explorationPressure: 0.62,
      relationshipSalience: 0.52,
      successSignal: 0.62,
      lossPressure: 0.82,
      threatPressure: 0.78,
      counterfactualPressure: 0.86
    }
  });

  const sadness = runEmotionDynamicsAblation({ state, disable: ["sadness"] });
  assert.ok(sadness.ablated.executiveModulation.detailBias < sadness.baseline.executiveModulation.detailBias);
  assert.ok(sadness.ablated.executiveModulation.lossReviewPriority < sadness.baseline.executiveModulation.lossReviewPriority);

  const fear = runEmotionDynamicsAblation({ state, disable: ["fear"] });
  assert.ok(fear.ablated.executiveModulation.verificationBias < fear.baseline.executiveModulation.verificationBias);
  assert.ok(fear.ablated.executiveModulation.threatVigilance < fear.baseline.executiveModulation.threatVigilance);

  const happiness = runEmotionDynamicsAblation({ state, disable: ["happiness"] });
  assert.ok(happiness.ablated.executiveModulation.explorationBias < happiness.baseline.executiveModulation.explorationBias);
  assert.ok(happiness.ablated.executiveModulation.cognitiveFlexibility < happiness.baseline.executiveModulation.cognitiveFlexibility);

  const regret = runEmotionDynamicsAblation({ state, disable: ["regret"] });
  assert.ok(regret.ablated.executiveModulation.counterfactualReviewPriority < regret.baseline.executiveModulation.counterfactualReviewPriority);

  const anger = runEmotionDynamicsAblation({ state, disable: ["anger"] });
  assert.ok(anger.ablated.executiveModulation.obstacleConfrontation < anger.baseline.executiveModulation.obstacleConfrontation);
  }

}
emotion();
recall();
behavior();
try { forecasts(); } finally { Date.now=realNow; }
