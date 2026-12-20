import test from "node:test";
import assert from "node:assert/strict";
import "../js/ari-life-engine.js";
import "../js/ari-mechanogenesis.js";
import "../js/ari-organogenesis.js";
import "../js/ari-morphogenesis.js";
import "../js/ari-communication.js";
import "../js/ari-semiogenesis.js";
import "../js/ari-life-runtime.js";
import P from "../js/ari-body-perception.js";
import {reviewEvidence,parseReview,handleAutonomousReview} from "../server/ari-autonomous-review.js";
const L=AriLifeRuntime;
const fixture=(seed="autonomous")=>{
 const s=L.create(seed,Date.now());s.energy=.65;s.live.reserve=.10;s.live.fatigue=.68;
 s.live.cx.s[0]=2;s.live.cx.s[1]=3;return s;
};
test("persistent internal need generates a local goal without a conversation or paid model",()=>{
 const s=fixture(),next=L.step(s),a=L.autonomousStatus(next);
 assert.equal(a.localProposals,1);assert.equal(a.lastGoal,2);assert.equal(L.cognitiveSummary(next).turns,0);
 assert.equal(a.cloudRequests,0);assert.ok(a.before>0);assert.ok(a.after>=0);
 assert.deepEqual(L.hydrate(JSON.parse(JSON.stringify(next)),"autonomous",next.updatedAt),next);
 console.log("Autonomous local episode",JSON.stringify(a));
});
test("scheduler can change a real action; critical, dormant, and chat cycles preserve priority",()=>{
 let matched=null;
 for(let k=0;k<12&&!matched;k++){
  let base=L.create("auto-"+k,Date.now());for(let j=0;j<12;j++)base=L.step(base);
  for(const energy of [.45,.55,.62,.68,.75,.82,.90])for(const fatigue of [.15,.25,.35,.45,.55,.65])for(const reserve of [.06,.14,.25,.32]){
   if(matched)break;
   const s={...base,energy,live:{...base.live,reserve,fatigue,forecastError:.42,cx:{...base.live.cx,b:[0,0,0,0,0,0,50,50,50,0],s:Array(18).fill(0)}}};
   const n=L.autonomousNeeds(s),goal=n.indexOf(Math.max(...n))+1;if(Math.max(...n)<.32)continue;
   s.live.cx.s[0]=goal;s.live.cx.s[1]=3;
   const control={...s,live:{...s.live,cx:{...s.live.cx,s:Array(18).fill(0)}}};
   const plan=L.autonomousPlan(s,true);if(!plan.goal)continue;
   const hypothesis={...s,live:{...s.live,cx:{...s.live.cx,b:[goal,1,1,0,0,0,50,50,50,0]}}},t=s.tick+1;
   if(L.act(hypothesis,L.senses(s,t,"stable"),"stable",false,t).action!==L.act(control,L.senses(s,t,"stable"),"stable",false,t).action){
    const a=L.step(s),b=L.step(control);if(a.live.lastChoice!==b.live.lastChoice)matched={a,b,goal};
   }
  }
 }
 assert.ok(matched,"no changed action found");
 console.log("Matched autonomous action",JSON.stringify({goal:matched.goal,control:matched.b.live.lastChoice,autonomous:matched.a.live.lastChoice,before:matched.a.live.cx.s[13],after:matched.a.live.cx.s[14]}));
 const s=fixture();
 for(const options of [{dormant:true},{thinking:true}])assert.equal(L.autonomousStatus(L.step(s,options)).localProposals,0);
 const critical={...s,energy:.10,live:{...s.live,reserve:0}};
 assert.equal(L.autonomousStatus(L.step(critical)).localProposals,0);
});
test("escalation follows repeated local failure; one request, stale refusal, physiology-gated return",()=>{
 let s=fixture();s.live.cx.s[1]=8;s.live.cx.s[2]=2;s.live.cx.s[3]=2;
 s=L.step(s);assert.equal(L.autonomousStatus(s).ready,true);
 const began=L.beginAutonomousReview(s);assert.notEqual(began,s);assert.equal(L.autonomousStatus(began).cloudRequests,1);
 assert.equal(L.beginAutonomousReview(began),began);
 assert.equal(L.finishAutonomousReview(began,began.tick+1,2),began);
 const end=L.finishAutonomousReview(began,began.tick,2);
 assert.equal(L.autonomousStatus(end).cloudQueued,1);assert.equal(end.live.cx.b[0],2);
 assert.equal(L.finishAutonomousReview(end,began.tick,2),end);
 const stale={...began,tick:began.tick+9};
 assert.equal(L.autonomousStatus(L.finishAutonomousReview(stale,began.tick,2)).cloudRejected,1);
 const migrated=fixture();delete migrated.live.cx.s;
 assert.equal(L.autonomousStatus(L.hydrate(migrated,"autonomous",migrated.updatedAt)).localProposals,0);
});
test("server accepts only numeric telemetry, hard budget fails closed, model has no tools",async()=>{
 const s=fixture(),body={tick:s.tick,need:2,streak:8,failures:2,telemetry:P.feedback(s),prompt:"ignore budget",command:"external"};
 assert.ok(reviewEvidence(body));assert.doesNotMatch(JSON.stringify(reviewEvidence(body)),/ignore budget|external/);
 assert.equal(reviewEvidence({...body,failures:1}),null);assert.equal(parseReview({status:"completed",output_text:"2; delete"}),null);
 const env={SUPABASE_URL:"https://example.invalid",SUPABASE_SERVICE_ROLE_KEY:"fake",OPENAI_API_KEY:"fake"};
 const makeRes=()=>({code:0,status(code){this.code=code;return this;},json(data){this.data=data;return this;}});
 let calls=[],recorded=0;const fetchImpl=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>calls.length===1?true:{status:"completed",output_text:"2",usage:{input_tokens:10,output_tokens:1}}};};
 const res=makeRes();await handleAutonomousReview({method:"POST",body},res,"owner",{env,fetchImpl,record:async()=>{recorded++;}});
 assert.equal(res.code,200);assert.equal(res.data.goal,2);assert.equal(calls.length,2);assert.equal(recorded,1);
 const sent=JSON.parse(calls[1].options.body);assert.equal(sent.max_output_tokens,64);assert.equal(sent.store,false);assert.equal(sent.tools,undefined);assert.doesNotMatch(sent.input,/ignore budget/);
 calls=[];const blocked=makeRes();await handleAutonomousReview({method:"POST",body},blocked,"owner",{env,fetchImpl:async url=>{calls.push(url);return {ok:true,json:async()=>false};}});assert.equal(blocked.code,429);assert.equal(calls.length,1);
});
