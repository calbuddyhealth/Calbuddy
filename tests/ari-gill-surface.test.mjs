import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Exercise the actual bundled CPU mesh without a browser or a public test API.
const api={};
runInNewContext(readFileSync(new URL('../js/ari-home-view.min.js',import.meta.url),'utf8')
  .replace('root.AriAxolotlGL=', 'root.mesh=model;root.AriAxolotlGL=')
  .replace('root.AriUnifiedView=', 'root.fan=rootFan;root.AriUnifiedView='),api);

test('six gill roots stay at the moving cheek surface through a turn',()=>{
  const anchors=Array.from({length:21},(_,i)=>i);
  const points=anchors.map(i=>[i<14?-i:-18-2*(i-14),0,0]);
  const body={anchors,water:[1,.52,.4,0,.34,2,.8],gills:Array(10).fill(.7)};
  const data=new Float32Array(260000),idx=new Uint16Array(150000);
  for(const gaze of [-1,0,1]){
    const pose={face:[4,gaze,-gaze],skin:[],organ:{exc:[]},seconds:2.7+gaze,rig:{limbs:Array(4).fill({support:.7,limit:.6})}};
    const roots=[];
    const mesh=api.mesh({data,idx},body,pose,points,(...args)=>{
      const fan=api.fan(...args);
      roots.push(fan(0));
      return fan;
    });
    assert.equal(roots.length,6);
    assert.ok(data.subarray(0,mesh.count*10).every(Number.isFinite));
    assert.ok(idx.subarray(0,mesh.index).every(i=>i<mesh.count));
    for(const [i,[x,y,z]] of roots.entries()){
      assert.ok(i<3?y<-3:y>3);
      if(i%3)assert.ok(z>roots[i-1][2]);
      let nearest=Infinity;
      for(let k=0;k<mesh.count*10;k+=10)if(data[k+9]===0)
        nearest=Math.min(nearest,Math.hypot(x-data[k],y-data[k+1],z-data[k+2]));
      assert.ok(nearest<.25);
    }
  }
});

test('ventilation, oxygen reserve and flow affect the tip while the root stays fixed',()=>{
  function at(time,flow,oxygen,stroke){
    const f=api.fan([1,4,0],1,1,8,time,[1,oxygen,0,0,0,2,flow],{8:stroke},.8);
    assert.deepEqual([...f(0)],[1,4,0]);
    return f(1);
  }
  assert.deepEqual(at(1,0,1,0),at(3,0,1,0));
  assert.notDeepEqual(at(1,0,1,.8),at(3,0,1,.8));
  assert.notDeepEqual(at(2.7,0,1,.8),at(2.7,0,.2,.8));
  assert.ok(at(1,1,1,.8)[0]<at(1,0,1,.8)[0]);
});
