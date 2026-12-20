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
const M=globalThis.AriMechanogenesis,O=globalThis.AriOrganogenesis,B=globalThis.AriMorphogenesis,L=globalThis.AriLifeRuntime,C=globalThis.AriCommunication,R=globalThis.AriLabReport;
test("connected sensory, support and transport pathways are necessary for integrated muscle and alter actual work",()=>{
  const g=Array(441).fill(0),p=[];
  // A real contact chain: sensory -> muscle -> muscle -> structural support; adjacent carrier.
  const cells=[[220,39,0,0],[1,63,1,0],[2,63,2,0],[3,55,3,0],[4,31,2,1]];
  for(const [i,v,x,y] of cells){g[i]=v;p[i]=[x,y];}
  const net=M.graph(g,p),o=O.read(g);o.exc[220]=1;o.exc[1]=.5;o.nut[1]=.9;o.nut[2]=.9;o.stiff[3]=1;
  const normal=O.integration(g,net,o),s=O.integration(g,net,o,4);
  assert.equal(normal.metrics.integratedMuscle,2);assert.equal(s.metrics.integratedMuscle,0);
  assert.equal(O.integration(g,net,o,6).metrics.integratedMuscle,0);
  assert.equal(O.integration(g,net,o,3).metrics.integratedMuscle,0);
  const prepare=role=>O.prepare(g,p,net,o,.95,0,1,[.9,.2,.5,.1],role);
  assert.ok(prepare(0).active[1]>prepare(4).active[1]);
  assert.ok(prepare(0).active[1]>prepare(6).active[1]);
  assert.ok(prepare(0).active[1]>prepare(3).active[1]);
});
test("new communication windows last eight active cycles, real response can settle them early, hidden calls abstain",()=>{
  let s=L.create("window",0); let opened=false;
  for(let i=0;i<100;i++){s=L.step(s);if(s.live.comm.w?.[0]&&s.live.comm.w[5]===s.tick){opened=true;break;}}
  assert.ok(opened);assert.equal(s.live.comm.w[2],8);
  const original=s;
  for(let i=0;i<5;i++)s=L.step(s);
  assert.equal(s.live.comm.w[2],3);
  s=L.respond(s,3,s.updatedAt+1);assert.equal(s.live.comm.w,null);
  assert.equal(L.suspendCommunication(original,original.updatedAt+1).live.comm.aborted,original.live.comm.aborted+1);
});
test("trait measurement migration preserves prior lifetime/body and reverts only unfinished older variant",()=>{
  let s=L.create("legacy-score",0);
  for(let i=0;i<30;i++)s=L.step(s);
  const previous=structuredClone(s);delete previous.live.adaptation.metric;
  const migrated=L.hydrate(previous,"legacy-score",previous.updatedAt);
  assert.equal(migrated.tick,previous.tick);assert.deepEqual(migrated.live.body,previous.live.body);
  assert.deepEqual(migrated.live.weights,previous.live.weights);assert.deepEqual(migrated.live.comm,previous.live.comm);
  assert.deepEqual(migrated.live.traits,previous.live.adaptation.parent);
  assert.equal(migrated.live.adaptation.metric,2);assert.equal(migrated.live.adaptation.count,0);
  assert.equal(migrated.live.adaptation.generation,previous.live.adaptation.generation);
});
test("export distinguishes revision and observed integration without modifying account",()=>{
  let s=L.create("report",0);for(let i=0;i<80;i++)s=L.step(s);
  const before=JSON.stringify(s),rows=L.organProbe(s),report=R.liveReport(s,"test",[{modelRevision:3,rows}]);
  assert.equal(report.modelRevision,14);assert.equal(report.language.responseWindowActiveCycles,8);
  assert.equal(report.summary.integratedMuscles,B.inspect(s.live.body).integratedMuscle);
  assert.equal(JSON.stringify(s),before);
});
