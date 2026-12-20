import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-life-renderer.js";
import "../js/ari-lab-report.js";
const M=AriMechanogenesis,O=AriOrganogenesis,B=AriMorphogenesis,L=AriLifeRuntime,R=AriLifeRenderer;
test("habitat movement sweeps obstacles, bounds center, changes access and steers from actual position",()=>{
  const a={h:[1.4,2.6,0]},m=O.move(a,3,0);
  assert.ok(m[0]<2.6-1.05);assert.ok(m[0]>=a.h[0]);assert.equal(m[1],2.6);
  assert.equal(O.move({h:[7.9,0,0]},1,0)[0],8);
  const heading=O.steer({h:[5,0]},0);assert.ok(heading[0]>.9);
  assert.ok(O.steer({h:[7,0]},0)[0]<-.9);
  assert.ok(O.habitat({h:[5,0]},0).access>O.habitat({h:[-5,0]},0).access);
});
test("real actuation and substrate grip generate displacement; there is no motion without muscle work",()=>{
  const g=Array(441).fill(0),p=[];
  for(const [i,v,x,y] of [[220,39,0,0],[1,63,1,0],[2,63,2,0],[3,55,3,0],[4,31,2,1]]){g[i]=v;p[i]=[x,y];}
  const net=M.graph(g,p),o=O.read(g);o.exc[220]=1;o.exc[1]=.7;o.nut[1]=.9;o.nut[2]=.9;
  const a=O.prepare(g,p,net,o,.95,0,5,[.9,.2,.5,.1],0,1),motion={drift:[0,0]};
  const enabled=O.locomote(g,p,net,o,a,motion,0,0);
  assert.ok(enabled.movement[3]>0&&enabled.progress>0&&enabled.thrust>0);
  const blocked=O.locomote(g,p,net,o,{...a,work:0,active:[]},motion,0,7);
  assert.equal(blocked.movement[3],0);assert.equal(blocked.thrust,0);
});
test("position, atlas and gait trials persist, rest/dormancy do not invent motion, state stays bounded",()=>{
  let s=L.create("habitat-validation",0);
  for(let t=0;t<190;t++)s=L.step(s);
  const f=B.inspect(s.live.body),nav=s.live.nav;
  assert.ok(f.distance>0&&nav.distance>0&&nav.n.reduce((a,b)=>a+b,0)>0);assert.ok(nav.q.some(x=>x!==0));
  assert.ok(nav.seen>0&&nav.sampled>0&&nav.atlas.length===16);
  assert.ok([f.x,f.y].every(x=>Math.abs(x)<=8));
  assert.ok(M.connected(B.geometry(s.live.body).net).size===f.n);
  assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"habitat-validation",s.updatedAt),s);
  const dormant=L.catchUp(s,s.updatedAt+4000*20);assert.deepEqual(dormant.live.nav,nav);assert.deepEqual(dormant.live.body,s.live.body);
  const old=structuredClone(s);delete old.live.nav;const migrated=L.hydrate(old,"habitat-validation",old.updatedAt);assert.deepEqual(migrated.live.body,old.live.body);assert.equal(migrated.live.nav.distance,0);assert.deepEqual(migrated.live.weights,old.live.weights);
});
test("homepage projection maps persisted position, draws resource field and moving signal ring; lab retains full report",()=>{
  const s=L.create("camera",0),point=R.habitatProjection(320,420,6,-3);
  assert.ok(point.x>160&&point.y<210);
  const arcs=[],ctx=new Proxy({}, {get:(_t,key)=>key==="createRadialGradient"?()=>({addColorStop(){}}):key==="arc"?(...args)=>arcs.push(args):()=>{},set:()=>true});
  R.drawMorphology(ctx,320,420,s,.5,.3,0,0,{habitat:true,x:6,y:-3});
  assert.ok(arcs.some(([x,y])=>Math.abs(x-point.x)<.5&&Math.abs(y-point.y)<.5));
  const live=AriLabReport.liveReport(s,"local");assert.equal(live.modelRevision,16);assert.equal(live.navigation.regions.length,16);
  const home=fs.readFileSync(new URL("../js/ari-life-home.js",import.meta.url),"utf8");assert.match(home,/AriLife3D\.mount\(el\("ariHeroCanvas"\),renderState,\{habitat:true/);
});
test("a newer cached pre-navigation tab cannot overwrite established local gait memory",async()=>{
  const vm=await import("node:vm"),store=new Map(),key="arixp.life.v3:nav-owner",s=L.create("nav-owner",1000);
  s.live.nav={...s.live.nav,q:[.1,.2,.3],n:[1,3,8],seen:128,distance:1.4};
  store.set(key,JSON.stringify(s));
  const ctx=vm.createContext({Date:class extends Date{static now(){return 1000;}},localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}});
  for(const file of ["life-engine","mechanogenesis","organogenesis","morphogenesis","communication","semiogenesis","life-runtime","life-session"])vm.runInContext(fs.readFileSync(new URL("../js/ari-"+file+".js",import.meta.url),"utf8"),ctx);
  const session=ctx.AriLifeSession.open("nav-owner"),olderClient=structuredClone(s);delete olderClient.live.nav;olderClient.updatedAt=2000;
  store.set(key,JSON.stringify(olderClient));session.touch();
  assert.deepEqual(JSON.parse(JSON.stringify(session.getState().live.nav)),s.live.nav);
  session.close();
});
