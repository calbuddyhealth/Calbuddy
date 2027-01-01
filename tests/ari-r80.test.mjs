import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import {applyOutcomeLearning} from '../api/_lib/ari-vnext/outcome-learning.js';
const L=globalThis.AriLifeRuntime;
const init=()=>L.setHabitat(L.create('R80',1700000000000));
const step=s=>sharedStep(s,{signalAvailable:false});
test('repeated reports count once and contrary closed trials outrank them',()=>{
  const id='recovery_pressure',input={hypotheses:[{id,score:.5}]};
  const memory='User reported a positive outcome after recent sleep guidance.';
  const score=(text,history)=>applyOutcomeLearning(input,text,history).hypotheses[0].score;
  assert.equal(score(memory+'\n'+memory),.56);
  assert.equal(score(memory+'\n'+memory.replace('positive','negative')),.5);
  const item={id:'a',status:'completed',hypothesisId:id,outcomeDirection:'negative'};
  assert.equal(score(memory,{recentCompleted:[item,item]}),.44);
});
test('foraging accounts for exactly the difference from withholding the harvest',()=>{
  let s=init(),observed=0;
  for(let i=0;i<16;i++){
    const n=step(s),m=n.live.learning80,a=n.live.lastChoice;
    const free=L.advanceEcology(s,a,0,false);
    const sum=eco=>[...eco].reduce((v,c)=>v+'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.indexOf(c),0);
    assert.equal(m.self,sum(free)-sum(n.live.eco));
    assert.equal(m.ambient,sum(free)-sum(s.live.eco));
    assert.equal(m.external,0);
    assert.notEqual(m.alternative,a);
    assert.ok(Number.isFinite(m.margin));
    if(m.self)observed++;
    s=n;
  }
  assert.ok(observed>0);
  const disturbed=structuredClone(s);
  disturbed.live.eco='AAAA';
  assert.ok(step(disturbed).live.learning80.external>0);
  assert.equal(step(s).live.learning80.external,0);
});
test('old snapshots start with no history and new evidence survives hydration',()=>{
  let s=init();
  assert.equal(s.live.learning80,undefined);
  for(let i=0;i<24;i++)s=step(s);
  const m=s.live.learning80;
  assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),'R80',s.updatedAt).live.learning80,m);
  assert.ok(JSON.stringify(m).length<320);
  assert.ok(m.rows.some(r=>r[1]>=5));
  const disturbed=step({...s,live:{...s.live,eco:'AAAA'}});
  assert.ok(disturbed.live.learning80.rows.every(r=>r[1]===0));
  assert.deepEqual(L.step(s,{dormant:true}).live.learning80,m);
});
