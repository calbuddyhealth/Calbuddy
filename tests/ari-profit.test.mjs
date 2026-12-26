import test from 'node:test';
import assert from 'node:assert/strict';
import {pathHarvest,selectPatch,settlePatch} from '../server/ari-profit.js';
import {publicProjection} from '../server/ari-shared-life.js';
import '../js/ari-lab-report.js';
const L=globalThis.AriLifeRuntime;
test('capture needs actual progress, never commanded effort or rest',()=>{
  const source={x:0,y:0,z:0,n:914};
  const feed=(x,a=0)=>pathHarvest(source,[x,0,0,.3,0],a,.03,false);
  assert.equal(feed(0),0);
  assert.equal(feed(-.1),0);
  assert.equal(feed(.1,4),0);
  assert.ok(feed(.01)>0&&feed(.01)<feed(.03));
  assert.ok(feed(.1)<.031);
});
test('stress-specific learning uses paid balances and fatigue without mutating the seed',()=>{
  const s=L.create('test',1000),next=structuredClone(s);
  s.live.hab={lastPressure:.5};
  Object.assign(next.live,{lastChoice:2,lastHarvest:.01,lastAmbient:.01,lastCost:.022,fatigue:.25});
  settlePatch(s,next);
  const m=next.live.profit52;
  assert.equal(m.lastNet,-.002);assert.equal(m.gains,0);
  assert.ok(m.returns[6]<0);assert.equal(m.returns[2],0);
  assert.equal(s.live.profit52,undefined);
  const r=L.hydrate(JSON.parse(JSON.stringify(next)),'test',1000);
  assert.deepEqual(r.live.profit52,m);
  assert.equal(AriLabReport.liveReport(r,'fixture').releaseRevision,52);
  assert.equal(publicProjection(r).live.profit52,undefined);
});
test('protect rest, reject a risky food source, and learn from repeated losses',()=>{
  const s=L.create('test',1000);
  const c=[0,1,4].map(a=>({a,predicted:{net:a===1?.009:.005,fatigue:.1}}));
  assert.equal(selectPatch(s,c,c[2],{}),c[2]);
  assert.equal(selectPatch(s,c,c[0],{}),c[1]);
  assert.equal(selectPatch(s,c,c[0],{receptors:{risk:[0,.5]}}),c[0]);
  s.live.profit52={returns:Array(8).fill(0)};s.live.profit52.returns[1]=-.04;
  assert.equal(selectPatch(s,c,c[0],{}),c[0]);
});
