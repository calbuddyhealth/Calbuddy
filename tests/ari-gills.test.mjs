import test from 'node:test';
import assert from 'node:assert/strict';
import '../server/ari-live-body.js';
function pump({load=.05,exposure=1,nutrient=1,isolation=0,energy=.7}={}){
  const anchors=Array.from({length:21},(_,i)=>i),fill=x=>anchors.map(()=>x);
  const flow={nut:fill(nutrient),waste:fill(load),excreted:0,clearance:0};
  const net={adj:anchors.map(i=>[i+6]),exposure:fill(exposure)};
  const state=AriMorphogenesis.ventilate({anchors,gills:[0]},net,flow,{energy},.001,isolation);
  assert.ok(flow.waste.every(x=>x>=0));
  assert.ok(Math.abs(flow.waste.reduce((a,b)=>a+b,0)+state[2]-21*load)<.000051);
  assert.equal(state[2],flow.excreted);
  assert.equal(state[2],flow.clearance);
  return state;
}
test('local exchange scales with load and saturates at available waste',()=>{
  const s=pump();
  assert.ok(s[2]>pump({load:.001})[2]);
  assert.ok(s[3]>0);
  assert.equal(s.slice(4).filter(x=>x>0).length,6);
  assert.equal(pump({load:0})[2],0);
});
test('blocked, starved or isolated fans stop moving and charging',()=>{
  for(const config of [{exposure:0},{nutrient:0},{isolation:7},{energy:.1}])
    assert.deepEqual(pump(config).slice(2),Array(8).fill(0));
});
