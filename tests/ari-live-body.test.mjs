import assert from 'node:assert/strict';
import test from 'node:test';
import {adoptBody} from '../server/ari-live-body.js';
import {publicProjection,runClockBatch} from '../server/ari-shared-life.js';
import '../js/ari-life-3d.js';
import '../js/ari-unified-view.js';
import '../js/ari-lab-report.js';
const L=AriLifeRuntime,B=AriMorphogenesis;
test('never migrate an immature or protected state',()=>{
  const s=L.create('fixture',100);
  assert.equal(adoptBody(s),s);
  for(const patch of [{remaining:1},{fatigue:.4},{reserve:0},{comm:{trial:1}}]){
    const x={...s,live:{...s.live,...patch}};
    assert.equal(adoptBody(x),x);
  }
});
test('one-time placement, projection and saved body preserve identity',()=>{
  const s=L.create('fixture',100),b=s.live.body;
  const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  // Connected 21 x 21 planes in a valid 1000-slot envelope.
  const g=Array.from({length:1000},(_,i)=>i>=882?0:(i===220?1:[2,3,4,5,6,6,6,6,6,7,7][Math.floor(AriLife.noise(91,i,75)*11)])*8+4);
  const M=AriMechanogenesis,O=AriOrganogenesis;
  b.grid=O.legacy(g).map(x=>alpha[x]).join('');
  b.org=O.pack(g,O.read(g));
  b.mech=M.pack(g,g.map((_,i)=>[i%21-10,Math.floor(i/21)%21-10,Math.floor(i/441)]),[]);
  s.energy=.73;s.live.reserve=.12;
  const copy=JSON.stringify(s),n=adoptBody(s);
  assert.equal(JSON.stringify(s),copy);
  assert.equal(n.live.body.unified,2);
  assert.equal(n.live.body.grid,b.grid);
  assert.equal(adoptBody(n),n);
  assert.deepEqual(publicProjection(n).live.body,n.live.body);
  const saved=L.hydrate(JSON.parse(JSON.stringify(n)),'fixture',100);
  assert.deepEqual(B.inspect(saved.live.body).counts,B.inspect(b).counts);
  assert.equal(saved.live.body.unified,2);
  assert.equal(AriLabReport.liveReport(saved,'fixture').releaseRevision,54);
  const next=runClockBatch(saved,{owner:true}).state;
  assert.equal(next.tick,s.tick+1);
  assert.equal(next.seed,s.seed);assert.equal(next.live.body.unified,2);
});
test('live surface renders verified positions without modifying saved cells',()=>{
  const s=L.create('fixture',1000);s.live.body.unified=2;
  const before=JSON.stringify(s);
  let paints=0;
  const ctx={clearRect(){},createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(data){assert.ok(data.data.some(x=>x));paints++}};
  const canvas={getContext:()=>ctx,clientWidth:320,clientHeight:240,addEventListener(){},removeEventListener(){}};
  const view=AriUnifiedView.liveSurface(canvas,{lab:true});
  view.render(s,1000,false);
  view.render(s,2000,false);
  assert.equal(paints,1);
  assert.equal(JSON.stringify(s),before);
  const second=structuredClone(s);second.tick++;
  view.render(second,3000,false);view.render(second,5900,false);
  assert.equal(paints,3);
  view.dispose();
});
