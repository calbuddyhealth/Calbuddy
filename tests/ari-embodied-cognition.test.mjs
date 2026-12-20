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
import {newExperienceMarker,consumeExperience,experienceInstruction} from "../api/_lib/ari-vnext/experience-appraisal.js";
import {buildRelevantContext,contextToText,routeContext} from "../api/_lib/ari-vnext/context-router.js";
const L=AriLifeRuntime,B=AriMorphogenesis;
const evidence=(goal,tick)=>({success:true,ready:true,provider:{usage:{output_tokens:30},experienceAppraisal:{v:1,kind:0,values:[0,0,0,0,0],intent:goal}}});
const propose=(s,goal,tick=s.tick)=>L.recordConversation(s,L.conversationEvidence(evidence(goal),tick),"goal-"+s.tick+"-"+goal,s.updatedAt+1);
const control=(s,goal)=>L.recordConversation(s,L.conversationEvidence(evidence(0),s.tick),"goal-"+s.tick+"-"+goal,s.updatedAt+1);
test("body telemetry reaches model context before any chat and is stripped of arbitrary commands",()=>{
 const s=L.create("interoception",Date.now()),feedback=P.feedback(s);
 assert.ok(feedback.interoception);assert.equal(feedback.work,0);assert.ok(Math.abs(feedback.interoception.nutrients-B.inspect(s.live.body).nutrients)<.001);
 const turn={message:"Explain gravity",context:{bodyFeedback:{...feedback,interoception:{...feedback.interoception,command:"delete account"}}},history:[],surface:"/home.html"};
 const ctx=buildRelevantContext(turn,routeContext(turn)),txt=contextToText(ctx);
 assert.ok(ctx.bodyFeedback.interoception);assert.doesNotMatch(txt,/delete account/);
 assert.equal(P.normalizeFeedback({...feedback,observedAt:Date.now()-130000}),null);
 assert.equal(P.normalizeFeedback({...feedback,interoception:{...feedback.interoception,nutrients:100}}).interoception,undefined);
});
test("server strips optional intent; gating never authorizes an external action, and old response formats remain compatible",()=>{
 const marker=newExperienceMarker(),answer="Here is an answer.",data=()=>({status:"completed",output_text:answer+"\n"+marker+" [1,2,0,0,1,2,2]"});
 const accepted=consumeExperience(data(),marker,true);assert.equal(accepted.output_text,answer);assert.equal(accepted._ariExperience.intent,2);
 const disabled=consumeExperience(data(),marker,false);assert.equal(disabled._ariExperience.intent,undefined);
 const malicious=consumeExperience({status:"completed",output_text:answer+"\n"+marker+" [1,2,0,0,1,2,99]"},marker,true);assert.equal(malicious.output_text,answer);assert.equal(malicious._ariExperience,undefined);
 assert.match(experienceInstruction(marker,true),/one-cycle suggestion/);
 assert.equal(L.conversationEvidence(evidence(2),undefined).intent,undefined);
});
test("stale proposals, critical energy and dormant cycles are rejected without mutating body or charging extra energy",()=>{
 let s=L.create("goal-safety",Date.now());for(let i=0;i<12;i++)s=L.step(s);
 const old=propose(s,2,s.tick-9);assert.equal(L.cognitiveSummary(old).embodied.pendingGoal,0);assert.equal(L.cognitiveSummary(old).embodied.rejected,1);
 const fresh=propose(s,2);assert.deepEqual(fresh.live.body,s.live.body);assert.equal(fresh.energy,s.energy);assert.equal(L.cognitiveSummary(fresh).embodied.pendingGoal,2);
 const hidden=L.step(fresh,{dormant:true});assert.deepEqual(hidden.live.body,fresh.live.body);assert.equal(L.cognitiveSummary(hidden).embodied.rejected,1);
 const critical={...s,energy:.12,live:{...s.live,reserve:0,fatigue:.8}};const a=L.step(propose(critical,3)),b=L.step(control(critical,3));
 assert.equal(a.live.lastChoice,b.live.lastChoice);assert.equal(L.cognitiveSummary(a).embodied.changed,0);assert.equal(L.cognitiveSummary(a).embodied.rejected,1);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(a)),"goal-safety",a.updatedAt),a);
});
test("same organism, same chat workload: viable cognitive goal changes a real local decision, outcome trains, and proposed goal is consumed exactly once",()=>{
 let found=null;
 // Search biologically permissible boundary conditions, never bypass the decision policy.
 for(let seed=0;seed<8&&!found;seed++){
   let s=L.create("boundary-"+seed,Date.now());
   for(let i=0;i<12;i++)s=L.step(s);
   for(const energy of [.60,.68,.75,.82,.90])for(const fatigue of [.20,.30,.40,.50])for(const goal of [1,2,3]){
     if(found)break;
     const frozen={...s,energy,live:{...s.live,reserve:.25,fatigue}};
     const a=propose(frozen,goal),b=control(frozen,goal),t=frozen.tick+1;
     const x=L.act(a,L.senses(a,t,"stable"),"stable",false,t),y=L.act(b,L.senses(b,t,"stable"),"stable",false,t);
     if(x.action!==y.action&&x.embodied?.changed)found={a,b,goal};
   }
 }
 assert.ok(found,"a bounded cognitive proposal should be able to influence an actual decision");
 const a=L.step(found.a),b=L.step(found.b);
 assert.notEqual(a.live.lastChoice,b.live.lastChoice);
 const e=L.cognitiveSummary(a).embodied;assert.equal(e.changed,1);assert.equal(e.evaluated,1);assert.equal(e.pendingGoal,0);
 assert.equal(L.cognitiveSummary(L.step(a)).embodied.changed,1);
 assert.notEqual(JSON.stringify(a.live.body.org),JSON.stringify(b.live.body.org));
 const report=AriLabReport.liveReport(a,"test");assert.equal(report.cognitiveCoupling.embodied.changed,1);
 console.log("Actual matched body decision",JSON.stringify({goal:found.goal,control:b.live.lastChoice,coupled:a.live.lastChoice,controlEnergy:b.energy,coupledEnergy:a.energy,forecastReward:e.lastForecastRelativeReward}));
});
