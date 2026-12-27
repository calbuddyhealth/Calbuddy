import test from 'node:test';
import assert from 'node:assert/strict';
import {enableWater} from '../server/ari-live-body.js';
const B=AriMorphogenesis;
const gills=Array(10).fill(.6);
function stroke({power=.17,oxygen=.6,height=.5,fatigue=0}={}){
  const b={gills,water:[.9,oxygen,height,fatigue,0],anchors:Array.from({length:21},(_,i)=>i)};
  const pos=[];pos[14]=[0,0,0];pos[20]=[-10,0,0];pos[15]=[-8,1,0];
  const proposal={attempted:.08,movement:[.08,0,.08,.08,0]};
  const w=B.aquatic(b,pos,{h:Array(11).fill(0)},{paths:{integrated:[15]},active:{15:power},work:.002,axis:[1,0,0]},proposal,1,0);
  return {w,d:proposal.movement[3]};
}
test('tail force limits swimming, and a disabled tail cannot propel in open water',()=>{
  const full=stroke(),weak=stroke({power:.04});
  assert.equal(full.w[5],2);
  assert.ok(full.d>weak.d&&weak.d>0);
  assert.equal(stroke({power:0}).d,0);
  assert.equal(stroke({oxygen:0}).d,0);
  assert.equal(stroke({power:0,height:0}).w[5],1);
  assert.equal(stroke({fatigue:.8}).w[5],1);
});
test('absorption depends on ventilation and dissolved oxygen and replenishes swimming capacity',()=>{
  const active=stroke({oxygen:.08}).w,blocked=active.slice();
  const empty=active.slice();empty[0]=0;
  B.breathe(empty,gills,.002);assert.equal(empty[7],0);
  for(let i=0;i<10;i++){
    const before=active[1];B.breathe(active,gills,.002);B.breathe(blocked,Array(10).fill(0),.002);
    assert.ok(Math.abs(active[1]-(before+active[7]-active[8]))<.00001);
  }
  assert.equal(stroke({oxygen:blocked[1]}).d,0);
  assert.ok(stroke({oxygen:active[1]}).d>0);
});
test('opt-in migration retains cells, skips interventions and never resets oxygen',()=>{
  const s={live:{body:{anchors:Array(21),gills},comm:{}}};
  const a=enableWater(s);assert.equal(a.live.body.anchors,s.live.body.anchors);
  assert.equal(enableWater(a),a);assert.ok(!s.live.body.water);
  s.live.remaining=1;assert.equal(enableWater(s),s);
});
