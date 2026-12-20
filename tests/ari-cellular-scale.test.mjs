import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-life-renderer.js";
const M=globalThis.AriMechanogenesis,O=globalThis.AriOrganogenesis,B=globalThis.AriMorphogenesis,L=globalThis.AriLifeRuntime;
const A="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_",cue=[.9,.6,.5,.7];
function fixture(n){
  const length=n>441?1000:441,g=Array(length).fill(0),p=[],e=[],ids=[220,...Array.from({length:length},(_,i)=>i).filter(i=>i!==220)].slice(0,n),width=Math.ceil(Math.sqrt(n));
  ids.forEach((i,k)=>{g[i]=i===220?15:(((k%6)+2)*8+5);const x=k%width,y=Math.floor(k/width);p[i]=[M.quant(x-width/2+(y%2)*.42),M.quant((y-width/2)*.84)];e[i]=.2;});
  const organ=O.read(g);for(const i of ids)if(g[i]>>3===6)organ.stiff[i]=.6;
  const body={...B.seed(),births:n-1,grid:O.legacy(g).map(x=>A[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,organ),material:12};
  const state=L.create("scale",0);return {...state,energy:.95,live:{...state.live,body:B.hydrate(body),reserve:.35}};
}
test("spatial hash exactly reproduces all-pairs contact adjacency, exposure and pressure",()=>{
 const s=fixture(251),v=B.geometry(s.live.body,false),{g,p,net}=v;let count=0;
 for(const i of net.ids){const expected=net.ids.filter(j=>i!==j&&M.dist(p[i],p[j])<=M.CONTACT);assert.deepEqual(net.adj[i],expected);
   const pressure=Math.min(1,expected.reduce((a,j)=>a+Math.max(0,M.radius(g[i])+M.radius(g[j])-M.dist(p[i],p[j])),0));assert.ok(Math.abs(pressure-net.pressure[i])<1e-10);count+=expected.length;}
 assert.equal(net.contacts,count/2);assert.ok(net.checks<net.ids.length*(net.ids.length-1)/2);
});
test("full 1,000-cell snapshot fits database cap, preserves identity, roles and learned state",()=>{
 const s=fixture(1000),b=s.live.body,f=B.inspect(b);
 assert.equal(f.n,1000);assert.equal(f.limit,1000);assert.ok(f.checks<30000);
 assert.equal(M.connected(B.geometry(b).net).size,1000);assert.ok(f.counts[6]>100&&f.counts[7]>100);
 const serialized=JSON.stringify(s);assert.ok(Buffer.byteLength(serialized.replaceAll('":','": ').replaceAll(",",", "))<36864);
 assert.deepEqual(L.hydrate(JSON.parse(serialized),"scale",s.updatedAt),s);
 const next=L.step(s);assert.ok(B.inspect(next.live.body).n<=1000);assert.equal(next.live.body.grid.length,1000);assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(next)),"scale",next.updatedAt),next);
 const lowered=L.setCapacity(s,100,1);assert.equal(B.inspect(lowered.live.body).n,1000);assert.equal(lowered.live.body.limit,100);assert.equal(lowered.live.body.grid,b.grid);assert.deepEqual(lowered.live.body.mech,b.mech);assert.deepEqual(lowered.live.body.org,b.org);
 const check=L.hydrate(JSON.parse(JSON.stringify(lowered)),"scale",1);assert.equal(B.inspect(check.live.body).n,1000);assert.equal(check.live.body.limit,100);
});
test("growth expands stable identity slots only when needed; a lowered ceiling never deletes",()=>{
 const s=fixture(441),p={energy:.95,reserve:.35,fatigue:.1,ambient:.03,harvest:.08};
 const grow=B.develop(s,p,cue,"stable",true,1,0);assert.equal(B.inspect(grow.body).n,442);assert.equal(grow.body.grid.length,1000);assert.equal(grow.body.births,s.live.body.births+1);
 const lowered=L.setCapacity(s,100,1),stop=B.develop(lowered,p,cue,"stable",true,1,0);assert.equal(B.inspect(stop.body).n,441);assert.equal(stop.body.births,s.live.body.births);
 const dead=L.setCapacity(s,100,1);assert.equal(B.inspect(dead.live.body).n,441);
 const noMatter={...s,live:{...s.live,body:{...s.live.body,material:0}}};assert.equal(B.develop(noMatter,{...p,ambient:0,harvest:0},cue,"stable",true,1,0).body.births,s.live.body.births);
});
test("new local storage and cloud reconciliation protect a scaled body from a newer legacy cached tab",async()=>{
 const input=fixture(500),old=L.create("scale",1000);delete old.live.body.scale;delete old.live.body.limit;
 old.updatedAt=5000;const clock=10000,store=new Map([["arixp.life.v1:scale",JSON.stringify(old)]]);let writes=0;
 const client={from(){let query={select(){return query;},eq(){return query;},maybeSingle:async()=>({data:{state:input}}),update(){writes++;return query;}};return query;}};
 const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"),ctx=vm.createContext({Date:class extends Date{static now(){return clock;}},calbuddySupabase:client,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)},document:{hidden:false,addEventListener(){},removeEventListener(){}},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){}});
 for(const p of ["ari-life-engine","ari-mechanogenesis","ari-organogenesis","ari-morphogenesis","ari-communication","ari-semiogenesis","ari-life-runtime","ari-life-session"])vm.runInContext(read("js/"+p+".js"),ctx);
 const session=ctx.AriLifeSession.open("scale");await new Promise(setImmediate);assert.equal(ctx.AriMorphogenesis.inspect(session.getState().live.body).n,500);assert.equal(writes,0);
 assert.ok(store.has("arixp.life.v8:scale"));store.set("arixp.life.v1:scale",JSON.stringify({...old,updatedAt:99999}));session.touch();assert.equal(ctx.AriMorphogenesis.inspect(session.getState().live.body).n,500);
 session.close();
});
test("large rendering uses simplified visible tissue and owner-only capacity controls",()=>{
 const s=fixture(1000),fake=new Proxy({}, {get:(t,k)=>k==="createRadialGradient"?()=>({addColorStop(){}}):()=>{}});
 globalThis.AriLifeRenderer.drawMorphology(fake,320,320,s,.5,.2,0);
 const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"),home=read("home.html"),lab=read("ari-artificial-life-lab.html");
 assert.doesNotMatch(home,/id="liveCapacity"/);assert.match(lab,/id="liveCapacity"/);assert.match(lab,/value="1000"/);
});

test("full 1,000-cell body and 500 learned signs fit the existing 36 KiB storage constraint",()=>{
 const s=fixture(1000),semi=globalThis.AriSemiogenesis;
 for(let i=0;i<500;i++){
   s.live.semi=semi.hear(s.live.semi,"t:sign"+i,1);
   s.live.semi=semi.reveal(s.live.semi,i%4,s.seed,i);
 }
 assert.equal(semi.count(s.live.semi),500);
 s.live.comm.e=" _".trim().repeat(600);s.live.comm.n.fill(1e7);s.live.comm.stats=s.live.comm.stats.map(()=>[1e7,1e7,1e7]);
 s.live.semi.m.fill(1e7);s.live.languageEffects=[1e7,1e7];
 s.live.cx={v:1,q:[100,100,100],n:1e7,m:1e7,c:1e7,e:1e9,h:"0123456".repeat(8),a:[1e7,100,100,100,100,100,100],p:"_".repeat(30),b:[3,1,1e7,1e7,1e7,1e7,100,100,100,-100],s:[3,63,63,120,...Array(8).fill(1e7),3,100,100,1,1e9,120]};
 s.live.body.cellMind={v:1,c:"_____v".repeat(1000),t:[1e7,1e7,1e7,1e7,1e7,1,1,.002,1000,1000,1000,1]};
 s.live.body.collective={v:3,c:"_____".repeat(1000),t:[1e7,1e7,1e7,1e7,1e7,1,.0003,1000,1000,1e7,1e7,1,1,1e7,...Array(10).fill(1e7)]};
 const g=B.geometry(s.live.body).g,genes=O.genetics.read(g,s.live.body.genetics);for(const i of M.ids(g))genes.alleles[i]=15;genes.t.fill(1e7);s.live.body.genetics=O.genetics.pack(g,genes);
 const bytes=Buffer.byteLength(JSON.stringify(s).replaceAll('":','": ').replaceAll(",",", "));
 assert.ok(bytes<36864,"serialized bytes "+bytes);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(s)),"scale",s.updatedAt),s);
 console.log("Full body + vocabulary snapshot bytes:",bytes);
});
