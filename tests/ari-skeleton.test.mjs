import test from 'node:test';
import assert from 'node:assert/strict';
import '../server/ari-shared-gait.js';
const B=AriMorphogenesis;
const anchors=Array.from({length:21},(_,i)=>i);
const pos=anchors.map(i=>i<10?[8,0,0]:i<14?[i%2?1:-7,i<12?-7:7,0]:[-7-2*(i-14),0,0]);
const body={anchors,tank:[.5,.5,.5,0,0],water:[.9,.7,.5,0,0,2,.5,0,0,.16],gills:Array(10).fill(.5)};
const build=(strength,b=body)=>B.skeleton(b,pos,anchors,anchors.map(()=>strength),
  {density:[7,6,4].map(x=>anchors.map(()=>Math.round(x*strength)))});

test('support tracks local mineral and matrix changes without new stored state',()=>{
  const prior=structuredClone(body);
  assert.equal(build(1,{...body,tank:null}),null);
  assert.equal(build(1,{...body,anchors:anchors.slice(1)}),null);
  const mature=build(1),soft=build(0);
  assert.equal(mature.tail.length,7);
  assert.ok(mature.limbs.every(z=>z.support>.9));
  assert.ok(mature.tail[2].limit<soft.tail[2].limit);
  const damage=B.skeleton(body,pos,anchors,anchors.map(i=>i===16?0:1),
    {density:[7,6,4].map(x=>anchors.map(()=>x))});
  assert.equal(damage.tail[2].support,0);
  assert.deepEqual(damage.tail[3],mature.tail[3]);
  assert.deepEqual(body,prior);
});
test('tail resists overextension and extreme reversals for 100 poses',()=>{
  const rig=build(1);
  for(let t=0;t<100;t++){
    const frame=pos.map(([x],i)=>[x,9*Math.sin(i+t),6*Math.cos(i-t)]);
    B.articulate(pos,frame,anchors,rig);
    let yaw=0;
    for(let i=15;i<=20;i++){
      const [x,y,z]=frame[i].map((v,k)=>v-frame[i-1][k]);
      assert.ok(Math.abs(Math.hypot(x,y,z)-2)<1e-8);
      const a=Math.atan2(y,-x);
      assert.ok(Math.abs(a-yaw)<=rig.tail[i-14].limit+1e-8);
      yaw=a;
    }
  }
});
function stroke(rig,power=.04,oxygen=.7,work=.002,action=1,isolation=0){
  const b={...body,water:body.water.slice()};b.water[1]=oxygen;
  const proposal={movement:[.08,0,.08,.08,0],attempted:.08};
  const motor={paths:{integrated:[19]},active:{19:power},axis:[1,0,0],work};
  const w=B.aquatic(b,pos,{h:Array(11).fill(0)},motor,proposal,action,isolation,null,rig);
  return {w,d:proposal.movement[3]};
}
test('matched strokes stay within work and motor ceilings and require oxygen',()=>{
  const mature=build(1),soft=build(0);
  assert.deepEqual(stroke(soft),stroke(null));
  assert.ok(stroke(mature).d>stroke(soft).d);
  assert.ok(stroke(mature).w[9]<stroke(soft).w[9]);
  for(const power of [.01,.02,.04,.06,.1,.5,1]){
    const d=stroke(mature,power).d;
    assert.ok(d>=stroke(null,power).d&&d<=.08);
    assert.ok(stroke(mature,power,.7,.0005).d<=.0326);
    assert.equal(stroke(mature,power,0).d,0);
  }
  assert.equal(stroke(mature,0).d,0);
  for(const args of [[0,1,0],[.002,4,0],[.002,1,7]])
    assert.equal(stroke(mature,.1,.7,...args).w[6],0);
});
test('valid digit assignments survive reordering, detached muscles rebind',()=>{
  const p=structuredClone(pos),ids=[],active=[],pressure=[];
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
    const n=p.length;ids.push(n);active[n]=.02;pressure[n]=0;
    p.push([pos[10+i][0]+(j-2)*.4,pos[10+i][1],0]);
  }
  const b={...body,digits:Array(18).fill(0)};
  const read=()=>B.digitMotor(b,p,{paths:{integrated:ids},active,work:.001},{pressure},1,0);
  b.digits=read();
  ids.reverse();assert.deepEqual(read(),b.digits);
  const lost=(b.digits[0]>>6)-1;
  ids.splice(ids.indexOf(lost),1);
  const rebound=read().map(x=>(x>>6)-1);
  assert.equal(new Set(rebound).size,18);
  assert.ok(rebound.every(i=>ids.includes(i)));
});
