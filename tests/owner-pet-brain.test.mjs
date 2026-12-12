import test from "node:test";
import assert from "node:assert/strict";
import {createBrain,validBrain,policy,evolve,morphology} from "../js/owner-pet-brain.mjs";
const now=Date.parse("2026-12-12T12:00:00Z");
const pet=()=>({seed:423,born_at:new Date(now-86400000).toISOString(),interactions:0,mutations:0,revision:0,brain:createBrain(423)});
test("seed deterministic and state is immutable",()=>{const p=pet();assert.deepEqual(p.brain,createBrain(p.seed));evolve(p,"pet",now);assert.deepEqual(p.brain,createBrain(p.seed));});
test("feedback changes neural preference in correct direction",()=>{const p=pet(),before=policy(p,now).prob,k=before.indexOf(Math.max(...before));assert.ok(policy({...p,brain:evolve(p,"pet",now)},now).prob[k]>before[k]);assert.ok(policy({...p,brain:evolve(p,"explore",now)},now).prob[k]<before[k]);});
test("mutations inherit prior genome and persist in bounded state",()=>{const p=pet();let prior=p.brain;for(let i=0;i<10000;i++){p.brain=evolve(p,["pet","explore","mutate"][i%3],now+i*1000);p.revision++;assert.ok(validBrain(p.brain));}assert.notDeepEqual(prior.genome,p.brain.genome);});
test("offline age and normalized morphology",()=>{const p=pet(),m=morphology(p,now);assert.equal(morphology(p,now+86400000).age-m.age,86400);assert.ok(Math.abs(m.weights.reduce((a,b)=>a+b,0)-1)<1e-10);});
