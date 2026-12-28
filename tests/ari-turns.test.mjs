import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const api={};
runInNewContext(readFileSync(new URL('../js/ari-home-view.min.js',import.meta.url),'utf8')
  .replace('root.AriUnifiedView=', 'root.step=swimStep;root.spine=spineMap;root.arm=limbPose;root.AriUnifiedView='),api);
const start=()=>api.step(null,[0,0,0,.67],0,0,0);
function turn(fps,sign=1){
  const m=start();
  for(let i=1;i<=fps;i++)api.step(m,[sign*Math.PI*i/fps,0,0,.67],1/fps,.7,i*6/fps);
  return m;
}
test('head leads the chest and tail, bank and steering reverse with the turn',()=>{
  for(const s of [-1,1]){
    const m=turn(30,s);
    assert.ok(s*m.bank>.04&&Math.abs(m.bank)<.14);
    for(let i=1;i<8;i++)assert.ok(s*(m.j[i-1]-m.j[i])>0);
    const w=Object.assign([1,.7,0,0,0,2,.72],{turn:Math.tanh(m.v[0]*.61)});
    assert.ok(s*(api.arm(w,3,1,.4)[1]-api.arm(w,1,1,.4)[1])>.75);
    const bend=api.spine(m,[2,0,0]);
    let prev=bend([0,0,0]);
    for(let j=1;j<=7;j++){
      const next=bend([-5*j,0,0]);
      const length=Math.hypot(...next.map((v,i)=>v-prev[i]));
      assert.ok(length>4.85&&length<=5.001);
      prev=next;
    }
    assert.ok(prev[1]*s>10);
  }
});
test('tail thrust adds momentum, drag damps it and the route stays immutable',()=>{
  const m=start(),goal=Object.freeze([0,0,0,.67]);
  api.step(m,goal,.1,1,0);
  const x=m.q[1];
  assert.ok(x>0);
  api.step(m,goal,1/60,0,0);
  assert.ok(m.q[1]>x);
  for(let i=0;i<120;i++)api.step(m,goal,1/60,0,0);
  assert.ok(Math.abs(m.v[1])+Math.abs(m.q[1])<.0001);
  assert.ok(turn(30).q[3]>.67);
});
test('angular speed is bounded and resume discards stale momentum',()=>{
  const m=start(),target=[Math.PI,0,0,.72];
  api.step(m,target,.1,1,0);
  assert.ok(m.q[0]<=.2921);
  const fresh=api.step(m,target,10,1,0);
  assert.deepEqual([...fresh.q],target);
  assert.ok(fresh.v.every(x=>x===0)&&fresh.j.every(x=>x===Math.PI));
});
test('turn trajectory converges across different frame rates',()=>{
  const a=turn(60),b=turn(20);
  assert.ok(a.j.every((x,i)=>Math.abs(x-b.j[i])<.08));
});
