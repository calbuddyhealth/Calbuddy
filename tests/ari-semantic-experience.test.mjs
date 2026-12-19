import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import {newExperienceMarker,consumeExperience} from "../api/_lib/ari-vnext/experience-appraisal.js";
import P from "../js/ari-body-perception.js";
import {buildRelevantContext,contextToText,routeContext} from "../api/_lib/ari-vnext/context-router.js";
const L=AriLifeRuntime,B=AriMorphogenesis;
const result=(kind,values)=>({success:true,ready:true,provider:{usage:{output_tokens:100,output_tokens_details:{reasoning_tokens:30}},experienceAppraisal:{v:1,kind,values}}});
test("optional numeric appraisal is stripped from both text sources and validated",()=>{
 const marker=newExperienceMarker(),original="Here is the response.",text=original+"\n"+marker+" [2,3,2,1,3,0]";
 const data=consumeExperience({status:"completed",output_text:text,output:[{type:"message",content:[{type:"output_text",text}]}]},marker);
 assert.equal(data.output_text,original);assert.equal(data.output[0].content[0].text,original);
 assert.deepEqual(data._ariExperience,{v:1,kind:2,values:[3,2,1,3,0]});
 for(const [suffix,status] of [[" [2,4,2,1,3,0]","completed"],[" [2,3,2,1,3,0]","incomplete"],[" [2,3","completed"]]){
   const d=consumeExperience({status,output_text:original+"\n"+marker+suffix},marker);
   assert.equal(d.output_text,original);assert.equal(d._ariExperience,undefined);
 }
 const d=consumeExperience({output_text:text,output:[{type:"function_call"}]},marker);assert.equal(d._ariExperience,undefined);
 const unchanged=consumeExperience({output_text:original},marker);assert.equal(unchanged.output_text,original);assert.equal(unchanged._ariExperience,undefined);
});
test("appraisal learns a compact expectation without storing words or instantly changing anatomy",()=>{
 const s=L.create("semantic-learning",1700000000000),high=L.conversationEvidence(result(2,[3,3,2,3,0])),low=L.conversationEvidence(result(2,[0,0,0,0,0]));
 assert.equal(high.work,low.work);assert.notDeepEqual(high.appraisal,low.appraisal);
 const a=L.recordConversation(s,high,"private-receipt",s.updatedAt+1);
 assert.deepEqual(a.live.body,s.live.body);assert.equal(a.energy,s.energy);assert.equal(L.cognitiveSummary(a).learnedProfiles,1);
 assert.ok(L.cognitiveSummary(a).semanticSurprise>0);assert.doesNotMatch(JSON.stringify(a.live.cx),/private-receipt/);
 const b=L.recordConversation(a,high,"repeated",a.updatedAt+1);assert.ok(L.cognitiveSummary(b).semanticSurprise<L.cognitiveSummary(a).semanticSurprise);
 assert.equal(L.recordConversation(b,high,"repeated"),b);
 const restored=L.hydrate(structuredClone(b),"semantic-learning",b.updatedAt);assert.deepEqual(restored.live.cx,b.live.cx);
 const old=structuredClone(b);delete old.live.cx.a;delete old.live.cx.p;
 const migrated=L.hydrate(old,"semantic-learning",b.updatedAt);assert.equal(migrated.live.cx.n,b.live.cx.n);assert.equal(migrated.live.cx.a[0],0);assert.deepEqual(migrated.live.body,b.live.body);
});
test("identical token workload with different semantic appraisal changes real developmental trajectories",()=>{
 let s=L.create("semantic-growth",1700000000000);for(let i=0;i<35;i++)s=L.step(s);
 let high=structuredClone(s),routine=structuredClone(s);
 const rich=L.conversationEvidence(result(2,[3,3,3,3,0])),plain=L.conversationEvidence(result(2,[0,0,0,0,0]));
 for(let i=0;i<80;i++){
   if(i%8===0){high=L.recordConversation(high,rich,"rich"+i,high.updatedAt+1);routine=L.recordConversation(routine,plain,"plain"+i,routine.updatedAt+1);}
   high=L.step(high);routine=L.step(routine);
 }
 assert.equal(L.cognitiveSummary(high).semanticTurns,10);assert.equal(L.cognitiveSummary(routine).semanticTurns,10);
 assert.ok(L.cognitiveSummary(high).extraEnergy>L.cognitiveSummary(routine).extraEnergy);
 assert.notDeepEqual(high.live.body.mech,routine.live.body.mech);
 assert.equal(B.inspect(high.live.body).limit,B.inspect(routine.live.body).limit);
 assert.equal(AriMechanogenesis.connected(B.geometry(high.live.body).net).size,B.inspect(high.live.body).n);
 console.log("Matched semantics:",JSON.stringify({rich:{energy:L.cognitiveSummary(high).extraEnergy,sensory:B.inspect(high.live.body).counts[4]},routine:{energy:L.cognitiveSummary(routine).extraEnergy,sensory:B.inspect(routine.live.body).counts[4]}}));
});
test("active semantics are validated for model context and disappear after pressure decays",()=>{
 let s=L.create("feedback-semantic",1700000000000);
 s=L.recordConversation(s,{work:0,gap:0,memory:0,appraisal:{v:1,kind:1,values:[3,3,3,3,0]}},"sample",s.updatedAt+1);
 const feedback=P.feedback(s),turn={message:"Explain gravity",history:[],surface:"/home.html",context:{bodyFeedback:feedback}};
 const selected=buildRelevantContext(turn,routeContext(turn));assert.ok(selected.bodyFeedback.semanticNovelty>0);
 assert.match(contextToText(selected),/semantic|appraisal/i);
 for(let i=0;i<40;i++)s=L.step(s);assert.equal(L.cognitiveDemand(s).cost,0);
});
