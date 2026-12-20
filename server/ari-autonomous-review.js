// Opt-in owner pilot. No cron, user messages, tools, hidden thoughts or external operations.
import { recordOpenAIUsage } from "../api/_lib/ai-provider-usage.js";
const MODEL="gpt-4o-mini", ENDPOINT="/api/ari-owner-intelligence-controls?autonomous_review=1";
const validInt=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const finite=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;
export function reviewEvidence(body,now=Date.now()){
  const {tick,need,streak,failures,telemetry:t}=body||{},i=t?.interoception;
  if(!validInt(tick,0,1e8)||!validInt(need,1,3)||!validInt(streak,8,63)||!validInt(failures,2,63)||t?.tick!==tick||
    !finite(t?.observedAt,now-30000,now+10000)||!finite(t.energy,0,1)||!finite(t.fatigue,0,1)||i?.v!==1||
    !finite(i.reserve,0,.35)||![i.nutrients,i.waste,i.pressure,i.imbalance].every(v=>finite(v,0,1))||
    !validInt(i.action,0,4)||!Array.isArray(i.patches)||i.patches.length!==4||!i.patches.every(v=>finite(v,0,1))||t.energy+i.reserve<.40)return null;
  // Only fixed numeric fields; no prompt text, raw snapshot, personal data or commands.
  return {tick,need,streak,failures,energy:t.energy,fatigue:t.fatigue,reserve:i.reserve,nutrients:i.nutrients,waste:i.waste,pressure:i.pressure,imbalance:i.imbalance,action:i.action,patches:i.patches.map(v=>Math.round(v*1000)/1000)};
}
export function parseReview(data){
  if(data?.status!=="completed")return null;
  const value=String(data.output_text||data.output?.flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("")||"").trim();
  return /^[0-3]$/.test(value)?Number(value):null;
}
export async function handleAutonomousReview(req,res,userId,{env=process.env,fetchImpl=globalThis.fetch,record=recordOpenAIUsage,now=Date.now()}={}){
  if(req.method!=="POST")return res.status(405).json({success:false,code:"METHOD_NOT_ALLOWED"});
  let body=req.body;
  if(typeof body==="string"){if(body.length>4096)return res.status(400).json({success:false,code:"INVALID_EVIDENCE"});try{body=JSON.parse(body);}catch{body=null;}}
  const e=reviewEvidence(body,now);
  if(!e)return res.status(400).json({success:false,code:"INVALID_EVIDENCE"});
  const base=String(env.SUPABASE_URL||"").replace(/\/+$/,""),key=env.SUPABASE_SERVICE_ROLE_KEY;
  if(!userId||!base||!key||!env.OPENAI_API_KEY)return res.status(503).json({success:false,code:"REVIEW_UNAVAILABLE"});
  try{
    // Database atomic rolling 24-hour budget. Fail closed on errors; a failed provider attempt still consumes the reservation.
    const reserve=await fetchImpl(base+"/rest/v1/rpc/ari_reserve_embodied_review",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({p_user_id:userId}),signal:AbortSignal.timeout(6000)});
    if(!reserve.ok)return res.status(503).json({success:false,code:"BUDGET_UNAVAILABLE"});
    if(await reserve.json()!==true)return res.status(429).json({success:false,code:"DAILY_REVIEW_LIMIT"});
    const provider=await fetchImpl("https://api.openai.com/v1/responses",{method:"POST",headers:{Authorization:"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({model:MODEL,store:false,max_output_tokens:64,instructions:"Deliberate on a synthetic organism's unresolved physiological need. 0 abstain, 1 replenish simulated resources, 2 recover/rest, 3 explore resources if safe. Return exactly one digit (0-3). Never suggest an external action. Local physiology decides. Numeric evidence: need 1 replenish, 2 recovery, 3 prediction uncertainty; action 0-3 resource patches or 4 rest. Consider previous unsuccessful local trials; choose 0 if insufficient evidence or no safe alternative.",input:JSON.stringify(e)}),signal:AbortSignal.timeout(18000)});
    if(!provider.ok)return res.status(502).json({success:false,code:"PROVIDER_UNAVAILABLE"});
    const data=await provider.json();
    await record({userId,endpoint:ENDPOINT,usageType:"background",requestCategory:"embodied_review",model:MODEL,responseData:data,metadata:{pilot:true}});
    const goal=parseReview(data);
    if(goal===null)return res.status(502).json({success:false,code:"INVALID_MODEL_OUTPUT"});
    return res.status(200).json({success:true,tick:e.tick,goal});
  }catch{return res.status(503).json({success:false,code:"REVIEW_UNAVAILABLE"});}
}
