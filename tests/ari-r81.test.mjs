import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedStep} from '../server/ari-shared-gait.js';
import {publicProjection} from '../server/ari-shared-life.js';
import '../js/ari-lab-report.js';

const L=globalThis.AriLifeRuntime;
const advance=s=>sharedStep(s,{signalAvailable:false});
function start(){
  return L.setHabitat(L.create('r81',1700000000000));
}
test('unaided strategy selection uses observation history and changes the deployed forecast',()=>{
  let s=start();
  const seen=new Set();
  for(let i=0;i<40;i++){
    s=advance(s);
    const a=s.live.lastChoice;
    if(a===4)continue;
    const {strategy,samples}=L.learningStatus(s).sectors[a];
    if(samples<5){assert.equal(strategy,'Calibrating');continue;}
    const weight=s.live.pred[a][0];
    if(strategy==='Running average')assert.equal(weight,.4);
    else if(strategy==='Recent observation')assert.equal(weight,.55);
    else assert.deepEqual(s.live.pred[a],[1,0]);
    seen.add(weight);
  }
  assert.deepEqual(seen,new Set([.4,.55,1]));
});
function injectFault(all){
  let s=start();
  for(let i=0;i<12;i++)s=advance(s);
  s.energy=.04;
  s.live.reserve=.01;
  // Compare a local fault with a whole-map reversal.
  s.live.learning80.rows=s.live.pred.map((_,a)=>{
    if(!all&&s.live.learning80.rows[a][1]===0)return s.live.learning80.rows[a];
    const wrong=L.field(s,s.tick+1,'stable',a)>.5?(all?0:.35):1;
    s.live.pred[a]=[.4,.6*wrong];
    return [wrong,12,.06,s.tick,wrong,.1,2,all?0:1,1];
  });
  s=advance(s);
  const a=s.live.lastChoice;
  assert.ok(a<4);
  assert.equal(L.learningStatus(s).sectors[a].strategy,'Sensory fallback');
  assert.deepEqual(s.live.pred[a],[1,0]);
  return {s,a};
}
test('unvisited faulty estimates expire rather than gaining unearned confidence',()=>{
  let {s,a}=injectFault(true);
  for(let i=0;i<6;i++)s=advance(s);
  assert.equal(s.live.learning80.rows[a][1],0);
});
test('a faulty estimate can recover when the sector is sampled again',()=>{
  let {s,a}=injectFault(false);
  let recovered=false;
  for(let i=0;i<48;i++){
    s=advance(s);
    if(s.live.lastChoice===a&&s.live.learning80.rows[a][6]>0){recovered=true;break;}
  }
  assert.ok(recovered);
});
test('owner report survives snapshot round trip and the public view excludes learning history',()=>{
  let s=start();
  for(let i=0;i<16;i++)s=advance(s);
  const copy=L.hydrate(JSON.parse(JSON.stringify(s)),'r81',s.updatedAt);
  assert.deepEqual(L.learningStatus(copy),L.learningStatus(s));
  assert.deepEqual(AriLabReport.liveReport(copy,'test').learningStrategy,L.learningStatus(s));
  assert.equal(publicProjection(copy).live.learning80,undefined);
  const legacy=structuredClone(s);
  legacy.live.learning80.rows=legacy.live.learning80.rows.map(r=>r.slice(0,4));
  const upgraded=advance(L.hydrate(legacy,'r81',s.updatedAt));
  assert.equal(upgraded.tick,s.tick+1);
  assert.ok(upgraded.live.pred.flat().every(Number.isFinite));
});
