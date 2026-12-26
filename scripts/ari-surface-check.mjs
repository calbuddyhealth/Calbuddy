// Run with a shared snapshot and the path to the R55 ari-unified-view.js.
import {sharedStep} from '../server/ari-shared-gait.js';
import '../js/ari-life-3d.js';
import '../js/ari-unified-view.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const [file,path,scenario='stable',steps='12']=process.argv.slice(2);
const current=AriUnifiedView;
await import(pathToFileURL(path));
const previous=AriUnifiedView;
assert.notEqual(previous,current);
let a=JSON.parse(fs.readFileSync(file)).live.state,b=structuredClone(a);
const B=AriMorphogenesis,L=AriLifeRuntime;
const canvas={width:420,height:260,getContext(){return this;},clearRect(){},
  createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)};},
  putImageData(image){this.data=image.data;}};
const camera=AriLife3D.initialCamera();
let rough=[0,0],frames=0;
for(let i=0;i<Number(steps);i++){
  if(i===4&&scenario!=='stable'){
    const challenge=s=>scenario==='motor'?{...s,live:{...s.live,body:B.isolate(s.live.body,7)}}:L.challenge(s,scenario,s.updatedAt);
    a=challenge(a);b=challenge(b);
  }
  const distance=a.live.nav.distance;
  a=sharedStep(a);b=sharedStep(b);
  if(scenario==='motor'&&i>=4&&i<16)assert.equal(b.live.nav.distance,distance);
  camera.yaw=-.4+i*.05;
  for(const [n,view,s] of [[0,previous,a],[1,current,b]]){
    view.draw(canvas,s.live.body,camera,false);
    const p=canvas.data;
    let total=0,count=0;
    // Mean absolute horizontal second difference in fully opaque interiors.
    for(let j=4;j<p.length-4;j+=4)if(p[j-1]===255&&p[j+3]===255&&p[j+7]===255){
      total+=Math.abs(p[j-3]-2*p[j+1]+p[j+5]);count++;
    }
    assert.ok(count>100);rough[n]+=total/count;
  }
  assert.deepEqual(a,b);frames++;
}
console.log({scenario,frames,roughness:rough.map(x=>x/frames),cells:B.inspect(b.live.body).n});
