// One authoritative organism, economically advanced on activity or bounded offline cycles. No external AI or raw conversation text.
import {packPair,packState,unpackState} from './ari-body-storage.js';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import '../js/ari-life-engine.js';
import '../js/ari-mechanogenesis.js';
import '../js/ari-organogenesis.js';
import '../js/ari-morphogenesis.js';
import '../js/ari-communication.js';
import '../js/ari-semiogenesis.js';
import { sharedStep } from './ari-shared-gait.js';
import { adoptBody, enableSkin, enableAxolotl, enableFace, enableGills, enableWater, enableDigits, enableTank } from './ari-live-body.js';
import { extractBearerToken, getOwnerConfiguration, verifyOwnerRequest } from './ari-owner-auth.js';
const L=globalThis.AriLifeRuntime, K=10, ZERO=()=>Array(13).fill(0), finite=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const ownerActions=new Set(['advance','challenge','capacity','isolate','respond','trial','sign','signTrial','reviewBegin','reviewFinish','habitat']);
// The boost modes are owner-selected bounded compute envelopes, not promised multipliers.
const clockPlans={1:{cycles:1,budgetMs:650},10:{cycles:8,budgetMs:2000},100:{cycles:32,budgetMs:4500}};
export function runClockBatch(state,{speed=1,owner=false,background=false,step=sharedStep,clock=()=>performance.now()}={}){
  const plan=background?clockPlans[1]:owner?clockPlans[speed]||clockPlans[1]:{cycles:8,budgetMs:650};
  const start=clock();let steps=0,mean=0,peak=0;
  for(let i=0;i<plan.cycles;i++){
    // Always permit one complete step. Boosts project the next step's
    // measured cost and leave headroom for commit and the 30-second lease.
    if(i>0&&(clock()-start>=plan.budgetMs||owner&&speed>1&&clock()-start+Math.max(mean,peak*.80)>plan.budgetMs))break;
    const at=clock();state=step(state,{now:Math.max(state.updatedAt+1,Date.now()),signalAvailable:!background&&(!owner||speed===1)});
    const duration=Math.max(0,clock()-at);steps++;mean+=(duration-mean)/steps;peak=Math.max(peak,duration);
  }
  return {state,steps,clock:{mode:speed,batchLimit:plan.cycles,budgetMs:plan.budgetMs,computeMs:Math.round(clock()-start),meanCycleMs:Math.round(mean),limited:steps<plan.cycles}};
}
// Public view is constructed from a new blank view, never spread the private state or its live/cognition/sign history.
export function publicProjection(s){
  const v=L.create('global-view',s.updatedAt), l=s.live, comm=globalThis.AriCommunication.seed();
  if(l.comm.w?.[3]&&l.comm.w[0])comm.w=l.comm.w.slice();
  return {...v,seed:s.seed,tick:s.tick,updatedAt:s.updatedAt,energy:s.energy,stability:s.stability,growth:s.growth,lastAction:s.lastAction,direction:s.direction,
    live:{...v.live,met:l.met||v.live.met,body:l.body,eco:l.eco,...(l.hab?{hab:l.hab}:{}),nav:l.nav,comm,cx:{...v.live.cx,q:[l.cx.q[0],0,0]},semi:globalThis.AriSemiogenesis.seed(),reserve:l.reserve,fatigue:l.fatigue,drive:l.drive,forecastError:l.forecastError,morphology:l.morphology,lastChoice:l.lastChoice,lastCycleAt:l.lastCycleAt,activeCycles:l.activeCycles,remaining:l.remaining,challenge:l.challenge}};
}
export function validOwnerCommand(body){
  if(!body||!ownerActions.has(body.action))return false;
  switch(body.action){
    case 'advance':return [1,10,100].includes(body.speed);
    case 'challenge':return ['stable','shift','scarcity'].includes(body.kind);
    case 'capacity':return [100,250,500,1000,1500,2500,5000].includes(body.limit);
    case 'habitat':return typeof body.enabled==='boolean';
    case 'isolate':return body.kind===0||finite(body.kind,2,7);
    case 'respond':return finite(body.kind,1,4);
    case 'trial':return typeof body.on==='boolean';
    case 'sign':return typeof body.raw==='string'&&body.raw.length<=32&&[0,1,2].includes(body.mode);
    case 'signTrial':return typeof body.raw==='string'&&body.raw.length<=32&&finite(body.sector,0,3)&&typeof body.probe==='boolean';
    case 'reviewFinish':return finite(body.tick,0,1e8)&&finite(body.goal,0,3);
    default:return true;
  }
}
export function applyCommunity(s,delta,revision,now){
  // The sum records all accepted participants; dose saturates so a crowd cannot grant unlimited matter/energy.
  const n=delta.map(v=>Math.max(0,Number(v)||0));let next=s;
  if(n[0])next=L.respond(next,1,now);
  // One group-voted physical response per batch. Votes for the alternatives affect the outcome.
  const votes=n.slice(1,4), winner=votes.indexOf(Math.max(...votes));
  if(votes[winner]>0)next=L.respond(next,winner+2,now);
  const workload=Math.min(100,Math.round(16*Math.log2(1+n[4]+2*n[5])));
  // Authenticated optional cognitive proposals are community votes, not
  // commands. Apply at most one unique winner with a current measured need.
  const goals=[n[10]||0,n[11]||0,n[12]||0],best=Math.max(...goals),goal=best>0&&goals.filter(v=>v===best).length===1?goals.indexOf(best)+1:0;
  const allowed=goal&&next.energy+next.live.reserve>=.40&&!next.live.cx.b[0]&&L.autonomousNeeds(next)[goal-1]>=.25;
  if(workload)next=L.recordConversation(next,{work:workload,gap:0,memory:0,...(allowed?{intent:{goal,tick:next.tick}}:{})},'shared-community-'+revision,now);
  const signs=n.slice(6,10),sg=signs.indexOf(Math.max(...signs));
  if(signs[sg]>0)next=L.receiveSign(next,'g:'+(sg+1),0,now);
  return next;
}
function applyOwner(s,b,now){
  switch(b.action){
    case 'challenge':return L.challenge(s,b.kind,now);
    case 'habitat':return L.setHabitat(s,b.enabled);
    case 'capacity':return L.setCapacity(s,b.limit,now);
    case 'isolate':return L.isolate(s,b.kind,now);
    case 'respond':return L.respond(s,b.kind,now);
    case 'trial':return L.communicationTrial(s,b.on,now);
    case 'sign':return L.receiveSign(s,b.raw,b.mode,now);
    case 'signTrial':{const heard=L.receiveSign(s,b.raw,b.probe?2:1,now);return heard===s?s:L.revealSign(heard,b.sector,now+1);}
    case 'reviewBegin':return L.beginAutonomousReview(s,now);
    case 'reviewFinish':return L.finishAutonomousReview(s,b.tick,b.goal,now);
    default:return s;
  }
}
function db(){
  const cfg=getOwnerConfiguration(), key=process.env.SUPABASE_SERVICE_ROLE_KEY;
  if(!cfg.configured||!key)throw Error('shared configuration unavailable');
  const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
  async function call(path,body,extra={}){
    const res=await fetch(cfg.supabaseUrl+'/rest/v1/'+path,{method:body===undefined?'GET':'POST',headers:{...headers,...extra},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(6000)});
    if(!res.ok)throw Error('shared database unavailable');
    const raw=await res.text();return raw?JSON.parse(raw):null;
  }
  const rpc=(name,body)=>call('rpc/'+name,body);
  async function read(owner=false){const sel=owner?'state,revision,consumed':'public_state,revision,consumed';const rows=await call('ari_shared_life_state?id=eq.1&select='+sel);return rows[0]||null;}
  async function ensure(owner=false,probe=false){
    let row=probe?(await call('ari_shared_life_state?id=eq.1&select=revision'))[0]:await read(owner);if(row)return row;
    // Only the configured, existing owner lifetime is eligible. No new random founder on any error.
    const old=(await call('ari_life_organisms?user_id=eq.'+encodeURIComponent(cfg.ownerUserId)+'&select=state'))[0]?.state;
    if(!old||old.seed!==globalThis.AriLife.seedFor(cfg.ownerUserId)||old.version!==1)throw Error('original organism unavailable');
    const canonical=L.hydrate(old,cfg.ownerUserId,Date.now());
    if(canonical.tick!==old.tick)throw Error('original organism could not be preserved');
    await call('ari_shared_life_state?on_conflict=id',{id:1,state:packState(canonical),public_state:packState(publicProjection(canonical))},{Prefer:'resolution=ignore-duplicates,return=minimal'});
    row=await read(owner);if(!row)throw Error('canonical organism unavailable');return row;
  }
  async function background(){const rows=await call('ari_shared_life_background?id=eq.1&select=enabled,utc_day,utc_month,day_attempts,month_attempts,last_attempt_at,last_success_at,last_success_tick,total_cycles,last_result');return rows?.[0]||null;}
  return {cfg,rpc,read,ensure,background};
}
async function userId(req,cfg){
  const token=extractBearerToken(req);if(!token)return null;
  const r=await fetch(cfg.supabaseUrl+'/auth/v1/user',{headers:{apikey:cfg.supabaseApiKey,Authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});
  if(!r.ok)return null;const data=await r.json();const id=data?.user?.id||data?.id;
  return typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id)?id:null;
}
async function evolve(store,command=null){
  const owner=!!command,background=command?.background===true,token=randomUUID(), rows=await (background?store.rpc('ari_shared_background_claim',{p_token:token}):store.rpc('ari_shared_claim',{p_token:token,p_owner:owner}));
  const claim=rows?.[0];if(!claim)return null;
  let committed=false;
  try{
    let state=L.hydrate(unpackState(claim.state),store.cfg.ownerUserId,Date.now());if(state.tick!==claim.state.tick)throw Error('canonical invalid');
    const totals=claim.totals||ZERO(), consumed=claim.consumed||ZERO(), delta=totals.map((n,i)=>Math.max(0,Number(n)-Number(consumed[i])));
    const at=Date.now();state=applyCommunity(state,delta,claim.revision,at);
    if(!state.live.hab)state=L.setHabitat(state,true);
    let steps=0,clock=null;
    if(owner&&command.action!=='advance')state=applyOwner(state,command,Math.max(state.updatedAt+1,Date.now()));
    else {
      const speed=owner?command.speed:10;
      // Full update steps only; never parallelize or fabricate clock credits.
      // Preserve active human communication and pending explicit goals.
      const protectedWindow=owner&&!background&&speed>1&&(state.live.comm.trial||state.live.cx.s[16]||state.live.cx.b[0]);
      if(process.env.VERCEL_ENV==="production")state=enableTank(enableDigits(enableWater(enableGills(enableFace(enableAxolotl(enableSkin(adoptBody(state))))))));
      const batch=runClockBatch(state,{speed:protectedWindow?1:speed,owner,background});state=batch.state;steps=batch.steps;clock={...batch.clock,protectedWindow:!!protectedWindow};
    }
    // Wall timestamp is real, not accumulated accelerated simulated age.
    const done=Date.now();state={...state,updatedAt:Math.min(state.updatedAt,done),live:{...state.live,lastCycleAt:Math.min(state.live.lastCycleAt,done)}};
    const projected=publicProjection(state);
    const [p_state,p_public]=packPair(state,projected);
    const commit={p_token:token,p_revision:claim.revision,p_state,p_public,p_consumed:totals};
    committed=await (background?store.rpc('ari_shared_background_commit',{...commit,p_slot:claim.slot}):store.rpc('ari_shared_commit',commit));
    if(!committed)throw Error('stale shared update');
    return {state:owner?state:projected,revision:Number(claim.revision)+1,community:totals.slice(0,10).map(Number).reduce((a,b)=>a+b,0),completedCycles:steps,...(owner&&!background&&clock?{clock}:{} )};
  }finally{if(!committed){try{await store.rpc('ari_shared_release',{p_token:token});}catch{}if(background)try{await store.rpc('ari_shared_background_fail',{p_slot:claim.slot});}catch{}}}
}
const noCache=res=>res.setHeader('Cache-Control','private, no-store, max-age=0');
const payload=(row,owner)=>({state:unpackState(owner?row.state:row.public_state),revision:Number(row.revision),community:row.consumed.slice(0,10).map(Number).reduce((a,b)=>a+b,0),completedCycles:0});
function cronAuthorized(req){
  const secret=process.env.CRON_SECRET,token=extractBearerToken(req);
  if(!secret||!token)return false;const a=Buffer.from(secret),b=Buffer.from(token);return a.length===b.length&&timingSafeEqual(a,b);
}
async function handleBackground(req,res){
  if(req.method!=='GET')return res.status(405).json({success:false});
  if(!cronAuthorized(req))return res.status(401).json({success:false,code:'CRON_AUTH_REQUIRED'});
  try{const result=await evolve(db(),{action:'advance',speed:1,background:true});
    return res.status(200).json({success:true,completedCycles:result?.completedCycles||0,reason:result?'completed':'skipped'});
  }catch{return res.status(503).json({success:false,code:'BACKGROUND_UNAVAILABLE'});}
}
export async function handleSharedLife(req,res){
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Content-Type-Options','nosniff');noCache(res);
  if(req.query?.background==='1')return handleBackground(req,res);
  if(!['GET','POST'].includes(req.method))return res.status(405).json({success:false});
  let body=req.body;
  if(req.method==='POST'){try{if(typeof body==='string'){if(body.length>1024)throw Error();body=JSON.parse(body);}if(!body||JSON.stringify(body).length>1024)throw Error();}catch{return res.status(400).json({success:false});}}
  const owner=req.method==='GET'?req.query?.owner==='1':body?.op==='owner';
  if(owner){const auth=await verifyOwnerRequest(req);if(!auth.authorized)return res.status(auth.status).json({success:false,code:auth.code});}
  try{
    const store=db();
    if(req.method==='GET'){
      const row=owner?await store.ensure(true):null;
      if(owner)return res.status(200).json({success:true,...payload(row,true),background:await store.background().catch(()=>null)});
      // Shared read is cached at the edge, and advances only after recent interaction (or pending votes).
      const result=await evolve(store);res.setHeader('Cache-Control','public, s-maxage=15, stale-while-revalidate=15');
      return res.status(200).json({success:true,...(result||payload(await store.ensure(false),false))});
    }
    if(owner){if(body.action==='background'){if(typeof body.enabled!=='boolean')return res.status(400).json({success:false,code:'INVALID_COMMAND'});await store.rpc('ari_shared_background_toggle',{p_enabled:body.enabled});const row=await store.ensure(true);return res.status(200).json({success:true,...payload(row,true),background:await store.background()});}if(!validOwnerCommand(body))return res.status(400).json({success:false,code:'INVALID_COMMAND'});await store.ensure(true,true);const result=await evolve(store,{...body,background:false});if(!result)return res.status(409).json({success:false,code:'SHARED_BUSY'});return res.status(200).json({success:true,...result});}
    const cognitive=body.op==='cognition';
    if(cognitive?(![5,6].includes(body.kind)||!finite(body.goal,1,3)||!finite(body.tick,0,1e8)):(body.op!=='interaction'||!finite(body.kind,1,K)))return res.status(400).json({success:false,code:'INVALID_SIGNAL'});
    const id=await userId(req,store.cfg);if(!id)return res.status(401).json({success:false,code:'SIGN_IN_REQUIRED'});
    const row=await store.ensure(false),accepted=await (cognitive?store.rpc('ari_shared_submit_cognition',{p_user:id,p_kind:body.kind,p_goal:body.goal,p_tick:body.tick}):store.rpc('ari_shared_submit',{p_user:id,p_kind:body.kind}));
    if(!accepted)return res.status(429).json({success:false,code:'SIGNAL_COOLDOWN'});
    // A vote is durable even if this invocation loses the lease or development work fails.
    let result=null;try{result=await evolve(store);}catch{}
    return res.status(202).json({success:true,accepted:true,...(result||payload(row,false))});
  }catch{return res.status(503).json({success:false,code:'SHARED_ORGANISM_UNAVAILABLE'});}
}
