import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import "../js/ari-lab-report.js";
import P from "../js/ari-body-perception.js";
import {publicProjection} from "../server/ari-shared-life.js";
const L=AriLifeRuntime,B=AriMorphogenesis,M=AriMechanogenesis,O=AriOrganogenesis;
const chars="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
function mature(n=590){
 const size=n>441?1000:441,g=Array(size).fill(0),p=[],e=[],ids=[220,...Array.from({length:size},(_,i)=>i).filter(i=>i!==220)].slice(0,n),w=Math.ceil(Math.sqrt(n));
 ids.forEach((id,k)=>{g[id]=id===220?15:(((k%6)+2)*8+5);const x=k%w,y=Math.floor(k/w);p[id]=[M.quant(x-w/2+(y%2)*.42),M.quant((y-w/2)*.84),0];e[id]=.2;});
 const o=O.read(g);for(const i of ids){o.nut[i]=.65;o.stiff[i]=g[i]>>3===6?.6:0;}
 const state=L.create("mature-metabolism",0);
 const body=B.hydrate({...B.seed(),births:n-1,grid:O.legacy(g).map(x=>chars[x]).join(""),mech:M.pack(g,p,e),org:O.pack(g,o),material:12});
 return {...state,energy:0,live:{...state.live,body,reserve:0,fatigue:.1}};
}
const stock=s=>s.energy+s.live.reserve;
test("identical mature depleted organisms: regulated arm learns and recovers through resources, not a reset",()=>{
 let a=mature(),b=structuredClone(a);const initial=JSON.stringify(a);
 assert.equal(B.inspect(a.live.body).n,590);
 for(let i=0;i<16;i++){
   const before=stock(a);
   a=L.step(a,{signalAvailable:false});b=L.step(b,{signalAvailable:false,metabolic:false});
   const m=L.metabolicStatus(a),expected=before+a.live.lastAmbient+a.live.lastHarvest-a.live.lastCost+m.lastUnmetDemand-m.lastOverflow;
   assert.ok(Math.abs(stock(a)-expected)<.0005,"whole-cycle accounting");
   assert.ok(a.energy>=0&&a.energy<=1&&a.live.reserve>=0&&a.live.reserve<=L.RESERVE_MAX);
 }
 const m=L.metabolicStatus(a);
 assert.ok(stock(a)>stock(b)+.12,JSON.stringify({regulated:stock(a),control:stock(b)}));
 assert.ok(m.recoveries>=1);assert.equal(m.cycles,16);assert.ok(m.modeSamples.some(x=>x.correctionByNeed.some(v=>v!==0)));
 assert.equal(a.seed,b.seed);assert.equal(a.tick,b.tick);assert.equal(JSON.stringify(mature()),initial);
 assert.ok(B.inspect(a.live.body).n>=B.inspect(b.live.body).n-2);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(a)),"mature-metabolism",a.updatedAt),a);
 assert.deepEqual(L.step(a,{dormant:true}).live.met,a.live.met);
 assert.deepEqual(publicProjection(a).live.met,a.live.met);
 assert.equal(AriLabReport.liveReport(a,"fixture").metabolism.cycles,16);
 assert.equal(P.feedback(a).metabolism.cycles,16);
 console.log("Matched mature energy: regulated",stock(a),"control",stock(b),"modes",JSON.stringify(m.modeSamples));
});
test("activity has real tradeoffs; no free intake; full energy/reserve bookkeeping under scarcity",()=>{
 const s=mature(),full={...s,energy:.93,live:{...s.live,reserve:.33}};
 const active=L.physiology(full,0,.8,"stable",false,1,true,0),save=L.physiology(full,0,.8,"stable",false,1,true,2);
 assert.ok(save.cost<active.cost);assert.ok(save.harvest<active.harvest);
 assert.equal(L.physiology(s,4,1,"scarcity",false,1,true,2).harvest,0);
 const scarce=L.challenge(s,"scarcity",1),a=L.step(scarce,{signalAvailable:false});const m=L.metabolicStatus(a);
 assert.ok(Math.abs(stock(a)-(a.live.lastAmbient+a.live.lastHarvest-a.live.lastCost+m.lastUnmetDemand-m.lastOverflow))<.0005);
 assert.ok(m.lastUnmetDemand>=0);
 const healthy=L.step(full,{signalAvailable:false});assert.notEqual(L.metabolicStatus(healthy).mode,"Conservation");
 // Immature bodies retain the original physiology and don't accumulate fictitious samples.
 const baby=L.step(L.create("baby",0));assert.equal(L.metabolicStatus(baby).cycles,0);assert.equal(L.metabolicStatus(baby).enabled,false);
});
test("old snapshot migrates without changing body/identity, invalid policy values are bounded",()=>{
 const s=mature(),older=structuredClone(s);delete older.live.met;
 const h=L.hydrate(older,"mature-metabolism",older.updatedAt);
 assert.deepEqual(h.live.body,s.live.body);assert.equal(h.tick,s.tick);assert.equal(h.energy,s.energy);assert.equal(h.seed,s.seed);
 h.live.met={v:1,q:Array(9).fill(999),n:Array(9).fill(-100),mode:99,need:99,cycles:1e20,net:999,activity:5};
 const clean=L.hydrate(h,"mature-metabolism",h.updatedAt);const m=L.metabolicStatus(clean);assert.ok(m.modeSamples.every(x=>x.correctionByNeed.every(y=>y===.12)&&x.samples===0));assert.equal(m.mode,"Conservation");assert.equal(m.activity,.26);assert.equal(clean.live.met.length,91);
});
test("past actual margin estimates influence a future decision while internal safety wins at critical energy",()=>{
 const s=mature(),base={...s,energy:.53,live:{...s.live,reserve:.06}}, learned=structuredClone(base);
 // A differing learned forecast correction, not a direct actuator command or resource grant.
 learned.live.met={v:1,q:[0,0,0,.10,-.10,-.10,0,0,0],n:[0,0,0,15,15,15,0,0,0],cycles:45};
 const a=L.step(base,{signalAvailable:false}),b=L.step(learned,{signalAvailable:false});
 assert.notEqual(L.metabolicStatus(a).mode,L.metabolicStatus(b).mode);
 const critical={...learned,energy:.01,live:{...learned.live,reserve:0,met:{...learned.live.met,q:[0,0,0,0,0,0,.12,0,0]}}};
 assert.notEqual(L.metabolicStatus(L.step(critical,{signalAvailable:false})).mode,"Active");
});
