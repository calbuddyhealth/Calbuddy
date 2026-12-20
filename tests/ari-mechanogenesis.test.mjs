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
const M=globalThis.AriMechanogenesis,B=globalThis.AriMorphogenesis,L=globalThis.AriLifeRuntime;
const tick=(s,n)=>{for(let i=0;i<n;i++)s=L.step(s,{});return s;};
test("legacy lattice migration preserves cell identities, resources and differentiated roles",()=>{
  const b=B.seed(),g=b.grid.split("");g[219]="V";g[221]="d";g[242]="l";
  const old={...b,grid:g.join(""),births:3};delete old.mech;
  const migrated=B.hydrate(old);
  assert.equal(migrated.grid,old.grid);assert.equal(migrated.births,3);assert.deepEqual(B.hydrate(migrated),migrated);
  assert.equal(B.inspect(migrated).n,4);assert.equal(B.geometry(migrated).net.contacts,3);
});
test("actual physical contact determines delivery capabilities independently of storage IDs",()=>{
  const b=B.seed(),g=B.decode(b);g[0]=29;g[1]=21;
  const p=[],e=[];p[220]=[0,0];p[0]=[1,0];p[1]=[2,0];
  const line=B.hydrate({...b,grid:g.map(v=>"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[v]).join(""),mech:M.pack(g,p,e)});
  p[1]=[.5,.875];
  const triangle=B.hydrate({...line,mech:M.pack(g,p,e)});
  assert.equal(line.grid,triangle.grid);assert.equal(B.inspect(line).contacts,2);assert.equal(B.inspect(triangle).contacts,3);
  assert.notEqual(B.inspect(line).metabolism,B.inspect(triangle).metabolism);
  assert.equal(B.inspect(triangle).n,3);
});
test("compression relaxes and repair cells deposit supporting matrix without losing connected cells",()=>{
  const g=Array(441).fill(0);g[220]=13;g[1]=45;g[2]=45;g[3]=45;
  const p=[],e=[];p[220]=[0,0];p[1]=[.35,0];p[2]=[.3,.4];p[3]=[-.2,.3];
  const before=M.graph(g,p),motion=M.relax(g,p,e,()=>.3,[.5,.5,.5,.5],.95,false),after=M.graph(g,motion.p);
  assert.equal(M.connected(after).size,4);
  assert.ok(after.ids.reduce((a,i)=>a+after.pressure[i],0)<before.ids.reduce((a,i)=>a+before.pressure[i],0));
  assert.ok(motion.e[1]>0&&motion.e[220]>0);assert.ok(motion.movement>0);
  assert.equal(M.relax(g,p,e,()=>.3,[.5,.5,.5,.5],.95,true).e[1],0);
});
test("mature bodies remodel in persistent off-grid positions, remain connected and fit database capacity",()=>{
  const s=tick(L.setCapacity(L.create("owner",0),100,0),150),later=tick(s,30),body=s.live.body,v=B.geometry(body),metrics=B.inspect(body);
  assert.ok(metrics.n>=80&&metrics.n<=100);assert.equal(metrics.limit,100);assert.ok(metrics.contacts>metrics.n&&metrics.tissues>0&&metrics.matrix>0);
  assert.ok(v.net.ids.some(i=>v.p[i].some(x=>!Number.isInteger(x))));
  assert.equal(M.connected(v.net).size,metrics.n);assert.equal(M.connected(B.geometry(later.live.body).net).size,B.inspect(later.live.body).n);
  assert.notEqual(body.mech.p,later.live.body.mech.p);assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(later)),"owner",later.updatedAt),later);
  assert.ok(Buffer.byteLength(JSON.stringify(later).replaceAll('":','": ').replaceAll(",",", "))<32768);
});
test("public renderer executes actual geometry and only the owner lab exposes mechanics diagnostics",()=>{
  const s=tick(L.create("owner",0),20);let x=0;
  const grad={addColorStop(){}},ctx=new Proxy({}, {get:(t,k)=>k==="createRadialGradient"?()=>grad:k==="lineTo"?()=>x++:()=>{}});
  globalThis.AriLifeRenderer.drawMorphology(ctx,320,320,s,.5,.2,0);assert.ok(x>0);
  const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"),home=read("home.html"),lab=read("ari-artificial-life-lab.html");
  for(const html of [home,lab])assert.ok(html.indexOf("ari-mechanogenesis.js")<html.indexOf("ari-morphogenesis.js"));
  assert.doesNotMatch(home,/livePressure/);assert.match(lab,/id="livePressure"/);
});
