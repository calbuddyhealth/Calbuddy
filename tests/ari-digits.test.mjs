import test from 'node:test';
import assert from 'node:assert/strict';
import {enableDigits} from '../server/ari-live-body.js';
const B=AriMorphogenesis;
function fixture(){
 const b={gills:Array(10).fill(.4),anchors:Array.from({length:21},(_,i)=>i),digits:Array(18).fill(0),water:[.9,.7,0,.6,0]};
 const pos=[],ids=[],active=[],pressure=[];
 for(let f=0;f<4;f++){
   pos[10+f]=[f*10,0,0];
   for(let d=0;d<(f%2?4:5);d++){
     const i=40+ids.length;ids.push(i);pos[i]=[f*10+d*.55-1,0,0];active[i]=.015;pressure[i]=.1;
   }
 }
 return {b,pos,ids,active,run:(isolation=0)=>B.digitMotor(b,pos,{paths:{integrated:ids},active,work:.002},{pressure},1,isolation)};
}
test('each muscle silences only its own digit and recovers',()=>{
 const {b,run,active,ids}=fixture();
 const normal=b.digits=run();
 assert.equal(new Set(normal.map(v=>v>>6)).size,18);
 assert.ok(normal.every(v=>v%64));
 for(const i of ids){
   active[i]=0;assert.deepEqual(run(),normal.map(v=>(v>>6)===i+1?v-v%64:v));active[i]=.015;
 }
 assert.deepEqual(run(),normal);
 assert.ok(run(7).every(v=>!(v%64)));
});
test('digital grip limits steps without free thrust or loss of fallback gait',()=>{
 const {b,pos,run}=fixture();
 pos[14]=[0,0,0];pos[20]=[-9,0,0];
 const motion=d=>{
   const prop={movement:[.08,0,.08,.08,0],attempted:.08};
   B.aquatic(b,pos,{h:Array(11).fill(0)},{paths:{integrated:[]},work:.002,axis:[1,0,0]},prop,1,0,d);
   return prop.movement[3];
 };
 const normal=run();
 assert.equal(motion(normal),.08);
 assert.equal(motion(normal.map(v=>v-v%64)),0);
 const weak=motion(normal.map(v=>v-v%64+1));assert.ok(weak>0&&weak<.08);
 assert.equal(motion(Array(18).fill(0)),.08);
});
test('migration preserves the parent and skips a trial',()=>{
 const {b}=fixture();delete b.digits;
 const s={live:{body:b,comm:{}}},next=enableDigits(s);
 assert.equal(enableDigits(next),next);assert.ok(!s.live.body.digits);
 s.live.comm.trial=1;assert.equal(enableDigits(s),s);
});
