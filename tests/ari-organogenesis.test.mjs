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
const M=globalThis.AriMechanogenesis,O=globalThis.AriOrganogenesis,B=globalThis.AriMorphogenesis,L=globalThis.AriLifeRuntime;
const step=(s,n)=>{for(let i=0;i<n;i++)s=L.step(s,{});return s;};
const cue=[.9,.2,.1,.3],noise=()=>.21;
test("migration preserves existing organism and learned signs, old role grid remains readable",()=>{
  const s=step(L.create("owner",0),45),raw=structuredClone(s);
  // Serialize through legacy-compatible grid and remove just the new payload.
  delete raw.live.body.org;
  const migrated=L.hydrate(raw,"owner",raw.updatedAt);
  assert.equal(migrated.live.body.grid,raw.live.body.grid);
  assert.equal(migrated.live.body.mech.p,raw.live.body.mech.p);
  assert.equal(migrated.live.body.births,raw.live.body.births);
  assert.deepEqual(migrated.live.weights,raw.live.weights);assert.deepEqual(migrated.live.comm,raw.live.comm);assert.deepEqual(migrated.live.semi,raw.live.semi);
  assert.equal(migrated.live.body.org.v,1);assert.equal(B.inspect(migrated.live.body).n,B.inspect(s.live.body).n);
  assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"owner",s.updatedAt),s);
});
test("support mineralization responds to local load, uses material, stiffens actual bonds",()=>{
  const g=Array(441).fill(0),p=[],e=[];g[220]=15;g[1]=55;g[2]=55;
  p[220]=[0,0];p[1]=[1.22,0];p[2]=[2.44,0];
  const o=O.read(g);o.stiff[1]=1;o.stiff[2]=1;o.nut[1]=.8;o.nut[2]=.8;
  const prep=O.prepare(g,p,M.graph(g,p),o,.95,0,10,cue,0),read=M.relax(g,p,e,noise,cue,.95,false,prep),blocked=M.relax(g,p,e,noise,cue,.95,false,{...prep,isolateSupport:true});
  assert.notDeepEqual(read.p,blocked.p);
  assert.equal(M.connected(M.graph(g,read.p)).size,3);
  const strain=positions=>Math.abs(M.dist(positions[1],positions[2])-(M.radius(g[1])+M.radius(g[2])-.025));
  assert.ok(strain(read.p)<strain(blocked.p));
  let st=O.read(g);
  for(let t=0;t<30;t++)st={...st,...O.prepare(g,p,M.graph(g,p),st,.95,0,t,cue,0)};
  assert.ok(st.stiff[1]>0);
});
test("carrier flow across actual contacts is stronger with active transport; waste has a real exit pathway",()=>{
  const g=Array(441).fill(0),p=[];g[220]=15;g[0]=31;g[1]=47;
  p[220]=[0,0];p[0]=[1,0];p[1]=[2,0];
  const o=O.read(g),net=M.graph(g,p),budget={ambient:0,harvest:0};o.nut[220]=.9;o.nut[0]=.2;o.nut[1]=.1;o.waste[0]=.8;o.waste[1]=.7;
  const normal=O.flow(g,net,o,.8,budget,cue,"stable",0),blocked=O.flow(g,net,o,.8,budget,cue,"stable",3),repair=O.flow(g,net,o,.8,budget,cue,"stable",5);
  assert.ok(normal.flux>blocked.flux);assert.ok(normal.nut[1]>blocked.nut[1]);assert.ok(normal.clearance>repair.clearance);
  assert.equal(normal.intake,0);assert.ok(normal.nut.reduce((a,x)=>a+x,0)<=o.nut.reduce((a,x)=>a+x,0)+1e-9);
});
test("habitat is bounded, obstacle collisions prevent passage, position changes harvest access",()=>{
  const g=Array(441).fill(0);g[220]=15;const o=O.read(g);
  assert.ok(O.habitat({...o,h:[6,0,...o.h.slice(2)]},0).access>O.habitat(o,0).access);
  assert.equal(O.move({...o,h:[7.99,0,...o.h.slice(2)]},.3,0)[0],8);
  const near={...o,h:[1.5,2.6,...o.h.slice(2)]};assert.equal(O.move(near,.2,0)[0],1.5);
});
test("need-driven mature body assembles multiple specialist systems and no-force control stops locomotion",()=>{
  let s=step(L.create("owner",0),180);
  // Remodeling can temporarily disconnect functional pathways. Look for a mature
  // integrated state over a bounded observation window instead of a fixed birthday.
  for(let i=0;i<100;i++){const f=B.inspect(s.live.body);if(f.skeletalLinks>0&&f.contractileLinks>0&&f.motorLinks>0&&f.attachments>0&&f.conduits>0&&f.integratedMuscle>0)break;s=L.step(s);}
  const b=s.live.body,f=B.inspect(b),before=JSON.stringify(s);
  assert.ok(f.counts[6]>0&&f.counts[7]>0&&f.skeletalLinks>0&&f.contractileLinks>0&&f.motorLinks>0&&f.attachments>0&&f.conduits>0);
  assert.ok(f.distance>0&&f.stiffness>0&&f.flux>0&&f.nutrients>0);
  assert.equal(f.n,1+b.births-b.losses);assert.ok(M.connected(B.geometry(b).net).size===f.n);
  const result=L.organProbe(s),by=Object.fromEntries(result.map(x=>[x.label,x]));
  assert.ok(by["Contractile · displacement"].enabled>0);assert.equal(by["Contractile · displacement"].suppressed,0);
  assert.ok(by["Contractile · energy work"].enabled>0);assert.equal(by["Contractile · energy work"].suppressed,0);
  assert.ok(by["Transport · carrier flux"].enabled>by["Transport · carrier flux"].suppressed);assert.equal(JSON.stringify(s),before);
  assert.deepEqual(L.hydrate(JSON.parse(before),"owner",s.updatedAt),s);
  assert.ok(Buffer.byteLength(before.replaceAll('":','": ').replaceAll(",",", "))<32768);
  const isolated=L.isolate(s,7,s.updatedAt+1);assert.equal(isolated.live.body.grid,s.live.body.grid);assert.equal(step(isolated,12).live.body.remaining,0);
  assert.deepEqual(L.catchUp(s,s.updatedAt+4000*20).live.body,b);
});
test("public canvas uses updated anatomy, lab diagnostics and interventions are owner-only",()=>{
  const s=step(L.create("owner",0),90);let lines=0;const fake=new Proxy({}, {get:(t,k)=>k==="createRadialGradient"?()=>({addColorStop(){}}):k==="lineTo"?()=>lines++:()=>{}});
  globalThis.AriLifeRenderer.drawMorphology(fake,320,320,s,.5,.2,0);assert.ok(lines>0);
  const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"),home=read("home.html"),lab=read("ari-artificial-life-lab.html");
  for(const html of [home,lab])assert.ok(html.indexOf("ari-organogenesis.js")<html.indexOf("ari-morphogenesis.js"));
  assert.doesNotMatch(home,/liveOrganProbe|liveHabitat|liveIsolateSupport/);assert.match(lab,/id="liveOrganProbe"/);
  assert.match(lab,/id="lifeLabWorkspace" hidden/);
});
