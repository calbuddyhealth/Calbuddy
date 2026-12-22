import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
const L=globalThis.AriLifeRuntime,O=globalThis.AriOrganogenesis;
test("mature distant capture is reduced only in locality arm",()=>{
 const o={h:[-7,-7,0,0,0,0,0,0,0,0,0]};
 assert.ok(O.habitat(o,0,900,true).access<O.habitat(o,0,900,false).access);
 assert.equal(O.habitat(o,0,1,true).access,O.habitat(o,0,1,false).access);
});
test("survival arm is opt-in, deterministic, and does not mutate initial snapshot",()=>{
 const s=L.create("eco-matched",0),before=JSON.stringify(s);
 const run=research=>{let x=structuredClone(s);for(let i=0;i<30;i++)x=L.step(x,{improvements:research?L.selectionExperimentPolicy(x,"survival"):L.developmentPolicy(x)});return x;};
 const baseline=run(false),candidate=run(true);
 assert.equal(JSON.stringify(s),before);
 assert.deepEqual(candidate,run(true));
 assert.equal(candidate.tick,baseline.tick);
 assert.ok(Number.isFinite(candidate.energy)&&candidate.energy>=0&&candidate.energy<=1);
 assert.equal(L.developmentPolicy(s).ecophysiology,undefined);
});
