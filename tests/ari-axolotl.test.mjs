import test from 'node:test';
import assert from 'node:assert/strict';
import {enableSkin,enableAxolotl} from '../server/ari-live-body.js';
import {sharedStep} from '../server/ari-shared-gait.js';
import {validOwnerCommand,publicProjection} from '../server/ari-shared-life.js';
import {packState,unpackState,storageBytes} from '../server/ari-body-storage.js';
import AriBodyPerception from '../js/ari-body-perception.js';
const M=AriMechanogenesis,B=AriMorphogenesis,L=AriLifeRuntime,O=AriOrganogenesis;
function fixture(n){
  const s=L.create('large',100),b=s.live.body;
  const g=Array.from({length:n},(_,i)=>(i===220?1:2+Math.floor(AriLife.noise(91,i,75)*6))*8+4);
  b.grid=O.legacy(g).map(x=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[x]).join('');
  b.org=O.pack(g,O.read(g));
  b.mech=M.pack(g,g.map((_,i)=>[i%25-12,Math.floor(i/25)%25-12,Math.floor(i/625)-4]),[]);
  b.unified=2;b.material=12;s.energy=.95;s.live.reserve=.15;
  s.live.body=B.hydrate(b);
  return enableAxolotl(enableSkin(s));
}
import {packPair} from '../server/ari-body-storage.js';
import '../js/ari-lab-report.js';
test('R57 lifts default once, preserves owner settings and protects interventions',()=>{
  const s=fixture(1500);
  assert.equal(s.live.body.limit,5000);
  assert.equal(AriLabReport.liveReport(s,'test').releaseRevision,57);
  assert.equal(new Set(s.live.body.anchors).size,21);
  for(const limit of [100,500,1500,2500,5000]){
    assert.ok(validOwnerCommand({action:'capacity',limit}));
    assert.equal(enableAxolotl(L.setCapacity(s,limit,103)).live.body.limit,limit);
  }
  assert.ok(!validOwnerCommand({action:'capacity',limit:5001}));
  delete s.live.body.axolotl;s.live.body.remaining=1;
  assert.equal(enableAxolotl(s),s);
});
test('all pair IDs up to 5000 are unique and symmetric',()=>{
  const used=new Uint8Array(19597152);
  for(let j=1;j<5000;j++)for(let i=0;i<j;i++){
    const k=M.pairKey(i,j);
    if(used[k]!==0||k!==M.pairKey(j,i))assert.fail('invalid pair '+i+','+j);
    used[k]=1;
  }
});
test('paid growth expands old grids without losing any cells',()=>{
  for(const n of [1500,2500]){
    const s=fixture(n);
    const next=B.develop(s,{energy:.95,reserve:.15,fatigue:.1,ambient:.03,harvest:.08},[.9,.6,.5,.7],'stable',true,1,0);
    assert.equal(B.inspect(B.hydrate(next.body)).n,n+1);
  }
});
test('5000-cell shared body survives consecutive compressed commits',()=>{
  let s=fixture(5000);
  assert.equal(B.inspect(AriCellBody.develop(s).live.body).n,5000);
  for(let j=0;j<4;j++){
    const next=sharedStep(s);
    assert.equal(next.tick,s.tick+1);
    const pub=publicProjection(next),rows=packPair(next,pub);
    for(const [i,row] of rows.entries()){
      assert.ok(storageBytes(row)<=393216);
      assert.deepEqual(unpackState(row),JSON.parse(JSON.stringify(i?pub:next)));
    }
    console.log(j+1,storageBytes(next),storageBytes(rows[0]));
    s=L.hydrate(unpackState(rows[0]),'large',next.updatedAt);
    assert.equal(B.inspect(s.live.body).n,5000);
    assert.deepEqual(s.live.body.anchors,next.live.body.anchors);
    assert.equal(AriBodyPerception.normalize(AriBodyPerception.observe(s,null,s.updatedAt),s.updatedAt)?.cells,5000);
  }
});
