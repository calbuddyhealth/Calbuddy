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
import "../js/ari-life-3d.js";
import "../js/ari-lab-report.js";
const M=AriMechanogenesis,B=AriMorphogenesis,O=AriOrganogenesis,L=AriLifeRuntime,V=AriLife3D;
test("xyz contacts are physically volumetric and packing retains depth with 1 byte per cell",()=>{
 const g=Array(441).fill(0),p=[];g[220]=15;g[1]=23;g[2]=31;p[220]=[0,0,0];p[1]=[0,0,1];p[2]=[0,0,2];
 const encoded=M.pack(g,p,[]),decoded=M.read(g,encoded).p;assert.equal(encoded.z.length,3);
 assert.deepEqual(decoded[1],[0,0,1]);assert.equal(M.graph(g,decoded).contacts,2);
 p[2]=[0,0,1.25];assert.equal(M.graph(g,p).contacts,3);
});
test("planar snapshot migrates without resetting identity or learned state; active body develops actual depth",()=>{
 let s=L.create("depth",0);for(let i=0;i<90;i++)s=L.step(s);
 const f=B.inspect(s.live.body);assert.ok(f.depthSpan>1&&f.depthLayers>3);assert.equal(M.connected(B.geometry(s.live.body).net).size,f.n);
 assert.ok(Math.abs(f.z)>0);const prior=L.catchUp(s,s.updatedAt+8000);assert.deepEqual(prior.live.body,s.live.body);
 let old=structuredClone(s);delete old.live.body.mech.z;old.live.body.org.h.pop();
 // A real legacy snapshot's XY graph must be connected; projecting a 3D graph only adds contacts.
 const migrated=L.hydrate(old,"depth",old.updatedAt);
 assert.equal(migrated.live.body.grid,old.live.body.grid);assert.equal(migrated.live.body.mech.p,old.live.body.mech.p);
 assert.equal(B.inspect(migrated.live.body).depthSpan,0);assert.deepEqual(migrated.live.weights,old.live.weights);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"depth",s.updatedAt),s);
});
test("elevated resource targets and spherical collisions generate real z displacement, not camera motion",()=>{
 const center={h:[0,0,0,0,0,0,0,0,0,0,0]};assert.ok(O.steer(center,0)[2]>0);
 const crossing=O.move({h:[1.4,2.6,0,0,0,0,0,0,0,0,2]},3,0,0);assert.equal(crossing[0],4.4);assert.equal(crossing[4],2);
 const vertical=O.move(center,0,0,1);assert.equal(vertical[4],1);assert.equal(vertical[3],1);
});
test("camera can expose back and top views of the same saved XYZ geometry without altering organism",()=>{
 let s=L.create("orbit",0);for(let i=0;i<40;i++)s=L.step(s);
 const before=JSON.stringify(s),c=V.initialCamera(),a=V.scene(s,360,360,c,{habitat:true});c.yaw+=Math.PI;c.pitch+=Math.PI/2;c.zoom=2;
 const b=V.scene(s,360,360,c,{habitat:true});assert.equal(a.points.length,b.points.length);assert.notDeepEqual(a.points,b.points);assert.equal(JSON.stringify(s),before);
 const top=V.orbitPoint([0,0,30],{yaw:0,pitch:Math.PI/2,zoom:1},360,360);assert.ok(top.y<180);
});
test("one-finger drag rotates, drag suppresses contact, pinch zooms and reset is keyboard accessible",()=>{
 const events=new Map(),surface={addEventListener:(n,h)=>events.set(n,h),removeEventListener(){},setPointerCapture(){}};
 const c=V.initialCamera(),detach=V.attachOrbit(surface,c);
 const fire=(n,e={})=>events.get(n)({pointerType:"touch",preventDefault(){},stopImmediatePropagation(){},...e});
 const yaw=c.yaw;fire("pointerdown",{pointerId:1,clientX:20,clientY:20});fire("pointermove",{pointerId:1,clientX:100,clientY:95});assert.notEqual(c.yaw,yaw);fire("pointerup",{pointerId:1});
 let blocked=false;fire("click",{detail:1,stopImmediatePropagation(){blocked=true;}});assert.ok(blocked);
 fire("pointerdown",{pointerId:1,clientX:20,clientY:20});fire("pointerdown",{pointerId:2,clientX:80,clientY:20});fire("pointermove",{pointerId:2,clientX:140,clientY:20});assert.ok(c.zoom>1);
 fire("keydown",{key:"Home"});assert.deepEqual(c,V.initialCamera());detach();
});
test("fixed public view and owner camera both load; report includes true depth",()=>{
 const home=fs.readFileSync(new URL("../home.html",import.meta.url),"utf8"),lab=fs.readFileSync(new URL("../ari-artificial-life-lab.html",import.meta.url),"utf8");
 assert.doesNotMatch(home,/id="ariOrbitReset"/);assert.match(lab,/id="liveOrbitReset"/);assert.match(home,/ari-life-3d\.js/);assert.match(lab,/ari-life-3d\.js/);
 const r=AriLabReport.liveReport(L.create("report-3d",0),"local");assert.equal(r.modelRevision,16);assert.equal(r.summary.depthLayers,1);
});
