import test from 'node:test';
import assert from 'node:assert/strict';
import '../server/ari-shared-gait.js';
import '../js/ari-cell-body.js';
const M=AriMechanogenesis,B=AriMorphogenesis;
test('mature trial scaffolds have unique sites connected by actual contact',()=>{
  for(const n of [850,912,914,950,1000]){
    const sites=AriCellBody.sites(n),g=sites.map(()=>8),p=sites.map(({x,y,z})=>[x*.8125,y*.8125,z*.75]);
    assert.equal(new Set(p.map(String)).size,n);
    assert.ok(M.connectedAll(M.ids(g),p,220,M.spatial(M.ids(g),p)));
  }
});
test('immature organisms remain untouched',()=>{
  const seed=AriLifeRuntime.create('fixture',1000),before=JSON.stringify(seed);
  assert.throws(()=>AriCellBody.develop(seed),/mature/);
  assert.equal(JSON.stringify(seed),before);
});
test('development copies existing cells without replacing their identities',()=>{
  const s=AriLifeRuntime.create('fixture',1000),b=s.live.body;
  b.grid=Array.from({length:914},(_,i)=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[(i===220?1:2+i%6)*8+4]).join('').padEnd(1000,'A');
  b.org=null;b.mech=null;b.limit=1000;
  const before=JSON.stringify(s),copy=AriCellBody.develop(s);
  assert.equal(JSON.stringify(s),before);
  assert.equal(copy.live.body.grid,b.grid);
  assert.equal(B.inspect(B.hydrate(copy.live.body)).n,914);
  assert.equal(B.hydrate(copy.live.body).unified,1);
  assert.deepEqual({...copy.live.body,mech:null,unified:undefined},{...b,unified:undefined});
});
test('worker compares private copies, keeps shared state and returns the exact trial pose',async()=>{
  const s=AriLifeRuntime.create('mock',500),b=s.live.body;
  b.grid=Array.from({length:914},(_,i)=>'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'[(i===220?1:2+i%6)*8+4]).join('').padEnd(1000,'A');
  b.org=null;b.mech=null;b.limit=1000;
  const seed=JSON.stringify(s),messages=[];
  globalThis.self={postMessage:value=>messages.push(value)};
  try{
    await import('../js/ari-unified-worker.js');
    self.onmessage({data:{state:s}});
    self.onmessage({data:{}});
    for(const [index,m] of messages.entries()){
      assert.equal(m.error,undefined);
      assert.equal(m.t,index);
      assert.equal(B.inspect(m.body).n,m.rows[1].cells);
      assert.equal(m.body.unified,1);
    }
    assert.equal(JSON.stringify(s),seed);
  }finally{delete globalThis.self;}
});
