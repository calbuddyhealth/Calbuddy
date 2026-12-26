import test from 'node:test';
import assert from 'node:assert/strict';
import {enableSkin} from '../server/ari-live-body.js';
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
  b.mech=M.pack(g,g.map((_,i)=>[i%25-12,Math.floor(i/25)%20-10,Math.floor(i/500)]),[]);
  b.unified=2;b.material=12;s.energy=.95;s.live.reserve=.15;
  s.live.body=B.hydrate(b);
  return enableSkin(s);
}
test('all unordered tissue links are unique with old keys preserved',()=>{
  const seen=new Uint8Array(2097152);
  for(let i=0;i<1500;i++)for(let j=i+1;j<1500;j++){
    const key=M.pairKey(i,j);
    assert.equal(seen[key],0);seen[key]=1;
    assert.equal(key,M.pairKey(j,i));
    if(j<1024)assert.equal(key,i*1024+j);
  }
});
test('capacity migration preserves previous slots and owner changes',()=>{
  const s=fixture(1000);
  assert.equal(s.live.body.limit,1500);
  assert.equal(unpackState(packState(s)),s);
  assert.ok(validOwnerCommand({action:'capacity',limit:1500}));
  assert.ok(!validOwnerCommand({action:'capacity',limit:1501}));
  const small=L.setCapacity(s,500,101);
  assert.equal(enableSkin(small).live.body.limit,500);
  const next=B.develop(s,{energy:.95,reserve:.15,fatigue:.1,ambient:.03,harvest:.08},[.9,.6,.5,.7],'stable',true,1,0);
  assert.equal(B.inspect(next.body).n,1001);
  assert.equal(B.inspect(B.hydrate(next.body)).n,1001);
});
test('full body survives shared step, owner and public round trips and hydration',()=>{
  const s=fixture(1500);
  assert.equal(B.inspect(s.live.body).n,1500);
  assert.equal(B.inspect(AriCellBody.develop(s).live.body).n,1500);
  const next=sharedStep(s);
  assert.equal(next.tick,s.tick+1);
  const perception=AriBodyPerception.observe(next,null,next.updatedAt);
  assert.equal(AriBodyPerception.normalize(perception,next.updatedAt)?.cells,1500);
  assert.equal(B.inspect(next.live.body).n,1500);
  for(const state of [next,publicProjection(next)]){
    const row=packState(state);
    console.log('bytes',storageBytes(state),storageBytes(row));
    assert.equal(row.live.body.codec,'zlib1');
    assert.ok(storageBytes(row)<=65536);
    const saved=unpackState(JSON.parse(JSON.stringify(row)));
    assert.deepEqual(saved,JSON.parse(JSON.stringify(state)));
    assert.equal(B.inspect(B.hydrate(saved.live.body)).n,1500);
    assert.equal(saved.live.body.skinRelease,55);
    row.live.body.data=row.live.body.data.slice(0,50);
    assert.throws(()=>unpackState(row));
  }
});
test('over-limit snapshots retain optional body data and never leak owner history',()=>{
  const s=fixture(1500);
  s.live.body.extension='0123456789abcdef'.repeat(2400);
  s.live.privateTest='owner only';
  for(const x of [s,publicProjection(s)]){
    assert.ok(storageBytes(x)>65536);
    const row=packState(x);
    assert.ok(storageBytes(row)<65536);
    assert.deepEqual(unpackState(row).live.body,x.live.body);
    if(x!==s)assert.equal(unpackState(row).live.privateTest,undefined);
  }
});
test('first coat closes a gap before extra thickening, with matter and energy gates',()=>{
  const g=[20,20,20,20],o=O.read(g);
  const graph=M.graph(g,[[0,0,0],[1,0,0],[2,0,0],[3,0,0]]);
  const skin=O.skin,raw=skin.pack(g,{level:[8,8,8,8],thickness:[1,0,1,1],integrity:[15,0,15,15],t:Array(13).fill(0)});
  const run=(energy,material)=>skin.plan(g,graph,{...o,nut:[.8,.8,.8,.8],waste:[0,0,0,0]},{energy},raw,material,[1,.4,.9,.9],0,true,true);
  const q=run(.8,.004);
  assert.deepEqual(q.state.thickness,[1,1,1,1]);
  assert.equal(q.matter,.004);
  assert.equal(run(.3,.004).matter,0);
  assert.equal(run(.8,0).matter,0);
});
