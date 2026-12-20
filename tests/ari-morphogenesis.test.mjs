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
const m=globalThis.AriMorphogenesis,l=globalThis.AriLifeRuntime;
const tick=(s,n,thinking=false)=>{for(let i=0;i<n;i++)s=l.step(s,{thinking});return s;};
test("born from a single cell; resource- and need-driven development produces distinct persistent bodies",()=>{
  const a=l.create("owner",0);assert.equal(m.inspect(a.live.body).n,1);
  const adult=tick(a,150),same=tick(a,150),other=tick(l.create("other",0),150),busy=tick(a,150,true);
  assert.deepEqual(adult,same);assert.notDeepEqual(adult.live.body.mech,other.live.body.mech);assert.notDeepEqual(adult.live.body.mech,busy.live.body.mech);
  const f=m.inspect(adult.live.body);// Development must produce several functional roles/tissues, not a fixed
  // complement of every role at cycle 150; needs and learning can change timing.
  assert.ok(f.n>20&&f.n<=m.MAX&&f.tissues>0&&f.counts.slice(2).filter(n=>n>0).length>=3);
  assert.equal(AriMechanogenesis.connected(m.geometry(adult.live.body).net).size,f.n);
  assert.equal(f.n,1+adult.live.body.births-adult.live.body.losses);
  assert.deepEqual(l.hydrate(JSON.parse(JSON.stringify(adult)),"owner",adult.updatedAt),adult);
  // Database JSONB textual representation includes separator spaces.
  assert.ok(Buffer.byteLength(JSON.stringify(adult).replaceAll('":','": ').replaceAll(",",", "))<32768);
});
test("growth consumes matter and energy, stops when insufficient; no cycle-count stage changes",()=>{
  const seed=l.create("owner",0),body={...seed.live.body,material:0};
  const s={...seed,live:{...seed.live,body}};
  const noMatter=m.develop(s,{energy:.99,reserve:.3,fatigue:.1,ambient:0,harvest:0},[.8,.2,.1,.2],"stable",true,1);
  assert.equal(noMatter.body.births,0);assert.equal(noMatter.cost,noMatter.body.cellMind.t[7]);
  const noEnergy=m.develop(seed,{energy:.22,reserve:.1,fatigue:.8,ambient:.02,harvest:.08},[.8,.2,.1,.2],"stable",true,1);
  assert.equal(noEnergy.body.births,0);
  const grown=m.develop(seed,{energy:.83,reserve:.3,fatigue:.1,ambient:.02,harvest:.05},[.8,.2,.1,.2],"stable",true,1);
  assert.equal(grown.body.births,1);assert.ok(grown.cost>0);
  assert.ok(Math.abs(grown.body.material-(seed.live.body.material+grown.body.lastMatter-1))<.0001);
  const old=tick(seed,70);
  const dormant=l.catchUp(old,old.updatedAt+4000*60);
  assert.deepEqual(dormant.live.body,old.live.body);
});
test("functional isolation changes actual physiology and sensing, restores automatically",()=>{
  // A controlled, connected fixture establishes every isolated role. A
  // developing live body is not required to retain every specialist at a fixed age.
  let s=l.create("role-isolation",0);const g=m.decode(s.live.body),pos=[],roles=[2,3,4,5];
  pos[220]=[0,0,0];roles.forEach((k,i)=>{g[i]=k*8+6;pos[i]=[Math.cos(i*Math.PI/2),Math.sin(i*Math.PI/2),0];});
  const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",O=AriOrganogenesis,M=AriMechanogenesis;
  const body=m.hydrate({...s.live.body,grid:O.legacy(g).map(v=>A[v]).join(""),mech:M.pack(g,pos,[]),org:O.pack(g,O.read(g)),births:4});
  s={...s,live:{...s.live,body}};
  const f=m.inspect(s.live.body);assert.ok(f.metabolism>0&&f.sensing>0&&f.transport>0&&f.repair>0);
  const p=l.physiology(s,0,.8,"stable",false,s.tick+1);
  assert.ok(l.physiology(l.isolate(s,2),0,.8,"stable",false,s.tick+1).harvest<p.harvest);
  const drained={...s,energy:.15,live:{...s.live,reserve:.3}};
  assert.ok(l.physiology(drained,4,0,"stable",false,s.tick+1).reserve<l.physiology(l.isolate(drained,3),4,0,"stable",false,s.tick+1).reserve);
  const fatigued={...s,live:{...s.live,fatigue:.6}};
  assert.ok(l.physiology(fatigued,4,0,"stable",false,s.tick+1).fatigue<l.physiology(l.isolate(fatigued,5),4,0,"stable",false,s.tick+1).fatigue);
  assert.notDeepEqual(l.senses(s,s.tick+1,"stable"),l.senses(l.isolate(s,4),s.tick+1,"stable"));
  const isolated=l.isolate(s,2,s.updatedAt+1);
  assert.equal(isolated.live.body.grid,s.live.body.grid);assert.equal(m.inspect(isolated.live.body).metabolism,0);
  assert.equal(tick(isolated,12).live.body.remaining,0);
});
test("migration preserves learned brain and persists new lattice; malformed disjoint cells are discarded",()=>{
  const s=tick(l.create("owner",0),50),old=structuredClone(s);delete old.live.body;
  const upgraded=l.hydrate(old,"owner",old.updatedAt);
  assert.deepEqual(upgraded.live.weights,old.live.weights);assert.equal(upgraded.tick,s.tick);assert.equal(m.inspect(upgraded.live.body).n,1);
  const invalid={...m.seed(),grid:"I"+"A".repeat(440),material:999};
  assert.equal(m.inspect(m.hydrate(invalid)).n,1);assert.equal(m.hydrate(invalid).material,12);
});
test("both public and owner surfaces load cellular engine; only owner surface exposes isolation",()=>{
  const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
  const home=read("home.html"),lab=read("ari-artificial-life-lab.html");
  for(const html of [home,lab])assert.ok(html.indexOf("js/ari-morphogenesis.js")<html.indexOf("js/ari-life-runtime.js"));
  assert.doesNotMatch(home,/liveIsolate/);assert.match(lab,/id="liveIsolateMetabolism"/);
  assert.match(read("js/ari-life-renderer.js"),/if\(live\?\.body&&root\.AriMorphogenesis\)/);
});
