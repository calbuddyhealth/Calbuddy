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
import "../js/ari-lab-report.js";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url),"utf8");
const R=globalThis.AriLabReport,L=globalThis.AriLifeRuntime,S=globalThis.AriSemiogenesis;
test("owner dashboard defaults to a single accessible view, retains all interventions, and keeps the report behind the gate",()=>{
 const html=read("ari-artificial-life-lab.html"),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(ids.length,new Set(ids).size);
 assert.match(html,/<section id="lifeLabWorkspace" hidden>/);
 assert.match(html,/id="labExportAll" disabled/);
 assert.match(html,/id="lab-panel-overview" role="tabpanel" aria-labelledby="lab-tab-overview">/);
 for(const name of ["body","language","experiments"]){
   assert.match(html,new RegExp('id="lab-tab-'+name+'" role="tab" aria-controls="lab-panel-'+name+'" aria-selected="false"'));
   assert.match(html,new RegExp('id="lab-panel-'+name+'" role="tabpanel" aria-labelledby="lab-tab-'+name+'" hidden'));
 }
 for(const id of ["liveCanvas","liveCapacity","liveOrganProbe","liveIsolateMuscle","liveCommTrial","liveSemiExchange","liveScarcity","liveExport","lifeLabStart","lifeRunBaseline","lifeExport","genesisRun","genesisStop","genesisExport"])
   assert.ok(ids.includes(id),id);
 assert.doesNotMatch(read("home.html"),/ari-lab-report|labExportAll/);
});
test("report decodes all 500 signs, actual physiology and evidence, without changing state",()=>{
 let s=L.create("synthetic-only",1);
 for(let i=0;i<500;i++){let semi=S.hear(s.live.semi,"t:sign"+i,1);semi=S.reveal(semi,i%4,s.seed,i);s={...s,live:{...s.live,semi}};}
 const prev=JSON.stringify(s),probe={at:1,tick:s.tick,rows:L.organProbe(s)};
 const live=R.liveReport(s,"Local state",[probe]);
 const controlled=[{at:1,scenario:"stable",seed:"control",source:"local",rows:[globalThis.AriLife.suite("control","stable","instinct",2)]}];
 const genesis=[{at:1,config:{seed:"holdout"},rows:[{kind:"neural",trials:[{yield:.4}]}]}];
 const report=R.build({live,controlled,genesis,legacy:{origin:"isolated",state:globalThis.AriLife.create("legacy",1)},now:1234});
 assert.equal(report.schemaVersion,1);assert.equal(report.format,"ari-xp-owner-lab-report");
 assert.equal(report.summary.learnedSigns,500);assert.equal(report.live.language.lexicon.length,500);
 assert.equal(report.summary.cellCount,globalThis.AriMorphogenesis.inspect(s.live.body).n);
 assert.deepEqual(report.live.state,s);assert.equal(report.live.matchedFunctionProbes.length,1);
 assert.deepEqual(report.isolated.controlled,controlled);assert.deepEqual(report.isolated.genesis,genesis);
 assert.equal(JSON.stringify(s),prev);assert.equal(report.summary.controlledRuns,1);
 assert.match(R.filename(1234),/^ari-lab-report-1970-01-01T00-00-01-234Z\.json$/);
 assert.throws(()=>R.build({live:null}),/not ready/);
});
test("actual export handler downloads one report after owner verification, tabs switch, sign-out blocks export",async()=>{
 const els=new Map(),tabs=[],downloads=[];let authChange,resolveVerification;
 function element(id){if(els.has(id))return els.get(id);const attrs=new Map(),handlers={};
   const e={id,hidden:id==="lifeLabWorkspace"||id==="labExportStatus"||id.startsWith("lab-panel-")&&id!=="lab-panel-overview",disabled:id==="labExportAll",value:"",textContent:"",children:[],handlers,
     addEventListener:(k,fn)=>handlers[k]=fn,setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),replaceChildren(){this.children=[]},appendChild(x){this.children.push(x)},append(...x){this.children.push(...x)},remove(){},focus(){},click(){if(id==="anchor")downloads.push(this.download);else handlers.click?.()},dispatchEvent(){}};
   els.set(id,e);return e;
 }
 for(const name of ["overview","body","language","experiments"]){const t=element("lab-tab-"+name);t.setAttribute("aria-controls","lab-panel-"+name);tabs.push(t);}
 let payloadBlob;const fakeURL={createObjectURL:x=>(payloadBlob=x,"blob:mock"),revokeObjectURL(){}};
 const s=L.create("synthetic",1),live=R.liveReport(s,"mock");
 const controlled=[{at:1,scenario:"stable",seed:"control",source:"local",rows:[]}],genesis=[{at:2,config:{seed:"genesis"},rows:[]}];
 const fakeSession={access_token:"private-token",user:{id:"private-owner"}};
 const ctx=vm.createContext({window:null,document:{getElementById:element,querySelectorAll:()=>tabs,createElement:tag=>element(tag==="a"?"anchor":tag),body:element("body"),addEventListener(){},createTextNode:x=>x},
   AriLife:globalThis.AriLife,AriLifeRenderer:{mount:()=>()=>{}},AriLabReport:R,AriLiveLab:{unlock(){},lock(){},report:()=>live},AriGenesisLab:{unlock(){},lock(){},results:()=>genesis},
   calbuddySupabase:{auth:{getSession:async()=>({data:{session:fakeSession}}),onAuthStateChange:fn=>authChange=fn}},
   fetch:()=>new Promise(resolve=>{resolveVerification=()=>resolve({ok:true,json:async()=>({success:true,ownerOnly:true,providers:{}})});}),
   localStorage:{getItem:key=>key.includes("history")?JSON.stringify(controlled):null,setItem(){}},URL:fakeURL,Blob,Date,setTimeout:()=>0,clearInterval(){},setInterval:()=>1,scrollTo(){},addEventListener(){}});
 ctx.window=ctx;vm.runInContext(read("js/ari-life-lab.js"),ctx);
 element("labExportAll").click();assert.equal(downloads.length,0);
 await new Promise(setImmediate);assert.equal(element("lifeLabWorkspace").hidden,true);resolveVerification();await new Promise(setImmediate);
 assert.equal(element("lifeLabWorkspace").hidden,false);assert.equal(element("labExportAll").disabled,false);
 tabs[2].click();assert.equal(element("lab-panel-language").hidden,false);assert.equal(element("lab-panel-overview").hidden,true);
 element("labExportAll").click();assert.equal(downloads.length,1);
 const data=JSON.parse(await payloadBlob.text());assert.equal(data.summary.controlledRuns,1);assert.equal(data.summary.genesisRuns,1);
 assert.ok(!JSON.stringify(data).includes("private-token"));assert.ok(!JSON.stringify(data).includes("private-owner"));
 authChange("SIGNED_OUT",null);assert.equal(element("labExportAll").disabled,true);assert.equal(element("lifeLabWorkspace").hidden,true);
 element("labExportAll").click();assert.equal(downloads.length,1);
});
