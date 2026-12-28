import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../js/ari-home-view.min.js',import.meta.url),'utf8')
 .replace('root.AriUnifiedView=', 'Object.assign(root,{coach,bodySprings,constrain,swimStep});root.AriUnifiedView=');
function api(){
  const saved=new Map(),a={localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}};
  runInNewContext(source,a);
  return a;
}
function turn(a,c,side,fps=30,interrupt=false){
  let m,result;
  for(let frame=0;frame<3*fps;frame++){
    const f=Math.min(1,frame/(fps*1.12)),h=.28+2.58*f*f*(3-2*f);
    m=a.swimStep(m,[side>0?h:Math.PI-h,.1,0,.7],1/fps,.6,3*f);
    const sample=c(m,!interrupt||frame!==fps);
    if(sample)result=sample;
  }
  return result;
}
test('complete reversals reduce peak bend error independently, including after remount',()=>{
  for(const fps of [10,30,60]){
    const a=api();
    for(const side of [1,-1]){
      const [first]=turn(a,a.coach(7),side,fps);
      assert.ok(first>1.58);
      let last;
      for(let j=0;j<5;j++)[last]=turn(a,a.coach(7),side,fps);
      assert.ok(Math.abs(last-1.47)<Math.abs(first-1.47)*.2);
    }
  }
});
test('interrupted turns do not train and storage failure is nonfatal',()=>{
  const a=api(),learn=a.coach(1);
  assert.equal(turn(a,learn,1,30,true),undefined);
  delete a.localStorage;
  const c=a.coach(2);
  const [x]=turn(a,c,1),[y]=turn(a,c,1);
  assert.ok(y<x);
});
const rig={limbs:Array(4).fill({support:.4,tendon:.6,limit:.35})};
function move(a,s,drive,fold,power=1){
  const w=Object.assign([1,.6,.5,0,0,2,drive],{phase:2,fins:Array.from({length:4},()=>[fold,0,0,0])});
  a.bodySprings(s,w,rig,{v:[0,0,-.1,0]},1/30,power);
  return w;
}
test('soft tissue, tendons and membrane lag the motor then settle',()=>{
  const a=api(),s={};
  move(a,s,1,1);
  const w=move(a,s,0,0);
  assert.ok(w.fins[0][0]>.4&&Math.abs(s.fin)>.05&&Math.abs(s.sway)>.01);
  assert.ok(s.trim>0&&s.heave>0);
  for(let i=0;i<70;i++)move(a,s,0,0);
  assert.ok(Math.abs(s.fin)+Math.abs(s.flex)+Math.abs(s.sway)<.001);
});
test('fatigue reduces force and recovery is gradual',()=>{
  const a=api(),s={};
  assert.equal(move(a,s,1,1,.55)[6],.55);
  const next=move(a,s,1,1,1)[6];
  assert.ok(next>.55&&next<.7);
  for(let i=0;i<100;i++)move(a,s,1,1,1);
  assert.ok(Math.abs(s.load[0]-1)<.002);
});
test('a planted wrist resists sliding, releases on lift and stays in reach',()=>{
  const a=api(),s={bed:0,trim:0,heave:0},w=[1,1,0,0,0,1,1];
  function foot(x,z){
    const ids=Array.from({length:21},(_,i)=>i),p=ids.map(()=>[0,0,0]);
    p[10]=[x,-6,z];
    a.constrain(s,w,p,ids,rig);
    return p[10];
  }
  foot(1,-6.36);
  s.bed=.2;
  assert.ok(Math.abs(foot(1,-6.36)[0]-.8)<1e-6);
  assert.equal(foot(1,-5)[0],1);
  const [x,y,z]=foot(80,-3);
  assert.ok(Math.hypot(x-2,y+2.03,z+.89)<7.7);
});
